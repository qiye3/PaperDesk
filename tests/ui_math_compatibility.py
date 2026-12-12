"""验证离线粗体数学符号和两类 LaTeX 公式边界，代码内容保持原样。"""

import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


PROJECT = Path(__file__).resolve().parents[1]
SAMPLE = r"""向量 \(D=[\boldsymbol 1,X]\)，希腊字母 $\boldsymbol{\beta}$。

\[
\boldsymbol{\Sigma}^{-1}\boldsymbol{\mu}
\]

$$
\boldsymbol 1^\top e=\sum_i e_i=0
$$

行内代码：`\(\boldsymbol{\beta}\)`。

```python
formula = r"\(\boldsymbol{\beta}\)"
```
"""


def verify_math_rendering(page):
    page.evaluate(r"""source => {
        const fixture = document.createElement('div');
        fixture.id = 'mathCompatibilityFixture';
        fixture.className = 'doc';
        const escapeHTML = value => String(value).replace(/[&<>\"]/g, character => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;',
        })[character]);
        const markdown = PaperdeskMarkdown.create(escapeHTML);
        fixture.innerHTML = markdown.mdHTML(source);
        document.body.append(fixture);
        markdown.mathTypeset(fixture);
    }""", SAMPLE)
    fixture = page.locator('#mathCompatibilityFixture')
    expect(fixture.locator('[data-math]')).to_have_count(4)
    expect(fixture.locator('[data-rendered="1"]')).to_have_count(4)
    expect(fixture.locator('[data-mjx-error], [data-mml-node="merror"]')).to_have_count(0)
    expect(fixture.locator('svg [fill="red"]')).to_have_count(0)
    assert all('boldsymbol' not in text for text in fixture.locator('svg').all_text_contents())
    expect(fixture.locator('p code')).to_have_text(r'\(\boldsymbol{\beta}\)')
    expect(fixture.locator('pre code')).to_contain_text(r'\(\boldsymbol{\beta}\)')
    expect(fixture.locator('code [data-math]')).to_have_count(0)

    glyphs = page.evaluate(r"""async () => {
        const regular = await MathJax.tex2svgPromise('\\beta');
        const bold = await MathJax.tex2svgPromise('\\boldsymbol{\\beta}');
        const characters = node => Array.from(node.querySelectorAll('[data-c]'), glyph => glyph.dataset.c);
        return {regular: characters(regular), bold: characters(bold)};
    }""")
    assert glyphs['regular'] and glyphs['bold']
    assert glyphs['regular'] != glyphs['bold'], glyphs


def main():
    remote_requests = []

    def record_remote_request(request):
        if request.url.startswith(('http://', 'https://')):
            remote_requests.append(request.url)

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),
            headless=True,
        )
        page = browser.new_page()
        page.on('request', record_remote_request)
        page.goto((PROJECT / 'src/renderer/index.html').as_uri())
        page.wait_for_function('() => window.MathJax && MathJax.tex2svgPromise')
        verify_math_rendering(page)
        assert not remote_requests, remote_requests
        browser.close()
    print('PASS offline boldsymbol, math delimiters, and literal code')


if __name__ == '__main__':
    main()
