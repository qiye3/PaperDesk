const test = require('node:test');
const assert = require('node:assert/strict');
const code = require('../src/renderer/code-highlighter.js');

function textContent(html) {
    return html.replace(/<\/?span[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

test('declared languages and common aliases produce syntax tokens without changing source text', () => {
    const samples = {
        py: 'def average(values):\n\t# comment\n\treturn sum(values) / len(values)',
        'c++': '#include <vector>\nint main() { return 0; }',
        js: 'const text = "<script>";\nconsole.log(text);',
        ts: 'interface Point { x: number; y: number; }',
        sql: 'SELECT COUNT(*) FROM answers WHERE score >= 3;',
        json: '{"answer": true, "score": 0}',
        bash: 'echo "$HOME" # local command',
        rust: 'fn main() { println!("hello"); }',
        html: '<div title="x">& data</div>',
    };
    for (const [language, source] of Object.entries(samples)) {
        const html = code.highlight(source, language);
        assert.match(html, /class="token /, language);
        assert.equal(textContent(html), source, language);
    }
    assert.match(code.highlight(samples.py, 'python'), /keyword storage">def/);
    assert.match(code.highlight(samples.py, 'python'), /keyword">return/);
});

test('literal Unicode, tabs and empty lines survive highlighting; unknown languages stay inert', () => {
    const source = 'value = "中文\u00a0λ"\n\n\tprint(value)\n';
    assert.equal(textContent(code.highlight(source, 'python')), source);
    const unknown = code.render('<script>alert("x")</script>', 'unknown" onclick="run');
    assert.doesNotMatch(unknown, /<script| onclick="run/);
    assert.match(unknown, /&lt;script&gt;/);
    assert.equal(textContent(code.highlight('a < b && c > d', 'text')), 'a < b && c > d');
    const large = 'print("unchanged")\n'.repeat(5000);
    assert.equal(textContent(code.highlight(large, 'python')), large);
});

test('Python 包名、别名和函数调用采用不同颜色，片段间不共享别名', () => {
    const source = 'import numpy as np  \nimport torch as lib\n# lib.run()\nnp.mean(x) + lib.sum(x)';
    const html = code.highlight(source, 'python');
    assert.equal(textContent(html), source);
    assert.match(html, /token module">numpy/);
    assert.match(html, /token module">np/);
    assert.match(html, /token function">mean/);
    assert.match(html, /token comment"># lib.run/);
    const ranges = code.pythonRanges(source);
    const modules = ranges.filter(item => item.role === 'module').map(item => source.slice(item.from, item.to));
    assert.deepEqual(modules, ['numpy', 'np', 'torch', 'lib', 'np', 'lib']);
    const snippet = code.highlight('np.sum(x) + lib.sum(x)', 'py');
    assert.match(snippet, /token module">np/);
    assert.match(snippet, /token variable">lib/);
});
