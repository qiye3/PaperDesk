const test = require('node:test');
const assert = require('node:assert/strict');
const editor = require('../src/renderer/editor-tools.js');
const engine = require('../src/renderer/snippet-engine.js');
const defaults = require('../src/renderer/latex-suite-snippets.js');

test('symbol triggers expand after variables and preserve escaped symbols', () => {
    const snippets = {'^': '^{${1:}}${2:}', '@a': '\\alpha', '->': '\\to'};
    assert.equal(editor.expand('x^', 2, 2, snippets).text, '^{}');
    assert.equal(editor.expand('x^', 2, 2, snippets).start, 1);
    assert.equal(editor.expand('@a', 2, 2, snippets).text, '\\alpha');
    assert.equal(editor.expand('x->', 3, 3, snippets).text, '\\to');
    assert.equal(editor.expand('\\^', 2, 2, snippets), null);
    assert.equal(editor.expand('\\frac', 5, 5), null);
    assert.equal(editor.expand('myfrac', 6, 6), null);
    assert.equal(editor.expand('frac', 0, 4), null);
    assert.equal(editor.expand('frac', 4, 4).text, '\\frac{a}{b}');
});

test('converted Obsidian templates retain empty slots and multiline math', () => {
    const snippets = {
        jjj: '\\begin{aligned}\n&${1:}\n\\end{aligned}${2:}',
        binom: '\\binom{${1:}}{${2:}}',
    };
    const aligned = editor.expand('jjj', 3, 3, snippets);
    assert.equal(aligned.text, '\\begin{aligned}\n&\n\\end{aligned}');
    assert.deepEqual(aligned.select, [17, 17]);
    assert.equal(aligned.slots[1].start, aligned.text.length);
    const binomial = editor.expand('binom', 5, 5, snippets);
    assert.equal(binomial.text, '\\binom{}{}');
    assert.deepEqual(binomial.slots.map(slot => [slot.start, slot.end]), [[7, 7], [9, 9]]);
});

test('settings accept literal trigger symbols and reject template delimiters', () => {
    for (const trigger of ['^', '@a', '//', 'mathbb', 'AAA']) {
        assert.equal(editor.isValidTrigger(trigger), true);
    }
    for (const trigger of ['', 'has space', '\\alpha', '$', '{x}', 'line\nbreak']) {
        assert.equal(editor.isValidTrigger(trigger), false);
    }
});

test('automatic math context excludes prose, escaped dollars and code', () => {
    assert.equal(editor.mathContext('文字 jjj', 6), null);
    assert.equal(editor.mathContext('\\$jjj', 5), null);
    assert.equal(editor.mathContext('`$jjj`', 6), null);
    assert.equal(editor.mathContext('```tex\n$jjj', 11), null);
    assert.equal(editor.mathContext('$x$ jjj', 7), null);
    assert.equal(editor.mathContext('$$\nx', 4).delimiter, '$$');
    assert.equal(editor.mathContext('$x', 2).delimiter, '$');
});

test('Latex Suite defaults cover symbols, regex rules, modes and identity matrices', () => {
    const rules = engine.compile(editor.templates, {});
    for (const definition of defaults) {
        assert(rules.some(rule => rule.trigger === definition.trigger && rule.options === definition.options));
    }
    const cases = {
        '@a': '\\alpha', 'xsr': '^{2}', 'x1': 'x_{1}',
        xhat: '\\hat{x}', alpha: '\\alpha', '\\alphax': '\\alpha x',
        '//': '\\frac{}{}', '->': '\\to', RR: '\\mathbb{R}',
    };
    for (const [input, expected] of Object.entries(cases)) {
        assert.equal(editor.expand(input, input.length, input.length).text, expected, input);
    }
    assert.equal(editor.expand('iden2', 5, 5).text, '\\begin{pmatrix}\n1 & 0 \\\\\n0 & 1\n\\end{pmatrix}');
    assert.equal(engine.match('pmat', 4, 4, rules, {mode: 'inline'}).text, '\\begin{pmatrix}\\end{pmatrix}');
    assert.equal(engine.match('pmat', 4, 4, rules, {mode: 'block'}).text, '\\begin{pmatrix}\n\n\\end{pmatrix}');
    assert.equal(editor.expandText('mk', 2).text, '$$');
    assert.equal(editor.expandText('dm', 2).text, '$$\n\n$$');
    assert.equal(editor.expandText('worddm', 6), null);
    assert.equal(engine.match('sr', 2, 2, rules, {mode: 'text'}), null);
});

test('Suite captures, linked placeholders, visual selections and custom overrides stay distinct', () => {
    const rules = engine.compile(editor.templates, {});
    const environment = editor.expand('beg', 3, 3);
    assert.equal(environment.text, '\\begin{}\n\n\\end{}');
    assert.equal(environment.slots[0].mirrors.length, 1);
    assert.equal(engine.match('x+y', 0, 3, rules, {visualTrigger: 'S'}).text, '\\sqrt{ x+y }');
    assert.equal(engine.match('x+y', 0, 3, rules), null);
    assert.equal(editor.expand('@a', 2, 2, {'@a': '\\customAlpha'}).text, '\\customAlpha');
    assert.equal(editor.expand('\\text{sr', 8, 8), null);
    assert.equal(editor.expand('\\pu{x1', 6, 6), null);
    assert.equal(editor.expand('\\ce{->', 6, 6), null);
    assert.equal(engine.match('\\sum', 4, 4, rules, {automatic: true}), null);
    const sum = editor.expand('\\sum', 4, 4);
    assert.equal(sum.text, '\\sum_{i=1}^{N} ');
    assert.deepEqual(sum.slots.map(slot => slot.value), ['i', '1', 'N', '']);
});

test('auto fractions retain the numerator, stop at operators and honor excluded contexts', () => {
    const cases = {
        '1': '\\frac{1}{}',
        '12': '\\frac{12}{}',
        'x_{1}': '\\frac{x_{1}}{}',
        'a+b': '\\frac{b}{}',
        '(a+b)': '\\frac{a+b}{}',
        '(a)(b)': '\\frac{(a)(b)}{}',
    };
    for (const [input, expected] of Object.entries(cases)) {
        const result = engine.autoFraction(input, input.length, input.length);
        assert.equal(result.text, expected);
        assert.equal(result.select[0], result.start + result.text.length - 1);
    }
    assert.equal(engine.autoFraction('a+b', 0, 3).text, '\\frac{a+b}{}');
    assert.equal(engine.autoFraction('\\$1', 0, 3).text, '\\frac{\\$1}{}');
    for (const input of ['', 'a+', 'x)', '\\text{1', 'x^{1', '\\pu{1']) {
        assert.equal(engine.autoFraction(input, input.length, input.length), null, input);
    }
});
