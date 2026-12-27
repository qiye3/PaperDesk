const test = require('node:test');
const assert = require('node:assert/strict');
const farm = require('../src/shared/island-farm.js');
const picnic = require('../src/shared/island-picnic.js');
const now = Date.parse('2026-12-22T18:00:00+08:00');

function fixture() {
    const game = farm.create(now);
    game.level = 5;
    game.coins = 20;
    Object.assign(game.stock, {wheat: 8, flour: 1, carrot: 4});
    return game;
}

function act(game, task, data = {}, time = now) {
    return farm.act(game, {action: 'picnic', version: game.picnic.version, task, ...data}, time);
}

test('旧档首次送餐验证路径，连点、断路、无库存、切岛都不扣，移动不重复消费', () => {
    const game = fixture();
    delete game.picnic;
    delete game.stock.bread;
    farm.migrate(game);
    assert.equal(game.stock.bread, 0);
    const index = picnic.paths(game, farm)[3];
    const meal = {index, type: 'carrot', version: 0};
    assert.ok(act(game, 'meal', {...meal, index: 496}));
    assert.ok(act(game, 'meal', {...meal, type: 'breakfast'}));
    assert.equal(act(game, 'meal', meal), undefined);
    assert.ok(act(game, 'meal', meal));
    assert.equal(game.stock.carrot, 2);
    assert.equal(game.coins, 20);
    assert.equal(farm.current(game).cells[index].type, 'picnic');
    const second = picnic.paths(game, farm)[4];
    assert.ok(farm.act(game, {action: 'move', from: index, index: second}, now));
    assert.equal(act(game, 'move', {index: second}), undefined);
    assert.equal(farm.current(game).cells[index], undefined);
    assert.equal(game.stock.carrot, 2);
    assert.equal(game.coins, 16);
    assert.equal(act(game, 'store'), undefined);
    assert.equal(act(game, 'move', {index: second}), undefined);
    assert.equal(game.coins, 16);
    assert.equal(act(game, 'store'), undefined);
    const home = farm.current(game);
    for (const tile of [495, 497, 464, 528]) {
        home.cells[tile] = {type: 'fence'};
    }
    assert.deepEqual(picnic.paths(game, farm), []);
    assert.ok(act(game, 'meal', {type: 'carrot', index}));
    game.current = 1;
    game.islands.push(farm.newIsland());
    assert.ok(act(game, 'pin'));
    assert.equal(game.stock.wheat, 8);
    assert.equal(game.stock.carrot, 2);
});

test('收藏实物放在野餐布，替换及收起归还原件，保留解锁、已摆物和限定种子', () => {
    const game = fixture();
    const index = picnic.paths(game, farm)[3];
    const first = {date: '2026-12-01', kind: 'float', stock: 2};
    const other = {date: '2026-12-02', kind: 'apple', stock: 1};
    const seed = {date: '2026-12-03', kind: 'root', stock: 1};
    game.collection = [first, other, seed];
    assert.equal(act(game, 'give', {index, reward: first.date}), undefined);
    assert.equal(first.stock, 1);
    assert.ok(act(game, 'give', {index, reward: seed.date}));
    assert.equal(first.stock, 1);
    assert.equal(act(game, 'give', {index, reward: other.date}), undefined);
    assert.equal(first.stock, 2);
    assert.equal(other.stock, 0);
    assert.equal(game.picnic.gift, other.date);
    assert.equal(act(game, 'store'), undefined);
    assert.equal(other.stock, 1);
    assert.equal(game.collection.length, 3);
    assert.equal(game.picnic.gift, null);
    assert.equal(game.coins, 20);
});

test('收回的物品送给小禾再取回，保留最初位置和迁移费', () => {
    const game = fixture();
    const [index, other] = picnic.paths(game, farm);
    const item = {kind: 'apple', date: '2026-12-01', stock: 0};
    game.collection.push(item);
    const record = {id: 'tree', island: 0, from: other, object: {type: 'apple', reward: item.date}};
    game.storage.push(record);
    assert.equal(act(game, 'give', {index, reward: item.date}), undefined);
    assert.equal(game.storage.length, 0);
    const restored = JSON.parse(JSON.stringify(game));
    assert.equal(act(restored, 'return'), undefined);
    assert.deepEqual(restored.storage, [record]);
    assert.equal(restored.collection[0].stock, 0);
    assert.equal(farm.act(restored, {action: 'restore', id: 'tree', index: other}, now), undefined);
    assert.equal(restored.coins, 20);
});

test('烤炉只扣一份成本，离线不自动收取，不续烤，过期领取请求不消费新一炉', () => {
    const game = fixture();
    game.level = 4;
    assert.ok(act(game, 'install'));
    game.level = 5;
    assert.equal(act(game, 'install'), undefined);
    assert.ok(act(game, 'install'));
    assert.equal(game.coins, 8);
    assert.equal(game.ledger[0].amount, -12);
    assert.equal(act(game, 'bake', {type: 'biscuit'}), undefined);
    assert.ok(act(game, 'bake', {type: 'bread'}));
    assert.equal(game.stock.wheat, 2);
    const due = now + 7200000;
    assert.equal(game.picnic.batch.due, due);
    assert.ok(act(game, 'collect', {}, due - 1));
    const restored = JSON.parse(JSON.stringify(game));
    farm.migrate(restored);
    const later = due + 7 * 86400000;
    assert.equal(restored.stock.biscuit, 0);
    assert.equal(act(restored, 'collect', {}, later), undefined);
    assert.ok(act(restored, 'collect', {}, later));
    assert.equal(restored.stock.biscuit, 1);
    assert.equal(act(restored, 'bake', {type: 'bread'}, later), undefined);
    assert.equal(act(restored, 'collect', {}, later + 7200000), undefined);
    assert.equal(restored.stock.bread, 2);
    assert.equal(restored.stock.flour, 0);
    assert.equal(act(restored, 'pin'), undefined);
    assert.equal(act(restored, 'pin'), undefined);
    assert.equal(restored.stock.wheat, 1);
    assert.equal(restored.picnic.wheatPin, false);
});

test('烤时蔬和蜂蜜草莓解锁各自的野餐摆盘', () => {
    const game = fixture();
    Object.assign(game.stock, {tomato: 1, potato: 1, aubergine: 1, strawberry: 1, honey: 1});
    assert.equal(act(game, 'install'), undefined);
    assert.equal(act(game, 'bake', {type: 'roast'}), undefined);
    const due = game.picnic.batch.due;
    assert.equal(act(game, 'collect', {}, due), undefined);
    const index = picnic.paths(game, farm)[0];
    for (const type of ['roast', 'berryplate']) {
        assert.equal(act(game, 'meal', {type, index}, due), undefined);
        assert.ok(game.picnic.styles.includes(type));
    }
    for (const key of ['tomato', 'potato', 'aubergine', 'roast', 'honey', 'strawberry']) assert.equal(game.stock[key], 0);
});
