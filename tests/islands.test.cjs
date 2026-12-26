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
test('速练不能替代开岛卷，待评分不阻止换卷，主问题不足或空白不能开岛', () => {
    for (const blank of [false, true]) {
        const {game, state, attempt} = setup();
        assert.equal(game.challenge.minutes, 30);
        game.level = 5;
        game.challenge.destination = 1;
        attempt.training.kind = 'calc';
        study.refresh(game, state, now + 5000);
        assert.equal(game.qualified, null);
        assert.equal(game.xp, 0);
        attempt.training.kind = 'rush';
        game.challenge.destination = 1;
        attempt.training.islandId = game.challenge.id;
        attempt.questionGrades.river.score = 10;
        attempt.questionGrades.rain.score = null;
        if (blank) {
            attempt.answers[1] = '';
        }
        study.refresh(game, state, now + 6000);
        assert.match(game.lastResult.label, /开岛待评分/);
        assert.notEqual(game.challenge.id, attempt.training.islandId);
        assert.equal(game.collection.length, blank ? 0 : 1);
        attempt.questionGrades.rain.score = blank ? 20 : 10;
        study.refresh(game, state, now + 7000);
        assert.deepEqual(game.lastResult.scores, [50, blank ? 0 : 25]);
        assert.equal(game.qualified, null);
        assert.equal(game.coins, 0);
    }
});
test('新题得经验，完成失分题订正另给金币，重复写入、读档和速练不能再领', () => {
    const {game, state, attempt} = setup();
    study.refresh(game, state, now + 2000);
    assert.equal(game.xp, 20);
    assert.equal(game.level, 9);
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
    assert.equal(game.xp, 20);
    const later = {...attempt, minutes: 30, start: now + 31 * 86400000};
    assert.equal(study.payable(game, 'river', attempt), false);
    assert.equal(study.payable(game, 'river', {...later, practice: true}), false);
    assert.equal(study.payable(game, 'river', later), true);
    assert.equal(game.collection.length, 1);
    const next = game.challenge.id;
    study.refresh(game, state, now + 308000);
    assert.equal(game.challenge.id, next);
    assert.notEqual(next, attempt.training.islandId);
});
test('普通考试评分后自动升级，刷新补齐旧档等级，不重复计分或发放挑战奖励', () => {
    const {game, state, attempt} = setup();
    delete attempt.training;
    attempt.paperId = 'paper';
    state.papers.push({id: 'paper'});
    attempt.questionGrades.rain.score = null;
    study.refresh(game, state, now + 2000);
    assert.equal(game.level, 9);
    attempt.questionGrades.rain.score = 18;
    study.refresh(game, state, now + 3000);
    assert.equal(game.xp, 20);
    assert.equal(game.level, 9);
    assert.equal(game.collection.length, 0);
    game.level = 1;
    study.refresh(game, state, now + 4000);
    assert.equal(game.level, 9);
    assert.equal(game.xp, 20);
    game.level = 12;
    game.xp = 1200;
    study.refresh(game, state, now + 5000);
    assert.equal(game.level, 19);
    assert.equal(farm.requiredXp(10, 678), 620);
    assert.equal(farm.requiredXp(20, 678), 1310);
});

test('普通考试不能跨过整十级。晋级卷须独立完成、总分达标且两道难题都过线', () => {
    const {game, state, attempt} = setup();
    delete attempt.training;
    state.questions[0].level = 4;
    attempt.questions = state.questions.slice();
    state.questions.push({id: 'easy', level: 3, minutes: 10, score: 10});
    game.xp = farm.requiredXp(10, game.roundSize) - 1;
    study.refresh(game, state, now + 2000);
    assert.equal(game.level, 9);
    assert.equal(game.challenge.promotion, null);
    game.challenge = {...game.challenge, promotion: 10, ids: ['rain','river']}; // 旧版晋级卷

    assert.equal(game.challenge.destination, null);
    const exam = structuredClone(attempt);
    exam.id = 'promotion';
    exam.start += 2000;
    exam.minutes = game.challenge.minutes;
    exam.training = {kind: 'rush', islandId: game.challenge.id};
    state.attempts.push(exam);
    const check = (first, main) => {
        exam.questionGrades.rain.score = first;
        exam.questionGrades.river.score = main;
        const trial = structuredClone(game);
        study.refresh(trial, state, now + 4000);
        return trial;
    };
    assert.equal(check(null, 10).lastResult.pending, true);
    assert.equal(check(10, 10).lastResult.passed, false);
    assert.equal(check(20, 5).lastResult.passed, false);
    assert.equal(check(14, 7).lastResult.passed, false);
    exam.tutoring = [[{kind: 'hint'}], []];
    assert.equal(check(20, 10).level, 9);
    exam.tutoring = [];
    exam.practice = true;
    assert.equal(check(20, 10).level, 9);
    exam.practice = false;
    exam.minutes++;
    assert.equal(check(20, 10).level, 9);
    exam.minutes--;
    const bank = game.xp;
    const challenge = game.challenge;
    exam.questionGrades.rain.score = 12;
    exam.questionGrades.river.score = 9;
    study.refresh(game, state, now + 4000);
    assert.equal(game.level, 19);
    assert.equal(game.qualified, null);
    assert.equal(game.lastResult.promoted, 10);
    assert.equal(game.xp, bank);
    assert.equal(game.collection.length, 1);
    game.xp = farm.requiredXp(30, game.roundSize);
    study.refresh(game, state, now + 5000);
    assert.equal(game.level, 19);
    assert.equal(farm.promotionDue(game), 20);
    state.questions.push({id: 'new1', level: 4, minutes: 30, score: 10},
        {id: 'new2', level: 5, minutes: 30, score: 10});
    study.refresh(game, state, now + 306000);
    assert.equal(game.challenge.promotion, null);
    assert.notEqual(game.challenge.id, challenge.id);
    assert.equal(game.level, 19);
});

test('难题不足不降级出晋级卷，普通卷交卷即换题，评分不替代晋级', () => {
    const {game, state, attempt} = setup();
    const id = game.challenge.id;
    attempt.questions = state.questions.slice();
    game.paid = ["river"];
    state.attempts = [];
    study.refresh(game, state, now + 1000);
    assert.equal(game.challenge.id, id);
    assert.equal(game.challenge.promotion, null);
    assert.match(study.qualification(game, state, 'promotion', game.offer.date).gap, /L4/);
    state.attempts.push(attempt);
    attempt.questionGrades.rain.score = null;
    study.refresh(game, state, now + 2000);
    assert.equal(game.level, 9);
    assert.notEqual(game.challenge.id, id);
    assert.equal(game.lastResult.pending, undefined);
    state.questions.push({id: 'hard', level: 4, minutes: 30, score: 10});
    study.refresh(game, state, now + 3000);
    const next = game.challenge;
    assert.equal(next.promotion, null);
    attempt.questionGrades.rain.score = 20;
    study.refresh(game, state, now + 4000);
    assert.equal(game.challenge.id, next.id);
    assert.equal(game.level, 9);
    assert.equal(game.qualified, null);
});

test('开岛资格和金币分开，不能跳岛、重复开岛或继承其他岛的土地', () => {
    const {game, state, attempt} = setup();
    game.xp = 180;
    game.level = 5;
    game.challenge = null;
    study.refresh(game, state, now);
    game.challenge.destination = 1; // 已取得的旧资格不受新版等级限制
    attempt.training.islandId = game.challenge.id;
    study.refresh(game, state, now + 2000);
    assert.equal(game.qualified, 1);
    assert.equal(game.islands.length, 1);
    const act = (action, index) => farm.act(game, {action, index}, now + 3000);
    game.coins = 359;
    assert.ok(act('buy', 2));
    assert.ok(act('unlock', 0));
    assert.equal(act('unlock', 3), undefined);
    assert.ok(act('buy', 1));
    assert.equal(game.coins, 239);
    game.coins = 420;
    assert.equal(act('buy', 1), undefined);
    assert.ok(act('buy', 1));
    assert.equal(game.current, 1);
    assert.equal(game.islands[1].owned.length, 0);
    assert.equal(game.coins, 180);
    assert.equal(act('unlock', 3), undefined);
    assert.equal(game.coins, 0);
    assert.equal(game.islands[0].owned.length, 1);
    assert.equal(act('visit', 0), undefined);
    game.coins = 300;
    assert.equal(act('unlock', 1), undefined);
    assert.equal(game.islands[1].owned.length, 1);
    assert.equal(farm.act(game, {action: 'visit', index: 1}, now + 86400000), undefined);
});
test('各岛独立解锁 16 块共 768 格，累计付费和每一步面积正确', () => {
    const game = farm.create(now);
    assert.deepEqual(
        Object.values(game.islands[0].cells)
            .map((cell) => cell.type)
            .sort(),
        ['house', 'pine', 'tree'],
    );
    game.level = 9;
    game.coins = 21240;
    for (const index of [0, 1, 2]) {
        if (index) {
            game.qualified = index;
            assert.equal(farm.act(game, {action: 'buy', index}, now), undefined);
        }
        const count = () => farm.positions.filter((position) => farm.available(game, position)).length;
        assert.equal(count(), 256);
        const plots = farm.parcels.slice().sort((a, b) => a.tier - b.tier);
        assert.equal(plots.length, 16);
        for (const [number, parcel] of plots.entries()) {
            assert.equal(farm.act(game, {action: 'unlock', index: parcel.id}, now), undefined);
            assert.equal(count(), 256 + (number + 1) * 48);
            assert.ok(farm.act(game, {action: 'unlock', index: parcel.id}, now));
        }
        assert.equal(count(), 1024);
        assert.ok(farm.act(game, {action: 'unlock', index: 16}, now));
    }
    assert.equal(game.coins, 0);
});
test('旧岛田地和收起物品原址迁到中间，原价已购地保留，迁移可重复读取', () => {
    const game = farm.create(now);
    game.islands = [{areas: 4, cells: {0: {type: 'tree'}, 47: {type: 'wheat', crop: true, due: now + 5000}}}];
    game.storage = [{from: 27}];
    farm.migrate(game);
    farm.migrate(game);
    assert.deepEqual(game.islands[0].owned, [2, 1, 0]);
    assert.equal(game.islands[0].cells[428].type, 'tree');
    assert.equal(game.islands[0].cells[595].due, now + 5000);
    assert.equal(game.storage[0].from, 527);
    assert.equal(game.coins, 0);
});

test('播种逐格付费，未解锁、余额不足和重复播种不扣钱，成熟不返金币', () => {
    const game = farm.create(now);
    const plant = {action: 'place', type: 'wheat', index: 558};
    game.coins = 3;
    assert.ok(farm.act(game, {...plant, index: 0}, now));
    assert.equal(farm.act(game, plant, now), undefined);
    assert.ok(farm.act(game, plant, now));
    assert.ok(farm.act(game, {...plant, index: 559}, now));
    assert.equal(game.coins, 1);
    const later = now + 5 * 3600000;
    assert.equal(farm.act(game, {action: 'produce', index: 558}, later), undefined);
    assert.equal(game.stock.wheat, 1);
    assert.equal(game.coins, 1);
    assert.ok(farm.act(game, plant, later));
    assert.equal(farm.act(game, {...plant, type: 'carrot'}, later), undefined);
    assert.equal(game.coins, 0);
});
test('种植、温室和限定作物共用小时制，温室也不能短于一小时', () => {
    for (const [type, base, boosted] of [
        ['carrot', 60, 60],
        ['wheat', 300, 225],
        ['bloom', 540, 405],
        ['seed', 240, 180],
    ]) {
        for (const sheltered of [false, true]) {
            const game = farm.create(now);
            game.islands.push(farm.newIsland(), farm.newIsland());
            game.coins = 10;
            if (sheltered) {
                game.islands[0].cells[559] = {type: 'glass'};
            }
            const plan = {action: 'place', type, index: 558};
            if (type === 'seed') {
                game.collection.push({kind: 'seed', date: '2026-12-12', color: '金黄'});
                plan.type = 'wheat';
                plan.reward = '2026-12-12';
            }
            assert.equal(farm.act(game, plan, now), undefined);
            const length = sheltered ? boosted : base;
            assert.equal(game.islands[0].cells[558].due, now + length * 60000);
            assert.match(items.useText(type, length), /小时/);
        }
    }
});
test('磨面和产蛋按真实时间推进，提前领取不重复扣料，收取后清空工位', () => {
    for (const [type, reward, hours, product] of [
        ['mill', false, 2, 'flour'],
        ['coop', false, 6, 'egg'],
        ['coop', true, 4, 'egg'],
    ]) {
        const game = farm.create(now);
        game.islands[0].cells[558] = {type, reward};
        game.stock.wheat = 5;
        const produce = {action: 'produce', index: 558};
        assert.equal(farm.act(game, produce, now), undefined);
        assert.equal(game.stock[product], 0);
        const due = now + hours * 3600000;
        assert.equal(game.islands[0].cells[558].due, due);
        assert.ok(farm.act(game, produce, now + 1000));
        assert.ok(farm.act(game, {action: 'store', index: 558}, now + 1500));
        assert.equal(game.stock.wheat, type === 'mill' ? 3 : 4);
        const restored = JSON.parse(JSON.stringify(game));
        const claim = {...produce, expectedDue: due};
        assert.equal(farm.act(restored, claim, due), undefined);
        assert.ok(farm.act(restored, claim, due + 1));
        assert.equal(restored.stock.wheat, game.stock.wheat);
        assert.equal(restored.stock[product], 1);
        assert.equal(restored.islands[0].cells[558].due, undefined);
    }
});
test('新建同时检查材料和金币，收起换位与直接搬迁同价', () => {
    const game = farm.create(now);
    game.level = 3;
    game.coins = 16;
    const place = {action: 'place', type: 'lamp', index: 558};
    assert.ok(farm.act(game, place, now));
    assert.equal(game.coins, 16);
    game.stock.wheat = 4;
    farm.act(game, place, now);
    assert.equal(game.coins, 4);
    assert.equal(game.stock.wheat, 0);
    assert.ok(farm.act(game, {action: 'move', from: 558, index: 0}, now));
    assert.equal(game.coins, 4);
    farm.act(game, {action: 'store', index: 558}, now);
    const id = game.storage[0].id;
    farm.act(game, {action: 'restore', id, index: 559}, now);
    assert.equal(game.coins, 0);
    assert.equal(game.islands[0].cells[559].type, 'lamp');
});
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const settings = require('../src/shared/codex-settings.js');
const session = require('../src/main/island-session.cjs');
const {localDate} = require('../src/shared/daily-question.js');
function sampleLamp() {
    const parts = Array.from({length: 18}, (_, index) => ({
        shape: index % 2 ? 'tube' : 'sphere',
        paint: ['#64cdab', '#151515', '#eeeeee'][index % 3],
        x: ((index % 3) - 1) * 0.17,
        y: 0.11 + Math.floor(index / 3) * 0.15,
        z: 0,
        width: 0.17,
        height: 0.16,
        depth: 0.18,
        pitch: 0,
        yaw: 0,
        roll: 0,
    }));
    return {kind: 'float', name: '扇贝灯', color: '薄荷绿', motif: '扇贝', parts, use: '赠送金币'};
}
function temporary(t) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'island-test-'));
    t.after(() => fs.rmSync(directory, {force: true, recursive: true}));
    return directory;
}
test('只发送造型约束，排除最近类别，文案与用途始终来自本地', async () => {
    const state = {settings: {codexModel: 'gpt-old', codexEffort: 'high'}, questions: [{stem: 'private data'}]};
    const generate = async (config, signal, schema, prompt) => {
        assert.deepEqual(config, {model: 'gpt-6.1-sol', effort: 'medium'});
        assert.match(prompt, /第一句说明实际是什么/);
        assert.ok(!prompt.includes('private data'));
        assert.equal(schema.additionalProperties, false);
        assert.deepEqual(schema.properties.kind.enum, ['apple']);
        return {...sampleLamp(), kind: 'apple', name: '薄荷苹果树', motif: '双枝苹果树'};
    };
    const used = ['seed', 'lamp', 'fence'].map((kind) => ({kind}));
    const item = await designer.generate(state, {level: 2, used}, new AbortController().signal, generate);
    assert.equal(item.use, undefined);
    assert.deepEqual(items.describe(item), {
        name: '薄荷苹果树',
        what: '一棵挂果的苹果树，占一格地。',
        use: '周围八格新种的小麦每格多收一份，同类效果不叠加。',
    });
    assert.equal(items.describe({kind: 'duck'}).what, '其实是一盏提灯（并非鸭子）。');
    for (const entries of [items.crops, items.objects, items.stockInfo, items.collection]) {
        for (const [, what, use] of Object.values(entries)) {
            assert.match(what, /^[^。]+。$/);
            assert.match(use, /^[^。]+。$/);
        }
    }
    settings.update(state, 'island', {model: 'gpt-custom', effort: 'low'});
    assert.deepEqual(settings.preferences(state, 'island'), {model: 'gpt-custom', effort: 'low'});
    assert.deepEqual(settings.preferences(state), {model: 'gpt-old', effort: 'high'});
});
test('拒绝重名、重复题材、换色复刻、低精度和异常几何参数', () => {
    const sample = sampleLamp();
    const check = (item, used = []) => designer.validated(item, ['float'], used);
    assert.throws(() => check(sample, [{motif: sample.motif}]));
    assert.throws(() => check(sample, [{name: sample.name}]));
    const recolor = sampleLamp();
    recolor.parts.reverse();
    recolor.parts[0].paint = '#ff0000';
    assert.throws(() => check(recolor, [{parts: sample.parts}]));
    assert.throws(() => check({...sample, parts: sample.parts.slice(0, 15)}));
    sample.parts[0].y = Infinity;
    assert.throws(() => check(sample));
});
test('同一天跨重启和换模型只设计一次，保留手写注记，正式考试暂停', async (t) => {
    const root = temporary(t);
    const directory = path.join(root, 'items');
    const signal = new AbortController().signal;
    let count = 0;
    const invoke = async () => {
        count++;
        return {...sampleLamp(), kind: 'seed', name: '青麦', motif: '卷须小麦'};
    };
    const today = localDate();
    const state = {settings: {}};
    const request = {level: 1, used: []};
    const open = () => designer.daily(state, request, signal, directory, {root, invoke});
    const first = await open();
    const file = path.join(root, '物品设计', today.slice(0, 7), today);
    assert.deepEqual(JSON.parse(fs.readFileSync(file + '.json')).item, first);
    fs.appendFileSync(file + '.md', '留存');
    settings.update(state, 'island', {model: 'gpt-another', effort: 'high'});
    assert.deepEqual(await open(), first);
    assert.match(fs.readFileSync(file + '.md', 'utf8'), /留存$/);
    state.active = {stage: 'exam'};
    await assert.rejects(open(), /考试/);
    assert.equal(count, 1);
});
test('优先续用设计会话，只有明确丢失时新建，采用当前模型配置', async (t) => {
    const {setProfileReader} = require('../src/main/codex-grader.cjs');
    setProfileReader(() => '.codex');
    t.after(() => setProfileReader(() => 'auto'));
    const directory = temporary(t);
    const id = crypto.randomUUID();
    const nextId = crypto.randomUUID();
    const config = {model: 'gpt-6.1-sol', effort: 'medium'};
    const signal = new AbortController().signal;
    const calls = [];
    const execute = async (binary, cwd, args) => {
        calls.push(args);
        assert.ok(!args.includes('--last') && !args.includes('--ephemeral'));
        assert.equal(args[args.indexOf('--model') + 1], config.model);
        assert.ok(args.includes('model_reasoning_effort=' + JSON.stringify(config.effort)));
        assert.ok(fs.existsSync(args[args.indexOf('--output-schema') + 1]));
        if (calls.length === 3) {
            throw Error('missing_session');
        }
        fs.writeFileSync(args[args.indexOf('-o') + 1], JSON.stringify(sampleLamp()));
        return calls.length === 4 ? nextId : id;
    };
    const run = () => session.invoke(directory, config, signal, {}, '设计', execute);
    await run();
    config.model = 'gpt-other';
    config.effort = 'high';
    await run();
    await run();
    assert.deepEqual(
        calls.map((args) => args.includes('resume')),
        [false, true, true, false],
    );
    assert.equal(calls[1].at(-2), id);
    assert.equal(fs.readFileSync(path.join(directory, 'session.txt'), 'utf8'), nextId);
    assert.ok(!fs.readdirSync(directory).some((name) => name.startsWith('design-')));
});

test('岛上时钟、昼夜与每日题共用北京零点，睡眠后按经过时间补足作物和鸡舍进度', () => {
    const time = require('../src/shared/beijing-time.js');
    const clock = {PaperdeskTime: time};
    const code = fs.readFileSync(path.join(__dirname, '../extensions/wheatbay/island-clock.js'), 'utf8');
    require('node:vm').runInNewContext(code, clock);
    const before = Date.parse('2026-12-31T15:59:59Z');
    const after = before + 1000;
    assert.equal(clock.islandTimeAt(before).clock, '23:59');
    assert.equal(clock.islandTimeAt(after).clock, '00:00');
    assert.equal(clock.islandTimeAt(after).day, localDate(after));
    assert.equal(clock.islandTimeAt(after).day, '2027-01-01');
    assert.equal(time.dateTime('2026-12-31T16:00:01Z'), '2027-01-01 00:00:01');
    assert.equal(time.dateTime('2026-12-31'), '2026-12-31');
    const phases = [0, 6, 7, 17, 19].map((hour) => clock.islandTimeAt(after + hour * 3600000).phase);
    assert.deepEqual(phases, ['night', 'dawn', 'day', 'dusk', 'night']);
    const cells = {
        558: {crop: true, at: before, due: before + 300000},
        559: {type: 'coop', due: before + 1800000},
    };
    assert.equal(clock.islandGrowth(cells, before).next, before + 37500);
    assert.equal(clock.islandGrowth(cells, before + 150000).stages[0], 4);
    assert.equal(clock.islandGrowth(cells, before + 300000).next, cells[559].due);
    const resumed = clock.islandGrowth(cells, before + 7200000);
    assert.deepEqual([...resumed.stages], [8, 8]);
    assert.equal(resumed.next, Infinity);
});

test('初始水域可整片回收，旧存档不覆盖作物也不重复放置', () => {
    const game = farm.create(now);
    const island = farm.current(game);
    const water = Object.keys(island.ground).filter((key) => island.ground[key] === 'water');
    assert.equal(water.length, 16);
    assert.ok(water.every((key) => farm.available(game, Number(key)) && !island.cells[key]));
    const changes = Object.fromEntries(water.map((key) => [key, 'grass']));
    const request = {action: 'terrain', island: 0, changes, cost: 0};
    assert.equal(farm.act(game, request, now), undefined);
    farm.migrate(game);
    assert.equal(game.tileStock.water, 16);
    assert.ok(water.every((key) => !island.ground[key]));
    assert.equal(farm.act(game, request, now), undefined);
    assert.equal(game.tileStock.water, 16);

    const existing = farm.create(now);
    delete existing.tileStock;
    const port = farm.current(existing);
    delete port.ground;
    port.cells[water[0]] = {type: 'wheat', crop: true, due: now + 3600};
    farm.migrate(existing);
    assert.equal(port.ground[water[0]], undefined);
    assert.equal(port.ground[water[1]], 'water');
    assert.equal(port.cells[water[0]].due, now + 3600);
});

test('地形用金币购买，先用库存，批量挪动只补净差额，地块跨岛共用', () => {
    const game = farm.create(now);
    game.coins = 12;
    const buy = {action: 'buyTile', type: 'water'};
    assert.equal(farm.act(game, buy, now), undefined);
    assert.equal(game.coins, 6);
    const first = {action: 'terrain', island: 0, changes: {558: 'water', 559: 'water'}, cost: 6};
    const quote = farm.terrainQuote(game, first.changes);
    assert.equal(quote.needed, 1);
    assert.equal(farm.current(game).ground[558], undefined);
    assert.equal(farm.act(game, first, now), undefined);
    assert.equal(game.coins, 0);
    assert.equal(game.tileStock.water, 0);
    const move = {...first, changes: {557: 'water', 558: 'grass', 559: 'grass'}, cost: 0};
    assert.equal(farm.act(game, move, now), undefined);
    assert.equal(game.tileStock.water, 1);
    game.islands.push(farm.newIsland());
    farm.act(game, {action: 'visit', index: 1}, now);
    assert.equal(farm.act(game, {...first, island: 1, changes: {558: 'water'}, cost: 0}, now), undefined);
    assert.equal(game.tileStock.water, 0);
    assert.equal(game.islands[1].ground[558], 'water');
    assert.equal(game.islands[0].ground[557], 'water');
    assert.equal(game.coins, 0);
});

test('地形不覆盖已有建筑，拒绝非法计价和锁地，可跨日确认', () => {
    const game = farm.create(now);
    game.coins = 20;
    const request = {action: 'terrain', island: 0, changes: {558: 'water'}, cost: 6};
    const saved = structuredClone(game);
    for (const changes of [{558: 'water', 496: 'water'}, {0: 'water'}, {558: 'fake'}, {'0558': 'sand'}]) {
        assert.ok(farm.act(game, {...request, changes}, now));
    }
    assert.ok(farm.act(game, {...request, island: 1}, now));
    assert.ok(farm.act(game, {...request, cost: 0}, now));
    assert.deepEqual(game, saved);
    assert.equal(farm.act(game, request, now + 86400000), undefined);
    assert.ok(farm.act(game, {action: 'place', index: 558, type: 'wheat'}, now));
    assert.ok(farm.act(game, {action: 'move', from: 461, index: 558}, now));
    assert.equal(game.coins, 14);
});

test('水格共享岸线，行尾不和下一行行首错误相连', () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const context = {IslandFarm: farm};
    const code = fs.readFileSync(path.join(__dirname, '../extensions/wheatbay/island-terrain.js'), 'utf8');
    require('node:vm').runInNewContext(code, context);
    const pair = {528: 'water', 529: 'water'};
    assert.ok(context.pondDepth(pair, 1, 0.5) > 0.4);
    assert.equal(context.pondDepth(pair, 2.5, 0.5), 0);
    assert.ok(context.pondDepth({543: 'water', 544: 'water'}, 15.99, 0.5) < 0.02);
});

function walkAroundPort(game) {
    const fs = require('node:fs');
    const path = require('node:path');
    const context = {IslandFarm: farm};
    const code = fs.readFileSync(path.join(__dirname, '../extensions/wheatbay/island-resident.js'), 'utf8');
    require('node:vm').runInNewContext(code, context);
    const saved = structuredClone(game);
    const route = context.residentRoute(game);
    assert.deepEqual(game, saved);
    const {cells, ground} = farm.current(game);
    for (const [i, {index}] of route.entries()) {
        assert.ok(farm.available(game, index));
        assert.ok(!cells[index] || cells[index].type === 'path');
        assert.ok(!ground[index] || ['sand', 'gravel'].includes(ground[index]));
        const next = route[(i + 1) % route.length].index;
        const dx = Math.abs(next % farm.side - index % farm.side);
        const dz = Math.abs(Math.floor(next / farm.side) - Math.floor(index / farm.side));
        assert.equal(dx + dz, route.length > 1 ? 1 : 0);
    }
    return route;
}

test('纸帆港居民从前院走到池边和树下，改铺后绕开新水面、松林、作物和围栏', () => {
    const game = farm.create(now);
    const island = farm.current(game);
    const path = walkAroundPort(game);
    assert.deepEqual(Array.from(path, (part) => part.stop).filter(Boolean), ['home', 'pond', 'field', 'tree']);
    island.ground[path[1].index] = 'water';
    island.ground[path[2].index] = 'grove';
    island.cells[path[3].index] = {type: 'wheat', crop: true};
    island.cells[path[4].index] = {type: 'fence'};
    const rerouted = walkAroundPort(game);
    assert.ok(rerouted.length > 1);
    assert.ok(rerouted.some((part) => part.stop === 'pond'));
    game.islands.push(structuredClone(island));
    game.current = 1;
    assert.equal(walkAroundPort(game).length, 0);
});

test('居民跟随搬迁的小屋，门前只剩一格时驻足，封闭时不跨行或翻墙', () => {
    const game = farm.create(now);
    const island = farm.current(game);
    island.owned = farm.parcels.map((parcel) => parcel.id);
    island.cells = {31: {type: 'house'}, 63: {type: 'path'}};
    island.ground = {30: 'water', 62: 'water', 95: 'water'};
    const route = walkAroundPort(game);
    assert.equal(route.length, 1);
    assert.equal(route[0].index, 63);
    island.cells[63] = {type: 'fence'};
    assert.equal(walkAroundPort(game).length, 0);
    island.ground = {};
    assert.ok(walkAroundPort(game).length > 1);
});

test('图鉴检索覆盖所有日期，模型按页读取，跳过损坏和未来记录，不改动定稿', async (t) => {
    const directory = temporary(t);
    const dates = Array.from({length: 12}, (_, i) => '2025-03-' + String(i + 1).padStart(2, '0'));
    const record = (date) => JSON.stringify({item: {...sampleLamp(), date}});
    for (const date of dates) {
        fs.writeFileSync(path.join(directory, date + '.json'), record(date));
    }
    fs.writeFileSync(path.join(directory, '2025-02-02.json'), '{}');
    fs.writeFileSync(path.join(directory, '2999-01-01.json'), record('2999-01-01'));
    const catalog = await designer.albumRecords(directory);
    assert.deepEqual(catalog.map((row) => row.date), dates.slice().reverse());
    assert.ok(catalog.every((row) => !row.parts && row.name === '扇贝灯'));
    const page = await designer.albumRecords(directory, [dates[0], dates[10], '../session']);
    assert.deepEqual(page.map((row) => row.date), [dates[10], dates[0]]);
    assert.deepEqual(page[0].parts, sampleLamp().parts);
    await assert.rejects(designer.albumRecords(directory, dates));
    assert.equal(fs.readFileSync(path.join(directory, dates[0] + '.json'), 'utf8'), record(dates[0]));
});

test('连续播种整批结算，失败或重复确认不改变余额和地块', () => {
    const game = farm.create(now);
    const island = farm.current(game);
    const indices = farm.positions.filter(i => farm.available(game, i) && !island.cells[i] && !island.ground[i]).slice(0, 3);
    const order = {action: 'sow', island: 0, type: 'wheat', indices};
    game.coins = 5;
    const before = structuredClone(game);
    for (const changes of [{}, {island: 1}, {type: 'lamp'}, {reward: 'missing'},
        {indices: [indices[0], indices[0]]}, {indices: [indices[0], -1]}]) {
        assert.ok(farm.act(game, {...order, ...changes}, now));
        assert.deepEqual(game, before);
    }
    game.collection.push({kind: 'seed', date: '2026-12-01', name: '紫芒穗麦'});
    order.reward = '2026-12-01';
    game.coins = 12;
    assert.equal(farm.act(game, order, now), undefined);
    assert.equal(game.coins, 0);
    assert.equal(game.ledger.at(-1).label, '播种 · 紫芒穗麦 ×3');
    assert.equal(game.ledger.at(-1).amount, -12);
    for (const index of indices) {
        assert.equal(island.cells[index].reward, order.reward);
        assert.equal(island.cells[index].due, now + 240 * 60000);
    }
    const after = structuredClone(game);
    assert.ok(farm.act(game, order, now));
    assert.deepEqual(game, after);
});

test('同日长卷立即全额入账，历史订正推进满级，未订正一题时停留在99', () => {
    const {state, game, attempt} = setup();
    state.questions = Array.from({length: 678}, (_,i) => ({id:'q'+i, score:10, level:1}));
    delete game.round;
    game.level = 99;
    attempt.start = game.since - 1000;
    attempt.training = {};
    attempt.questions = state.questions.slice();
    attempt.answers = attempt.questions.map(() => '推导');
    attempt.questionGrades = Object.fromEntries(attempt.questions.map(q => [q.id, {score:0}]));
    const correct = q => corrections.save(state, corrections.source(state, attempt, q), '已核对', true,
        new Date(attempt.start).toISOString());
    attempt.questions.slice(1).forEach(correct);
    study.settle(game, state);
    assert.equal(game.xp, 6780);
    assert.equal(game.reviewCount, 677);
    assert.equal(farm.promotionDue(game), 100);
    game.finalPassed = true;
    state.questions.push({id:'next'});
    study.settle(game, state);
    assert.equal(game.level, 99);
    correct(attempt.questions[0]);
    study.settle(game, state);
    assert.equal(game.level, 100);
    assert.equal(game.coins, 0);
    assert.equal(game.xp, 6780);
    assert.equal(farm.promotionDue(game), null);
});

test('独立资格卷按原题等权评分，保留每日卷，不授予物品或自动扣金币', () => {
    for (const [kind, level, count, minutes] of [['promotion',9,4,60], ['1',15,5,90], ['2',25,6,120]]) {
        const {game, state, attempt} = setup();
        game.level = level;
        game.paid = ['river','rain'];
        game.xp = 20;
        if (kind === '2') game.islands.push(structuredClone(game.islands[0]));
        const daily = game.challenge;
        state.questions = state.questions.concat(Array.from({length: 10}, (_, i) =>
            ({id:'a'+i, level:5, score:10, minutes: kind === 'promotion' ? 15 : 20})));
        const exam = study.qualification(game, state, kind, game.offer.date);
        assert.equal(exam.minutes, minutes);
        assert.equal(new Set(exam.ids).size, count);
        game.savedDaily = daily;
        game.challenge = exam;
        attempt.minutes = minutes;
        attempt.training.islandId = exam.id;
        attempt.questions = exam.ids.map(id => state.questions.find(q => q.id === id));
        attempt.answers = exam.ids.map(() => '答');
        attempt.questionGrades = Object.fromEntries(attempt.questions.map(q => [q.id, {score:q.score}]));
        const last = attempt.questionGrades[exam.ids.at(-1)];
        last.score = null;
        study.refresh(game, state, now + 2000);
        assert.equal(game.receipts.exam.awaiting, true);
        assert.equal(game.challenge.id, daily.id);
        last.score = 4;
        const trial = structuredClone(game);
        study.refresh(trial, state, now + 3000);
        assert.equal(trial.lastResult.passed, false);
        last.score = 10;
        study.refresh(game, state, now + 4000);
        assert.equal(game.lastResult.passed, true);
        if (kind === 'promotion') assert.equal(game.lastResult.promoted, 10);
        else assert.equal(game.qualified, Number(kind));
        assert.equal(game.coins, 0);
        assert.equal(game.collection.length, 0);
        assert.equal(game.challenge.id, daily.id);
    }
});


test('旧群岛默认模型切到 Sol，批改不变，手选 Astra 仍可保存', () => {
    const astra = {model: 'gpt-6.3-astra', effort: 'high'};
    const state = {settings: {codexProfiles: {island: astra, grading: astra}}};
    assert.deepEqual(settings.preferences(state, 'island'), {model: 'gpt-6.1-sol', effort: 'high'});
    assert.deepEqual(settings.preferences(state, 'grading'), astra);
    settings.update(state, 'island', astra);
    settings.update(state, 'tutor', {model: 'gpt-6.1-sol', effort: 'low'});
    assert.deepEqual(settings.preferences(JSON.parse(JSON.stringify(state)), 'island'), astra);
});

test('同一轮选品覆盖八大类，灯具间隔至少十四件，连续备选也不重名', () => {
    for (const level of [1, 9]) {
        const history = [];
        const families = [];
        for (let day = 0; day < 180; day++) {
            const offer = items.localOffer(level, history);
            const family = items.families[offer.kind];
            assert.equal(offer.kind, items.nextKind(level, history));
            assert.ok(!families.slice(family === '灯具' ? -13 : -6).includes(family));
            assert.ok(!history.some(item => item.name === offer.name));
            history.push(offer);
            families.push(family);
        }
        assert.equal(new Set(families).size, 8);
        assert.deepEqual(new Set(history.map(item => item.kind)), new Set(items.available(level)));
    }
    const used = ['lamp','float','fence','seed','path','lamp','float','fence','seed','lamp'].map(kind => ({kind}));
    assert.equal(items.nextKind(1, used), 'apple');
});

test('限定种子与邻格设施作用于播种当时，同类不叠加，海上睡莲可收回', () => {
    const game = farm.create(now);
    game.coins = 50;
    const cells = farm.current(game).cells;
    for (const [kind, index] of [['rabbit', 489], ['rabbit', 491], ['apple', 524], ['fountain', 522]]) {
        const reward = kind + index;
        game.collection.push({kind, date: reward});
        assert.equal(farm.act(game, {action:'place', index, reward, type:kind}, now), undefined);
    }
    game.collection.push({kind:'root', color:'金黄', date:'root'});
    const plant = {action:'sow', island:0, indices:[490], type:'carrot', reward:'root'};
    assert.equal(farm.act(game, plant, now), undefined);
    assert.equal(game.coins, 46);
    const planted = farm.current(game).cells;
    assert.equal(planted[490].due - now, 216 * 60000);
    assert.equal(farm.harvestAmount(planted[490]), 3);
    assert.equal(farm.act(game, {action:'place', index:523, type:'wheat'}, now), undefined);
    assert.equal(farm.harvestAmount(planted[523]), 2);
    assert.equal(farm.act(game, {action:'harvestCrops', island:0}, now + 300 * 60000), undefined);
    assert.equal(game.stock.carrot, 3);
    assert.equal(game.stock.wheat, 2);
    game.collection.push({kind:'lotus', date:'lotus'});
    assert.equal(farm.act(game, {action:'light', reward:'lotus'}, now), undefined);
    assert.equal(farm.act(game, {action:'takeLight', reward:'lotus'}, now), undefined);
});
