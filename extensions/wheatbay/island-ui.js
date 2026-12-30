const farm = IslandFarm;
const items = IslandItems;
const element = (id) => document.getElementById(id);
const panel = element('panel');
let game;
let scene;
let screen = 'home';
let folded = false;
// 从复盘返回时临时展示当场物品，收起后恢复今日卡。
let reviewItemDate = '';
let selected = null;
let destination = null;
let choice = null;
let lastPaint = '';
let selectedIsland = 0;
let selectedKitty = null;
let kittyView = null;
// 海图试览只有展示用的岛和镜头。实际经营对象、余额和操作草稿始终指向原岛。
let scouting = null;
const viewedIsland = () => scouting?.index ?? game.current;
function scoutIsland(index) {
    closeMap();
    const island = farm.newIsland();
    scouting = {index,island,layout:islandLayout(index,island),camera:{...cameraState},climate:climatePreview};
    portView('center');
    render();
}
function returnToChart() {
    const {index,camera,climate} = scouting;
    scouting = null;
    climatePreview = climate;
    Object.assign(cameraState,camera);
    render();
    mapOpen(index);
}
function renderExcursion() {
    panel.hidden = true;
    element('tray').hidden = true;
    preview.mount(null,null);
    element('pins').replaceChildren();
    element('markers').classList.remove('placing');
    const backToMap = button('endScout','‹ 返回海图','','aria-label="返回海图"');
    element('head').innerHTML = '<div class="pill">'+backToMap+'</div>'+viewControls()+clockFace(islandTimeAt(Date.now()));
    element('tools').innerHTML = button('endScout',farm.names[scouting.index]+'　·　预览中　×','');
    element('sceneName').replaceChildren();
    paint();
}
let noticeTimer;
const esc = (value) =>
    String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;');
const coin = `<svg viewBox="0 0 24 24" aria-label="金币"><circle cx="12" cy="12" r="10" fill="#f6b331" stroke="#b96d19"/><circle cx="12" cy="12" r="7.2" fill="#ffdb6c"/><path fill="#b4691e" d="m12 7 4 5-4 5-4-5Z"/></svg>`;
const lock = `<svg viewBox="0 0 20 20"><path d="M6 9V6a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/><rect x="3" y="8" rx="2" width="14" height="10" fill="currentColor"/></svg>`;
const money = (value) => `<span class="flex">${coin} ${value}</span>`;
const button = (op, title, style = 'minor', extra = '') =>
    `<button class="${style}" data-op="${op}" ${extra}>${title}</button>`;
const heading = (title, note = '') =>
    `<div class="kicker">${title}${note ? '<em>' + note + '</em>' : ''}</div>`;
const row = (title, detail) => `<div class="row"><b>${title}</b>${detail}</div>`;
const back = () => button('home', '返回', 'plain');
const here = () => farm.current(game);
function earningLabel() {
    if (game.earning === 'grade') return '去评分';
    if (game.earning === 'challenge') return game.challenge ? '查看限时卷' : '添加题目';
    return '去订正';
}
const send = (action, data = {}) => window.parent.postMessage({wheatbay: 'request', action, ...data}, '*');
function setFolded(value) {
    reviewItemDate = '';
    folded = value;
    send('foldToday', {folded});
}
function syncVisibility() {
    sceneCovered = islandCatalog.dialog.open || projects.dialog.open || workshop.dialog.open || picnicDialog.open || element('albumCheckout').open || !element('atlas').hidden || element('showcase').open || element('album').open || element('balance').open;
    scene?.sync();
    islandAmbience.sync();
    preview.sync();
}
function notify(text) {
    clearTimeout(noticeTimer);
    element('notice').textContent = text;
    element('notice').hidden = false;
    noticeTimer = setTimeout(() => (element('notice').hidden = true), 2700);
}
function description([name, what, use]) {
    return `<h2>${esc(name)}</h2><p class="item">${esc(what)}<br>${esc(use)}</p>`;
}
let previewItem = null;
let category = 'sow';
function modelCard(item) {
    previewItem = !item.date && !item.parts ? {...item,portBuilding:true} : item;
    return '<div class="modelCard"><div class="turntable"></div><button aria-label="放大或收起模型"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/></svg></button></div>';
}
function toolBar() {
    const tools = [
        ['sow', '种植', 'M12 21V10M12 15Q3 15 3 6Q12 6 12 15M12 10Q12 2 21 2Q21 10 12 10'],
        ['build', '建造', 'M2 11L12 3L22 11M5 10V21H19V10M10 21V14H14V21'],
        ['expand', '扩地', 'M4 10V4H10M14 4H20V10M20 14V20H14M10 20H4V14M9 12H15M12 9V15'],
        ['inventory', '仓库', 'M3 7L12 2L21 7V18L12 22L3 18ZM3 7L12 12L21 7M12 12V22M8 5L16 10'],
        ['codex', '图鉴', 'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21'],
        ['home', '今日物品', 'M3 8H21V12H3ZM5 12V21H19V12M12 8V21M12 8Q4 8 6 4Q9 1 12 8Q15 1 18 4Q20 8 12 8'],
    ];
    let selectedTool = screen;
    if (screen === 'choices' || screen === 'plan') selectedTool = category;
    if (surveying()) selectedTool = 'expand';
    if (screen === 'terrain' || screen === 'project') selectedTool = 'build';
    const ripe = screen === 'home' ? farm.ripeCrops(game, Date.now()) : [];
    const harvest = ripe.length ? button('findRipe', '可收获 ' + ripe.length + ' 格', 'active') : '';
    return projects.shortcut() + harvest + tools
        .map(([op, label, path]) => {
            const icon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
            const selected = op === selectedTool && (screen !== 'home' || !panel.hidden &&
                (!reviewItemDate || reviewItemDate === game.offer.date));
            const attributes = op === 'home' ? `aria-controls="panel" aria-expanded="${selected}"` : '';
            return button(op, icon + label, selected ? 'active' : '', attributes);
        })
        .join('');
}
let supplyLand = false;
function expansion() {
    const close = button('home', '×', 'trayClose', 'aria-label="退出扩地"');
    if (screen === 'expand') {
        const text = here().owned.length === farm.parcels.length ? '全岛已开放' : '选择地块 · 每块 48 格';
        return '<b>' + text + '</b>' + button('terrainOpen', '编辑地形', 'trayLink') + close;
    }
    const plot = farm.parcels[selected];
    const quote = farm.parcelQuote(game, selected, supplyLand);
    const cost = quote.price;
    const title = `<span>${plot.label}<small>${plot.width} × ${plot.height} 格</small></span>`;
    let action;
    if (!farm.connected(game, selected)) {
        const adjacent = [(selected + 15) % 16, selected + 1];
        action = '先解锁其一' + adjacent.map(id =>
            button('area', farm.parcels[id].label + money(farm.parcelPrice(game, id)), 'trayLink', `data-index="${id}"`),
        ).join('');
    } else {
        const missing = Object.keys(quote.cost).find(type => (game.stock[type] || 0) < quote.cost[type]);
        const options = quote.canSupply ? button('supplyLand',
            supplyLand ? '改用金币' + money(farm.parcelPrice(game, selected)) :
                '自备建材' + money(farm.parcelQuote(game, selected, true).price), 'trayLink') : '';
        const materials = supplyLand ? '<span>木板、砖各 ×' + quote.cost.plank + '</span>' : '';
        let confirm = button('unlock', '确认解锁', 'trayPay');
        if (missing) {
            confirm = button('source', '缺' + items.stock[missing] + ' · 去备料', 'trayPay', 'data-type="' + missing + '"');
        } else if (game.coins < cost) {
            confirm = button('correct', '差 ' + (cost - game.coins) + ' 枚 · ' + earningLabel(), 'trayPay');
        }
        action = materials + options + confirm;
    }
    return '<div class="trayCrop">' + title + money(cost) + '</div>' + action + close;
}
function challengeName(test) {
    if (test?.promotion) {
        return 'Lv.' + test.promotion + ' 晋级挑战';
    }
    return test?.destination ? '开岛挑战' : '限时挑战';
}
function levelHint() {
    if (game.level === 100) return '已满级';
    if (game.finalPassed) return '完成剩余订正即可满级';
    const next = game.level + 1;
    const remaining = farm.requiredXp(next, game.roundSize) - game.xp;
    if (farm.promotionDue(game)) {
        return game.xp + ' 经验 · 待通过 Lv.' + next + ' 晋级挑战';
    }
    return game.xp + ' 经验 · 距 Lv.' + next + ' 还差 ' + remaining + ' 经验';
}
function levelButton() {
    const due = farm.promotionDue(game);
    return button('level', 'Lv.' + game.level + (due ? '<i></i>' : '') + '<span>›</span>', 'levelButton',
        `title="${levelHint()}" aria-label="Lv.${game.level}，${levelHint()}" aria-haspopup="dialog"`);
}
function levelScene() {
    if (!game.roundSize) return button('library', '前往题库', 'trayLink');
    if (game.level === 100) return '<h3>全题库订正完成 · 已满级</h3>';
    if (game.finalPassed) return '<h3>晋级卷已通过 · 完成剩余订正即可满级</h3>';
    const next = game.level + 1;
    const start = farm.requiredXp(game.level, game.roundSize);
    const goal = farm.requiredXp(next, game.roundSize);
    const progress = goal === start ? 1 : Math.max(0, Math.min(1, (game.xp - start) / (goal - start)));
    const ship = 42 + 462 * progress;
    const due = farm.promotionDue(game);
    const title = due ? '经验达标 · 待晋级' : '还差 ' + (goal - game.xp) + ' 经验';
    const line = next % 10 === 0 ? '通过晋级卷后升至 Lv.' : '下一等级 Lv.';
    const shore = farm.islandLevels.indexOf(next);
    const destination = shore < 0 ? game.current : shore;
    return `<div class="levelScene">
        <svg aria-hidden="true" viewBox="0 0 700 178">${defs}
        <rect width="700" height="178" fill="url(#water)"/>
        <path d="M0 100Q80 90 182 105T390 92T700 62V178H0Z" fill="#91cfd4" opacity=".53"/>
        ${use('bird', 335, 43, .9)}${use('bird', 365, 27, .65)}${use('bird', 390, 41, .7)}
        ${wrap(596, 94, .57, island(artPos[destination][2], true))}
        <path d="M42 140H504L560 121" fill="none" stroke="#488889" stroke-dasharray="2 8" stroke-linecap="round" stroke-width="3"/>
        <path d="M42 140H${ship}" stroke="#236e60" stroke-width="4" stroke-linecap="round"/>
        ${use('boat', ship, 131, .83)}</svg>
        <div><b>${title}</b><small>${line}${next}</small></div>
    </div>`;
}
function levelMilestones() {
    const {level, islands} = game;
    const gate = (Math.floor(level / 10) + 1) * 10;
    const rows = [];
    function add(rank, title, hint, action = '') {
        rows.push(`<li><b>Lv.${rank}</b><div><strong>${title}</strong><small>${hint}</small></div>${action}</li>`);
    }
    function land(index, hint) {
        if (islands[index]) return;
        const rank = farm.islandLevels[index];
        const name = farm.names[index];
        const eligible = game.qualified === index;
        const action = button('levelMap', eligible ? '去开岛' : '查看海图', 'trayLink', 'data-index="' + index + '"');
        add(rank, name, (eligible ? '已通过开岛卷。' : '') + hint, action);
    }
    for (const [rank, title, detail] of farm.milestones.filter(([rank]) => rank > level).slice(0, 2)) {
        add(rank, title, detail);
    }
    land(1, '开岛后可建造风车，用小麦磨面。');
    land(2, '开岛后可种向日葵，建造温室和灯塔。');
    land(3, '开岛后可建造观海茶亭，在海床种植和布置珊瑚。');
    const due = farm.promotionDue(game);
    const result = game.accessResults?.promotion;
    const pending = result?.promotion === gate && result.pending;
    if (due && pending) add(gate, '晋级卷待评分', '', button('accessReview', '去评分', 'primary', 'data-kind="promotion"'));
    else if (due) add(gate, '晋级挑战', '4 题 · 60 分钟', button('levelExam', '查看晋级卷', 'primary'));
    else if (gate <= 100 && !game.finalPassed) add(gate, '下次晋级挑战', '经验达标后开放');
    rows.sort((a,b) => Number(a.match(/Lv[.](\d+)/)[1]) - Number(b.match(/Lv[.](\d+)/)[1]));
    return '<ul class="milestones">' + rows.join('') + '</ul>';
}
function accessPaper(kind, backButton) {
    const {count, minutes, hard, mains, total} = game.specs[kind];
    const gate = kind === 'promotion';
    const name = gate ? 'Lv.' + (game.level + 1) + ' 晋级挑战' : farm.names[kind] + ' · 开岛挑战';
    const last = game.accessResults?.[kind];
    const previous = last && (!gate || last.promotion === game.level + 1) ? scoreRow(last) : '';
    const art = gate ? use('boat', 105, 91, 2) : wrap(105, 91, .54, island(artPos[kind][2], true));
    const subtitle = gate ? '晋级后继续升级' : '通过后可支付 ' + farm.landPrices[kind][0] + ' 枚金币开岛';
    return `<div class="accessBanner"><div><b>${name}</b><p>${subtitle}</p></div>
        <svg aria-hidden="true" viewBox="0 0 210 145">${defs}${art}</svg></div>` + previous +
        '<div class="accessTerms">' +
        row('限时作答', minutes + ' 分钟 · ' + count + ' 题 · 不可暂停') +
        row('试卷难度', '至少 ' + hard + ' 道 L4 以上' + (gate ? '' : '，含 ' + mains + ' 道 L5 主问题')) +
        row('通过条件', '折合百分制 ≥ ' + total + (gate ? '，每题 ≥ 50%' : '，主问题各 ≥ 60%')) + '</div>' +
        '<label class="grade"><input id="accessGrade" type="checkbox" ' + (game.autoGrade ? 'checked' : '') + '>交卷后自动批改</label>' +
        '<span class="sub">勾选后将试题、参考答案、正式作答、附件和计时记录交给 Codex，消耗额度。</span>' +
        '<div id="accessAction">' + button('access', '开始考试', 'primary', 'data-kind="' + kind + '"') + '</div>' + backButton;
}
function showLevel(exam = false) {
    const paper = exam && farm.promotionDue(game);
    atlas.dataset.view = paper ? 'levelExam' : 'level';
    atlas.setAttribute('aria-label', '岛屿等级');
    const top = `<div class="spread"><h2>岛屿等级　Lv.${game.level}</h2>
        ${button('close', '×', 'trayClose', 'aria-label="关闭等级"')}</div>`;
    const rules = '<details class="xpRules"><summary>经验怎么获得？</summary>' +
        '<p>本轮每道原题首次独立作答并评分后获得 10 经验，不限量。速练不计。每十级通过晋级卷，完成全库订正后满级。</p></details>';
    const round = game.roundSize ? '<div class="spread"><b>满级进度 · 已订正　' + game.reviewCount + ' / ' + game.roundSize +
        '</b>' + (game.reviewCount < game.roundSize || game.xp < game.roundSize * 10 ? button('roundNext', '继续学习', 'trayLink') : '') + '</div>' : '';
    atlas.innerHTML = top + (paper ? '<div class="chartExam">' +
        accessPaper('promotion', button('level', '返回等级', 'plain')) + '</div>' :
        levelScene() + round + levelMilestones() + rules);
    atlas.hidden = false;
    if (!atlas.open) atlas.showModal();
    atlas.scrollTop = 0;
    atlas.querySelector(paper ? 'input' : '[data-op=close]')?.focus({preventScroll: true});
    syncVisibility();
}

function prize(item, illustrate = true, useOverride) {
    const {name, what, use} = items.describe(item);
    return (illustrate ? modelCard(item) : '') + description([name, what, useOverride || use]);
}
function challenge(returnButton = back(), archive = false) {
    const test = archive ? {...game.challenge, promotion: null, destination: null} : game.challenge;
    const reward = archive || !game.claimed
        ? '<b>两题都作答，交卷就能获得物品。</b> '
        : '<b>已拥有此物品，再练不重复发放。</b> ';
    const list = test.titles
        .map((title, index) =>
            row(
                esc(title),
                button('original', '原题 ↗', '', `data-index="${index}"`),
            ),
        )
        .join('');
    return (
        heading(
            '限时挑战',
            test.minutes + ' 分钟',
        ) +
        '<div class="paper">' +
        list +
        '</div><p>' + reward + '限时，不可暂停。</p>' +
        `<label class="grade"><input type="checkbox" id="grade" ${game.autoGrade ? 'checked' : ''}>交卷后自动批改</label>
        <span class="sub">勾选后将试题、参考答案、正式作答、附件和计时记录交给 Codex，消耗额度。</span>` +
        (archive
            ? `<p>${game.coins >= farm.archiveFee
                ? '开考后余额 ' + (game.coins - farm.archiveFee) + ' 金币，漏答不退费。'
                : '余额 ' + game.coins + ' 金币，开考需 ' + farm.archiveFee + ' 金币。'}</p>
               <button id="albumStartArchive" class="primary">支付 ${farm.archiveFee} 金币并开考</button>`
            : button('start', '开始考试', 'primary', 'data-challenge="' + esc(test.id) + '"')) +
        returnButton
    );
}
function previousChallenge() {
    const result = game.lastResult;
    if (!result || result.receipt?.rule || result.receipt?.destination || result.receipt?.promotion) return '';
    const label = result.pending ? result.label + ' · 去评分' : '查看上次作答';
    return button('review', esc(label), 'plain');
}
function scoreRow(result) {
    if (!result?.label || !Number.isFinite(result.total)) {
        return '';
    }
    const details = result.unmet?.length ? '<p>' + result.unmet.map(esc).join('<br>') + '</p>' : '';
    const date = result.date ? result.date.slice(5) + ' · ' : '';
    return '<div class="accessScore">' + row(esc(date + result.label), '<span>折合 ' + result.total + '/100</span>') + details + '</div>';
}
function ownedAction(item) {
    const reward = 'data-reward="' + esc(item.date) + '"';
    const type = items.placement[item.kind];
    if (items.isSeed(item.kind)) {
        return button('plan', '选地播种 · ' + farm.seedLabel(game, type, item.date), 'primary', reward + ' data-type="' + type + '"');
    }
    if (items.onSea(item.kind) && farm.inStock(item)) {
        return button('light', farm.seaLabel(game, item), 'primary', reward);
    }
    if (type && farm.inStock(item)) {
        return button('plan', '选择空地安放', 'primary', reward + ' data-type="' + type + '"');
    }
    const stored = game.storage.find(record => record.object.reward === item.date);
    if (stored) return button('stored', '重新安放', 'primary', 'data-id="' + esc(stored.id) + '"');
    const price = farm.copyPrices[item.kind];
    if (price && game.coins >= price) {
        const water = items.onSea(item.kind);
        return button('copy', water ? '购买并安放 ' + money(price) : dailyAlbum.copyPrice(item),
            'primary', reward + (water ? ' data-place="sea"' : ''));
    }
    if (price) return button('correct', '还差 ' + (price - game.coins) + ' 枚 · ' + earningLabel(), 'minor', reward);
    return button('collection', '在仓库查看　›', 'minor', reward);
}
function invitation() {
    const reward = game.collection.find(item => item.date === reviewItemDate);
    if (reward) {
        return heading(reward.date === game.offer.date ? '今日物品' : '往期物品') + prize(reward) + ownedAction(reward);
    }
    const title = heading('今日物品');
    if (game.generating || !game.offer?.name) {
        return title + '<div class="designing"><i></i>正在制作模型</div>';
    }
    const owned = game.collection.find(item => item.date === game.offer.date);
    const card = title + prize(owned || game.offer);
    const test = game.challenge;
    if (!test) {
        const unavailable = '<p>' + esc(game.gap) + '</p>' + button('addQuestion', '添加题目', 'primary');
        return card + (owned ? ownedAction(owned) : unavailable) + previousChallenge();
    }
    if (!owned) {
        const label = '查看限时卷　·　' + test.minutes + ' 分钟';
        return card + button('exam', label, 'primary');
    }
    const label = test.promotion || test.destination ? challengeName(test) : '再练一卷';
    const action = ownedAction(owned);
    const duplicate = game.earning === 'challenge' && action.includes('data-op="correct"');
    return card + action + (duplicate ? '' : button('exam', label + '　›', 'plain'));
}
const balance = element('balance');
const walletView = (() => {
    const content = element('balanceContent');
    let records, page, scope, query, priceTab, request = 0;
    let size = 7;
    const resize = new ResizeObserver(([entry]) => {
        if (!balance.open || priceTab || !entry.target.isConnected) return;
        const row = entry.target.querySelector('.walletRow');
        if (!row) return;
        const next = Math.max(1, Math.floor(entry.contentRect.height / row.getBoundingClientRect().height));
        if (next !== size) {
            page = Math.floor(page * size / next);
            size = next;
            list();
        }
    });
    const tabs = {seeds: '种植', build: '建造与移动', terrain: '地形', land: '岛屿与扩地', copies: '每日物品'};
    const options = {all: '全部', income: '收入', expense: '支出'};
    const glyphs = {
        每日一题: 'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16M8 15l3 3 5-5',
        每日一题补做: 'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16M12 12v4l3 1',
        订正: 'M4 18l1-4L17 2l4 4L9 18l-5 1zM14 5l4 4M4 22h16',
        播种: 'M12 21V10M12 15Q3 15 3 6Q12 6 12 15M12 10Q12 2 21 2Q21 10 12 10',
        建造: 'M2 11L12 3L22 11M5 10V21H19V10M10 21V14H14V21',
        搬迁: 'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4',
        退款: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
        地块: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    };
    function entryRow(entry) {
        const [kind, ...rest] = entry.label.split(' · ');
        const income = entry.amount > 0;
        const glyph = glyphs[kind] || (income ? glyphs.退款 : glyphs.地块);
        const icon = `<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none"
            stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${glyph}"/></svg>`;
        const title = rest.length ? rest.join(' · ') : kind;
        const source = entry.island === undefined || kind === '开岛' ? '' : ' · ' + farm.names[entry.island];
        const label = (rest.length ? kind + ' · ' : '') + entry.time + source;
        const row = icon + `<span><b>${esc(title)}</b><small>${esc(label)}</small></span>
            <strong>${income ? '+' : '−'}${Math.abs(entry.amount)}</strong>`;
        const style = 'walletRow ' + (income ? 'credit' : 'debit');
        if (entry.link !== undefined) {
            return button('ledgerReview', row + '<i>›</i>', style,
                `data-index="${entry.link}" data-at="${entry.at}" title="查看作答 · ${esc(title)}"`);
        }
        return `<div class="${style}" title="${esc(title)}">${row}</div>`;
    }
    function list() {
        const term = query.trim().toLowerCase();
        const entries = records.filter(row =>
            (scope === 'all' || (scope === 'income' ? row.amount > 0 : row.amount < 0)) &&
            (!term || row.search.includes(term)));
        const pages = Math.ceil(entries.length / size);
        page = Math.max(0, Math.min(page, pages - 1));
        const rows = entries.slice(page * size, (page + 1) * size).map(entryRow).join('');
        const empty = records.length ? '没有匹配的记录' : '还没有收支记录';
        element('walletRows').innerHTML = rows || '<div class="walletEmpty">' + empty + '</div>';
        element('walletRows').scrollTop = 0;
        element('walletPages').innerHTML = pages > 1 ?
            button('ledgerPrev', '上一页', '', page ? '' : 'disabled') + (page + 1) + ' / ' + pages +
            button('ledgerNext', '下一页', '', page + 1 < pages ? '' : 'disabled') : '';
    }
    function buttons(values, current, op) {
        return Object.entries(values).map(([id, label]) => button(op, label, id === current ? 'active' : '',
            `data-rate="${id}" aria-pressed="${id === current}"`)).join('');
    }
    function render() {
        resize.disconnect();
        const pricing = Boolean(priceTab);
        content.classList.toggle('priceView', pricing);
        content.innerHTML = `<div class="walletHeader">
            ${button('wallet', '金币明细', pricing ? '' : 'selected')}
            ${button('prices', '物价', pricing ? 'selected' : '')}
            <b>余额 ${money(game.coins)}</b>
            ${button('closeBalance', '×', 'trayClose', 'aria-label="关闭金币明细与物价"')}</div>`;
        if (pricing) {
            content.insertAdjacentHTML('beforeend', '<div class="walletTools">' + buttons(tabs, priceTab, 'rates') +
                '</div>' + prices(priceTab));
            return;
        }
        content.insertAdjacentHTML('beforeend', `<div class="walletTools">
            ${buttons(options, scope, 'ledgerScope')}
            <input id="walletSearch" type="search" aria-label="搜索金币明细" placeholder="搜索题目、物品、岛屿或日期" value="${esc(query)}"></div>
            <div id="walletRows"></div><div id="walletPages"></div>
            <footer><details><summary>每日一题 +${farm.dailyPay} · 补做 +${farm.makeupPay} · 订正 +${farm.correctionPay} 金币</summary>
            已评分的正式作答，答对也能订正。写下订正并标记完成，同一原题的多个小问只计一次。
            满 30 天后参加新的限时考试，再次作答、评分和订正可再获得奖励。计算速练不计。</details>
            ${button('correct', earningLabel(), 'trayPay')}</footer>`);
        resize.observe(element('walletRows'));
        element('walletSearch').oninput = event => {
            query = event.target.value;
            page = 0;
            list();
        };
        list();
    }
    function refresh() {
        send('ledger', {request: ++request});
    }
    function receive(data) {
        if (!balance.open || data.request !== request) return;
        records = data.entries.map(entry => {
            const time = PaperdeskTime.dateTime(new Date(entry.at).toISOString()).slice(0, 16);
            const search = [entry.label, time, farm.names[entry.island]].join(' ').toLowerCase();
            return {...entry, time, search};
        });
        if (!priceTab) {
            list();
            resize.disconnect();
            resize.observe(element('walletRows'));
        }
    }
    function handle(op, target) {
        if (op === 'ledgerReview') {
            balance.close();
            return send('ledgerReview', {index: Number(target.dataset.index), at: Number(target.dataset.at), draft: editingDraft()});
        }
        if (!balance.open) {
            scope = 'all';
            query = '';
            page = 0;
            records = [];
            priceTab = null;
            render();
            balance.showModal();
            syncVisibility();
            return refresh();
        }
        if (op === 'ledgerNext' || op === 'ledgerPrev') {
            page += op === 'ledgerNext' ? 1 : -1;
            return list();
        }
        if (op === 'ledgerScope') {
            scope = target.dataset.rate;
            page = 0;
        }
        if (op === 'prices') priceTab ||= 'seeds';
        if (op === 'wallet') priceTab = null;
        if (op === 'rates') priceTab = target.dataset.rate;
        render();
        content.querySelector('[data-op="' + op + '"]' + (target.dataset.rate ? '.active' : ''))?.focus({preventScroll: true});
    }
    balance.addEventListener('click', event => {
        if (event.target !== balance) return;
        const rect = balance.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
            balance.close();
        }
    });
    balance.onclose = () => {
        resize.disconnect();
        records = [];
        content.replaceChildren();
        syncVisibility();
    };
    return {handle, receive, refresh, render};
})();

function prices(priceTab) {
    let headers;
    let rows;
    let note;
    if (priceTab === 'land') {
        headers = ['岛屿', '开岛', '平地', '岸地', '角地'];
        rows = farm.names.map((name, id) => [name, ...farm.landPrices[id]]);
        note = '每岛首块按标价解锁。之后自备木板和砖可按三分之一价扩地，数量随岛屿和地块递增。';
    } else if (priceTab === 'seeds') {
        headers = ['作物', '每格', '成熟', '收成'];
        rows = Object.entries(farm.seedPrices).map(([type, price]) => {
            if (type === 'seed' || type === 'root') {
                const crop = type === 'root' ? '胡萝卜' : '小麦';
                return ['限定' + crop, price, items.duration(items.minutes.seed), crop + ' ×2'];
            }
            const [name, , , minutes] = items.crops[type];
            return [name, price, items.duration(minutes), (items.yields[type] || 1) + ' ' + items.stock[type]];
        });
        note = '每次播种按格付费，收获免费。表中为基础成熟时间，喷泉和温室可缩短生长时间，最短 1 小时。';
    } else if (priceTab === 'terrain') {
        headers = ['地形块', '每格', '用途'];
        rows = Object.values(items.terrain).map(([name, , use, cost]) => [name, cost, use]);
        note = '先用库存，确认铺设时只支付缺少的地形块。换下的地形块退回库存。';
    } else if (priceTab === 'copies') {
        headers = ['每日物品', '每件', '移动'];
        rows = Object.entries(farm.copyPrices).map(([kind, cost]) => [
            items.collection[kind][0], cost, items.placement[kind] ? farm.moveCost(items.placement[kind]) : '—',
        ]);
        note = '补开往期挑战每次 ' + farm.archiveFee + ' 枚。永久解锁后，用完库存可添购同款。限定种子按格播种。';
    } else {
        headers = ['物品', '建造', '材料', '移动'];
        rows = Object.entries(farm.costs).map(([type, cost]) => {
            return [items.objects[type][0], cost, picnicCost(items.buildingMaterials(type)), farm.moveCost(type)];
        });
        rows.push(['小屋烤炉', IslandPicnic.oven.price, picnicCost(IslandPicnic.oven.cost), '随小屋'], ['小屋', '—', '—', farm.moveCost('house')], ['树木', '—', '—', farm.moveCost('tree')]);
        note = '收回后放回原位免费，换位置收取搬迁费。采石场开工每份 ' + items.processes.quarry.stone.price + ' 金币。';
    }
    const costColumns = {seeds: [1], build: [1, 3], copies: [1, 2], land: [1, 2, 3, 4], terrain: [1]};
    const head = headers.map((value, index) =>
        `<th>${value}${costColumns[priceTab].includes(index) ? coin : ''}</th>`).join('');
    const body = rows
        .map((values) => '<tr>' + values.map((value) => `<td>${value}</td>`).join('') + '</tr>')
        .join('');
    return `<div class="rateScroll"><table class="rates"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>
        <footer>${note}</footer>`;
}

// 收成图标独立于三维场景，库存变化时只需更新数量。
const harvestArt = {
    biscuit: '<text x="2" y="39" font-size="37">🫓</text>',
    bread: '<text x="2" y="39" font-size="37">🍞</text>',
    wheat: `<g transform="rotate(30 24 24)">
        <path d="M24 41V11M24 34Q12 32 12 21Q21 23 24 34" fill="#94a64a" stroke="#93722d" stroke-width="2.5" stroke-linecap="round"/>
        <path fill="#e59822" d="M24 32Q13 31 15 22Q24 24 24 32M24 24Q13 23 15 14Q24 16 24 24M24 16Q13 15 15 6Q24 8 24 16"/>
        <path fill="#f7bd35" d="M24 32Q35 31 33 22Q24 24 24 32M24 24Q35 23 33 14Q24 16 24 24M24 16Q35 15 33 6Q24 8 24 16"/>
        <path d="M24 13Q17 7 24 1Q31 7 24 13" fill="#efaf26"/>
    </g>`,
    carrot: `<path fill="#428757" d="M30 18Q19 10 26 4Q32 5 30 15Q32 1 40 5Q44 10 33 16Q43 10 45 16Q44 23 30 18"/>
        <path fill="#f47b2e" d="M6 40Q13 15 23 12C31 10 40 19 34 26Q27 34 9 42Q5 43 6 40"/>
        <path fill="#ffa640" d="M7 39Q14 16 23 12Q29 11 31 15Z"/>
        <path fill="none" stroke="#bc5425" stroke-width="2.2" stroke-linecap="round" d="M16 21l4 3m4 6 3 2m-16-1 3 2"/>`,
    bloom: `<g transform="translate(18 18)" fill="#f1ad28">
        ${Array.from({length: 10}, (_, i) => `<ellipse cy="-10" rx="3.8" ry="6" transform="rotate(${i * 36})"/>`).join('')}
        <circle r="8" fill="#925229"/><circle r="5" fill="#673927"/></g>
        <g stroke="#efe5ba" stroke-width="1.4" fill="#493831">
            <path d="M38 17Q44 35 34 33Q25 30 38 17ZM13 42Q22 24 27 35Q28 44 13 42ZM43 39Q28 28 29 38Q31 46 43 39Z"/>
            <path d="M38 21l-4 10m-17 9 8-4m7 2 8 2"/></g>`,
    flour: `<path fill="#c1854f" d="M13 7Q18 2 24 6Q31 2 35 7L30 15C37 21 43 36 36 41Q24 45 12 41C4 36 12 21 18 15Z"/>
        <path fill="#e8b777" d="M15 8H32L28 15Q40 34 32 39H13Q8 32 20 15Z"/>
        <ellipse cx="24" cy="8" rx="11" ry="4" fill="#986235"/><path fill="#fffdf1" d="M14 9Q24-3 34 9Q24 13 14 9"/>
        <path d="M17 15H31" stroke="#96462c" stroke-width="3" stroke-linecap="round"/>
        <circle cx="23" cy="29" r="8" fill="#fff2cc"/><path d="M23 35V25m-3 1 3 3 3-3m-6 4 3 3 3-3" fill="none" stroke="#c68c40" stroke-width="2"/>`,
    egg: `<ellipse cx="24" cy="39" rx="15" ry="3.5" fill="#c39b6c" opacity=".32"/>
        <path fill="#d59253" d="M24 4C16 4 9 20 9 28C9 45 39 45 39 28C39 20 32 4 24 4"/>
        <path fill="#f7c489" d="M24 4C16 4 9 20 9 28C9 41 32 40 34 26Q36 9 24 4"/>
        <ellipse cx="18" cy="16" rx="3" ry="6" fill="#fff0cd" transform="rotate(26 18 16)"/>`,
};

function focusPlot(index) {
    const [east, south] = farmPoint(index);
    Object.assign(cameraState, {east, south, scale: homeScale, touring: false});
}
function restoreBar() {
    const {type, item, originals, price} = farm.placementFor(game, choice.id, selected);
    const stored = game.storage.find(entry => entry.id === choice.id);
    const model = modelCard(item || {kind: type, color: '乳白', upgraded: stored.object.upgraded});
    const name = item?.name || items.objects[type][0] + (stored.object.upgraded ? ' Ⅱ' : '');
    let action;
    if (selected === null) {
        action = button('restore', '点选空地', 'trayPay', 'disabled');
    } else if (game.coins < price) {
        action = button('correct', '差 ' + (price - game.coins) + ' 枚 · ' + earningLabel(), 'trayPay');
    } else {
        action = button('restore', '确认安放' + (price ? money(price) : ''), 'trayPay');
    }
    const original = originals.length ? button('originalSpot',
        originals.length > 1 ? '切换原位' : '回原位', 'trayLink',
        originals.length === 1 && originals[0].from === selected ? 'disabled' : '') : '';
    return button('returnShelf', choice.view === 'catalog' ? '返回建造' : '返回仓库', 'trayLink') + model +
        `<b>${esc(name)}</b>` + original + action +
        button('home', '×', 'trayClose', 'aria-label="取消安放"');
}
const stockSprites = [
    'corn', 'feed', 'milk', 'cheese', 'wool', 'cotton',
    'cloth', 'blanket', 'log', 'plank', 'stone', 'brick',
    'orange', 'cane', 'sugar', 'jam', 'oil', 'omelet',
];
const meadowSprites = [
    'mallard', 'quail', 'goat', 'alpaca', 'bunny', 'silkworm',
    'apiary', 'goose', 'strawberry', 'pumpkin', 'cabbage', 'tomato',
    'rice', 'mulberry', 'aubergine', 'potato', 'honey', 'roast',
];
function cropIcon(type) {
    const meadow = meadowSprites.includes(type);
    const index = (meadow ? meadowSprites : stockSprites).indexOf(type);
    if (index >= 0) {
        const position = (index % 6) * 20 + '% ' + Math.floor(index / 6) * 50 + '%';
        return '<svg class="stockSprite' + (meadow ? ' meadow' : '') + '" viewBox="0 0 48 48" aria-hidden="true" style="background-position:' +
            position + '"></svg>';
    }
    return `<svg viewBox="0 0 48 48" aria-hidden="true">${harvestArt[type]}</svg>`;
}
function sowing() {
    return screen === 'plan' && Boolean(items.crops[choice.type]);
}
function lineType(type, reward) {
    return !reward && (type === 'path' || type === 'fence');
}
function laying() {
    return screen === 'plan' && lineType(choice.type, choice.reward);
}
function lineBar() {
    const [name, , , , ingredient, count] = items.objects[choice.type];
    const size = choice.indices.length;
    const total = count * size;
    const stock = game.stock[ingredient];
    const material = items.stock[ingredient];
    const label = `<span>${name}<small>${material} ${size ? '需 ' + total : '每格 ' + count} · 库存 ${stock}</small></span>`;
    const undo = button('undoSeed', '撤销', 'trayLink', choice.history.length ? '' : 'disabled');
    const action = stock < (total || count)
        ? button('plan', '去种' + material, 'trayPay', 'data-type="' + ingredient + '"')
        : button('plant', size ? '铺设 ' + size + ' 格' : '点选空地', 'trayPay', !size || choice.pending ? 'disabled' : '');
    return button('choices', '更换', 'trayLink') + '<div class="trayCrop">' + cropIcon(ingredient) + label + '</div>' +
        undo + action + button('home', '×', 'trayClose', 'aria-label="结束铺设"');
}
function seedSelection() {
    return sowing() || (screen === 'choices' && category === 'sow' && Boolean(choice?.indices));
}
function sowBar() {
    const {type, reward, indices} = choice;
    const variety = reward ? 'seed' : type;
    const item = game.collection.find(entry => entry.date === reward);
    const name = item?.name || items.crops[type][0];
    const cost = farm.sowCost(game, type, reward, indices.length);
    const times = (indices.length ? indices : [null]).map(i => farm.growingMinutes(here().cells, i, variety));
    const first = Math.min(...times);
    const last = Math.max(...times);
    const duration = items.duration(first) + (first === last ? '' : '–' + items.duration(last));
    const change = button('choices', '换种', 'trayLink');
    const price = cost > game.coins ? indices.length + ' 格共 ' + cost + ' 金币' : farm.seedLabel(game, type, reward);
    const extra = farm.extraYield(here().cells, indices, type);
    const goal = choice.target ? ' · 需种 ' + choice.target + ' 格' : '';
    const yieldCount = (reward ? 2 : items.yields[type] || 1) * indices.length + extra;
    const bonus = goal + (indices.length ? ' · 预计收 ' + yieldCount : '');
    const label = cropIcon(type) + `<span>${esc(name)}<small>${duration} · ${price}${bonus}</small></span>`;
    const undo = button('undoSeed', '撤销', 'trayLink', choice.history.length ? '' : 'disabled');
    const submit = cost > game.coins
        ? button('correct', '差 ' + (cost - game.coins) + ' 枚 · ' + earningLabel(), 'trayPay')
        : button('plant', indices.length ? '播种 ' + indices.length + ' 格 ' + money(cost) : '点选空地',
            'trayPay', !indices.length || choice.pending ? 'disabled' : '');
    return change + '<div class="trayCrop">' + label + '</div>' + undo + submit +
        button('home', '×', 'trayClose', 'aria-label="取消播种"');
}
function toggleSeed(index) {
    const {indices, history} = choice;
    const position = indices.indexOf(index);
    history.push({index, position});
    if (position < 0) indices.push(index);
    else indices.splice(position, 1);
    refreshSeeds(index);
}
function refreshSeeds(index) {
    const pin = element('pins').querySelector(`[data-op="cell"][data-index="${index}"]`);
    const active = choice.indices.includes(index);
    pin.classList.toggle('chosen', active);
    pin.setAttribute('aria-pressed', String(active));
    pin.textContent = active ? '✓' : '+';
    rememberWork();
    if (sowing() || laying()) {
        element('tray').innerHTML = laying() ? lineBar() : sowBar();
    }
}
function buildBar() {
    const {type, reward, view, relocate} = choice;
    const item = game.collection.find(entry => entry.date === reward);
    const illustration = modelCard(item || {kind: type, color: '乳白'});
    const cancel = view ? button('returnShelf', view === 'book' || view === 'history' ? '返回图鉴' : '返回仓库', 'trayLink')
        : button('choices', '更换', 'trayLink');
    const close = button('home', '×', 'trayClose', 'aria-label="取消建造"');
    const picked = Number.isInteger(selected);
    if (item) {
        return cancel + illustration + '<div class="trayCrop"><span>' + esc(item.name) + '<small>库存 ' +
            farm.inStock(item) + ' · 安放免费</small></span></div>' +
            button('place', picked ? '确认安放' : '点选空地', 'trayPay', picked ? '' : 'disabled') + close;
    }
    const name = items.objects[type][0];
    const quote = farm.buildingQuote(game, type);
    const conflict = projects.list().some(plan => plan.index === selected && plan.id !== relocate);
    if (relocate) {
        const label = conflict ? '已有计划' : picked ? '移到这里' : '点选空地';
        return illustration + '<b>' + name + ' · 计划移位</b>' + button('projectStopMove', '取消', 'trayLink') +
            button('projectMoved', label, 'trayPay', !picked || conflict ? 'disabled' : '');
    }
    const short = quote.price > game.coins;
    const gap = short ? '差 ' + (quote.price - game.coins) + ' 金币' : '';
    const materials = picnicCost(quote.missing);
    const condition = quote.lock?.label || [gap, materials && '缺' + materials].filter(Boolean).join(' · ');
    const label = '<span>' + name + '<small>' + (condition || picnicCost(quote.cost)) + '</small></span>';
    const save = button('projectSave', conflict ? '已有计划' : '保存计划',
        condition ? 'trayPay' : 'trayLink', !picked || conflict ? 'disabled' : '');
    const build = button('place', '建造' + money(quote.price), 'trayPay');
    const action = !picked ? button('place', '点选空地', 'trayPay', 'disabled') : save + (condition ? '' : build);
    return cancel + illustration + '<div class="trayCrop">' + label + (condition || !picked ? money(quote.price) : '') +
        '</div>' + action + close;
}
function returnShelf() {
    const view = choice.view;
    screen = 'home';
    choice = selected = null;
    render();
    if (view === 'catalog') return islandCatalog.open('build', 'owned', true);
    dailyAlbum.open(view);
}
function outputType(cell) {
    return cell.crop ? cell.type : IslandProduction.batch(cell)?.type || Object.keys(IslandProduction.recipes(cell))[0];
}
function animalControls(kind) {
    const species = pastureSpecies[kind];
    let actions = button('petAnimal', '互动', 'trayLink') + button('recallAnimal', '唤回', 'trayLink');
    if (!species.bird) {
        return actions;
    }
    actions += button('preenAnimal', '梳羽', 'trayLink', 'title="梳理羽毛"');
    if (species.swimmer) {
        const visible = scene?.pasture?.canSwim(selected);
        actions += button('swimAnimal', '去游泳', 'trayLink', 'id="animalSwim"' + (visible ? '' : ' hidden'));
    }
    return '<div role="group" aria-label="动物互动" style="display:grid;grid-template-columns:auto auto;gap:4px">' +
        actions + '</div>';
}

function detail() {
    const cell = here().cells[selected];
    const item = game.collection.find(entry => entry.date === cell.reward);
    const [name, , use] = items.crops[cell.type] || items.objects[cell.type] || items.collection[item.kind];
    const variety = items.seasonalCrops[islandClimate(islandTimeAt(Date.now()),viewedIsland(),climatePreview).season];
    const seasonal = !item && cell.crop && variety?.type === cell.type;
    const info = item ? items.describe(item) : {name:seasonal ? variety.name : name, use};
    let summary = info.use;
    if (cell.due) {
        const output = outputType(cell);
        const stock = '库存 ' + game.stock[output];
        const amount = cell.crop ? farm.harvestAmount(cell) : IslandProduction.batch(cell).count;
        summary = info.name === items.stock[output] ? stock : items.stock[output] + ' ×' + amount + ' · ' + stock;
    } else if (IslandProduction.recipes(cell)) {
        summary = workshop.summary(cell);
    } else if (cell.type === 'glass' && cell.upgraded) {
        summary = '相邻八格新播作物加速 ' + items.upgrades.glass.boost + '%';
    }
    const art = cell.crop && !item ? '<span class="cropBadge">' + cropIcon(cell.type) + '</span>'
        : modelCard(item || {kind: cell.type, color: '乳白', upgraded: cell.upgraded});
    const animal = Object.hasOwn(items.animals, cell.type) && !reducedMotion.matches;
    const activity = animal ? '<small id="animalActivity">' + (scene?.pasture?.status(selected) || '') + '</small>' : '';
    let html = art + `<div class="plotInfo"><b>${esc(info.name)}${cell.upgraded ? ' Ⅱ' : ''}</b>
        <small>${esc(summary)}</small>${activity}</div>`;
    if (cell.due) {
        html += '<div id="production">' + productionStatus(cell, Date.now()) + '</div>';
        if ((cell.crop || cell.type === 'citrus') && cell.due <= Date.now()) {
            const count = farm.ripeCrops(game, Date.now()).length;
            if (count > 1) html += button('harvestCrops', '收获全部 ' + count + ' 格', 'trayPay');
        }
    } else if (IslandProduction.recipes(cell)) {
        html += workshop.tray(cell);
    } else if (cell.type === 'house' || cell.type === 'barn') {
        html += button('materials', '查看收成', 'trayPay');
        if (cell.type === 'house' && game.current === 0) {
            html += button('picnicOpen', '送给小禾', 'trayLink');
            const ready = game.picnic.batch?.due <= Date.now();
            html += button('picnicOpen', ready ? '烤炉 · 可收取' : '烤炉', 'trayLink', 'data-type="oven"');
        }
    }
    if (animal) {
        html += animalControls(cell.type);
    }
    if (!cell.due && IslandProduction.upgradeRule(cell)) html += button('workImprove', '升级', 'trayLink');
    if (!cell.crop) {
        html += button('moving', '移动' + money(farm.moveCost(cell.type)), 'trayLink');
        if (cell.type !== 'house' && (!cell.due || cell.type === 'citrus')) html += button('store', '收回仓库', 'trayLink');
    }
    return html + button('closeDetail', '×', 'trayClose', 'aria-label="关闭详情"');
}
function closeDetail() {
    selected = null;
    screen = 'home';
    folded = true;
    render();
}
function moving() {
    const cell = here().cells[selected];
    const item = game.collection.find(entry => entry.date === cell.reward);
    const price = farm.moveCost(cell.type);
    const name = item?.name || items.objects[cell.type][0];
    let action;
    if (game.coins < price) {
        action = button('correct', '差 ' + (price - game.coins) + ' 枚 · ' + earningLabel(), 'trayPay');
    } else if (destination === null) {
        action = button('move', '点选空地' + money(price), 'trayPay', 'disabled');
    } else {
        action = button('move', '确认移动' + money(price), 'trayPay');
    }
    return modelCard(item || {kind: cell.type, color: '乳白'}) +
        `<b>移动 · ${esc(name)}</b>` + action + button('cancelMove', '取消', 'trayLink');
}
function movePreview(island) {
    if (screen !== 'moving' || destination === null) return island;
    const cells = {...island.cells, [destination]: island.cells[selected]};
    delete cells[selected];
    return {...island, cells};
}
function cancelMove() {
    destination = null;
    screen = 'detail';
    render();
}
function surveying() {
    return screen === 'expand' || screen === 'area';
}
function landLocks() {
    const pins = [];
    const survey = surveying();
    for (const {id, x, z, label} of farm.parcels) {
        if (here().owned.includes(id)) {
            continue;
        }
        const cost = farm.parcelPrice(game, id);
        const connected = farm.connected(game, id);
        const title = label + ' · ' + cost + ' 金币' + (connected ? '' : ' · 需先解锁邻地');
        let style = survey ? 'lock parcel' : 'lock compact';
        if (survey && !connected) style += ' corner';
        if (screen === 'area' && selected === id) {
            style += ' chosen';
        }
        pins.push(
            button(
                'area',
                survey && connected ? money(cost) : lock,
                style,
                `data-marker="${x},${z}" data-index="${id}" title="${title}" aria-label="未解锁 · ${title}"`,
            ),
        );
    }

    return pins;
}
function markers() {
    if (portStudio.active()) {
        element('pins').innerHTML = portStudio.pins();
        return;
    }
    // 家园保留可点的小锁，扩地时再展开价格。拍照、海图试览和选址不遮挡画面。
    const pins = screen === 'home' || surveying() ? landLocks() : [];
    if (['home', 'project', 'detail'].includes(screen)) pins.push(...projects.list().map(projects.pin));
    const placing = ['picnic', 'plan', 'stored', 'moving', 'choices', 'terrain'].includes(screen);
    element('markers').classList.toggle('placing', placing);
    element('markers').classList.toggle('picnicPick', screen === 'picnic');
    if (!surveying()) addCellMarkers(pins);
    element('pins').innerHTML = pins.join('');
}
function growthArea() {
    if (screen === 'moving') {
        return {center: destination, type: here().cells[selected]?.type};
    }
    if (screen === 'stored') {
        return {center: selected, type: game.storage.find(record => record.id === choice.id)?.object.type};
    }
    if (screen === 'plan' && !sowing()) {
        return {center: selected, type: choice.type};
    }
    return {};
}
function addCellMarkers(pins) {
    const grouped = (screen === 'home' || screen === 'detail') ? portHarvestBeds(pins) : null;
    const editing = screen === 'terrain';
    const selectingSeeds = seedSelection() || laying();
    const choosing = screen === 'picnic' || screen === 'plan' || screen === 'stored' || selectingSeeds;
    const showSpaces = choosing || editing || screen === 'choices' || screen === 'moving';
    const ground = terrainEditor.preview().ground;
    const origins = screen === 'stored'
        ? new Set(farm.placementFor(game, choice.id, selected).originals.map(record => record.from)) : null;
    const {center, type} = growthArea();
    const previewArea = Number.isInteger(center) && ['apple', 'rabbit', 'fountain', 'glass'].includes(type);
    const positions = showSpaces ? farm.positions : Object.keys(here().cells).map(Number);
    // 大批透明点击区共用正交地面投影。锁价、快速收获和选中标记仍保持竖直。
    const groupHits = !showSpaces && positions.length > 24;
    const hits = [];
    for (const index of positions) {
        if (!farm.available(game, index)) {
            continue;
        }
        const cell = here().cells[index];
        if (screen === 'picnic' && !picnicSpots.includes(index)) {
            continue;
        }
        if (screen === 'moving' && cell && index !== selected) continue;
        const inspect = selectingSeeds && !laying() && cell?.crop;
        if (cell && screen !== 'picnic' && !inspect && (choosing || editing)) {
            continue;
        }
        if (ground[index] && !editing) {
            continue;
        }
        const ready = cell?.due <= Date.now();
        let title = '空地';
        if (cell) {
            const definition = items.objects[cell.type] || items.crops[cell.type] || items.collection[cell.type];
            title = cell.type === 'picnic' ? '小禾的野餐布' : definition[0];
        }
        if (editing) {
            title = items.terrain[ground[index] || 'grass'][0];
        }
        let style = cell ? 'built' : 'space';
        if (inspect) {
            title = cropStatus(cell);
            style = 'planted';
        } else if (ready) {
            style = 'ready';
        }
        if (!cell && previewArea && farm.adjacent(center, index)) {
            style += ' boosted';
        }
        if (editing && here().ground[index] !== ground[index]) {
            style += ' painted';
        }
        const planted = selectingSeeds && choice.indices.includes(index);
        const highlighted = screen !== 'area' && (index === selected || (screen === 'moving' && index === destination));
        if (selectingSeeds ? planted : highlighted) {
            style += ' chosen';
        }
        const [x, z] = farmPoint(index);
        let icon = planted ? '✓' : cell ? '•' : '+';
        if (screen === 'moving' && index === selected) {
            if (destination === null) continue;
            title = '撤销预览';
            style = 'space origin';
            icon = '原';
        } else if (screen === 'moving' && index === destination) {
            title = '取消选点';
            icon = '✓';
        } else if (origins?.has(index)) {
            title = '原位 · 免费';
            style += ' origin';
            icon = '原';
        } else if (inspect) {
            icon = '';
        } else if (ready) {
            icon = '✓';
        }
        if (ready && (screen === 'home' || screen === 'detail')) {
            const label = '收取' + items.stock[outputType(cell)];
            if (!grouped?.has(index)) pins.push(button('harvest', '✓', 'ready quickHarvest',
                `data-index="${index}" data-marker="${x},${z}" title="${label}" aria-label="${label} ${index + 1}"`));
            style = highlighted ? 'built chosen' : 'built';
            icon = '';
        }
        const group = groupHits && style === 'built';
        (group ? hits : pins).push(
            button(
                'cell',
                icon,
                style,
                (selectingSeeds && !inspect ? `aria-pressed="${planted}" ` : '') +
                (group ? `style="translate:${x*32}px ${z*32}px" ` : '') +
                `data-index="${index}" data-marker="${x},${z}" title="${esc(title)}" aria-label="${esc(title)} ${index + 1}"`,
            ),
        );
    }
    if (hits.length) pins.unshift('<div class="plotPlane">' + hits.join('') + '</div>');
}
function clockFace(time) {
    const drawings = {
        night: '<path fill="#d6e2ff" stroke="#a7c1ec" d="M19.5 15A8.6 8.6 0 0 1 9 4.4a8.7 8.7 0 1 0 10.5 10.6Z"/><path fill="#ffdb8b" stroke="none" d="m17 2 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/>',
        day: '<circle fill="#ffcf4a" cx="12" cy="12" r="5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
        dawn: '<path fill="#ffdb73" d="M5 16a7 7 0 0 1 14 0Z"/><path d="M2 16h20M6 20h12M12 2v4M3 7l2 2m16-2-2 2"/>',
        dusk: '<path fill="#ff975b" d="M5 14a7 7 0 0 1 14 0Z"/><path d="M2 14h20M5 18h14M9 22h6"/>',
    };
    const {season,weather} = islandClimate(time,viewedIsland(),climatePreview);
    const cloud = '<path fill="#d4e8f0" stroke="#708da2" d="M5 15a4 4 0 1 1 1-8 6 6 0 0 1 11-1 4.6 4.6 0 0 1 2 9Z"/>';
    const symbols = {
        cloudy: cloud,
        storm: cloud + '<path stroke="#e8971f" d="M14 12l-5 6h5l-4 5"/>',
        rain: cloud + '<path stroke="#598bb0" d="M7 18l-2 3m8-3-2 3m8-3-2 3"/>',
        mist: '<path stroke="#7897a5" d="M2 6h13m-9 4h16M2 14h12m-8 4h15"/>',
        snow: '<path stroke="#659cc9" d="M12 2v20M3.4 7l17.2 10M3.4 17l17.2-10M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4m10 14-1-4 4-1M4 14l4 1-1 4m10-14-1 4 4 1"/>',
    };
    const phase = climateTime(time).phase;
    const selectedTime = {dawn:'清晨',day:'白天',dusk:'黄昏',night:'夜晚'}[climatePreview?.phase] || '';
    const label = (climatePreview?'预览'+selectedTime+' · ':'') + islandSeasons[season] + ' · ' + skyName(season, weather);
    return `<button id="islandTime" popovertarget="climate" title="四季和天气 · ${time.date} ${time.weekday}" class="pill ${phase}" aria-label="四季和天气 ${label} 北京时间 ${time.date} ${time.weekday} ${time.clock}">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">${symbols[weather] || drawings[phase]}</svg>
        <strong>${time.clock}</strong><small>北京</small><em>${label}</em><span>${time.date}</span></button>`;
}
function cropName(cell) {
    const item = game.collection.find(entry => entry.date === cell.reward);
    return item?.name || (items.crops[cell.type] || items.objects[cell.type])[0];
}
function maturityTime(due, reference = Date.now()) {
    const finish = islandTimeAt(due);
    return (finish.day === islandTimeAt(reference).day ? '' : '明天 ') + finish.clock;
}
function cropStatus(cell) {
    const status = cell.due <= Date.now() ? '已成熟' : maturityTime(cell.due) + ' 成熟';
    return cropName(cell) + ' · ' + status;
}
function showSowing(indices) {
    // 只在宿主确认入账后展示本批作物。温室覆盖不同时按实际到期时间显示区间。
    const first = here().cells[indices[0]];
    const times = indices.map(index => here().cells[index].due);
    const start = Math.min(...times);
    const end = Math.max(...times);
    const range = maturityTime(start) + (start === end ? '' : '–' + maturityTime(end, start));
    notify(`已种下 ${indices.length} 格${cropName(first)} · ${range} 成熟`);
    const planted = new Set(indices);
    for (const pin of element('pins').querySelectorAll('.planted')) {
        if (!planted.has(Number(pin.dataset.index))) continue;
        pin.innerHTML = cropIcon(first.type);
        pin.classList.add('fresh');
        pin.onanimationend = () => {
            pin.classList.remove('fresh');
            pin.replaceChildren();
        };
    }
}
function productionStatus(cell, now) {
    const labels = {
        crop: ['成熟时间', '收获'],
        mill: ['磨面完成', '收面粉'],
        coop: ['产蛋时间', '收鸡蛋'],
        citrus: ['结果时间', '采摘'],
    };
    const [finishLabel, claim] = labels[cell.crop ? 'crop' : cell.type] || ['完成时间', '收取'];
    if (now >= cell.due) {
        const output = outputType(cell);
        const amount = cell.crop ? farm.harvestAmount(cell) : IslandProduction.batch(cell).count;
        return button('produce', claim + cropIcon(output) + '×' + amount, 'trayPay',
            'aria-label="' + claim + '，' + items.stock[output] + ' ×' + amount + '"');
    }
    const finish = islandTimeAt(cell.due);
    const clock = finish.day === islandTimeAt(now).day ? finish.clock : finish.date + ' ' + finish.clock;
    const seconds = Math.ceil((cell.due - now) / 1000);
    const left = seconds >= 60 ? items.duration(Math.ceil(seconds / 60)) : seconds + ' 秒';
    const progress = Math.max(0, Math.min(1, (now - cell.at) / (cell.due - cell.at))) || 0;
    return `<div class="growing"><b>还需 ${left}</b>
        <progress aria-label="${finishLabel}" value="${progress}" max="1"></progress>
        <small>${finishLabel} · ${clock}</small></div>`;
}
function paint(now = Date.now()) {
    const region = viewedIsland();
    const island = scouting?.island || movePreview(terrainEditor.preview());
    const time = islandTimeAt(now);
    const light = climateTime(time);
    sky = light.phase;
    const {stages, next} = islandGrowth(island.cells, now);
    nextGrowth = next;
    const survey = !scouting && surveying();
    const portLayout = scouting?.layout || portStudio.layout(island);
    const climate = islandClimate(time, region, climatePreview);
    const picnicView = screen === 'picnic' ? selected : null;
    const tending = Boolean(scouting || portStudio.active() || ['moving', 'terrain', 'stored', 'plan', 'picnic'].includes(screen)) &&
        (portLayout.pieces.some(piece => piece.kind === 'kitty') ||
            Object.values(island.cells).some(cell => Object.hasOwn(items.animals, cell.type)));
    const key = JSON.stringify([tending, region, island, game.picnic?.version, picnicView, sky, time.month, climate, stages, survey, portLayout]);
    syncVisibility();
    if (key !== lastPaint) {
        lastPaint = key;
        scene?.dispose(true);
        const islands = game.islands.slice();
        islands[region] = island;
        scene = model(element('land'), {...game, current:region, picnicView, survey, islands, portLayout, tending, ...climate});
        if (screen === 'detail') {
            updateAnimalStatus();
        }
    } else {
        scene.size();
    }
    const previewBuilding = !scouting && screen === 'plan' && !choice.reward && !laying() && !sowing();
    scene.construction(!scouting && !portStudio.active() && ['home', 'detail', 'project', 'plan'].includes(screen) && !choice?.relocate,
        previewBuilding ? choice.type : null, selected);
    if (survey) scene.highlight(screen === 'area' ? selected : null);
    scene.setSun(light.hour);
    islandAmbience.sync();
}
function viewControls() {
    const needle = `<svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" opacity=".35"/>
        <path d="M12 3L16 13L12 11L8 13Z" fill="#d25f40"/>
        <path d="M12 21L8 12L12 14L16 12Z" fill="currentColor"/></svg>`;
    const turn = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
        stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
        <path d="M6 8C0 10 1 16 11 16H15L12 13M15 16L12 19M18 8C23 10 23 13 19 15"/>
        <circle cx="12" cy="8" r="3"/></svg>`;
    const compass = button('north', needle, '', 'title="恢复朝向" aria-label="恢复朝向"');
    const tour = panel.hidden && !reducedMotion.matches
        ? button('tour', turn, '', `aria-pressed="${cameraState.touring}" title="自动环绕" aria-label="自动环绕"`)
        : '';
    const [south,north] = islandTheme(viewedIsland()).views;
    const viewpoints = scouting || screen === 'home' || portStudio.active() ? button('dockView',south,'') + button('hillView',north,'') : '';
    const photo = !portStudio.active() && (scouting || screen === 'home') ?
        button('photo','<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"><path d="M3 7H7L9 4H15L17 7H21V20H3Z"/><circle cx="12" cy="13" r="4"/></svg>','','title="观景 · 隐藏界面" aria-label="观景"') : '';
    return (
        '<div class="pill zoom">' +
        button('minus', '−', '', 'aria-label="缩小"') +
        button('center', '全岛', '') +
        button('focus', '家园', '', 'title="WASD 平移 · 拖动旋转 · 滚轮缩放"') + viewpoints + photo +
        button('plus', '+', '', 'aria-label="放大"') +
        compass + tour +
        '</div>'
    );
}

function renderPanel() {
    if (screen !== 'home') reviewItemDate = '';
    panel.classList.toggle('todayCard', screen === 'home');
    const tray = element('tray');
    document.body.classList.toggle('choosingPicnic', screen === 'picnic');
    previewItem = null;
    tray.hidden = !surveying() && !['picnic', 'choices', 'plan', 'project', 'stored', 'moving', 'detail', 'terrain', 'kitty'].includes(screen);
    tray.classList.toggle('surveyBar', surveying());
    tray.classList.toggle('terrainBar', screen === 'terrain');
    tray.classList.toggle('planning', ['picnic', 'plan', 'stored', 'moving'].includes(screen));
    tray.classList.toggle('plotTray', ['detail', 'project', 'kitty'].includes(screen));
    tray.replaceChildren();
    if (screen === 'picnic') {
        tray.innerHTML = picnicTray();
    }
    if (screen === 'project') tray.innerHTML = projects.tray();
    if (screen === 'detail') tray.innerHTML = detail();
    if (screen === 'kitty') {
        tray.innerHTML = kittyTray();
        updateKittyStatus();
    }
    if (surveying()) tray.innerHTML = expansion();
    if (screen === 'terrain') tray.innerHTML = terrainEditor.card();
    if (screen === 'choices') tray.innerHTML = button('sow', '种植', 'trayPay') + button('build', '建造', 'trayLink') +
        button('home', '×', 'trayClose', 'aria-label="取消选地"');
    if (screen === 'moving') tray.innerHTML = moving();
    if (screen === 'stored') tray.innerHTML = restoreBar();
    if (screen === 'plan') tray.innerHTML = sowing() ? sowBar() : laying() ? lineBar() : buildBar();
    panel.hidden = portStudio.active() || !tray.hidden || screen === 'home' && folded;
    if (!panel.hidden || !tray.hidden) {
        cameraState.touring = false;
    }
    panel.innerHTML = panel.hidden ? '' : invitation();
    if (!panel.hidden && screen === 'home') {
        const collapseIcon = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
            stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="3"/>
            <path d="M16 4V20M8 9L11 12L8 15"/></svg>`;
        const label = reviewItemDate && reviewItemDate !== game.offer.date ? '收起往期物品' : '收起今日物品';
        panel.querySelector('.kicker').insertAdjacentHTML(
            'beforeend',
            button('fold', collapseIcon, 'fold', `title="${label} (Esc)" aria-label="${label}"`),
        );
    }
    if (!element('album').open) {
        preview.mount((tray.hidden ? panel : tray).querySelector('.modelCard'), previewItem);
    }
    panel.scrollTop = 0;
    element('tools').innerHTML = toolBar();
}

function render() {
    if (kittyView && screen !== 'kitty') {
        if (screen === 'home') {
            Object.assign(cameraState, kittyView);
        }
        selectedKitty = null;
        kittyView = null;
    }
    document.body.classList.add('paperPort');
    document.body.dataset.island = viewedIsland();
    if (scouting) return renderExcursion();
    renderPanel();
    const actions =
        button('map', game.qualified && game.coins >= farm.landPrices[game.qualified][0] ? '群岛海图 · 可开岛' : '群岛海图', '') +
        levelButton() +
        button('wallet', money(game.coins), '', 'title="金币明细与物价"');
    const time = islandTimeAt(Date.now());
    element('head').innerHTML =
        `<div class="pill">${actions}</div>${viewControls()}${clockFace(time)}`;
    element('sceneName').innerHTML = `<small>麦穗湾</small><strong>${farm.names[game.current]}</strong>`;
    markers();
    paint();
    rememberWork();
}
const atlas = element('atlas');
function islandAction(index) {
    if (game.islands[index]) {
        return index === game.current ? '' : button('visit', '前往' + farm.names[index], 'primary');
    }
    const price = farm.landPrices[index][0];
    if (game.qualified === index) {
        return game.coins >= price ? button('purchase', '开岛 ' + money(price), 'primary')
            : button('correct', '差 ' + (price - game.coins) + ' 枚 · ' + earningLabel(), 'primary');
    }
    if (index > game.islands.length) return button('pick', '先开' + farm.names[index - 1], 'trayLink', 'data-index="' + (index - 1) + '"');
    if (game.level < farm.islandLevels[index]) {
        return '<span class="chartHint">Lv.' + farm.islandLevels[index] + ' 开放挑战</span>';
    }
    if (game.accessResults?.[index]?.pending) return button('accessReview', '开岛卷待评分', 'primary', 'data-kind="' + index + '"');
    return button('islandExam', '查看开岛卷', 'primary');
}
function chartFooter(index, confirm) {
    const opened = game.islands[index];
    const [price, flat, coast, corner] = farm.landPrices[index];
    const name = farm.names[index];
    if (confirm) {
        return `<div><b>开通${name}</b><p>支付后剩余 ${game.coins - price} 枚金币</p>
            <small>扩地另计 · 平地 ${flat}　岸地 ${coast}　角地 ${corner}</small></div>
            <div class="chartActions">${button('mapReturn', '取消', 'trayLink')}${button('buy', '确认开岛 ' + money(price), 'primary')}</div>`;
    }
    const places = ['可种植小麦和胡萝卜。', '可建风车，把小麦磨成面粉。', '可种向日葵，建温室和灯塔。', '可开垦海床，布置珊瑚和沉船。'];
    let line = places[index];
    if (opened) {
        const count = Object.values(opened.cells).filter(cell => cell.due <= Date.now()).length;
        if (count) line = count + ' 处可收取';
        else if (index === game.current) line = '当前所在岛屿';
    }
    const condition = opened ? '' : `<div class="chartSteps">
        <span>${game.qualified === index || game.level >= farm.islandLevels[index] ? '✓ ' : ''}Lv.${farm.islandLevels[index]}</span>
        <span>${game.qualified === index ? '✓ 已通过开岛卷' : '通过开岛卷'}</span>
        <span>${money(price)}</span></div>`;
    const scout = opened ? '' : button('scout','预览岛屿','trayLink','data-index="'+index+'"');
    return `<div><b>${name}</b><p>${line}</p></div>${condition}<div class="chartActions">${scout}${islandAction(index)}</div>`;
}
function mapOpen(index, mode = 'map') {
    selectedIsland = index;
    atlas.setAttribute('aria-label', '群岛海图');
    atlas.dataset.view = mode;
    const close = button('close', '×', 'trayClose', 'aria-label="关闭海图"');
    const head = `<div class="spread"><h2>群岛海图</h2><div class="chartActions">Lv.${game.level} ${money(game.coins)}${close}</div></div>`;
    if (mode === 'exam') {
        atlas.innerHTML = head + '<div class="chartExam">' + accessPaper(index, button('mapReturn', '返回海图', 'plain')) + '</div>';
    } else {
        const labels = artPos.map(([x, y], id) => {
            const opened = game.islands[id];
            const icon = id === game.current ? '<i></i>' : opened ? '' : lock;
            const label = id === game.current ? '当前' : opened ? '' : game.qualified === id ? '已通过' : 'Lv.' + farm.islandLevels[id];
            return button('pick', icon + farm.names[id] + (label ? '<small>' + label + '</small>' : ''),
                index === id ? 'active' : '',
                `aria-pressed="${index === id}" data-index="${id}" style="left:${x / 10.3}%;top:${(y + 82) / 4}%"`);
        }).join('');
        atlas.innerHTML = head + `<div class="chart">${chartImage(index)}${labels}</div>
            <footer>${chartFooter(index, mode === 'confirm')}</footer>`;
    }
    atlas.hidden = false;
    if (!atlas.open) atlas.showModal();
    atlas.querySelector(mode === 'exam' ? 'input' : mode === 'confirm' ? '[data-op=mapReturn]' : 'button.active')?.focus({preventScroll:true});
    syncVisibility();
}
function closeMap() {
    atlas.close();
    delete atlas.dataset.view;
    atlas.hidden = true;
    atlas.replaceChildren();
    syncVisibility();
}
atlas.addEventListener('cancel', event => {
    event.preventDefault();
    if (atlas.dataset.view === 'levelExam') return showLevel();
    if (['level', 'map'].includes(atlas.dataset.view)) closeMap();
    else mapOpen(selectedIsland);
});
atlas.addEventListener('click', event => {
    if (event.target !== atlas) return;
    const box = atlas.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) closeMap();
});
// 点到外出的动物时，经营操作仍发送给它的原格，不能误收脚下其它地块。
function suppressAnimalClick(event) {
    const marker = event.target.closest('[data-op="cell"]');
    if (marker) {
        const stop = click => click.stopImmediatePropagation();
        marker.addEventListener('click', stop, {once:true, capture:true});
        setTimeout(() => marker.removeEventListener('click', stop, true), 0);
    }
}

function inspectKitty(key, event) {
    suppressAnimalClick(event);
    selected = null;
    choice = null;
    destination = null;
    kittyView ??= {...cameraState, touring: false};
    selectedKitty = key;
    screen = 'kitty';
    scene.kitties.interact(key);
    render();
}

function kittyTray() {
    const actions = [['rub', '摸摸'], ['wash', '舔毛'], ['sleep', '睡觉'], ['walk', '散步'], ['back', '唤回']];
    const controls = actions.map(([action, name]) =>
        button('kittyAction', name, 'trayLink', 'data-action="' + action + '"'));
    return '<div class="plotInfo"><b>' + items.directory.entries['port.kitty'].name +
        '</b><small id="kittyStatus"></small></div>' + controls.join('') +
        button('home', '×', 'trayClose', 'aria-label="关闭阿橘互动"');
}

function updateKittyStatus() {
    const status = element('kittyStatus');
    if (!status) {
        return;
    }
    const text = scene?.kitties?.status(selectedKitty);
    if (!text) {
        return;
    }
    if (status.textContent !== text) {
        status.textContent = text;
        const sleep = element('tray').querySelector('[data-action="sleep"],[data-action="stretch"]');
        const asleep = text === kittyActions.sleep;
        sleep.dataset.action = asleep ? 'stretch' : 'sleep';
        sleep.textContent = asleep ? '叫醒' : '睡觉';
    }
}

function inspectAnimal(index, event) {
    suppressAnimalClick(event);
    choice = destination = null;
    selected = index;
    category = 'sow';
    screen = 'detail';
    scene.pasture.interact(index, false);
    render();
}
function selectCell(index) {
    if ((screen === 'plan' || screen === 'stored') && !here().cells[index]) {
        selected = index;
        return;
    }
    choice = null;
    category = 'sow';
    if (screen === 'moving') {
        if (index === selected || index === destination) {
            destination = null;
        } else if (!here().cells[index]) {
            destination = index;
        } else {
            notify('请选择空地');
        }
        return;
    }
    selected = index;
    destination = null;
    screen = here().cells[index] ? 'detail' : 'choices';
    if (screen === 'detail') {
        const marker = element('pins').querySelector('[data-index="' + index + '"][data-op=cell]');
        if (cameraState.scale === 1) focusPlot(index);
        else if (marker && marker.getBoundingClientRect().bottom > innerHeight - 180) {
            const [east, south] = farmPoint(index);
            Object.assign(cameraState, {east, south});
        }
    }
}
// 只有操作变化才传递草稿，避免在动画帧或鼠标移动时反复写入。
let lastWork = '';
function rememberWork() {
    if (!game || scouting || game.wheatbay === 'prepareScene') return;
    const draft = editingDraft();
    if (draft) draft.camera = {...cameraState};
    const signature = JSON.stringify([game.current, draft]);
    if (signature === lastWork) return;
    lastWork = signature;
    send('rememberWork', {island: game.current, draft});
}
function editingDraft() {
    const draft = operationDraft();
    const project = projects.draft();
    if (draft || project) return {...draft, ...project, island: game.current, camera: {...cameraState}};
    return null;
}
function operationDraft() {
    if (screen === 'moving' && here().cells[selected]) {
        const {type, reward} = here().cells[selected];
        return {moving: selected, destination, type, reward};
    }
    if (screen === 'detail' && here().cells[selected]?.type === 'quarry') {
        const cell = here().cells[selected];
        return {facility: selected, units: workshop.quantity(cell), output: 'stone'};
    }
    if ((seedSelection() || laying()) && choice.indices.length) {
        const {type, reward, indices} = choice;
        return {type, reward, indices, history: choice.history, view: choice.view, target: choice.target,
            island: game.current, camera: {...cameraState}};
    }
    if (screen === 'area') {
        return {parcel: selected, island: game.current, supplyLand};
    }
    if (screen === 'terrain') {
        const draft = terrainEditor.draft();
        return draft.history.length || draft.redo.length ? draft : null;
    }
    if ((screen === 'plan' || screen === 'stored') && selected !== null) {
        return {...choice, index: selected, island: game.current};
    }
    return null;
}
function handleButton(target) {
    const {op, type, reward} = target.dataset;
    if (screen === 'picnic' && !['picnicCancel', 'picnicSubmit', 'cell', 'focus', 'minus', 'plus', 'north', 'center'].includes(op)) {
        return;
    }
    if (screen === 'picnic' && picnicPending) {
        return;
    }
    if (screen === 'terrain') {
        if (terrainEditor.busy()) return;
        // 浏览种子、建材、图鉴或试卷时保留试铺，切换到另一种地图操作时再确认。
        const leaves = ['expand', 'home', 'visit', 'buy', 'plan', 'stored', 'locate', 'itemLocate', 'findRipe',
            'source', 'supplyScenery', 'supplyMeal', 'supplyExpand', 'bookPort', 'catalogProject', 'catalogScenery', 'projectBack'];
        if (leaves.includes(op) || (op === 'catalogOven' && game.current !== 0)) {
            if (terrainEditor.confirmExit(target)) return;
        }
    }
    const fromCatalog = target.closest?.('#catalog');
    if (op.startsWith('catalog')) return islandCatalog.handle(target);
    if (fromCatalog) {
        islandCatalog.remember();
        islandCatalog.dialog.close();
    }
    if (op.startsWith('project')) return projects.handle(target);
    if (op.startsWith('work')) return workshop.handle(target);
    if (op.startsWith('picnic')) {
        return picnicButton(target);
    }
    if (op === 'endScout' && scouting) return returnToChart();
    if (scouting && !['center','dockView','hillView','focus','minus','plus','north','tour','photo'].includes(op)) return;
    if (portStudio.action(target)) {
        return;
    }
    if ((sowing() || laying()) && choice.pending) return;
    const index = Number(target.dataset.index);
    switch (op) {
        case 'supplyScenery':
        case 'supplyMeal':
        case 'supplyFocus':
        case 'supplyExpand':
        case 'supplyPlant':
            return supplies.handle(target);
        case 'source':
            return findMaterial(type, Number(target.dataset.count) || 1, target.dataset.station);
        case 'findRipe': {
            const [index] = farm.ripeCrops(game, Date.now());
            if (index === undefined) return render();
            focusPlot(index);
            selected = index;
            screen = 'detail';
            break;
        }
        case 'harvestCrops':
            target.disabled = true;
            return send(op, {island: game.current});
        case 'inventory':
            return dailyAlbum.inventory();
        case 'codex':
            return dailyAlbum.guide();
        case 'materials':
            return dailyAlbum.open('materials', type);
        case 'bookHistory':
            return dailyAlbum.open('history', reward);
        case 'bookGate':
            element('album').close();
            if (Number.isInteger(index)) return mapOpen(index);
            return projects.gateOpen(farm.lock(game, type));
        case 'bookPort':
            element('album').close();
            folded = true;
            return portStudio.start(type);
        case 'returnShelf':
            return returnShelf();
        case 'light':
            target.disabled = true;
            return send('light', {reward});
        case 'copy':
            return dailyAlbum.confirmCopy(reward, target.dataset.place === 'sea');
        case 'collection':
            return dailyAlbum.open('mine', reward);
        case 'fold':
            setFolded(true);
            break;
        case 'home':
            if (target.closest('#tools')) {
                setFolded(screen === 'home' && !folded && (!reviewItemDate || reviewItemDate === game.offer.date));
            }
            screen = 'home';
            break;
        case 'north':
            return scene.reset(cameraState.scale);
        case 'tour':
            cameraState.touring = !cameraState.touring;
            target.setAttribute('aria-pressed', String(cameraState.touring));
            return;
        case 'plant':
            choice.pending = true;
            target.disabled = true;
            return send(laying() ? 'buildLine' : 'sow', {
                type: choice.type, reward: choice.reward, indices: choice.indices, island: game.current,
            });
        case 'undoSeed': {
            const last = choice.history.pop();
            if (last.position < 0) choice.indices.pop();
            else choice.indices.splice(last.position, 0, last.index);
            return refreshSeeds(last.index);
        }
        case 'choices':
            return islandCatalog.open(category, choice.reward ? 'limited' : '', true);
        case 'sow':
        case 'build':
            return islandCatalog.open(op, 'open');
        case 'expand':
            scene.reset();
            screen = 'expand';
            selected = null;
            break;
        case 'plus':
            return scene.zoom(1.4);
        case 'minus':
            return scene.zoom(1 / 1.4);
        case 'center':
            return scene.reset();
        case 'focus':
            return scene.focus();
        case 'closeBalance':
            return balance.close();
        case 'rates':
        case 'prices':
        case 'wallet':
        case 'ledgerScope':
        case 'ledgerReview':
        case 'ledgerPrev':
        case 'ledgerNext':
            return walletView.handle(op, target);
        case 'level':
            return showLevel();
        case 'roundNext':
            return send('roundNext');
        case 'accessReview':
            return send('review', {kind: target.dataset.kind});
        case 'access':
            target.disabled = true;
            return send('access', {kind: target.dataset.kind, autoGrade: element('accessGrade').checked});
        case 'levelExam':
            return showLevel(true);
        case 'addQuestion': {
            const draft = editingDraft();
            const album = target.closest('#album') ? dailyAlbum.draft() : null;
            return send('library', {add: true, draft: {...draft, ...album}});
        }
        case 'library':
            closeMap();
            return send('library', {draft: editingDraft()});
        case 'levelMap':
            return mapOpen(index);
        case 'scout':
            return scoutIsland(index);
        case 'map':
            return mapOpen(game.qualified ?? game.challenge?.destination ?? game.current);
        case 'close':
            return closeMap();
        case 'pick':
            if (index === selectedIsland && index !== game.current && game.islands[index]) {
                return handleButton(atlas.querySelector('[data-op=visit]'));
            }
            return mapOpen(index);
        case 'visit':
            closeMap();
            return send('visit', {index: selectedIsland});
        case 'mapReturn':
            return mapOpen(selectedIsland);
        case 'purchase':
            return mapOpen(selectedIsland, 'confirm');
        case 'islandExam':
            return mapOpen(selectedIsland, 'exam');
        case 'buy':
            target.disabled = true;
            closeMap();
            return send('buy', {index: selectedIsland});
        case 'supplyLand':
            supplyLand = !supplyLand;
            break;
        case 'area':
            supplyLand = false;
            if (!surveying()) scene.reset();
            element('notice').hidden = true;
            selected = index;
            screen = 'area';
            break;
        case 'terrainOpen':
            if (element('album').open) element('album').close();
            if (screen !== 'terrain') terrainEditor.start();
            if (type && Object.hasOwn(items.terrain, type)) return terrainEditor.handle('brush', type);
            break;
        case 'brush':
        case 'buyTile':
        case 'applyGround':
        case 'redoGround':
        case 'undoGround':
            return terrainEditor.handle(op, type);
        case 'kittyAction':
            if (screen === 'kitty') {
                scene.kitties?.interact(selectedKitty, target.dataset.action);
                scene.size();
                updateKittyStatus();
            }
            return;
        case 'petAnimal':
        case 'recallAnimal':
        case 'swimAnimal':
        case 'preenAnimal':
            if (screen === 'detail' && scene?.pasture) {
                const actions = {petAnimal: false, recallAnimal: true, swimAnimal: 'swim', preenAnimal: 'preen'};
                scene.pasture.interact(selected, actions[op]);
                scene.size();
                updateAnimalStatus();
            }
            return;
        case 'cell':
            if (screen === 'picnic') {
                selected = index;
                break;
            }
            if (here().cells[index]?.type === 'picnic' && ['home', 'detail', 'choices'].includes(screen)) {
                return openPicnic('decor');
            }
            if (seedSelection() && here().cells[index]?.crop) {
                return notify(cropStatus(here().cells[index]));
            }
            if (seedSelection() || laying()) return toggleSeed(index);
            if (screen === 'terrain') {
                terrainEditor.paintCell(index);
                break;
            }
            selectCell(index);
            break;
        case 'plan': {
            element('notice').hidden = true;
            const view = target.closest('#album') ? dailyAlbum.current() : null;
            if (view) element('album').close();
            return startPlacement(type, 0, reward, view);
        }
        case 'itemLocate':
            element('album').close();
            return projects.travel(Number(target.dataset.island), () => {
                folded = true;
                focusPlot(index);
                selected = index;
                screen = 'detail';
                render();
            });
        case 'locate':
            element('album').close();
            focusPlot(index);
            selected = index;
            screen = 'detail';
            break;
        case 'stored': {
            const id = target.dataset.id;
            const {originals, fresh} = farm.placementFor(game, id, null);
            element('album').close();
            const picked = screen === 'choices' ? selected : null;
            selected = picked ?? (fresh ? null : originals[0]?.from ?? null);
            if (selected !== null) focusPlot(selected);
            else if (cameraState.scale === 1) scene.zoom(homeScale);
            choice = {id, view: fromCatalog ? 'catalog' : target.closest('#album') ? dailyAlbum.current() : 'mine'};
            screen = 'stored';
            break;
        }
        case 'originalSpot': {
            const {originals} = farm.placementFor(game, choice.id, selected);
            const current = originals.findIndex(record => record.from === selected);
            selected = originals[(current + 1) % originals.length].from;
            focusPlot(selected);
            break;
        }
        case 'restore': {
            const {record, type, item} = farm.placementFor(game, choice.id, selected);
            target.disabled = true;
            if (record) return send('restore', {id: record.id, index: selected});
            return send('place', {type, reward: item.date, index: selected});
        }
        case 'store':
            return send('store', {index: selected});
        case 'moving':
            destination = null;
            if (cameraState.scale < homeScale) focusPlot(selected);
            screen = 'moving';
            break;
        case 'start':
            return send('start', {
                autoGrade: element('grade').checked,
                date: game.offer.date,
                challengeId: target.dataset.challenge,
                draft: dailyAlbum.examDraft() || (game.earning === 'challenge' ? editingDraft() : null),
            });
        case 'exam':
            return dailyAlbum.showExam();
        case 'original':
            return send('original', {index});
        case 'place':
            return send('place', {type: choice.type, reward: choice.reward, index: selected});
        case 'unlock':
            target.disabled = true;
            return send('unlock', {index: selected, island: game.current, supply: supplyLand,
                cost: farm.parcelQuote(game, selected, supplyLand).price});
        case 'closeDetail':
            return closeDetail();
        case 'harvest':
        case 'produce': {
            const plot = op === 'harvest' ? index : selected;
            const cell = here().cells[plot];
            if (!cell || (op === 'harvest' && !cell.due)) return;
            target.disabled = true;
            return send('produce', {index: plot, type: cell.type, island: game.current, expectedDue: cell.due ?? null});
        }
        case 'cancelMove':
            return cancelMove();
        case 'move':
            target.disabled = true;
            return send('move', {from: selected, index: destination});
        case 'review':
        case 'correct':
            projects.dialog.close();
            if (atlas.open) closeMap();
            if (op === 'correct' && game.earning === 'challenge') {
                if (balance.open) balance.close();
                if (!game.challenge) return send('library', {add: true, draft: editingDraft()});
                const album = element('album');
                if (!album.open) return dailyAlbum.showExam();
                album.addEventListener('close', () => dailyAlbum.showExam(), {once: true});
                return album.close();
            }
            if (op === 'correct' && reward && target.closest('#panel')) {
                return send(op, {draft: {island: game.current, card: reward}});
            }
            if (op === 'correct' && element('album').open) {
                return send(op, {draft: {...editingDraft(), ...dailyAlbum.draft()}});
            }
            if (balance.open) balance.close();
            return send(op, {draft: editingDraft()});
        case 'refresh':
            return send(op);
        default:
            screen = op;
    }
    render();
}
document.addEventListener('click', (event) => {

    const target = event.target.closest('[data-op]');
    if (target) {
        handleButton(target);
    }
});
element('climate').addEventListener('beforetoggle',event=>{
    if (event.newState==='open') climateMenu();
});
document.addEventListener('keydown', (event) => {
    if (islandCatalog.dialog.open || projects.dialog.open || workshop.dialog.open || picnicDialog.open) {
        return;
    }
    if (event.key === 'Escape' && screen === 'picnic') {
        return picnicButton({dataset: {op: 'picnicCancel'}});
    }
    if (event.key==='Escape' && element('climate').matches(':popover-open')) return;
    if (game && portStudio.key(event)) {
        return;
    }
    if (event.key === 'Escape' && scouting) {
        event.preventDefault();
        return returnToChart();
    }
    if (event.key === 'Escape' && game) {
        if (element('albumCheckout').open || element('showcase').open || element('album').open || element('discardGround').open || balance.open) {
            return;
        }
        if (atlas.open) return;
        if (screen === 'terrain') {
            event.preventDefault();
            return handleButton(element('tray').querySelector('[data-op=home]'));
        }
        if (screen === 'area') {
            screen = 'expand';
            selected = null;
            render();
            return;
        }
        if (screen === 'home' && folded) {
            return;
        }
        if (screen === 'home') {
            setFolded(true);
        }
        if (screen === 'detail') return closeDetail();
        if (screen === 'plan' && choice.relocate) return projects.handle({dataset: {op: 'projectStopMove'}});
        if (screen === 'moving') return cancelMove();
        if ((sowing() || laying()) && choice.pending) return;
        if (['plan', 'stored'].includes(screen) && choice.view) {
            event.preventDefault();
            return returnShelf();
        }
        screen = 'home';
        render();
    }
});
// 从复盘跳回时，优先响应明确的目的地，保留未保存的建造草稿。
function openDestination(resume = false) {
    if (game.focusView === 'challenge' && game.challenge) {
        dailyAlbum.showExam();
    } else if (
        game.focusReward &&
        ((!game.focusView && resume && screen !== 'home' && !game.draft.project) ||
            (portStudio.active() && (!game.focusView || game.focusView === 'today')))
    ) {
        dailyAlbum.open('mine', game.focusReward);
    } else if (resume && !game.focusView && ['mine', 'history'].includes(game.draft.album)) {
        dailyAlbum.open(game.draft.album, game.draft.date);
    } else if (resume && !game.focusView && game.draft.oven) {
        openPicnic('oven');
    } else if (game.focusView === 'archive') {
        dailyAlbum.open('history', game.focusReward);
    } else if (game.focusView === 'level') {
        showLevel();
    } else if (game.focusView === 'map') {
        mapOpen(game.qualified ?? game.current);
    } else if (game.focusView === 'wallet') {
        walletView.handle('wallet');
    }
}

// 只为当前岛解码地形。首页收到输入时让出主线程，进岛的正式消息随时可以接管已完成的部分。
async function prepareIsland(snapshot) {
    if (game || scene) return;
    document.body.inert = true;
    farmForeground = false;
    islandAmbience.sync();
    pauseIslandPulse();
    game = snapshot;
    folded = game.folded;
    portView('center');
    const next = () => new Promise(resolve => requestIdleCallback(resolve, {timeout: 55}));
    await next();
    if (game !== snapshot) return;
    const {current} = game;
    const climate = islandClimate(islandTimeAt(Date.now()), current, climatePreview);
    const surface = islandSurface(current, climate.season, climate.weather === 'snow');
    await next();
    if (game !== snapshot) return;
    shapePonds(surface, here(), current, portStudio.layout(here()));
    await next();
    if (game === snapshot) render();
}

window.addEventListener('message', async (event) => {
    if (event.source !== window.parent) {
        return;
    }
    if (!harborBytes) await harborReady;
    if (event.data?.wheatbay === 'suspend') {
        // 离岛时结束试景，回来直接显示当时的北京季节和天色。
        climatePreview = null;
        if (scouting) scouting.climate = null;
        if (element('climate').matches(':popover-open')) element('climate').hidePopover();
        document.body.inert = true;
        farmForeground = false;
        islandAmbience.sync();
        cameraState.touring = false;
        pauseIslandPulse();
        preview.sync();
        scene?.sync();
        return;
    }
    if (event.data?.wheatbay === 'prepareScene') {
        return prepareIsland(event.data);
    }
    if (event.data?.wheatbay === 'portSaved') {
        return portStudio.saved(event.data);
    }
    if (event.data?.wheatbay === 'accessGap') {
        const action = element('accessAction');
        if (action) action.innerHTML = '<p>' + esc(event.data.gap) + '</p>' + button('library', '前往题库', 'trayLink');
        return;
    }
    if (event.data?.wheatbay === 'ledger') return walletView.receive(event.data);
    if (event.data?.wheatbay === 'album') {
        dailyAlbum.receive(event.data);
        return;
    }
    if (event.data?.wheatbay === 'archiveError') {
        dailyAlbum.archiveError(event.data);
        return;
    }
    if (event.data?.wheatbay === 'focus') {
        farmForeground = event.data.foreground;
        islandAmbience.sync();
        preview.sync();
        scene?.sync();
        return;
    }
    if (event.data?.wheatbay !== 'islands') {
        return;
    }
    document.body.inert = false;
    resumePortThumbnails();
    resumeIslandPulse();
    farmForeground = event.data.foreground ?? true;
    if (scouting && (event.data.current!==game.current || event.data.focusView)) {
        climatePreview = scouting.climate;
        scouting = null;
        portStudio.leave();
    }
    const newDay = game?.wheatbay === 'prepareScene' || game?.offer?.date !== event.data.offer?.date;
    const changedPaper = newDay || game?.challenge?.id !== event.data.challenge?.id;
    const changedLedger = game?.ledgerSize !== event.data.ledgerSize || game?.coins !== event.data.coins;
    const changedPriceContext = game?.coins !== event.data.coins || game?.qualified !== event.data.qualified;
    if (!game || game.current !== event.data.current) {
        Object.assign(cameraState, defaultView, {touring: false});
    }
    if (!element('albumExam').hidden && game.challenge?.id !== event.data.challenge?.id) {
        element('album').close();
        notify('试卷已更新，请重新查看');
    }
    const keepSowing = (sowing() || laying()) && game.current === event.data.current;
    let planted;
    if (keepSowing && event.data.sowing) {
        choice.pending = false;
        if (!event.data.sowing.error) {
            if (sowing()) planted = choice.indices;
            choice.indices = [];
            choice.history = [];
        }
    }
    const produced = event.data.produced;
    const samePlot = screen === 'detail' && game.current === event.data.current && selected === produced;
    const keepDetail = screen === 'detail' && game.current === event.data.current &&
        (Number.isInteger(produced) || event.data.background) && event.data.islands[game.current].cells[selected];
    const previousStock = game?.stock;
    const keepPlan =
        game && (event.data.background || event.data.projectResult || game.generating && !event.data.generating) &&
        game.current === event.data.current &&
        ['choices', 'plan', 'project', 'expand', 'area', 'stored', 'moving'].includes(screen);
    const expanded = screen === 'area' && game.current === event.data.current &&
        event.data.islands[game.current].owned.includes(selected);
    const keepTerrain = screen === 'terrain' && game.current === event.data.current;
    const arrived = !game || game.wheatbay === 'prepareScene' || game.current !== event.data.current;
    game = event.data;
    if (game.picnicResult) {
        picnicResponse(game.picnicResult, previousStock);
    }
    if (arrived) {
        portStudio.leave();
        if (!game.draft && !game.focusView && !game.focusReward) {
            portView('center');
        }
    } else if (portStudio.active()) {
        portStudio.refresh();
        return openDestination();
    }
    if (newDay) folded = Boolean(game.folded);
    if (arrived && game.current === 0 && game.picnic?.serving && !game.draft) folded = true;
    // 移动完成后留在地图上查看效果，不改变今日卡的持久偏好。
    if (screen === 'moving' && Number.isInteger(game.placed) && game.placed === destination) {
        folded = true;
    }
    if ((samePlot && !keepDetail) || game.harvested) folded = true;
    if (game.harvested) {
        const result = Object.entries(game.stock).flatMap(([key, count]) => {
            const gain = count - previousStock[key];
            return gain > 0 ? [items.stock[key] + ' +' + gain] : [];
        });
        notify(result.join('　'));
    }
    if (expanded) {
        notify(farm.parcels[selected].label + ' 已解锁 · 新增 48 格');
        screen = 'expand';
        selected = null;
    } else if (keepTerrain) {
        terrainEditor.sync();
    } else if (!(screen === 'picnic' && !arrived) && !keepSowing && !keepPlan && !keepDetail && !element('album').open) {
        screen = 'home';
        selected = destination = choice = null;
    }
    const resume = Boolean(game.draft && game.draft.island === game.current);
    if (game.projectResult) projects.receive(game.projectResult);
    if (screen === 'project' && !projects.find(choice.id)) {
        projects.dialog.close();
        screen = 'home';
        choice = selected = null;
    }
    if (resume) projects.resume(game.draft.returnProject);
    const movedCell = resume && Number.isInteger(game.draft.moving) && here().cells[game.draft.moving];
    if (movedCell && movedCell.type === game.draft.type && movedCell.reward === game.draft.reward) {
        selected = game.draft.moving;
        const target = game.draft.destination;
        destination = Number.isInteger(target) && farm.available(game, target) &&
            !here().ground[target] && !here().cells[target] ? target : null;
        screen = 'moving';
        folded = true;
    } else if (resume && game.draft.project && projects.find(game.draft.project)) {
        projects.show(game.draft.project, !game.draft.camera);
    } else if (resume && Number.isInteger(game.draft.facility) && here().cells[game.draft.facility]) {
        selected = game.draft.facility;
        workshop.resume(here().cells[selected], game.draft.units);
        folded = true;
        screen = 'detail';
    } else if (resume && farm.parcels[game.draft.parcel] && !here().owned.includes(game.draft.parcel)) {
        screen = 'area';
        selected = game.draft.parcel;
        supplyLand = Boolean(game.draft.supplyLand && here().owned.length);
        scene?.reset();
    } else if (resume && (items.crops[game.draft.type] || lineType(game.draft.type, game.draft.reward))) {
        const {type, reward, index} = game.draft;
        const indices = (game.draft.indices || [index]).filter(i =>
            farm.available(game, i) && !here().ground[i] && !here().cells[i]);
        const history = indices.length === game.draft.indices?.length && game.draft.history ||
            indices.map(i => ({index: i, position: -1}));
        choice = {type, reward, indices, history, view: game.draft.view, target: game.draft.target};
        selected = null;
        screen = 'plan';
        category = items.crops[type] ? 'sow' : 'build';
        cameraState.scale = homeScale;
    } else if (resume && game.draft.terrain) {
        const quote = farm.terrainQuote(game, game.draft.changes);
        if (!quote.error) {
            terrainEditor.start(game.draft);
        }
    } else if (
        resume &&
        farm.available(game, game.draft.index) &&
        !here().ground[game.draft.index] &&
        !here().cells[game.draft.index]
    ) {
        const {id, type, reward, index, relocate} = game.draft;
        if (!id || game.storage.some(record => record.id === id)) {
            screen = id ? 'stored' : 'plan';
            choice = id ? {id, view: game.draft.view || 'mine'} : {type, reward, relocate, view: game.draft.view};
            selected = index;
            if (cameraState.scale === 1) {
                scene?.zoom(homeScale);
            }
        }
    }
    if (resume && game.draft.camera && Object.keys(defaultView).every(key => Number.isFinite(game.draft.camera[key]))) {
        for (const key of Object.keys(defaultView)) cameraState[key] = game.draft.camera[key];
    }
    if (Number.isInteger(produced) && previousStock && !game.message) {
        const id = Object.keys(items.stock).find(key => game.stock[key] > previousStock[key]);
        if (id) {
            notify(items.stock[id] + ' +' + (game.stock[id] - previousStock[id]) + '　库存 ' + game.stock[id]);
            element('notice').insertAdjacentHTML('afterbegin', cropIcon(id));
        }
    }
    if (game.message && !planted && !expanded) {
        notify(game.message);
    }
    if (atlas.open && ['level', 'levelExam'].includes(atlas.dataset.view)) {
        if (changedPaper || atlas.dataset.view === 'level') showLevel();
    } else if (atlas.open && (changedPaper || changedPriceContext || atlas.dataset.view === 'map')) {
        mapOpen(selectedIsland);
    }
    if (balance.open && changedLedger) {
        walletView.render();
        walletView.refresh();
    }
    if (resume && game.draft.card) {
        reviewItemDate = game.draft.card;
        folded = false;
    } else if (game.focusView === 'today' || game.focusReward && !game.focusView && !resume) {
        reviewItemDate = game.focusView ? '' : game.focusReward;
        folded = false;
    }
    if (arrived && game.current === 0 && game.picnic?.serving && screen === 'home') {
        focusPlot(game.picnic.spot);
        cameraState.scale = 4.6;
    }
    dailyAlbum.sync();
    render();
    if (arrived) projects.arrive();
    if (planted?.length) showSowing(planted);
    openDestination(resume);
    if (Number.isInteger(game.placed)) {
        scene.placed(game.placed);
    }
});
let lastMinute = -1;
let lastDay = PaperdeskTime.date();
let nextGrowth = Infinity;
let lastSecond = -1;
function updateAnimalStatus() {
    const label = element('animalActivity');
    if (!label || !scene?.pasture) return;
    const name = scene.pasture.status(selected);
    if (label.textContent !== name) label.textContent = name;
    const swim = element('animalSwim');
    if (swim) {
        swim.hidden = !scene.pasture.canSwim(selected);
        const caption = name === '游泳中' || name === '戏水中' ? '戏水' : '去游泳';
        if (swim.textContent !== caption) {
            swim.textContent = caption;
        }
    }
}
function pulse() {
    if (!game || !farmForeground || document.hidden) {
        return;
    }
    const now = Date.now();
    const second = Math.floor(now / 1000);
    if (lastSecond === second) {
        return;
    }
    lastSecond = second;
    if (screen === 'detail') updateAnimalStatus();
    if (screen === 'kitty') {
        updateKittyStatus();
    }
    if (picnicDialog.open && picnicTab === 'oven' && game.picnic.batch?.due <= now &&
        picnicDialog.querySelector('[data-task=collect]:disabled')) {
        openPicnic('oven');
    }
    const status = element('production');
    if (status) {
        const cell = here().cells[selected];
        const seconds = Math.ceil((cell.due - now) / 1000);
        if (seconds > 0 && (seconds < 60 || seconds % 60 === 0)) {
            status.innerHTML = productionStatus(cell, now);
        }
    }
    const minute = Math.floor(now / 60000);
    const clockChanged = lastMinute !== minute;
    const growthChanged = now >= nextGrowth || minute < lastMinute;
    if (!clockChanged && !growthChanged) {
        return;
    }
    lastMinute = minute;
    preview.sync();
    const time = islandTimeAt(now);
    if (clockChanged) {
        element('islandTime').outerHTML = clockFace(time);
        if (element('climate').matches(':popover-open')) climateMenu();
        if (lastDay !== time.day) {
            lastDay = time.day;
            send('refresh', {background: true});
        }
    }
    // 详情和地图独立刷新，避免时钟跳分钟时关闭弹窗、打断选址或重置模型视角。
    if (growthChanged && !scouting) {
        if (screen === 'home') element('tools').innerHTML = toolBar();
        if (screen === 'detail' && here().cells[selected]?.crop) renderPanel();
        markers();
    }
    if (status && (growthChanged || clockChanged)) {
        status.innerHTML = productionStatus(here().cells[selected], now);
    }
    const climate = islandClimate(time, viewedIsland(), climatePreview);
    if (growthChanged || sky !== climateTime(time).phase || scene.month !== time.month || scene.weather!==climate.weather || scene.season!==climate.season) {
        paint(now);
    } else {
        scene.setSun(climateTime(time).hour);
    }
}
new MutationObserver(syncVisibility).observe(element('showcase'), {attributeFilter: ['open']});
reducedMotion.addEventListener('change', () => {
    if (game) {
        cameraState.touring = false;
        lastPaint = '';
        element('head').querySelector('.zoom').outerHTML = viewControls();
        paint();
    }
});
let pulseTimer = null;
function pauseIslandPulse() {
    clearInterval(pulseTimer);
    pulseTimer = null;
}
function resumeIslandPulse() {
    pulseTimer ??= setInterval(pulse, 500);
}
for (const key of ['focus', 'blur', 'pageshow', 'visibilitychange']) {
    window.addEventListener(key, () => {
        pulse();
        islandAmbience.sync();
        scene?.sync();
    });
}
window.addEventListener('pagehide', () => scene?.dispose());
harborReady.then(()=>send('ready'), () => {
    element('notice').hidden = false;
    element('notice').textContent = '群岛模型读取失败，请重新启动 PaperDesk';
});
