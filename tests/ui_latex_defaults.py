"""验证 Latex Suite 默认缩写与现有自定义模板在实际编辑器中共存。"""

from pathlib import Path
import os

from playwright.sync_api import expect, sync_playwright

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()
OUTPUT = PROJECT / 'dist/snippet-review'


def verify_formula_defaults(page):
    page.locator('[data-page="library"]').click()
    page.locator('[data-tab="笔记"]').click()
    rich = page.locator('#noteEditor .editable')
    rich.click()
    rich.press('ControlOrMeta+m')
    formula = page.locator('#noteEditor [data-editor-ui="formula"] textarea')
    for trigger, expected in [
        ('@a', '\\alpha'), ('xsr', 'x^{2}'), ('x1', 'x_{1}'),
        ('xhat', '\\hat{x}'), ('alpha', '\\alpha'), ('RR', '\\mathbb{R}'),
        ('pmat', '\\begin{pmatrix}\n\n\\end{pmatrix}'),
    ]:
        formula.fill('')
        formula.press_sequentially(trigger)
        expect(formula).to_have_value(expected)

    formula.fill('')
    formula.press_sequentially('//')
    formula.press('n')
    formula.press('Tab')
    formula.press('k')
    formula.press('Tab')
    expect(formula).to_have_value('\\frac{n}{k}')

    formula.fill('')
    formula.press_sequentially('frac')
    formula.press('C')
    formula.press('Tab')
    formula.press('R')
    expect(formula).to_have_value('\\frac{C}{R}')

    formula.fill('')
    formula.press_sequentially('beg')
    formula.press_sequentially('cases')
    expect(formula).to_have_value('\\begin{cases}\n\n\\end{cases}')
    formula.press('Tab')
    formula.press_sequentially('x=1')
    expect(formula).to_have_value('\\begin{cases}\nx=1\n\\end{cases}')

    formula.fill('')
    formula.press_sequentially('tayl')
    formula.press('g')
    assert formula.input_value().count('g') == 4
    formula.press('Tab')
    formula.press('z')
    assert formula.input_value().count('z') == 4
    formula.press('Tab')
    formula.press('t')
    assert formula.input_value().count('h') == 0

    formula.fill('')
    formula.press_sequentially('sum')
    expect(formula).to_have_value('\\sum')
    formula.press('Tab')
    expect(formula).to_have_value('\\sum_{i=1}^{N} ')
    formula.fill('x+y')
    formula.select_text()
    formula.press('S')
    expect(formula).to_have_value('\\sqrt{ x+y }')

    formula.fill('')
    formula.press_sequentially('iden3')
    expect(formula).to_have_value('\\begin{pmatrix}\n1 & 0 & 0 \\\\\n0 & 1 & 0 \\\\\n0 & 0 & 1\n\\end{pmatrix}')
    formula.press('ControlOrMeta+Enter')
    page.screenshot(path=str(OUTPUT / 'default-identity.png'))

    rich.fill('')
    rich.press_sequentially('mk')
    expect(formula).to_be_visible()
    formula.press_sequentially('pmat')
    expect(formula).to_have_value('\\begin{pmatrix}\\end{pmatrix}')
    formula.press('ControlOrMeta+Enter')
    rich.fill('')
    rich.press_sequentially('dm')
    formula.press_sequentially('pmat')
    expect(formula).to_have_value('\\begin{pmatrix}\n\n\\end{pmatrix}')
    formula.press('ControlOrMeta+Enter')


def verify_source_boundaries(page):
    page.locator('#noteEditor [data-mode="source"]').click()
    source = page.locator('#noteEditor .source')
    for prefix in ['', '`', '```tex\n']:
        source.fill(prefix)
        source.press('End')
        source.press_sequentially('sr @a // x1')
        expect(source).to_have_value(prefix + 'sr @a // x1')
    source.fill('```tex\n')
    source.press('End')
    source.press_sequentially('mk')
    expect(source).to_have_value('```tex\nmk')
    source.fill('')
    source.press_sequentially('mk')
    expect(source).to_have_value('$$')
    source.press_sequentially('@a')
    expect(source).to_have_value('$\\alpha$')
    source.fill('')
    source.press('ControlOrMeta+m')
    source.press_sequentially('text')
    source.press_sequentially('sr @a x1')
    expect(source).to_have_value('$$\n\\text{sr @a x1}\n$$')


def verify_builtin_settings(page):
    page.locator('[data-page="settings"]').click()
    page.locator('[data-a="editSnippets"]').click()
    page.locator('#builtinSnippets summary').click()
    page.locator('#builtinSnippetQuery').fill('sr')
    expect(page.locator('#builtinSnippetRows')).to_contain_text('^{2}')
    page.locator('#builtinSnippetQuery').fill('iden')
    expect(page.locator('#builtinSnippetRows')).to_contain_text('单位矩阵')
    page.locator('#builtinSnippetQuery').fill('@a')
    expect(page.locator('#builtinSnippetRows')).to_contain_text('\\alpha')
    page.screenshot(path=str(OUTPUT / 'builtin-settings.png'))
    page.locator('#modalCancel').click()


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True)
        page = browser.new_page(viewport={'width': 1470, 'height': 920})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(ENTRY)
        verify_formula_defaults(page)
        verify_source_boundaries(page)
        verify_builtin_settings(page)
        assert not errors, errors
        browser.close()
    print('PASS default math snippets, linked slots, visual wrapping, inline/block modes and text/code boundaries')


if __name__ == '__main__':
    main()
