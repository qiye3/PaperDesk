"""分别验证首页启动和 Cursor 配色代码高亮及编辑连续性。"""

from pathlib import Path
import os

from playwright.sync_api import expect, sync_playwright

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()
OUTPUT = PROJECT / 'dist/startup-code-review'
SOURCE = '''## 示例代码

```python
from math import sqrt

def average(values):
    # Compute the sample mean
    message = "Paperdesk 中文"
    return sum(values) / len(values)
```

```cpp
#include <vector>
double mean(const std::vector<double>& values) {
    double total = 0.0;
    for (double value : values) total += value;
    return total / values.size();
}
```

```html
<img src="invalid" onerror="window.codeExecuted = true">
```
'''


def verify_home_startup(page):
    expect(page.locator('[data-page="home"]')).to_have_class('nav active')
    expect(page.locator('.pagehead h1')).to_have_text('首页')
    page.locator('[data-page="history"]').click()
    page.reload()
    expect(page.locator('[data-page="home"]')).to_have_class('nav active')
    page.locator('[data-page="library"]').click()
    page.locator('[data-q="PROB-002"]').click()
    page.reload()
    expect(page.locator('.pagehead h1')).to_have_text('首页')
    page.locator('[data-page="library"]').click()
    expect(page.locator('.qrow.selected')).to_have_attribute('data-q', 'PROB-002')


def seed_code(page):
    page.evaluate('''source => {
        const state = JSON.parse(localStorage.getItem('paperdesk-v1'));
        state.questions[0].stem = source;
        state.questions[0].note = source;
        localStorage.setItem('startup-code-seed', JSON.stringify(state));
    }''', SOURCE)
    page.add_init_script('''{
        const seed = localStorage.getItem('startup-code-seed');
        if (seed) {
            localStorage.setItem('paperdesk-v1', seed);
            localStorage.removeItem('startup-code-seed');
        }
    }''')
    page.reload()
    page.locator('[data-page="library"]').click()
    page.locator('[data-q="STAT-001"]').click()


def code_caret(page, offset):
    page.locator('#noteEditor .editable').focus()
    page.locator('#noteEditor pre code').first.evaluate('''(code, offset) => {
        const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode();
        while (node && offset > node.length) {
            offset -= node.length;
            node = walker.nextNode();
        }
        const selection = window.getSelection();
        selection.setBaseAndExtent(node, offset, node, offset);
    }''', offset)


def verify_code_highlighting(page):
    code = page.locator('.detailcontent pre.code-block').first
    expect(code.locator('.token.keyword').first).to_be_visible()
    assert code.evaluate('element => getComputedStyle(element).backgroundColor') == 'rgb(31, 31, 31)'
    assert code.evaluate('element => getComputedStyle(element).fontSize') == '18px'
    expected_colors = {'.token.comment': 'rgb(106, 153, 85)', '.token.function': 'rgb(220, 220, 170)',
                       '.token.string': 'rgb(206, 145, 120)', '.token.keyword.storage': 'rgb(86, 156, 214)'}
    for selector, color in expected_colors.items():
        assert code.locator(selector).first.evaluate('element => getComputedStyle(element).color') == color
    expect(page.locator('.detailcontent pre.code-block img')).to_have_count(0)
    assert page.evaluate('window.codeExecuted') is None
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    expect(page.locator('#noteEditor .source')).to_have_value(SOURCE)
    page.locator('#noteEditor [data-mode="rich"]').click()
    python = page.locator('#noteEditor pre code').first
    original = python.text_content()
    offset = original.index('values') + 3
    code_caret(page, offset)
    page.keyboard.type('XYZ', delay=25)
    expect(python).to_contain_text('valXYZues')
    assert python.evaluate('''code => {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(code);
        range.setEnd(selection.focusNode, selection.focusOffset);
        return range.toString().length;
    }''') == offset + 3
    page.keyboard.press('Meta+z')
    expect(python).to_contain_text('valXYues')
    page.keyboard.press('Meta+Shift+z')
    expect(python).to_contain_text('valXYZues')
    code_caret(page, len(python.text_content()))
    page.keyboard.press('Enter')
    assert python.text_content().endswith('\n')
    page.locator('#noteEditor [data-mode="source"]').click()
    page.locator('#noteEditor [data-mode="rich"]').click()
    code_caret(page, len(python.text_content()))
    page.keyboard.type('print("end")', delay=20)
    expect(python).to_contain_text('\nprint("end")')
    assert python.text_content().endswith('\nprint("end")')
    python.evaluate('''code => {
        const data = new DataTransfer();
        data.setData('text/plain', '\\npasted = 1\\n\\tindented = 2');
        code.dispatchEvent(new ClipboardEvent('paste', {clipboardData: data, bubbles: true, cancelable: true}));
    }''')
    assert python.text_content().endswith('\nprint("end")\npasted = 1\n\tindented = 2')
    before_paste = python.text_content()
    page.evaluate("document.addEventListener('paste', event => event.preventDefault(), {capture: true, once: true})")
    python.evaluate('''code => {
        const data = new DataTransfer();
        data.setData('text/plain', 'blocked');
        code.dispatchEvent(new ClipboardEvent('paste', {clipboardData: data, bubbles: true, cancelable: true}));
    }''')
    assert python.text_content() == before_paste
    page.locator('#noteEditor [data-mode="source"]').click()
    assert 'valXYZues' in page.locator('#noteEditor .source').input_value()
    assert '\nprint("end")\npasted = 1\n\tindented = 2\n```' in page.locator('#noteEditor .source').input_value()
    assert 'class="token' not in page.locator('#noteEditor .source').input_value()
    page.locator('#noteEditor [data-mode="rich"]').click()
    page.locator('[data-theme-toggle]').click()
    assert page.locator('#noteEditor pre').first.evaluate('element => getComputedStyle(element).backgroundColor') == 'rgb(31, 31, 31)'
    OUTPUT.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(OUTPUT / 'cursor-code.png'))


def verify_active_recovery(page):
    page.locator('[data-tab="题目"]').click()
    page.locator('[data-a="practiceOne"]').click()
    page.locator('#answerEditor [data-mode="source"]').click()
    page.locator('#answerEditor .source').fill('未结束练习的答案')
    page.reload()
    expect(page.locator('#examTimer')).to_be_visible()
    page.locator('#answerEditor [data-mode="source"]').click()
    expect(page.locator('#answerEditor .source')).to_have_value('未结束练习的答案')


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True)
        page = browser.new_page(viewport={'width': 1470, 'height': 920})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(ENTRY)
        verify_home_startup(page)
        seed_code(page)
        verify_code_highlighting(page)
        verify_active_recovery(page)
        assert not errors, errors
        browser.close()
    print('PASS home startup, saved library position, Cursor token colors, code editing/undo and active recovery')


if __name__ == '__main__':
    main()
