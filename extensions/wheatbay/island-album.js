// 图鉴独立于经营面板。筛选在完整目录中进行，只有当前页需要模型。
const dailyAlbum = (() => {
    const dialog = document.getElementById('album');
    const field = (name) => document.getElementById('album' + name);
    const query = field('Query');
    const month = field('Month');
    const kind = field('Kind');
    const owned = field('Owned');
    const detail = field('Detail');
    const shelf = field('Shelf');
    const exam = field('Exam');
    const browser = field('Browser');
    const checkout = field('Checkout');
    const pay = field('Pay');
    const notice = field('Notice');
    function chapter(item) {
        const id = (item.basic ? 'base.' : 'daily.')+item.kind;
        return IslandItems.directory.entries[id]?.chapter || '其他';
    }
    const tabs = field('Tabs');
    const sort = field('Sort');
    const scope = field('Scope');
    const returned = new Map();
    const locations = new Map();
    const materials = field('Materials');
    const views = new Map();
    let view = 'mine';
    let resume;
    let size;
    let pendingLight = false;
    let pendingArchive = 0;
    let requestedDates = [];
    let scrollTop = 0;
    function pageSize() {
        if (view === 'history') {
            const columns = innerWidth <= 840 ? 2 : 3;
            return columns * (innerHeight < 535 && innerWidth > 660 ? 1 : 2);
        }
        return (innerWidth <= 920 ? 3 : 4) * (innerHeight < 550 ? 1 : innerWidth <= 920 || innerHeight < 703 ? 2 : 3);
    }
    shelf.onscroll = () => {
        if (dialog.open && !browser.hidden) scrollTop = shelf.scrollTop;
    };
    let catalog = [];
    let models = [];
    let page = 0;
    let request = 0;
    let selected = '';
    let ready = false;
    const claimed = new Map();

    function options(label, values) {
        return `<option value="">${label}</option>` +
            [...new Set(values)].map((name) => `<option>${esc(name)}</option>`).join('');
    }
    function remember() {
        if (ready && view !== 'materials') {
            views.set(view, {
                query: query.value, month: month.value, kind: kind.value, owned: owned.value,
                sort: sort.value, page, selected, top: dialog.open && !browser.hidden ? shelf.scrollTop : scrollTop,
            });
        }
    }
    function filters() {
        month.innerHTML = options('全部月份', catalog.filter(item => !item.basic).map(item => item.date.slice(0, 7)));
        kind.innerHTML = options('全部类别', catalog.map(item => chapter(item)));
        for (const input of [month, kind, owned, sort]) {
            const key = input.id.slice(5).toLowerCase();
            input.value = resume[key] || '';
            if (input.selectedIndex < 0) input.value = '';
        }
        ready = true;
        search(resume.page || 0);
    }
    function showMaterials() {
        const foods = ['biscuit', 'bread'];
        const showFood = game.picnic.oven || foods.some(type => game.stock[type]);
        const rows = Object.entries(game.stock).filter(([id]) => showFood || !foods.includes(id));
        const harvest = rows.map(([id, count]) => harvestRow(id, count)).join('');
        const tiles = Object.entries(items.terrain).filter(([, tile]) => tile[3]).map(([type, [name, what, use]]) =>
            `<div class="row harvest"><i class="sample ${type}"></i>
                <div><b>${name}</b><span class="sub">${what}<br>${use}</span></div>
                <strong>${game.tileStock[type] || 0}</strong></div>`
        ).join('');
        materials.innerHTML = '<div>' + heading('收成', picnicShortcut()) + harvest + '</div><div>' +
            heading('地形块', button('terrainOpen', screen === 'terrain' ? '继续试铺' : '编辑地形', 'minor')) +
            tiles + '</div>';
    }
    // 收藏按定稿日识别。普通建筑按类型合并，保留每件原岛和原位，不改动存档。
    function indexStorage() {
        returned.clear();
        locations.clear();
        for (const record of game.storage.slice().reverse()) {
            const key = record.object.reward || 'base-' + record.object.type;
            if (!returned.has(key)) returned.set(key, []);
            returned.get(key).push(record);
        }
        // 查询时不反复遍历整岛。海灯没有格子，只记录所属岛屿和数量。
        function add(key, island, index) {
            if (!locations.has(key)) locations.set(key, game.islands.map(() => []));
            locations.get(key)[island].push(index);
        }
        game.islands.forEach((island, i) => {
            for (const [index, cell] of Object.entries(island.cells)) {
                if (cell.type === 'house' || cell.type === 'picnic' || (cell.crop && !cell.reward)) continue;
                add(cell.reward || 'base-' + cell.type, i, Number(index));
            }
            for (const date of island.lights || []) add(date, i, null);
        });
    }
    function chapterOrder(item) {
        const chapters = Object.values(items.directory.volumes).flatMap(volume=>Object.keys(volume));
        return chapters.indexOf(chapter(item));
    }
    function localItems() {
        const recent = [...claimed.keys()].sort().reverse();
        const keys = new Set([...returned.keys(), ...recent, ...locations.keys()]);
        const cards = [];
        for (const key of keys) {
            if (claimed.has(key)) {
                cards.push(claimed.get(key));
            } else if (key.startsWith('base-')) {
                const kind = key.slice(5);
                cards.push({date: key, basic: true, kind, name: items.objects[kind][0], color: '乳白'});
            }
        }
        return cards.sort((a,b)=>chapterOrder(a)-chapterOrder(b));
    }
    function stockCount(item) {
        const collectible = claimed.get(item.date);
        const fresh = collectible ? farm.inStock(collectible) : 0;
        return fresh + (returned.get(item.date)?.length || 0);
    }
    function open(next = 'mine', date = '', filter) {
        remember();
        request++;
        clearSelection();
        ready = false;
        view = next;
        resume = date ? {selected: date} : filter || views.get(view) || {};
        selected = resume.selected || '';
        query.value = resume.query || '';
        claimed.clear();
        for (const item of game.collection) claimed.set(item.date, item);
        indexStorage();
        field('Label').textContent = '仓库';
        field('Balance').innerHTML = money(game.coins);
        notice.textContent = '';
        for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab.dataset.view === view));
        field('Label').textContent = view==='book'?'图鉴':'仓库';
        browser.hidden = detail.hidden = view === 'materials' || view==='book';
        element('islandBook').hidden = view!=='book';
        materials.hidden = view !== 'materials';
        if (!dialog.open) {
            dialog.showModal();
            syncVisibility();
        }
        if (view==='book') {
            request++;
            islandBook.open();
            return;
        }
        if (view === 'materials') {
            showMaterials();
            return;
        }
        query.focus({preventScroll: true});
        const history = view === 'history';
        size = pageSize();
        query.placeholder = history ? '搜索名称、颜色或日期' : '搜索名称、颜色、岛屿或日期';
        month.hidden = owned.hidden = !history;
        scope.hidden = history;
        owned.innerHTML = history
            ? '<option value="">全部状态</option><option value="yes">已获得</option><option value="no">未获得</option>'
            : options('全部', ['可安放', '可播种', '岛上']);
        if (history) {
            retry();
        } else {
            catalog = localItems();
            filters();
        }
    }
    function resizeShelf() {
        if (!dialog.open || !exam.hidden || view === 'materials' || size === pageSize()) return;
        size = pageSize();
        if (!ready) return;
        resume = {selected};
        search(page);
    }
    window.addEventListener('resize', resizeShelf);
    tabs.onclick = event => {
        const next = event.target.dataset.view;
        if (next && next !== view) open(next);
    };
    scope.onclick = event => {
        const next = event.target.dataset.scope;
        if (next === undefined) return;
        owned.value = next;
        search();
    };
    function locationMatches(item) {
        if (!owned.value) return true;
        if (view === 'history') return claimed.has(item.date) === (owned.value === 'yes');
        if (owned.value === '可播种') return items.isSeed(item.kind);
        if (owned.value === '可安放') return !items.isSeed(item.kind) && stockCount(item) > 0;
        return locations.has(item.date) || game.picnic.gift === item.date;
    }
    function matches(item) {
        if (month.value && !item.date.startsWith(month.value)) return false;
        if ((kind.value && chapter(item) !== kind.value) || !locationMatches(item)) return false;
        const text = query.value.trim().toLowerCase();
        if (!text) return true;
        const terms = [item.name, item.basic ? '' : item.date, item.color, item.motif, chapter(item)];
        if (terms.join(' ').toLowerCase().includes(text)) return true;
        if (view === 'history') return false;
        const records = returned.get(item.date) || [];
        return game.islands.some((_, i) => farm.names[i].includes(text) &&
            (records.some(record => record.island === i) || locations.get(item.date)?.[i].length));
    }
    function clearSelection() {
        preview.mount(null);
        models = [];
        detail.replaceChildren();
        shelf.replaceChildren();
    }
    function search(target = 0) {
        if (!ready) {
            return;
        }
        for (const tab of scope.children) {
            tab.setAttribute('aria-pressed', String(tab.dataset.scope === owned.value));
        }
        const filtered = catalog.filter(matches);
        if (sort.value) filtered.sort((a, b) => a.name.localeCompare(b.name, 'zh'));
        // 复盘直达或窗口尺寸改变时按选中的款式定位，避免锁死日期搜索。
        if (resume.selected) {
            const index = filtered.findIndex(item => item.date === resume.selected);
            if (index >= 0) target = Math.floor(index / size);
        }
        const pages = Math.ceil(filtered.length / size);
        page = Math.max(0, Math.min(target, pages - 1));
        field('Pages').hidden = pages < 2;
        field('Prev').disabled = page === 0;
        field('Next').disabled = page + 1 >= pages;
        field('Page').textContent = `${page + 1} / ${pages}`;
        const entries = filtered.slice(page * size, (page + 1) * size);
        const dates = entries.map(item => item.date);
        request++;
        if (!dates.length) {
            resume = {};
            clearSelection();
            shelf.innerHTML = catalog.length
                ? '<div class="albumEmpty">没有匹配的物品<button class="minor">清除筛选</button></div>'
                : '<div class="albumEmpty">暂无物品记录</div>';
            if (!catalog.length && view !== 'history') {
                shelf.innerHTML = '<div class="albumEmpty">仓库里还没有物品<button class="primary" id="albumExplore">去每日图鉴</button></div>';
            }
            return;
        }
        // 继续输入但结果页没变时，保留当前模型的朝向和缩放。
        if (dates.length === models.length && models.every((item, index) => item.date === dates[index])) {
            return;
        }
        if (view === 'history') {
            requestedDates = dates;
            send('album', {dates, request});
        } else {
            display(entries);
        }
    }
    function archiveAction(item) {
        const fee = farm.archiveFee;
        const blocked = farm.archiveBlock(game, item, Date.now());
        if (blocked === '金币不足' && game.challenge && !game.challenge.archive) {
            return `<div class="albumPrice"><small>补开 ${fee} 枚 · 还差 ${fee - game.coins} 枚</small>
                <button id="albumArchive" class="minor">预览试卷</button></div>`;
        }
        if (blocked) {
            return row('往期挑战', blocked);
        }
        return `<div class="albumPrice"><small>开考费 ${fee} 金币</small>
            <button id="albumArchive" class="primary">免费预览试卷</button></div>`;
    }
    function copyLabel(item) {
        const unit = {apple: '棵', rabbit: '只', fountain: '座', lotus: '朵', barn: '座', duck: '盏', float: '盏', lamp: '盏', fence: '段', path: '块', shed: '间', hen: '只'};
        return '再买一' + (unit[item.kind] || '件');
    }
    function copyPrice(item) {
        return copyLabel(item) + ' ' + money(farm.copyPrices[item.kind]);
    }
    function confirmCopy(date, place = false) {
        const item = game.collection.find(entry => entry.date === date);
        const price = farm.copyPrices[item?.kind];
        if (checkout.open || !price || game.coins < price || farm.inStock(item) ||
            game.storage.some(record => record.object.reward === date)) {
            return;
        }
        field('Product').textContent = copyLabel(item) + '「' + item.name + '」';
        field('Amount').innerHTML = row('售价', money(price)) + row('购买后余额', money(game.coins - price));
        pay.disabled = false;
        pay.textContent = place ? '购买并安放' : '确认购买';
        const island = game.current;
        pay.onclick = () => {
            pay.disabled = true;
            send('copy', {reward: item.date, cost: price, place, island});
        };
        element('notice').hidden = true;
        checkout.showModal();
        syncVisibility();
    }
    checkout.onclose = () => {
        pay.onclick = null;
        syncVisibility();
    };
    field('Cancel').onclick = () => checkout.close();
    function sync() {
        if (game.copy && checkout.open) checkout.close();
        if (!dialog.open || !exam.hidden) return;
        if (view==='book') return islandBook.open();
        if (view === 'materials') {
            showMaterials();
            return;
        }
        if (!ready) return;
        const copy = game.copy;
        field('Balance').innerHTML = money(game.coins);
        const item = game.collection.find(entry => entry.date === selected);
        const changed = item && farm.inStock(item) !== farm.inStock(claimed.get(selected) || {});
        claimed.clear();
        for (const entry of game.collection) claimed.set(entry.date, entry);
        indexStorage();
        if (view !== 'history') catalog = localItems();
        if (pendingLight || copy || changed) {
            pendingLight = false;
            notice.textContent = copy?.error || game.message || '';
            const prior = models;
            search(page);
            // 只更新库存与动作，保留正在查看的模型朝向。
            if (models === prior && field('Actions')) {
                const current = models.find(entry => entry.date === selected);
                field('Actions').innerHTML = collectionAction(current);
                if (view === 'mine') {
                    const card = shelf.querySelector('[aria-pressed=true]');
                    card.querySelector('small').textContent = caption(current);
                    card.setAttribute('aria-label', current.name + ' ' + caption(current));
                }
            }
        }
    }
    function cancelArchive() {
        if (!pendingArchive) return;
        send('cancelArchive', {request: pendingArchive});
        pendingArchive = 0;
    }
    function archiveError({request, error}) {
        if (!pendingArchive || pendingArchive !== request || !dialog.open) return;
        pendingArchive = 0;
        notice.textContent = error;
        const start = field('StartArchive');
        start.disabled = false;
        field('Back').textContent = '返回图鉴';
        start.textContent = '支付 ' + farm.archiveFee + ' 金币并开考';
        element('grade').disabled = false;
    }
    function collectionAction(item) {
        const unlocked = claimed.get(item.date);
        if (!unlocked && !item.basic) {
            if (selected !== PaperdeskTime.date()) {
                return archiveAction(item);
            }
            if (selected === game.offer.date && game.challenge && !game.claimed && !game.generating) {
                return button('exam', '查看限时卷　·　' + game.challenge.minutes + ' 分钟　›', 'primary');
            }
            return '';
        }
        const type = items.placement[item.kind];
        const attributes = `data-type="${type}" data-reward="${esc(item.date)}"`;
        if (items.isSeed(item.kind)) {
            return button('plan', '选地播种　·　每格 ' + farm.seedPrice(type, true) + ' 金币', 'primary', attributes);
        }
        const stored = returned.get(item.date) || [];
        const water = items.onSea(item.kind);
        const islands = locations.get(item.date) || [];
        const local = islands[game.current] || [];
        const stock = stockCount(item);
        let action;
        if (stored.length) {
            action = button('stored', '安放', 'primary', `data-id="${esc(stored[0].id)}"`);
        } else if (stock > 0) {
            action = water ? '<button class="primary" id="albumLight">放到海上</button>' :
                button('plan', '安放', 'primary', attributes);
        } else if (item.basic) {
            action = local.length ? button('locate', '在岛上查看', 'primary', `data-index="${local[0]}"`) : '';
        } else {
            const price = farm.copyPrices[item.kind];
            action = game.coins >= price
                ? `<button class="primary" id="albumBuy">${copyPrice(item)}</button>`
                : button('correct', '还差 ' + (price - game.coins) + ' 枚 · ' + earningLabel(), 'minor');
        }
        const takeBack = water && local.length ? '<button class="minor" id="albumTake">收回一件</button>' : '';
        const counts = islands.flatMap((slots, i) => slots.length ? [farm.names[i] + ' ×' + slots.length] : []);
        const withResident = game.picnic.gift === item.date;
        const holder = withResident ? '小禾 ×1' : '';
        const status = [stock ? '库存 ' + stock : '', holder, ...counts].filter(Boolean).join('　');
        if (!item.basic && game.current === 0 && !editingDraft() && !portStudio.active() && !takeBack) {
            if (withResident) {
                action = button('picnicOpen', '从小禾处取回', 'minor', 'data-type="display"') + action;
            } else if (stock > 0) {
                action = button('picnicOption', '送给小禾', 'minor', 'data-task="give" ' + attributes) + action;
            }
        }
        return `<div class="albumPrice"><small>${status}</small>${takeBack}${action}</div>`;
    }
    function select(index, item = models[index]) {
        if (!item) {
            return;
        }
        selected = item.date;
        for (const button of shelf.querySelectorAll('button')) {
            button.setAttribute('aria-pressed', String(Number(button.dataset.slot) === index));
        }
        const title = heading(chapter(item) + (item.basic ? '' : '　·　' + esc(item.date)));
        const info = item.basic ? description(items.objects[item.kind]) : prize(item, false);
        detail.innerHTML = modelCard(item) + title + info + '<div id="albumActions">' + collectionAction(item) + '</div>';
        preview.mount(detail.querySelector('.modelCard'), item);
    }
    // 今日卡片和图鉴共用同一份挑战。确认前不启动计时，也不重选题目。
    function showExam(archive = false) {
        if (game.offer.date !== PaperdeskTime.date()) {
            dialog.close();
            send('refresh');
            return;
        }
        if (!dialog.open) {
            dialog.showModal();
            syncVisibility();
            const item = game.offer;
            const title = heading(esc(item.date) + '　·　' + chapter(item));
            detail.innerHTML = modelCard(item) + title + prize(item, false);
            preview.mount(detail.querySelector('.modelCard'), item);
        }
        tabs.hidden = true;
        field('Balance').hidden = true;
        detail.hidden = false;
        materials.hidden = true;
        browser.hidden = true;
        exam.hidden = false;
        field('Label').textContent = archive ? '往期物品' : '今日物品';
        const label = ready ? '返回图鉴' : screen === 'home' ? '返回今日物品' : '返回岛屿';
        exam.innerHTML = challenge('<button class="plain" id="albumBack">' + label + '</button>', archive);
        if (archive) {
            const item = models.find(entry => entry.date === selected);
            const challengeId = game.challenge.id;
            const start = field('StartArchive');
            if (game.coins < farm.archiveFee) {
                start.outerHTML = button('correct', '还差 ' + (farm.archiveFee - game.coins) + ' 枚 · ' + earningLabel(), 'minor');
            } else {
                start.onclick = () => {
                    pendingArchive = ++request;
                    notice.textContent = '';
                    start.disabled = true;
                    start.textContent = '正在核对物品…';
                    field('Back').textContent = '取消开考并返回图鉴';
                    element('grade').disabled = true;
                    send('startArchive', {
                        request: pendingArchive,
                        date: item.date, name: item.name, fee: farm.archiveFee,
                        challengeId, autoGrade: element('grade').checked,
                    });
                };
            }
        }
        field('Back').onclick = returnFromExam;
        exam.scrollTop = 0;
        field('Label').tabIndex = -1;
        field('Label').focus({preventScroll: true});
    }
    function clearExam() {
        cancelArchive();
        notice.textContent = '';
        exam.hidden = true;
        exam.replaceChildren();
        browser.hidden = false;
        tabs.hidden = false;
        field('Balance').hidden = false;
        field('Label').textContent = '仓库';
    }
    function returnFromExam() {
        if (!ready) {
            dialog.close();
            return;
        }
        clearExam();
        resizeShelf();
        detail.querySelector('[data-op="exam"], #albumArchive')?.focus({preventScroll: true});
    }
    function receive(message) {
        // 输入、翻页和关闭发生在磁盘读取期间时，丢弃较早的请求。
        if (!dialog.open || request !== message.request) {
            return;
        }
        const entries = message.entries.sort((a, b) => b.date.localeCompare(a.date));
        if (!ready) {
            catalog = entries;
            if (message.failed && !entries.length) {
                shelf.innerHTML = '<div class="albumEmpty">无法读取图鉴<button class="minor">重试</button></div>';
                return;
            }
            if (message.failed) {
                notice.innerHTML = '仅显示本地收藏和今日物品 <button class="minor">重试</button>';
            }
            filters();
            return;
        }
        // 宿主按归档顺序返回模型，网格保持用户选定的排序。
        const byDate = new Map(entries.map(item => [item.date, item]));
        display(requestedDates.map(date => byDate.get(date)).filter(Boolean));
    }
    function caption(item) {
        if (view === 'history') return item.date;
        if (items.isSeed(item.kind)) return '可播种';
        const count = stockCount(item);
        if (!count && game.picnic.gift === item.date) {
            return '小禾';
        }
        return count ? '×' + count : '岛上';
    }
    function display(entries) {
        clearSelection();
        models = entries;
        if (!models.length) {
            shelf.textContent = '没有可用的模型';
            return;
        }
        shelf.classList.toggle('dense', view !== 'history');
        shelf.classList.toggle('compactList', field('Pages').hidden && models.length <= 3);
        shelf.innerHTML = models.map((item, i) => {
            const status = view === 'history' && !claimed.has(item.date) ? '未获得' : '';
            return `<button data-slot="${i}" aria-label="${esc(item.name)} ${caption(item)} ${status}">
                <canvas aria-hidden="true" width="240" height="200"></canvas>
                <span title="${esc(item.name)}"><b>${esc(item.name)}</b><small>${caption(item)}</small></span>
                ${status ? '<em>' + status + '</em>' : ''}
            </button>`;
        }).join('');
        preview.thumbnails(shelf.querySelectorAll('canvas'), models);
        select(Math.max(0, models.findIndex((item) => item.date === selected)));
        shelf.scrollTop = resume.top || 0;
        const active = shelf.querySelector('[aria-pressed=true]');
        if (resume.selected && active) {
            const row = active.getBoundingClientRect();
            const bounds = shelf.getBoundingClientRect();
            if (row.top < bounds.top || row.bottom > bounds.bottom) {
                shelf.scrollTop += row.top - bounds.top;
            }
        }
        scrollTop = shelf.scrollTop;
        resume = {};
    }
    detail.onclick = event => {
        const target = event.target.closest('button');
        if (!target) {
            return;
        }
        if (target.id === 'albumArchive') {
            showExam(true);
        } else if (target.id === 'albumBuy') {
            confirmCopy(selected);
        } else if (target.id === 'albumLight' || target.id === 'albumTake') {
            if (pendingLight) return;
            pendingLight = true;
            target.disabled = true;
            send(target.id === 'albumLight' ? 'light' : 'takeLight', {reward: selected});
        }
    };
    shelf.onclick = (event) => {
        const button = event.target.closest('button');
        if (button?.dataset.slot !== undefined) {
            select(Number(button.dataset.slot));
        } else if (button?.id === 'albumExplore') {
            open('history');
        } else if (button && !catalog.length) {
            retry();
        } else if (button) {
            query.value = month.value = kind.value = owned.value = sort.value = '';
            search();
        }
    };
    function retry() {
        notice.textContent = '';
        ready = false;
        field('Pages').hidden = true;
        clearSelection();
        shelf.textContent = '读取中…';
        send('album', {request: ++request});
    }
    notice.onclick = event => {
        if (event.target.closest('button')) {
            retry();
        }
    };
    for (const input of [query, month, kind, owned, sort]) {
        input.oninput = () => search();
    }
    field('Prev').onclick = () => search(page - 1);
    field('Next').onclick = () => search(page + 1);
    function closeAlbum() {
        cancelArchive();
        dialog.close();
    }
    field('Close').onclick = closeAlbum;
    dialog.onclick = (event) => {
        if (event.target === dialog) {
            const box = dialog.getBoundingClientRect();
            if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
                closeAlbum();
            }
        }
    };
    dialog.oncancel = (event) => {
        if (ready && !exam.hidden) {
            event.preventDefault();
            returnFromExam();
        }
    };
    dialog.onclose = () => {
        remember();
        pendingLight = false;
        checkout.close();
        notice.textContent = '';
        clearExam();
        clearSelection();
        ready = false;
        claimed.clear();
        returned.clear();
        locations.clear();
        catalog = [];
        selected = '';
        syncVisibility();
        renderPanel();
    };
    function draft() {
        return {island: game.current, album: view, date: selected};
    }
    return {open, receive, showExam, sync, archiveError, draft, confirmCopy, copyPrice, current: () => view};
})();
