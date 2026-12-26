const test = require('node:test');
const assert = require('node:assert/strict');
const farm = require('../src/shared/island-farm.js');
const now = Date.parse('2026-12-25T17:00:00+08:00');

function plan(game, task, options = {}) {
    return farm.act(game, {action: 'project', island: game.current, task, ...options}, now);
}
function restore(game) {
    const result = JSON.parse(JSON.stringify(game));
    farm.migrate(result);
    return result;
}

test('零余额、等级和开岛资格不足时可留计划，重启、切岛、挪动、隐藏均不预扣', () => {
    const game = farm.create(now);
    const port = farm.current(game);
    const wind = {type: 'mill', index: 558};
    assert.ok(plan(game, 'save', {...wind, index: 0}));
    assert.ok(plan(game, 'save', {...wind, index: 496}));
    assert.ok(plan(game, 'save', {...wind, type: 'carrot'}));
    assert.equal(plan(game, 'save', wind), undefined);
    assert.ok(plan(game, 'save', wind));
    const [first] = port.plans;
    assert.equal(farm.projectStatus(game, first).lock.island, 1);
    assert.equal(port.cells[558], undefined);
    assert.ok(plan(game, 'build', {...first, cost: 36}));
    const loaded = restore(game);
    loaded.islands.push(farm.newIsland());
    loaded.current = 1;
    assert.ok(plan(loaded, 'move', {...first, island: 0, index: 559}));
    loaded.current = 0;
    assert.equal(plan(loaded, 'move', {...first, index: 559}), undefined);
    assert.ok(plan(loaded, 'cancel', first));
    const [moved] = farm.current(loaded).plans;
    assert.equal(moved.index, 559);
    assert.equal(plan(loaded, 'hide', moved), undefined);
    assert.equal(moved.hidden, true);
    assert.equal(plan(loaded, 'cancel', moved), undefined);
    assert.deepEqual(farm.current(loaded).plans, []);
    assert.deepEqual(loaded.ledger, []);
    assert.equal(loaded.coins, 0);
});

test('未动工计划不锁地，后来种菜或铺水面不能覆盖，换位置后只建一次', () => {
    const game = farm.create(now);
    game.level = 5;
    game.stock.wheat = 8;
    game.coins = 25;
    plan(game, 'save', {type: 'lamp', index: 558});
    const [project] = farm.current(game).plans;
    const build = () => plan(game, 'build', {...project, cost: 12});
    farm.act(game, {action: 'place', type: 'carrot', index: 558}, now);
    assert.equal(farm.projectStatus(game, project).occupied, true);
    assert.ok(build());
    assert.equal(farm.current(game).cells[558].type, 'carrot');
    assert.equal(plan(game, 'move', {...project, index: 559}), undefined);
    farm.current(game).ground[559] = 'water';
    assert.ok(build());
    assert.equal(plan(game, 'move', {...project, index: 560}), undefined);
    assert.ok(plan(game, 'build', {...project, cost: 11}));
    assert.equal(build(), undefined);
    assert.ok(build());
    assert.equal(game.stock.wheat, 4);
    assert.equal(game.coins, 12);
    assert.equal(game.ledger.length, 2);
    assert.equal(farm.current(game).cells[560].type, 'lamp');
});

test('两个计划竞争建材，确认时按当前余额和多种材料核对，未成功计划原样保留', () => {
    const game = farm.create(now);
    game.level = 14;
    Object.assign(game.stock, {plank: 3, cloth: 2, blanket: 1});
    game.coins = 7;
    plan(game, 'save', {type: 'swing', index: 558});
    plan(game, 'save', {type: 'seat', index: 559});
    const [swing, seat] = farm.current(game).plans;
    const before = structuredClone(game.stock);
    assert.ok(plan(game, 'build', {...swing, cost: 8}));
    assert.deepEqual(game.stock, before);
    game.coins = 20;
    assert.equal(plan(game, 'build', {...seat, cost: 4}), undefined);
    assert.deepEqual(farm.projectStatus(game, swing).missing, {plank: 2});
    assert.ok(plan(game, 'build', {...swing, cost: 8}));
    assert.equal(game.coins, 16);
    assert.equal(game.stock.cloth, 2);
    assert.deepEqual(restore(game).islands[0].plans, [swing]);
});
