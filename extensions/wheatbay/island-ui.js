const farm = IslandFarm;
const items = IslandItems;
const element = (id) => document.getElementById(id);
const panel = element('panel');
let game;
let scene;
let screen = 'home';
let folded = false;
let selected = null;
let destination = null;
let choice = null;
let plannedCell = null;
let lastPaint = '';
let selectedIsland = 0;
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
const active = () => farm.playing(game, Date.now());
const here = () => farm.current(game);
const send = (action, data = {}) => window.parent.postMessage({wheatbay: 'request', action, ...data}, '*');
function dailyPanel() {
    return !active() && !game.pass && !game.lastResult?.pending && !game.claimed;
}
function setFolded(value) {
    folded = value;
    if (dailyPanel()) {
        send('foldToday', {folded});
    }
}
function syncVisibility() {
    sceneCovered = !element('atlas').hidden || element('showcase').open || element('album').open;
    scene?.sync();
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
let category = 'all';
function modelCard(item) {
    previewItem = item;
    return '<div class="modelCard"><div class="turntable"></div><button aria-label="放大或收起模型"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/></svg></button></div>';
}
function toolBar() {
    const tools = [
        ['sow', '种植', 'M12 21V10M12 15Q3 15 3 6Q12 6 12 15M12 10Q12 2 21 2Q21 10 12 10'],
        ['build', '建造', 'M2 11L12 3L22 11M5 10V21H19V10M10 21V14H14V21'],
        ['expand', '扩地', 'M4 10V4H10M14 4H20V10M20 14V20H14M10 20H4V14M9 12H15M12 9V15'],
        ['inventory', '仓库', 'M3 7L12 2L21 7V18L12 22L3 18ZM3 7L12 12L21 7M12 12V22M8 5L16 10'],
        panel.hidden && dailyPanel()
            ? ['home', '今日物品', 'M3 8H21V12H3ZM5 12V21H19V12M12 8V21M12 8Q4 8 6 4Q9 1 12 8Q15 1 18 4Q20 8 12 8']
            : ['home', '农场', 'M2 18Q7 13 12 18T22 18M2 22Q7 17 12 22T22 22M12 14V3L19 13H5L12 3'],
    ];
    const selectedTool = screen === 'choices' || screen === 'plan' ? category : screen;
    return tools
        .map(([op, label, path]) => {
            const icon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
            const selected = !panel.hidden && op === selectedTool;
            const attributes = op === 'home' ? `aria-controls="panel" aria-expanded="${selected}"` : '';
            return button(op, icon + label, selected ? 'active' : '', attributes);
        })
        .join('');
}
function expansion() {
    const island = here();
    const rows = farm.parcels.filter(
        (parcel) => !island.owned.includes(parcel.id) && farm.connected(game, parcel.id),
    );
    const edit = button('terrainOpen', '编辑地形');
    if (!rows.length) {
        return heading('扩地') + '<p>本岛 1024 格土地全部开放。</p>' + edit + back();
    }
    const options = rows
        .map((parcel) =>
            button(
                'area',
                parcel.label + money(farm.parcelPrice(game, parcel.id)),
                '',
                `data-index="${parcel.id}"`,
            ),
        )
        .join('');
    return (
        heading('扩地', island.owned.length + ' / 16') + edit +
        '<p>每块 48 格。选择一块地查看费用。</p><div class="options landOptions">' +
        options +
        '</div>' +
        back()
    );
}
function challengeName(test) {
    if (test?.promotion) {
        return 'Lv.' + test.promotion + ' 晋级挑战';
    }
    return test?.destination ? '开岛挑战' : '限时挑战';
}
function levelHint() {
    const next = game.level + 1;
    const remaining = farm.requiredXp(next) - game.xp;
    if (farm.promotionDue(game)) {
        return game.xp + ' 经验 · 待通过 Lv.' + next + ' 晋级挑战';
    }
    return game.xp + ' 经验 · 距 Lv.' + next + ' 还差 ' + remaining + ' 经验';
}
function studyEntry() {
    if (game.pass) {
        return enterRound();
    }
    if (game.lastResult?.pending) {
        return button('review', '经营资格待评分　›', 'primary');
    }
    if (game.generating) {
        return button('home', '正在制作今日物品', 'minor');
    }
    if (game.challenge) {
        return button('exam', '参加' + challengeName(game.challenge) + ' · 解锁经营', 'primary');
    }
    return button('home', '查看今日物品', 'primary');
}

function prize(item, illustrate = true, useOverride) {
    const {name, what, use} = items.describe(item);
    return (illustrate ? modelCard(item) : '') + description([name, what, useOverride || use]);
}
function challenge(returnButton = back(), archive = false) {
    const test = archive ? {...game.challenge, promotion: null, destination: null} : game.challenge;
    const rule = test.promotion
        ? `总分至少 ${farm.promotionScore.total} 分，每题至少 ${farm.promotionScore.each} 分。`
        : '总分至少 60 分，主问题至少 30 分。';
    const reward = archive || !game.claimed ? '两题都作答，交卷即入库。' : '今日物品已获得。';
    let access = '经营 5 分钟';
    if (test.promotion) {
        access = '晋级和经营';
    } else if (test.destination) {
        access = '开岛资格和经营';
    }
    const list = test.titles
        .map((title, index) =>
            row(
                esc(title) + (index ? '<span class="sub">主问题</span>' : ''),
                button('original', '原题 ↗', '', `data-index="${index}"`),
            ),
        )
        .join('');
    return (
        heading(
            test.destination ? '开岛挑战 · ' + farm.names[test.destination] : challengeName(test),
            test.minutes + ' 分钟',
        ) +
        '<div class="paper">' +
        list +
        '</div><p><b>' + reward + '</b> 限时，不可暂停。</p>' +
        '<p>' + access + '　·　两题各折合 50 分。' + rule + '</p>' +
        `<label class="grade"><input type="checkbox" id="grade" ${game.autoGrade ? 'checked' : ''}>交卷后自动批改</label>
        <span class="sub">勾选后将试题、参考答案、正式作答、附件和计时记录交给 Codex，消耗额度。</span>` +
        (archive
            ? `<p>仅解锁所选往期款。开考后不退金币。</p>
               <button id="albumStartArchive" class="primary">支付 ${farm.archiveFee} 金币并开考</button>`
            : button('start', '开始考试', 'primary')) +
        returnButton
    );
}
function itemReceipt(receipt) {
    if (!receipt) {
        return '';
    }
    if (receipt.missing) {
        return `<p>第 ${receipt.missing} 道原题未作答，未获得${esc(receipt.name)}。</p>`;
    }
    const status = receipt.newItem ? '已入库' : '已拥有';
    return button('collection', esc(receipt.name) + ' · ' + status + '　›', 'minor',
        `data-reward="${esc(receipt.date)}"`);
}
function scoreRow(result) {
    if (!result?.label || !Number.isFinite(result.total)) {
        return '';
    }
    const details = result.unmet?.length ? '<p>' + result.unmet.map(esc).join('<br>') + '</p>' : '';
    const date = result.date ? result.date.slice(5) + ' · ' : '';
    return '<div class="accessScore">' + row(esc(date + result.label), '<span>折合 ' + result.total + '/100</span>') + details + '</div>';
}
function enterRound() {
    const count = game.rounds > 1 ? ' · 剩 ' + game.rounds + ' 次' : '';
    return button('enter', '开始经营 · 5 分钟' + count, 'primary');
}
function ownedAction(item) {
    const reward = 'data-reward="' + esc(item.date) + '"';
    const type = items.placement[item.kind];
    if (item.kind === 'seed') {
        return button('plan', '选地播种 · 每格 ' + farm.seedPrices.seed + ' 金币', 'primary', reward + ' data-type="wheat"');
    }
    if (type && farm.inStock(item)) {
        return button('plan', '选择空地安放', 'primary', reward + ' data-type="' + type + '"');
    }
    return button('collection', '查看收藏　›', 'minor', reward);
}
function invitation() {
    const result = game.lastResult;
    const receipt = result?.receipt;
    const pending = game.generating && game.offer?.date !== PaperdeskTime.date();
    if (pending || !game.offer?.name) {
        return heading('今日物品') + itemReceipt(receipt) +
            '<div class="designing"><i></i>正在制作模型</div>' + (game.pass ? enterRound() : '');
    }
    const owned = game.collection.find(item => item.date === game.offer.date);
    const offerLink = game.challenge ? button('exam', '答完交卷即得　›', 'offerLink') : '';
    let html = owned
        ? heading('今日物品', '已入库') + prize(owned) + ownedAction(owned)
        : heading('今日物品' + offerLink) + prize(game.offer);
    if (!owned || receipt?.date !== owned.date) {
        html += itemReceipt(receipt);
    }
    html += scoreRow(result);
    if (game.pass) {
        if (!result?.passed) {
            html += row('此前获得', '<span>经营 ' + game.rounds + ' 次</span>');
        }
        html += enterRound();
    }
    if (result?.pending) {
        html += row('经营资格待评分', button('review', '去评分　›', 'plain'));
    }
    if (game.pass && owned) {
        return html + button('correct', '订正赚金币', 'plain');
    }
    const due = farm.promotionDue(game);
    if (due && !game.challenge?.promotion) {
        html += `<p>Lv.${due} 晋级还缺可用题。需一道四级以上题，另加一道四级以上或建议用时至少 30 分钟的三级题。</p>`;
    }
    if (!game.challenge) {
        return (
            html +
            (due ? '' : '<p>需要两道可用的三级以上题库题，其中至少一道建议用时达到 30 分钟或难度达到四级。</p>') +
            button('correct', '去订正')
        );
    }
    const regular = !game.challenge.promotion && !game.challenge.destination;
    const label = owned && regular ? '挑战经营资格' : challengeName(game.challenge);
    html += button('exam', label + '　·　' + game.challenge.minutes + ' 分钟', owned ? 'minor' : 'primary');
    if (result && !result.pending) {
        html += button('review', '查看上次作答', 'plain');
    }
    return html;
}
let ledgerPage = 0;
function wallet() {
    const records = game.ledger || [];
    const size = 6;
    const count = Math.ceil(records.length / size);
    const start = ledgerPage * size;
    const rows = records.slice(start, start + size).map(entry => {
        const time = PaperdeskTime.dateTime(new Date(entry.at).toISOString()).slice(5, 16);
        const source = entry.island === undefined ? '' : ' · ' + farm.names[entry.island];
        const amount = entry.amount > 0 ? '+' + entry.amount : '−' + Math.abs(entry.amount);
        return `<div class="walletRow"><span>${esc(entry.label)}<small>${time}${source}</small></span>
            <strong class="${entry.amount > 0 ? 'income' : ''}">${amount}</strong></div>`;
    }).join('');
    const pagination = count > 1 ? '<div class="flex">' +
        button('ledgerPrev', '上一页', 'plain', ledgerPage === 0 ? 'disabled' : '') +
        (ledgerPage + 1) + ' / ' + count +
        button('ledgerNext', '下一页', 'plain', ledgerPage + 1 === count ? 'disabled' : '') + '</div>' : '';
    return heading('金币明细', '北京时间') + '<h2>余额 ' + game.coins + ' 枚</h2>' +
        (rows || '<p>还没有收支记录。</p>') + pagination +
        '<p>答对的题也能订正。写下订正并标为完成，每道原题 +' + farm.correctionPay + ' 金币。</p>' +
        button('correct', '去订正', 'primary') + button('prices', '查看物价') + back();
}
let priceTab = 'land';
function prices() {
    const sections = {land: '岛屿', seeds: '种植', build: '建造与移动'};
    const tabs = Object.entries(sections)
        .map(([id, label]) => button('rates', label, id === priceTab ? 'active' : '', `data-rate="${id}"`))
        .join('');
    let headers;
    let rows;
    let note;
    if (priceTab === 'land') {
        headers = ['岛屿', '开岛', '平地', '岸地', '角地'];
        rows = farm.names.map((name, id) => [name, ...farm.landPrices[id]]);
        note = '每岛初始 256 格。外围 16 块地，每块 48 格。角地需先买相邻地块。';
    } else if (priceTab === 'seeds') {
        headers = ['作物', '每格', '成熟', '收成'];
        rows = Object.entries(farm.seedPrices).map(([type, price]) => {
            if (type === 'seed') {
                return ['限定麦', price, items.duration(items.minutes.seed), '2 小麦'];
            }
            const [name, , , minutes] = items.crops[type];
            return [name, price, items.duration(minutes), '1 ' + items.stock[type]];
        });
        note = '每次播种都付费。收获不收费，收成用于建造、磨面和喂鸡。';
    } else {
        headers = ['物品', '建造', '材料', '移动'];
        rows = Object.entries(farm.costs).map(([type, cost]) => {
            const [name, , , , ingredient, count] = items.objects[type];
            return [name, cost, count + ' ' + items.stock[ingredient], farm.moveCost(type)];
        });
        rows.push(['小屋', '—', '—', farm.moveCost('house')], ['树木', '—', '—', farm.moveCost('tree')]);
        note = '收起后放回原位免费。换位置时收取搬迁费。';
    }
    const head = headers.map((value) => `<th>${value}</th>`).join('');
    const body = rows
        .map((values) => '<tr>' + values.map((value) => `<td>${value}</td>`).join('') + '</tr>')
        .join('');
    return (
        heading('物价', '金币') +
        `<div class="strip">${tabs}</div><table class="rates"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table><p>${note}</p>` +
        button('wallet', '金币明细　·　余额 ' + game.coins, 'primary') +
        back()
    );
}

function farmHome() {
    const name = farm.names[game.current];
    return (
        heading(name, 256 + here().owned.length * 48 + ' / 1024 格') +
        (game.qualified
            ? button(
                  'qualified',
                  '购买' + farm.names[game.qualified] + '　·　' + farm.landPrices[game.qualified][0] + ' 金币',
                  'primary',
              )
            : '') +
        button('inventory', '收成和收藏') +
        button('prices', '查看物价') +
        button('leave', '结束本轮', 'plain')
    );
}
// 收成图标独立于三维场景，库存变化时只需更新数量。
const harvestArt = {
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

function harvestRow(id, count) {
    const [name, what, use] = items.stockInfo[id] || items.crops[id];
    return `<div class="row harvest">
        <svg aria-hidden="true" viewBox="0 0 48 48">${harvestArt[id]}</svg>
        <div><b>${esc(name)}</b><span class="sub">${esc(what)}<br>${esc(use)}</span></div>
        <strong>${esc(count)}</strong>
    </div>`;
}

function inventory() {
    const list = Object.entries(game.stock).map(([id, count]) => harvestRow(id, count)).join('');
    const stored = game.storage.map(record => {
        const title = storedName(record);
        return button('stored', esc(title) + '　·　' + farm.names[record.island] + '　›', 'minor',
            `data-id="${esc(record.id)}"`);
    }).join('');
    return (
        '<div class="inventoryTitle">' + heading('收成') +
        button('album', '每日图鉴　›', '') + '</div>' +
        (game.collection.length ? button('collection', '我的收藏　·　' + game.collection.length + ' 款') : '') +
        (stored ? heading('已收起', '原位放回免费') + stored : '') +
        '<div class="paper">' +
        list +
        '</div>' +
        button('terrainOpen', '地形块') +
        back()
    );
}
function storedName(record) {
    const item = game.collection.find(entry => entry.date === record.object.reward);
    return item?.name || items.objects[record.object.type][0];
}
function restoreCard() {
    const stored = game.storage.find(record => record.id === choice.id);
    const item = game.collection.find(entry => entry.date === stored.object.reward);
    const preview = item ? prize(item) : description(items.objects[stored.object.type]);
    let action = '<p>选择一块空地。放回原位免费。</p>';
    if (selected !== null) {
        const price = farm.restoreCost(stored, game.current, selected);
        action = price ? row('搬迁费用', money(price)) : row('放回原位', '免费');
        if (!active()) {
            action += studyEntry();
        } else if (game.coins < price) {
            action += button('correct', '还差 ' + (price - game.coins) + ' 枚 · 去订正', 'primary');
        } else {
            action += button('restore', '确认安放', 'primary');
        }
    }
    return heading('已收起', farm.names[stored.island]) + preview + action + button('inventory', '返回仓库', 'plain');
}
function areaCard() {
    const area = selected;
    const cost = farm.parcelPrice(game, area);
    const plot = farm.parcels[area];
    let actions = '';
    if (!farm.connected(game, area)) {
        const left = farm.parcels[(area + 15) % 16].label;
        const right = farm.parcels[area + 1].label;
        actions = '<p>请先解锁「' + left + '」或「' + right + '」。</p>';
    } else if (game.coins < cost) {
        actions = row('还差', money(cost - game.coins)) + button('correct', '去订正', 'primary');
    } else if (active()) {
        actions = button('unlock', '确认解锁　−' + cost, 'primary');
    } else {
        actions = studyEntry();
    }
    return (
        heading(plot.label, ['', '平地', '岸地', '角地'][plot.tier]) +
        description([
            '扩地 48 格',
            '一块 ' + plot.width + ' × ' + plot.height + ' 格的土地。',
            '解锁后可在本岛的这块地上种植和建造。',
        ]) +
        row('解锁费用', money(cost)) +
        actions +
        back()
    );
}
function choices() {
    const options = [];
    if (category !== 'sow') {
        options.push(button('terrainOpen', '编辑地形', ''));
    }
    for (const stored of selected === null || !active() || category === 'sow' ? [] : game.storage) {
        const title = esc(storedName(stored));
        const price = farm.restoreCost(stored, game.current, selected);
        options.push(
            button(
                'stored',
                title + '<small>已收起 · ' + price + ' 金币</small>',
                '',
                `data-id="${stored.id}"`,
            ),
        );
    }
    for (const type of category === 'build' ? [] : ['carrot', 'wheat', 'bloom']) {
        if (type === 'bloom' && game.islands.length < 3) {
            continue;
        }
        options.push(
            button('plan', items.crops[type][0] + money(farm.seedPrices[type]), '', `data-type="${type}"`),
        );
    }
    for (const [type, cost] of category === 'sow' ? [] : Object.entries(farm.costs)) {
        const [name, , , level, ingredient, count] = items.objects[type];
        if (
            game.level < level ||
            (type === 'mill' && game.islands.length < 2) ||
            (level === 9 && game.islands.length < 3)
        ) {
            continue;
        }
        const detail = count + ' ' + items.stock[ingredient] + (cost ? ' · ' + cost + ' 金币' : '');
        options.push(button('plan', name + '<small>' + detail + '</small>', '', `data-type="${type}"`));
    }
    for (const item of game.collection) {
        const type = items.placement[item.kind];
        if ((category === 'sow' && type !== 'wheat') || (category === 'build' && type === 'wheat')) {
            continue;
        }
        if (type && (item.kind === 'seed' || farm.inStock(item))) {
            options.push(
                button(
                    'plan',
                    esc(item.name) +
                        '<small>' +
                        (item.kind === 'seed' ? farm.seedPrices.seed + ' 金币' : '已获得') +
                        '</small>',
                    '',
                    `data-type="${type}" data-reward="${item.date}"`,
                ),
            );
        }
    }
    const title = {sow: '种植', build: '建造', all: '这块空地'}[category];
    return heading(title) + '<div class="options">' + options.join('') + '</div>' + back();
}
function plan() {
    const {type, reward} = choice;
    const item = game.collection.find((entry) => entry.date === reward);
    const crop = items.crops[type];
    const recipe = [...(crop || items.objects[type])];
    if (crop) {
        const variety = item ? 'seed' : type;
        recipe[2] = items.useText(variety, farm.growingMinutes(here().cells, selected, variety));
    }
    const previewable = ['wheat', 'carrot', 'path', 'fence', 'lamp'].includes(type);
    const illustration = previewable ? modelCard({kind: type, color: type === 'wheat' ? '金黄' : '乳白'}) : '';
    let html = item ? prize(item, true, crop && recipe[2]) : illustration + description(recipe);
    let cost = farm.costs[type];
    let enough = true;
    if (crop) {
        cost = farm.seedPrices[item ? 'seed' : type];
    } else if (!item) {
        const [, , , , ingredient, count] = recipe;
        html += row(items.stock[ingredient], game.stock[ingredient] + ' / ' + count);
        enough = game.stock[ingredient] >= count;
    } else {
        cost = 0;
    }
    if (cost) {
        html += row(crop ? '本次播种' : '建造费用', money(cost));
    }
    if (selected === null) {
        html += '<p>点选岛上的空地。</p>';
        if (crop && !active()) {
            html += row('播种条件', '<span>需要经营时间</span>');
        }
    } else if (!active() && (!item || crop)) {
        html += studyEntry();
        if (game.coins < cost) {
            html += button('correct', '还差 ' + (cost - game.coins) + ' 枚 · 去订正', 'plain');
        }
    } else if (game.coins < cost) {
        html += button('correct', '金币不足，去订正', 'primary');
    } else {
        const label = crop ? '确认播种' : '确认安放';
        html += button('place', enough ? label : '材料不足', 'primary', enough ? '' : 'disabled');
    }
    return html + button('choices', '取消', 'plain');
}
function detail() {
    const cell = here().cells[selected];
    const item = game.collection.find((entry) => entry.date === cell.reward);
    const recipe = [...(items.crops[cell.type] || items.objects[cell.type])];
    let use;
    if (cell.due && cell.at !== undefined) {
        const length = Math.ceil((cell.due - cell.at) / 60000);
        use = items.useText(item?.kind || cell.type, length);
        recipe[2] = use;
    }
    let html = item ? prize(item, false, use) : description(recipe);

    if (cell.due) {
        html += '<div id="production">' + productionStatus(cell, Date.now()) + '</div>';
        if (!active()) {
            return html + back();
        }
    } else if (cell.type === 'mill' || cell.type === 'coop') {
        html += button('produce', cell.type === 'mill' ? '磨面　−2 小麦' : '喂鸡　−1 小麦', 'primary');
    } else if (cell.type === 'house') {
        html += button('inventory', '查看收成', 'primary');
    }
    if (!cell.crop && cell.type !== 'house' && !cell.due) {
        html += button('store', '收起', 'minor');
    }
    if (!cell.crop) {
        html += button('moving', '移动　·　' + farm.moveCost(cell.type) + ' 金币');
    }
    return html + back();
}
function moving() {
    const price = farm.moveCost(here().cells[selected].type);
    let action = '<p>选择一块空地。</p>';
    if (game.coins < price) {
        action = button('correct', '金币不足，去订正', 'primary');
    } else if (destination !== null) {
        action = button('move', '确认搬迁　−' + price, 'primary');
    }
    return heading('移动') + row('搬迁费用', money(price)) + action + button('home', '取消', 'plain');
}
function content() {
    switch (screen) {
        case 'exam':
            return challenge();
        case 'prices':
            return prices();
        case 'wallet':
            return wallet();
        case 'inventory':
            return inventory();
        case 'purchase': {
            const price = farm.landPrices[selectedIsland][0];
            const confirm =
                game.coins >= price
                    ? button('buy', '确认开岛　−' + price, 'primary')
                    : button('correct', '金币不足，去订正', 'primary');
            return (
                heading('开岛', '初始 256 格') +
                '<h2>' +
                farm.names[selectedIsland] +
                '</h2>' +
                row('开岛费用', money(price)) +
                row('后续每块土地', farm.landPrices[selectedIsland].slice(1).join(' / ')) +
                confirm +
                back()
            );
        }
        case 'terrain':
            return terrainEditor.card();
        case 'expand':
            return expansion();
        case 'area':
            return areaCard();
        case 'choices':
            return choices();
        case 'detail':
            return detail();
        case 'plan':
            return plan();
        case 'stored':
            return restoreCard();
        case 'moving':
            return moving();
        default:
            return active() ? farmHome() : invitation();
    }
}

function surveying() {
    return screen === 'expand' || screen === 'area';
}
function landLocks() {
    const pins = [];
    const survey = surveying();
    // 选址和答题准备期间保留地锁，但不让它中断当前操作。
    const interaction = screen === 'home' || survey ? '' : 'inert';
    for (const {id, x, z, label} of farm.parcels) {
        if (here().owned.includes(id)) {
            continue;
        }
        const title = label + ' · ' + farm.parcelPrice(game, id) + ' 金币';
        let style = survey ? 'lock' : 'lock compact';
        if (screen === 'area' && selected === id) {
            style += ' chosen';
        }
        pins.push(
            button(
                'area',
                lock,
                style,
                `data-marker="${x},${z}" data-index="${id}" title="${title}" aria-label="未解锁 · ${title}" ${interaction}`,
            ),
        );
    }

    return pins;
}
function markers() {
    const pins = landLocks();
    const placing = ['plan', 'moving', 'choices', 'terrain'].includes(screen);
    element('markers').classList.toggle('placing', placing);
    if (!panel.hidden) {
        addCellMarkers(pins);
    }
    element('pins').innerHTML = pins.join('');
}
function addCellMarkers(pins) {
    const editing = screen === 'terrain';
    const choosing = screen === 'plan' || screen === 'stored';
    const inspectOnly = (!active() && !choosing && !editing) || surveying();
    const ground = terrainEditor.preview().ground;
    const positions = inspectOnly ? Object.keys(here().cells).map(Number) : farm.positions;
    for (const index of positions) {
        if (!farm.available(game, index)) {
            continue;
        }
        const cell = here().cells[index];
        if (cell && (choosing || editing)) {
            continue;
        }
        if ((inspectOnly && !cell?.due) || (ground[index] && !editing)) {
            continue;
        }
        const ready = cell?.due <= Date.now();
        let title = cell ? (items.objects[cell.type] || items.crops[cell.type])[0] : '空地';
        if (editing) {
            title = items.terrain[ground[index] || 'grass'][0];
        }
        let style = cell ? 'built' : 'space';
        if (ready) {
            style = 'ready';
        }
        if (editing && here().ground[index] !== ground[index]) {
            style += ' painted';
        }
        if (screen !== 'area' && (index === selected || index === destination)) {
            style += ' chosen';
        }
        const [x, z] = farmPoint(index);
        let icon = cell ? '•' : '+';
        if (ready) {
            icon = '✓';
        }
        pins.push(
            button(
                'cell',
                icon,
                style,
                `data-index="${index}" data-marker="${x},${z}" title="${title}" aria-label="${title} ${index + 1}"`,
            ),
        );
    }
}
function clockFace(time) {
    const drawings = {
        night: '<path fill="#d6e2ff" stroke="#a7c1ec" d="M19.5 15A8.6 8.6 0 0 1 9 4.4a8.7 8.7 0 1 0 10.5 10.6Z"/><path fill="#ffdb8b" stroke="none" d="m17 2 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/>',
        day: '<circle fill="#ffcf4a" cx="12" cy="12" r="5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
        dawn: '<path fill="#ffdb73" d="M5 16a7 7 0 0 1 14 0Z"/><path d="M2 16h20M6 20h12M12 2v4M3 7l2 2m16-2-2 2"/>',
        dusk: '<path fill="#ff975b" d="M5 14a7 7 0 0 1 14 0Z"/><path d="M2 14h20M5 18h14M9 22h6"/>',
    };
    return `<time id="islandTime" class="pill ${time.phase}" aria-label="北京时间 ${time.date} ${time.weekday} ${time.clock}">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">${drawings[time.phase]}</svg>
        <strong>${time.clock}</strong><small>北京</small><span>${time.date} ${time.weekday}</span></time>`;
}
function productionStatus(cell, now) {
    const labels = {
        crop: ['成熟时间', '已成熟', '收获'],
        mill: ['磨面完成', '面粉已磨好', '收面粉'],
        coop: ['产蛋时间', '鸡蛋已产出', '收鸡蛋'],
    };
    const [finishLabel, readyLabel, claim] = labels[cell.crop ? 'crop' : cell.type];
    if (now >= cell.due) {
        if (active()) {
            return button('produce', claim, 'primary');
        }
        return row(readyLabel, '可收取') + studyEntry();
    }
    const finish = islandTimeAt(cell.due);
    const clock = finish.day === islandTimeAt(now).day ? finish.clock : finish.date + ' ' + finish.clock;
    const seconds = Math.ceil((cell.due - now) / 1000);
    const left = seconds >= 60 ? items.duration(Math.ceil(seconds / 60)) : seconds + ' 秒';
    return row(finishLabel, clock) + row('剩余时间', left);
}
function paint(now = Date.now()) {
    const island = terrainEditor.preview();
    const time = islandTimeAt(now);
    sky = time.phase;
    const {stages, next} = islandGrowth(island.cells, now);
    nextGrowth = next;
    const survey = surveying();
    const key = JSON.stringify([game.current, island, sky, time.month, stages, survey]);
    syncVisibility();
    if (key !== lastPaint) {
        lastPaint = key;
        scene?.dispose();
        const islands = game.islands.slice();
        islands[game.current] = island;
        scene = model(element('land'), {...game, survey, islands});
    } else {
        scene.size();
    }
    scene.setSun(time.hour);
}
function timer() {
    const left = Math.max(0, Math.ceil((game.until - Date.now()) / 1000));
    return Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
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
    return (
        '<div class="pill zoom">' +
        button('minus', '−', '', 'aria-label="缩小"') +
        button('center', '全岛', '') +
        button('focus', '近景', '') +
        button('plus', '+', '', 'aria-label="放大"') +
        compass + tour +
        '</div>'
    );
}

function renderPanel() {
    panel.hidden = screen === 'home' && folded;
    if (!panel.hidden) {
        cameraState.touring = false;
    }
    previewItem = null;
    panel.innerHTML = panel.hidden ? '' : content();
    if (!panel.hidden && screen === 'home') {
        const chevron = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
            stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M9 5L16 12L9 19"/></svg>`;
        const label = dailyPanel() ? '收起今日物品' : '收起面板';
        panel.querySelector('.kicker').insertAdjacentHTML(
            'beforeend',
            button('fold', chevron, 'fold', `title="${label} (Esc)" aria-label="${label}"`),
        );
    }
    if (!element('album').open) {
        preview.mount(panel.querySelector('.modelCard'), previewItem);
    }
    panel.scrollTop = 0;
    element('tools').innerHTML = toolBar();
}

function render() {
    renderPanel();
    const actions =
        button('map', '群岛海图', '') +
        `<b title="${levelHint()}">Lv.${game.level}</b>` +
        button('wallet', money(game.coins), '', 'title="金币明细与物价"');
    const remaining = active()
        ? `<div class="pill sessionTime"><span>经营</span><b id="timer">${timer()}</b></div>`
        : '';
    const time = islandTimeAt(Date.now());
    element('head').innerHTML =
        `<div class="pill">${actions}</div>${viewControls()}${clockFace(time)}${remaining}`;
    element('sceneName').innerHTML = `<small>麦穗湾</small><strong>${farm.names[game.current]}</strong>`;
    markers();
    paint();
}
function mapOpen(index) {
    selectedIsland = index;
    const chart = element('atlas');
    const labels = artPos
        .map(([x, y], id) =>
            button(
                'pick',
                farm.names[id],
                index === id ? 'active' : '',
                `data-index="${id}" style="left:${x / 10.3}%;top:${(y + 92) / 4}%"`,
            ),
        )
        .join('');
    const notes = [
        '一座草地岛。可种植小麦和胡萝卜。',
        '一座麦田岛。解锁后可建造风车磨面。',
        '一座沿海花岛。解锁后可种向日葵和建造灯塔。',
    ];
    const opened = game.islands[index];
    let entry = '';
    if (!opened) {
        const price = farm.landPrices[index][0];
        const eligible = game.qualified === index;
        const condition = eligible ? '已通过开岛卷' : 'Lv.' + farm.islandLevels[index] + ' · 开岛卷';
        entry = condition + ' · ' + price + ' 金币';
        if (eligible && active()) {
            entry = button('purchase', '购买岛屿　·　' + price + ' 金币', 'primary');
        } else if (game.challenge?.destination === index && !active() && !game.pass) {
            entry = button('islandExam', '查看开岛卷　›', 'primary');
        } else if (eligible && game.pass) {
            entry = button('enterIsland', '开始经营　·　5 分钟', 'primary');
        }
    } else if (active()) {
        entry = button('visit', '进入' + farm.names[index], 'primary');
    } else {
        entry = '已开放';
    }
    chart.innerHTML = `<div class="spread"><h2>群岛海图</h2>${button('close', '关闭　×', '')}</div>
        <div class="chart">${chartImage(index)}${labels}</div>
        <footer><div><b>${farm.names[index]}</b><p>${notes[index]}</p></div>${entry}</footer>`;
    chart.hidden = element('mapBack').hidden = false;
    syncVisibility();
}
function closeMap() {
    element('atlas').hidden = element('mapBack').hidden = true;
    syncVisibility();
}
function selectCell(index) {
    if ((screen === 'plan' || screen === 'stored') && !here().cells[index]) {
        selected = index;
        return;
    }
    category = 'all';
    if (screen === 'moving') {
        if (!here().cells[index]) {
            destination = index;
        } else {
            notify('请选择空地');
        }
        return;
    }
    selected = index;
    destination = null;
    screen = here().cells[index] ? 'detail' : 'choices';
}
function editingDraft() {
    if (screen === 'terrain') {
        return terrainEditor.draft();
    }
    if ((screen === 'plan' || screen === 'stored') && selected !== null) {
        return {...choice, index: selected, island: game.current};
    }
    return null;
}
function handleButton(target) {
    const {op, type, reward} = target.dataset;
    const index = Number(target.dataset.index);
    switch (op) {
        case 'album':
            return dailyAlbum.open();
        case 'collection':
            return dailyAlbum.open('yes', reward);
        case 'fold':
            setFolded(true);
            break;
        case 'home':
            if (target.closest('#tools')) {
                setFolded(screen === 'home' && !folded);
            }
            screen = 'home';
            break;
        case 'north':
            return scene.reset(cameraState.scale);
        case 'tour':
            cameraState.touring = !cameraState.touring;
            target.setAttribute('aria-pressed', String(cameraState.touring));
            return;
        case 'sow':
        case 'build':
            if (cameraState.scale === 1) {
                scene.zoom(homeScale);
            }
            category = op;
            screen = 'choices';
            selected = null;
            break;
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
        case 'rates':
            priceTab = target.dataset.rate;
            screen = 'prices';
            break;
        case 'wallet':
            ledgerPage = 0;
            screen = 'wallet';
            break;
        case 'ledgerPrev':
        case 'ledgerNext':
            ledgerPage += op === 'ledgerNext' ? 1 : -1;
            break;
        case 'map':
            return mapOpen(game.current);
        case 'qualified':
            selectedIsland = game.qualified;
            screen = 'purchase';
            break;
        case 'close':
            return closeMap();
        case 'pick':
            return mapOpen(index);
        case 'visit':
            closeMap();
            return send('visit', {index: selectedIsland});
        case 'purchase':
            closeMap();
            screen = 'purchase';
            break;
        case 'islandExam':
            closeMap();
            screen = 'exam';
            break;
        case 'enterIsland':
            closeMap();
            return send('enter');
        case 'buy':
            return send('buy', {index: selectedIsland});
        case 'area':
            selected = index;
            screen = 'area';
            break;
        case 'terrainOpen':
            terrainEditor.start();
            break;
        case 'brush':
        case 'buyTile':
        case 'applyGround':
        case 'undoGround':
            return terrainEditor.handle(op, type);
        case 'cell':
            if (screen === 'terrain') {
                terrainEditor.paintCell(index);
                break;
            }
            selectCell(index);
            break;
        case 'plan':
            if (target.closest('#album') || screen === 'home') {
                element('album').close();
                category = type === 'wheat' ? 'sow' : 'build';
                selected = null;
                if (cameraState.scale === 1) {
                    scene.zoom(homeScale);
                }
            }
            choice = {type, reward};
            screen = op;
            break;
        case 'stored': {
            const record = game.storage.find(entry => entry.id === target.dataset.id);
            if (target.closest('#album')) {
                element('album').close();
            }
            if (screen !== 'choices') {
                const free = record.island === game.current && !here().cells[record.from] && !here().ground[record.from];
                selected = free ? record.from : null;
            }
            choice = {id: target.dataset.id};
            screen = 'stored';
            break;
        }
        case 'restore':
            return send('restore', {id: choice.id, index: selected});
        case 'store':
            return send('store', {index: selected});
        case 'moving':
            destination = null;
            screen = 'moving';
            break;
        case 'start':
            return send('start', {autoGrade: element('grade').checked, draft: plannedCell, date: game.offer.date});
        case 'exam':
            plannedCell = editingDraft();
            if (element('album').open || (screen === 'home' && dailyPanel())) {
                return dailyAlbum.showExam();
            }
            screen = 'exam';
            break;
        case 'original':
            return send('original', {index});
        case 'place':
            return send('place', {...choice, index: selected});
        case 'unlock':
        case 'produce':
            return send(op, {index: selected});
        case 'move':
            return send('move', {from: selected, index: destination});
        case 'enter':
            return send('enter', {draft: editingDraft()});
        case 'review':
        case 'correct':
            if (element('album').open) {
                element('album').close();
            }
            return send(op, {draft: editingDraft()});
        case 'refresh':
        case 'leave':
            return send(op);
        default:
            screen = op;
    }
    render();
}
document.addEventListener('click', (event) => {
    if (event.target === element('mapBack')) {
        closeMap();
        return;
    }
    const target = event.target.closest('[data-op]');
    if (target) {
        handleButton(target);
    }
});
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && game) {
        if (element('showcase').open || element('album').open) {
            return;
        }
        if (!element('atlas').hidden) {
            closeMap();
            return;
        }
        if (screen === 'home') {
            setFolded(!folded);
        }
        screen = 'home';
        render();
    }
});
window.addEventListener('message', (event) => {
    if (event.source !== window.parent) {
        return;
    }
    if (event.data?.wheatbay === 'album') {
        dailyAlbum.receive(event.data);
        return;
    }
    if (event.data?.wheatbay === 'archiveError') {
        dailyAlbum.archiveError(event.data.error);
        return;
    }
    if (event.data?.wheatbay === 'focus') {
        farmForeground = event.data.foreground;
        preview.sync();
        scene?.sync();
        return;
    }
    if (event.data?.wheatbay !== 'islands') {
        return;
    }
    farmForeground = event.data.foreground ?? true;
    const newSession = !game || game.until !== event.data.until || game.pass !== event.data.pass;
    const newDay = game?.offer?.date !== event.data.offer?.date;
    if (!game || (!event.data.background && newSession) || game.current !== event.data.current) {
        const scale = farm.playing(event.data, Date.now()) ? homeScale : 1;
        Object.assign(cameraState, defaultView, {scale, touring: false});
    }
    const keepPlan =
        game && (event.data.background || game.generating && !event.data.generating) &&
        game.current === event.data.current &&
        ['choices', 'plan', 'expand', 'area', 'prices', 'wallet', 'stored', 'inventory'].includes(screen);
    const keepTerrain = screen === 'terrain' && (!newSession || event.data.background) && game.current === event.data.current;
    game = event.data;
    if ((newSession || newDay) && !element('album').open) {
        folded = dailyPanel() && Boolean(game.folded);
    }
    if (keepTerrain) {
        terrainEditor.sync();
    } else if (!keepPlan && !element('album').open) {
        screen = 'home';
        selected = destination = choice = null;
    }
    const resume = game.draft && game.draft.island === game.current && !game.focusReward;
    if (resume && game.draft.terrain) {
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
        const {id, type, reward, index} = game.draft;
        if (!id || game.storage.some(record => record.id === id)) {
            screen = id ? 'stored' : 'plan';
            choice = id ? {id} : {type, reward};
            selected = index;
            if (cameraState.scale === 1) {
                scene?.zoom(homeScale);
            }
        }
    }
    if (game.message) {
        notify(game.message);
    }
    if (game.copy) {
        dailyAlbum.receipt(game.copy);
    }
    render();
    if (game.focusReward) {
        dailyAlbum.open('yes', game.focusReward);
    }
    if (Number.isInteger(game.placed)) {
        scene.placed(game.placed);
    }
});
let lastMinute = -1;
let lastDay = PaperdeskTime.date();
let nextGrowth = Infinity;
let lastSecond = -1;
function pulse() {
    if (!game || document.hidden) {
        return;
    }
    const now = Date.now();
    const counter = element('timer');
    if (counter && !active()) {
        closeMap();
        counter.remove();
        send('refresh');
        return;
    }
    const second = Math.floor(now / 1000);
    if (lastSecond === second) {
        return;
    }
    lastSecond = second;
    if (counter) {
        counter.textContent = timer();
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
        if (lastDay !== time.day) {
            lastDay = time.day;
            if (!active()) {
                send('refresh');
                return;
            }
        }
    }
    // 详情和地图独立刷新，避免时钟跳分钟时关闭弹窗、打断选址或重置模型视角。
    if (growthChanged) {
        markers();
    }
    if (status && (growthChanged || clockChanged)) {
        status.innerHTML = productionStatus(here().cells[selected], now);
    }
    if (growthChanged || sky !== time.phase || scene.month !== time.month) {
        paint(now);
    } else {
        scene.setSun(time.hour);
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
setInterval(pulse, 500);
for (const key of ['focus', 'blur', 'pageshow', 'visibilitychange']) {
    window.addEventListener(key, () => {
        pulse();
        scene?.sync();
    });
}
window.addEventListener('pagehide', () => scene?.dispose());
send('ready');
