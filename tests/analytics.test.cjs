const test = require('node:test');
const assert = require('node:assert/strict');
const {history, summarize, recommend} = require('../src/shared/analytics.js');
const {analyze} = require('../src/shared/diagnosis.js');
const {applyHistorical} = require('../src/main/grading-queue.cjs');

function sample(fields = {}) {
    return {
        id: 'a', date: '2026-12-12', stage: 'done', minutes: 10, elapsed: 300, times: [120, 0],
        questions: [{id: 'x', score: 5, minutes: 1, folder: '数学/概率', level: 1},
            {id: 'y', score: 5, minutes: 1, folder: '英语', level: 3}],
        answers: ['1', ''], attachments: [[], []], modes: ['electronic', 'electronic'],
        questionGrades: {x: {score: 5, comment: '原评语'}, y: {score: 0, comment: ''}}, ...fields,
    };
}

test('按记录日期筛选自然日，排除自由练习，目录含子目录', () => {
    const state = {attempts: [sample(), sample({date: '2026-12-06'}), sample({date: '2026-12-05'}), sample({practice: true})]};
    const selected = history(state, 7, new Date(2026, 11, 12));
    assert.equal(selected.length, 2);
    const {metrics} = summarize(selected, '数学');
    assert.deepEqual(metrics.basic, [2, 2]);
    assert.deepEqual(metrics.efficiency, [200, 4]);
    assert.deepEqual(metrics.over, [2, 2]);
    assert.equal(summarize(selected, '数').sessions.length, 0);
});

test('长短卷等权、无时长导入卷和未批题不拉低成绩，纸笔未交不算空白', () => {
    const a = sample();
    const b = sample({questionGrades: {x: {score: 5}, y: {score: 95}}});
    b.questions[1].score = 95;
    const missing = sample({questionGrades: {}, modes: ['electronic', 'mixed']});
    const imported = sample({minutes: null, elapsed: 0});
    const {metrics, sessions} = summarize([a, b, missing, imported]);
    assert.deepEqual(metrics.score, [150, 200]);
    assert.deepEqual(metrics.efficiency, [150, 10]);
    assert.deepEqual(metrics.blank, [3, 7]);
    assert.deepEqual(sessions[2].metrics.score, [0, 0]);
    assert.equal(analyze(a).rows[1].status, '空白');
    assert.equal(analyze(a).rows[0].visit.firstStay, undefined);
});

test('推荐按表现调整，题库为空仍能直接速练', () => {
    const state = {questions: sample().questions, attempts: [sample(), sample()]};
    assert.equal(recommend(state, 'today').kind, 'calc');
    state.questions.push({id: 'new', minutes: 3, level: 1});
    assert.equal(recommend(state, 'today').minutes, 10);
    state.attempts = [sample({training: {kind: 'calc'}}), sample({training: {kind: 'calc'}}), sample({training: {kind: 'calc'}})];
    assert.equal(recommend(state, 'today').kind, 'calc');
    assert.equal(recommend({questions: [], attempts: []}, 'today').kind, 'calc');
});

test('历史补分析只补空缺，保留原评语、报告与草稿，原分冲突拒绝合并', () => {
    const a = sample({questionGrades: {x: {score: 3, comment: '原评语'}}, report: '原报告'});
    const result = {report: '新建议', grades: [{index: 0, score: 2, comment: '', cause: '计算错误', evidence: '算错'}, {index: 1, score: 0, comment: '空白'}]};
    assert.throws(() => applyHistorical({}, a, result, {}));
    result.grades[0].score = 3;
    const draft = structuredClone(a);
    applyHistorical({formDrafts: {'grading:a:y': {}}}, draft, result, {});
    assert.equal(draft.questionGrades.y, undefined);
    applyHistorical({}, a, result, {});
    assert.equal(a.grade.score, 3);
    assert.equal(a.questionGrades.x.comment, '原评语');
    assert.equal(a.questionGrades.x.diagnosis.cause, '计算错误');
    assert.equal(a.report, '原报告');
    assert.equal(a.historicalAnalysis.report, '新建议');
    assert.throws(() => applyHistorical({}, a, result, {}));
});
