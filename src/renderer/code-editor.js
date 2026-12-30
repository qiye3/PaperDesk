/* CodeMirror 按需加载；代码区保持独立的撤销栈和缩进规则。 */
import {Compartment, EditorState, StateEffect} from '@codemirror/state';
import {EditorView, Decoration, ViewPlugin, keymap, lineNumbers, drawSelection, highlightActiveLine, highlightActiveLineGutter} from '@codemirror/view';
import {defaultKeymap, history, historyKeymap, indentWithTab, undo, redo} from '@codemirror/commands';
import {bracketMatching, indentOnInput, indentUnit, syntaxHighlighting, HighlightStyle} from '@codemirror/language';
import {closeBrackets, closeBracketsKeymap} from '@codemirror/autocomplete';
import {python} from '@codemirror/lang-python';
import {cpp} from '@codemirror/lang-cpp';
import {sql, SQLite} from '@codemirror/lang-sql';
import {tags} from '@lezer/highlight';

const highlighting = HighlightStyle.define([
    {tag: tags.keyword, color: '#c586c0'},
    {tag: [tags.definitionKeyword, tags.typeName, tags.bool], color: '#569cd6'},
    {tag: [tags.string, tags.character], color: '#ce9178'},
    {tag: tags.number, color: '#b5cea8'},
    {tag: tags.comment, color: '#6a9955'},
    {tag: tags.function(tags.variableName), color: '#dcdcaa'},
    {tag: [tags.variableName, tags.propertyName], color: '#9cdcfe'},
    {tag: tags.className, color: '#4ec9b0'},
    {tag: tags.operator, color: '#d4d4d4'},
]);
const theme = EditorView.theme({
    '&': {height: '100%', backgroundColor: '#1f1f1f', color: '#cccccc', fontSize: '15px'},
    '.cm-scroller': {overflow: 'auto', fontFamily: 'Menlo, Monaco, monospace', lineHeight: '1.6'},
    '.cm-content': {padding: '12px 0', caretColor: '#aeafad'},
    '.cm-line': {padding: '0 12px'},
    '.cm-gutters': {backgroundColor: '#1f1f1f', color: '#858585', border: 'none'},
    '.cm-activeLineGutter': {backgroundColor: '#292929', color: '#cccccc'},
    // 选区画在文本层下方，当前行用半透明底色，避免遮住行内选区。
    '.cm-activeLine': {backgroundColor: '#ffffff07'},
    '.cm-cursor': {borderLeftColor: '#aeafad'},
    '.cm-selectionBackground': {backgroundColor: '#3a5068'},
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': {backgroundColor: '#315f92'},
    '.cm-content ::selection': {color: '#f5f9ff'},
    '.cm-matchingBracket': {backgroundColor: '#3a3d41', outline: '1px solid #888'},
}, {dark: true});

// 同一份 Python 识别规则用于题干和作答编辑器，避免两处颜色不一致。
function pythonDecorations(view) {
    const document = view.state.doc;
    if (document.length > 65536) {
        return Decoration.none;
    }
    const ranges = window.PaperdeskCode.pythonRanges(document.toString());
    return Decoration.set(ranges.map(({from, to, role}) =>
        Decoration.mark({class: 'python-' + role}).range(from, to)));
}

const refreshColors = StateEffect.define();
const pythonColors = ViewPlugin.fromClass(class {
    constructor(view) {
        this.decorations = pythonDecorations(view);
    }

    update(change) {
        if (change.docChanged) {
            // 连续输入时沿用现有颜色，停笔后再运行整篇 Prism 分析。
            this.decorations = this.decorations.map(change.changes);
            clearTimeout(this.timer);
            const view = change.view;
            this.timer = setTimeout(() => view.dispatch({effects: refreshColors.of(pythonDecorations(view))}), 160);
        }
        for (const transaction of change.transactions) {
            for (const effect of transaction.effects) {
                if (effect.is(refreshColors)) {
                    this.decorations = effect.value;
                }
            }
        }
    }

    destroy() {
        clearTimeout(this.timer);
    }
}, {decorations: plugin => plugin.decorations});

// 动态切换显示方式，不重建编辑器或修改源码和撤销历史。
const wrapping = new Compartment();

function isWrapped(view) {
    return wrapping.get(view.state) === EditorView.lineWrapping;
}

function toggleWrap(view) {
    const extension = isWrapped(view) ? [] : EditorView.lineWrapping;
    view.dispatch({effects: wrapping.reconfigure(extension)});
}

function create(parent, {value, language, onChange, lineOffset = 0}) {
    const languageExtension = {python, cpp, sql: () => sql({dialect: SQLite})}[language]();
    const state = EditorState.create({
        doc: value,
        extensions: [
            language === 'python' ? pythonColors : [],
            wrapping.of([]),
            lineNumbers({formatNumber: number => String(number + lineOffset)}),
            highlightActiveLineGutter(), drawSelection(), history(),
            indentOnInput(), bracketMatching(), closeBrackets(), highlightActiveLine(),
            EditorState.tabSize.of(4), indentUnit.of('    '), languageExtension, theme, syntaxHighlighting(highlighting),
            keymap.of([indentWithTab, {key: 'Ctrl-z', run: undo}, {key: 'Ctrl-Shift-z', run: redo}, ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap]),
            EditorView.updateListener.of(update => {
                if (update.docChanged) {
                    onChange(update.state.doc.toString());
                }
            }),
            EditorView.contentAttributes.of({'aria-label': '代码作答', spellcheck: 'false'}),
        ],
    });
    return new EditorView({state, parent});
}

window.PaperdeskCodeEditor = {create, isWrapped, toggleWrap};
