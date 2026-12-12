"""验证自动补全可撤回原始缩写，按钮、快捷键、重做和光标保持一致。"""

import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_corrections import fixture, open_correction
from ui_papers import BRIDGE, ENTRY, state


def correction_root(page):
    return page.locator('.correction-editor')


def verify_source_undo(page):
    open_correction(page)
    root = correction_root(page)
    root.locator('[data-mode="source"]').click()
    source = root.locator('.source')
    source.fill('')
    source.press('ControlOrMeta+m')
    source.press_sequentially('xx')
    expect(source).to_have_value('$$\n\\times\n$$')
    root.locator('[data-tool="undo"]').click()
    expect(source).to_have_value('$$\nxx\n$$')
    assert source.evaluate('input => input.selectionStart') == 5
    root.locator('[data-tool="redo"]').click()
    expect(source).to_have_value('$$\n\\times\n$$')
    source.press('Control+z')
    expect(source).to_have_value('$$\nxx\n$$')
    source.press('Backspace')
    source.press('x')
    expect(source).to_have_value('$$\n\\times\n$$')
    source.press('Control+z')
    expect(source).to_have_value('$$\nxx\n$$')
    source.press('Space')
    expect(source).to_have_value('$$\nxx \n$$')
    source.press_sequentially('+xx')
    expect(source).to_have_value('$$\nxx +\\times\n$$')
    source.press('Meta+z')
    expect(source).to_have_value('$$\nxx +xx\n$$')
    source.press('Meta+Shift+z')
    expect(source).to_have_value('$$\nxx +\\times\n$$')
    source.evaluate('input => input.dispatchEvent(new InputEvent("beforeinput", {inputType: "historyUndo", bubbles: true, cancelable: true}))')
    expect(source).to_have_value('$$\nxx +xx\n$$')
    source.press('Space')
    expect(source).to_have_value('$$\nxx +xx \n$$')
    page.wait_for_function("() => window.paperdesk.load().corrections?.[0]?.content === '$$\\nxx +xx \\n$$'")


def verify_inline_undo(page):
    root = correction_root(page)
    root.locator('.source').fill('前文\n\n$$\n\n$$\n\n后文')
    root.locator('[data-mode="rich"]').click()
    root.locator('[data-math]').click()
    formula = root.locator('[data-editor-ui="formula"] textarea')
    formula.press_sequentially('xx')
    expect(formula).to_have_value('\\times')
    root.locator('[data-tool="undo"]').click()
    expect(formula).to_be_visible()
    expect(formula).to_be_focused()
    expect(formula).to_have_value('xx')
    assert formula.evaluate('input => input.selectionStart') == 2
    root.locator('[data-tool="redo"]').click()
    expect(formula).to_have_value('\\times')
    formula.press('ControlOrMeta+z')
    expect(formula).to_have_value('xx')
    formula.press('Space')
    expect(formula).to_have_value('xx ')
    formula.press_sequentially('+frac')
    expect(formula).to_have_value('xx +\\frac{a}{b}')
    formula.press('ControlOrMeta+z')
    expect(formula).to_have_value('xx +frac')
    assert formula.evaluate('input => input.selectionStart') == 8
    formula.press('Space')
    expect(formula).to_have_value('xx +frac ')
    formula.press_sequentially('+xx')
    expect(formula).to_have_value('xx +frac +\\times')
    formula.press('ControlOrMeta+z')
    expect(formula).to_have_value('xx +frac +xx')
    formula.press('ControlOrMeta+Enter')
    content = state(page)['corrections'][0]['content']
    assert '前文' in content and '后文' in content
    assert '$$\nxx +frac +xx\n$$' in content
    root.locator('[data-tool="undo"]').click()
    root.locator('[data-tool="redo"]').click()
    assert 'xx +frac +xx' in state(page)['corrections'][0]['content']


def verify_formula_dialog(page):
    root = correction_root(page)
    root.locator('[data-tool="math"]').click()
    formula = page.locator('#formulaInput')
    formula.press_sequentially('xx')
    expect(formula).to_have_value('\\times')
    formula.press('ControlOrMeta+z')
    expect(formula).to_have_value('xx')
    formula.press('ControlOrMeta+Shift+z')
    expect(formula).to_have_value('\\times')
    formula.press('ControlOrMeta+z')
    formula.press('Space')
    expect(formula).to_have_value('xx ')
    formula.fill('1')
    formula.press('/')
    expect(formula).to_have_value('\\frac{1}{}')
    formula.press('ControlOrMeta+z')
    expect(formula).to_have_value('1/')
    assert formula.evaluate('input => input.selectionStart') == 2
    formula.press('ControlOrMeta+Shift+z')
    expect(formula).to_have_value('\\frac{1}{}')
    page.locator('#modalCancel').click()


def main():
    seed = json.dumps(fixture(), ensure_ascii=False)
    initializer = f""";
        if (!localStorage.getItem('continuity-persisted')) {{
            localStorage.setItem('continuity-persisted', JSON.stringify({seed}));
        }}
    """
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True)
        page = browser.new_page(viewport={'width': 1470, 'height': 920})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script(BRIDGE + initializer)
        page.goto(ENTRY)
        verify_source_undo(page)
        verify_inline_undo(page)
        verify_formula_dialog(page)
        assert not errors, errors
        browser.close()
    print('PASS automatic snippet undo, toolbar, cursor, literal triggers and redo')


if __name__ == '__main__':
    main()
