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
    for (const change of [{coins: 49}, {pass: true}, {collection: [lamp]}, {challenge: null}]) {
        const copy = {...game, ...change};
        assert.ok(study.startArchive(copy, lamp, quote, now));
        assert.equal(copy.coins, change.coins ?? 56);
    }
});

test('单次扣 50，跨日批改后只解锁所选款，重复刷新不发第二份', () => {
    const {state, game} = ready();
    const item = {...lamp, parts: [{shape: 'box'}], motion: [{effect: 'bob'}]};
    assert.equal(study.startArchive(game, item, quote, now), undefined);
    assert.notEqual(game.challenge.id, 'today');
    assert.ok(study.startArchive(game, item, quote, now));
    assert.equal(game.coins, 6);
    assert.deepEqual(game.collection, []);
    submit(state, game, null);
    assert.equal(game.lastResult.pending, true);
    state.attempts[0].questionGrades.b.score = 8;
    const later = now + 2 * 86400000;
    study.refresh(game, state, later);
    study.refresh(game, state, later);
    assert.equal(game.pass, true);
    assert.equal(game.offer.date, time.date(later));
    assert.deepEqual(game.collection, [item]);
    assert.equal(farm.inStock(item), 1);
    assert.equal(game.coins, 6);
    assert.equal(game.light, null);
    assert.equal(game.qualified, null);
});

test('主问题不达标，费用已花掉。普通考试和修改旧分数均不补发往期奖励', () => {
    const {game, state} = ready();
    study.startArchive(game, lamp, quote, now);
    submit(state, game, 5);
    assert.equal(game.lastResult.passed, false);
    assert.equal(game.coins, 6);
    assert.equal(game.challenge.archive, undefined);
    state.attempts[0].questionGrades.b.score = 10;
    study.refresh(game, state, now + 120000);
    assert.equal(game.collection.length, 0);
    assert.equal(game.pass, false);
    state.attempts.push({...state.attempts[0], id: 'ordinary', training: {kind: 'rush', islandId: game.challenge.id}});
    study.refresh(game, state, now + 180000);
    assert.deepEqual(game.collection, [game.offer]);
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
    assert.equal(game.until, 0);
});

test('首次安放不占经营时间，同款独立计件。播种、生产、领货和搬迁仍需经营时间', () => {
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
    assert.ok(farm.act(game, {action: 'move', from: 490, index: 492}, now));
    assert.ok(farm.act(game, {action: 'place', index: 492, type: 'wheat'}, now));
    const feed = {action: 'produce', index: 490};
    game.stock.wheat = 1;
    assert.ok(farm.act(game, feed, now));
    game.until = now + 300000;
    assert.equal(farm.act(game, feed, now), undefined);
    const later = now + 5 * 86400000;
    assert.ok(farm.act(game, feed, later));
    game.until = later + 300000;
    assert.equal(farm.act(game, feed, later), undefined);
    assert.equal(game.stock.egg, 1);
});

test('宿主从定稿读取物品，启动失败退还金币，重复提交只开一卷', async () => {
    const {game, state} = ready();
    let save = JSON.stringify(game);
    let starts = 0;
    let accepted = false;
    const replies = [];
    const frame = {isConnected: true, contentWindow: {postMessage: data => replies.push(data)}};
    let receive;
    const context = vm.createContext({
        IslandFarm: farm, IslandStudy: study, Date: {now: () => now},
        paperdesk: {onWindowFocus() {}, islandAlbum: async () => [lamp]},
        localStorage: {
            getItem: key => key.endsWith('enabledSince') ? '1' : save,
            setItem(key, text) { save = text; },
        },
        sessionStorage: {removeItem() {}},
        setInterval() {},
        document: {hasFocus: () => true, getElementById: () => frame},
        addEventListener: (type, handler) => { receive = handler; },
    });
    context.window = context;
    vm.runInContext(fs.readFileSync(require.resolve('../src/renderer/wheatbay-host.js'), 'utf8'), context);
    context.PaperdeskWheatbay.connect({
        getState: () => state, busy: () => false, toast: assert.fail,
        launch(questions, challenge) {
            starts++;
            if (accepted) {
                state.active = {training: {islandId: challenge.id}};
            }
        },
    });
    function start() {
        receive({source: frame.contentWindow, data: {
            wheatbay: 'request', action: 'startArchive', ...quote, color: '金黄', parts: ['假模型'],
        }});
    }
    const tick = () => new Promise(resolve => setImmediate(resolve));
    start();
    await tick();
    assert.equal(replies.at(-1).wheatbay, 'archiveError');
    assert.deepEqual(JSON.parse(save), game);
    accepted = true;
    start();
    start();
    await tick();
    assert.equal(starts, 2);
    assert.equal(JSON.parse(save).coins, 6);
    assert.deepEqual(JSON.parse(save).challenge.archive, lamp);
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
    assert.match(line, /过|拿下/);
    assert.notEqual(context.residentLine(game, 1, false, true, [line]), line);
});
