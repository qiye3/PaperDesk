const test = require('node:test');
const assert = require('node:assert/strict');
const learning = require('../src/shared/learning.js');
const grading = require('../src/shared/grading.js');
const {applyReview, applyHistorical} = require('../src/main/grading-queue.cjs');
const {tools} = require('../src/mcp/catalog.cjs');

function sample() {
    return {
        version: 1,
        steps: [
            {stage: 'MODEL', status: 'correct', evidence: '建立递推式'},
            {stage: 'DERIVE', status: 'incomplete', evidence: '未完成求解'},
            {stage: 'VERIFY', status: 'blocked', evidence: '没有候选根'},
        ],
        abilities: [
            {id: 'A03', rating: 4, difficulty: 3, importance: 3, confidence: 'high', steps: [1]},
            {id: 'A08', rating: null, difficulty: 3, importance: 2, confidence: 'high', steps: [3]},
        ],
        errors: [{code: 'D03', role: 'primary', step: 2, blocks: true, confidence: 'high'}],
        methods: [{id: 'PRO003', step: 1, status: 'used'}],
        check: '如何求根？',
    };
}

function fixture() {
    return {
        id: 'exam', aiGrading: {}, stage: 'done', questions: [{id: 'q', score: 10}], answers: ['F(2)=q²'],
        attachments: [[]], modes: ['electronic'], tutoring: [[{level: 2, review: true}]], tutorTracked: true,
    };
}

test('批改保存与恢复保留步骤、缺测和辅助来源；改分使旧观察退出当前统计', () => {
    const attempt = fixture();
    applyReview({}, attempt, {report: '', grades: [{index: 0, score: 7, comment: '部分完成', learning: sample()}]});
    const saved = JSON.parse(JSON.stringify(attempt));
    grading.validate(saved);
    const rows = learning.records(saved);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].assisted, false);
    assert.equal(rows[1].observed, false);
    assert.equal(rows[1].rating, null);
    grading.setQuestionGrade(saved, 'q', 8, '重评');
    assert.deepEqual(learning.records(saved), []);
    assert.deepEqual(saved.learningHistory[0].learning, sample());
});

test('非法编号、重复观测、引用越界、缺测记零及错误主因均拒绝', () => {
    for (const change of [
        data => data.methods[0].id = 'NEW',
        data => data.abilities.push(data.abilities[0]),
        data => data.errors[0].step = 5,
        data => data.abilities[1].rating = 0,
        data => data.errors[0].role = 'secondary',
        data => data.errors[0].code = 'T01',
        data => data.errors[0].step = 1,
    ]) {
        const data = sample();
        change(data);
        assert.throws(() => learning.validate(data, {score: 10}, 7), /学习诊断/);
    }
});

test('模型的错误诊断不覆盖有效成绩；旧批改保持兼容', () => {
    const attempt = fixture();
    applyReview({}, attempt, {report: '', grades: [{index: 0, score: 10, comment: '满分', learning: sample()}]});
    assert.match(attempt.questionGrades.q.learningIssue, /满分/);
    assert.equal(attempt.grade.score, 10);
    assert.deepEqual(learning.records(attempt), []);
});

test('通过 MCP 导入并验证原子性；满分题可保存成功方法', () => {
    const attempt = fixture();
    const tool = tools.find(item => item.name === 'import_grading');
    const grade = {question_id: 'q', score: 7, comment: '部分完成', learning: sample()};
    const manifest = {kind: 'grading', schema_version: 1, attempt_id: 'exam', grades: [grade]};
    const input = tool.schema.parse({expected_version: 'v', grading: manifest});
    grading.importReview(attempt, input.grading);
    assert.deepEqual(attempt.questionGrades.q.learning, sample());
    grade.score = 10;
    assert.throws(() => grading.importReview(attempt, manifest), /满分/);
    assert.equal(attempt.grade.score, 7);
    grade.learning.errors = [];
    grade.learning.steps.length = 1;
    grade.learning.abilities.length = 1;
    grading.importReview(attempt, manifest);
    assert.equal(attempt.questionGrades.q.learning.methods[0].id, 'PRO003');
    grading.clearQuestionGrade(attempt, 'q');
    assert.equal(learning.records(attempt).length, 0);
});

test('历史补分析只补缺项，保留既有评语和人工归因', () => {
    const attempt = fixture();
    grading.setQuestionGrade(attempt, 'q', 7, '原文');
    attempt.questionGrades.q.diagnosis = {cause: '解题思路'};
    applyHistorical({}, attempt, {report: '', grades: [{index: 0, score: 7, comment: '新文', learning: sample()}]}, {});
    assert.equal(attempt.questionGrades.q.comment, '原文');
    assert.equal(attempt.questionGrades.q.diagnosis.cause, '解题思路');
    assert.deepEqual(attempt.questionGrades.q.learning, sample());
});


test('空答不允许生成推测性能力分，题型模板仅引用已登记步骤', () => {
    const attempt = fixture();
    attempt.answers[0] = '';
    assert.throws(() => learning.forAnswer(sample(), attempt, 0, 0), /空答/);
    const dictionary = learning.dictionary;
    for (const stage of Object.values(dictionary.templates).flat()) {
        assert.ok(dictionary.stages[stage]);
    }
});

test('单题采纳建议和编辑评语保留能力证据，改分只归档一次', () => {
    const attempt = fixture();
    const suggestion = {score: 7, learning: sample()};
    grading.setQuestionGrade(attempt, 'q', 7, '采纳', suggestion);
    grading.setQuestionGrade(attempt, 'q', 7, '补充说明', attempt.questionGrades.q);
    assert.deepEqual(attempt.questionGrades.q.learning, sample());
    assert.equal(attempt.learningHistory, undefined);
    grading.setQuestionGrade(attempt, 'q', 8, '调整分数', attempt.questionGrades.q);
    assert.equal(attempt.learningHistory.length, 1);
    assert.deepEqual(learning.records(attempt), []);
});
