// 图鉴独立于经营面板。筛选在完整目录中进行，只有当前页需要模型。
const dailyAlbum = (() => {
    const dialog = document.getElementById('album');
    const field = (name) => dialog.querySelector('#album' + name);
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
    const kinds = {
        seed: '作物', hen: '动物', lamp: '灯具', float: '灯具', duck: '灯具',
        path: '建材', fence: '建材', shed: '建筑',
    };
    const size = 6;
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
    function reset() {
        query.value = '';
        month.value = kind.value = owned.value = '';
    }
    function open(status = '', date = '') {
        for (const item of game.collection) {
            claimed.set(item.date, item);
        }
        reset();
        owned.value = status;
        query.value = date;
        ready = false;
        month.innerHTML = options('全部月份', []);
        kind.innerHTML = options('全部类别', []);
        shelf.textContent = '读取中…';
        field('Pages').hidden = true;
        dialog.showModal();
        syncVisibility();
        // 复盘直达时先用本地收藏展示模型，不等待图鉴目录和缩略图。
        if (date && claimed.has(date)) {
            select(-1, claimed.get(date));
        }
        send('album', {request: ++request});
    }
    function matches(item) {
        const status = claimed.has(item.date) ? 'yes' : 'no';
        const terms = [item.name, item.date, item.color, item.motif, kinds[item.kind]].join(' ');
        return (!month.value || item.date.startsWith(month.value)) &&
            (!kind.value || kinds[item.kind] === kind.value) && (!owned.value || status === owned.value) &&
            terms.includes(query.value.trim());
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
        const filtered = catalog.filter(matches);
        const pages = Math.ceil(filtered.length / size);
        page = Math.max(0, Math.min(target, pages - 1));
        field('Pages').hidden = pages < 2;
        field('Prev').disabled = page === 0;
        field('Next').disabled = page + 1 >= pages;
        field('Page').textContent = `${page + 1} / ${pages}`;
        const dates = filtered.slice(page * size, (page + 1) * size).map((item) => item.date);
        request++;
        if (!dates.length) {
            clearSelection();
            shelf.innerHTML = catalog.length
                ? '<div class="albumEmpty">没有匹配的物品<button class="minor">清除筛选</button></div>'
                : '<div class="albumEmpty">暂无物品记录</div>';
            return;
        }
        // 继续输入但结果页没变时，保留当前模型的朝向和缩放。
        if (dates.length === models.length && models.every((item, index) => item.date === dates[index])) {
            return;
        }
        send('album', {dates, request});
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
        return `<button id="albumArchive" class="primary">查看往期挑战　·　${money(fee)}</button>`;
    }
    function confirmCopy() {
        const item = claimed.get(selected);
        const price = farm.copyPrices[item?.kind];
        if (!price || game.coins < price || farm.inStock(item)) {
            return;
        }
        field('Product').textContent = '再买一件「' + item.name + '」';
        field('Amount').innerHTML = row('售价', money(price)) + row('购买后余额', money(game.coins - price));
        pay.disabled = false;
        pay.onclick = () => {
            pay.disabled = true;
            send('copy', {reward: item.date, cost: price});
        };
        checkout.showModal();
    }
    field('Cancel').onclick = () => checkout.close();
    function receipt({date, error}) {
        if (!dialog.open || !ready) {
            return;
        }
        checkout.close();
        const item = game.collection.find(entry => entry.date === date);
        notice.textContent = error || '「' + item.name + '」已入库';
        if (item) {
            claimed.set(date, item);
        }
        if (selected === date) {
            select(models.findIndex(entry => entry.date === date));
        }
    }
    function archiveError(error) {
        notice.textContent = error;
        if (field('StartArchive')) {
            field('StartArchive').disabled = false;
        }
    }
    function collectionAction(item) {
        const unlocked = claimed.get(item.date);
        if (!unlocked) {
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
        if (item.kind === 'seed') {
            return button('plan', '选地播种　·　每格 ' + farm.seedPrices.seed + ' 金币', 'primary', attributes);
        }
        const stored = game.storage.find(record => record.object.reward === item.date);
        if (stored) {
            return row('已收起 · ' + farm.names[stored.island],
                button('stored', '重新安放', 'primary', `data-id="${esc(stored.id)}"`));
        }
        const water = ['float', 'duck'].includes(item.kind);
        const afloat = (here().lights || []).filter(date => date === item.date).length;
        const stock = farm.inStock(unlocked);
        let action;
        if (stock > 0) {
            action = water ? '<button class="primary" id="albumLight">放到海上</button>' :
                button('plan', '选择空地安放', 'primary', attributes);
        } else {
            const price = farm.copyPrices[item.kind];
            action = game.coins >= price
                ? `<button class="primary" id="albumBuy">再买一件 ${money(price)}</button>`
                : button('correct', '同款 ' + price + ' 枚 · 去订正', 'minor');
        }
        const takeBack = afloat ? '<button class="minor" id="albumTake">收回一盏</button>' : '';
        const locations = game.islands.flatMap((island, index) => {
            const count = water ? (island.lights || []).filter(date => date === item.date).length :
                Object.values(island.cells).filter(cell => cell.reward === item.date).length;
            return count ? [farm.names[index] + ' ×' + count] : [];
        });
        const status = ['库存 ' + stock, ...locations].join('　');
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
        const status = claimed.has(selected) ? '已获得' : '未获得';
        const title = heading(esc(item.date) + '　·　' + kinds[item.kind], status);
        detail.innerHTML = modelCard(item) + title + prize(item, false) + collectionAction(item);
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
            const title = heading(esc(item.date) + '　·　' + kinds[item.kind], '答完交卷即得');
            detail.innerHTML = modelCard(item) + title + prize(item, false);
            preview.mount(detail.querySelector('.modelCard'), item);
        }
        browser.hidden = true;
        exam.hidden = false;
        field('Label').textContent = archive ? '往期挑战' : '今日挑战';
        const label = ready ? '返回图鉴' : '返回今日物品';
        exam.innerHTML = challenge('<button class="plain" id="albumBack">' + label + '</button>', archive);
        if (archive) {
            const item = models.find(entry => entry.date === selected);
            const challengeId = game.challenge.id;
            const start = field('StartArchive');
            if (game.coins < farm.archiveFee) {
                start.outerHTML = button('correct', '还差 ' + (farm.archiveFee - game.coins) + ' 枚 · 去订正', 'minor');
            } else {
                start.onclick = () => {
                    start.disabled = true;
                    send('startArchive', {
                        date: item.date, name: item.name, fee: farm.archiveFee,
                        challengeId, autoGrade: element('grade').checked,
                    });
                };
            }
        }
        field('Back').onclick = returnFromExam;
        exam.querySelector('input').focus({preventScroll: true});
    }
    function clearExam() {
        exam.hidden = true;
        exam.replaceChildren();
        browser.hidden = false;
        field('Label').textContent = '每日图鉴';
    }
    function returnFromExam() {
        if (!ready) {
            dialog.close();
            return;
        }
        clearExam();
        detail.querySelector('[data-op="exam"], #albumArchive')?.focus({preventScroll: true});
    }
    function receive(message) {
        // 输入、翻页和关闭发生在磁盘读取期间时，丢弃较早的请求。
        if (!dialog.open || request !== message.request) {
            return;
        }
        const entries = message.entries.sort((a, b) => b.date.localeCompare(a.date));
        if (!ready) {
            ready = true;
            catalog = entries;
            month.innerHTML = options('全部月份', entries.map((item) => item.date.slice(0, 7)));
            kind.innerHTML = options('全部类别', entries.map((item) => kinds[item.kind]));
            if (message.failed && !entries.length) {
                shelf.innerHTML = '<div class="albumEmpty">无法读取图鉴<button class="minor">重试</button></div>';
                return;
            }
            if (message.failed) {
                notice.innerHTML = '仅显示本地收藏和今日物品 <button class="minor">重试</button>';
            }
            search();
            return;
        }
        clearSelection();
        models = entries;
        if (!models.length) {
            shelf.textContent = '没有可用的模型';
            return;
        }
        shelf.classList.toggle('compactList', field('Pages').hidden && models.length <= 3);
        shelf.innerHTML = models.map((item, i) => {
            const status = claimed.has(item.date) ? '已获得' : '未获得';
            return `<button data-slot="${i}" aria-label="${esc(item.date)} ${esc(item.name)} ${status}">
                <canvas aria-hidden="true" width="240" height="200"></canvas>
                <span><b>${esc(item.name)}</b><small>${esc(item.date)}</small></span>
                <em>${status}</em>
            </button>`;
        }).join('');
        preview.thumbnails(shelf.querySelectorAll('canvas'), models);
        select(Math.max(0, models.findIndex((item) => item.date === selected)));
        shelf.scrollTop = 0;
    }
    detail.onclick = event => {
        const target = event.target.closest('button');
        if (!target) {
            return;
        }
        if (target.id === 'albumArchive') {
            showExam(true);
        } else if (target.id === 'albumBuy') {
            confirmCopy();
        } else if (target.dataset.op === 'correct') {
            dialog.close();
        } else if (target.id === 'albumLight' || target.id === 'albumTake') {
            dialog.close();
            scene.reset();
            send(target.id === 'albumLight' ? 'light' : 'takeLight', {reward: selected});
        }
    };
    shelf.onclick = (event) => {
        const button = event.target.closest('button');
        if (button?.dataset.slot !== undefined) {
            select(Number(button.dataset.slot));
        } else if (button && !catalog.length) {
            retry();
        } else if (button) {
            reset();
            search();
        }
    };
    function retry() {
        notice.textContent = '';
        ready = false;
        clearSelection();
        shelf.textContent = '读取中…';
        send('album', {request: ++request});
    }
    notice.onclick = event => {
        if (event.target.closest('button')) {
            retry();
        }
    };
    for (const input of [query, month, kind, owned]) {
        input.oninput = () => search();
    }
    field('Prev').onclick = () => search(page - 1);
    field('Next').onclick = () => search(page + 1);
    field('Close').onclick = () => dialog.close();
    dialog.onclick = (event) => {
        if (event.target === dialog) {
            const box = dialog.getBoundingClientRect();
            if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
                dialog.close();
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
        checkout.close();
        notice.textContent = '';
        clearExam();
        clearSelection();
        ready = false;
        claimed.clear();
        catalog = [];
        selected = '';
        syncVisibility();
        renderPanel();
    };
    return {open, receive, showExam, receipt, archiveError};
})();
