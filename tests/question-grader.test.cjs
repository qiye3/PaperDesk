const test = require('node:test');
const assert = require('node:assert/strict');
const {createQuestionGrader} = require('../src/main/question-grader.cjs');

const request = {attemptId: 'a', questionId: 'y', index: 1};
function setup() {
    const attempt = {id: 'a', stage: 'done', questions: [{id: 'x'}, {id: 'y', score: 5}],
        modes: ['electronic', 'mixed'], attachments: [[{name: 'other'}], [{name: 'own'}]],
        answers: ['other', 'own'], drafts: ['x', 'y'], questionGrades: {y: {score: 4}}};
    return {settings: {codexProfiles: {grading: {model: 'gpt-test', effort: 'high'}}}, attempts: [attempt]};
}
test('只批选中的题，沿用批改配置，保留原分和其他题', async () => {
    const state = setup();
    const before = structuredClone(state);
    const grader = createQuestionGrader({get: () => state}, async item => {
        assert.deepEqual(item.aiGrading, {model: 'gpt-test', effort: 'high'});
        assert.deepEqual(item.answers, ['own']);
        assert.deepEqual(item.attachments, [[{name: 'own'}]]);
        assert.equal(item.questions.length, 1);
        assert.equal(item.drafts, undefined);
        return {report: '', grades: [{index: 0, score: 3, comment: '扣分', cause: '计算错误', evidence: '算错', advice: '复核'}]};
    });
    const result = await grader.suggest(request);
    assert.equal(result.score, 3);
    assert.equal(result.diagnosis.cause, '计算错误');
    assert.deepEqual(state, before);
});
test('考试期间、题号变化、整卷排队、纸笔缺附件不发请求', async () => {
    const state = setup();
    const grader = createQuestionGrader({get: () => state}, assert.fail);
    state.active = {};
    await assert.rejects(grader.suggest(request), /完成当前/);
    state.active = null;
    await assert.rejects(grader.suggest({...request,index:0}), /变化/);
    const attempt = state.attempts[0];
    attempt.aiGrading = {status:'queued'};
    await assert.rejects(grader.suggest(request), /整卷/);
    attempt.aiGrading = null;
    attempt.modes[1] = 'paper';
    attempt.attachments[1] = [];
    await assert.rejects(grader.suggest(request), /缺少/);
});
test('取消请求丢弃结果，拒绝超出满分的建议', async () => {
    const state = setup();
    const grader = createQuestionGrader({get: () => state}, async () => ({
        report: '', grades: [{index:0, score:6, comment:''}],
    }));
    const pending = grader.suggest(request);
    grader.cancel();
    await assert.rejects(pending, /abort/i);
    await assert.rejects(grader.suggest(request), /分数/);
});

test('单题与整卷串行复用同一个专用会话，重启后仍按 ID 续用', async t => {
    const fs = require('node:fs');
    const path = require('node:path');
    const {randomUUID} = require('node:crypto');
    const {createSession, executables} = require('../src/main/codex-grader.cjs');
    if (!executables.some(fs.existsSync)) return t.skip('未安装本机 Codex CLI');
    const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'pd-grade-test-'));
    t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
    const id = randomUUID();
    const calls = [];
    let running = false;
    async function execute(binary, cwd, args) {
        assert.equal(running, false);
        running = true;
        calls.push(args);
        await new Promise(resolve => setImmediate(resolve));
        fs.writeFileSync(args[args.indexOf('-o') + 1], '{}');
        running = false;
        return id;
    }
    const attempt = setup().attempts[0];
    attempt.attachments = [[], []];
    attempt.aiGrading = {model: 'gpt-test', effort: 'medium'};
    const signal = new AbortController().signal;
    const run = createSession(dir, execute);
    await Promise.all([run(attempt, signal, {single:true}), run(attempt, signal)]);
    await createSession(dir, execute)(attempt, signal);
    assert.deepEqual(calls.map(args => args.includes('resume') && args.includes(id)), [false, true, true]);
    assert.ok(calls.every(args => !args.includes('--last')));
});

test('自动选择配置目录，手动切换时仅续用本目录的批改会话', async t => {
    const fs = require('node:fs');
    const path = require('node:path');
    const {codexHome, setProfileReader} = require('../src/main/codex-grader.cjs');
    const session = require('../src/main/codex-session.cjs');
    const directory = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'pd-profile-'));
    t.after(() => fs.rmSync(directory, {recursive: true, force: true}));
    t.after(() => setProfileReader(() => 'auto'));
    assert.equal(codexHome(directory), path.join(directory, '.codex'));
    fs.mkdirSync(path.join(directory, '.codex-e'));
    fs.writeFileSync(path.join(directory, '.codex-e', 'auth.json'), '{}');
    assert.equal(codexHome(directory), path.join(directory, '.codex-e'));

    const sessions = new Map();
    async function execute(binary, cwd, args, prompt, signal, timeout, profileHome) {
        const profile = path.basename(profileHome);
        const resumed = args.includes('resume') ? args.at(-2) : undefined;
        assert.equal(resumed, sessions.get(profile));
        const id = crypto.randomUUID();
        sessions.set(profile, id);
        fs.writeFileSync(args[args.indexOf('-o') + 1], '{}');
        return id;
    }
    for (const profile of ['.codex', '.codex-e', '.codex', '.codex-e']) {
        setProfileReader(() => profile);
        await session.invoke(directory, {model: 'gpt-test', effort: 'medium'}, new AbortController().signal, {}, '批改', execute);
        assert.ok(sessions.has(profile));
    }
});
