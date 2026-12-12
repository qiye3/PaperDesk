"""验证已配对括号内的空格保持原文，词边界触发的自定义缩写仍可用。"""

import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_corrections import fixture, open_correction
from ui_papers import BRIDGE, ENTRY


def verify_bracket_spaces(page):
    open_correction(page)
    root = page.locator('.correction-editor')
    root.locator('[data-mode="source"]').click()
    source = root.locator('.source')
    source.fill('')
    source.press('ControlOrMeta+m')
    source.press('{')
    expect(source).to_have_value('$$\n{}\n$$')
    source.press('Space')
    expect(source).to_have_value('$$\n{ }\n$$')
    source.press('Space')
    expect(source).to_have_value('$$\n{  }\n$$')
    cases = [('{}', 1, '{ }'), ('[]', 1, '[ ]'), ('\\frac{}{}', 6, '\\frac{ }{}'), ('\\{\\}', 2, '\\{ \\}')]
    for value, caret, expected in cases:
        source.fill('$$\n' + value + '\n$$')
        source.evaluate('(input, caret) => input.setSelectionRange(caret, caret)', 3 + caret)
        source.press('Space')
        expect(source).to_have_value('$$\n' + expected + '\n$$')
    source.fill('$$\n{}\n$$')
    root.locator('[data-mode="rich"]').click()
    root.locator('[data-math]').click()
    formula = root.locator('[data-editor-ui="formula"] textarea')
    for value, caret, expected in cases:
        formula.fill(value)
        formula.evaluate('(input, caret) => input.setSelectionRange(caret, caret)', caret)
        formula.press('Space')
        expect(formula).to_have_value(expected)
    formula.fill('')
    formula.press_sequentially('frac')
    expect(formula).to_have_value('\\frac{a}{b}')
    formula.press('Space')
    expect(formula).to_have_value('\\frac{ }{b}')
    formula.press('ControlOrMeta+Enter')


def verify_boundary_snippet(page):
    page.evaluate('''() => {
        const input = document.createElement('textarea');
        input.id = 'boundarySnippetTest';
        input.style.position = 'fixed';
        input.style.top = '0';
        input.style.zIndex = '200';
        document.body.append(input);
        PaperdeskEditor.bindFormulaInput(input, () => {}, {zzq: '\\\\alpha', zzqr: '\\\\beta'});
    }''')
    input = page.locator('#boundarySnippetTest')
    input.press_sequentially('zzq')
    expect(input).to_have_value('zzq')
    input.press('Space')
    expect(input).to_have_value('\\alpha ')
    input.evaluate('element => element.remove()')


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
        verify_bracket_spaces(page)
        verify_boundary_snippet(page)
        assert not errors, errors
        browser.close()
    print('PASS bracket spaces and boundary-triggered custom snippets')


if __name__ == '__main__':
    main()
