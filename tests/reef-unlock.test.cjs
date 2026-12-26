const test = require('node:test');
const assert = require('node:assert/strict');
const farm = require('../src/shared/island-farm.js');
const study = require('../src/shared/island-study.js');

const now = Date.parse('2026-12-26T10:00:00+08:00');
const date = '2026-12-26';

function threeIslandSave() {
    const game = farm.create(now);
    game.islands.push(farm.newIsland(), farm.newIsland());
    game.current = 2;
    game.level = 35;
    game.coins = 719;
    game.islands[1].owned.push(2);
    game.islands[2].cells[527] = {type: 'wheat', crop: true, at: now, due: now + 18000000};
    game.accessResults = {2: {id: 'tide', passed: true}};
    return JSON.parse(JSON.stringify(game));
}

function library() {
    const questions = [3, 3, 4, 4, 5, 5, 5].map((level, index) => ({
        id: 'question-' + index,
        level,
        minutes: 24,
        score: (index + 1) * 10,
    }));
    return {questions, attempts: [], papers: []};
}

test('珊瑚深湾仅向已开放前三岛的 Lv.35 玩家提供开岛卷', () => {
    const game = threeIslandSave();
    const state = library();
    const exam = () => study.qualification(game, state, '3', date);
    game.level = 34;
    assert.equal(exam(), null);
    game.level = 35;
    const tide = game.islands.pop();
    assert.equal(exam(), null);
    game.islands.push(tide);
    const paper = exam();
    assert.equal(paper.destination, 3);
    assert.equal(paper.minutes, 150);
    assert.deepEqual(paper.rule, {count: 7, minutes: 150, hard: 5, mains: 3, total: 85});
    assert.equal(new Set(paper.ids).size, 7);
    const levels = paper.ids.map(id => state.questions.find(question => question.id === id).level);
    assert.deepEqual(levels, [3, 3, 4, 4, 5, 5, 5]);
    state.questions.at(-1).level = 4;
    assert.match(exam().gap, /还缺 1 道 L5/);
    game.examRewards = {rank: {from: 34, level: 35}};
    assert.deepEqual(study.examRewards(game, {id: 'rank'}).unlocks, ['珊瑚深湾开岛挑战']);
});

function submitReefExam(game, state, rates) {
    study.refresh(game, state, now);
    const dailyId = game.challenge.id;
    game.savedDaily = game.challenge;
    const paper = study.qualification(game, state, '3', date);
    game.challenge = paper;
    const questions = paper.ids.map(id => state.questions.find(question => question.id === id));
    const questionGrades = {};
    for (const [index, question] of questions.entries()) {
        const rate = rates[index];
        questionGrades[question.id] = {score: rate === null ? null : (question.score * rate) / 100};
    }
    const attempt = {
        id: 'reef-exam',
        stage: 'done',
        start: now + 1000,
        minutes: paper.minutes,
        training: {kind: 'rush', islandId: paper.id},
        questions,
        answers: questions.map(() => '已作答'),
        questionGrades,
    };
    state.attempts.push(attempt);
    study.refresh(game, state, now + 2000);
    return {attempt, dailyId};
}

test('珊瑚深湾按原题等权判分，总分或任一主问题未达标都不能开岛', () => {
    const cases = [
        {rates: [100, 100, 100, 74, 60, 60, 100], reason: /总分/},
        {rates: [100, 100, 100, 100, 59, 100, 100], reason: /第 5 题需达到 60%/},
    ];
    for (const {rates, reason} of cases) {
        const game = threeIslandSave();
        submitReefExam(game, library(), rates);
        assert.equal(game.qualified, null);
        assert.equal(game.accessResults[3].passed, false);
        assert.match(game.accessResults[3].unmet[0], reason);
        assert.ok(farm.act(game, {action: 'buy', index: 3}, now));
    }
});

test('三岛旧档补评分后保留每日卷和资格，确认购买才扣费，扩地和账目独立', () => {
    const game = threeIslandSave();
    const original = structuredClone(game.islands);
    farm.migrate(game);
    assert.deepEqual(game.islands, original);
    const state = library();
    const {attempt, dailyId} = submitReefExam(game, state, [100, 100, 100, 75, 60, 60, null]);
    assert.equal(game.challenge.id, dailyId);
    assert.equal(game.accessResults[3].pending, true);
    assert.equal(game.qualified, null);

    const restored = JSON.parse(JSON.stringify(game));
    farm.migrate(restored);
    const last = attempt.questions.at(-1);
    attempt.questionGrades[last.id].score = last.score;
    study.refresh(restored, state, now + 3000);
    assert.equal(restored.accessResults[3].total, 85);
    assert.equal(restored.qualified, 3);
    assert.equal(restored.challenge.id, dailyId);
    assert.deepEqual(restored.collection, []);
    assert.equal(study.qualification(restored, state, '3', date), null);
    const act = (action, index) => farm.act(restored, {action, index}, now + 4000);
    assert.equal(act('buy', 3), '金币不足');
    assert.equal(restored.coins, 719);
    assert.equal(restored.qualified, 3);
    assert.deepEqual(restored.ledger, []);
    restored.coins = 12120;
    assert.equal(act('buy', 3), undefined);
    assert.equal(restored.current, 3);
    assert.equal(restored.qualified, null);
    assert.deepEqual(restored.ledger[0], {
        at: now + 4000,
        island: 3,
        amount: -720,
        label: '开岛 · 珊瑚深湾',
    });
    assert.ok(act('buy', 3));
    assert.equal(act('unlock', 0), '请先解锁相邻地块');
    assert.deepEqual(
        [2, 1, 0].map(id => farm.parcelPrice(restored, id)),
        [300, 750, 1500],
    );
    const available = () => farm.positions.filter(index => farm.available(restored, index)).length;
    assert.equal(available(), 256);
    for (const parcel of farm.parcels.toSorted((left, right) => left.tier - right.tier)) {
        assert.equal(act('unlock', parcel.id), undefined);
    }
    assert.equal(available(), 1024);
    assert.equal(restored.coins, 0);
    assert.deepEqual(restored.islands.slice(0, 3), original);
    assert.equal(restored.accessResults[2].id, 'tide');
    assert.equal(act('visit', 0), undefined);
    assert.equal(act('visit', 3), undefined);
    assert.equal(restored.current, 3);
});
