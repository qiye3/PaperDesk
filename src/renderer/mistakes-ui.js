/* 错因列表和分类；保存分类时只刷新入口，保留正在编辑的订正节点。 */
window.PaperdeskMistakesUI = {
    create({getState, getPage, mutate, render, header, openModal, closeModal, toast, esc, ic, uid, viewAttempt, viewManual, viewQuestionHistory}) {
        const model = PaperdeskMistakes;
        let conditions = {category: 'all', progress: 'pending', source: 'all', query: '', from: '', to: ''};
        let listPage = 0;
        let indexedState = null;
        let records = [];
        let menu = null;

        function entries() {
            if (indexedState !== getState()) {
                indexedState = getState();
                records = model.entries(indexedState);
            }
            return records;
        }

        function categoryChips(record) {
            const names = new Map(model.categories(getState()).map(category => [category.id, category.name]));
            return record.categoryIds.map(id => `<span class="mistake-chip">${esc(names.get(id))}</span>`).join('')
                || '<span class="smallmuted">未分类</span>';
        }

        function attemptStripHTML(attempt, question) {
            const target = {kind: 'attempt', attemptId: attempt.id, questionId: question.id};
            const record = entries().find(item => item.id === model.identity(attempt.id, question.id));
            return `<div class="mistake-strip" data-mistake-target="${esc(JSON.stringify(target))}">
                <button class="btn small" data-mistake-edit>${ic('flag')}${record ? '错因' : '记录错因'}</button>
                ${record ? categoryChips(record) : ''}${record?.note ? `<span class="mistake-note-preview" title="${esc(record.note)}">${esc(record.note)}</span>` : ''}</div>`;
        }

        function libraryStripHTML(question) {
            const target = {kind: 'manual', questionId: question.id};
            const count = model.forQuestion(getState(), question, entries()).length;
            return `<div class="mistake-strip" data-mistake-target="${esc(JSON.stringify(target))}">
                <button class="btn small" data-mistake-edit>${ic('flag')}记录错因</button>
                ${count ? `<button class="mistake-history-link" data-mistake-question="${esc(question.id)}">${count} 次错误记录</button>` : ''}</div>`;
        }

        function rowHTML(record) {
            let source = '阅读记录';
            if (record.attempt) {
                source = record.attempt.practice ? '练习' : record.attempt.title;
            }
            return `<article class="mistake-row" data-mistake-row="${esc(record.id)}" draggable="${getPage() === 'mistakes'}">
                <div class="mistake-row-main"><button class="mistake-row-title" data-mistake-open="${esc(record.id)}">${esc(record.question?.title || record.questionTitle)}</button>
                    <div class="smallmuted">${esc(record.date)} · ${esc(source)}${record.number ? ` · 第 ${esc(record.number)} 题` : ''}</div>
                    <div class="mistake-row-categories">${categoryChips(record)}</div>
                    ${record.note ? `<p class="mistake-row-note">${esc(record.note)}</p>` : ''}</div>
                <div class="mistake-row-actions"><span class="mistake-progress ${record.completed ? 'completed' : ''}">${record.completed ? '已订正' : '待订正'}</span>
                    <button class="ib" data-mistake-edit-id="${esc(record.id)}" aria-label="编辑错因" title="编辑错因">${ic('edit')}</button>
                    <button class="btn small" data-mistake-open="${esc(record.id)}">订正${ic('chev')}</button></div></article>`;
        }

        function questionHistoryHTML(question) {
            const linked = model.forQuestion(getState(), question, entries());
            return `<section class="question-mistake-history" data-mistake-question-history="${esc(question.id)}">
                ${linked.length ? `<h3>错因记录</h3>${linked.map(rowHTML).join('')}` : ''}</section>`;
        }

        function refresh() {
            for (const root of document.querySelectorAll('[data-mistake-target]')) {
                const target = JSON.parse(root.dataset.mistakeTarget);
                if (target.kind === 'attempt') {
                    const attempt = getState().attempts.find(item => item.id === target.attemptId);
                    root.outerHTML = attemptStripHTML(attempt, attempt.questions.find(item => item.id === target.questionId));
                } else {
                    root.outerHTML = libraryStripHTML(getState().questions.find(item => item.id === target.questionId));
                }
            }
            for (const root of document.querySelectorAll('[data-mistake-question-history]')) {
                root.outerHTML = questionHistoryHTML(getState().questions.find(question => question.id === root.dataset.mistakeQuestionHistory));
            }
        }

        function edit(target) {
            let record = null;
            if (target.recordId) {
                record = entries().find(item => item.id === target.recordId);
            } else if (target.kind === 'attempt') {
                record = entries().find(item => item.id === model.identity(target.attemptId, target.questionId));
            }
            const selected = new Set(record?.categoryIds || []);
            const checkboxes = model.categories(getState()).map(category => `<label class="mistake-category-choice"><input type="checkbox" value="${esc(category.id)}" ${selected.has(category.id) ? 'checked' : ''}>${esc(category.name)}</label>`).join('');
            openModal('记录错因', `<div class="mistake-category-options">${checkboxes}</div>
                <label class="field"><span>具体错误（可选）</span><textarea id="mistakeNote" rows="3" placeholder="例如：使用定理前没有检查适用条件">${esc(record?.note || '')}</textarea></label>
                ${record && (getState().mistakes || []).some(item => item.id === record.id) ? `<button class="btn small danger" data-mistake-delete>${record.kind === 'manual' ? '删除这条记录' : '清除错因'}</button>` : ''}`, () => {
                const categoryIds = [...document.querySelectorAll('.mistake-category-options input:checked')].map(input => input.value);
                const note = document.getElementById('mistakeNote').value;
                if (!mutate(next => model.save(next, target, categoryIds, note, uid))) {
                    return false;
                }
                if (getPage() === 'mistakes') {
                    render();
                } else {
                    refresh();
                }
                return true;
            }, '保存');
            const note = document.getElementById('mistakeNote');
            PaperdeskEditor.bindFormulaInput(note, () => {}, getState().settings.snippets, PaperdeskEditor.inMath, {mathShortcut: true});
            const remove = document.querySelector('[data-mistake-delete]');
            if (remove) {
                remove.onclick = () => {
                    if (mutate(next => model.removeRecord(next, record.id))) {
                        closeModal();
                        if (getPage() === 'mistakes') {
                            render();
                        } else {
                            refresh();
                        }
                    }
                };
            }
        }

        function openRecord(id) {
            const record = entries().find(item => item.id === id);
            if (record.kind === 'attempt') {
                viewAttempt(record.attempt.id, record.index);
            } else {
                viewManual(record.libraryQuestionId, model.correctionId(record));
            }
        }

        function sourceOptions() {
            const sources = new Map();
            for (const record of entries()) {
                if (record.attempt && !record.attempt.practice) {
                    sources.set('paper:' + record.attempt.paperId, record.attempt.title);
                }
            }
            return [['all', '全部来源'], ['reading', '阅读记录'], ['practice', '练习'], ...sources];
        }

        function resultsHTML() {
            const rows = model.filter(entries(), conditions, model.categories(getState()));
            const pagination = PaperdeskLibrary.pageOf(rows, listPage);
            listPage = pagination.page;
            return `<div class="mistake-result-count">${pagination.total} 条记录</div>
                <div class="mistake-records">${pagination.rows.map(rowHTML).join('') || '<div class="empty">暂无符合条件的错因记录</div>'}</div>
                ${pagination.pages > 1 ? `<div class="list-pagination"><button class="btn small" data-mistake-page="-1" ${listPage === 0 ? 'disabled' : ''}>‹</button><span>${listPage + 1} / ${pagination.pages}</span><button class="btn small" data-mistake-page="1" ${listPage + 1 === pagination.pages ? 'disabled' : ''}>›</button></div>` : ''}`;
        }

        function categoriesHTML() {
            const scoped = model.filter(entries(), {...conditions, category: 'all'}, model.categories(getState()));
            const counts = new Map([['all', scoped.length], ['none', scoped.filter(record => !record.categoryIds.length).length]]);
            for (const record of scoped) {
                for (const id of record.categoryIds) {
                    counts.set(id, (counts.get(id) || 0) + 1);
                }
            }
            const taxonomy = [{id: 'all', name: '全部错误'}, {id: 'none', name: '未分类'}, ...model.categories(getState())];
            return taxonomy.map(category => `<button class="folder ${conditions.category === category.id ? 'active' : ''}" data-mistake-category="${esc(category.id)}" aria-pressed="${conditions.category === category.id}">
                ${ic(category.id === 'all' ? 'flag' : 'folder')}<span class="folder-name">${esc(category.name)}</span><span class="count">${counts.get(category.id) || 0}</span></button>`).join('');
        }

        function pageHTML() {
            const optionHTML = (options, value) => options.map(([id, label]) => `<option value="${esc(id)}" ${id === value ? 'selected' : ''}>${esc(label)}</option>`).join('');
            return header('错因', '', '') + `<div class="mistakes-workspace">
                <aside id="mistakeCategoriesPane" class="mistake-categories" aria-label="错因分类"><div class="navlabel">错误分类</div><div id="mistakeCategoryList">${categoriesHTML()}</div></aside>
                <section class="mistakes-main"><div class="mistake-filters">
                    <div class="search"><span>${ic('search')}</span><input id="mistakeQuery" value="${esc(conditions.query)}" placeholder="搜索题目或具体错误" aria-label="搜索错因记录"></div>
                    <select class="select" data-mistake-filter="progress" aria-label="订正状态">${optionHTML([['pending', '待订正'], ['completed', '已订正'], ['all', '全部状态']], conditions.progress)}</select>
                    <select class="select mistake-source" data-mistake-filter="source" aria-label="试卷或来源">${optionHTML(sourceOptions(), conditions.source)}</select>
                    <label class="mistake-date">从<input type="date" data-mistake-filter="from" aria-label="开始日期" value="${esc(conditions.from)}"></label>
                    <label class="mistake-date">至<input type="date" data-mistake-filter="to" aria-label="结束日期" value="${esc(conditions.to)}"></label>
                    <button class="btn small" data-mistake-reset>重置</button></div><div id="mistakeResults">${resultsHTML()}</div></section></div>`;
        }

        function fillResults() {
            document.getElementById('mistakeCategoryList').innerHTML = categoriesHTML();
            document.getElementById('mistakeResults').innerHTML = resultsHTML();
        }

        function closeMenu() {
            menu?.remove();
            menu = null;
        }

        function categoryModal(action, id) {
            const taxonomy = model.categories(getState());
            const current = taxonomy.find(category => category.id === id);
            const titles = {create: '新建错因分类', rename: '重命名错因分类', merge: '合并错因分类', delete: '删除错因分类'};
            let content;
            if (action === 'merge') {
                content = `<label class="field"><span>合并到</span><select id="mistakeCategoryName">${taxonomy.filter(category => category.id !== id).map(category => `<option value="${esc(category.id)}">${esc(category.name)}</option>`).join('')}</select></label>`;
            } else if (action === 'delete') {
                content = `<p>删除「${esc(current.name)}」的分类关联，错误记录和订正保留。</p>`;
            } else {
                content = `<label class="field"><span>分类名称</span><input id="mistakeCategoryName" value="${action === 'rename' ? esc(current.name) : ''}"></label>`;
            }
            openModal(titles[action], content, () => {
                const value = document.getElementById('mistakeCategoryName')?.value;
                if (!mutate(next => {
                    if (action === 'create') {
                        model.addCategory(next, value, uid);
                    } else if (action === 'rename') {
                        model.renameCategory(next, id, value);
                    } else {
                        model.removeCategory(next, id, action === 'merge' ? value : null);
                    }
                })) {
                    return false;
                }
                if (conditions.category === id && (action === 'merge' || action === 'delete')) {
                    conditions.category = action === 'merge' ? value : 'none';
                }
                render();
                return true;
            }, action === 'delete' ? '删除分类' : '保存');
            document.getElementById('mistakeCategoryName')?.focus();
        }

        function contextMenu(id, left, top) {
            closeMenu();
            const actions = [['create', '新建分类']];
            if (id && !['all', 'none'].includes(id)) {
                actions.push(['rename', '重命名']);
                if (model.categories(getState()).length > 1) {
                    actions.push(['merge', '合并到…']);
                }
                actions.push(['delete', '删除分类…']);
            }
            menu = document.createElement('div');
            menu.className = 'mistake-context-menu';
            menu.setAttribute('role', 'menu');
            menu.innerHTML = actions.map(([action, label]) => `<button role="menuitem" data-mistake-category-action="${action}">${label}</button>`).join('');
            document.body.append(menu);
            const bounds = menu.getBoundingClientRect();
            menu.style.left = Math.max(8, Math.min(left, innerWidth - bounds.width - 8)) + 'px';
            menu.style.top = Math.max(8, Math.min(top, innerHeight - bounds.height - 8)) + 'px';
            menu.onclick = event => {
                const action = event.target.closest('[data-mistake-category-action]')?.dataset.mistakeCategoryAction;
                if (action) {
                    closeMenu();
                    categoryModal(action, id);
                }
            };
            menu.onkeydown = event => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    closeMenu();
                } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    const buttons = [...menu.querySelectorAll('button')];
                    const index = buttons.indexOf(document.activeElement);
                    const offset = event.key === 'ArrowDown' ? 1 : -1;
                    buttons[(index + offset + buttons.length) % buttons.length].focus();
                }
            };
            menu.querySelector('button').focus();
        }

        function bind() {
            const root = document.querySelector('.mistakes-workspace');
            root.querySelector('#mistakeQuery').oninput = event => {
                conditions.query = event.target.value;
                listPage = 0;
                fillResults();
            };
            for (const input of root.querySelectorAll('[data-mistake-filter]')) {
                input.onchange = () => {
                    conditions[input.dataset.mistakeFilter] = input.value;
                    listPage = 0;
                    fillResults();
                };
            }
            root.querySelector('[data-mistake-reset]').onclick = () => {
                conditions = {category: 'all', progress: 'pending', source: 'all', query: '', from: '', to: ''};
                listPage = 0;
                render();
            };
            const pane = root.querySelector('#mistakeCategoriesPane');
            pane.oncontextmenu = event => {
                event.preventDefault();
                contextMenu(event.target.closest('[data-mistake-category]')?.dataset.mistakeCategory, event.clientX, event.clientY);
            };
            root.ondragstart = event => {
                const row = event.target.closest('[data-mistake-row]');
                if (row) {
                    event.dataTransfer.setData('application/x-paperdesk-mistake', row.dataset.mistakeRow);
                    event.dataTransfer.effectAllowed = 'copy';
                }
            };
            pane.ondragover = event => {
                const category = event.target.closest('[data-mistake-category]')?.dataset.mistakeCategory;
                if (category && !['all', 'none'].includes(category) && event.dataTransfer.types.includes('application/x-paperdesk-mistake')) {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'copy';
                }
            };
            pane.ondrop = event => {
                const category = event.target.closest('[data-mistake-category]')?.dataset.mistakeCategory;
                const id = event.dataTransfer.getData('application/x-paperdesk-mistake');
                if (!id || !category || ['all', 'none'].includes(category)) {
                    return;
                }
                event.preventDefault();
                const record = entries().find(item => item.id === id);
                const target = {...record, recordId: record.id};
                if (mutate(next => model.save(next, target, [...new Set([...record.categoryIds, category])], record.note, uid))) {
                    fillResults();
                }
            };
        }

        document.addEventListener('click', event => {
            const editor = event.target.closest('[data-mistake-edit]');
            const editId = event.target.closest('[data-mistake-edit-id]')?.dataset.mistakeEditId;
            const openId = event.target.closest('[data-mistake-open]')?.dataset.mistakeOpen;
            const history = event.target.closest('[data-mistake-question]')?.dataset.mistakeQuestion;
            const category = event.target.closest('[data-mistake-category]')?.dataset.mistakeCategory;
            const page = event.target.closest('[data-mistake-page]')?.dataset.mistakePage;
            if (editor) {
                edit(JSON.parse(editor.closest('[data-mistake-target]').dataset.mistakeTarget));
            } else if (editId) {
                const record = entries().find(item => item.id === editId);
                edit({...record, recordId: editId});
            } else if (openId) {
                openRecord(openId);
            } else if (history) {
                viewQuestionHistory(history);
            } else if (category) {
                conditions.category = category;
                listPage = 0;
                fillResults();
            } else if (page) {
                listPage += Number(page);
                fillResults();
            }
        });
        document.addEventListener('pointerdown', event => {
            if (!event.target.closest('.mistake-context-menu')) {
                closeMenu();
            }
        });

        return {pageHTML, bind, attemptStripHTML, libraryStripHTML, questionHistoryHTML, refresh, closeMenu};
    },
};
