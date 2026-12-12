window.PaperdeskZhiyan = {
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
