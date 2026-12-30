/* Prism 仅处理已声明的代码语言；配色来自用户的 Cursor Dark Modern。 */
(function (root, factory) {
    const prism = typeof module === 'object' && module.exports ? require('./vendor/prism.js') : root.Prism;
    const api = factory(prism);
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PaperdeskCode = api;
    }
})(globalThis, prism => {
    const aliases = {py: 'python', js: 'javascript', ts: 'typescript', 'c++': 'cpp', cc: 'cpp', hpp: 'cpp',
        sh: 'bash', shell: 'bash', zsh: 'bash', yml: 'yaml', html: 'markup', xml: 'markup', svg: 'markup',
        md: 'markdown', rs: 'rust', golang: 'go'};
    const declarations = new Set(['def', 'class', 'function', 'var', 'let', 'const', 'static', 'public', 'private',
        'protected', 'abstract', 'final', 'void', 'int', 'float', 'double', 'char', 'bool', 'long', 'short',
        'unsigned', 'signed', 'struct', 'enum', 'namespace', 'interface', 'type', 'extends', 'implements']);
    const builtinTypes = new Set(['int', 'float', 'bool', 'str', 'bytes', 'list', 'tuple', 'dict', 'set', 'frozenset', 'object']);
    const codeTailMarkup = '<br data-editor-ui="code-tail">';

    // Prism 默认把不换行空格转为普通空格；代码字符串中的空白必须原样保留。
    prism.util.encode = function encode(tokens) {
        if (tokens instanceof prism.Token) {
            return new prism.Token(tokens.type, encode(tokens.content), tokens.alias);
        }
        if (Array.isArray(tokens)) {
            return tokens.map(encode);
        }
        return tokens.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    };

    for (const name of ['python', 'javascript', 'typescript', 'jsx', 'tsx', 'c', 'cpp', 'java', 'go', 'rust', 'r']) {
        // Prism 已识别的字符串、注释和关键字优先，剩余标识符沿用 Cursor 的变量颜色。
        const grammar = prism.languages[name];
        grammar.constant = grammar.constant || /\b[A-Z][A-Z_\d]*\b/;
        grammar.variable = grammar.variable || /\b[A-Za-z_]\w*\b/;
    }
    prism.hooks.add('wrap', token => {
        if (token.type === 'keyword' && declarations.has(token.content)) {
            token.classes.push('storage');
        }
        if (token.language === 'python' && token.type === 'keyword' && ['print', 'exec'].includes(token.content)) {
            token.classes.push('function');
        }
        if (token.type === 'builtin' && builtinTypes.has(token.content)) {
            token.classes.push('type');
        }
        if (token.type === 'variable' && ['self', 'this'].includes(token.content)) {
            token.classes.push('storage');
        }
    });

    // 题干经常省略 import，只在成员访问时推断常见库名。别名仅对当前代码块生效。
    const libraries = new Set(['np', 'numpy', 'pd', 'pandas', 'torch', 'nn', 'tf', 'plt', 'scipy', 'sklearn']);

    function pythonRoles(tokens) {
        const aliases = new Set();
        const roles = [];
        let importing = false;
        let offset = 0;
        for (const [index, token] of tokens.entries()) {
            const from = offset;
            if (typeof token === 'string') {
                offset += token.length;
                if (token.includes('\n')) {
                    importing = false;
                }
                continue;
            }
            offset += token.length;
            if (token.type === 'keyword' && ['import', 'from'].includes(token.content)) {
                importing = true;
                continue;
            }
            if (token.content === ';') {
                importing = false;
            }
            if (!['variable', 'constant', 'builtin', 'class-name', 'function'].includes(token.type)) {
                continue;
            }
            const name = token.content;
            const next = tokens[index + 1];
            const member = next?.content === '.';
            const qualified = tokens[index - 1]?.content === '.';
            if (importing) {
                aliases.add(name);
            }
            if (importing || (member && !qualified && (aliases.has(name) || libraries.has(name)))) {
                roles.push({token, from, to: offset, role: 'module'});
            } else if (next?.content === '(' && token.type !== 'class-name' && !builtinTypes.has(name)) {
                roles.push({token, from, to: offset, role: 'function'});
            }
        }
        return roles;
    }

    prism.hooks.add('after-tokenize', context => {
        if (context.language === 'python') {
            for (const {token, role} of pythonRoles(context.tokens)) {
                token.type = role;
            }
        }
    });

    function pythonRanges(source) {
        return pythonRoles(prism.tokenize(source, prism.languages.python));
    }

    function escape(text) {
        return String(text).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
    }

    function language(info = '') {
        const name = info.trim().split(/\s+/)[0].toLowerCase();
        return aliases[name] || name;
    }

    function highlight(code, info) {
        const name = language(info);
        const grammar = prism.languages[name];
        // 大段日志或数据保持原样，避免在编辑过程中扫描几十万字符。
        if (typeof grammar !== 'object' || code.length > 65536) {
            return escape(code);
        }
        return prism.highlight(code, grammar, name);
    }

    // 复盘可展开十几万字的测试模板。按行分批高亮，超长数据行直接转义，不拆散或丢掉原文。
    function highlightListing(code, info) {
        if (code.length <= 65536) {
            return highlight(code, info);
        }
        const chunks = [];
        let batch = '';
        for (const line of code.split(/(?<=\n)/)) {
            if (batch.length + line.length > 32768 || line.length > 8192) {
                chunks.push(highlight(batch, info));
                batch = '';
            }
            if (line.length > 8192) {
                chunks.push(escape(line));
            } else {
                batch += line;
            }
        }
        chunks.push(highlight(batch, info));
        return chunks.join('');
    }

    function renderReview(code, info) {
        return render(code, info, highlightListing);
    }

    function render(code, info = '', colorize = highlight) {
        const name = language(info);
        const className = typeof prism.languages[name] === 'object' ? ` class="language-${escape(name)}"` : '';
        const tail = code.endsWith('\n') ? codeTailMarkup : '';
        return `<pre class="code-block"><code data-lang="${escape(info)}"${className}>${colorize(code, info)}${tail}</code></pre>`;
    }

    function capturePoint(code, node, offset) {
        if (!code.contains(node)) {
            return {node, offset};
        }
        const range = document.createRange();
        range.selectNodeContents(code);
        range.setEnd(node, offset);
        return {textOffset: range.toString().length};
    }

    function restorePoint(code, point) {
        if (point.textOffset === undefined) {
            return point;
        }
        let remaining = point.textOffset;
        const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode();
        while (node) {
            if (remaining <= node.length) {
                return {node, offset: remaining};
            }
            remaining -= node.length;
            node = walker.nextNode();
        }
        return {node: code, offset: code.childNodes.length};
    }

    function updateCodeTail(code) {
        const tail = code.querySelector('[data-editor-ui="code-tail"]');
        if (code.textContent.endsWith('\n')) {
            if (!tail) {
                const placeholder = document.createElement('br');
                placeholder.dataset.editorUi = 'code-tail';
                code.append(placeholder);
            }
        } else {
            tail?.remove();
        }
    }

    function decorate(editor, code) {
        if (!editor.root.isConnected || editor.mode !== 'rich' || !code.isConnected) {
            return;
        }
        const text = code.textContent;
        const html = highlight(text, code.dataset.lang || '') + (text.endsWith('\n') ? codeTailMarkup : '');
        if (html === code.innerHTML) {
            return;
        }
        const selection = window.getSelection();
        const editingCode = editor.rich.contains(document.activeElement) && selection?.rangeCount
            && (code.contains(selection.anchorNode) || code.contains(selection.focusNode));
        let activePoints;
        if (editingCode) {
            activePoints = [capturePoint(code, selection.anchorNode, selection.anchorOffset), capturePoint(code, selection.focusNode, selection.focusOffset)];
        }
        let savedPoints;
        if (editor.range && editor.rich.contains(editor.range.startContainer)) {
            savedPoints = [capturePoint(code, editor.range.startContainer, editor.range.startOffset), capturePoint(code, editor.range.endContainer, editor.range.endOffset)];
        }
        code.innerHTML = html;
        if (activePoints) {
            const [anchor, focus] = activePoints.map(point => restorePoint(code, point));
            selection.setBaseAndExtent(anchor.node, anchor.offset, focus.node, focus.offset);
            editor.range = selection.getRangeAt(0).cloneRange();
        } else if (savedPoints) {
            const [start, end] = savedPoints.map(point => restorePoint(code, point));
            editor.range.setStart(start.node, start.offset);
            editor.range.setEnd(end.node, end.offset);
        }
    }

    const pairs = {'(': ')', '[': ']', '{': '}'};
    const indent = '    ';

    // 两种编辑模式共用相同的文本偏移，避免高亮 span 改变缩进和光标位置。
    function codeEdit(value, start, end, key, backward = false) {
        const left = value.slice(0, start);
        const lineStart = left.lastIndexOf('\n') + 1;
        const line = left.slice(lineStart);
        const next = value[end];
        const replace = (text, anchor = start + text.length, head = anchor) =>
            ({from: start, to: end, text, anchor, head});

        if (key === 'Tab') {
            if (start === end && !backward) {
                return replace(indent);
            }
            if (start === end && backward && line.endsWith(indent)) {
                return {from: start - indent.length, to: end, text: '', anchor: start - indent.length, head: start - indent.length};
            }
            const limit = end > start && value[end - 1] === '\n' ? end - 1 : end;
            const newline = value.indexOf('\n', limit);
            const to = newline < 0 ? value.length : newline;
            let delta = 0;
            let first;
            const lines = value.slice(lineStart, to).split('\n').map((row, index) => {
                const updated = backward ? row.replace(/^(?:\t| {1,4}|\u3000{1,2})/, '') : indent + row;
                delta += updated.length - row.length;
                if (!index) {
                    first = delta;
                }
                return updated;
            });
            const anchor = Math.max(lineStart, start + first);
            return {from: lineStart, to, text: lines.join('\n'), anchor, head: Math.max(anchor, end + delta)};
        }
        if (key === 'Enter') {
            const base = line.match(/^[ \t]*/)[0];
            const prefix = line.trimEnd();
            const opener = prefix.at(-1);
            const nested = pairs[opener] || /:\s*(?:#.*)?$/.test(prefix);
            const inside = '\n' + base + (nested ? indent : '');
            const split = next && pairs[opener] === next;
            return replace(inside + (split ? '\n' + base : ''), start + inside.length);
        }
        if (key === 'Backspace' && start === end && next && pairs[left.at(-1)] === next) {
            return {from: start - 1, to: end + 1, text: '', anchor: start - 1, head: start - 1};
        }
        if (pairs[key] && (start !== end || !next || /[\s)\]},;:]/.test(next))) {
            return replace(key + value.slice(start, end) + pairs[key], start + 1, end + 1);
        }
        if (start === end && key === next && ')]}'.includes(key)) {
            return replace('', end + 1);
        }
        return null;
    }

    function bindCodeKeys(editor, target, selectedCode) {
        target.addEventListener('keydown', event => {
            const key = event.key;
            if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey
                || !['Tab', 'Enter', 'Backspace', '(', ')', '[', ']', '{', '}'].includes(key)) {
                return;
            }
            const code = selectedCode?.();
            let value, start, end;
            if (target === editor.source) {
                value = target.value;
                start = target.selectionStart;
                end = target.selectionEnd;
                const fenced = (value.slice(0, start).match(/^[ \t]*\x60{3,}/gm) || []).length % 2;
                if (!fenced && (PaperdeskEditor.inMath(target) || (key !== 'Tab' && !editor.root.closest('.correction-editor')))) {
                    return;
                }
            } else {
                if (!code || event.target.closest('[data-editor-ui]')) {
                    return;
                }
                const range = window.getSelection().getRangeAt(0);
                value = code.textContent;
                start = capturePoint(code, range.startContainer, range.startOffset).textOffset;
                end = capturePoint(code, range.endContainer, range.endOffset).textOffset;
            }
            const edit = codeEdit(value, start, end, key, event.shiftKey);
            if (!edit) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            const {from, to, text, anchor, head} = edit;
            const changed = value.slice(from, to) !== text;
            if (code) {
                const selection = window.getSelection();
                function select(a, b) {
                    const x = restorePoint(code, {textOffset: a});
                    const y = restorePoint(code, {textOffset: b});
                    selection.setBaseAndExtent(x.node, x.offset, y.node, y.offset);
                }
                if (changed) {
                    select(from, to);
                    const range = selection.getRangeAt(0);
                    range.deleteContents();
                    range.insertNode(document.createTextNode(text));
                    updateCodeTail(code);
                }
                select(anchor, head);
                editor.range = selection.getRangeAt(0).cloneRange();
            } else {
                if (changed) {
                    target.setRangeText(text, from, to);
                }
                target.setSelectionRange(anchor, head);
            }
            if (changed) {
                const inputType = key === 'Enter' ? 'insertLineBreak' : key === 'Backspace' ? 'deleteContentBackward' : 'insertText';
                target.dispatchEvent(new InputEvent('input', {bubbles: true, inputType, data: text}));
            }
        });
    }


    function bindEditor(editor) {
        bindCodeKeys(editor, editor.source);
        bindCodeKeys(editor, editor.rich, selectedCode);
        const timers = new WeakMap();
        function selectedCode() {
            const selection = window.getSelection();
            const anchor = selection?.anchorNode;
            const element = anchor?.nodeType === Node.ELEMENT_NODE ? anchor : anchor?.parentElement;
            const code = element?.closest('pre.code-block code');
            if (!code || !editor.rich.contains(code) || !selection.rangeCount) {
                return null;
            }
            const range = selection.getRangeAt(0);
            if (!code.contains(range.startContainer) || !code.contains(range.endContainer)) {
                return null;
            }
            return code;
        }

        function insertCodeText(text, inputType) {
            const code = selectedCode();
            const selection = window.getSelection();
            const range = selection.getRangeAt(0);
            range.deleteContents();
            const node = document.createTextNode(text);
            range.insertNode(node);
            // 尾行需有 BR 承接光标，否则 Chromium 会把光标吸回换行之前。
            updateCodeTail(code);
            range.setStartAfter(node);
            range.collapse(true);
            selection.removeAllRanges();
            selection.addRange(range);
            editor.range = range.cloneRange();
            editor.rich.dispatchEvent(new InputEvent('input', {bubbles: true, inputType, data: text}));
        }

        editor.rich.addEventListener('beforeinput', event => {
            if (!event.isComposing && ['insertParagraph', 'insertLineBreak'].includes(event.inputType) && selectedCode()) {
                // 浏览器默认插入的 BR 不在 textContent 中，显式插入源码换行。
                event.preventDefault();
                insertCodeText('\n', 'insertLineBreak');
            }
        });
        editor.rich.addEventListener('paste', event => {
            if (!selectedCode()) {
                return;
            }
            if (event.defaultPrevented) {
                event.stopImmediatePropagation();
                return;
            }
            const text = event.clipboardData.getData('text/plain');
            if (text) {
                event.preventDefault();
                event.stopImmediatePropagation();
                insertCodeText(text, 'insertFromPaste');
            }
        }, true);

        function schedule(event) {
            if (event.isComposing) {
                return;
            }
            const code = selectedCode();
            if (!code) {
                return;
            }
            clearTimeout(timers.get(code));
            timers.set(code, setTimeout(() => decorate(editor, code), 160));
        }
        editor.rich.addEventListener('compositionstart', () => clearTimeout(timers.get(selectedCode())));
        editor.rich.addEventListener('input', schedule);
        editor.rich.addEventListener('compositionend', schedule);
    }

    return {render, renderReview, highlight, language, bindEditor, pythonRanges, codeEdit};
});
