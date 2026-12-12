"""测量 SVG 数学基线与相邻文字基线，覆盖不同字号与行距。"""

from pathlib import Path
import os

from playwright.sync_api import sync_playwright, expect

PROJECT = Path(__file__).resolve().parents[1]


def verify_inline_math_baseline(page):
    page.evaluate(r'''() => {
        const fixture = document.createElement('div');
        fixture.id = 'mathBaselineFixture';
        fixture.className = 'doc';
        fixture.style.cssText = 'position:fixed;top:100px;left:100px;width:800px;z-index:999;background:white;color:black;padding:20px';
        const markdown = PaperdeskMarkdown.create(value => String(value));
        fixture.innerHTML = markdown.mdHTML('文字 $x$ 接着 $g$ 以及 $x_1$ 和 $\\frac{a}{b}$。');
        document.body.append(fixture);
        for (const formula of fixture.querySelectorAll('.formula-inline')) {
            const marker = document.createElement('span');
            marker.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
            formula.before(marker);
        }
        markdown.mathTypeset(fixture);
    }''')
    expect(page.locator('#mathBaselineFixture [data-rendered="1"]')).to_have_count(4)
    for font_size in [14, 20, 24]:
        for line_height in [1.4, 1.9, 2.4]:
            page.locator('#mathBaselineFixture').evaluate('''(element, settings) => {
                element.style.fontSize = settings.fontSize + 'px';
                element.style.lineHeight = settings.lineHeight;
            }''', {'fontSize': font_size, 'lineHeight': line_height})
            offsets = page.locator('#mathBaselineFixture .formula-inline').evaluate_all('''elements => elements.map(element => {
                const svg = element.querySelector('svg');
                const baseline = element.previousElementSibling.getBoundingClientRect().top;
                return {formula: element.dataset.math, difference: svg.getScreenCTM().f - baseline};
            })''')
            assert all(abs(item['difference']) < 0.75 for item in offsets), (font_size, line_height, offsets)
    page.locator('#mathBaselineFixture').evaluate('element => element.remove()')


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),
            headless=True,
        )
        page = browser.new_page(viewport={'width': 1440, 'height': 940})
        page.goto((PROJECT / 'src/renderer/index.html').as_uri())
        page.locator('[data-page="library"]').click()
        expect(page.locator('.qrow').first).to_be_visible()
        verify_inline_math_baseline(page)
        browser.close()
    print('PASS inline formula baselines align with text across reading sizes and line heights')


if __name__ == '__main__':
    main()
