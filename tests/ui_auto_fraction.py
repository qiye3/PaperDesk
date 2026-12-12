"""验证斜杠自动分式、分母定位及实时/源码输入边界。"""

from pathlib import Path
import os

from playwright.sync_api import expect, sync_playwright

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()


def verify_editor(page):
    page.locator('[data-page="library"]').click()
    page.locator('[data-tab="笔记"]').click()
    rich = page.locator('#noteEditor .editable')
    rich.click()
    rich.press('ControlOrMeta+m')
    formula = rich.locator('[data-editor-ui="formula"] textarea')
    for trigger, expected in [
        ('1/', '\\frac{1}{}'), ('12/', '\\frac{12}{}'),
        ('a+b/', 'a+\\frac{b}{}'), ('(a+b)/', '\\frac{a+b}{}'),
    ]:
        formula.fill('')
        formula.press_sequentially(trigger)
        expect(formula).to_have_value(expected)
        assert formula.evaluate('node => node.selectionStart') == len(expected) - 1
        formula.press('2')
        expect(formula).to_have_value(expected[:-1] + '2}')
        formula.press('Tab')
        assert formula.evaluate('node => node.selectionStart') == len(expected) + 1

    formula.fill('')
    formula.press_sequentially('1/2')
    formula.press('Tab')
    formula.press_sequentially('+3/4')
    formula.press('Tab')
    expect(formula).to_have_value('\\frac{1}{2}+\\frac{3}{4}')
    formula.fill('')
    formula.press_sequentially('1/2/3')
    expect(formula).to_have_value('\\frac{1}{\\frac{2}{3}}')
    formula.fill('a+b')
    formula.select_text()
    formula.press('/')
    expect(formula).to_have_value('\\frac{a+b}{}')
    formula.fill('')
    formula.press_sequentially('//')
    expect(formula).to_have_value('\\frac{}{}')
    formula.fill('x^{1}')
    formula.evaluate('node => node.setSelectionRange(4, 4)')
    formula.press('/')
    expect(formula).to_have_value('x^{1/}')
    formula.fill('\\text{1}')
    formula.evaluate('node => node.setSelectionRange(7, 7)')
    formula.press('/')
    expect(formula).to_have_value('\\text{1/}')
    formula.fill('1')
    formula.press('End')
    formula.press('/')
    formula.press('Backspace')
    expect(formula).to_have_value('\\frac{1}')
    formula.fill('x')
    formula.press('ControlOrMeta+Enter')

    page.locator('#noteEditor [data-mode="source"]').click()
    source = page.locator('#noteEditor .source')
    source.fill('')
    source.press('ControlOrMeta+m')
    source.press_sequentially('1/')
    expect(source).to_have_value('$$\n\\frac{1}{}\n$$')
    source.press('2')
    source.press('Tab')
    expect(source).to_have_value('$$\n\\frac{1}{2}\n$$')
    source.press('ControlOrMeta+m')
    source.press_sequentially('正文 1/2')
    assert source.input_value().endswith('正文 1/2')
    source.fill('```tex\n1')
    source.press('End')
    source.press('/')
    expect(source).to_have_value('```tex\n1/')


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True,
        )
        page = browser.new_page(viewport={'width': 1470, 'height': 920})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(ENTRY)
        verify_editor(page)
        assert not errors, errors
        browser.close()
    print('PASS slash fractions, numerator selection, denominator tab stops and math boundaries')


if __name__ == '__main__':
    main()
