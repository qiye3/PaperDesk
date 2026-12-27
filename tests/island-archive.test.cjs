const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const farm = require('../src/shared/island-farm.js');
const study = require('../src/shared/island-study.js');
const time = require('../src/shared/beijing-time.js');
const now = Date.parse('2026-12-15T16:00:00Z');
const lamp = {kind: 'float', date: '2026-12-15', name: '莲花浮灯', color: '薄荷绿'};
const quote = {date: lamp.date, name: lamp.name, fee: 50, challengeId: 'today'};
function ready() {
    const state = {
        questions: [
            {id: 'a', level: 3, minutes: 15, score: 10},
            {id: 'b', level: 4, minutes: 30, score: 10},
        ],
        papers: [], attempts: [], settings: {},
    };
    const game = farm.create(now - 60000);
    game.coins = 56;
    study.refresh(game, state, now);
    game.challenge.id = quote.challengeId;
    return {state, game};
}

function submit(state, game, score) {
    state.attempts.push({
        id: 'exam', stage: 'done', start: now, minutes: 30, questions: state.questions,
        answers: ['a', 'b'], training: {kind: 'rush', islandId: game.challenge.id},
        questionGrades: {a: {score: 9}, b: {score}},
    });
    study.refresh(game, state, now + 60000);
}

test('北京零点前、余额不足、已解锁、无定稿或篡改报价均不扣款', () => {
    const {game} = ready();
    const before = structuredClone(game);
    assert.ok(study.startArchive(game, lamp, quote, now - 1));
    assert.ok(study.startArchive(game, undefined, quote, now));
    for (const change of [{fee: 0}, {challengeId: 'old'}, {name: '其他'}]) {
        assert.ok(study.startArchive(game, lamp, {...quote, ...change}, now));
    }
    assert.deepEqual(game, before);
    for (const change of [{coins: 49}, {collection: [lamp]}, {challenge: null}]) {
        const copy = {...game, ...change};
        assert.ok(study.startArchive(copy, lamp, quote, now));
        assert.equal(copy.coins, change.coins ?? 56);
    }
});

test('单次扣 50，交卷只解锁所选款，跨日批改不发第二份', () => {
    const {state, game} = ready();
    const item = {...lamp, parts: [{shape: 'box'}], motion: [{effect: 'bob'}]};
    assert.equal(study.startArchive(game, item, quote, now), undefined);
    assert.notEqual(game.challenge.id, 'today');
    assert.ok(study.startArchive(game, item, quote, now));
    assert.equal(game.coins, 6);
    assert.deepEqual(game.collection, []);
    submit(state, game, null);
    assert.equal(game.receipts.exam.awaiting, false);
    assert.deepEqual(game.collection, [item]);
    assert.notEqual(game.challenge.id, state.attempts[0].training.islandId);
    state.attempts[0].questionGrades.b.score = 8;
    const later = now + 2 * 86400000;
    study.refresh(game, state, later);
    study.refresh(game, state, later);
    assert.equal(study.reviewAccess(state, state.attempts[0], game.receipts.exam), null);
    assert.equal(game.offer.date, time.date(later));
    assert.deepEqual(game.collection, [item]);
    assert.equal(farm.inStock(item), 1);
    assert.equal(game.coins, 6);
    assert.equal(game.light, null);
    assert.equal(game.qualified, null);
});

test('低分也解锁往期款，修改旧分数不重复发奖，今日款另考', () => {
    const {game, state} = ready();
    study.startArchive(game, lamp, quote, now);
    submit(state, game, 5);
    assert.equal(game.lastResult.newItem, true);
    assert.equal(game.coins, 6);
    assert.equal(game.challenge.archive, undefined);
    state.attempts[0].questionGrades.b.score = 10;
    study.refresh(game, state, now + 120000);
    assert.deepEqual(game.collection, [lamp]);
    state.attempts.push({...state.attempts[0], id: 'ordinary', training: {kind: 'rush', islandId: game.challenge.id}});
    study.refresh(game, state, now + 180000);
    assert.deepEqual(game.collection, [lamp, game.offer]);
});

test('两道原题都交卷就获开考时的款式，零分、待评、跨日、重启均不撤销或重发', () => {
    const {state, game} = ready();
    const original = {...game.offer};
    game.challenge.reward = original;
    const attempt = {
        id: 'cross-day', stage: 'done', start: now, minutes: 30,
        questions: [{id: 'a1', sourceQuestionId: 'a', score: 10}, {id: 'b', score: 10}],
        answers: ['推导', ''], attachments: [[], [{name: '答题纸.pdf'}]],
        training: {kind: 'rush', islandId: game.challenge.id},
    };
    state.attempts.push(attempt);
    const tomorrow = now + 86400000;
    game.offer = {...lamp, date: time.date(tomorrow)};
    study.awardItem(game, attempt);
    assert.deepEqual(game.collection, [original]);
    const restored = JSON.parse(JSON.stringify(game));
    study.refresh(restored, state, tomorrow);
    assert.equal(restored.receipts[attempt.id].awaiting, false);
    attempt.questionGrades = {a1: {score: 0}, b: {score: 0}};
    study.refresh(restored, state, tomorrow);
    assert.equal(restored.lastResult.label, undefined);
    assert.equal(restored.xp, 20);
    assert.equal(restored.coins, 56);
    assert.deepEqual(restored.collection, [original]);
    assert.equal(restored.receipts[attempt.id].date, original.date);
});

test('补交未结束、空白、草稿、非本场和速练不发物品', () => {
    const {game, state} = ready();
    const attempt = {
        id: 'incomplete', stage: 'upload', start: now, minutes: 30, questions: state.questions,
        answers: ['答', '答'], training: {kind: 'rush', islandId: game.challenge.id},
    };
    study.awardItem(game, attempt);
    attempt.stage = 'done';
    study.awardItem(game, {...attempt, training: {kind: 'rush', islandId: 'other'}});
    study.awardItem(game, {...attempt, training: {...attempt.training, kind: 'calc'}});
    attempt.drafts = attempt.answers;
    attempt.answers = ['已答', '  '];
    study.awardItem(game, attempt);
    assert.deepEqual(game.collection, []);
    assert.equal(game.receipts[attempt.id].missing, 2);
});

test('旧版主问题 25 分的已交试卷，补回开考日定稿且保持原分和金币', () => {
    const {state, game} = ready();
    const item = {...game.offer, kind: 'seed', name: '紫芒穗麦'};
    game.offer = {...item, date: time.date(now + 86400000), name: '新物品'};
    game.coins = 6;
    const attempt = {
        id: 'legacy', stage: 'done', start: now, minutes: 30,
        questions: state.questions, answers: ['答一', '答二'], training: {kind: 'rush', islandId: game.challenge.id},
        questionGrades: {a: {score: 10}, b: {score: 5}},
    };
    state.attempts.push(attempt);
    study.awardItem(game, attempt);
    assert.equal(game.collection.length, 0);
    study.awardItem(game, attempt, item);
    study.refresh(game, state, now + 86400000);
    assert.deepEqual(game.collection, [item]);
    assert.equal(game.lastResult.label, undefined);
    assert.equal(attempt.questionGrades.b.score, 5);
    assert.notEqual(game.challenge.id, attempt.training.islandId);
    assert.equal(game.coins, 6);
});

test('限定种子首格免费，失败回滚，批量只免一次且重启后不补发', () => {
    const {state, game} = ready();
    const item = {...game.offer, kind: 'seed', name: '紫芒穗麦'};
    game.challenge.reward = item;
    submit(state, game, 10);
    const land = farm.current(game);
    const indices = farm.positions.filter(index => farm.available(game, index) &&
        !land.cells[index] && !land.ground[index]).slice(0, 4);
    const order = {action: 'sow', type: 'wheat', reward: item.date, island: 0, indices: indices.slice(0, 3)};
    game.coins = 7;
    const before = structuredClone(game);
    assert.ok(farm.act(game, order, now));
    assert.deepEqual(game, before);
    game.coins = 8;
    assert.equal(farm.act(game, order, now), undefined);
    assert.equal(game.coins, 0);
    const restored = JSON.parse(JSON.stringify(game));
    study.refresh(restored, state, now);
    assert.equal(farm.sowCost(restored, 'wheat', item.date, 1), 4);
    assert.ok(farm.act(restored, {...order, indices: [indices[3]]}, now));
});

test('海灯首件免费，本岛收放免费，跨岛搬迁只扣一次', () => {
    const {game} = ready();
    game.collection.push({...lamp});
    game.islands.push(farm.newIsland());
    const act = action => farm.act(game, {action, reward: lamp.date}, now);
    game.coins = 0;
    assert.equal(act('light'), undefined);
    assert.equal(act('takeLight'), undefined);
    assert.equal(act('light'), undefined);
    assert.equal(act('takeLight'), undefined);
    game.current = 1;
    assert.ok(act('light'));
    game.coins = 4;
    assert.equal(act('light'), undefined);
    assert.equal(game.coins, 0);
    assert.equal(game.ledger.at(-1).amount, -4);
});

test('海灯可同时摆放、按件收回。旧版的海灯迁移后不额外赠送', () => {
    const {game} = ready();
    game.collection.push({...lamp});
    game.light = {...lamp};
    farm.migrate(game);
    farm.migrate(game);
    const act = (action, cost) => farm.act(game, {action, reward: lamp.date, cost}, now);
    assert.ok(act('light'));
    assert.ok(act('copy', 1));
    assert.equal(act('copy', 3), undefined);
    assert.ok(act('copy', 3));
    assert.equal(game.coins, 53);
    assert.equal(act('light'), undefined);
    assert.deepEqual(game.islands[0].lights, [lamp.date, lamp.date]);
    assert.equal(act('takeLight'), undefined);
    assert.equal(farm.inStock(game.collection[0]), 1);
    assert.deepEqual(game.islands[0].lights, [lamp.date]);
});

test('同款独立计件。无须考试即可搬迁、播种、生产和跨日领货', () => {
    const {game} = ready();
    const hen = {...lamp, kind: 'hen', name: '花母鸡'};
    game.collection.push(hen);
    game.level = 7;
    const place = {action: 'place', type: 'coop', index: 490, reward: hen.date};
    assert.equal(farm.act(game, place, now), undefined);
    assert.ok(farm.act(game, {...place, index: 491}, now));
    assert.equal(farm.act(game, {action: 'copy', reward: hen.date, cost: 4}, now), undefined);
    assert.equal(farm.act(game, {...place, index: 491}, now), undefined);
    assert.equal(game.coins, 52);
    assert.equal(farm.inStock({placed: true}), 0);
    assert.equal(farm.act(game, {action: 'move', from: 490, index: 492}, now), undefined);
    assert.equal(farm.act(game, {action: 'place', index: 490, type: 'wheat'}, now + 600000), undefined);
    assert.equal(game.coins, 38);
    const feed = {action: 'produce', index: 492};
    game.stock.wheat = 1;
    assert.equal(farm.act(game, feed, now + 600000), undefined);
    assert.ok(farm.act(game, feed, now + 610000));
    assert.equal(farm.act(game, feed, now + 5 * 86400000), undefined);
    assert.equal(game.stock.egg, 1);
});

function connectFarm(game, state, handlers) {
    const saveKey = 'paperdesk.wheatbay.islands.v2';
    const local = new Map([[saveKey, JSON.stringify(game)], ['paperdesk.wheatbay.enabledSince', '1']]);
    function storage(entries) {
        return {
            getItem: key => entries.get(key) ?? null,
            setItem: (key, text) => entries.set(key, text),
            removeItem: key => entries.delete(key),
        };
    }
    const replies = [];
    const frame = {isConnected: true, contentWindow: {postMessage: data => replies.push(data)}};
    let receive;
    const context = vm.createContext({
        IslandFarm: farm, IslandStudy: study, Date: {now: () => now},
        IslandItems: require('../src/shared/island-items.js'),
        IslandProduction: require('../src/shared/island-production.js'),
        IslandPicnic: require('../src/shared/island-picnic.js'),
        PaperdeskDaily: {...require('../src/shared/daily-question.js'), localDate: value => time.date(value ?? now)},
        crypto: {randomUUID: () => 'locked'},
        paperdesk: {onWindowFocus() {}, islandAlbum: async () => [lamp]},
        localStorage: storage(local),
        sessionStorage: storage(new Map()),
        setInterval() {},
        document: {hasFocus: () => true, getElementById: () => frame},
        addEventListener: (type, handler) => { receive = handler; },
    });
    context.window = context;
    vm.runInContext(fs.readFileSync(require.resolve('../src/renderer/wheatbay-host.js'), 'utf8'), context);
    context.PaperdeskWheatbay.connect({
        getState: () => state, busy: () => false, toast: assert.fail,
        ...handlers,
    });
    function request(data) {
        receive({source: frame.contentWindow, data: {wheatbay: 'request', ...data}});
    }
    return {request, replies, saved: () => JSON.parse(local.get(saveKey)), host: context.PaperdeskWheatbay};
}

test('复盘按场累计评分经验，与订正金币分开，重新打开或重复保存不重复计酬', () => {
    const {game, state} = ready();
    game.challenge.reward = game.offer;
    const attempt = {
        id: 'graded', stage: 'done', minutes: 30, start: now,
        questions: state.questions, answers: ['步骤一', '步骤二'],
        training: {kind: 'rush', islandId: game.challenge.id},
        questionGrades: {a: {score: 9}, b: {score: null}},
    };
    state.attempts.push(attempt);
    const {host, saved} = connectFarm(game, state, {toast() {}});
    const first = host.examRewards(attempt);
    assert.equal(first.receipt.newItem, true);
    assert.equal(first.xp, 10);
    assert.equal(first.coins, 0);
    attempt.questionGrades.b.score = 10;
    const graded = host.examRewards(attempt);
    assert.equal(graded.xp, 20);
    assert.equal(graded.level, 9);
    const corrections = require('../src/shared/corrections.js');
    const metadata = corrections.source(state, attempt, attempt.questions[1]);
    corrections.save(state, metadata, '另一种方法', true, new Date(now + 2000).toISOString());
    host.correctionReward(metadata, true);
    host.correctionReward(metadata, true);
    assert.equal(host.examRewards(attempt).coins, 6);
    const reloaded = connectFarm(saved(), state, {});
    assert.equal(reloaded.host.examRewards(attempt).xp, 20);
    assert.equal(reloaded.saved().xp, 20);
    assert.equal(reloaded.saved().coins, 62);
    assert.equal(reloaded.host.examRewards({...attempt, training: {kind: 'calc'}}), undefined);
    state.active = {stage: 'exam'};
    assert.equal(reloaded.host.examRewards(attempt), undefined);
});

test('旧档缺失场次流水时可以按原题恢复贡献，其他考试的订正不算到本场', () => {
    const {game, state} = ready();
    submit(state, game, 10);
    delete game.examRewards;
    delete game.xpSources;
    game.ledger.push({attemptId: 'previous', questionId: 'a', amount: 6, at: now});
    const {host, saved} = connectFarm(game, state, {});
    const row = host.examRewards(state.attempts[0]);
    assert.equal(row.xp, 20);
    assert.equal(row.coins, 0);
    assert.equal(saved().xp, game.xp);
});

test('账本按时间显示，订正收入只打开对应考试里的那一小问', () => {
    const {game, state} = ready();
    state.attempts.push({id: 'exam', stage: 'done', questions: [{id: 'x', title: '同名题'}, {id: 'y', title: '同名题'}]});
    game.ledger = [
        {at: now, amount: -2, label: '播种 · 小麦', island: 0},
        {at: now - 1, amount: 6, attemptId: 'exam', questionId: 'y'},
    ];
    const jumps = [];
    const {request, replies} = connectFarm(game, state, {review: (...args) => jumps.push(args)});
    request({action: 'ledger', request: 42});
    const {entries} = replies[0];
    assert.equal(replies[0].request, 42);
    assert.equal(entries[0].link, undefined);
    assert.equal(entries[1].label, '订正 · 同名题');
    const action = {action: 'ledgerReview', index: entries[1].link, at: entries[1].at};
    request({...action, at: now});
    request(action);
    state.active = {stage: 'exam'};
    request(action);
    assert.deepEqual(jumps, [['exam', 1, 'correction']]);
});

test('宿主从定稿读取物品，启动失败退还金币，重复提交只开一卷', async () => {
    const {game, state} = ready();
    let starts = 0;
    let accepted = false;
    const {request, replies, saved} = connectFarm(game, state, {
        launch(questions, challenge) {
            starts++;
            if (accepted) {
                state.active = {training: {islandId: challenge.id}};
            }
        },
    });
    function start() {
        request({action: 'startArchive', ...quote, color: '金黄', parts: ['假模型']});
    }
    const tick = () => new Promise(resolve => setImmediate(resolve));
    start();
    await tick();
    assert.equal(replies.at(-1).wheatbay, 'archiveError');
    assert.deepEqual(saved(), game);
    accepted = true;
    start();
    start();
    await tick();
    assert.equal(starts, 2);
    assert.equal(saved().coins, 6);
    assert.deepEqual(saved().challenge.archive, lamp);
});

test('小禾在池边坐下，在树下打盹。起身后再走，夜间问候和考试反馈随状态变化', () => {
    const THREE = require('../extensions/wheatbay/three.min.js');
    const {game} = ready();
    const context = {IslandFarm: farm, farmPoint: index => [index % 32, Math.floor(index / 32)]};
    vm.runInNewContext(fs.readFileSync(require.resolve('../extensions/wheatbay/island-resident.js'), 'utf8'), context);
    const joint = () => new THREE.Group();
    const rig = {root: joint(), head: joint(), eyes: joint(), body: joint(), arms: [joint(), joint()], legs: [joint(), joint()]};
    const walk = context.residentWalk(context.residentRoute(game), farm.current(game), rig);
    let seated = false;
    let napping = false;
    let stretched = false;
    let standing = false;
    for (let t = 0; t < 85; t += 0.1) {
        const sit = walk(t);
        assert.ok(Number.isFinite(rig.body.rotation.x + rig.legs[0].rotation.x + rig.root.position.x));
        seated ||= sit > 0.96 && rig.legs[1].rotation.x < -1.3;
        napping ||= seated && rig.head.rotation.z > 0.17;
        stretched ||= napping && rig.arms[1].rotation.z > 2;
        standing ||= stretched && rig.body.position.y > 0.35 && Math.abs(rig.legs[0].rotation.x) < 0.1;
    }
    assert.ok(seated && napping && stretched && standing);
    assert.match(context.residentLine(game, 1, false, true, []), /睡|夜|晚安/);
    game.lastResult = {newItem: true};
    const line = context.residentLine(game, 1, false, true, []);
    assert.match(line, /新物品|写完/);
    assert.notEqual(context.residentLine(game, 1, false, true, [line]), line);
});

test('满分题与失分题订正各计一次，先去失分题，空白、重复编辑和计算速练不计', () => {
    const {game, state} = ready();
    const corrections = require('../src/shared/corrections.js');
    submit(state, game, 10);
    const [attempt] = state.attempts;
    const stamp = new Date(now + 72000).toISOString();
    const missed = corrections.source(state, attempt, attempt.questions[0]);
    const correct = corrections.source(state, attempt, attempt.questions[1]);
    assert.equal(study.correctionTarget(state, game).index, 0);
    corrections.save(state, missed, '核对了步骤', true, stamp);
    assert.match(study.correctionReward(game, state, missed, true), /已到账/);
    assert.equal(study.correctionTarget(state, game).index, 1);
    corrections.save(state, correct, '  ', true, stamp);
    study.correctionReward(game, state, correct, true);
    assert.equal(game.coins, 62);
    corrections.save(state, correct, '还有一种解法', true, stamp);
    assert.match(study.correctionReward(game, state, correct, true), /已到账/);
    assert.equal(study.correctionTarget(state, game), undefined);
    corrections.save(state, correct, '再补一行', true, stamp);
    study.correctionReward(game, state, correct, true);
    state.questions = [];
    study.refresh(game, state, now + 90000);
    assert.equal(game.coins, 68);
    assert.deepEqual(game.ledger.map(row => row.amount), [6, 6]);
    const calc = {...attempt, id: 'calc', training: {kind: 'calc'}};
    state.attempts.push(calc);
    const source = corrections.source(state, calc, calc.questions[1]);
    corrections.save(state, source, '速练', true, stamp);
    assert.equal(study.correctionReward(game, state, source, true), '');
    assert.equal(game.coins, 68);
});

test('旧档已交 75 分的普通卷自动换题，保留收藏、余额和原分', () => {
    const {game, state} = ready();
    const ids = game.challenge.ids;
    const old = {label: '经营未达标', passed: false, scores: [50, 25]};
    const receipt = {ids, challengeId: game.challenge.id, ...game.offer, newItem: true, awaiting: false, finalAccess: old};
    game.receipts = {exam: receipt};
    game.collection = [game.offer];
    game.lastResult = {...old, id: 'exam', receipt};
    Object.assign(game, {pass: true, until: now + 300000, rounds: 2});
    delete game.challenge.date;
    const attempt = {
        id: 'exam', start: now, stage: 'done', minutes: 30, answers: ['答', '答'],
        training: {kind: 'rush', islandId: game.challenge.id}, questions: state.questions.slice(),
        questionGrades: {a: {score: 10}, b: {score: 5}},
    };
    state.attempts.push(attempt);
    state.questions.push({id: 'c', level: 3, minutes: 15, score: 10}, {id: 'd', level: 4, minutes: 30, score: 10});
    farm.migrate(game);
    study.refresh(game, state, now + 1000);
    assert.deepEqual(game.challenge.ids, ['c', 'd']);
    const preview = structuredClone(game.challenge);
    study.refresh(game, state, now + 5000);
    assert.deepEqual(game.challenge, preview);
    assert.equal(study.reviewAccess(state, attempt, receipt), null);
    assert.equal(game.lastResult.label, undefined);
    assert.equal(game.until, undefined);
    assert.equal(game.coins, 56);
    assert.deepEqual(game.collection, [game.offer]);
    assert.deepEqual(attempt.questionGrades, {a: {score: 10}, b: {score: 5}});
});

test('北京零点刷新未开的卷，交卷后优先换成未做题，跳过每日一题', () => {
    const {game, state} = ready();
    const date = time.date(now + 86400000);
    state.dailyQuestions = [{date, questionId: 'daily'}];
    state.questions.push({id: 'c', level: 3, minutes: 15, score: 10},
        {id: 'd', level: 4, minutes: 30, score: 10}, {id: 'daily', level: 5, minutes: 30, score: 20});
    study.refresh(game, state, now + 86400000 - 1);
    assert.equal(game.challenge.id, 'today');
    study.refresh(game, state, now + 86400000);
    assert.deepEqual(game.challenge.ids, ['c', 'd']);
    const {id, minutes} = game.challenge;
    state.attempts.push({
        id: 'pending', stage: 'done', start: now + 86400000, minutes,
        training: {kind: 'rush', islandId: id}, questions: state.questions.slice(2, 4), answers: ['答', '答'],
    });
    study.refresh(game, state, now + 86500000);
    assert.deepEqual(game.challenge.ids, ['a', 'b']);
    assert.equal(game.receipts.pending.awaiting, false);
    assert.equal(game.collection.length, 1);
});

test('开岛卷可以先换题再评分，先前的达标卷只解锁对应岛屿', () => {
    const {game, state} = ready();
    game.level = 5;
    game.challenge.destination = 1;
    submit(state, game, null);
    const [first] = state.attempts;
    assert.equal(game.lastResult.pending, true);
    assert.notEqual(game.challenge.id, first.training.islandId);
    assert.equal(game.challenge.destination, null);
    game.challenge.destination = 1; // 模拟旧版第二场已在途开岛卷
    const next = structuredClone(first);
    next.id = 'second';
    next.start += 60000;
    next.training.islandId = game.challenge.id;
    next.questionGrades.b.score = 4;
    state.attempts.push(next);
    study.refresh(game, state, now + 90000);
    assert.equal(game.qualified, null);
    assert.equal(game.lastResult.passed, false);
    first.questionGrades.b.score = 9;
    study.refresh(game, state, now + 92000);
    study.refresh(game, state, now + 93000);
    assert.equal(game.qualified, 1);
    assert.equal(game.challenge.destination, null);
    assert.equal(game.collection.length, 1);
    assert.equal(game.receipts.exam.finalAccess.passed, true);
    assert.equal(game.receipts.second.finalAccess.passed, false);
});

test('往期缺失场次退费一次，开考和实际扣费均有明细，失败操作不记账', () => {
    const {game, state} = ready();
    study.startArchive(game, lamp, quote, now);
    study.refresh(game, state, now + 1000);
    study.refresh(game, state, now + 2000);
    assert.equal(game.coins, 56);
    assert.equal(game.challenge.archive, undefined);
    assert.deepEqual(game.ledger.map(row => row.amount), [-50, 50]);
    const seed = {action: 'place', type: 'wheat', index: 490};
    assert.equal(farm.act(game, seed, now), undefined);
    assert.ok(farm.act(game, seed, now));
    assert.equal(game.ledger.length, 3);
    assert.match(game.ledger.at(-1).label, /小麦/);
    assert.equal(game.ledger.at(-1).amount, -2);
});

test('每日卷从预览到回岛，未评分即获得锁定物品，跳转仅生效一次', async () => {
    const {game, state} = ready();
    const {date, name} = game.offer;
    const {host, request, replies, saved} = connectFarm(game, state, {
        launch(questions, challenge) {
            state.active = {
                id: 'today-exam', stage: 'exam', start: now, minutes: challenge.minutes, questions,
                training: {kind: 'rush', islandId: challenge.id}, answers: ['步骤', ''], attachments: [[], [{}]],
            };
        },
    });
    request({action: 'start', challengeId: game.challenge.id, date});
    assert.equal(host.pendingItem(state.active.training.islandId), name);
    assert.equal(host.pendingItem('wrong'), undefined);
    const attempt = {...state.active, stage: 'done'};
    state.active = null;
    state.attempts.push(attempt);
    await host.prepare();
    const {receipt} = host.examRewards(attempt);
    assert.equal(receipt.newItem, true);
    assert.equal(receipt.date, date);
    assert.equal(host.pendingItem(attempt.training.islandId), undefined);
    host.focusReward(receipt.date);
    request({action: 'ready'});
    assert.equal(replies[0].focusReward, date);
    request({action: 'refresh'});
    assert.equal(replies[1].focusReward, '');
    assert.equal(saved().collection.length, 1);
    assert.equal(saved().coins, game.coins);
});

test('补开核对期间取消不扣费，旧请求和迟到的取消都不会影响重新开考', async () => {
    const {game, state} = ready();
    let starts = 0;
    const {request, replies, saved} = connectFarm(game, state, {
        launch(questions, challenge, autoGrade) {
            starts++;
            assert.equal(autoGrade, true);
            state.active = {training: {islandId: challenge.id}};
        },
    });
    const start = {action: 'startArchive', ...quote};
    const cancel = {action: 'cancelArchive', request: 1};
    request({...start, request: 1});
    request(cancel);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(starts, 0);
    assert.deepEqual(saved(), game);
    request({...start, request: 2});
    request({...start, request: 3, autoGrade: true});
    request(cancel);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(starts, 1);
    assert.equal(saved().coins, 6);
    assert.deepEqual(replies, []);
});

test('同款建筑收回后须先用库存，再次安放后才可添购一次', () => {
    const {game} = ready();
    const item = {...lamp, kind: 'fence', name: '木围栏'};
    game.collection.push(item);
    const index = 490;
    const copy = {action: 'copy', reward: item.date, cost: 2};
    assert.equal(farm.act(game, {action: 'place', type: item.kind, index, reward: item.date}, now), undefined);
    assert.equal(farm.act(game, {action: 'store', index}, now), undefined);
    const balance = game.coins;
    assert.ok(farm.act(game, copy, now));
    assert.equal(game.coins, balance);
    assert.equal(farm.act(game, {action: 'restore', index, id: game.storage[0].id}, now), undefined);
    assert.equal(farm.act(game, copy, now), undefined);
    assert.ok(farm.act(game, copy, now));
    assert.equal(game.coins, balance - 2);
    assert.equal(farm.inStock(item), 1);
});

test('金币入口优先订正，待评分只定位有正式作答的题，跳过速练和草稿', () => {
    const {game, state} = ready();
    const attempt = {
        id: 'pending', stage: 'done', start: now, minutes: 30, questions: state.questions,
        answers: ['', ''], drafts: ['草稿', ''], attachments: [[], []], training: {kind: 'rush'},
    };
    state.attempts.push(attempt);
    assert.equal(study.correctionTarget(state, game), undefined);
    attempt.attachments[1].push({name: '作答'});
    assert.deepEqual(study.correctionTarget(state, game), {id: 'pending', index: 1, grading: true});
    const jumps = [];
    const {request} = connectFarm(game, state, {review: (...args) => jumps.push(args)});
    request({action: 'correct'});
    assert.deepEqual(jumps, [['pending', 1, 'earn']]);
    state.attempts.unshift({...attempt, id: 'full', questionGrades: {b: {score: 10}}});
    assert.deepEqual(study.correctionTarget(state, game), {id: 'full', index: 1});
    state.attempts.shift();
    attempt.training.kind = 'calc';
    assert.equal(study.correctionTarget(state, game), undefined);
});

test('石板路和木栅栏批量铺设先核对全部地块和材料，失败不扣库存', () => {
    for (const [type, ingredient, cost] of [['path', 'wheat', 1], ['fence', 'carrot', 2]]) {
        const {game} = ready();
        const build = {action: 'buildLine', island: 0, type, indices: [490, 491]};
        game.stock[ingredient] = cost;
        assert.ok(farm.act(game, build, now));
        assert.equal(game.stock[ingredient], cost);
        assert.equal(farm.current(game).cells[490], undefined);
        game.stock[ingredient] = 2 * cost;
        assert.ok(farm.act(game, {...build, indices: [490, 490]}, now));
        assert.ok(farm.act(game, {...build, reward: lamp.date}, now));
        assert.equal(game.stock[ingredient], 2 * cost);
        assert.equal(farm.act(game, build, now), undefined);
        assert.equal(game.stock[ingredient], 0);
        assert.equal(farm.current(game).cells[491].type, type);
    }
});

test('批收仅收本岛成熟作物，限定麦按两份入库，重复请求不增产', () => {
    const {game} = ready();
    const {cells} = farm.current(game);
    cells[490] = {type: 'wheat', crop: true, due: now, color: '金黄'};
    cells[491] = {type: 'carrot', crop: true, due: now - 1};
    cells[492] = {type: 'wheat', crop: true, due: now + 1};
    cells[493] = {type: 'coop', due: now};
    const batch = {action: 'harvestCrops', island: 0};
    assert.ok(farm.act(game, {...batch, island: 1}, now));
    assert.equal(farm.act(game, batch, now), undefined);
    assert.ok(farm.act(game, batch, now));
    assert.equal(game.stock.wheat, 2);
    assert.equal(game.stock.carrot, 1);
    assert.ok(cells[492] && cells[493]);
});

test('题库缺口区分普通题与主问题，长时三级题可以补足主问题', () => {
    const {state} = ready();
    const gap = () => study.challengeGap(state, lamp.date);
    const main = state.questions.pop();
    assert.match(gap(), /L4/);
    state.questions.push({...main, level: 3});
    assert.equal(gap(), '');
    state.questions.shift();
    assert.match(gap(), /还缺 1 道 L3/);
    state.questions.length = 0;
    assert.match(gap(), /还缺 2/);
});

test('购买并安放浮灯只在原岛结算，仓库不留待安放副本', () => {
    const {game} = ready();
    game.collection.push({...lamp, stock: 0});
    const buy = {action: 'copy', reward: lamp.date, cost: 3, place: true, island: 0};
    assert.ok(farm.act(game, {...buy, island: 1}, now));
    assert.equal(game.coins, 56);
    assert.equal(farm.act(game, buy, now), undefined);
    assert.equal(game.coins, 53);
    assert.equal(farm.inStock(game.collection[0]), 0);
    assert.deepEqual(farm.current(game).lights, [lamp.date]);
});

test('旧版长卷复盘合并已计入的 34 题和零分补计的 3 题，重复打开不改余额', () => {
    const {state, game} = ready();
    const questions = Array.from({length: 37}, (_, index) => ({id: 'q' + index, score: 10}));
    state.questions = questions;
    const attempt = {
        id: 'chapter', stage: 'done', start: now, questions,
        answers: questions.map(() => '推导'),
        questionGrades: Object.fromEntries(questions.map(({id}, index) =>
            [id, {score: [26, 27, 36].includes(index) ? 0 : 7}])),
    };
    const earlier = {...attempt, id: 'before', start: game.since - 1000, questions: [questions[3]]};
    const repeat = {...attempt, id: 'repeat', start: now + 1000};
    state.attempts = [repeat, attempt, earlier];
    game.round = questions.map(question => question.id);
    game.paid = game.round.slice();
    game.xp = 370;
    game.level = 9;
    game.examRewards = {chapter: {xp: 30}};
    delete game.xpSources;
    const {host, saved} = connectFarm(game, state, {});
    assert.equal(host.examRewards(attempt).xp, 370);
    assert.equal(host.examRewards(repeat).xp, 0);
    assert.equal(host.examRewards(earlier).xp, 0);
    const restored = connectFarm(saved(), state, {});
    assert.equal(restored.host.examRewards(attempt).xp, 370);
    assert.equal(restored.saved().xp, 370);
    assert.equal(restored.saved().coins, game.coins);
    assert.equal(restored.saved().examRewards.chapter.xp, 30);
});

test('每日一题按北京开题日结算，跨夜不降额，补做附件另得一枚，订正仍独立计酬', () => {
    const {game, state} = ready();
    const today = {
        id: 'today', dailyDate: '2026-12-16', stage: 'done', practice: true, start: now,
        finishTime: new Date(now + 86400000).toISOString(),
        questions: [state.questions[0]], answers: ['解答'], questionGrades: {},
    };
    const past = {
        ...today, id: 'past', dailyDate: '2026-12-15', date: '2026-12-15',
        questions: [state.questions[1]], answers: [''], attachments: [[{name: '答案.png'}]],
    };
    state.dailyQuestions = [
        {date: today.dailyDate, attemptId: today.id, questionId: 'a'},
        {date: past.dailyDate, attemptId: past.id, questionId: 'b'},
    ];
    state.attempts.push(today, past);
    const jumps = [];
    const {host, saved, request, replies} = connectFarm(game, state, {toast() {}, review: (...args) => jumps.push(args)});
    assert.equal(host.examRewards(today).dailyReward.amount, 10);
    assert.equal(host.examRewards(past).dailyReward.amount, 1);
    assert.equal(saved().coins, 67);
    request({action: 'ledger', request: 42});
    const row = replies[0].entries.find(entry => entry.label.startsWith('每日一题补做'));
    request({action: 'ledgerReview', index: row.link, at: row.at});
    assert.deepEqual(jumps, [['past', 0, 'grading']]);
    today.questionGrades.a = {score: 0};
    const corrections = require('../src/shared/corrections.js');
    const metadata = corrections.source(state, today, today.questions[0]);
    corrections.save(state, metadata, '订正', true, new Date(now + 86401000).toISOString());
    host.correctionReward(metadata, true);
    const restored = connectFarm(saved(), state, {});
    assert.equal(restored.host.examRewards(today).coins, 6);
    assert.equal(restored.saved().coins, 73);
    assert.equal(restored.saved().ledger.length, 3);
});

test('草稿、空白、未交卷或不匹配的每日记录均无额外金币', () => {
    const {game, state} = ready();
    const attempt = {
        id: 'daily', stage: 'done', start: now, dailyDate: '2026-12-16',
        questions: [state.questions[0]], drafts: ['草稿'], answers: ['  '],
    };
    state.attempts.push(attempt);
    state.dailyQuestions = [{date: attempt.dailyDate, attemptId: attempt.id, questionId: 'a'}];
    study.settle(game, state);
    attempt.answers = ['解答'];
    attempt.stage = 'exam';
    study.settle(game, state);
    attempt.stage = 'done';
    state.dailyQuestions[0].attemptId = 'other';
    study.settle(game, state);
    assert.equal(game.coins, 56);
});

test('轻点小禾直接说话，连续轻点更新气泡，不打开送礼弹窗', () => {
    const THREE = require('../extensions/wheatbay/three.min.js');
    const bubble = {hidden: true, style: {}};
    const context = {
        THREE, document: {getElementById: () => bubble}, screen: 'home', game: {},
        reducedMotion: {matches: false},
        farmForeground: true, sceneCovered: false, innerHeight: 610, innerWidth: 900,
        islandSeconds: 0, climateTime: time => time, islandTimeAt: () => ({hour: 12}),
        clearTimeout() {}, setTimeout() {}, openPicnic() { assert.fail('点小禾不应打开弹窗'); },
    };
    vm.runInNewContext(fs.readFileSync(require.resolve('../extensions/wheatbay/island-resident.js'), 'utf8'), context);
    const scene = {cam: new THREE.OrthographicCamera(-6, 6, 4, -4), clock: [], gl: {domElement: {}}};
    context.residentSpeech(scene, new THREE.Group(), new THREE.Group());
    const pointer = {target: scene.gl.domElement, clientX: 450, clientY: 305};
    assert.equal(scene.greet({...pointer, clientX: 800}), false);
    assert.equal(scene.greet(pointer), true);
    assert.equal(bubble.hidden, false);
    const line = bubble.textContent;
    assert.ok(line);
    assert.equal(scene.greet(pointer), true);
    assert.notEqual(bubble.textContent, line);
    context.game.picnic = {spot: 593};
    const marker = Object.assign(new EventTarget(), {dataset: {index: '592'}});
    const onMarker = {...pointer, target: {closest: () => marker}};
    assert.equal(scene.greet(onMarker), false);
    marker.dataset.index = '593';
    assert.equal(scene.greet(onMarker), true);
    let open = 0;
    marker.addEventListener('click', () => open++);
    marker.dispatchEvent(new Event('click'));
    assert.equal(open, 0);
    marker.dispatchEvent(new Event('click'));
    assert.equal(open, 1);
    context.screen = 'plan';
    assert.equal(scene.greet(pointer), false);
});

test('风车计划从每日一题到评分订正，查看钱包仍能回到原格确认', () => {
    const {game, state} = ready();
    game.islands.push(farm.newIsland());
    game.level = 15;
    game.stock.wheat = 8;
    game.coins = 20;
    const date = time.date(now);
    const record = {date, questionId: 'a'};
    state.dailyQuestions = [record];
    const reviews = [];
    const {host, request, replies, saved} = connectFarm(game, state, {
        toast() {},
        startDaily(day) {
            assert.equal(day, date);
            record.attemptId = 'daily';
            state.active = {
                id: 'daily', dailyDate: day, practice: true, start: now,
                questions: state.questions.slice(0, 1), minutes: 0, answers: ['解题步骤'],
            };
        },
        review: (...args) => reviews.push(args),
    });
    request({action: 'ready'});
    assert.equal(replies.at(-1).dailyAvailable, true);
    request({action: 'project', island: 0, task: 'save', type: 'mill', index: 558});
    const [plan] = farm.current(saved()).plans;
    const draft = {island: 0, project: plan.id, camera: {scale: 3}};
    request({action: 'rememberWork', island: 0, draft});
    request({action: 'daily', date, draft});
    const attempt = state.active;
    state.active = null;
    attempt.stage = 'done';
    attempt.finishTime = new Date(now + 500).toISOString();
    state.attempts.push(attempt);
    assert.equal(host.examRewards(attempt).dailyReward.amount, 10);
    assert.equal(host.earningGoal(attempt).missing, 6);
    host.continueEarning(attempt);
    assert.deepEqual(reviews, [['daily', 0, 'earn']]);
    attempt.questionGrades = {a: {score: 8}};
    assert.equal(host.earningGoal(attempt).next.grading, undefined);
    const corrections = require('../src/shared/corrections.js');
    const meta = corrections.source(state, attempt, attempt.questions[0]);
    corrections.save(state, meta, '补全最后一步', true, new Date(now + 1000).toISOString());
    host.correctionReward(meta, true);
    assert.equal(host.earningGoal(attempt).ready, true);
    assert.equal(host.returnLabel('daily'), '回岛继续建风车');
    host.focusReward('', 'wallet');
    request({action: 'ready'});
    assert.equal(replies.at(-1).draft.project, plan.id);
    assert.equal(replies.at(-1).focusView, 'wallet');
    request({action: 'ready'});
    assert.equal(replies.at(-1).draft.camera.scale, 3);
    assert.equal(replies.at(-1).dailyAvailable, false);
    assert.equal(saved().coins, 36);
    request({action: 'project', island: 0, task: 'build', ...plan, cost: 36});
    assert.equal(saved().coins, 0);
    assert.equal(saved().stock.wheat, 0);
    assert.equal(farm.current(saved()).cells[558].type, 'mill');
    request({action: 'ready'});
    assert.equal(replies.at(-1).draft, undefined);
});

test('从缺钱入口去复盘时按移动、安放和试铺的实际差价显示，返回不代扣', () => {
    const {game, state} = ready();
    game.coins = 2;
    game.tileStock.water = 1;
    game.storage.push({id: 'wind', from: 560, island: 0, object: {type: 'mill', upgraded: true}});
    const attempt = {
        id: 'task', stage: 'done', start: now, minutes: 30, questions: state.questions,
        answers: ['原题作答', ''], questionGrades: {a: {score: 6}},
    };
    state.attempts.push(attempt);
    const {host, request, replies, saved} = connectFarm(game, state, {review() {}});
    for (const [work, label, missing] of [
        [{moving: 496, destination: 558, type: 'house'}, '移动', 10],
        [{id: 'wind', index: 558}, '安放', 22],
        [{terrain: true, changes: {558: 'water', 559: 'water'}}, '铺设', 4],
    ]) {
        const draft = {island: 0, ...work};
        request({action: 'correct', draft});
        assert.equal(host.earningGoal(attempt).missing, missing);
        assert.equal(host.returnLabel(attempt.id), '回岛继续' + label);
        request({action: 'ready'});
        assert.equal(replies.at(-1).draft.attemptId, attempt.id);
        assert.equal(saved().coins, 2);
        assert.equal(saved().tileStock.water, 1);
        assert.equal(farm.current(saved()).cells[558], undefined);
    }
});
