const $ = (q) => document.querySelector(q);
const MIN = 60000,
    all = Array.from({length: 192}, (_, n) => n);
const cropNames = [
    '胡萝卜',
    '小麦',
    '番茄',
    '薰衣草',
    '南瓜',
    '向日葵',
    '鸡蛋',
    '蜂蜜',
    '面粉',
    '面包',
    '番茄酱',
    '香草蜜',
    '南瓜派',
    '苹果',
];
const minutes = [5, 25, 60, 120, 240, 480];
const seedPrice = [1, 3, 7, 8, 12, 16],
    value = [3, 6, 11, 16, 24, 33, 14, 25, 17, 59, 37, 58, 98, 12];
const colors = [
    '#ed7e33',
    '#d9a132',
    '#df5338',
    '#8263b5',
    '#df791c',
    '#e6ab31',
    '#d4ae86',
    '#d9982d',
    '#b29467',
    '#b96932',
    '#bf3624',
    '#9c6896',
    '#d6853a',
    '#cf442b',
];
const structures = [
    ['喷灌器', 55, '周围八格自动浇水，覆盖范围随位置变化。'],
    ['蜂箱', 90, '收获周围两格的薰衣草或向日葵时，每格积一份花蜜。全岛每五份酿成一罐。'],
    ['苹果树', 40, '每 3 小时结两颗苹果，成熟后保留。'],
    ['小路', 0, '相邻小路会自动连接。'],
    ['栅栏', 0, '沿相邻地块自动连接。'],
    ['花丛', 0, '种一簇绣球花。'],
    ['路灯', 12, '横竖相距 2 至 5 格的两盏灯会挂起灯串，入夜亮灯。'],
    ['木屋', 95, '增加一座带露台的海边小屋。'],
    ['玻璃温室', 145, '持续供水，周围八格播种时生长期缩短 25%。'],
    ['放养坪', 48, '全岛一块。鸡群可放养两小时或八小时，旁边有苹果树时放养多收一枚蛋。'],
    ['水渠', 8, '接通水源后，自动浇灌上下左右四格。'],
    ['花拱门', 28, '攀花木架与吊灯，可在庭院布置中转向。'],
    ['长椅', 18, '带靠垫的木椅，适合放在花架下。'],
];
const crafts = [
    ['风磨面粉', 8, [[1, 2]], 8],
    [
        '奶香面包',
        9,
        [
            [8, 2],
            [6, 1],
        ],
        18,
    ],
    ['慢熬番茄酱', 10, [[2, 2]], 12],
    [
        '薰衣草蜜',
        11,
        [
            [3, 1],
            [7, 1],
        ],
        30,
    ],
    [
        '金秋南瓜派',
        12,
        [
            [4, 1],
            [8, 1],
            [6, 1],
        ],
        40,
    ],
];
const projects = [
    [
        '溪畔田垄',
        85,
        [
            [0, 2],
            [1, 3],
        ],
        '南岸新增八格耕地。',
    ],
    [
        '海风烘焙坊',
        120,
        [
            [8, 1],
            [6, 1],
        ],
        '建造烘焙坊，开放面包和南瓜派。',
    ],
    [
        '林间集市',
        165,
        [
            [9, 1],
            [10, 1],
            [7, 1],
        ],
        '支起帆布摊位，所有直售价格提高 20%。',
    ],
    [
        '丰收灯节',
        220,
        [
            [12, 1],
            [11, 1],
            [13, 2],
        ],
        '挂起节庆彩旗与灯串，夜晚点亮海岸。',
    ],
];
const sheets = [
    [
        '小满的早饭',
        [
            [0, 2],
            [6, 1],
        ],
    ],
    ['磨坊新粮', [[1, 4]]],
    ['阿禾的香囊', [[3, 2]]],
    [
        '一筐夏天',
        [
            [2, 3],
            [0, 1],
        ],
    ],
    [
        '秋收餐桌',
        [
            [4, 2],
            [1, 1],
        ],
    ],
    [
        '夜班船餐',
        [
            [8, 1],
            [6, 2],
        ],
    ],
    [
        '花店的礼物',
        [
            [5, 2],
            [3, 1],
        ],
    ],
    [
        '港口杂货铺',
        [
            [10, 1],
            [13, 1],
        ],
    ],
    [
        '远洋野餐',
        [
            [9, 1],
            [11, 1],
        ],
    ],
];
function coords(n) {
    return onDeck(n) ? [deckX + (n % 16) + 0.5, deckZ + ((n - deckStart) >> 4) + 0.5] :
        [(n % 16) - 7.5, (n >> 4) - 5.5];
}
function cellName(n) {
    const row = (onDeck(n) ? n - deckStart : n) >> 4;
    return (onDeck(n) ? '台 ' : '') + String.fromCharCode(65 + (n % 16)) + (row + 1);
}
const bounds = [
    '................',
    '...ssssssssss...',
    '..sggggggggggs..',
    '.sggggggggggggs.',
    '.sggggggggggggs.',
    '.sggggggggggggs.',
    '.sggggggggggggs.',
    '.sggggggggggggs.',
    '.sggggggggggggs.',
    '..ssggggggggss..',
    '....ssssssss....',
    '................',
];
const tile = (n) => bounds[n >> 4]?.[n % 16],
    range = (n, k) => Math.max(Math.abs((n % 16) - (k % 16)), Math.abs((n >> 4) - (k >> 4)));
const fields = all.filter((n) => tile(n) === 'g' && n >> 4 >= 5 && n >> 4 <= 9);
const canUse = (n) => fields.includes(n) && (n >> 4 < 9 || farm.level > 0);
const farmNow = () => Date.now();
const layout = () => {
    const t = farmNow(),
        cells = {};
    const put = (id, list, age = 1) =>
        list.forEach(
            (n, i) =>
                (cells[n] = {
                    id,
                    at: t - MIN * minutes[id] * (age + i * 0.015),
                    time: MIN * minutes[id],
                    crop: true,
                }),
        );
    put(1, [82, 83, 84, 98, 99, 100, 114, 115, 116]);
    put(0, [85, 86, 101, 102], 0.96);
    put(2, [117, 118, 133, 134], 0.77);
    put(3, [88, 89, 104, 105, 120, 121]);
    put(4, [90, 91, 106, 107], 0.88);
    put(5, [92, 93, 108, 109]);
    for (const n of [87, 103, 119, 135, 136, 137, 138, 139]) {
        cells[n] = {b: 3};
    }
    cells[122] = {b: 1};
    cells[125] = {b: 2, at: t - 180 * MIN};
    cells[132] = {b: 0};
    return {
        v: 1,
        cells,
        coins: 108,
        level: 0,
        stock: [1, 3, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
        jobs: [],
        coop: t - 30 * MIN,
        fert: 2,
        orders: [0, 1, 2],
        deliveries: 0,
        history: {},
        quiz: {},
        last: 0,
        fieldBook: [],
        nectar: 0,
        express: 0,
        timber: 0,
        mail: [],
        claimed: [],
        pinned: null,
        shipments: {},
        hold: null,
    };
};
let farm = layout();
let sky,
    tool = 'hand',
    selected = -1,
    ledger = '',
    az = 0.23,
    el = 0.785,
    scale = 1,
    center = [0, 0],
    lens = null,
    sharedGL = null,
    drag = null,
    quiet = false,
    moveFrom = -1,
    undo = [];

const clockText = (t) =>
    new Date(t).toLocaleTimeString('zh-CN', {hour: '2-digit', minute: '2-digit', hour12: false});
const dayText = (t) =>
    new Date(t).toLocaleDateString('zh-CN', {month: 'long', day: 'numeric', weekday: 'short'});
const light = (t) => {
    const h = new Date(t).getHours();
    return h < 6 || h >= 20 ? 'night' : h < 8 || h >= 17 ? 'gold' : 'day';
};
const timeText = (ms) => {
    let m = Math.ceil(ms / MIN);
    return ms <= 0
        ? '已完成'
        : ms < MIN
          ? Math.ceil(ms / 1000) + ' 秒'
          : m >= 60
            ? Math.floor(m / 60) + ' 小时 ' + (m % 60 ? (m % 60) + ' 分' : '')
            : m + ' 分';
};
const by = (n, b) => fields.some((k) => farm.cells[k]?.b === b && range(n, k) <= (b === 1 ? 2 : 1));
const wet = (n, network) => directWater(n) || (network ?? waterNetwork()).watered.has(n);
const item = (n) => farm.cells[n];
const due = (c) => (c?.crop && c.at != null ? c.at + c.time : c?.b === 2 ? c.at + 180 * MIN : Infinity);
const finished = (c) => due(c) <= farmNow();
const growth = (c) =>
    c?.at == null ? 0 : Math.max(0, Math.min(1, (farmNow() - c.at) / (c.time || 180 * MIN)));
const today = (t) => {
    const d = new Date(t);
    return d.getFullYear() * 10000 + 100 * (d.getMonth() + 1) + d.getDate();
};
const price = (i, now = farmNow()) =>
    Math.round(value[i] * (i === today(now) % 6 ? 1.45 : 1) * (farm.level >= 3 ? 1.2 : 1));
const have = (need) => need.every(([i, q]) => farm.stock[i] >= q);
function pay(need) {
    need.forEach(([i, q]) => (farm.stock[i] -= q));
}
function save() {
    if (farm.nextCrop && !standingRow(farm.nextCrop).length) {
        delete farm.nextCrop;
    }
    sendToDesk('save', JSON.stringify(farm));
}
function track(s) {
    farm.fieldBook.unshift([farmNow(), s]);
    farm.fieldBook.length = Math.min(35, farm.fieldBook.length);
}
function remember() {
    undo.push(JSON.stringify(farm));
    if (undo.length > 24) {
        undo.shift();
    }
}
function syncWater() {
    const network = waterNetwork();
    const now = farmNow();
    for (const [k, c] of Object.entries(farm.cells)) {
        if (c.crop && c.at == null && wet(+k, network)) {
            c.at = now;
        }
    }
}
const nectarPerJar = 5;

function isFlower(plot) {
    const cell = item(plot);
    return cell?.crop && (cell.id === 3 || cell.id === 5);
}

function flowersInReach(hive) {
    const area = onDeck(hive) ? deckTiles : fields;
    return area.filter((plot) => range(plot, hive) <= 2 && isFlower(plot));
}

// 每个田块独立结算一次，覆盖重叠和施肥增产均不重复产蜜。
function cropYield(n) {
    const c = item(n);
    if (c.b === 2) {
        return {id: 13, amount: 2, nectar: 0};
    }
    const nectar = isFlower(n) && (onDeck(n) ? deckPollinated(n) : by(n, 1)) ? 1 : 0;
    return {id: c.id, amount: 1 + Number(c.rich || 0), nectar};
}

function gather(n) {
    return gatherAt(n, farmNow());
}

function gatherAt(n, now) {
    const c = item(n);
    if (due(c) > now) {
        return false;
    }
    const {id, amount, nectar} = cropYield(n);
    farm.stock[id] += amount;
    if (c.b === 2) {
        c.at = now;
        return true;
    }
    farm.nectar += nectar;
    if (farm.nectar === nectarPerJar) {
        farm.stock[7]++;
        farm.nectar = 0;
    }
    farm.history[n] = c.id;
    if (onDeck(n)) {
        harvestFlowers(n, c, now);
        return true;
    }
    if (c.id === 2 && (c.round || 0) < 2) {
        farm.cells[n] = {
            crop: true,
            id: 2,
            at: wet(n) ? now : null,
            time: 30 * MIN,
            round: (c.round || 0) + 1,
        };
    } else {
        delete farm.cells[n];
    }
    return true;
}
function gainLabel(before) {
    return farm.stock
        .map((n, i) => (n > before[i] ? cropNames[i] + ' +' + (n - before[i]) : ''))
        .filter(Boolean)
        .join('　');
}
function water(n, now = farmNow()) {
    const c = item(n);
    if (c?.crop && c.at == null) {
        c.at = now;
        return true;
    }
    return false;
}
function allowed(n) {
    if (onDeck(n)) {
        return deckActionAllowed(n);
    }
    if (!canUse(n)) {
        return false;
    }
    const c = item(n);
    if (tool === 'hand') {
        return true;
    }
    if (tool === 'water') {
        return c?.crop && c.at == null;
    }
    if (tool === 'compost') {
        return c?.crop && !finished(c) && !c.rich && farm.fert > 0;
    }
    if (tool === 'remove') {
        return c != null;
    }
    if (tool === 'move') {
        return !c && item(moveFrom)?.b != null && !item(moveFrom).crop;
    }
    if (tool.startsWith('s')) {
        return !c && farm.coins >= seedPrice[+tool.slice(1)];
    }
    if (tool.startsWith('b')) {
        const building = Number(tool.slice(1));
        if (building === canalId) {
            return false;
        }
        if (building === pastureId && pasture() != null) {
            return false;
        }
        return !c && farm.coins >= structures[building][1];
    }
    return false;
}
function fieldAction(n) {
    if (!allowed(n)) {
        return false;
    }
    if (tool === 'hand') {
        return gather(n);
    }
    if (tool === 'water') {
        return water(n);
    }
    if (tool === 'compost') {
        item(n).rich = true;
        farm.fert--;
        return true;
    }
    if (tool === 'remove') {
        const c = item(n);
        if (c.b === canalId && c.bridge) {
            farm.coins += Math.floor((canalCost + bridgeCost) * 0.65);
            farm.cells[n] = {b: 3};
            return true;
        }
        if (c.b != null) {
            farm.coins += Math.floor(structures[c.b][1] * 0.65);
        }
        delete farm.cells[n];
        return true;
    }
    if (tool === 'move') {
        farm.cells[n] = item(moveFrom);
        delete farm.cells[moveFrom];
        syncWater();
        moveFrom = -1;
        tool = 'hand';
        return true;
    }
    if (tool.startsWith('s')) {
        plantSeed(n, Number(tool.slice(1)), farmNow());
        return true;
    }
    if (tool.startsWith('b')) {
        const b = +tool.slice(1);
        farm.cells[n] = {b, at: farmNow()};
        farm.coins -= structures[b][1];
        if (b === 0 || b === 8) {
            syncWater();
        }
        return true;
    }
}
function takeOrder(k, express = availableTickets() > 0, combined = false) {
    const id = farm.orders[k],
        [name, req] = sheets[id];
    if (!have(req) || (express && !availableTickets())) {
        return false;
    }
    pay(req);
    const coins = orderValue(req, express);
    farm.coins += coins;
    if (express) {
        farm.express--;
    }
    if (farm.pinned === id) {
        farm.pinned = null;
    }
    farm.deliveries++;
    farm.fert += 1;
    let j = (id + 3) % sheets.length;
    while (farm.orders.includes(j)) {
        j = (j + 1) % sheets.length;
    }
    farm.orders[k] = j;
    if (farm.waybill) {
        farm.waybill.keys = farm.waybill.keys.filter((key) => key !== 'v' + id);
    }
    const bonus = express ? coins - orderValue(req, false) : 0;
    const extra = bonus ? ' · 顺风车多赚 ' + bonus : '';
    if (!combined) {
        rideReceipt([{name, bonus}], farmNow());
        if (express) {
            lens?.refreshTicket?.();
        }
        notify(name + '　+' + coins + ' 金币' + extra);
    }
    track(name + ' · +' + coins + ' 枚金币' + extra);
    return true;
}
function orderValue(requirements, express = availableTickets() > 0) {
    const goods = requirements.reduce((total, [id, quantity]) => total + quantity * value[id], 0);
    const normal = Math.ceil(goods * 1.65) + 4;
    return express ? normal + rideBonus(normal) : normal;
}
// 锁定的委托只影响整批出售，玩家仍可以单卖一份。
function surplus(id, reserve = farm.waybill ? kitchenDemand(farmNow()).need : null) {
    if (reserve) {
        return Math.max(0, farm.stock[id] - reserve[id]);
    }
    const request = sheets[farm.pinned]?.[1].find(([product]) => product === id);
    return Math.max(0, farm.stock[id] - (request?.[1] || 0) - cargoReserve(id, farmNow()));
}
function completeProject(useBox = Boolean(farm.timber)) {
    const p = projects[farm.level];
    if (!p || farm.coins < projectCost(p, useBox) || !have(p[2])) {
        return false;
    }
    farm.level++;
    pay(p[2]);
    farm.coins -= projectCost(p, useBox);
    if (useBox && farm.timber) {
        farm.timber--;
    }
    track(p[0] + '落成');
    if (farm.waybill) {
        farm.waybill.keys = farm.waybill.keys.filter((key) => key !== 'build' + (farm.level - 1));
    }
    if (farm.level === projects.length && farm.timber) {
        farm.coins += 40 * farm.timber;
        track('剩余建材折现 · +' + 40 * farm.timber + ' 枚金币');
        farm.timber = 0;
    }
    return true;
}

function trade(code) {
    const [cmd, arg] = code.split('/'),
        i = +arg,
        t = farmNow();
    if (cmd === 'pin') {
        farm.pinned = farm.pinned === i ? null : i;
    } else if (cmd === 'sell' || cmd === 'all') {
        const q = cmd === 'sell' ? 1 : surplus(i);
        if (!q || farm.stock[i] < q) {
            return;
        }
        farm.stock[i] -= q;
        farm.coins += q * price(i);
    } else if (cmd === 'order') {
        if (!takeOrder(i)) {
            return;
        }
    } else if (cmd === 'job') {
        if (!enqueue(i, t)) {
            return;
        }
    } else if (cmd === 'cancelJob') {
        if (!cancelPending(i, t)) {
            openPanel(ledger);
            return;
        }
        notify('已退还原料');
    } else if (cmd === 'collectReady') {
        if (!collectReady(t)) {
            return;
        }
    } else if (cmd === 'feed') {
        if (!feedFlock(i, t)) {
            return;
        }
    } else if (cmd === 'coop') {
        if (!collectNest(t)) {
            return;
        }
    } else if (cmd === 'project') {
        if (!completeProject()) {
            return;
        }
    } else if (cmd === 'relief') {
        if (farm.coins > 0) {
            return;
        }
        farm.coins = 1;
    } else {
        return;
    }
    undo = [];
    save();
    if (['project', 'feed', 'coop', 'job', 'cancelJob', 'collectReady'].includes(cmd)) {
        paintAll();
    } else {
        hud();
    }
    openPanel(ledger);
}
