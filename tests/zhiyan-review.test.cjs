const test = require('node:test');
const assert = require('node:assert/strict');
const {analyze} = require('../src/shared/zhiyan-review.js');
const mistakes = require('../src/shared/mistakes.js');

function fixture() {
    const questions = [['x'], ['x'], ['x', 'y'], [], ['y'], ['x']].map((ids, index) => ({
        id: 'q' + index, zhiyanPages: ids.map(id => ({id, title: id}))
    }));
    const attempt = {
        id: 'a', stage: 'done', minutes: 10, start: 1000,
        questions: questions.map(({id}) => ({id: id + '--part', sourceQuestionId: id, score: 5, stem: id})),
        questionGrades: {}
    };
    [2, 5, 0, 0, 1, null].forEach((score, index) => {
        const cause = index === 0 ? '计算错误' : '知识理解';
        attempt.questionGrades[attempt.questions[index].id] = {score, diagnosis: {cause}};
    });
    return {questions, papers: [], attempts: [attempt]};
}

test('只归因单页题，综合题追溯母题，多页与未关联题各计一次', () => {
    const state = fixture();
    const report = analyze(state, state.attempts[0]);
    assert.equal(report.missed, 4);
    assert.equal(report.unlinked, 1);
    assert.equal(report.shared.length, 1);
    assert.deepEqual(report.topics.map(topic => topic.page.id), ['y', 'x']);
    assert.equal(report.topics[1].accuracy, 0.5);
    assert.equal(report.topics[1].count, 2);
    assert.equal(report.topics[1].concepts, 0);
});

test('人工归因优先，撤销批改后即时移除，辅助状态未知不算独立', () => {
    const state = fixture();
    const [attempt] = state.attempts;
    attempt.practice = true;
    state.mistakes = [{kind: 'attempt', id: mistakes.identity('a', 'q4--part'), categoryIds: ['cause-conditions']}];
    const report = analyze(state, attempt);
    assert.equal(report.topics[1].errors[0].cause, '审题偏差');
    assert.equal(report.topics[1].accuracy, null);
    delete attempt.questionGrades['q4--part'];
    assert.equal(analyze(state, attempt).topics.length, 1);
});

test('导入卷同号不关联，正式场次与未归档记录不展示', () => {
    const state = fixture();
    const [attempt] = state.attempts;
    attempt.paperId = 'external';
    state.papers.push({id: 'external', imported: true});
    assert.equal(analyze(state, attempt).unlinked, 4);
    assert.equal(analyze({...state, active: {stage: 'upload'}}, attempt), null);
    assert.equal(analyze(state, {...attempt, stage: 'exam'}), null);
});
