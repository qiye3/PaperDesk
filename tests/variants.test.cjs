const test = require('node:test');
const assert = require('node:assert/strict');
const {generate} = require('../src/main/variants.cjs');
const {createExamService} = require('../src/main/exam.cjs');

const original = {id: 'q', title: '加法', stem: '2+3', solution: '5', score: 5, note: '私人笔记'};
const attempt = {id: 'a', questions: [original], answers: ['正式答案'], drafts: ['草稿'],
    questionGrades: {q: {score: 1, comment: '批注'}}};
const state = {questions: [original], attempts: [attempt], papers: [], folders: [], settings: {}};
const request = {questionId: 'q', attemptId: 'a', direction: '方法迁移', difficulty: '相近', count: 1, extra: ''};
const row = {title: '求和', stem: '3+4', solution: '7', explain: '直接相加', rubric: '正确得满分',
    tags: ['加法'], level: 1, minutes: 1, score: 5};

test('独立验题只接收候选题，原题隐私设置生效，保存修正后的答案', async () => {
    for (const history of [true, false]) {
        const prompts = [];
        const set = await generate(state, {...request, history}, new AbortController().signal, () => {},
            async (_, signal, schema, prepare) => {
                prompts.push((await prepare()).prompt);
                return prompts.length === 1 ? {questions: [{...row, solution: '6'}]} : {questions: [row], passed: true};
            });
        assert.equal(prompts.length, 2);
        for (const value of ['批注', '正式答案']) {
            assert.equal(prompts[0].includes(value), history);
            assert.equal(prompts[1].includes(value), false);
        }
        assert.doesNotMatch(prompts.join(''), /私人笔记|草稿/);
        assert.equal(set.questions[0].solution, '7');
        assert.equal(set.origin.libraryId, original.id);
        assert.equal(state.questions.length, 1);
    }
});

test('进行中的考试、重复题、验题失败和取消都不产生变式', async () => {
    const controller = new AbortController();
    const run = (input, invoke) => generate(input, request, controller.signal, () => {}, invoke);
    await assert.rejects(run({...state, active: {}}, assert.fail), /完成当前/);
    await assert.rejects(run(state, async () => ({questions: [{...row, stem: '2 + 3'}]})), /重复/);
    await assert.rejects(run(state, async () => ({questions: [row], passed: false})), /验题未通过/);
    await assert.rejects(run(state, async () => {
        controller.abort();
        return {questions: [row]};
    }), /abort/i);
});

test('不限时变式在交卷后按勾选状态排队批改', () => {
    for (const autoGrade of [null, {model: 'gpt-6.1-sol', effort: 'medium'}]) {
        const service = createExamService({load: () => structuredClone(state), save() {}});
        const training = {kind: 'variant', autoGrade};
        service.startExam({id: 'v', title: '变式', stage: 'exam', questions: [original], practice: true, minutes: 5, training}, {});
        service.transition('v', 'exam');
        assert.equal(service.get().attempts.at(-1).aiGrading?.status, autoGrade ? 'queued' : undefined);
    }
});

test('旧配置分别继承，批改、出题和验题互不覆盖，任务中途修改只影响下次', async () => {
    const {update, preferences} = require('../src/shared/codex-settings.js');
    const input = {...state, settings: {codexModel: 'gpt-old', codexEffort: 'high'}};
    const grading = {model: 'gpt-grade', effort: 'low'};
    const generation = {model: 'gpt-create', effort: 'medium'};
    const review = {model: 'gpt-check', effort: 'xhigh'};
    update(input, 'grading', grading);
    assert.deepEqual(preferences(input, 'review'), {model: 'gpt-old', effort: 'high'});
    update(input, 'generation', generation);
    update(input, 'review', review);
    assert.deepEqual(preferences(input), grading);
    const calls = [];
    await generate(input, request, new AbortController().signal, () => update(input, 'review', grading),
        async config => {
            calls.push(config);
            return {questions: [row], passed: true};
        });
    assert.deepEqual(calls, [generation, review]);
    assert.deepEqual(preferences(input, 'review'), grading);
});
