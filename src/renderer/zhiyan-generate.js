window.PaperdeskGenerate = async function (id, {
    native, esc, openModal, toast, mdHTML, mutateWorkspace, openQuestionInLibrary, getState, folders, setCleanup
}) {
    const find = selector => document.querySelector(selector);
    const options = values => values.map(value => `<option>${esc(value)}</option>`).join('');
    const key = stem => stem.normalize('NFKC').toLowerCase().replace(/[\s$]+/g, '');
    openModal('生成练习', '<p id="zy-loading">正在读取知研原文…</p>', null);
    const loading = find('#zy-loading');
    let page;
    try {
        page = await native.zhiyanSource(id);
    } catch (error) {
        loading.textContent = error.message;
        return;
    }
    if (!loading.isConnected) {
        return;
    }

    const title = `${esc(page.title)} · v${page.version}`;
    const ranges = exerciseRanges(page.markdown);
    const config = PaperdeskCodexSettings.preferences(getState(), 'generation');
    const body = `<strong>${title}</strong>
        <label class="field">出题范围<select id="zy-range" class="select">
        ${ranges.map((range, index) => `<option value="${index}">${esc(range.name)}</option>`).join('')}</select></label>
        <textarea id="zy-material" class="input" rows="8" style="width:100%;resize:vertical" readonly aria-label="出题材料"></textarea>
        <div class="actions"><button class="btn small" id="zy-excerpt">仅用选中文字</button>
        <button class="btn small" id="zy-reset">恢复范围</button><span class="smallmuted" id="zy-count"></span></div>
        <div class="grid2">
        <label class="field">题型<select id="zy-type">${options(['解答题','单选题','填空题'])}</select></label>
        <label class="field">训练目标<select id="zy-goal">${options(['基础理解','应用计算','综合分析'])}</select></label>
        <label class="field">难度<select id="zy-level">${options([1,2,3,4,5])}</select></label>
        <label class="field">题量<select id="zy-amount">${options([1,3,5])}</select></label></div>
        <p class="smallmuted">点击生成后，将上框材料提交给 ${esc(config.model)} · ${esc(config.effort)}。请确认所选范围不含敏感内容。</p>
        <p role="status" id="zy-status"></p>`;
    openModal('生成练习', body, generate, '生成并预览', true);
    const material = find('#zy-material');
    const scope = find('#zy-range');
    const status = find('#zy-status');
    const submit = find('#modalOK');
    let start;
    let end;
    let running = false;
    function showRange(from, to) {
        start = from;
        end = to;
        material.value = page.markdown.slice(start, end);
        find('#zy-count').textContent = (end - start) + ' 字';
    }
    function resetRange() {
        const range = ranges[scope.value];
        showRange(range.start, range.end);
    }
    scope.onchange = resetRange;
    find('#zy-reset').onclick = resetRange;
    find('#zy-excerpt').onclick = () => {
        if (material.selectionStart === material.selectionEnd) {
            return toast('请先在上框中选中一段文字');
        }
        // textarea 使用 LF，原文可能为 CRLF。
        const source = page.markdown.slice(start, end);
        const offset = position => {
            const lines = material.value.slice(0, position).split('\n').length - 1;
            const extra = [...source.matchAll(/\r\n?|\n/g)].slice(0, lines).filter(match => match[0] === '\r\n').length;
            return start + position + extra;
        };
        showRange(offset(material.selectionStart), offset(material.selectionEnd));
    };
    find('#zy-level').value = '3';
    find('#zy-amount').value = '3';
    resetRange();
    setCleanup(() => {
        if (running) {
            native.cancelZhiyan().catch(error => toast(error.message));
        }
    });

    async function generate() {
        const request = {id, version: page.version, start, end,
            type: find('#zy-type').value, goal: find('#zy-goal').value,
            level: Number(find('#zy-level').value), count: Number(find('#zy-amount').value)};
        running = true;
        const controls = submit.closest('.modal').querySelectorAll('.modalbody button, select, #modalOK');
        controls.forEach(control => { control.disabled = true; });
        status.textContent = '正在生成，关闭窗口可取消…';
        try {
            const questions = await native.generateZhiyan(request);
            if (material.isConnected) {
                preview(questions, request.count);
            }
        } catch (error) {
            status.textContent = error.message;
        } finally {
            running = false;
            controls.forEach(control => { control.disabled = false; });
        }
        return false;
    }

    function preview(questions, count) {
        const cards = questions.map((question, index) => `<section class="panel">
            <label class="pilltoggle"><input type="checkbox" data-include="${index}">${esc(question.title)}</label>
            <p class="smallmuted">${esc(question.type)} · 难度 ${question.level} · ${question.score} 分 · ${question.minutes} 分钟</p>
            <div class="doc">${mdHTML(question.stem)}
            ${question.options.map((value, number) => '<p>' + 'ABCD'[number] + '. ' + esc(value) + '</p>').join('')}</div>
            <details class="review-document" open><summary>答案与解析</summary>
            <div class="doc">${mdHTML(question.solution)}${mdHTML(question.explain)}${mdHTML(question.rubric)}</div>
            <p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(question.note)}</p></details></section>`).join('');
        const skipped = count - questions.length;
        const summary = skipped ? `已跳过 ${skipped} 道重复题。` : '';
        openModal('预览练习', `<strong>${title}</strong><p>${summary}核对答案与依据，勾选要保存的题目。</p>
            <label class="field">题库目录<select class="select" id="zy-folder">${options(folders())}</select></label>
            ${cards}`, save, '确认入库', true);
        const folder = find('#zy-folder');
        folder.value = '待整理';
        async function save() {
            const checked = [...folder.closest('.modal').querySelectorAll('[data-include]:checked')];
            if (!checked.length) {
                throw Error('请勾选要入库的题目');
            }
            const selected = checked.map(item => questions[item.dataset.include]);
            const latest = await native.zhiyanSource(id);
            if (!folder.isConnected) {
                return false;
            }
            if (latest.version !== page.version || latest.markdown !== page.markdown || latest.title !== page.title) {
                throw Error('知研原文已更新，请重新生成');
            }
            if (getState().active || !folders().includes(folder.value)) {
                throw Error('作答状态或目录发生变化，请重新打开');
            }
            const saved = mutateWorkspace(state => {
                const known = new Set(state.questions.map(question => key(question.stem)));
                if (selected.some(question => known.has(key(question.stem)))) {
                    throw Error('题库已存在相同题干，请重新核对');
                }
                if (!state.folders.includes(folder.value)) {
                    state.folders.push(folder.value);
                }
                for (const question of selected) {
                    state.questions.push({...question, folder: folder.value});
                }
            });
            if (saved) {
                setTimeout(() => openQuestionInLibrary(selected[0].id), 0);
                toast('已入库并关联知研 · ' + selected.length + ' 题');
            }
            return saved;
        }
    }
};

// 子标题属于上级小节，围栏代码块里的井号不作为标题。
function exerciseRanges(markdown) {
    const ranges = [{name: '全文', start: 0, end: markdown.length}];
    const active = [];
    let fence = '';
    for (const line of markdown.matchAll(/^ {0,3}(`{3,}|~{3,}|#{1,6}(?=[ \t]))(.*)$/gm)) {
        const marker = line[1];
        if (fence) {
            if (marker.startsWith(fence) && !line[2].trim()) {
                fence = '';
            }
            continue;
        }
        if (!marker.startsWith('#')) {
            fence = marker;
            continue;
        }
        while (active.length && active.at(-1).depth >= marker.length) {
            active.pop().end = line.index;
        }
        const range = {name: line[2].trim(), depth: marker.length, start: line.index, end: markdown.length};
        active.push(range);
        ranges.push(range);
    }
    return ranges;
}
