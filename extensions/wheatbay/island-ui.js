const farm = IslandFarm;
const items = IslandItems;
const element = (id) => document.getElementById(id);
const panel = element('panel');
let game;
let scene;
let screen = 'home';
let selected = null;
let destination = null;
let choice = null;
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
function notify(text) {
    clearTimeout(noticeTimer);
    element('notice').textContent = text;
    element('notice').hidden = false;
    noticeTimer = setTimeout(() => (element('notice').hidden = true), 2700);
}
function description([name, what, use]) {
    return `<h2>${esc(name)}</h2><p class="item">${esc(what)}<br>${esc(use)}</p>`;
}
function prize(item, illustrate = true) {
    const {name, what, use} = items.describe(item);
    return (illustrate ? itemArt(item) : '') + description([name, what, use]);
}
function challenge() {
    const test = game.challenge;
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
            test.destination ? '开岛挑战 · ' + farm.names[test.destination] : '限时挑战',
            test.minutes + ' 分钟',
        ) +
        '<div class="paper">' +
        list +
        '</div><p>两题各折合 50 分。总分至少 60 分，主问题至少 30 分。</p>' +
        `<label class="grade"><input type="checkbox" id="grade" ${game.autoGrade ? 'checked' : ''}>交卷后自动批改</label>
        <span class="sub">勾选后将试题、参考答案、正式作答、附件和计时记录交给 Codex，消耗额度。</span>` +
        button('start', '开始考试', 'primary') +
        back()
    );
}
function invitation() {
    if (game.pass) {
        const reward = game.lastResult?.newItem ? prize(game.collection.at(-1)) : '<h2>经营 5 分钟</h2>';
        return (
            heading('挑战通过', 'Lv.' + game.level) +
            reward +
            button('enter', '进入农场　·　5 分钟', 'primary') +
            button('correct', '订正错题　+' + farm.correctionPay + ' 金币', 'plain')
        );
    }
    const result = game.lastResult;
    if (result?.pending) {
        return (
            heading('限时挑战') +
            '<h2>等待评分</h2><p>两道题都完成评分后结算。</p>' +
            button('review', '查看评分', 'primary') +
            button('refresh', '刷新结果')
        );
    }
    let html = game.claimed
        ? heading('限时挑战') + '<h2>再经营 5 分钟</h2>'
        : heading('今日物品', '完成限时卷获得') + prize(game.offer);
    if (result?.scores) {
        const [first, main] = result.scores;
        html += row('上次成绩', `总分 ${+(first + main).toFixed(1)}　主问题 ${+main.toFixed(1)}`);
    }
    if (!game.challenge) {
        return (
            html +
            '<p>需要两道可用的三级以上题库题，其中至少一道建议用时达到 30 分钟或难度达到四级。</p>' +
            button('correct', '去订正')
        );
    }
    if (game.generating) {
        return html + '<p>正在生成今日物品…</p>';
    }
    html += button(
        'exam',
        `${game.challenge.destination ? '开岛挑战' : '限时挑战'}　·　${game.challenge.minutes} 分钟`,
        'primary',
    );
    if (result) {
        html += button('review', '查看上次作答', 'plain');
    }
    if (game.aiAvailable && !game.claimed && !game.offer.requested && !result) {
        html += button('design', '用 AI 设计今日物品', 'plain');
    }
    return html;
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
        headers = ['岛屿', '开岛', '24 格', '36 格', '48 格'];
        rows = farm.names.map((name, id) => [name, ...farm.landPrices[id]]);
        note = '每座岛从 12 格开始。每次加 12 格，按下表单独付费。';
    } else if (priceTab === 'seeds') {
        headers = ['作物', '每格', '成熟', '收成'];
        rows = Object.entries(farm.seedPrices).map(([type, price]) => {
            if (type === 'seed') {
                return ['限定麦', price, '20 分钟', '2 小麦'];
            }
            const [name, , , minutes] = items.crops[type];
            return [name, price, minutes + ' 分钟', '1 ' + items.stock[type]];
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
        button('correct', '订正错题　+' + farm.correctionPay + ' 金币', 'primary') +
        back()
    );
}

function farmHome() {
    const name = farm.names[game.current];
    return (
        heading(name, here().areas * 12 + ' / 48 格') +
        (game.light ? prize(game.light, false) : '') +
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
function inventory() {
    const list = Object.entries(game.stock)
        .map(([id, count]) => {
            const [name, what, use] = items.stockInfo[id] || items.crops[id];
            return row(esc(name) + '<span class="sub">' + esc(what) + '<br>' + esc(use) + '</span>', count);
        })
        .join('');
    const rewards = game.collection
        .slice()
        .reverse()
        .map((item) =>
            button(
                'item',
                esc(item.name) + '<small>' + item.date + '</small>',
                '',
                `data-reward="${item.date}"`,
            ),
        )
        .join('');
    return (
        heading('收成') +
        '<div class="paper">' +
        list +
        '</div>' +
        heading('收藏') +
        '<div class="options">' +
        rewards +
        '</div>' +
        back()
    );
}
function rewardInfo() {
    const item = game.collection.find((item) => item.date === choice.reward);
    let action = '';
    if (['float', 'duck'].includes(item.kind) && item.date !== game.light?.date) {
        action = button('light', '放到海上', 'primary');
    }
    if (item.kind === 'seed') {
        action = row('每格播种', money(farm.seedPrices.seed));
    } else if (['hen', 'shed'].includes(item.kind)) {
        action = row('安放', item.placed ? '已安放' : '选择空地，首次免费');
    }
    return prize(item) + action + button('inventory', '返回收藏');
}
function areaCard() {
    const area = selected;
    const cost = farm.landPrices[game.current][area];
    let actions = '';
    if (area !== here().areas) {
        actions = '<p>请先解锁第 ' + (here().areas + 1) + ' 块地。</p>';
    } else if (game.coins < cost) {
        actions = row('还差', money(cost - game.coins)) + button('correct', '去订正', 'primary');
    } else if (active()) {
        actions = button('unlock', '确认解锁　−' + cost, 'primary');
    } else {
        actions = '<p>进入农场后可以解锁。</p>';
    }
    return (
        heading('土地', '第 ' + (area + 1) + ' 块') +
        description(['扩地 12 格', '一块 4 × 3 格的土地。', '解锁后可在本岛的这块地上种植和建造。']) +
        row('解锁费用', money(cost)) +
        actions +
        back()
    );
}
function choices() {
    const options = [];
    for (const stored of game.storage) {
        const title = items.objects[stored.object.type][0];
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
    for (const type of ['carrot', 'wheat', 'bloom']) {
        if (type === 'bloom' && game.islands.length < 3) {
            continue;
        }
        options.push(
            button('plan', items.crops[type][0] + money(farm.seedPrices[type]), '', `data-type="${type}"`),
        );
    }
    for (const [type, cost] of Object.entries(farm.costs)) {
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
        const type = {seed: 'wheat', shed: 'glass', hen: 'coop'}[item.kind];
        if (type && !item.placed) {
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
    return heading('这块空地') + '<div class="options">' + options.join('') + '</div>' + back();
}
function plan() {
    const {type, reward} = choice;
    const item = game.collection.find((entry) => entry.date === reward);
    const crop = items.crops[type];
    const recipe = crop || items.objects[type];
    let html = item ? prize(item, false) : description(recipe);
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
    if (game.coins < cost) {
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
    let html = item ? prize(item, false) : description(items.crops[cell.type] || items.objects[cell.type]);

    if (cell.due) {
        const minutes = Math.ceil((cell.due - Date.now()) / 60000);
        html +=
            minutes > 0
                ? row('剩余时间', minutes + ' 分钟')
                : button('produce', cell.crop ? '收获' : '收鸡蛋', 'primary');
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
        case 'design':
            return (
                heading('群岛物品') +
                '<h2>生成今日物品？</h2><p>每天一次。只向 Codex 发送物品类别和近期款式，使用「群岛物品」模型并消耗额度。</p>' +
                button('generate', '确认生成', 'primary') +
                back()
            );
        case 'prices':
            return prices();
        case 'inventory':
            return inventory();
        case 'purchase': {
            const price = farm.landPrices[selectedIsland][0];
            const confirm =
                game.coins >= price
                    ? button('buy', '确认开岛　−' + price, 'primary')
                    : button('correct', '金币不足，去订正', 'primary');
            return (
                heading('开岛', '初始 12 格') +
                '<h2>' +
                farm.names[selectedIsland] +
                '</h2>' +
                row('开岛费用', money(price)) +
                row('后续每块土地', farm.landPrices[selectedIsland].slice(1).join(' / ')) +
                confirm +
                back()
            );
        }
        case 'area':
            return areaCard();
        case 'choices':
            return choices();
        case 'detail':
            return detail();
        case 'plan':
            return plan();
        case 'stored': {
            const stored = game.storage.find((record) => record.id === choice.id);
            const price = farm.restoreCost(stored, game.current, selected);
            return (
                description(items.objects[stored.object.type]) +
                row('搬迁费用', money(price)) +
                button('restore', '确认安放', 'primary') +
                button('choices', '取消', 'plain')
            );
        }
        case 'moving':
            return moving();
        case 'item':
            return rewardInfo();
        default:
            return active() ? farmHome() : invitation();
    }
}

function markers() {
    const pins = [];
    for (let area = here().areas; area < 4; area++) {
        const x = area >= 2 ? 2 : -2;
        const z = area % 2 ? -1.93 : 1.5;
        const label = '第 ' + (area + 1) + ' 块地 · ' + farm.landPrices[game.current][area] + ' 金币';
        pins.push(
            button(
                'area',
                lock,
                'lock',
                `data-marker="${x},${z}" data-index="${area}" title="${label}" aria-label="${label}"`,
            ),
        );
    }
    if (active()) {
        for (const index of farm.positions) {
            if (!farm.available(game, index)) {
                continue;
            }
            const cell = here().cells[index];
            const ready = cell?.due <= Date.now();
            const title = cell ? (items.objects[cell.type] || items.crops[cell.type])[0] : '空地';
            let style = cell ? 'built' : 'space';
            if (ready) {
                style = 'ready';
            }
            if (index === selected || index === destination) {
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
    element('markers').innerHTML = pins.join('');
}
function paint() {
    const island = here();
    sky = daylight();
    const cropStages = Object.values(island.cells)
        .filter((cell) => cell.crop)
        .map((cell) => Math.floor(growth(cell) * 8));
    const key = JSON.stringify([game.current, island, game.light, sky, cropStages]);
    sceneCovered = !active() || !element('atlas').hidden;
    if (key !== lastPaint) {
        lastPaint = key;
        scene?.dispose();
        scene = model(element('land'), game);
    } else {
        scene.size();
        scene.sync();
    }
}
function timer() {
    const left = Math.max(0, Math.ceil((game.until - Date.now()) / 1000));
    return Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
}
function render() {
    const actions =
        button('map', '群岛海图', '') +
        `<b title="${game.xp} 经验">Lv.${game.level}</b>` +
        button('prices', money(game.coins), '', 'title="金币和物价"');
    const remaining = active() ? `<div class="pill"><b id="timer">${timer()}</b></div>` : '';
    element('head').innerHTML = `<div class="pill">${actions}</div>` + remaining;
    element('sceneName').innerHTML = `<small>麦穗湾</small><strong>${farm.names[game.current]}</strong>`;
    panel.innerHTML = content();
    panel.scrollTop = 0;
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
    sceneCovered = true;
    scene.sync();
}
function closeMap() {
    element('atlas').hidden = element('mapBack').hidden = true;
    sceneCovered = !active();
    scene.sync();
}
function selectCell(index) {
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
function handleButton(target) {
    const {op, type, reward} = target.dataset;
    const index = Number(target.dataset.index);
    switch (op) {
        case 'rates':
            priceTab = target.dataset.rate;
            screen = 'prices';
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
        case 'buy':
            return send('buy', {index: selectedIsland});
        case 'area':
            selected = index;
            screen = 'area';
            break;
        case 'cell':
            selectCell(index);
            break;
        case 'plan':
        case 'item':
            choice = {type, reward};
            screen = op;
            break;
        case 'stored':
            choice = {id: target.dataset.id};
            screen = 'stored';
            break;
        case 'restore':
            return send('restore', {id: choice.id, index: selected});
        case 'store':
            return send('store', {index: selected});
        case 'moving':
            destination = null;
            screen = 'moving';
            break;
        case 'start':
            return send('start', {autoGrade: element('grade').checked});
        case 'original':
            return send('original', {index});
        case 'generate':
            return send('design');
        case 'place':
            return send('place', {index: selected, ...choice});
        case 'light':
            return send('light', {reward: choice.reward});
        case 'unlock':
        case 'produce':
            return send(op, {index: selected});
        case 'move':
            return send('move', {from: selected, index: destination});
        case 'enter':
        case 'refresh':
        case 'leave':
        case 'correct':
        case 'review':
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
        closeMap();
        screen = 'home';
        render();
    }
});
window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.data?.wheatbay !== 'islands') {
        return;
    }
    game = event.data;
    screen = 'home';
    selected = destination = choice = null;
    if (game.message) {
        notify(game.message);
    }
    render();
});
let lastMinute = Math.floor(Date.now() / 60000);
let lastDay = new Date().toDateString();
function pulse() {
    if (!game || document.hidden) {
        return;
    }
    const counter = element('timer');
    if (counter && !active()) {
        closeMap();
        counter.remove();
        send('refresh');
        return;
    }
    if (counter) {
        counter.textContent = timer();
    }
    const minute = Math.floor(Date.now() / 60000);
    if (minute !== lastMinute) {
        lastMinute = minute;
        if (!active() && lastDay !== new Date().toDateString()) {
            lastDay = new Date().toDateString();
            send('refresh');
            return;
        }
        if (active()) {
            render();
        } else if (daylight() !== sky) {
            paint();
        }
    }
}
setInterval(pulse, 500);
document.addEventListener('visibilitychange', pulse);
for (const key of ['focus', 'blur', 'pageshow', 'visibilitychange']) {
    window.addEventListener(key, () => scene?.sync());
}
window.addEventListener('pagehide', () => scene?.dispose());
send('ready');
