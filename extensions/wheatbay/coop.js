// 一个放养坪服务整群鸡。开饭时记下本轮耗时和收成，之后搬树或迁场只影响下一餐。
const pastureId = 9;
const rations = [
    {name: '一把麦粒', length: 30, cost: [[1, 1]], eggs: 2, compost: 0},
    {name: '萝卜拌麦', length: 120, cost: [[1, 1], [0, 1]], eggs: 3, compost: 1},
    {name: '南瓜夜粮', length: 480, cost: [[1, 2], [4, 1]], eggs: 6, compost: 2},
];

function pasture() {
    return fields.find((plot) => item(plot)?.b === pastureId);
}

function inOrchard(plot) {
    return plot != null && by(plot, 2);
}

function rationPlan(index) {
    const ration = rations[index];
    const plot = pasture();
    const shade = index > 0 && inOrchard(plot);
    return {
        index,
        shade,
        eggs: ration.eggs + Number(shade),
        compost: ration.compost,
        locked: index > 0 && plot == null,
    };
}

function feedFlock(index, now) {
    if (farm.coop || !rations[index]) {
        return false;
    }
    const ration = rations[index];
    const plan = rationPlan(index);
    if (plan.locked || !have(ration.cost)) {
        return false;
    }
    pay(ration.cost);
    farm.coop = {
        index, eggs: plan.eggs, compost: plan.compost, shade: plan.shade,
        done: now + ration.length * MIN,
    };
    track(ration.name + ' · ' + timeOfDay(farm.coop.done, now) + ' 收蛋');
    return true;
}

function nest(now) {
    if (!farm.coop) {
        return null;
    }
    // 旧存档只保存上次喂食的起点，沿用当时的半小时和两枚蛋。
    const batch = typeof farm.coop === 'number'
        ? {index: 0, done: farm.coop + 30 * MIN, eggs: 2, compost: 0, shade: false}
        : farm.coop;
    return {...batch, ready: now >= batch.done};
}

function collectNest(now, announce = true) {
    const batch = nest(now);
    if (!batch?.ready) {
        return false;
    }
    farm.stock[6] += batch.eggs;
    farm.fert += batch.compost;
    farm.coop = 0;
    if (announce) {
        const message = '鸡蛋 +' + batch.eggs + (batch.compost ? '　堆肥 +' + batch.compost : '');
        track(message);
        notify(message);
    }
    return true;
}

function coopQuestions(now) {
    const batch = nest(now) || rationPlan(pasture() == null ? 0 : 1);
    const {name, cost} = rations[batch.index];
    const label = cost.map(([id, qty]) => `${cropNames[id]} ${qty} 份，每份 ${price(id, now)} 枚`);
    const feed = cost.reduce((sum, [id, qty]) => sum + qty * price(id, now), 0);
    const formula = cost.map(([id, qty]) => `${qty} × ${price(id, now)}`);
    const egg = price(6, now);
    const tree = structures[2][1];
    return [
        [
            `「${name}」用${label.join('，')}。这些原料共值多少金币？`,
            feed,
            formula.join(' + '),
            {title: '饲料成本', product: 1, unit: '枚'},
        ],
        [
            `这餐收 ${batch.eggs} 枚蛋，每枚卖 ${egg} 金币。扣除饲料的 ${feed} 金币，净得多少？`,
            batch.eggs * egg - feed,
            `${batch.eggs} × ${egg} − ${feed}`,
            {title: '卖蛋收入', product: 6, unit: '枚'},
        ],
        [
            `种一棵苹果树花 ${tree} 金币。树荫下每次放养多收一枚蛋，值 ${egg} 金币。只算多收的蛋，至少放养几次能回本？`,
            Math.ceil(tree / egg),
            `⌈${tree} ÷ ${egg}⌉`,
            {title: '果树回本', product: 13, unit: '次'},
        ],
    ];
}
