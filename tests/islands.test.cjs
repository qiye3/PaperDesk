const test = require('node:test');
const assert = require('node:assert/strict');
const farm = require('../src/shared/island-farm.js');
const study = require('../src/shared/island-study.js');
const items = require('../src/shared/island-items.js');
const corrections = require('../src/shared/corrections.js');
const designer = require('../src/main/island-item.cjs');

const now = Date.parse('2026-12-12T10:00:00');
function setup() {
    const state = {
        papers: [],
        attempts: [],
        questions: [
            {id: 'river', level: 3, minutes: 15, score: 10},
            {id: 'rain', level: 3, minutes: 30, score: 20},
        ],
    };
    const game = farm.create(now);
    study.refresh(game, state, now);
    const attempt = {
        id: 'exam',
        stage: 'done',
        start: now + 1000,
        minutes: 30,
        questions: state.questions,
        answers: ['a', 'b'],
        training: {kind: 'rush', islandId: game.challenge.id},
        questionGrades: {river: {score: 5}, rain: {score: 20}},
    };
    state.attempts.push(attempt);
    return {game, state, attempt};
}
function play() {
    const game = farm.create(now);
    game.pass = true;
    farm.act(game, {action: 'enter'}, now);
    return game;
}
test('两道原题限时计分，速练、跳过主问题和未评分不能开岛', () => {
    const {game, state, attempt} = setup();
    assert.equal(game.challenge.minutes, 30);
    attempt.training.kind = 'calc';
    study.refresh(game, state, now + 5000);
    assert.equal(game.pass, false);
    assert.equal(game.xp, 0);
    attempt.training.kind = 'rush';
    attempt.questionGrades.river.score = 10;
    attempt.questionGrades.rain.score = 8;
    study.refresh(game, state, now + 6000);
    assert.deepEqual(game.lastResult.scores, [50, 20]);
    assert.equal(game.pass, false);
    assert.equal(game.coins, 0);
    attempt.questionGrades.rain.score = null;
    study.refresh(game, state, now + 7000);
    assert.equal(game.lastResult.pending, true);
    attempt.questionGrades.rain.score = 20;
    attempt.answers[1] = '';
    study.refresh(game, state, now + 8000);
    assert.equal(game.pass, false);
});
test('新题得经验，完成失分题订正另给金币，重复写入、读档和速练不能再领', () => {
    const {game, state, attempt} = setup();
    study.refresh(game, state, now + 2000);
    assert.equal(game.xp, 30);
    assert.equal(game.level, 2);
    assert.equal(game.pass, true);
    assert.equal(game.collection.length, 1);
    assert.equal(game.coins, 0);
    const source = corrections.source(state, attempt, attempt.questions[0]);
    const note = corrections.save(state, source, '   ', true, new Date(now + 3000).toISOString());
    study.refresh(game, state, now + 4000);
    assert.equal(game.coins, 0);
    note.content = '漏掉边界，补充正确推导';
    study.refresh(game, state, now + 5000);
    study.refresh(game, state, now + 6000);
    assert.equal(game.coins, 6);
    assert.equal(game.xp, 30);
    const later = {...attempt, minutes: 30, start: now + 31 * 86400000};
    assert.equal(study.payable(game, 'river', attempt), false);
    assert.equal(study.payable(game, 'river', {...later, practice: true}), false);
    assert.equal(study.payable(game, 'river', later), true);
    assert.equal(game.collection.length, 1);
    assert.equal(farm.act(game, {action: 'enter'}, now + 7000), undefined);
    study.refresh(game, state, now + 308000);
    assert.equal(game.pass, false);
    assert.equal(game.challenge, null);
});
test('开岛资格和金币分开，不能跳岛、重复开岛或继承其他岛的土地', () => {
    const {game, state, attempt} = setup();
    game.xp = 180;
    game.level = 5;
    game.challenge = null;
    study.refresh(game, state, now);
    attempt.training.islandId = game.challenge.id;
    study.refresh(game, state, now + 2000);
    assert.equal(game.qualified, 1);
    assert.equal(game.islands.length, 1);
    farm.act(game, {action: 'enter'}, now + 2001);
    const act = (action, index) => farm.act(game, {action, index}, now + 3000);
    game.coins = 359;
    assert.ok(act('buy', 2));
    assert.ok(act('unlock', 2));
    assert.equal(act('unlock', 1), undefined);
    assert.ok(act('buy', 1));
    assert.equal(game.coins, 239);
    game.coins = 420;
    assert.equal(act('buy', 1), undefined);
    assert.ok(act('buy', 1));
    assert.equal(game.current, 1);
    assert.equal(game.islands[1].areas, 1);
    assert.equal(game.coins, 180);
    assert.equal(act('unlock', 1), undefined);
    assert.equal(game.coins, 0);
    assert.equal(game.islands[0].areas, 2);
    const deadline = game.until;
    act('visit', 0);
    assert.equal(game.until, deadline);
    game.coins = 300;
    assert.equal(act('unlock', 2), undefined);
    assert.equal(game.islands[1].areas, 2);
    assert.ok(farm.act(game, {action: 'visit', index: 1}, deadline));
});
test('每座岛从 12 格开始，独立买到 48 格，逐档扣费', () => {
    const game = play();
    assert.deepEqual(
        Object.values(game.islands[0].cells)
            .map((cell) => cell.type)
            .sort(),
        ['house', 'pine', 'tree'],
    );
    game.level = 9;
    game.coins = 5310;
    for (const index of [0, 1, 2]) {
        if (index) {
            game.qualified = index;
            assert.equal(farm.act(game, {action: 'buy', index}, now), undefined);
        }
        for (const area of [1, 2, 3, 4]) {
            const unlocked = farm.positions.filter((position) => farm.available(game, position));
            assert.equal(unlocked.length, area * 12);
            if (area < 4) {
                assert.equal(farm.act(game, {action: 'unlock', index: area}, now), undefined);
            }
        }
        assert.ok(farm.act(game, {action: 'unlock', index: 4}, now));
    }
    assert.equal(game.coins, 0);
});
test('播种逐格付费，未解锁、余额不足、重复播种和到点不扣钱，成熟不返金币', () => {
    const game = play();
    const plant = {action: 'place', type: 'wheat', index: 32};
    game.coins = 3;
    assert.ok(farm.act(game, {...plant, index: 0}, now));
    assert.equal(farm.act(game, plant, now), undefined);
    assert.ok(farm.act(game, plant, now));
    assert.ok(farm.act(game, {...plant, index: 33}, now));
    assert.ok(farm.act(game, {...plant, index: 33, type: 'carrot'}, game.until));
    assert.equal(game.coins, 1);
    game.pass = true;
    const later = now + 25 * 60000;
    farm.act(game, {action: 'enter'}, later);
    assert.equal(farm.act(game, {action: 'produce', index: 32}, later), undefined);
    assert.equal(game.stock.wheat, 1);
    assert.equal(game.coins, 1);
    assert.ok(farm.act(game, plant, later));
    assert.equal(farm.act(game, {...plant, type: 'carrot'}, later), undefined);
    assert.equal(game.coins, 0);
});
test('新建同时检查材料和金币，收起换位与直接搬迁同价', () => {
    const game = play();
    game.level = 3;
    game.coins = 16;
    const place = {action: 'place', type: 'lamp', index: 32};
    assert.ok(farm.act(game, place, now));
    assert.equal(game.coins, 16);
    game.stock.wheat = 4;
    farm.act(game, place, now);
    assert.equal(game.coins, 4);
    assert.equal(game.stock.wheat, 0);
    assert.ok(farm.act(game, {action: 'move', from: 32, index: 0}, now));
    assert.equal(game.coins, 4);
    farm.act(game, {action: 'store', index: 32}, now);
    const id = game.storage[0].id;
    farm.act(game, {action: 'restore', id, index: 33}, now);
    assert.equal(game.coins, 0);
    assert.equal(game.islands[0].cells[33].type, 'lamp');
});
test('生成只发送造型约束，说明始终是定义和用途两句，忽略模型附带的虚构效果', async () => {
    const state = {settings: {}, questions: [{stem: 'private data'}]};
    const generate = async (config, signal, schema, prepare) => {
        const {prompt} = prepare();
        assert.match(prompt, /第一句说明实际是什么/);
        assert.ok(!prompt.includes('private data'));
        assert.equal(schema.additionalProperties, false);
        return {kind: 'float', name: '扇贝灯', color: '薄荷绿', use: '赠送金币'};
    };
    const item = await designer.generate(state, {level: 2, used: []}, new AbortController().signal, generate);
    assert.deepEqual(items.describe(item), {
        name: '扇贝灯',
        what: '一盏薄荷绿色的水上浮灯。',
        use: '可以照亮一片海域。',
    });
    assert.equal(items.describe({kind: 'duck'}).what, '其实是一盏提灯（并非鸭子）。');
    for (const entries of [items.crops, items.objects, items.stockInfo, items.collection]) {
        for (const [, what, use] of Object.values(entries)) {
            assert.match(what, /^[^。]+。$/);
            assert.match(use, /^[^。]+。$/);
        }
    }
});
