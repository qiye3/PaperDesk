// Editor UI is independent of workspace, storage and exam management.
window.PaperdeskEditorUI={create({$, $$, esc, ic, mdHTML, htmlMD, formula, mathTypeset, editors, getExam, getSettings, toast, readData, pickFile, openModal, closeModal, setModalCleanup}){
const voiceTool = window.paperdesk?.dictate ? `
    <button type="button" class="ib" data-dictate aria-label="语音输入" aria-keyshortcuts="Meta+Shift+D"
        title="语音输入（⌘⇧D）· 使用 macOS 听写，按 Esc 结束">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="9" y="2" width="6" height="13" rx="3"/>
            <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6"/>
        </svg>
    </button>` : '';

function editorHTML(id,value,placeholder='在这里输入 Markdown 或数学推导…'){return `<div class="editor" id="${id}"><div class="editorbar"><button class="ib" data-tool="bold" title="加粗">B</button><button class="ib" data-tool="italic" title="斜体"><i>I</i></button><button class="ib" data-tool="h2" title="二级标题">H₂</button><button class="ib" data-tool="ul" title="列表">≡</button><button class="ib" data-tool="ol" title="编号列表">1.</button><span class="barsep"></span><button class="ib" data-tool="math" title="行内公式">∑</button><button class="ib" data-tool="mathblock" title="独立公式（⌘M）">ƒ(x)</button><button class="ib" data-tool="table" title="插入表格">▦</button><button class="ib table-tool" data-tool="addRow" title="在当前表格增加一行">+行</button><button class="ib table-tool" data-tool="addCol" title="在当前表格增加一列">+列</button><button class="ib table-tool" data-tool="delRow" title="删除当前数据行">−行</button><button class="ib table-tool" data-tool="delCol" title="删除当前列">−列</button><button class="ib" data-tool="image" title="插入图片">${ic('image')}</button>${voiceTool}<button class="ib" data-tool="undo" title="撤销">↶</button><button class="ib" data-tool="redo" title="重做">↷</button><div class="mode"><button data-mode="rich" class="active">实时编辑</button><button data-mode="source">源码</button></div></div><div class="editable doc" data-placeholder="${esc(placeholder)}" contenteditable="true" spellcheck="false">${mdHTML(value)}</div><textarea spellcheck="false" class="source hidden" placeholder="${esc(placeholder)}">${esc(value)}</textarea><div class="editfooter"><span>Markdown · LaTeX</span><span data-count>${value.length} 字符</span></div></div>`}
// 普通文本框在自身的公式快捷键处理之后再缩进，沿用浏览器的撤销和 input 事件。
document.addEventListener('keydown', event => {
    const input = event.target;
    if (event.key !== 'Tab' || event.defaultPrevented || event.isComposing || event.altKey ||
        event.metaKey || event.ctrlKey || input.readOnly || input.disabled ||
        !input.matches('#fillAnswer, #questionFeedback, #mistakeNote, textarea[data-part], .code-config-source')) return;
    if (input.id === 'fillAnswer' && PaperdeskEditor.inMath(input)) return;
    const {value, selectionStart, selectionEnd} = input;
    const edit = PaperdeskCode.codeEdit(value, selectionStart, selectionEnd, 'Tab', event.shiftKey);
    event.preventDefault();
    if (value.slice(edit.from, edit.to) === edit.text) return;
    if (input.maxLength >= 0 && value.length + edit.text.length - (edit.to - edit.from) > input.maxLength) return;
    input.setSelectionRange(edit.from, edit.to);
    document.execCommand(edit.text ? 'insertText' : 'delete', false, edit.text);
    input.setSelectionRange(edit.anchor, edit.head);
});

// 正文用两个全角空格，避免 Markdown 把行首四个半角空格解析成代码块。
function bindParagraphIndent(editor) {
    const rich = editor.rich;
    const indent = '\u3000\u3000';
    const blocks = 'p,li,h1,h2,h3,h4,h5,h6,div';
    const element = node => node.nodeType === Node.TEXT_NODE ? node.parentElement : node;

    function removeIndent(node, offset) {
        if (node.nodeType !== Node.TEXT_NODE) {
            node = node.childNodes[offset - 1];
            offset = node?.length;
        }
        if (node?.nodeType !== Node.TEXT_NODE) return false;
        const spaces = node.data.slice(0, offset).match(/(?:\u3000{1,2}|[ \u00a0]{1,4}|\t)$/);
        if (!spaces) return false;
        node.deleteData(offset - spaces[0].length, spaces[0].length);
        return true;
    }

    function changeBlock(block, backward) {
        if (!backward) {
            block.prepend(indent);
            return true;
        }
        const node = block.firstChild;
        if (node?.nodeType !== Node.TEXT_NODE) return false;
        const spaces = node.data.match(/^(?:\u3000{1,2}|[ \u00a0]{1,4}|\t)/);
        if (!spaces) return false;
        node.deleteData(0, spaces[0].length);
        return true;
    }

    rich.addEventListener('keydown', event => {
        if (event.key !== 'Tab' || event.defaultPrevented || event.isComposing || event.altKey ||
            event.metaKey || event.ctrlKey || event.target !== rich) return;
        const selection = window.getSelection();
        if (!selection.rangeCount) return;
        const range = selection.getRangeAt(0);
        const start = element(range.startContainer);
        const end = element(range.endContainer);
        const excluded = 'pre,table,[data-editor-ui],[contenteditable="false"]';
        if (!rich.contains(start) || !rich.contains(end) || start.closest(excluded) || end.closest(excluded)) return;
        event.preventDefault();
        event.stopPropagation();

        if (range.collapsed && !event.shiftKey) {
            const node = document.createTextNode(indent);
            range.insertNode(node);
            range.setStart(node, node.length);
            range.collapse(true);
        } else if (range.collapsed) {
            const block = start.closest(blocks);
            if (!removeIndent(range.startContainer, range.startOffset) && !changeBlock(block, true)) return;
        } else {
            const selected = [...rich.querySelectorAll(blocks)].filter(block =>
                !block.closest(excluded) && range.intersectsNode(block) && !block.querySelector(blocks));
            if (!selected.length || (range.startContainer === rich.firstChild && rich.firstChild.nodeType === Node.TEXT_NODE)) {
                selected.unshift(rich);
            }
            let changed = false;
            for (const block of selected) {
                changed = changeBlock(block, event.shiftKey) || changed;
            }
            if (!changed) return;
        }
        const parent = element(range.commonAncestorContainer);
        parent.normalize();
        selection.removeAllRanges();
        selection.addRange(range);
        editor.range = range.cloneRange();
        rich.dispatchEvent(new InputEvent('input', {bubbles: true, inputType: 'insertReplacementText'}));
    });
}


function initEditor(id, value, onChange) {
const root = document.getElementById(id);
if (!root) {
    return;
}
const e = {
    root,
    rich: root.querySelector('.editable'),
    source: root.querySelector('.source'),
    mode: 'rich',
    value,
    onChange,
    range: null,
    canonical: htmlMD(root.querySelector('.editable')),
    history: [value],
    historySelections: [null],
    historyPos: 0,
    inlineFormula: null,
};
editors.set(id, e);
function notify() {
    root.querySelector('[data-count]').textContent = e.value.length + ' 字符';
    onChange?.(e.value);
}
function historySelection() {
    const active = e.inlineFormula;
    if (e.mode === 'source') {
        return {kind: 'source', start: e.source.selectionStart, end: e.source.selectionEnd};
    }
    if (active?.input.isConnected) {
        return {kind: 'formula', start: active.input.selectionStart, end: active.input.selectionEnd};
    }
    return null;
}
function record({silent = false} = {}) {
    let nextValue;
    if (e.mode === 'rich') {
        nextValue = htmlMD(e.rich);
        if (nextValue === e.canonical) {
            return;
        }
        e.canonical = nextValue;
    } else {
        nextValue = e.source.value;
    }
    if (nextValue === e.value) {
        return;
    }
    e.value = nextValue;
    e.history.splice(e.historyPos + 1);
    e.historySelections.splice(e.historyPos + 1);
    e.history.push(nextValue);
    e.historySelections.push(historySelection());
    while (e.history.length > 1 && (e.history.length > 80 || e.history.reduce((total, entry) => total + entry.length, 0) > 16 * 1024 * 1024)) {
        e.history.shift();
        e.historySelections.shift();
    }
    e.historyPos = e.history.length - 1;
    if (!silent) {
        notify();
    }
}
function restoreInlineHistory(value, selection) {
    const active = e.inlineFormula;
    if (e.mode !== 'rich' || !active?.input.isConnected) {
        return false;
    }
    const formulas = [...e.rich.querySelectorAll('[data-math]')];
    const container = document.createElement('div');
    container.innerHTML = mdHTML(value);
    const restored = container.querySelectorAll('[data-math]')[formulas.indexOf(active.node)];
    if (!restored) {
        return false;
    }
    const current = active.node.dataset.math;
    active.node.dataset.math = restored.dataset.math;
    const sameDocument = htmlMD(e.rich) === value;
    active.node.dataset.math = current;
    if (!sameDocument) {
        return false;
    }
    // 仅公式内容变化时保留输入框，工具栏撤销与快捷键都留在原位置编辑。
    active.node.dataset.math = restored.dataset.math;
    active.node.dataset.rendered = '0';
    active.node.textContent = restored.dataset.math || '…';
    active.input.value = restored.dataset.math;
    e.canonical = htmlMD(e.rich);
    active.input.focus();
    const start = selection?.kind === 'formula' ? selection.start : active.input.value.length;
    const end = selection?.kind === 'formula' ? selection.end : start;
    active.input.setSelectionRange(start, end);
    active.input.dispatchEvent(new Event('input'));
    mathTypeset(active.node);
    return true;
}
function historyStep(delta) {
    const index = e.historyPos + delta;
    if (index < 0 || index >= e.history.length) {
        return;
    }
    e.historyPos = index;
    e.value = e.history[index];
    e.source.value = e.value;
    const selection = e.historySelections[index];
    if (restoreInlineHistory(e.value, selection)) {
        notify();
        return;
    }
    e.inlineFormula = null;
    e.rich.innerHTML = mdHTML(e.value);
    prepareFormulaCarets();
    e.canonical = htmlMD(e.rich);
    e.range = null;
    mathTypeset(e.rich);
    notify();
    if (e.mode === 'source') {
        e.source.focus();
        const start = selection?.kind === 'source' ? selection.start : e.value.length;
        const end = selection?.kind === 'source' ? selection.end : start;
        e.source.setSelectionRange(start, end);
        e.source.dispatchEvent(new Event('input'));
    } else {
        focusRange();
    }
}
function undoKeys(event) {
    if (event.isComposing || event.target.closest('[data-editor-ui]')) {
        return;
    }
    const key = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && !event.altKey && (key === 'z' || key === 'y')) {
        event.preventDefault();
        historyStep(key === 'y' || event.shiftKey ? 1 : -1);
    }
}
e.rich.addEventListener('keydown', undoKeys);
e.record = record;
function rangeSave() {
    const selection = window.getSelection();
    if (selection?.rangeCount && e.rich.contains(selection.anchorNode)) {
        e.range = selection.getRangeAt(0).cloneRange();
    }
}
function focusRange() {
    e.rich.focus();
    const selection = window.getSelection();
    const anchor = e.range?.startContainer;
    const element = anchor?.nodeType === 1 ? anchor : anchor?.parentElement;
    // 公式渲染节点不可编辑，鼠标落在公式内部时将插入点移到正文末尾。
    const locked = element?.closest('[contenteditable="false"]');
    if (anchor && e.rich.contains(anchor) && !locked) {
        selection.removeAllRanges();
        selection.addRange(e.range);
        return;
    }
    const range = document.createRange();
    range.selectNodeContents(e.rich);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
}
const dictate = root.querySelector('[data-dictate]');
if (dictate) {
    function startDictation() {
        const target = e.mode === 'source' ? e.source : e.rich;
        if (!root.isConnected || target.readOnly || target.disabled || getExam()?.stage === 'upload') {
            return;
        }
        if (target === e.rich) {
            rangeSave();
            focusRange();
        } else {
            target.focus();
        }
        if (document.activeElement === target) {
            window.paperdesk.dictate().catch(error => toast(error.message));
        }
    }
    // 工具栏点击不应夺走选区，也不应触发订正编辑器的失焦保存。
    dictate.onmousedown = event => event.preventDefault();
    dictate.onclick = startDictation;
    root.addEventListener('keydown', event => {
        if (event.defaultPrevented || event.isComposing || !event.metaKey || !event.shiftKey ||
            event.ctrlKey || event.altKey || event.code !== 'KeyD' ||
            (event.target !== e.source && event.target !== e.rich)) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) {
            startDictation();
        }
    });
}
function insert(html, text) {
    if (!root.isConnected || getExam()?.stage === 'upload') {
        return;
    }
    if (e.mode === 'source') {
        e.source.setRangeText(text, e.source.selectionStart, e.source.selectionEnd, 'end');
        e.source.focus();
    } else {
        focusRange();
        if (!document.execCommand('insertHTML', false, html)) {
            // 正文只含不可编辑公式时，Chromium 可能拒绝原生插入。
            const selection = window.getSelection();
            const range = selection.getRangeAt(0);
            const fragment = range.createContextualFragment(html);
            const last = fragment.lastChild;
            range.deleteContents();
            range.insertNode(fragment);
            range.setStartAfter(last);
            range.collapse(true);
            selection.removeAllRanges();
            selection.addRange(range);
            e.range = range.cloneRange();
        }
        mathTypeset(e.rich);
    }
    record();
}

function ensureParagraphCaret(paragraph) {
    // Range 拆分会留下空文本节点；仅有子节点仍可能让段落高度为零。
    if (!paragraph.textContent.trim() && !paragraph.querySelector('br,img,[data-math]')) {
        paragraph.append(document.createElement('br'));
    }
    return paragraph;
}

function formulaCaretTarget(node) {
    if (node.dataset.block !== '1') {
        // 行内公式两侧保留可编辑文本，避免光标停在 MathJax 的只读节点里。
        for (const side of ['previousSibling', 'nextSibling']) {
            let sibling = node[side];
            if (sibling?.nodeType !== 3) {
                sibling = document.createTextNode('\u00a0');
                if (side === 'previousSibling') {
                    node.before(sibling);
                } else {
                    node.after(sibling);
                }
            } else if (!sibling.textContent || /^[\t\r\n ]+$/.test(sibling.textContent)) {
                sibling.textContent += '\u00a0';
            }
        }
        return node.nextSibling;
    }

    const paragraph = node.closest('p,h1,h2,h3,h4,h5,h6');
    if (paragraph && e.rich.contains(paragraph)) {
        // 在正文中插入独立公式时拆开原段落，保留公式前后的文字与格式。
        const suffixRange = document.createRange();
        suffixRange.setStartAfter(node);
        suffixRange.setEnd(paragraph, paragraph.childNodes.length);
        const trailingParagraph = document.createElement('p');
        trailingParagraph.append(suffixRange.extractContents());
        paragraph.after(node, trailingParagraph);
        return ensureParagraphCaret(trailingParagraph);
    }

    let next = node.nextSibling;
    while (next?.nodeType === 3 && !next.textContent.trim()) {
        next = next.nextSibling;
    }
    if (next?.nodeName === 'P') {
        return ensureParagraphCaret(next);
    }
    const trailingParagraph = document.createElement('p');
    node.after(trailingParagraph);
    return ensureParagraphCaret(trailingParagraph);
}

function prepareFormulaCarets() {
    for (const node of e.rich.querySelectorAll('[data-math]')) {
        formulaCaretTarget(node);
    }
}

function focusAfterFormula(node) {
    const target = formulaCaretTarget(node);
    const range = document.createRange();
    range.selectNodeContents(target);
    range.collapse(true);
    e.range = range;
    focusRange();
}

function insertFormula(raw, block) {
    if (e.mode === 'source') {
        insert(formula(raw, block), block ? '\n\n$$\n' + raw + '\n$$\n\n' : '$' + raw + '$');
        return;
    }
    focusRange();
    const range = window.getSelection().getRangeAt(0);
    const container = document.createElement('div');
    container.innerHTML = formula(raw, block);
    const node = container.firstElementChild;
    range.deleteContents();
    range.insertNode(node);
    focusAfterFormula(node);
    record();
    mathTypeset(node);
    return node;
}
e.rich.addEventListener('input',ev=>{if(ev.target.closest?.('[data-editor-ui]'))return;if(ev.isComposing)return;if(ev.inputType==='insertText'&&(convertTextMathSnippet()||(ev.data==='$'&&convertTypedFormula())))return;record()});e.rich.addEventListener('compositionend',record);PaperdeskEditor.bindFormulaInput(e.source, record, getSettings().snippets, PaperdeskEditor.inMath, {
    mathShortcut: true,
    historyStep,
    beforeExpansion: () => record({silent: true}),
});e.rich.addEventListener('mouseup',rangeSave);e.rich.addEventListener('keyup',rangeSave);async function insertImage(file){if(!file||!/^image\/(png|jpeg|gif|webp)$/.test(file.type)||file.size>10*1024*1024){toast('请选择 10 MB 以内的 PNG、JPEG、GIF 或 WebP');return}const data=await readData(file);insert(`<img src="${esc(data)}" alt="${esc(file.name)}">`,`![${file.name}](${data})`)}e.rich.addEventListener('dragover',ev=>{if(ev.dataTransfer?.types.includes('Files'))ev.preventDefault()});e.rich.addEventListener('drop',ev=>{const file=ev.dataTransfer?.files?.[0];if(!file)return;ev.preventDefault();if(getExam()?.strict){toast('严格考试：请在考后补交图片');return}rangeSave();insertImage(file).catch(err=>toast(err.message))});e.rich.addEventListener('paste',ev=>{if(ev.target.closest('[data-editor-ui]'))return;if(getExam()?.strict){ev.preventDefault();toast('严格考试：已阻止粘贴');return}let file=Array.from(ev.clipboardData?.items||[]).find(i=>i.type.startsWith('image/'))?.getAsFile();ev.preventDefault();if(file){insertImage(file).catch(err=>toast(err.message));return}document.execCommand('insertText',false,ev.clipboardData.getData('text/plain'));record()});e.source.addEventListener('paste', event => {
    if (getExam()?.strict) {
        event.preventDefault();
        toast('严格考试：已阻止粘贴');
        return;
    }
    const file = Array.from(event.clipboardData?.items || []).find(item => item.type.startsWith('image/'))?.getAsFile();
    if (file) {
        event.preventDefault();
        insertImage(file).catch(error => toast(error.message));
    }
});root.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{if(b.dataset.mode===e.mode)return;e.mode=b.dataset.mode;root.querySelectorAll('[data-mode]').forEach(m=>m.classList.toggle('active',m===b));e.rich.classList.toggle('hidden',e.mode!=='rich');e.source.classList.toggle('hidden',e.mode!=='source');if(e.mode==='source'){e.source.value=e.value;e.source.focus()}else{e.rich.innerHTML=mdHTML(e.value);
prepareFormulaCarets();
e.canonical=htmlMD(e.rich);mathTypeset(e.rich);e.rich.focus()}});root.querySelectorAll('[data-tool]').forEach(b=>{b.onmousedown=ev=>{if(e.mode==='rich'){rangeSave();ev.preventDefault()}};b.onclick=()=>{let t=b.dataset.tool;if(t==='undo'||t==='redo'){historyStep(t==='undo'?-1:1);return}if(['addRow','addCol','delRow','delCol'].includes(t)){tableEdit(t);return}if(t==='math'||t==='mathblock'){let block=t==='mathblock';formulaDialog('',block,insertFormula,e);return}if(t==='image'){if(getExam()?.strict){toast('正式考试请在考后补交手写图片');return}pickFile('image/png,image/jpeg,image/gif,image/webp',false).then(f=>{if(f)return insertImage(f)}).catch(err=>toast(err.message));return}if(t==='table'){insert('<table><tbody><tr><th>列 1</th><th>列 2</th></tr><tr><td>内容</td><td>内容</td></tr></tbody></table>','\n| 列 1 | 列 2 |\n| --- | --- |\n| 内容 | 内容 |\n');return}if(e.mode==='source'){let a=e.source.selectionStart,b=e.source.selectionEnd,s=e.source.value.slice(a,b);let v={bold:'**'+(s||'文字')+'**',italic:'*'+(s||'文字')+'*',h2:'\n## '+(s||'标题'),ul:'\n- '+s,ol:'\n1. '+s}[t];if(v!==undefined)e.source.setRangeText(v,a,b,'end');e.source.focus()}else{focusRange();if(t==='h2')document.execCommand('formatBlock',false,'h2');else document.execCommand(({ul:'insertUnorderedList',ol:'insertOrderedList'})[t]||t,false,null)}record()}});function tableEdit(action){if(e.mode!=='rich'){toast('请在实时编辑模式中选择表格单元格');return}const anchor=e.range?.startContainer;const cell=(anchor?.nodeType===1?anchor:anchor?.parentElement)?.closest('td,th');const table=cell?.closest('table');if(!table||!e.rich.contains(table)){toast('请先点击表格中的单元格');return}const row=cell.parentElement,col=cell.cellIndex;if(action==='addRow'){const target=table.tBodies[0]||table.createTBody();const newRow=target.insertRow(row.parentElement===target?row.sectionRowIndex+1:-1);for(let i=0;i<table.rows[0].cells.length;i++)newRow.insertCell().textContent='内容'}else if(action==='addCol'){for(const r of table.rows){const node=document.createElement(r.cells[0]?.tagName==='TH'?'th':'td');node.textContent=r.cells[0]?.tagName==='TH'?'新列':'内容';r.insertBefore(node,r.cells[col+1]||null)}}else if(action==='delRow'){if(row.parentElement.tagName==='THEAD'){toast('不能删除表头；可删除数据行');return}row.remove()}else if(action==='delCol'){if(table.rows[0].cells.length<=1){toast('表格至少保留一列');return}for(const r of table.rows)r.cells[col]?.remove()}e.range=null;record()}

e.rich.addEventListener('keydown', event => {
    if (event.isComposing || event.target.closest('[data-editor-ui]') || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'm') {
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    rangeSave();
    focusRange();
    const selection = window.getSelection();
    const node = insertFormula(selection.toString(), true);
    openInline(node);
});

function closeInline() {
    root.querySelector('[data-editor-ui="formula"]')?.remove();
    e.inlineFormula = null;
}

function openInline(node) {
    closeInline();
    const original = node.dataset.math;
    const widget = document.createElement(node.dataset.block === '1' ? 'div' : 'span');
    widget.className = 'inline-math-edit';
    widget.dataset.editorUi = 'formula';
    widget.contentEditable = 'false';
    const input = document.createElement('textarea');
    input.value = original;
    input.rows = node.dataset.block === '1' ? 4 : 2;
    input.setAttribute('aria-label', '编辑 LaTeX 公式');
    input.spellcheck = false;
    e.inlineFormula = {input, node};
    const actions = document.createElement('span');
    actions.className = 'inline-math-actions';
    let previewTimer;

    function finish(cancel = false) {
        clearTimeout(previewTimer);
        if (cancel) {
            node.dataset.math = original;
            node.dataset.rendered = '0';
            node.textContent = original;
        }
        widget.remove();
        e.inlineFormula = null;
        focusAfterFormula(node);
        record();
        mathTypeset(node);
    }

    function update(options) {
        node.dataset.math = input.value;
        node.dataset.rendered = '0';
        node.textContent = input.value || '…';
        record(options);
        clearTimeout(previewTimer);
        previewTimer = setTimeout(() => mathTypeset(node), 100);
    }

    for (const [label, cancel] of [['完成', false], ['取消', true]]) {
        const button = document.createElement('button');
        button.className = 'btn small';
        button.textContent = label;
        button.onclick = event => {
            event.stopPropagation();
            finish(cancel);
        };
        actions.append(button);
    }
    widget.append(input, actions);
    node.after(widget);
    input.addEventListener('keydown', event => {
        if (event.isComposing) {
            return;
        }
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            finish(true);
        } else if ((event.metaKey || event.ctrlKey) && ['Enter', 'm'].includes(event.key)) {
            event.preventDefault();
            event.stopPropagation();
            finish();
        }
    });
    PaperdeskEditor.bindFormulaInput(input, update, getSettings().snippets, () => true, {
        blockMath: node.dataset.block === '1',
        historyStep,
        beforeExpansion: () => update({silent: true}),
    });
    input.focus();
    input.select();
}
function convertTextMathSnippet() {
    const selection = window.getSelection();
    const textNode = selection?.anchorNode;
    if (!selection?.isCollapsed || textNode?.nodeType !== 3 || textNode.parentElement?.closest('[data-editor-ui],code,pre,[data-math]')) {
        return false;
    }
    const caret = selection.anchorOffset;
    const result = PaperdeskEditor.expandText(textNode.textContent.slice(0, caret), caret);
    if (!result) {
        return false;
    }
    const range = document.createRange();
    range.setStart(textNode, result.start);
    range.setEnd(textNode, result.end);
    range.deleteContents();
    const container = document.createElement('div');
    container.innerHTML = formula('', result.text.startsWith('$$\n'));
    const node = container.firstElementChild;
    range.insertNode(node);
    formulaCaretTarget(node);
    record();
    openInline(node);
    return true;
}
e.rich.addEventListener('click',ev=>{if(ev.target.closest('[data-editor-ui]'))return;let m=ev.target.closest('[data-math]');if(m)openInline(m);else closeInline()});
function convertTypedFormula(){const sel=window.getSelection(),n=sel?.anchorNode;if(!n||n.nodeType!==3||n.parentElement?.closest('[data-editor-ui],code,pre,[data-math]'))return false;const p=sel.anchorOffset,txt=n.textContent.slice(0,p);let match=txt.match(/\$\$([^$]+)\$\$$/),block=!!match;if(!match)match=txt.match(/(?<![$\\])\$([^$\n]+)\$$/);if(!match)return false;const range=document.createRange();range.setStart(n,p-match[0].length);range.setEnd(n,p);range.deleteContents();const tmp=document.createElement('div');tmp.innerHTML=formula(match[1],block);const node=tmp.firstChild;range.insertNode(node);focusAfterFormula(node);record();mathTypeset(e.rich);return true}
prepareFormulaCarets();
e.canonical=htmlMD(e.rich);
PaperdeskCode.bindEditor(e);
bindParagraphIndent(e);
mathTypeset(e.rich);
return e;
}
function formulaDialog(value,block,cb,editor){const selection=captureSelection(editor);const parent=document.createDocumentFragment(),overlay=$('#overlay');while(overlay.firstChild)parent.appendChild(overlay.firstChild);openModal('数学公式',`<label class="field"><span>LaTeX 源码</span><textarea id="formulaInput" style="font-family:monospace;min-height:90px">${esc(value)}</textarea></label><label class="pilltoggle"><input id="formulaBlock" type="checkbox" ${block?'checked':''}> 独立成行</label><div style="display:flex;flex-wrap:wrap;gap:6px;margin:12px 0">${[['分数','\\frac{a}{b}'],['求和','\\sum_{i=1}^{n}x_i'],['期望','\\mathbb E[X]'],['积分','\\int_a^b f(x)\\,dx'],['矩阵','\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}'],['根号','\\sqrt{x}']].map(([l,v])=>`<button class="btn small" data-insert="${esc(v)}">${l}</button>`).join('')}</div><div class="panel doc" id="formulaPreview" style="min-height:65px"></div>`,()=>{let v=$('#formulaInput').value.trim(),b=$('#formulaBlock').checked;if(!v)return false;
closeModal();
cb(v,b);
return false;
},'插入公式');if(parent.childNodes.length)setModalCleanup(() => {
    $('#overlay').appendChild(parent);
    restoreSelection(editor, selection);
});const update=()=>{let p=$('#formulaPreview');p.innerHTML=formula($('#formulaInput').value||'x',true);mathTypeset(p)};PaperdeskEditor.bindFormulaInput($('#formulaInput'),update,getSettings().snippets,()=>true,{blockMath:()=>$('#formulaBlock').checked});$$('[data-insert]').forEach(b=>b.onclick=()=>{let t=$('#formulaInput');t.setRangeText(b.dataset.insert,t.selectionStart,t.selectionEnd,'end');t.focus();update()});update();$('#formulaInput').focus()}

function captureSelection(editor) {
    const range = editor.range;
    if (!range || !editor.rich.contains(range.startContainer)) {
        return null;
    }
    // Range 会在父节点移除时被浏览器改写，提前保留端点节点和偏移。
    return {
        startContainer: range.startContainer,
        startOffset: range.startOffset,
        endContainer: range.endContainer,
        endOffset: range.endOffset,
    };
}

function restoreSelection(editor, savedRange) {
    if (!savedRange || !editor.rich.contains(savedRange.startContainer)) {
        return;
    }
    const range = document.createRange();
    range.setStart(savedRange.startContainer, savedRange.startOffset);
    range.setEnd(savedRange.endContainer, savedRange.endOffset);
    editor.range = range;
}

return {editorHTML,initEditor,captureSelection,restoreSelection};
}};
