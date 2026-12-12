"""验证公式插入、重新编辑和重新加载后能在公式后继续输入。"""

from pathlib import Path
import os

from playwright.sync_api import expect, sync_playwright

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()


def reset_note(page, value=''):
    page.locator('#noteEditor [data-mode="source"]').click()
    page.locator('#noteEditor .source').fill(value)
    page.locator('#noteEditor [data-mode="rich"]').click()
    return page.locator('#noteEditor .editable')


def saved_note(page):
    return page.evaluate("(window.paperdesk ? window.paperdesk.load() : JSON.parse(localStorage.getItem('paperdesk-v1'))).questions[0].note")


def verify_shortcut_and_reedit(page):
    rich = reset_note(page, '前文 后文')
    rich.evaluate('''element => {
        const range = document.createRange();
        range.setStart(element.querySelector('p').firstChild, 3);
        range.collapse(true);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
    }''')
    rich.press('ControlOrMeta+m')
    formula = page.locator('#noteEditor [data-editor-ui="formula"] textarea')
    formula.fill('x=1')
    formula.press('ControlOrMeta+Enter')
    expect(rich).to_be_focused()
    page.keyboard.insert_text('续写')
    expect(rich.locator('[data-math]')).to_have_attribute('data-math', 'x=1')
    note = saved_note(page)
    assert note.index('前文') < note.index('x=1') < note.index('续写') < note.index('后文'), note
    assert rich.locator('p > .formula-block').count() == 0

    rich.locator('[data-math]').click()
    formula.fill('x=2')
    page.get_by_role('button', name='完成', exact=True).click()
    page.keyboard.insert_text('再次续写')
    note = saved_note(page)
    assert 'x=2' in note and '再次续写' in note


def verify_toolbar(page):
    for tool in ['math', 'mathblock']:
        rich = reset_note(page)
        rich.click()
        page.locator(f'#noteEditor [data-tool="{tool}"]').click()
        page.locator('#formulaInput').fill('y=3')
        page.locator('#modalOK').click()
        expect(page.locator('.modal')).to_have_count(0)
        expect(rich).to_be_focused()
        page.keyboard.insert_text('公式后文字')
        note = saved_note(page)
        assert note.index('y=3') < note.index('公式后文字'), note
        assert rich.locator('[data-math]').get_attribute('data-math') == 'y=3'
        page.locator('#noteEditor [data-tool="undo"]').click()
        assert '公式后文字' not in saved_note(page)
        page.locator('#noteEditor [data-tool="redo"]').click()
        assert '公式后文字' in saved_note(page)


def verify_loaded_formula(page):
    rich = reset_note(page, '$$\nz=4\n$$')
    trailing = rich.locator('p').last
    expect(trailing).to_be_visible()
    trailing.click()
    page.keyboard.insert_text('加载后续写')
    assert saved_note(page).endswith('加载后续写')
    reset_note(page, '$$\nz=4\n$$')
    page.reload()
    page.locator('[data-page="library"]').click()
    rich = page.locator('#noteEditor .editable')
    rich.locator('p').last.click()
    page.keyboard.insert_text('重启后续写')
    assert saved_note(page).endswith('重启后续写')

    rich = reset_note(page, '$z=4$')
    rich.locator('[data-math]').click()
    page.locator('#noteEditor [data-editor-ui="formula"] textarea').press('ControlOrMeta+Enter')
    page.keyboard.insert_text('行内续写')
    assert saved_note(page).endswith('行内续写')
    assert rich.locator('[data-math]').get_attribute('data-math') == 'z=4'


def verify_typed_math(page):
    rich = reset_note(page)
    rich.click()
    rich.press_sequentially('$a$')
    page.keyboard.insert_text('行内后文')
    assert saved_note(page).endswith('行内后文')
    assert rich.locator('[data-math]').get_attribute('data-math') == 'a'

    rich = reset_note(page)
    rich.click()
    rich.press_sequentially('dm')
    formula = page.locator('#noteEditor [data-editor-ui="formula"] textarea')
    formula.fill('b=5')
    formula.press('ControlOrMeta+Enter')
    page.keyboard.insert_text('独立公式后文')
    assert saved_note(page).endswith('独立公式后文')


def verify_nested_toolbar(page):
    page.locator('[data-a="newQuestion"]').click()
    rich = page.locator('#questionEditor .editable')
    rich.click()
    page.locator('#questionEditor [data-tool="mathblock"]').click()
    page.locator('#formulaInput').fill('c=6')
    page.locator('#modalOK').click()
    expect(rich).to_be_focused()
    page.keyboard.insert_text('题干中的公式后文')
    page.locator('#questionEditor [data-mode="source"]').click()
    assert '题干中的公式后文' in page.locator('#questionEditor .source').input_value()
    page.locator('#modalCancel').click()


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True,
        )
        page = browser.new_page(viewport={'width': 1470, 'height': 920})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(ENTRY)
        page.locator('[data-page="library"]').click()
        page.locator('[data-tab="笔记"]').click()
        verify_shortcut_and_reedit(page)
        verify_toolbar(page)
        verify_loaded_formula(page)
        verify_typed_math(page)
        verify_nested_toolbar(page)
        assert not errors, errors
        browser.close()
    print('PASS formula caret after shortcut, toolbar, reediting, reload and undo/redo')


if __name__ == '__main__':
    main()
