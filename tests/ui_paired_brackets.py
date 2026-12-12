"""验证自动括号联删、嵌套位置更新和手动括号的正常删除行为。"""

from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()
SNIPPETS = {'^': '^{${1:}}${2:}', 'mathbb': '\\mathbb{${1:}}'}


def set_caret(field, position):
    field.evaluate('(node, position) => node.setSelectionRange(position, position)', position)


def verify_pairs(field):
    for opening, expected in [('[', '[]'), ('{', '{}')]:
        field.fill('')
        field.press(opening)
        expect(field).to_have_value(expected)
        field.press('Backspace')
        expect(field).to_have_value('')

    field.fill('')
    field.press_sequentially('[[{')
    expect(field).to_have_value('[[{}]]')
    for expected in ['[[]]', '[]', '']:
        field.press('Backspace')
        expect(field).to_have_value(expected)

    for trigger in ['lr(', 'lr[', 'lr{', 'ceil', 'floor', 'norm', 'avg']:
        field.fill('')
        field.press_sequentially(trigger)
        field.press('Backspace')
        assert not field.input_value().strip(), (trigger, field.input_value())

    field.fill('')
    field.press_sequentially('mathbb')
    expect(field).to_have_value('\\mathbb{}')
    field.press('Backspace')
    expect(field).to_have_value('\\mathbb')
    field.fill('x')
    field.press('End')
    field.press('^')
    expect(field).to_have_value('x^{}')
    field.press('Backspace')
    expect(field).to_have_value('x^')

    field.fill('')
    field.press('[')
    field.press('x')
    set_caret(field, 1)
    field.press('Backspace')
    expect(field).to_have_value('x]')
    field.fill('')
    field.press('[')
    field.press('x')
    field.press('Backspace')
    expect(field).to_have_value('[]')
    field.press('Backspace')
    expect(field).to_have_value('')

    field.fill('before ')
    field.press('End')
    field.press('[')
    field.press('Home')
    field.press('Z')
    set_caret(field, field.input_value().index('[') + 1)
    field.press('Backspace')
    expect(field).to_have_value('Zbefore ')

    for manual in ['[]', '{}', '()']:
        field.fill(manual)
        set_caret(field, 1)
        field.press('Backspace')
        expect(field).to_have_value(manual[1:])
    field.fill('')
    field.press('[')
    field.fill('[]')
    set_caret(field, 1)
    field.press('Backspace')
    expect(field).to_have_value(']')

    field.fill('')
    field.press('[')
    set_caret(field, 0)
    field.press('Delete')
    expect(field).to_have_value('')
    field.fill('')
    field.press('[')
    field.evaluate('node => node.setSelectionRange(0, 1)')
    field.press('Backspace')
    expect(field).to_have_value('')
    field.fill('')
    field.press('(')
    expect(field).to_have_value('(')


def verify_editor(page):
    page.locator('[data-page="settings"]').click()
    page.locator('[data-a="editSnippets"]').click()
    page.locator('#snippetJSON').fill(json.dumps(SNIPPETS))
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)
    page.reload()
    page.locator('[data-page="library"]').click()
    page.locator('[data-tab="笔记"]').click()
    rich = page.locator('#noteEditor .editable')
    rich.click()
    rich.press('ControlOrMeta+m')
    formula = page.locator('#noteEditor [data-editor-ui="formula"] textarea')
    verify_pairs(formula)
    formula.fill('')
    formula.press('ControlOrMeta+Enter')

    page.locator('#noteEditor [data-mode="source"]').click()
    source = page.locator('#noteEditor .source')
    source.fill('')
    source.press('ControlOrMeta+m')
    source.press('[')
    expect(source).to_have_value('$$\n[]\n$$')
    source.press('Backspace')
    expect(source).to_have_value('$$\n\n$$')
    source.press_sequentially('mathbb')
    source.press('Backspace')
    expect(source).to_have_value('$$\n\\mathbb\n$$')
    source.fill('')
    source.press('[')
    expect(source).to_have_value('[')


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
    print('PASS generated pair deletion, nested offsets, manual brackets and source editing')


if __name__ == '__main__':
    main()
