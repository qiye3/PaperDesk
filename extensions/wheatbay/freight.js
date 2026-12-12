// 每张货单三档货物，固定一天，不随农场升级或开关页面重新抽取。
const routes = [
    {
        name: '灯塔值班室',
        note: '守灯人想给夜班留一顿热饭。',
        loads: [
            [
                [1, 3],
                [0, 2],
            ],
            [
                [8, 2],
                [6, 2],
            ],
            [
                [9, 2],
                [10, 1],
                [13, 2],
            ],
        ],
    },
    {
        name: '白桦岬花房',
        note: '花房新开了一间临海的茶室。',
        loads: [
            [
                [3, 2],
                [0, 1],
            ],
            [
                [11, 1],
                [5, 2],
            ],
            [
                [9, 1],
                [11, 2],
                [3, 3],
            ],
        ],
    },
    {
        name: '风车湾旅店',
        note: '一群骑行的客人明早出发。',
        loads: [
            [
                [13, 2],
                [1, 2],
            ],
            [
                [10, 2],
                [0, 3],
            ],
            [
                [12, 1],
                [9, 1],
                [2, 4],
            ],
        ],
    },
    {
        name: '修船厂食堂',
        note: '船匠们忙着给渔船重新刷漆。',
        loads: [
            [
                [0, 3],
                [6, 1],
            ],
            [
                [8, 2],
                [2, 3],
            ],
            [
                [9, 2],
                [10, 2],
                [6, 1],
            ],
        ],
    },
    {
        name: '月牙滩野餐会',
        note: '有人在沙滩上支起了长桌。',
        loads: [
            [
                [1, 4],
                [3, 1],
            ],
            [
                [8, 1],
                [11, 1],
                [13, 2],
            ],
            [
                [12, 2],
                [11, 1],
                [5, 2],
            ],
        ],
    },
    {
        name: '纸帆港早市',
        note: '赶早市的摊主来订一船鲜货。',
        loads: [
            [
                [2, 2],
                [0, 2],
            ],
            [
                [10, 1],
                [8, 1],
                [13, 2],
            ],
            [
                [12, 1],
                [9, 2],
                [4, 1],
            ],
        ],
    },
];
const loadNames = ['随船小包', '补给箱', '整船货'];
let manifestTab = 0;
let manifestDay = 0;

function routeFor(now) {
    const date = new Date(now);
    // 取本地年月日计算日序，夏令时切换不影响轮换。
    const midnight = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    const days = (midnight - Date.UTC(2026, 11, 12)) / 86400000;
    return routes[((days % routes.length) + routes.length) % routes.length];
}

function shipment(now) {
    return farm.shipments[today(now)];
}

function visitedPorts() {
    return new Set(Object.values(farm.shipments).map((receipt) => receipt.port));
}

function currentLoad(now) {
    if (manifestDay !== today(now)) {
        manifestDay = today(now);
        manifestTab = farm.hold?.day === manifestDay ? farm.hold.tier : 0;
    }
    return routeFor(now).loads[manifestTab];
}

function cargoReserve(product, now) {
    if (farm.hold?.day !== today(now)) {
        return 0;
    }
    const goods = routeFor(now).loads[farm.hold.tier];
    return goods.find(([id]) => id === product)?.[1] ?? 0;
}

function cargoPrice(goods, express, now = farmNow()) {
    const direct = goods.reduce((sum, [product, count]) => sum + price(product, now) * count, 0);
    const normal = Math.ceil((direct * 14) / 10) + 8;
    return express ? normal + rideBonus(normal) : normal;
}

function sendCargo(day, tier, express, now, combined = false) {
    // 即使在午夜点下旧页面上的按钮，也不能按次日清单扣货。
    if (day !== today(now) || shipment(now) || (express && !availableTickets())) {
        return false;
    }
    const route = routeFor(now);
    const goods = route.loads[tier];
    if (!have(goods)) {
        return false;
    }
    const coins = cargoPrice(goods, express, now);
    pay(goods);
    if (express) {
        farm.express--;
    }
    farm.coins += coins;
    const bonus = express ? coins - cargoPrice(goods, false, now) : 0;
    farm.shipments[day] = {at: now, port: route.name, tier, coins, express, bonus};
    if (!combined) {
        rideReceipt([{name: route.name, tier, bonus}], now);
    }
    farm.hold = null;
    const extra = bonus ? ' · 顺风车多赚 ' + bonus : '';
    track(route.name + ' · ' + loadNames[tier] + ' +' + coins + ' 枚金币' + extra);
    return true;
}

// 单独核对仓库、工坊待取和已排产，避免把同一批货重复加入队列。
function cargoItem(product, required, now) {
    const recipe = crafts.findIndex(([, output]) => output === product);
    const inStock = farm.stock[product];
    const missing = Math.max(0, required - inStock);
    const work = farm.jobs.filter((job) => job.i === recipe).sort((a, b) => a.done - b.done);
    const ready = work.filter((job) => job.done <= now).length;
    const short = Math.max(0, missing - work.length);
    const inProgress = work.slice(0, missing).filter((job) => job.done > now);
    return {
        recipe,
        inStock,
        missing,
        short,
        ready: Math.min(ready, missing),
        working: inProgress.length,
        finish: inProgress.at(-1)?.done,
    };
}

function prepareCargo(product, now) {
    const requirement = currentLoad(now).find(([id]) => id === product);
    if (!requirement || shipment(now)) {
        return false;
    }
    const {recipe, short} = cargoItem(product, requirement[1], now);
    return short > 0 && recipe >= 0 && enqueue(recipe, now);
}

function freightQuestions(now) {
    const goods = currentLoad(now);
    const [product, count] = goods[0];
    const direct = goods.reduce((sum, [id, qty]) => sum + price(id, now) * qty, 0);
    const formula = goods.map(([id, qty]) => qty + ' × ' + price(id, now)).join(' + ');
    const items = goods.map(([id, qty]) => `${cropNames[id]} ${qty} 份，每份 ${price(id, now)} 枚`);
    const normal = cargoPrice(goods, false, now);
    const bonus = cargoPrice(goods, true, now);
    return [
        [
            `${cropNames[product]}每份卖 ${price(product, now)} 枚。这单要 ${count} 份，值多少枚？`,
            price(product, now) * count,
            `${price(product, now)} × ${count}`,
            {title: '第一件货', product, unit: '枚'},
        ],
        [
            `${items.join('，')}。整单在集市能卖多少枚？`,
            direct,
            formula,
            {title: '集市估价', product, unit: '枚'},
        ],
        [
            `船主出价 ${normal} 枚。假设使用顺风车加价 50%，不足一枚向上取整，比集市的 ${direct} 枚多赚多少？`,
            bonus - direct,
            `⌈${normal} × 1.5⌉ − ${direct}`,
            {title: '顺风车', product, unit: '枚'},
        ],
    ];
}
