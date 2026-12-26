const test = require('node:test');
const assert = require('node:assert/strict');
const farm = require('../src/shared/island-farm.js');
const {development, budget} = require('../scripts/wheatbay-economy.cjs');

test('同一套四岛价格下，首周预算、现金及自备建材上限可复算', () => {
    assert.equal(budget(2).week, 112);
    assert.equal(budget(2).firstPlotWithOven, 9);
    assert.equal(budget(2).openingFees, 90);
    assert.deepEqual(development(false), {coins: 21600, plank: 0, brick: 0});
    assert.deepEqual(development(true), {coins: 8720, plank: 270, brick: 270});
});

test('首块不折价，后续自备建材时核对地块、报价和库存，失败不扣款', () => {
    const game = farm.create(0);
    game.coins = 180;
    Object.assign(game.stock, {plank: 2, brick: 2});
    const unlock = options => farm.act(game, {action: 'unlock', island: 0, index: 1, supply: true, cost: 60, ...options}, 1);
    assert.ok(unlock());
    assert.equal(unlock({index: 2, supply: false, cost: 120}), undefined);
    assert.equal(game.coins, 60);
    assert.ok(unlock({island: 1}));
    assert.ok(unlock({cost: 59}));
    game.stock.brick = 1;
    assert.ok(unlock());
    assert.equal(game.coins, 60);
    assert.equal(game.stock.plank, 2);
    game.stock.brick++;
    assert.equal(unlock(), undefined);
    assert.ok(unlock());
    assert.equal(game.coins, 0);
    assert.equal(game.stock.plank + game.stock.brick, 0);
    assert.equal(game.ledger[1].amount, -60);
});

test('首岛达到 7 级就能用本地产的小麦建鸡舍，不再依赖风车湾', () => {
    const game = farm.create(0);
    game.level = 7;
    game.coins = 24;
    game.stock.wheat = 6;
    assert.equal(farm.act(game, {action: 'place', index: 558, type: 'coop'}, 1), undefined);
    assert.equal(game.coins + game.stock.wheat, 0);
    assert.equal(farm.current(game).cells[558].type, 'coop');
});
