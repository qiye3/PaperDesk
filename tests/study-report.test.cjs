const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createReports, collect, resolveReport } = require('../src/main/study-report.cjs');
const flush = () => new Promise((done) => setImmediate(done));
function setup(t) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'study-report-'));
    t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
    const state = { attempts: [] };
    let version = 0;
    const service = { get: () => state, getVersion: () => version };
    const tasks = [];
    function run(_state, snap, signal) {
        return new Promise((resolve, reject) => tasks.push({ resolve, reject, snap, signal }));
    }
    const create = () => createReports({ directory, service, run, publish: () => {} });
    return { tasks, state, create, bump: () => ++version };
}
const exam = (id) => ({
    id,
    stage: 'done',
    date: '2026-01-01',
    questions: [{ id: 'q', score: 10 }],
    questionGrades: { q: { score: 5 } },
});
test('整卷完成才更新，重启复用报告，练习和无关编辑不触发，重批替换旧任务', async (t) => {
    const { state, tasks, create, bump } = setup(t);
    const app = create();
    const a = exam('exam');
    state.attempts.push(a);
    a.aiGrading = { status: 'queued' };
    app.poll();
    assert.equal(tasks.length, 0);
    a.aiGrading.status = 'done';
    bump();
    app.poll();
    assert.equal(tasks.length, 1);
    a.questionGrades.q.score = 6;
    bump();
    app.poll();
    assert.ok(tasks[0].signal.aborted);
    tasks[1].resolve({ headline: '新' });
    await flush();
    tasks[0].resolve({ headline: '旧' });
    await flush();
    assert.equal(app.read().report.headline, '新');
    app.stop();
    const next = create();
    next.poll();
    assert.equal(next.read().report.headline, '新');
    state.attempts.push({ ...exam('practice'), practice: true });
    bump();
    next.poll();
    assert.equal(tasks.length, 2);
    state.attempts.push(exam('next'));
    bump();
    next.poll();
    assert.equal(tasks.length, 3);
    state.active = {};
    next.poll();
    assert.equal(next.read().phase, 'paused');
    assert.ok(tasks[2].signal.aborted);
    next.stop();
});
test('首次作答只计一次，未观测不补零，拒绝无效的推荐题号', () => {
    const a = exam('first');
    a.questionGrades.q.learning = {
        abilities: [
            { id: 'A03', rating: 2, steps: [1], difficulty: 3 },
            { id: 'A04', rating: null },
        ],
        steps: [{ evidence: '条件' }],
        errors: [],
        check: '自检',
    };
    const stats = collect([{ ...a, id: 'second' }, a]);
    assert.equal(stats.groups.length, 2);
    assert.equal(stats.groups[0].total, 1);
    assert.equal(stats.examples[0].attempt, 'first');
    assert.throws(() => resolveReport(stats, { highlights: [], tasks: [{ example: 89 }] }), /无效/);
});
