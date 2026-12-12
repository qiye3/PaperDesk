/* 公式缩写与占位符；现有自定义模板优先于 Latex Suite 默认规则。 */
(function (root, factory) {
 if (typeof module === 'object' && module.exports) {
  module.exports = factory();
 } else {
  root.PaperdeskEditor = factory();
 }
})(globalThis, () => {
 const templates = {
  frac: '\\frac{${1:a}}{${2:b}}',
  sqrt: '\\sqrt{${1:x}}',
  exp: '\\mathbb E[${1:X}]',
  prob: '\\mathbb P(${1:A}\\mid ${2:B})',
  var: '\\operatorname{Var}(${1:X})',
  cov: '\\operatorname{Cov}(${1:X},${2:Y})',
  sum: '\\sum_{${1:i=1}}^{${2:n}}${3:x_i}',
  int: '\\int_{${1:a}}^{${2:b}} ${3:f(x)}\\,dx',
  align: '\\begin{aligned}\n${1:a}&=${2:b+c}\\\\\n&=${3:d}\n\\end{aligned}',
  mat: '\\begin{pmatrix}${1:a}&${2:b}\\\\${3:c}&${4:d}\\end{pmatrix}',
  lim: '\\lim_{${1:n\\to\\infty}}${2:x_n}',
 };
 function isValidTrigger(trigger) {
  return /^[^\s\\${}]+$/.test(trigger);
 }

 const engine = typeof module === 'object' && module.exports ? require('./snippet-engine.js') : globalThis.PaperdeskSnippetEngine;
 const emptyCustom = {};
 const compiled = new WeakMap();

 function rulesFor(custom = emptyCustom) {
  if (!compiled.has(custom)) {
   compiled.set(custom, engine.compile(templates, custom));
  }
  return compiled.get(custom);
 }

 function expand(value, start, end, custom = emptyCustom) {
  return engine.match(value, start, end, rulesFor(custom));
 }

 function expandText(value, caret) {
  return engine.match(value, caret, caret, rulesFor(), {automatic: true, mode: 'text'});
 }

 function mathContext(value, position) {
  const prefix = value.slice(0, position);
  const tokens = /```[\s\S]*?(?:```|$)|`[^`\n]*`|\\[\s\S]|(\$\$|\$)/g;
  let context = null;
  for (const match of prefix.matchAll(tokens)) {
   if (!match[1]) {
    continue;
   }
   if (!context) {
    context = {delimiter: match[1], start: match.index};
   } else if (context.delimiter === match[1]) {
    context = null;
   }
  }
  return context;
 }

 function inMath(input) {
  return Boolean(mathContext(input.value, input.selectionStart));
 }

 function bindFormulaInput(input, notify, custom = emptyCustom, enabled = () => true,
  {mathShortcut = false, blockMath = true, historyStep: hostHistoryStep = null, beforeExpansion = null} = {}) {
  let session = null;
  let automaticPairs = [];
  let pairValue = input.value;
  let pendingEdit = null;
  let restoredTrigger = null;
  const rules = rulesFor(custom);
  const boundaryRules = rules.filter(rule => rule.ambiguous);
  const history = hostHistoryStep ? null : [inputSnapshot()];
  let historyPosition = 0;

  function inputSnapshot() {
   return {value: input.value, start: input.selectionStart, end: input.selectionEnd};
  }

  function rememberInput() {
   if (!history) {
    return;
   }
   const snapshot = inputSnapshot();
   if (history[historyPosition].value === snapshot.value) {
    history[historyPosition] = snapshot;
    return;
   }
   history.splice(historyPosition + 1);
   history.push(snapshot);
   while (history.length > 1 && (history.length > 80 || history.reduce((total, entry) => total + entry.value.length, 0) > 16 * 1024 * 1024)) {
    history.shift();
   }
   historyPosition = history.length - 1;
  }

  function publish() {
   rememberInput();
   notify();
  }

  function changeHistory(direction) {
   session = null;
   automaticPairs = [];
   pendingEdit = null;
   restoredTrigger = null;
   if (hostHistoryStep) {
    hostHistoryStep(direction);
   } else {
    const position = historyPosition + direction;
    if (position < 0 || position >= history.length) {
     return;
    }
    historyPosition = position;
    const snapshot = history[position];
    input.value = snapshot.value;
    input.setSelectionRange(snapshot.start, snapshot.end);
    notify();
   }
   pairValue = input.value;
   if (direction < 0) {
    protectRestoredTrigger();
   }
  }

  function protectRestoredTrigger() {
   restoredTrigger = null;
   const mode = inputMode();
   const caret = input.selectionStart;
   if (!mode || input.selectionEnd !== caret) {
    return;
   }
   const result = engine.match(input.value, caret, caret, rules, {automatic: true, mode, boundary: true});
   if (result) {
    restoredTrigger = {start: result.start, end: result.end, text: input.value.slice(result.start, result.end)};
   }
  }

  function synchronizeRestoredTrigger() {
   if (restoredTrigger && input.value.slice(restoredTrigger.start, restoredTrigger.end) !== restoredTrigger.text) {
    restoredTrigger = null;
   }
  }

  function isRestoredTrigger(result) {
   return restoredTrigger && result.start === restoredTrigger.start && result.end === restoredTrigger.end;
  }

  function rememberUnexpanded(rawInput) {
   const current = inputSnapshot();
   if (rawInput) {
    input.value = rawInput.value;
    input.setSelectionRange(rawInput.start, rawInput.end);
   }
   // 只补记撤销点，不额外写入工作区；展开后的正式内容仍只通知一次。
   if (beforeExpansion) {
    beforeExpansion();
   } else {
    rememberInput();
   }
   if (rawInput) {
    input.value = current.value;
    input.setSelectionRange(current.start, current.end);
   }
  }

  function adjustPairs(start, end, insertedLength) {
   const difference = insertedLength - (end - start);
   automaticPairs = automaticPairs.filter(pair => {
    if (end <= pair.openStart) {
     pair.openStart += difference;
     pair.openEnd += difference;
     pair.closeStart += difference;
     pair.closeEnd += difference;
    } else if (start >= pair.openEnd && end <= pair.closeStart) {
     pair.closeStart += difference;
     pair.closeEnd += difference;
    } else if (start < pair.closeEnd) {
     return false;
    }
    return true;
   });
  }

  function synchronizePairs() {
   const previous = pairValue;
   const current = input.value;
   const edit = pendingEdit;
   pendingEdit = null;
   if (!automaticPairs.length) {
    pairValue = current;
    return;
   }
   if (previous === current) {
    if (edit && edit.start !== edit.end) {
     adjustPairs(edit.start, edit.end, edit.end - edit.start);
    }
    return;
   }
   if (edit && edit.value === previous) {
    const insertedLength = current.length - previous.length + edit.end - edit.start;
    adjustPairs(edit.start, edit.end, insertedLength);
   } else {
    // 外部替换、撤销和输入法重写不保留旧位置，避免把普通括号当成自动补全。
    automaticPairs = [];
   }
   pairValue = current;
  }

  function replaceRange(text, start, end, selectionMode) {
   synchronizePairs();
   adjustPairs(start, end, text.length);
   input.setRangeText(text, start, end, selectionMode);
   pairValue = input.value;
  }

  function deleteAutomaticPair(event) {
   const backward = event.inputType === 'deleteContentBackward';
   const forward = event.inputType === 'deleteContentForward';
   if (!backward && !forward) {
    return false;
   }
   const start = input.selectionStart;
   const end = input.selectionEnd;
   const pair = automaticPairs.find(candidate => {
    const inside = start === end && backward && start >= candidate.openEnd && start <= candidate.closeStart;
    const before = start === end && forward && start === candidate.openStart;
    const selected = start === candidate.openStart && end === candidate.openEnd;
    if (!inside && !before && !selected) {
     return false;
    }
    return !input.value.slice(candidate.openEnd, candidate.closeStart).trim();
   });
   if (!pair) {
    return false;
   }
   event.preventDefault();
   replaceRange('', pair.openStart, pair.closeEnd, 'end');
   updateSession();
   publish();
   return true;
  }

  function inputMode() {
   if (!mathShortcut) {
    const block = typeof blockMath === 'function' ? blockMath() : blockMath;
    return block ? 'block' : 'inline';
   }
   const context = mathContext(input.value, input.selectionStart);
   if (context) {
    return context.delimiter === '$$' ? 'block' : 'inline';
   }
   const prefix = input.value.slice(0, input.selectionStart);
   const code = [...prefix.matchAll(/```[\s\S]*?(?:```|$)|`[^`\n]*(?:`|$)/g)].at(-1);
   if (code && code.index + code[0].length === prefix.length) {
    const fenced = code[0].startsWith('```');
    const delimiter = fenced ? '```' : '`';
    const closed = code[0].length >= delimiter.length * 2 && code[0].endsWith(delimiter);
    if (!closed) {
     return null;
    }
   }
   return 'text';
  }

  function updateSession() {
   if (!session) {
    return;
   }
   const previous = session.value;
   const current = input.value;
   if (previous === current) {
    return;
   }
   let start = 0;
   let suffix = 0;
   while (start < previous.length && start < current.length && previous[start] === current[start]) {
    start++;
   }
   while (suffix < previous.length - start && suffix < current.length - start && previous[previous.length - 1 - suffix] === current[current.length - 1 - suffix]) {
    suffix++;
   }
   const slot = session.slots[session.index];
   const oldEnd = previous.length - suffix;
   if (start < slot.start || oldEnd > slot.end) {
    session = null;
    return;
   }
   const delta = current.length - previous.length;
   slot.end += delta;
   const ranges = session.slots.flatMap(other => [other, ...other.mirrors]);
   for (const other of ranges) {
    if (other !== slot && other.start >= oldEnd) {
     other.start += delta;
     other.end += delta;
    }
   }
   session.end += delta;
   // 同编号占位符同步更新，例如 begin/end 的环境名与泰勒公式中的重复变量。
   const contents = current.slice(slot.start, slot.end);
   let caretStart = input.selectionStart;
   let caretEnd = input.selectionEnd;
   for (const mirror of [...slot.mirrors].sort((left, right) => right.start - left.start)) {
    const oldMirrorEnd = mirror.end;
    const difference = contents.length - (mirror.end - mirror.start);
    replaceRange(contents, mirror.start, mirror.end, 'preserve');
    mirror.end = mirror.start + contents.length;
    for (const other of ranges) {
     if (other !== mirror && other.start >= oldMirrorEnd) {
      other.start += difference;
      other.end += difference;
     }
    }
    if (caretStart >= oldMirrorEnd) {
     caretStart += difference;
     caretEnd += difference;
    }
    session.end += difference;
   }
   input.setSelectionRange(caretStart, caretEnd);
   session.value = input.value;
  }

  function applyExpansion(result, automatic, rawInput = null) {
   rememberUnexpanded(rawInput);
   replaceRange(result.text, result.start, result.end, 'end');
   automaticPairs.push(...result.pairs.map(pair => ({...pair})));
   updateSession();
   if (result.slots.length) {
    if (session) {
     // 内层公式的填写位置接入外层，填完后仍能跳到分母等后续位置。
     session.slots.splice(session.index, 1, ...result.slots);
    } else {
     session = {slots: result.slots, index: 0, end: result.start + result.text.length, value: input.value};
    }
    input.setSelectionRange(...result.select);
   } else if (!automatic) {
    input.setSelectionRange(...result.select);
   }
   publish();
  }

  function automaticExpansion(event) {
   if (event.inputType !== 'insertText' || event.data?.length !== 1 || /[^\x20-\x7e]/.test(event.data) || input.selectionStart !== input.selectionEnd) {
    return null;
   }
   const mode = inputMode();
   if (!mode || (mode !== 'text' && !enabled(input))) {
    return null;
   }
   const caret = input.selectionStart;
   const direct = engine.match(input.value, caret, caret, rules, {automatic: true, mode});
   if (direct || !/\s/.test(input.value[caret - 1] || '')) {
    return direct;
   }
   // 空格只确认尚未展开的歧义缩写，不能再次展开已自动配对的左括号。
   return engine.match(input.value, caret - 1, caret - 1, boundaryRules, {automatic: true, mode, boundary: true});
  }

  function expandFraction(event) {
   if (event.inputType !== 'insertText' || event.data !== '/') {
    return false;
   }
   const mode = inputMode();
   if (!mode || mode === 'text' || !enabled(input)) {
    return false;
   }
   const start = input.selectionStart;
   const end = input.selectionEnd;
   const typedPrefix = input.value.slice(0, start) + '/';
   // // 及自定义的斜杠缩写优先；其余情况沿用 Latex Suite 的分子识别。
   if (engine.match(typedPrefix, typedPrefix.length, typedPrefix.length, rules, {automatic: true, mode})) {
    return false;
   }
   const context = mathShortcut ? mathContext(input.value, start) : null;
   const boundary = context ? context.start + context.delimiter.length : 0;
   const result = engine.autoFraction(input.value, start, end, boundary);
   if (!result) {
    return false;
   }
   event.preventDefault();
   const rawInput = {
    value: input.value.slice(0, start) + '/' + input.value.slice(end),
    start: start + 1,
    end: start + 1,
   };
   applyExpansion(result, true, rawInput);
   return true;
  }

  function insertMathEnvironment() {
   session = null;
   const start = input.selectionStart;
   const end = input.selectionEnd;
   const context = mathContext(input.value, start);
   if (context) {
    const closing = input.value.indexOf(context.delimiter, end);
    if (closing >= 0) {
     const after = closing + context.delimiter.length;
     if (context.delimiter === '$$' && input.value[after] !== '\n') {
      replaceRange('\n\n', after, after, 'end');
      publish();
     } else {
      const caret = after + (context.delimiter === '$$' ? 1 : 0);
      input.setSelectionRange(caret, caret);
     }
    } else {
     replaceRange(context.delimiter, end, end, 'end');
     publish();
    }
    return;
   }
   const selected = input.value.slice(start, end);
   const leading = start && input.value[start - 1] !== '\n' ? '\n\n' : '';
   const trailing = end < input.value.length && input.value[end] !== '\n' ? '\n\n' : '';
   replaceRange(leading + '$$\n' + selected + '\n$$' + trailing, start, end, 'end');
   const inside = start + leading.length + 3;
   input.setSelectionRange(inside, inside + selected.length);
   publish();
  }

  input.addEventListener('beforeinput', event => {
   if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
    event.preventDefault();
    changeHistory(event.inputType === 'historyUndo' ? -1 : 1);
    return;
   }
   synchronizePairs();
   if (event.isComposing) {
    return;
   }
   if (deleteAutomaticPair(event) || expandFraction(event)) {
    return;
   }
   let start = input.selectionStart;
   let end = input.selectionEnd;
   if (start === end && event.inputType === 'deleteContentBackward') {
    start = Math.max(0, start - 1);
   } else if (start === end && event.inputType === 'deleteContentForward') {
    end = Math.min(input.value.length, end + 1);
   }
   const knownEdit = start !== end || ['insertText', 'insertFromPaste', 'insertLineBreak', 'insertParagraph'].includes(event.inputType);
   pendingEdit = knownEdit ? {value: input.value, start, end} : null;
   if (event.inputType !== 'insertText' || input.selectionStart === input.selectionEnd) {
    return;
   }
   const slot = session?.slots[session.index];
   if (slot && input.selectionStart >= slot.start && input.selectionEnd <= slot.end) {
    return;
   }
   const mode = inputMode();
   if (!mode || !enabled(input)) {
    return;
   }
   const result = engine.match(input.value, input.selectionStart, input.selectionEnd, rules, {automatic: true, mode, visualTrigger: event.data});
   if (result) {
    event.preventDefault();
    session = null;
    applyExpansion(result, false);
   }
  });
  input.addEventListener('input', event => {
   synchronizePairs();
   if (event.isComposing) {
    return;
   }
   synchronizeRestoredTrigger();
   updateSession();
   if (!event.inputType) {
    protectRestoredTrigger();
   }
   const result = automaticExpansion(event);
   if (result && !isRestoredTrigger(result)) {
    applyExpansion(result, true);
   } else {
    publish();
   }
  });
  input.addEventListener('compositionend', () => {
   synchronizePairs();
   synchronizeRestoredTrigger();
   updateSession();
   publish();
  });
  input.addEventListener('keydown', event => {
   if (event.isComposing) {
    return;
   }
   const key = event.key.toLowerCase();
   if ((event.metaKey || event.ctrlKey) && !event.altKey && (key === 'z' || key === 'y')) {
    event.preventDefault();
    event.stopImmediatePropagation();
    changeHistory(key === 'y' || event.shiftKey ? 1 : -1);
    return;
   }
   if (mathShortcut && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'm') {
    event.preventDefault();
    event.stopPropagation();
    insertMathEnvironment();
    return;
   }
   if (event.key === 'Escape') {
    session = null;
    return;
   }
   if (event.key !== 'Tab') {
    return;
   }
   if (session) {
    const slot = session.slots[session.index];
    if (input.selectionStart >= slot.start && input.selectionEnd <= slot.end) {
     event.preventDefault();
     const next = session.index + (event.shiftKey ? -1 : 1);
     if (next < 0) {
      return;
     }
     if (next >= session.slots.length) {
      input.setSelectionRange(session.end, session.end);
      session = null;
      return;
     }
     session.index = next;
     const target = session.slots[next];
     input.setSelectionRange(target.start, target.end);
     return;
    }
    session = null;
   }
   if (event.shiftKey || !enabled(input)) {
    return;
   }
   const result = engine.match(input.value, input.selectionStart, input.selectionEnd, rules, {mode: inputMode()});
   if (result) {
    event.preventDefault();
    applyExpansion(result, false);
   }
  }, true);
 }
 return {templates,expand,expandText,bindFormulaInput,isValidTrigger,mathContext,inMath};
});
