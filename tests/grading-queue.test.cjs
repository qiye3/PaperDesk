const test = require('node:test');
const assert = require('node:assert/strict');
const {createExamService} = require('../src/main/exam.cjs');
const {createQueue, validateResult} = require('../src/main/grading-queue.cjs');
const grading = require('../src/shared/grading.js');

const config = {model: 'gpt-6.1-sol', effort: 'medium'};
const result = {grades: [{index: 0, score: 3, comment: '正确'}, {index: 1, score: 0, comment: '错误'}], report: '复盘'};

function setup(autoGrade = config) {
    let now = 1000;
    const service = createExamService({load: () => null, save() {}, saveFormDrafts() {}}, () => now);
    const questions = ['a', 'b'].map(id => ({id, title: id, stem: '1+1', score: 3}));
    const active = {id: 'exam', title: '样例', minutes: 2, stage: 'exam', questions, training: {kind: 'mock', autoGrade}};
    service.commit({questions, folders: [], papers: [], attempts: [], settings: {}, active});
    service.commitActive({id: 'exam', answers: ['2', '1']});
    return {service, expire() { now = 122000; service.tick(); }};
}

function queue(service, run) {
    return createQueue({service, run, prepare: async () => {}, publish() {}, progress() {}});
}

test('未勾选时不发任务，勾选后到时归档并按快照批改', async () => {
    const off = setup(null);
    off.expire();
    assert.equal(off.service.get().attempts[0].aiGrading, undefined);
    const {service, expire} = setup();
    let calls = 0;
    const worker = queue(service, async attempt => {
        calls++;
        assert.equal(attempt.aiGrading.model, 'gpt-6.1-sol');
        assert.equal(attempt.aiGrading.effort, 'medium');
        return result;
    });
    await worker.poll();
    assert.equal(calls, 0);
    expire();
    await worker.poll();
    await worker.poll();
    const saved = service.get().attempts[0];
    assert.equal(saved.grade.score, 3);
    assert.equal(saved.report, '复盘');
    assert.equal(saved.aiGrading.status, 'done');
    assert.equal(calls, 1);
});

test('补交结束才可批改，缺失的手写答案留待复核', async () => {
    const {service} = setup();
    service.commitActive({id: 'exam', modes: ['electronic', 'paper']});
    service.transition('exam', 'exam');
    let calls = 0;
    const worker = queue(service, async () => {
        calls++;
        return result;
    });
    await worker.poll();
    assert.equal(calls, 0);
    service.transition('exam', 'upload');
    await worker.poll();
    await worker.poll();
    const saved = service.get().attempts[0];
    assert.equal(saved.questionGrades.b.score, null);
    assert.equal(saved.aiGrading.status, 'partial');
    assert.equal(saved.grade, undefined);
});

test('人工成绩和草稿优先，下一场考试期间不写入也不重复发题', async () => {
    const {service, expire} = setup();
    expire();
    let calls = 0;
    const worker = queue(service, async () => {
        calls++;
        return result;
    });
    await worker.poll();
    const state = structuredClone(service.get());
    grading.setQuestionGrade(state.attempts[0], 'a', 1, '人工评分');
    state.active = {id: 'other', stage: 'exam', questions: state.questions, minutes: 2};
    service.commit(state);
    service.replaceFormDrafts({'grading:exam:b': {fields: {}}});
    await worker.poll();
    assert.equal(service.get().attempts[0].aiGrading.status, 'queued');
    service.transition('other', 'exam');
    await worker.poll();
    const attempt = service.get().attempts[0];
    assert.equal(attempt.questionGrades.a.comment, '人工评分');
    assert.equal(attempt.questionGrades.b, undefined);
    assert.equal(attempt.aiGrading.status, 'partial');
    assert.equal(calls, 1);
});

test('重复题号和越界评分不落库，原答案仍可重试', async () => {
    const {service, expire} = setup();
    expire();
    assert.throws(() => validateResult({...result, grades: [result.grades[0], result.grades[0]]}, service.get().attempts[0]));
    const worker = queue(service, async () => ({...result, grades: [result.grades[0], {...result.grades[1], score: 9}]}));
    await worker.poll();
    await worker.poll();
    const saved = service.get().attempts[0];
    assert.equal(saved.aiGrading.status, 'failed');
    assert.deepEqual(saved.answers, ['2', '1']);
    assert.equal(saved.questionGrades, undefined);
});
