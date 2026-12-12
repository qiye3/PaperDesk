"""验证符号缩写设置、空占位符切换和公式编辑器中的 Tab 展开。"""

from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright

PROJECT = Path(__file__).resolve().parents[1]
SNIPPETS = {
    '^': '^{${1:}}${2:}',
    'jjj': '\\begin{aligned}\n&${1:}\n\\end{aligned}${2:}',
    'binom': '\\binom{${1:}}{${2:}}',
    'duli': '\\perp\\!\\!\\!\\perp',
}


def verify_snippets(page, snippets):
    page.locator('[data-page="settings"]').click()
    page.locator('[data-a="editSnippets"]').click()
    page.locator('#snippetJSON').fill(json.dumps(snippets, ensure_ascii=False, indent=2))
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)
    page.locator('[data-page="library"]').click()
    page.locator('[data-a="newQuestion"]').click()
    page.locator('#questionEditor [data-mode="source"]').click()
    source = page.locator('#questionEditor .source')
    source.fill('$x^')
    source.press('End')
    source.press('Tab')
    expect(source).to_have_value('$x^{}')
    source.press('2')
    source.press('Tab')
    source.press('$')
    expect(source).to_have_value('$x^{2}$')
    source.press('ControlOrMeta+z')
    expect(source).to_have_value('$x^{2}')
    source.fill('$binom')
    source.press('End')
    source.press('Tab')
    source.press('n')
    source.press('Tab')
    source.press('k')
    source.press('Tab')
    source.press('$')
    expect(source).to_have_value('$\\binom{n}{k}$')
    source.fill('$jjj')
    source.press('End')
    source.press('Tab')
    source.press('x')
    source.press('Tab')
    source.press('$')
    expect(source).to_have_value('$\\begin{aligned}\n&x\n\\end{aligned}$')
    page.locator('#questionEditor [data-tool="math"]').click()
    formula = page.locator('#formulaInput')
    formula.fill('duli')
    formula.press('End')
    formula.press('Tab')
    expect(formula).to_have_value('\\perp\\!\\!\\!\\perp')
    page.keyboard.press('Escape')
    page.get_by_role('button', name='丢弃草稿', exact=True).click()
    expect(page.locator('.modal')).to_have_count(0)


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True,
        )
        page = browser.new_page(viewport={'width': 1440, 'height': 940})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto((PROJECT / 'src/renderer/index.html').as_uri())
        page.locator('[data-page="library"]').click()
        page.wait_for_selector('.qrow')
        verify_snippets(page, SNIPPETS)
        saved = page.evaluate("JSON.parse(localStorage.getItem('paperdesk-v1')).settings.snippets")
        assert saved == SNIPPETS
        assert not errors, errors
        browser.close()
    print('PASS snippet settings, symbol expansion, empty placeholders, undo and formula dialog')


if __name__ == '__main__':
    main()
