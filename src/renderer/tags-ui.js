/* 题目标签、侧栏筛选和轻量选择器；改标签时保留正文编辑器与滚动位置。 */
window.PaperdeskTagsUI = {
    create({getState, getFilter, setFilter, scopeQuestions, mutate, changed, openModal, toast, esc, ic}) {
        const tags = PaperdeskTags;
        let search = '';
        let picker = null;
        let menu = null;

        function stripHTML(target) {
            const question = tags.targetQuestion(getState(), target);
            const chips = tags.questionTags(question).map(name => `<button class="question-tag" data-tag-select="${esc(name)}">${esc(name)}</button>`).join('');
            return `<div class="question-tags" data-tag-target="${esc(JSON.stringify(target))}">${chips}
                <button class="ib" data-tag-edit aria-label="编辑标签" title="编辑标签">${ic('tag')}</button></div>`;
        }

        function sidebarHTML() {
            const settings = getState().settings;
            return `<div class="tag-sidebar-resize ${settings.tagsCollapsed ? 'hidden' : ''}" role="separator" tabindex="0" aria-label="调整标签栏高度" aria-orientation="horizontal"></div>
                <section class="tag-sidebar ${settings.tagsCollapsed ? 'collapsed' : ''}" style="--tag-height:${settings.tagsHeight || 240}px" aria-label="标签栏">
                    <button class="tag-sidebar-heading" data-tag-toggle aria-expanded="${!settings.tagsCollapsed}">${ic(settings.tagsCollapsed ? 'chev' : 'down')}<strong>标签</strong></button>
                    <div class="tag-sidebar-body"><input class="tag-search" type="search" value="${esc(search)}" placeholder="搜索标签" aria-label="搜索标签">
                        <div class="tag-sidebar-list"></div></div></section>`;
        }

        function refreshSidebar() {
            const list = document.querySelector('.tag-sidebar-list');
            if (!list) {
                return;
            }
            const selected = getFilter().tags;
            const counts = new Map();
            for (const question of scopeQuestions()) {
                for (const name of tags.questionTags(question)) {
                    counts.set(name, (counts.get(name) || 0) + 1);
                }
            }
            const names = tags.names(getState()).filter(name => name.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
            list.innerHTML = names.map(name => `<button class="tag-sidebar-row ${selected.includes(name) ? 'active' : ''} ${counts.get(name) ? '' : 'unused'}" data-tag-name="${esc(name)}" aria-pressed="${selected.includes(name)}" title="${esc(name)}">
                ${ic('tag')}<span>${esc(name)}</span><small>${counts.get(name) || 0}</small></button>`).join('')
                || '<div class="tag-sidebar-empty">暂无标签</div>';
        }

        function refreshFilters() {
            const root = document.getElementById('libraryTagFilter');
            if (!root) {
                return;
            }
            const filter = getFilter();
            root.classList.toggle('hidden', !filter.tags.length);
            root.innerHTML = filter.tags.map(name => `<button class="question-tag selected" data-tag-select="${esc(name)}" aria-label="取消标签筛选 ${esc(name)}">${esc(name)}${ic('close')}</button>`).join('')
                + (filter.tags.length > 1 ? `<select class="select" data-tag-match aria-label="标签匹配方式"><option value="all" ${filter.tagMode === 'all' ? 'selected' : ''}>全部满足</option><option value="any" ${filter.tagMode === 'any' ? 'selected' : ''}>满足任一</option></select>` : '')
                + '<button class="ib" data-tag-clear aria-label="清除标签筛选" title="清除标签筛选">×</button>';
            const mode = root.querySelector('[data-tag-match]');
            if (mode) {
                mode.onchange = () => setFilter(filter.tags, mode.value);
            }
        }

        function refresh() {
            refreshSidebar();
            refreshFilters();
            for (const root of document.querySelectorAll('[data-tag-target]')) {
                root.outerHTML = stripHTML(JSON.parse(root.dataset.tagTarget));
            }
        }

        function toggleFilter(name) {
            const filter = getFilter();
            const selected = filter.tags.includes(name) ? filter.tags.filter(value => value !== name) : [...filter.tags, name];
            setFilter(selected, filter.tagMode);
        }

        function closePicker() {
            picker?.remove();
            picker = null;
        }

        function positionPopup(root, left, top) {
            const bounds = root.getBoundingClientRect();
            root.style.left = Math.max(8, Math.min(left, innerWidth - bounds.width - 8)) + 'px';
            root.style.top = Math.max(8, Math.min(top, innerHeight - bounds.height - 8)) + 'px';
        }

        function openPicker(targets, anchor) {
            closePicker();
            const anchorBounds = anchor.getBoundingClientRect();
            const batch = targets.length > 1;
            const pending = new Set();
            let remove = false;
            picker = document.createElement('div');
            const root = picker;
            root.className = 'tag-picker';
            root.setAttribute('role', 'dialog');
            root.setAttribute('aria-label', batch ? '批量标签' : '题目标签');
            root.innerHTML = `<div class="tag-picker-heading"><strong>${batch ? `${targets.length} 道题的标签` : '题目标签'}</strong><button class="ib" data-picker-close aria-label="关闭标签选择">${ic('close')}</button></div>
                ${batch ? '<select class="select" data-picker-operation aria-label="标签操作"><option value="add">添加标签</option><option value="remove">移除标签</option></select>' : ''}
                <input class="tag-search" placeholder="搜索或新建标签" aria-label="搜索或新建标签" autocomplete="off">
                <div class="tag-picker-results"></div>${batch ? '<button class="btn primary" data-picker-apply>应用</button>' : ''}`;
            document.body.append(root);
            const input = root.querySelector('input');
            const results = root.querySelector('.tag-picker-results');
            function draw() {
                const term = input.value.trim().normalize('NFKC');
                const assigned = batch ? [...pending] : tags.questionTags(tags.targetQuestion(getState(), targets[0]));
                const available = tags.names(getState());
                const names = [...new Set([...assigned, ...available])].filter(name => name.toLocaleLowerCase().includes(term.toLocaleLowerCase()));
                if (term && !available.includes(term) && !assigned.includes(term) && !remove) {
                    names.push(term);
                }
                results.innerHTML = names.map(name => `<button class="tag-picker-option" role="checkbox" aria-checked="${assigned.includes(name)}" data-picker-name="${esc(name)}">
                    <span class="tag-picker-check">${assigned.includes(name) ? ic('check') : ''}</span><span>${esc(name)}</span>${!available.includes(name) ? '<small>新建</small>' : ''}</button>`).join('')
                    || '<div class="tag-sidebar-empty">暂无匹配标签</div>';
                const apply = root.querySelector('[data-picker-apply]');
                if (apply) {
                    apply.disabled = pending.size === 0;
                }
                positionPopup(root, anchorBounds.left, anchorBounds.bottom + 5);
            }
            function choose(name) {
                try {
                    if (batch) {
                        if (pending.has(name)) {
                            pending.delete(name);
                        } else {
                            pending.add(name);
                        }
                    } else {
                        const current = tags.questionTags(tags.targetQuestion(getState(), targets[0]));
                        const desired = current.includes(name) ? current.filter(value => value !== name) : [...current, name];
                        if (mutate(next => tags.set(next, targets[0], desired))) {
                            changed();
                            const targetVisible = [...document.querySelectorAll('[data-tag-target]')]
                                .some(element => element.dataset.tagTarget === JSON.stringify(targets[0]));
                            if (!targetVisible) {
                                closePicker();
                                return true;
                            }
                        } else {
                            return false;
                        }
                    }
                    draw();
                    return true;
                } catch (error) {
                    toast(error.message);
                    return false;
                }
            }
            root.onclick = event => {
                const option = event.target.closest('[data-picker-name]');
                if (option) {
                    choose(option.dataset.pickerName);
                } else if (event.target.closest('[data-picker-close]')) {
                    closePicker();
                } else if (event.target.closest('[data-picker-apply]')) {
                    try {
                        if (mutate(next => tags.batch(next, targets.map(target => target.id), [...pending], remove))) {
                            closePicker();
                            changed();
                        }
                    } catch (error) {
                        toast(error.message);
                    }
                }
            };
            results.onkeydown = event => {
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    const options = [...results.querySelectorAll('button')];
                    const index = options.indexOf(document.activeElement);
                    const direction = event.key === 'ArrowDown' ? 1 : -1;
                    options[(index + direction + options.length) % options.length]?.focus();
                }
            };
            const operation = root.querySelector('[data-picker-operation]');
            if (operation) {
                operation.onchange = () => {
                    remove = operation.value === 'remove';
                    pending.clear();
                    draw();
                };
            }
            input.oninput = draw;
            input.onkeydown = event => {
                if (event.isComposing) {
                    return;
                }
                if (event.key === 'Enter') {
                    event.preventDefault();
                    const term = input.value.trim().normalize('NFKC');
                    const option = [...results.querySelectorAll('[data-picker-name]')].find(button => button.dataset.pickerName === term)
                        || results.querySelector('[data-picker-name]');
                    if (option && choose(option.dataset.pickerName) && root.isConnected) {
                        input.value = '';
                        draw();
                        input.focus();
                    }
                } else if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    results.querySelector('button')?.focus();
                }
            };
            draw();
            input.focus();
        }

        function closeMenu() {
            menu?.remove();
            menu = null;
        }

        function editName(action, name) {
            const titles = {create: '新建标签', rename: '重命名标签', merge: '合并标签'};
            const others = tags.names(getState()).filter(value => value !== name);
            const control = action === 'merge'
                ? `<label class="field"><span>合并到</span><select id="tagName">${others.map(value => `<option value="${esc(value)}">${esc(value)}</option>`).join('')}</select></label>`
                : `<label class="field"><span>标签名称</span><input id="tagName" value="${action === 'rename' ? esc(name) : ''}" autocomplete="off"></label>`;
            openModal(titles[action], control, () => {
                const value = document.getElementById('tagName').value;
                if (action === 'rename' && value !== name && tags.names(getState()).includes(value.trim().normalize('NFKC'))) {
                    throw Error('已有同名标签，请使用合并');
                }
                if (!mutate(next => {
                    if (action === 'create') {
                        tags.create(next, value);
                    } else {
                        tags.rename(next, name, value);
                    }
                })) {
                    return false;
                }
                const filter = getFilter();
                const selected = [...new Set(filter.tags.map(tag => tag === name ? value.trim().normalize('NFKC') : tag))];
                setFilter(selected, filter.tagMode);
                return true;
            }, action === 'merge' ? '合并' : '保存');
            document.getElementById('tagName').focus();
        }

        function openMenu(name, left, top) {
            closeMenu();
            const actions = [['create', '新建标签']];
            if (name) {
                actions.push(['rename', '重命名']);
                if (tags.names(getState()).length > 1) {
                    actions.push(['merge', '合并到…']);
                }
                actions.push(['delete', '删除标签…']);
            }
            menu = document.createElement('div');
            menu.className = 'tag-context-menu';
            menu.setAttribute('role', 'menu');
            menu.innerHTML = actions.map(([action, label]) => `<button role="menuitem" data-tag-action="${action}">${label}</button>`).join('');
            document.body.append(menu);
            positionPopup(menu, left, top);
            menu.onclick = event => {
                const action = event.target.closest('[data-tag-action]')?.dataset.tagAction;
                if (!action) {
                    return;
                }
                closeMenu();
                if (action === 'delete') {
                    openModal('删除标签', `<p>删除「${esc(name)}」及其题目关联，题目保留。</p>`, () => {
                        if (!mutate(next => tags.remove(next, name))) {
                            return false;
                        }
                        const filter = getFilter();
                        setFilter(filter.tags.filter(value => value !== name), filter.tagMode);
                        return true;
                    }, '删除标签');
                } else {
                    editName(action, name);
                }
            };
            menu.onkeydown = event => {
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    const options = [...menu.querySelectorAll('button')];
                    const index = options.indexOf(document.activeElement);
                    const direction = event.key === 'ArrowDown' ? 1 : -1;
                    options[(index + direction + options.length) % options.length].focus();
                }
            };
            menu.querySelector('button').focus();
        }

        function bind() {
            const sidebar = document.querySelector('.tag-sidebar');
            if (!sidebar) {
                return;
            }
            const handle = document.querySelector('.tag-sidebar-resize');
            sidebar.querySelector('[data-tag-toggle]').onclick = () => {
                const collapsed = !getState().settings.tagsCollapsed;
                if (mutate(next => { next.settings.tagsCollapsed = collapsed; }, {quiet: true})) {
                    sidebar.classList.toggle('collapsed', collapsed);
                    handle.classList.toggle('hidden', collapsed);
                    const button = sidebar.querySelector('[data-tag-toggle]');
                    button.setAttribute('aria-expanded', String(!collapsed));
                    button.innerHTML = ic(collapsed ? 'chev' : 'down') + '<strong>标签</strong>';
                }
            };
            sidebar.querySelector('input').oninput = event => {
                search = event.target.value;
                refreshSidebar();
            };
            sidebar.oncontextmenu = event => {
                event.preventDefault();
                event.stopPropagation();
                openMenu(event.target.closest('[data-tag-name]')?.dataset.tagName, event.clientX, event.clientY);
            };
            sidebar.ondragover = event => {
                const row = event.target.closest('[data-tag-name]');
                if (row && event.dataTransfer.types.includes('application/x-paperdesk-questions')) {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'copy';
                    sidebar.querySelectorAll('.drop-target').forEach(item => item.classList.remove('drop-target'));
                    row.classList.add('drop-target');
                }
            };
            sidebar.ondragleave = event => {
                if (!sidebar.contains(event.relatedTarget)) {
                    sidebar.querySelectorAll('.drop-target').forEach(item => item.classList.remove('drop-target'));
                }
            };
            sidebar.ondrop = event => {
                const row = event.target.closest('[data-tag-name]');
                const data = event.dataTransfer.getData('application/x-paperdesk-questions');
                if (!row || !data) {
                    return;
                }
                event.preventDefault();
                sidebar.querySelectorAll('.drop-target').forEach(item => item.classList.remove('drop-target'));
                if (mutate(next => tags.batch(next, JSON.parse(data), [row.dataset.tagName]))) {
                    changed();
                }
            };
            function resize(height) {
                const available = document.querySelector('.sidebar').clientHeight;
                const maximum = Math.max(100, Math.min(500, available - 210));
                return Math.max(100, Math.min(maximum, height));
            }
            handle.onpointerdown = event => {
                if (event.button !== 0) {
                    return;
                }
                event.preventDefault();
                const start = {y: event.clientY, height: sidebar.offsetHeight};
                let height = start.height;
                handle.setPointerCapture(event.pointerId);
                handle.onpointermove = movement => {
                    height = resize(start.height + start.y - movement.clientY);
                    sidebar.style.setProperty('--tag-height', height + 'px');
                };
                handle.onpointerup = handle.onpointercancel = () => {
                    handle.onpointermove = null;
                    mutate(next => { next.settings.tagsHeight = height; }, {quiet: true});
                };
            };
            handle.onkeydown = event => {
                if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                    event.preventDefault();
                    const height = resize(sidebar.offsetHeight + (event.key === 'ArrowUp' ? 16 : -16));
                    if (mutate(next => { next.settings.tagsHeight = height; }, {quiet: true})) {
                        sidebar.style.setProperty('--tag-height', height + 'px');
                    }
                }
            };
            refreshSidebar();
            refreshFilters();
        }

        document.addEventListener('click', event => {
            const edit = event.target.closest('[data-tag-edit]');
            const name = event.target.closest('[data-tag-select], [data-tag-name]');
            if (edit) {
                const target = JSON.parse(edit.closest('[data-tag-target]').dataset.tagTarget);
                openPicker([target], edit);
            } else if (name) {
                toggleFilter(name.dataset.tagSelect || name.dataset.tagName);
            } else if (event.target.closest('[data-tag-clear]')) {
                setFilter([], 'all');
            }
        });
        document.addEventListener('pointerdown', event => {
            if (!event.target.closest('.tag-picker, [data-tag-edit]')) {
                closePicker();
            }
            if (!event.target.closest('.tag-context-menu')) {
                closeMenu();
            }
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && (picker || menu)) {
                event.preventDefault();
                event.stopPropagation();
                closePicker();
                closeMenu();
            }
        }, true);

        return {stripHTML, sidebarHTML, bind, refresh, openPicker, closePicker, closeMenu};
    },
};
