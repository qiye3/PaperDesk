/* 试卷管理界面：专题与筛选留在视图中，数据变更复用工作区提交。 */
window.PaperdeskPapersUI = {
    create({getState, getPage, mutate, render, openModal, closeModal, toast, esc, ic, btn, uid, normalizeQuestion, viewPaper, viewAttempt}) {
        const tools = PaperdeskPapers;
        const storageKey = 'paperdesk-paper-view-v1';
        const defaults = {topic: 'all', query: '', work: 'all', progress: 'all', seal: 'all', collection: 'all', sort: 'default'};
        let conditions = {...defaults};
        try {
            conditions = {...defaults, ...JSON.parse(localStorage.getItem(storageKey) || '{}')};
        } catch {
            localStorage.removeItem(storageKey);
        }
        let selected = null;
        let cachedState = null;
        let cachedIndex;
        const folded = new Set();
        const paperDrag = 'application/x-paperdesk-paper';
        const topicDrag = 'application/x-paperdesk-topic';

        function index() {
            const state = getState();
            if (cachedState !== state) {
                cachedState = state;
                cachedIndex = tools.createIndex(state);
            }
            return cachedIndex;
        }

        function invalidate() {
            cachedState = null;
        }

        function remember() {
            localStorage.setItem(storageKey, JSON.stringify(conditions));
        }

        function reset() {
            conditions = {...defaults};
            selected = null;
            folded.clear();
            invalidate();
            remember();
        }

        function perform(action) {
            try {
                action();
            } catch (error) {
                toast(error.message);
            }
        }

        function options(values, current) {
            return values.map(([value, label]) => `<option value="${esc(value)}" ${value === current ? 'selected' : ''}>${esc(label)}</option>`).join('');
        }

        function topicPicker(id, current) {
            const topics = getState().paperTopics;
            return `<select class="select" id="${id}">${options([['', '未分类'], ...topics.map(topic => [topic.id, tools.topicPath(topics, topic.id)])], current || '')}</select>`;
        }

        function preferredTopic() {
            return getState().paperTopics.some(topic => topic.id === conditions.topic) ? conditions.topic : null;
        }

        function assignImportTopic(state, paper) {
            if (conditions.topic === 'all') {
                tools.assignTopic(state, paper);
            } else {
                paper.topicId = preferredTopic();
            }
        }

        function sidebar() {
            const state = getState();
            if (!['all', 'none'].includes(conditions.topic) && !state.paperTopics.some(topic => topic.id === conditions.topic)) {
                conditions.topic = 'all';
            }
            function tree(parentId = null, depth = 0) {
                return state.paperTopics.filter(topic => topic.parentId === parentId).map(topic => {
                    const children = state.paperTopics.some(child => child.parentId === topic.id);
                    const count = state.papers.filter(paper => tools.containsTopic(state.paperTopics, topic.id, paper.topicId)).length;
                    return `<div class="paper-topic-row" draggable="true" data-paper-topic="${esc(topic.id)}">
                        <button class="folder ${conditions.topic === topic.id ? 'active' : ''}" style="padding-left:${8 + depth * 14}px" data-topic-select="${esc(topic.id)}">
                            <span class="paper-topic-fold" data-topic-fold="${esc(topic.id)}">${children ? ic(folded.has(topic.id) ? 'chev' : 'down') : ''}</span>
                            ${ic('folder')}<span class="folder-name">${esc(topic.name)}</span><span class="count">${count}</span>
                        </button>
                    </div>${folded.has(topic.id) ? '' : tree(topic.id, depth + 1)}`;
                }).join('');
            }
            return `<div class="navlabel">试卷专题</div>
                <div class="collection-root paper-topics-root">
                    <button class="folder ${conditions.topic === 'all' ? 'active' : ''}" data-topic-select="all">${ic('folderopen')}<span>全部试卷</span><span class="count">${state.papers.length}</span></button>
                </div>
                <button class="folder ${conditions.topic === 'none' ? 'active' : ''}" data-topic-select="none">${ic('folder')}未分类<span class="count">${state.papers.filter(paper => !paper.topicId).length}</span></button>
                <div class="paper-topic-tree">${tree()}</div>`;
        }

        function search() {
            const count = ['work', 'progress', 'seal', 'collection', 'sort'].filter(key => conditions[key] !== defaults[key]).length;
            return `<div class="top-library-search paper-search">
                ${ic('search')}<input id="paperQuery" aria-label="搜索试卷" placeholder="搜索试卷或专题" value="${esc(conditions.query)}" autocomplete="off">
                <details class="paper-search-filters"><summary class="filter-trigger" aria-label="筛选试卷" title="筛选试卷">${ic('filter')}<span id="paperFilterCount" class="filter-count ${count ? '' : 'hidden'}">${count}</span></summary>
                    <div class="search-filter-popover" role="dialog" aria-label="筛选试卷">
                        <div class="filter-heading"><strong>筛选试卷</strong><button class="btn small" data-paper-action="resetFilters">重置</button></div>
                        <div class="filters labelled-filters">
                            <label>作答<select class="select" data-paper-filter="work">${options([['all', '全部'], ['new', '未做'], ['done', '做过'], ['active', '进行中']], conditions.work)}</select></label>
                            <label>提交 / 评分<select class="select" data-paper-filter="progress">${options([['all', '全部'], ['unsubmitted', '未交卷'], ['upload', '补交图片中'], ['submitted', '已提交 · 待批改'], ['graded', '已评分'], ['correction', '待订正']], conditions.progress)}</select></label>
                            <label>封存<select class="select" data-paper-filter="seal">${options([['all', '全部'], ['sealed', '已封存'], ['open', '未封存']], conditions.seal)}</select></label>
                            <label>题库收录<select class="select" data-paper-filter="collection">${options([['all', '全部'], ['none', '未入库'], ['partial', '部分入库'], ['all-collected', '全部入库']], conditions.collection)}</select></label>
                            <label>排序<select class="select" data-paper-filter="sort">${options([['default', '手动顺序'], ['title', '名称 / 编号'], ['recent', '最近作答'], ['score', '最近得分']], conditions.sort)}</select></label>
                        </div>
                    </div>
                </details>
            </div>`;
        }

        function summaries() {
            if (!['all', 'none'].includes(conditions.topic) && !getState().paperTopics.some(topic => topic.id === conditions.topic)) {
                conditions.topic = 'all';
            }
            const collection = conditions.collection === 'all-collected' ? 'complete' : conditions.collection;
            return tools.filter(index().summaries, getState().paperTopics, {...conditions, collection});
        }

        function scoreText(attempt) {
            const result = PaperdeskGrading.summary(attempt);
            return `${result.score} / ${result.total}`;
        }

        function rowsHTML(rows) {
            return rows.map(summary => {
                const paper = summary.paper;
                const pending = conditions.progress === 'correction' && summary.pendingCorrection;
                const progress = pending ? 'correction' : summary.progress;
                const label = pending ? '待订正 ' + (pending.total - pending.done) + ' 题' : tools.progressLabels[progress];
                const scored = pending ? pending.attempt : progress === 'graded' && summary.latest;
                const action = pending
                    ? btn('去订正', 'edit', 'resumeReview:correction:' + pending.index + ':' + pending.attempt.id, 'primary small')
                    : btn('开始考试', 'play', 'startPaper:' + paper.id, 'primary small');
                const collection = summary.collection;
                return `<div class="paperrow paper-card ${paper.id === selected ? 'selected' : ''}" draggable="true" tabindex="0" data-paper-row="${esc(paper.id)}">
                    <div class="papericon">${ic('paper')}</div>
                    <div class="papertext"><strong>${esc(paper.title)}${paper.sealed ? `<span class="paper-seal" title="已封存" aria-label="已封存">${ic('lock')}</span>` : ''}</strong>
                        <p>${paper.questions.length} 题 · ${summary.points} 分 · ${paper.minutes} 分钟${summary.topic ? ' · ' + esc(summary.topic) : ''}</p>
                        <div class="paper-card-state">${summary.count ? `<span>做过 ${summary.count} 次</span>` : ''}<span class="smallmuted">已入库 ${collection.collected}/${collection.total} 题${collection.partial ? ' · 部分小问' : ''}</span></div>
                    </div>
                    <div class="paper-card-progress paper-progress ${progress}"><span>${label}</span>${scored ? `<span class="paper-card-score">${tools.hasGrade(scored) ? '' : '当前 '}${scoreText(scored)}</span>` : ''}</div>
                    <div class="actions">${btn('详情', 'paper', 'paperDetail:' + paper.id, 'small')}${action}</div>
                </div>`;
            }).join('') || '<div class="empty">没有符合条件的试卷</div>';
        }

        function attemptsHTML(summary) {
            if (!summary.attempts.length) {
                return '<div class="smallmuted paper-empty-record">暂无提交记录</div>';
            }
            return summary.attempts.map(attempt => `<div class="paper-attempt-row" data-paper-attempt="${esc(attempt.id)}">
                <div><strong>${esc(attempt.date || '')}${attempt.practice ? ' · 练习' : ''}</strong><small>${tools.hasGrade(attempt) ? scoreText(attempt) : '已提交 · 待批改'}</small></div>
                <div class="actions"><button class="btn small" data-paper-action="viewAttempt" data-id="${esc(attempt.id)}">查看与批改</button></div>
            </div>`).join('');
        }

        function detailExtras(paperId) {
            const summary = index().summaries.get(paperId);
            const collection = summary.collection;
            const disabled = !summary.canCollect || collection.status === 'all';
            return `<label class="field paper-detail-topic"><span>所属专题</span>${topicPicker('paperDetailTopic', summary.paper.topicId)}</label><div class="paper-collection-summary"><span>已入题库 ${collection.collected}/${collection.total} 题${collection.partial ? ' · 含部分小问' : ''}</span>
                <button class="btn small" data-paper-action="collect" data-id="${esc(paperId)}" ${disabled ? 'disabled' : ''} title="${summary.canCollect ? '收录到题库，保留已有题目' : '完成作答或解除封存后可收录'}">${collection.status === 'none' ? '收录整卷' : '收录剩余题目'}</button>
            </div><div class="sectiontitle">历次作答</div>${attemptsHTML(summary)}`;
        }

        function pageHTML() {
            const rows = summaries();
            if (!rows.some(summary => summary.paper.id === selected)) {
                selected = null;
            }
            return `<div class="pagehead"><h1>试卷</h1><div class="actions">${btn('导入试卷', 'upload', 'importPaper')}${btn('创建试卷', 'plus', 'newPaper', 'primary')}</div></div>
                <div class="paper-quick-filters">${[['all', '全部'], ['new', '未做'], ['submitted', '待批改'], ['graded', '已评分'], ['correction', '待订正']].map(([value, label]) => `<button class="btn small" data-paper-quick="${value}">${label}</button>`).join('')}<span class="paper-topic-scope smallmuted">${conditions.topic === 'all' ? '' : esc(conditions.topic === 'none' ? '未分类' : tools.topicPath(getState().paperTopics, conditions.topic))}</span><span class="smallmuted" id="paperResultCount">${rows.length} / ${getState().papers.length} 套</span></div>
                <div class="papers-body"><aside class="paper-topics-pane" id="paperTopicsPane" aria-label="试卷分类">${sidebar()}</aside><div class="contentpage paper-cards" id="paperRows">${rowsHTML(rows)}</div></div>`;
        }

        function bindDetail(paperId) {
            document.getElementById('paperDetailTopic').onchange = event => movePaper(paperId, event.target.value || null);
        }

        function updateQuickFilters() {
            for (const button of document.querySelectorAll('[data-paper-quick]')) {
                const value = button.dataset.paperQuick;
                let active;
                if (value === 'new') {
                    active = conditions.work === 'new' && conditions.progress === 'all';
                } else if (value === 'all') {
                    active = conditions.work === 'all' && conditions.progress === 'all';
                } else {
                    active = conditions.work === 'all' && conditions.progress === value;
                }
                button.classList.toggle('active', active);
            }
            const count = ['work', 'progress', 'seal', 'collection', 'sort'].filter(key => conditions[key] !== defaults[key]).length;
            const badge = document.getElementById('paperFilterCount');
            badge.textContent = String(count);
            badge.classList.toggle('hidden', count === 0);
        }

        function fillRows() {
            const rows = summaries();
            if (!rows.some(summary => summary.paper.id === selected)) {
                selected = null;
            }
            document.getElementById('paperRows').innerHTML = rowsHTML(rows);
            document.getElementById('paperResultCount').textContent = `${rows.length} / ${getState().papers.length} 套`;
            bindRows();
            updateQuickFilters();
        }

        function bindRows() {
            for (const row of document.querySelectorAll('[data-paper-row]')) {
                row.ondragstart = event => {
                    if (event.target.closest('button, select')) {
                        event.preventDefault();
                        return;
                    }
                    event.dataTransfer.setData(paperDrag, row.dataset.paperRow);
                    event.dataTransfer.effectAllowed = 'move';
                };
                row.ondragover = event => {
                    if (event.dataTransfer.types.includes(paperDrag)) {
                        event.preventDefault();
                        row.classList.add('paper-drop-before');
                    }
                };
                row.ondragleave = () => row.classList.remove('paper-drop-before');
                row.ondrop = event => {
                    event.preventDefault();
                    const id = event.dataTransfer.getData(paperDrag);
                    const targetId = row.dataset.paperRow;
                    if (id && id !== targetId) {
                        perform(() => movePaper(id, getState().papers.find(paper => paper.id === targetId).topicId, targetId));
                    }
                };
                row.onkeydown = event => {
                    if (event.key === 'Enter' && !event.target.closest('button')) {
                        selected = row.dataset.paperRow;
                        viewPaper(selected);
                    }
                };
            }
        }

        function bindControls() {
            document.getElementById('paperQuery').oninput = event => {
                conditions.query = event.target.value;
                remember();
                fillRows();
            };
            for (const select of document.querySelectorAll('[data-paper-filter]')) {
                select.onchange = () => {
                    conditions[select.dataset.paperFilter] = select.value;
                    remember();
                    fillRows();
                };
            }
            bindRows();
            bindSidebar();
            updateQuickFilters();
        }

        function movePaper(id, topicId, beforeId = null) {
            if (!mutate(next => {
                const paper = next.papers.find(item => item.id === id);
                paper.topicId = topicId;
                if (beforeId) {
                    next.papers.splice(next.papers.indexOf(paper), 1);
                    next.papers.splice(next.papers.findIndex(item => item.id === beforeId), 0, paper);
                }
            })) {
                return;
            }
            conditions.topic = topicId || 'none';
            if (beforeId) {
                conditions.sort = 'default';
            }
            selected = id;
            remember();
            render();
        }

        function closeMenu() {
            document.querySelector('.paper-topic-menu')?.remove();
        }

        function beginTopicName(id = null, parentId = null) {
            closeMenu();
            const topic = getState().paperTopics.find(item => item.id === id);
            const row = id ? document.querySelector(`[data-paper-topic="${CSS.escape(id)}"]`) : document.createElement('div');
            const button = row.querySelector('button');
            if (button) {
                button.hidden = true;
            } else {
                document.querySelector('.paper-topic-tree').append(row);
            }
            row.draggable = false;
            const input = document.createElement('input');
            input.className = 'folder-inline-input topic-name-input';
            input.setAttribute('aria-label', '专题名称');
            input.value = topic?.name || '';
            input.placeholder = '专题名称';
            row.append(input);
            let finished = false;
            function commit() {
                if (finished) {
                    return;
                }
                perform(() => {
                    const name = tools.validateTopicName(getState().paperTopics, input.value, topic?.parentId || parentId, id);
                    const topicId = id || uid('TOPIC');
                    if (mutate(next => {
                        if (id) {
                            next.paperTopics.find(item => item.id === id).name = name;
                        } else {
                            next.paperTopics.push({id: topicId, name, parentId});
                        }
                    })) {
                        finished = true;
                        conditions.topic = topicId;
                        remember();
                        render();
                    }
                });
            }
            input.onkeydown = event => {
                if (event.isComposing || event.keyCode === 229) {
                    return;
                }
                if (event.key === 'Enter') {
                    event.preventDefault();
                    event.stopPropagation();
                    commit();
                } else if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    finished = true;
                    render();
                }
            };
            input.onblur = () => {
                if (!finished && input.value.trim()) {
                    commit();
                } else if (!finished) {
                    finished = true;
                    render();
                }
            };
            input.focus();
            input.select();
        }

        function topicMenu(event, id) {
            event.preventDefault();
            closeMenu();
            const topic = getState().paperTopics.find(item => item.id === id);
            const menu = document.createElement('div');
            menu.className = 'directory-context-menu paper-topic-menu';
            menu.setAttribute('role', 'menu');
            const actions = topic ? [['child', '新建子专题'], ['rename', '重命名'], ['root', '移至顶层'], ['delete', '删除专题…']] : [['child', '新建专题']];
            menu.innerHTML = actions.map(([action, name]) => `<button role="menuitem" data-topic-menu="${action}">${name}</button>`).join('');
            document.body.append(menu);
            menu.style.left = Math.max(8, Math.min(event.clientX, innerWidth - menu.offsetWidth - 8)) + 'px';
            menu.style.top = Math.max(8, Math.min(event.clientY, innerHeight - menu.offsetHeight - 8)) + 'px';
            menu.onclick = click => {
                const action = click.target.closest('[data-topic-menu]')?.dataset.topicMenu;
                closeMenu();
                if (action === 'child') {
                    beginTopicName(null, id);
                } else if (action === 'rename') {
                    beginTopicName(id);
                } else if (action === 'root') {
                    perform(() => {
                        if (mutate(next => tools.moveTopic(next, id, null))) {
                            render();
                        }
                    });
                } else if (action === 'delete') {
                    openModal('删除试卷专题', `<p>删除「${esc(topic.name)}」及其子专题？其中的试卷会移至未分类。</p>`, () => {
                        if (!mutate(next => tools.removeTopic(next, id))) {
                            return false;
                        }
                        conditions.topic = 'none';
                        remember();
                        render();
                        return true;
                    }, '删除专题');
                }
            };
            menu.onkeydown = key => {
                if (key.key === 'Escape') {
                    key.preventDefault();
                    key.stopPropagation();
                    closeMenu();
                }
            };
            menu.querySelector('button').focus();
        }

        function bindDrop(element, topicId) {
            element.ondragover = event => {
                if (event.dataTransfer.types.includes(paperDrag) || event.dataTransfer.types.includes(topicDrag)) {
                    event.preventDefault();
                    element.classList.add('drop-target');
                }
            };
            element.ondragleave = () => element.classList.remove('drop-target');
            element.ondrop = event => {
                event.preventDefault();
                element.classList.remove('drop-target');
                const paperId = event.dataTransfer.getData(paperDrag);
                const movingTopic = event.dataTransfer.getData(topicDrag);
                perform(() => {
                    if (paperId) {
                        movePaper(paperId, topicId);
                    } else if (movingTopic && movingTopic !== topicId) {
                        const bounds = element.getBoundingClientRect();
                        const before = topicId && event.clientY < bounds.top + bounds.height * 0.25;
                        const parentId = before ? getState().paperTopics.find(topic => topic.id === topicId).parentId : topicId;
                        if (mutate(next => tools.moveTopic(next, movingTopic, parentId, before ? topicId : null))) {
                            render();
                        }
                    }
                });
            };
        }

        function bindSidebar() {
            const root = document.querySelector('.paper-topics-root');
            bindDrop(root, null);
            document.getElementById('paperTopicsPane').oncontextmenu = event => {
                if (event.target.closest('.topic-name-input')) {
                    return;
                }
                const row = event.target.closest('[data-paper-topic]');
                topicMenu(event, row?.dataset.paperTopic || null);
            };
            for (const row of document.querySelectorAll('[data-paper-topic]')) {
                const id = row.dataset.paperTopic;
                bindDrop(row, id);
                row.ondragstart = event => {
                    if (event.target.closest('input')) {
                        event.preventDefault();
                        return;
                    }
                    event.dataTransfer.setData(topicDrag, id);
                    event.dataTransfer.effectAllowed = 'move';
                };
                row.onkeydown = event => {
                    if (event.key === 'F2' && !event.target.closest('input')) {
                        event.preventDefault();
                        beginTopicName(id);
                    }
                };
            }
        }

        document.addEventListener('pointerdown', event => {
            if (!event.target.closest('.paper-topic-menu')) {
                closeMenu();
            }
            const filters = document.querySelector('.paper-search-filters[open]');
            if (filters && !filters.contains(event.target)) {
                filters.open = false;
            }
        });
        window.addEventListener('blur', closeMenu);
        document.addEventListener('keydown', event => {
            if (getPage() !== 'papers' || document.getElementById('overlay').childElementCount) {
                return;
            }
            if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'f') {
                event.preventDefault();
                document.getElementById('paperQuery').focus();
                document.getElementById('paperQuery').select();
            } else if (event.key === 'Escape') {
                const filters = document.querySelector('.paper-search-filters[open]');
                if (filters) {
                    event.preventDefault();
                    filters.open = false;
                }
            }
        });
        document.addEventListener('click', event => {
            const action = event.target.closest('[data-paper-action]');
            if (action) {
                const id = action.dataset.id;
                perform(() => {
                    switch (action.dataset.paperAction) {
                        case 'viewAttempt':
                            viewAttempt(id);
                            break;
                        case 'resetFilters':
                            conditions = {...defaults, topic: conditions.topic};
                            remember();
                            render();
                            break;
                        case 'collect': {
                            let added = 0;
                            if (mutate(next => { added = tools.collectPaper(next, id, normalizeQuestion, uid); })) {
                                render();
                                viewPaper(id);
                                toast('已收录 ' + added + ' 道题目');
                            }
                            break;
                        }
                    }
                });
                return;
            }
            const quick = event.target.closest('[data-paper-quick]');
            if (quick) {
                const value = quick.dataset.paperQuick;
                conditions.work = value === 'new' ? 'new' : 'all';
                conditions.progress = ['all', 'new'].includes(value) ? 'all' : value;
                remember();
                for (const select of document.querySelectorAll('[data-paper-filter]')) {
                    select.value = conditions[select.dataset.paperFilter];
                }
                fillRows();
                return;
            }
            const fold = event.target.closest('[data-topic-fold]');
            if (fold) {
                const id = fold.dataset.topicFold;
                if (folded.has(id)) {
                    folded.delete(id);
                } else {
                    folded.add(id);
                }
                render();
                return;
            }
            const topic = event.target.closest('[data-topic-select]');
            if (topic) {
                conditions.topic = topic.dataset.topicSelect;
                remember();
                render();
                return;
            }
            const row = event.target.closest('[data-paper-row]');
            if (row && !event.target.closest('button, select')) {
                selected = row.dataset.paperRow;
                viewPaper(selected);
            }
        });

        return {sidebar, search, pageHTML, bindControls, bindSidebar, bindDetail, detailExtras, topicPicker, preferredTopic, assignImportTopic, invalidate, reset};
    },
};
