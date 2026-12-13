const test = require('node:test');
const assert = require('node:assert/strict');
const {related} = require('../src/main/zhiyan.cjs');

function attempt(start, score) {
    const question = {id: 'one', stem: '示例', score: 5, level: 3, tags: []};
    return {
        id: 'attempt-' + start, date: '2026-12-12', stage: 'done',
        start, minutes: 10, questions: [question], questionGrades: {one: {score}}
    };
}

test('从当前关联回查历史，重复作答取最近结果，未评分不算新题或错题', () => {
    const questions = ['one', 'two', 'three'].map(id => ({id, zhiyanPages: [{id: 'page'}]}));
    const pending = attempt(4, null);
    pending.questions[0].id = 'two';
    const attempts = [attempt(1, 0), attempt(2, 5), pending];
    const result = related({questions, attempts}, 'page');
    assert.deepEqual(result.questions.map(item => item.outcome), ['上次满分', '待评分', '未练习']);
    assert.equal(result.mastery.tried, 2);
    assert.equal(result.mastery.accuracy, 0.5);
    assert.equal(result.mastery.status, '样本不足');
    assert.equal(result.mastery.reason, '1 / 3 道有效样本');
    assert.equal(related({questions, attempts}, 'other').mastery.tried, 0);
});

test('关联综合题按母题返回一次，小题失分可重练，正式场次不返回统计', () => {
    const session = attempt(1, 5);
    session.questions = ['a', 'b'].map(id => ({id, sourceQuestionId: 'one', stem: id, score: 5}));
    session.questionGrades = {a: {score: 5}, b: {score: 2}};
    const state = {questions: [{id: 'one', zhiyanPages: [{id: 'page'}]}], attempts: [session]};
    const result = related(state, 'page');
    assert.equal(result.mastery.tried, 1);
    assert.equal(result.questions[0].outcome, '上次未满分');
    state.active = {stage: 'upload'};
    assert.equal(related(state, 'page').mastery, undefined);
});
