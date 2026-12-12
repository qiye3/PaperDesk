const test = require('node:test');
const assert = require('node:assert/strict');
const training = require('../src/shared/training.js');
const {createExamService} = require('../src/main/exam.cjs');
const {encodeBackup, decodeBackup} = require('../src/main/backup.cjs');

test('精确判分支持分数、四则和有限小数，拒绝非法输入', () => {
    for (const input of ['1/2', '2/4', '0.50', '(-1+2)÷2', '.1 + .2 × 2']) {
        assert.equal(training.parseAnswer(input), '1/2');
    }
    for (const input of ['', '2/0', '1 2', '2+', 'Math.random()', '(3', '2.3.4']) {
        assert.throws(() => training.parseAnswer(input), training.ExpressionError);
    }
    for (const topic of training.topics) {
        const rules = {seed: 42, topic};
        const question = training.calculation(rules, 3);
        assert.equal(question.title, topic);
        assert.equal(training.parseAnswer(question.solution), question.solution);
        assert.deepEqual(question, training.calculation(rules, 3));
    }
});

test('限时抽题按照压力预算选题，识别最近错题并排除回收站', () => {
    const questions = Array.from({length: 24}, (_, index) => ({
        id: 'Q' + index, folder: '数学/概率', tags: ['期望'], level: 2, score: 5, minutes: 1,
    }));
    questions[0].deletedAt = '2026-01-01';
    const state = {questions, papers: [], attempts: [{
        practice: true, start: 1, questions: [questions[19]], questionGrades: {Q19: {score: 2}},
    }]};
    const rules = {minutes: 10, folder: '数学', tag: '期望', level: '基础', strategy: '优先错题'};
    for (const [pressure, expected] of Object.entries({宽松: 8, 标准: 10, 紧张: 15, 极限: 20})) {
        const draw = training.draw(state, {...rules, pressure}, () => 0);
        assert.equal(draw.questions.length, expected);
        assert.equal(draw.questions[0].id, 'Q19');
        assert.ok(!draw.questions.includes(questions[0]));
    }
    assert.equal(training.draw(state, {...rules, pressure: '标准', tag: '其他'}).questions.length, 0);
});

test('主进程拒绝暂停和规则覆盖，跨版本补题，重启后到时锁卷并备份成绩', () => {
    const rules = {kind: 'calc', allowPause: false, seed: 54};
    const active = {id: 'A1', title: '速练', minutes: 5, stage: 'exam', training: rules,
        questions: [training.calculation(rules, 0)]};
    let now = 1000;
    let snapshot;
    const store = {load: () => snapshot, save: state => { snapshot = structuredClone(state); }};
    let service = createExamService(store, () => now);
    service.commit({questions: [], folders: [], papers: [], settings: {}, attempts: [], active});
    const attempt = structuredClone(service.get().active);
    attempt.answers[0] = attempt.questions[0].solution;
    training.appendCalculation(attempt);
    attempt.marks[1] = true;
    training.appendCalculation(attempt);
    attempt.index = 2;
    attempt.training.allowPause = true;
    attempt.deadline += 10000;
    attempt.revision = 1;
    assert.ok(service.commitActive(attempt).accepted);
    assert.throws(() => service.setPaused('A1', true), /禁止暂停/);
    service = createExamService(store, () => now);
    assert.equal(service.get().active.questions[2].solution, attempt.questions[2].solution);
    now = 301000;
    assert.equal(service.commitActive(attempt).accepted, false);
    const state = decodeBackup(encodeBackup(service.get()));
    const archived = state.attempts[0];
    assert.equal(archived.questions.length, 2);
    assert.equal(archived.grade.score, 1);
    assert.equal(archived.grade.total, 2);
    assert.equal(archived.elapsed, 300);
    assert.equal(state.questions.length, 0);
});

test('到时未完成的表达式保留原文并等待复核', () => {
    const rules = {kind: 'calc', seed: 22};
    const attempt = {id: 'A2', index: 0, questions: [training.calculation(rules, 0)], training: rules, answers: ['3/']};
    training.gradeCalculations(attempt);
    assert.equal(attempt.answers[0], '3/');
    assert.equal(attempt.grade, undefined);
});

test('速练回看首题时交卷，保留跳过题和作答位置，仅移除未动笔的末题', () => {
    const attempt = {
        id: 'review', index: 0, training: {kind: 'calc', seed: 13},
        questions: [], answers: [], times: [], marks: [], modes: [], drafts: [], attachments: [],
    };
    training.appendCalculation(attempt);
    attempt.answers[0] = attempt.questions[0].solution;
    training.appendCalculation(attempt);
    training.appendCalculation(attempt);
    training.gradeCalculations(attempt);
    assert.equal(attempt.index, 0);
    assert.equal(attempt.questions.length, 2);
    assert.equal(attempt.grade.total, 2);
    assert.equal(attempt.grade.score, 1);
});
