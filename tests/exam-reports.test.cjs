const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createExamReports } = require('../src/main/exam-reports.cjs');
const { inputData, validate } = require('../src/main/exam-analysis.cjs');

function exam(id) {
    return {
        id,
        date: '2026-01-01',
        stage: 'done',
        title: '考试',
        elapsed: 32,
        minutes: 2,
        questions: [{ id: 'one', title: '判断', score: 6, stem: '题目' }],
        questionGrades: { one: { score: 2, comment: '漏了一步' } },
        answers: ['已列式'],
        modes: ['electronic'],
        attachments: [[]],
        times: [32],
    };
}
function setup(t) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'paperdesk-reports-'));
    t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
    const state = { attempts: [exam('a')], settings: {} };
    let version = 0;
    const service = { get: () => state, getVersion: () => version };
    const jobs = [];
    const run = (_, attempt, signal) =>
        new Promise((resolve, reject) => jobs.push({ id: attempt.id, signal, resolve, reject }));
    const create = () => createExamReports({ service, directory, publish: () => {}, run });
    return { create, jobs, state, bump: () => version++ };
}
const report = {
    headline: '条件遗漏',
    overview: ['先列清条件'],
    behavior: { analysis: ['已用32秒'], action: '回看' },
    sections: [{ title: '条件', why: '少列了一项', examples: [{ ref: 1, observed: '已列式', next: '补充' }] }],
    abilities: [],
    plan: { summary: '练习', sessions: [{ exercises: [{ ref: 1, prompt: '补写', solution: '核对条件' }] }] },
};
const tick = () => new Promise((resolve) => setImmediate(resolve));
test('完整批改后自动分析，跳过练习和旧卷，重启复用；重批不接受过期结果', async (t) => {
    const { create, jobs, state, bump } = setup(t);
    const app = create();
    const a = state.attempts[0];
    state.attempts.push(
        { ...exam('b'), practice: true },
        { ...exam('c'), questionGrades: undefined, grade: { score: 2 } },
        { ...exam('d'), questionGrades: {} },
    );
    a.aiGrading = { status: 'queued' };
    app.poll();
    assert.equal(jobs.length, 0);
    a.aiGrading.status = 'done';
    bump();
    const old = app.poll();
    assert.equal(app.read('a').phase, 'running');
    a.questionGrades.one.score = 4;
    bump();
    jobs[0].resolve({ report });
    await old;
    assert.equal(app.read('a').phase, 'waiting');
    const next = app.poll();
    jobs[1].resolve({ report });
    await next;
    const fresh = create();
    assert.deepEqual(fresh.read('a').report, report);
    fresh.poll();
    assert.equal(jobs.length, 2);
    assert.equal(a.questionGrades.one.score, 4);
});
test('关闭自动分析后仍可手动生成，考试中暂停，失败不循环请求', async (t) => {
    const { create, jobs, state, bump } = setup(t);
    state.settings.autoExamReport = false;
    const app = create();
    app.poll();
    assert.equal(jobs.length, 0);
    assert.equal(app.read('a').phase, 'off');
    app.request('a');
    app.request('a');
    assert.equal(jobs.length, 1);
    state.active = { paused: true };
    bump();
    app.poll();
    assert.equal(jobs[0].signal.aborted, true);
    assert.equal(app.read('a').phase, 'paused');
    state.active = null;
    bump();
    const resumed = app.poll();
    jobs[1].resolve({ report });
    await resumed;
    app.request('a');
    jobs[2].reject(new Error('模拟断线'));
    await tick();
    assert.equal(app.read('a').phase, 'failed');
    assert.deepEqual(app.read('a').report, report);
    app.poll();
    assert.equal(jobs.length, 3);
});
test('正式作答、评分和行为共同进入报告，少于五题留空，未观察维度不计零分', () => {
    const a = exam('a');
    a.behavior = { rows: [{ seconds: 32, returns: 2, lastEdit: 25 }] };
    a.questionGrades.one.learning = {
        errors: [],
        steps: [],
        abilities: [{ id: 'A03', rating: 3, difficulty: 2, importance: 3, confidence: 'high' }],
    };
    const state = { attempts: [a] };
    const data = inputData(state, a);
    assert.deepEqual(data.questions[0].ratings, [['A03', 3, 2]]);
    assert.equal(data.questions[0].timing.returns, 2);
    assert.equal(data.questions[0].answer, '已列式');
    assert.equal(data.abilities.find((s) => s.id === 'A03').score, null);
    for (let i = 2; i <= 5; i++) {
        const id = 'q' + i;
        a.questions.push({ ...a.questions[0], id });
        a.questionGrades[id] = a.questionGrades.one;
        for (const name of ['modes', 'answers', 'attachments']) a[name].push(a[name][0]);
    }
    const scores = inputData(state, a).abilities;
    assert.equal(scores.find((s) => s.id === 'A03').score, 75);
    assert.equal(scores.find((s) => s.id === 'A08').score, null);
});
test('失分题不重不漏，练习须能跳回有效原题', () => {
    const a = exam('a');
    const data = inputData({ attempts: [a] }, a);
    validate(report, data);
    assert.throws(() => validate({ ...report, sections: [] }, data), /遗漏/);
    assert.throws(() => validate({ ...report, sections: report.sections.concat(report.sections) }, data), /重复/);
    const wrong = structuredClone(report);
    wrong.plan.sessions[0].exercises[0].ref = 2;
    assert.throws(() => validate(wrong, data), /训练题/);
});
