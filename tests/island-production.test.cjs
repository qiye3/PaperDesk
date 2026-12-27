const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const farm = require('../src/shared/island-farm.js');
const items = require('../src/shared/island-items.js');
const production = require('../src/shared/island-production.js');
const now = Date.parse('2026-12-26T22:45:00+08:00');
const hour = 3600000;

function fixture(type) {
    const game = farm.create(now);
    game.coins = 100;
    game.level = 40;
    Object.assign(game.stock, {wheat: 12, flour: 5, egg: 3, bloom: 4});
    if (type) farm.current(game).cells[558] = {type};
    return game;
}

test('同产物的动物入口按品种定位，只有另一品种时不误跳', () => {
    const game = fixture('mallard');
    farm.current(game).cells[559] = {type: 'quail'};
    const context = {game, farm, items, IslandProduction: production, document: {getElementById: () => ({})}};
    const path = require.resolve('../extensions/wheatbay/projects.js');
    vm.runInNewContext(fs.readFileSync(path, 'utf8'), context);
    assert.equal(context.sourceCells('egg', 'mallard')[0].index, 558);
    assert.equal(context.sourceCells('egg', 'quail')[0].index, 559);
    delete farm.current(game).cells[559];
    assert.equal(context.sourceCells('egg', 'quail').length, 0);
    assert.equal(context.sourceCells('egg').length, 1);
});

test('风车湾开通后可加烤盘，双份同批出炉，升级和开工都不能重复扣', () => {
    const game = fixture();
    game.picnic.oven = true;
    const run = (task, args = {}, time = now) =>
        farm.act(game, {action: 'picnic', task, version: game.picnic.version, ...args}, time);
    assert.ok(run('upgrade'));
    game.islands.push(farm.newIsland());
    assert.ok(run('bake', {type: 'bread', units: 2}));
    assert.equal(run('upgrade'), undefined);
    assert.ok(run('upgrade'));
    assert.equal(game.stock.flour, 2);
    assert.equal(game.stock.wheat, 10);
    assert.ok(run('bake', {type: 'bread', units: 3}));
    assert.equal(run('bake', {type: 'bread', units: 2}), undefined);
    assert.equal(game.picnic.batch.due, now + 2 * hour);
    assert.equal(game.stock.flour, 0);
    assert.ok(run('collect', {}, now + hour));
    assert.equal(run('collect', {}, now + 2 * hour), undefined);
    assert.equal(game.stock.bread, 4);
    assert.equal(game.coins, 100);
});

test('单份、双份、错岛、在制升级、收起重放和旧批次', () => {
    const game = fixture('mill');
    const upgrade = {action: 'upgrade', index: 558, type: 'mill', island: 0};
    const start = {...upgrade, action: 'produce', expectedDue: null, units: 2};
    assert.ok(farm.act(game, start, now));
    assert.equal(farm.act(game, {...start, units: 1}, now), undefined);
    assert.ok(farm.act(game, upgrade, now));
    const cell = farm.current(game).cells[558];
    delete cell.batch;
    assert.equal(farm.act(game, {...start, expectedDue: cell.due}, cell.due), undefined);
    assert.ok(farm.act(game, {...upgrade, island: 1}, now));
    assert.equal(farm.act(game, upgrade, now), undefined);
    assert.ok(farm.act(game, upgrade, now));
    assert.equal(game.stock.flour, 4);
    assert.equal(farm.act(game, start, now), undefined);
    assert.ok(farm.act(game, start, now));
    assert.equal(game.stock.wheat, 2);
    assert.equal(cell.due, now + 2 * hour);
    const restored = JSON.parse(JSON.stringify(game));
    farm.migrate(restored);
    assert.equal(farm.act(restored, {...start, expectedDue: cell.due}, now + 168 * hour), undefined);
    assert.equal(restored.stock.flour, 6);
    assert.equal(farm.act(restored, {action: 'store', index: 558}, now), undefined);
    restored.islands.push(farm.newIsland());
    restored.current = 1;
    assert.equal(farm.act(restored, {action: 'restore', index: 558, id: restored.storage[0].id}, now), undefined);
    assert.equal(production.capacity(farm.current(restored).cells[558]), 2);
});

test('限定设施保持定稿，滴灌只影响新播作物，不叠加，不短于一小时', () => {
    const game = fixture('glass');
    const cells = farm.current(game).cells;
    cells[558].reward = '2026-12-01';
    const action = {action: 'upgrade', index: 558, type: 'glass', island: 0};
    assert.ok(farm.act(game, action, now));
    delete cells[558].reward;
    assert.equal(farm.act(game, {action: 'place', type: 'wheat', index: 559}, now), undefined);
    assert.equal(farm.act(game, action, now), undefined);
    assert.equal(cells[559].due, now + 225 * 60000);
    assert.equal(farm.growingMinutes(cells, 557, 'wheat'), 180);
    assert.equal(farm.growingMinutes(cells, 557, 'carrot'), 60);
    assert.equal(farm.growingMinutes(cells, 556, 'wheat'), items.minutes.wheat);
});

function farmDay(game) {
    let time = now;
    function act(action, index, extra = {}) {
        const result = farm.act(game, {action, index, island: game.current, ...extra}, time);
        assert.equal(result, undefined, [action, index, extra.type, result].join(' '));
    }
    function build(index, type) {
        act('place', index, {type});
    }
    function harvest(index) {
        const cell = farm.current(game).cells[index];
        assert.ok(cell.due);
        time = Math.max(time, cell.due);
        act('produce', index, {expectedDue: cell.due});
    }
    function process(index, output, cost = 0) {
        act('produce', index, {output, expectedDue: null, cost});
        harvest(index);
    }
    function grow(type, count) {
        for (let i = 0; i < count; i++) build(640 + 12 + i, type);
        for (let i = 0; i < count; i++) harvest(640 + 12 + i);
    }
    return {act, build, harvest, process, grow};
}

test('从零库存到采石、烧砖、自备材料扩地，金币不足或报价过期时不扣费', () => {
    const game = farm.create(now);
    game.level = 8;
    game.coins = 360;
    const day = farmDay(game);
    day.grow('log', 3);
    assert.equal(game.stock.log, 6);
    day.build(554, 'sawmill');
    day.process(554, 'plank');
    day.build(555, 'quarry');
    const start = {action: 'produce', index: 555, expectedDue: null, output: 'stone', cost: 0};
    assert.ok(farm.act(game, start, now));
    assert.equal(game.coins, 324);
    day.process(555, 'stone', 1);
    assert.equal(game.ledger.at(-1).amount, -1);
    day.build(556, 'kiln');
    day.process(555, 'stone', 1);
    day.process(556, 'brick');
    day.process(554, 'plank');
    assert.equal(game.stock.brick, 2);
    day.act('unlock', 2);
    day.act('unlock', 1, {supply: true, cost: 60});
    assert.equal(game.stock.plank + game.stock.brick, 0);
    assert.equal(game.coins, 130);
    assert.equal(game.xp, 0);
});

test('同一份饲料不重复使用，织毯后能造椅子，收回、原位还原不重新扣料', () => {
    const game = fixture();
    game.stock.plank = 9;
    game.coins = 180;
    const day = farmDay(game);
    day.grow('corn', 2);
    day.build(554, 'grinder');
    day.process(554, 'feed');
    day.build(555, 'pen');
    day.build(556, 'cowshed');
    day.process(555, 'wool');
    assert.ok(farm.act(game, {action: 'produce', index: 556}, now));
    day.process(554, 'feed');
    day.process(556, 'milk');
    day.grow('cotton', 2);
    day.build(557, 'loom');
    assert.ok(farm.act(game, {action: 'produce', index: 557, output: 'blanket'}, now));
    assert.equal(game.stock.wool, 2);
    day.process(557, 'cloth');
    day.process(557, 'blanket');
    day.build(558, 'seat');
    assert.equal(game.stock.plank + game.stock.blanket, 0);
    const money = game.coins;
    day.act('store', 558);
    day.act('restore', 558, {id: game.storage[0].id});
    assert.equal(game.coins, money);
    assert.equal(game.stock.milk, 2);
});

test('果树不重复采摘，长时间离线只留一批果实，重新安放保留果期，收藏苹果树保持原效果', () => {
    const game = fixture();
    const day = farmDay(game);
    game.stock.carrot = 4;
    day.build(558, 'citrus');
    const tree = farm.current(game).cells[558];
    const expectedDue = tree.due;
    assert.equal(expectedDue, now + 12 * hour);
    const later = now + 7 * 24 * hour;
    const pick = {action: 'produce', index: 558, expectedDue};
    assert.equal(farm.act(game, pick, later), undefined);
    assert.ok(farm.act(game, pick, later));
    assert.equal(tree.due, later + 12 * hour);
    assert.equal(game.stock.orange, 2);
    day.act('store', 558);
    day.act('restore', 558, {id: game.storage[0].id});
    assert.equal(farm.current(game).cells[558].due, tree.due);
    assert.equal(farm.extraYield(farm.current(game).cells, [559], 'wheat'), 0);
    farm.current(game).cells[560] = {type: 'apple'};
    assert.equal(farm.extraYield(farm.current(game).cells, [559], 'wheat'), 1);
});

test('蔗糖、葵花籽油和奶酪都有餐食去向，早期配方不提前解锁', () => {
    const game = fixture();
    const day = farmDay(game);
    game.coins = 180;
    Object.assign(game.stock, {brick: 5, orange: 3, milk: 2, bread: 1});
    day.build(554, 'dairy');
    day.process(554, 'cheese');
    day.grow('cane', 2);
    day.build(555, 'press');
    day.process(555, 'sugar');
    assert.equal(production.quote(game, {type: 'press'}, 'oil'), null);
    game.islands.push(farm.newIsland(), farm.newIsland());
    day.process(555, 'oil');
    game.picnic.oven = true;
    const picnic = (task, type, time) => {
        const req = {action: 'picnic', task, type, version: game.picnic.version, index: 527};
        assert.equal(farm.act(game, req, time), undefined);
    };
    for (const type of ['jam', 'omelet']) {
        picnic('bake', type, now);
        picnic('collect', type, now + 2 * hour);
    }
    for (const type of ['cheese', 'jam', 'omelet']) picnic('meal', type, now + 3 * hour);
    assert.equal(game.stock.orange + game.stock.jam + game.stock.bread + game.stock.cheese, 0);
    assert.equal(game.stock.omelet, 1);
});

test('跨版本迁移保留旧物产和原址，新物产从零开始，每一份库存都有来源和用途', () => {
    const game = fixture('mill');
    const old = {carrot: 2, wheat: 4, bloom: 17, flour: 1, egg: 2, bread: 1, biscuit: 2};
    game.stock = {...old};
    farm.migrate(game);
    for (const type of Object.keys(items.stock)) {
        assert.equal(game.stock[type], old[type] || 0);
        const row = items.directory.entries['stock.' + type];
        assert.ok(row.links.some(link => link.label === '来源'), type);
    }
    assert.equal(farm.current(game).cells[558].type, 'mill');
});

test('一键收取成熟作物与果树，保留未成熟作物、工坊成品和果树', () => {
    const game = fixture();
    game.stock.carrot = 4;
    const day = farmDay(game);
    day.build(554, 'carrot');
    day.build(555, 'citrus');
    day.build(556, 'coop');
    day.act('produce', 556);
    const later = now + 24 * hour;
    farm.act(game, {action: 'place', index: 557, type: 'wheat'}, later);
    assert.deepEqual(farm.ripeCrops(game, later), [554, 555]);
    const collect = {action: 'harvestCrops', island: 0};
    assert.equal(farm.act(game, collect, later), undefined);
    assert.ok(farm.act(game, collect, later));
    assert.equal(game.stock.carrot, 1);
    assert.equal(game.stock.orange, 2);
    assert.equal(farm.current(game).cells[555].due, later + 12 * hour);
    assert.ok(farm.current(game).cells[556].due < later);
    assert.equal(farm.current(game).cells[557].type, 'wheat');
});

test('仓库优先原位，区分普通设施与升级设施，另有新库存时不收移位费', () => {
    const game = fixture();
    game.storage = [
        {id: 'I', island: 0, from: 558, object: {type: 'mill'}},
        {id: 'II', island: 0, from: 559, object: {type: 'mill', upgraded: true}},
        {id: 'III', island: 0, from: 560, object: {type: 'mill', upgraded: true}},
    ];
    assert.equal(farm.placementFor(game, 'II', 560).price, 0);
    assert.equal(farm.placementFor(game, 'II', 560).record.id, 'III');
    assert.equal(farm.placementFor(game, 'II', 558).price, 24);
    const item = {kind: 'lamp', date: '2026-12-26', stock: 1};
    game.collection.push(item);
    game.storage.push({id: 'lamp', island: 0, from: 561, object: {type: 'lamp', reward: item.date}});
    assert.equal(farm.placementFor(game, 'lamp', 561).record.id, 'lamp');
    assert.equal(farm.placementFor(game, 'lamp', 562).record, null);
    assert.equal(farm.placementFor(game, 'lamp', 562).price, 0);
});

test('未解锁的野餐即使库存齐全也不扣食物', () => {
    const game = fixture();
    game.level = 8;
    Object.assign(game.stock, {bread: 1, jam: 1, omelet: 1});
    for (const type of ['jam', 'omelet']) {
        const before = structuredClone(game.picnic);
        const req = {action: 'picnic', task: 'meal', type, version: game.picnic.version, index: 527};
        assert.match(farm.act(game, req, now), /尚未解锁/);
        assert.equal(game.stock[type], 1);
        assert.deepEqual(game.picnic, before);
    }
});

test('新动物按图鉴中的饲料安放并生产，旧库存迁移和读档不重复结算', () => {
    for (const [kind, [, , level, food, product, count]] of Object.entries(items.animals)) {
        const game = farm.create(now);
        game.coins = 120;
        game.level = level - 1;
        delete game.stock[food];
        delete game.stock[product];
        farm.migrate(game);
        assert.equal(game.stock[food], 0);
        assert.ok(farm.lock(game, kind));
        game.level++;
        assert.equal(items.directory.entries['base.' + kind].chapter, '动物');
        const day = farmDay(game);
        day.grow(food, 2);
        day.build(554, kind);
        const start = {action: 'produce', index: 554, island: 0, expectedDue: null, output: product};
        const time = now + 86400000;
        assert.equal(farm.act(game, start, time), undefined);
        assert.equal(game.stock[food], 0);
        const saved = structuredClone(game);
        farm.migrate(saved);
        const due = farm.current(saved).cells[554].due;
        const collect = {...start, expectedDue: due};
        assert.ok(farm.act(saved, collect, due - 1));
        assert.equal(farm.act(saved, collect, due), undefined);
        assert.ok(farm.act(saved, collect, due));
        assert.equal(saved.stock[product], count);
    }
});
