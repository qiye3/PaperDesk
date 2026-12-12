/* 离线匹配 Latex Suite 字符串、正则与选区缩写，不执行配置中的 JavaScript。 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./latex-suite-snippets.js'));
    } else {
        root.PaperdeskSnippetEngine = factory(root.PaperdeskLatexSnippets);
    }
})(globalThis, defaults => {
    const bracketClosers = new Map([
        ['(', ')'], ['[', ']'], ['{', '}'], ['|', '|'], ['\\{', '\\}'],
        ['\\left(', '\\right)'], ['\\left[', '\\right]'], ['\\left\\{', '\\right\\}'],
        ['\\left|', '\\right|'], ['\\left<', '\\right>'],
        ['\\langle', '\\rangle'], ['\\lceil', '\\rceil'], ['\\lfloor', '\\rfloor'],
        ['\\lvert', '\\rvert'], ['\\lVert', '\\rVert'],
    ]);
    const bracketTokens = [...new Set([...bracketClosers.keys(), ...bracketClosers.values()])];
    const bracketPattern = new RegExp(bracketTokens.sort((left, right) => right.length - left.length)
        .map(token => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');

    function compile(templates, custom) {
        const overrides = new Set(Object.keys(custom));
        const defaultTriggers = new Set(defaults.filter(rule => !rule.regex).map(rule => rule.trigger));
        const rules = defaults.filter(rule => !overrides.has(rule.trigger)).map(rule => ({...rule}));
        for (const [trigger, replacement] of Object.entries({...templates, ...custom})) {
            if (!overrides.has(trigger) && defaultTriggers.has(trigger)) {
                continue;
            }
            rules.push({trigger, replacement, options: 'mA', legacy: true, priority: overrides.has(trigger) ? 2 : -2});
        }
        for (const rule of rules) {
            if (rule.regex) {
                rule.pattern = new RegExp('(?:' + rule.trigger + ')$');
            }
            rule.ambiguous = rule.legacy && rules.some(other => !other.regex && other.trigger !== rule.trigger && other.trigger.startsWith(rule.trigger));
        }
        return rules.sort((left, right) => (right.priority || 0) - (left.priority || 0) || right.trigger.length - left.trigger.length);
    }

    function insideCommand(prefix, names) {
        const stack = [];
        for (const match of prefix.matchAll(/\\([A-Za-z]+)\{|\^\{|\\.|[{}]/g)) {
            if (match[1]) {
                stack.push(match[1]);
            } else if (match[0] === '^{') {
                stack.push('^');
            } else if (match[0] === '{') {
                stack.push('');
            } else if (match[0] === '}') {
                stack.pop();
            }
        }
        return stack.some(name => names.includes(name));
    }

    function matchesMode(rule, mode) {
        if (mode === 'text') {
            return rule.options.includes('t');
        }
        return rule.options.includes('m') || rule.options.includes(mode === 'inline' ? 'n' : 'M');
    }

    function identityMatrix(size) {
        const rows = [];
        for (let row = 0; row < size; row++) {
            const cells = [];
            for (let column = 0; column < size; column++) {
                cells.push(column === row ? '1' : '0');
            }
            rows.push(cells.join(' & '));
        }
        return '\\begin{pmatrix}\n' + rows.join(' \\\\\n') + '\n\\end{pmatrix}';
    }

    function expansionPairs(text, position, slots) {
        if (!slots.length) {
            return [];
        }
        const stack = [];
        const pairs = [];
        const placeholders = slots.flatMap(slot => [slot, ...slot.mirrors]);
        for (const match of text.matchAll(bracketPattern)) {
            const token = match[0];
            const opening = stack.at(-1);
            if (opening?.closing === token) {
                stack.pop();
                const pair = {
                    openStart: position + opening.start,
                    openEnd: position + opening.end,
                    closeStart: position + match.index,
                    closeEnd: position + match.index + token.length,
                };
                // 只关联围住模板占位符的括号，选区或捕获文本里的原有括号不参与联删。
                if (placeholders.some(slot => slot.start >= pair.openEnd && slot.end <= pair.closeStart)) {
                    pairs.push(pair);
                }
            } else if (bracketClosers.has(token)) {
                stack.push({start: match.index, end: match.index + token.length, closing: bracketClosers.get(token)});
            }
        }
        return pairs;
    }

    function parseReplacement(replacement, position, legacy) {
        const pattern = legacy ? /\$\{(\d+):([^}]*)\}/g : /\$(?:\{(\d+):([^}]*)\}|(\d+))/g;
        const groups = new Map();
        let text = '';
        let previousEnd = 0;
        for (const match of replacement.matchAll(pattern)) {
            text += replacement.slice(previousEnd, match.index);
            const order = Number(match[1] ?? match[3]);
            const existing = groups.get(order);
            const value = existing ? existing.value : (match[2] || '');
            const range = {start: position + text.length, end: position + text.length + value.length};
            text += value;
            if (existing) {
                existing.mirrors.push(range);
            } else {
                groups.set(order, {order, ...range, value, mirrors: []});
            }
            previousEnd = match.index + match[0].length;
        }
        text += replacement.slice(previousEnd);
        const slots = [...groups.values()].sort((left, right) => left.order - right.order);
        const select = slots.length ? [slots[0].start, slots[0].end] : [position, position + text.length];
        return {text, slots, select, pairs: expansionPairs(text, position, slots)};
    }

    function fractionStart(value, end, boundary) {
        const openingBrackets = {')': '(', ']': '[', '}': '{'};
        const stack = [];
        for (let index = end - 1; index >= boundary; index--) {
            const character = value[index];
            if (openingBrackets[character]) {
                stack.push(openingBrackets[character]);
            } else if ('([{'.includes(character)) {
                if (!stack.length) {
                    return index + 1;
                }
                if (stack.pop() !== character) {
                    return null;
                }
            } else if (!stack.length && ' \n\r\t$+-='.includes(character)) {
                return index + 1;
            }
        }
        return stack.length ? null : boundary;
    }

    function unwrapNumerator(numerator) {
        if (!numerator.startsWith('(') || !numerator.endsWith(')')) {
            return numerator;
        }
        let depth = 0;
        for (let index = 0; index < numerator.length; index++) {
            if (numerator[index] === '(') {
                depth++;
            } else if (numerator[index] === ')') {
                depth--;
                if (!depth) {
                    return index === numerator.length - 1 ? numerator.slice(1, -1) : numerator;
                }
            }
        }
        return numerator;
    }

    function autoFraction(value, start, end, boundary = 0) {
        const prefix = value.slice(boundary, start);
        if (insideCommand(prefix, ['text', 'textrm', 'textnormal', 'textsf', 'texttt', 'operatorname', 'begin', 'end', '^', 'pu'])) {
            return null;
        }
        const numeratorStart = start === end ? fractionStart(value, end, boundary) : start;
        if (numeratorStart === null || numeratorStart >= end) {
            return null;
        }
        const numerator = unwrapNumerator(value.slice(numeratorStart, end));
        const fraction = '\\frac{' + numerator + '}';
        // 分子是用户原文；只解析分母模板，避免把分子中的 $ 当成占位符。
        const denominator = parseReplacement('{$0}$1', numeratorStart + fraction.length, false);
        return {start: numeratorStart, end, ...denominator, text: fraction + denominator.text};
    }

    function match(value, start, end, rules, {automatic = false, mode = 'block', visualTrigger = '', boundary = false} = {}) {
        if (start !== end && !visualTrigger) {
            return null;
        }
        const prefix = value.slice(0, start);
        if (mode !== 'text' && insideCommand(prefix, ['text', 'textrm', 'textnormal', 'textsf', 'texttt', 'operatorname', 'begin', 'end'])) {
            return null;
        }
        const line = '\n' + prefix;
        for (const rule of rules) {
            const visual = typeof rule.replacement === 'string' && rule.replacement.includes('${VISUAL}');
            if (!matchesMode(rule, mode) || visual !== Boolean(visualTrigger) || (automatic && !rule.options.includes('A'))) {
                continue;
            }
            if (automatic && rule.ambiguous && !boundary) {
                continue;
            }
            let position;
            let replacement = rule.replacement;
            if (visual) {
                if (rule.trigger !== visualTrigger || start === end) {
                    continue;
                }
                position = start;
                replacement = replacement.replaceAll('${VISUAL}', value.slice(start, end));
            } else if (rule.regex) {
                const captures = rule.pattern.exec(line);
                if (!captures) {
                    continue;
                }
                position = captures.index - 1;
                if (rule.transform === 'identity') {
                    replacement = identityMatrix(Number(captures[1]));
                } else {
                    replacement = replacement.replace(/\[\[(\d+)\]\]/g, (_token, index) => captures[Number(index) + 1]);
                }
                if (position < 0) {
                    position = 0;
                    replacement = replacement.slice(1);
                }
            } else {
                if (!prefix.endsWith(rule.trigger)) {
                    continue;
                }
                position = start - rule.trigger.length;
                const before = prefix.slice(0, position);
                if (/^[A-Za-z]/.test(rule.trigger) && /\\[A-Za-z]*$/.test(before)) {
                    continue;
                }
                const wordBoundary = rule.options.includes('w') || (rule.legacy && !automatic && /^[A-Za-z]/.test(rule.trigger));
                if (wordBoundary && /[A-Za-z0-9_]$/.test(before)) {
                    continue;
                }
                if (rule.legacy && before.endsWith('\\')) {
                    continue;
                }
            }
            if ((rule.trigger === '([A-Za-z])(\\d)' && insideCommand(prefix, ['pu'])) || (rule.trigger === '->' && insideCommand(prefix, ['ce']))) {
                continue;
            }
            const parsed = parseReplacement(replacement, position, rule.legacy);
            return {start: position, end, ...parsed};
        }
        return null;
    }

    return {compile, match, parseReplacement, autoFraction};
});
