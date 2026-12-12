const test = require('node:test');
const assert = require('node:assert/strict');
const {createExamService} = require('../src/main/exam.cjs');
const {createTutor, locate, prepare} = require('../src/main/tutor.cjs');
const {allowed, summary} = require('../src/shared/tutor.js');

const config = {model: 'gpt-test', effort: 'high'};
const question = {id: 'q', stem: '1+1', title: '加法', score: 5, solution: '标准答案'};
const request = {kind: 'hint', attemptId: 'a', review: false, index: 0};
function setup() {
    const settings = {codexProfiles: {tutor: config}};
    const state = {questions: [question], attempts: [], folders: [], papers: [], settings};
    const service = createExamService({load: () => state, save() {}});
    service.startExam({id: 'a', stage: 'exam', practice: true, questions: [question]}, settings);
    service.commitActive({id: 'a', answers: ['电子答案'], drafts: ['私密草稿']});
    return service;
}

test('限时、暂停、补交以及在考试中请求历史辅导均被拒绝', () => {
    const active = setup().get().active;
    assert.ok(allowed({...active, dailyDate: '2026-12-12'}));
    assert.ok(allowed({...active, training: {kind: 'variant'}}));
    for (const change of [{practice: false}, {deadline: 10}, {pausedAt: 1}, {stage: 'upload'},
        ...['calc','mock','rush'].map(kind => ({training: {kind}}))]) {
        assert.throws(() => locate({active: {...active, ...change}}, request));
    }
    assert.throws(() => locate({active, attempts: [active]}, {...request, review: true}));
});

test('提示逐级推进，草稿不进上下文，作答更新和交卷保留记录，复盘不改变辅助统计', async () => {
    const service = setup();
    const prompts = [];
    const tutor = createTutor(service, () => {}, async (selected, prompt) => {
        assert.deepEqual(selected, config);
        prompts.push(prompt);
        return '请再想想';
    });
    for (let i = 1; i <= 4; i++) {
        const rows = await tutor.ask(request);
        assert.equal(rows.at(-1).level, i);
        assert.equal(prompts.at(-1).includes('标准答案'), i === 4);
        assert.match(prompts.at(-1), /电子答案/);
        assert.doesNotMatch(prompts.at(-1), /私密草稿/);
    }
    service.commitActive({id: 'a', answers: ['新答案']});
    service.transition('a', 'exam');
    const before = service.get().attempts[0];
    assert.equal(before.tutoring[0].length, 4);
    await tutor.ask({...request, kind: 'check', review: true});
    const after = service.get().attempts[0];
    assert.equal(summary(after, 0), summary(before, 0));
    assert.equal(after.tutoring[0].length, 5);
    assert.deepEqual(after.answers, ['新答案']);
});

test('过程检查拒绝空作答；停止保留已展示的提示，再问不越级', async () => {
    const service = setup();
    const current = service.get().active;
    assert.throws(() => prepare({...current, answers: ['']}, {...request, kind: 'check'}));
    const tutor = createTutor(service, () => {}, async (_, prompt, signal, emit) => {
        emit('先写出');
        tutor.cancel(true);
        signal.throwIfAborted();
    });
    const rows = await tutor.ask(request);
    assert.ok(rows[0].interrupted);
    assert.equal(prepare(service.get().active, {...request, retry: true}).entry.level, 1);
});

test('省额模式只复用连续相同的检查，改答或重新提问后再次检查', async () => {
    const service = setup();
    const check = {...request, kind: 'check'};
    const calls = [];
    const tutor = createTutor(service, () => {}, async (_, prompt) => {
        calls.push(prompt);
        return '提示内容' + calls.length;
    });
    await tutor.ask(check);
    await tutor.ask(check);
    assert.equal(calls.length, 2);
    service.get().settings.tutorEconomy = true;
    await tutor.ask(check);
    const rows = await tutor.ask(check);
    assert.equal(rows.length, 3);
    assert.equal(calls.length, 3);
    await tutor.ask({...check, retry: true});
    service.commitActive({id: 'a', answers: ['新答案']});
    await tutor.ask(check);
    assert.equal(calls.length, 5);
    assert.doesNotMatch(calls[4], /提示内容1/);
    assert.match(calls[4], /提示内容2/);
    assert.match(calls[4], /新答案/);
});
