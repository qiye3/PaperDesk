function practiceModes(questions) {
    const mistakes = questions.filter(item => item.outcome === '上次未满分');
    const fresh = questions.filter(item => item.outcome === '未练习');
    const mixed = [];
    for (let index = 0; index < Math.max(mistakes.length, fresh.length); index++) {
        if (mistakes[index]) {
            mixed.push(mistakes[index]);
        }
        if (fresh[index]) {
            mixed.push(fresh[index]);
        }
    }
    return [
        {name: '综合巩固', items: mixed},
        {name: '错题重练', items: mistakes},
        {name: '未练新题', items: fresh},
        {name: '全部练习', items: questions}
    ];
}

window.PaperdeskZhiyan = {
    review(report, {esc, openModal, native, toast, jump}) {
        function pageLink(page) {
            return `<button class="btn small zy-page" data-review-page="${esc(page.id)}">${esc(page.title)} ↗</button>`;
        }
        function errorLink(row) {
            const number = row.q.number || String(row.index + 1);
            return `<button class="btn small" data-error-index="${row.index}" title="${esc(row.q.title)}">
                第 ${esc(number)} 题 · ${esc(row.cause || '待确认')} · ${row.score}/${row.q.score} 分</button>`;
        }
        const topics = report.topics.map(topic => {
            const accuracy = topic.accuracy == null ? '无独立样本' : '独立正确率 ' + Math.round(topic.accuracy * 100) + '%';
            const priority = topic.concepts ? '<span class="zy-priority">优先复习</span>' : '';
            return `<section class="zy-review-row">
                <div class="zy-links">${pageLink(topic.page)}${priority}
                <span class="smallmuted">已批 ${topic.count} 题 · ${accuracy}</span></div>
                <div class="zy-links">${topic.errors.map(errorLink).join('')}</div></section>`;
        }).join('');
        const shared = report.shared.map(({pages, row}) =>
            `<section class="zy-review-row">${errorLink(row)}<div class="zy-links">${pages.map(pageLink).join('')}</div></section>`).join('');
        let summary = `本次有 ${report.missed} 道已批题未满分，其中 ${report.unlinked} 道未关联知研。`;
        if (!report.missed) {
            summary = '本次暂无已批失分题。未评分的题目不参与分析。';
        } else if (report.unlinked === report.missed) {
            summary += '可在题库中为对应题目关联文章或词条。';
        }
        const heading = shared ? '<h3>多页关联</h3><p class="smallmuted">仅列出相关页面，不归入单个知识点。</p>' : '';
        openModal('知识点复盘', `<p class="smallmuted">${summary}</p>${topics}${heading}${shared}`, null);
        const close = document.getElementById('modalCancel');
        close.textContent = '关闭';
        close.closest('.modal').querySelector('.modalbody').onclick = event => {
            const link = event.target.closest('[data-review-page]');
            if (link) {
                native.openZhiyan(link.dataset.reviewPage).catch(() => toast('暂时无法打开知研'));
                return;
            }
            const item = event.target.closest('[data-error-index]');
            if (item) {
                close.click();
                jump(Number(item.dataset.errorIndex));
            }
        };
    },
    practice(questions, {esc, openModal, start}) {
        const modes = practiceModes(questions);
        const options = modes.map(({name, items}, index) =>
            `<option value="${index}" ${items.length ? '' : 'disabled'}>${name} · ${items.length} 题</option>`);
        openModal('针对练习', `<label class="field"><span>练习范围</span>
            <select class="select" id="zy-mode">${options.join('')}</select></label>
            <div class="zy-results" id="zy-preview"></div>`, () => {
            const mode = modes[select.value];
            return start(mode.items, mode.name);
        }, '开始练习');
        const select = document.querySelector('#zy-mode');
        select.value = String(modes.findIndex(mode => mode.items.length));
        select.onchange = () => {
            document.querySelector('#zy-preview').innerHTML = modes[select.value].items.map(item =>
                `<div class="paperrow"><div class="papertext"><strong>${esc(item.title)}</strong>
                <p>${esc(item.outcome)} · ${esc(item.folder)}</p></div></div>`).join('');
        };
        select.onchange();
    },
    strip(question, esc) {
        return (question?.zhiyanPages || []).map(link =>
            '<button class="btn small zy-page" data-zy-page="' + esc(link.id) + '" title="在知研中打开 · ' + esc(link.id) + '">' + esc(link.title) + ' ↗</button>').join('');
    },
    edit(question, {native, openModal, esc, commit}) {
        const selected = new Map((question.zhiyanPages || []).map(link => [link.id, link]));
        openModal('关联知研', '<label class="field"><span>搜索知研文章或词条</span>' +
            '<input id="zy-query" placeholder="输入名称、别名或页面 ID" maxlength="160" autocomplete="off"></label>' +
            '<div class="zy-links" id="zy-selected"></div><div id="zy-results" class="zy-results"></div>', () =>
            commit([...selected.values()]), '保存关联');
        const input = document.querySelector('#zy-query');
        const results = document.querySelector('#zy-results');
        const chips = document.querySelector('#zy-selected');
        let pages = [];
        let timer;
        let sequence = 0;
        function paint() {
            chips.innerHTML = [...selected.values()].map(link => '<button class="btn small zy-page" title="取消关联 · ' +
                esc(link.id) + '" data-remove="' + esc(link.id) + '">' + esc(link.title) + ' ×</button>').join('');
            results.innerHTML = pages.map((p, i) => '<button class="zy-option" data-index="' + i + '" aria-pressed="' +
                selected.has(p.id) + '"><strong>' + esc(p.title) + '</strong><small>' + (p.type === 'term' ? '词条' : '文章') +
                ' · ' + esc(p.path) + ' · ' + esc(p.id) + '</small><span>' + (selected.has(p.id) ? '已关联' : '＋') + '</span></button>').join('');
            if (!pages.length) results.textContent = input.value.trim() ? '未找到匹配的文章或词条' : '请保持知研打开，可关联多个页面。';
        }
        chips.onclick = event => {
            const button = event.target.closest('[data-remove]');
            if (button) {
                selected.delete(button.dataset.remove);
                paint();
            }
        };
        results.onclick = event => {
            const button = event.target.closest('[data-index]');
            if (!button) return;
            const {id, title} = pages[Number(button.dataset.index)];
            if (selected.has(id)) selected.delete(id);
            else if (selected.size < 50) selected.set(id, {id, title});
            else return void (results.textContent = '每题最多关联 50 个页面');
            paint();
        };
        input.oninput = () => {
            const current = ++sequence;
            clearTimeout(timer);
            pages = [];
            if (!input.value.trim()) return paint();
            results.textContent = '正在搜索…';
            timer = setTimeout(async () => {
                try {
                    const found = await native.searchZhiyan(input.value);
                    if (current === sequence && input.isConnected) {
                        pages = found;
                        paint();
                    }
                } catch (error) {
                    if (current === sequence) results.textContent = '暂时无法搜索，请打开知研并结束弹窗操作后重试。';
                }
            }, 200);
        };
        paint();
        input.focus();
    },
};
