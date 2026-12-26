const test = require('node:test');
const assert = require('node:assert/strict');
const solutions = require('../src/shared/solutions.js');
const {expand} = require('../src/renderer/protocol.js');
const {withAttempt} = require('../src/shared/corrections.js');

function sample() {
    const q = {id: 'Q061', stem: '抛硬币', options: ['A', 'B'], solution: ' ', explain: ''};
    const paper = {id: 'P', questions: [q]};
    const state = {questions: [{...q, solution: '答案', explain: '推导', note: '私人笔记'}]};
    const attempt = {id: 'A', stage: 'done', paperId: 'P', questions: expand([q])};
    return {state, paper, attempt};
}

test('题库只补空字段，保留独立题解，读取不回写，题库后续修改可见', () => {
    const {state, paper, attempt} = sample();
    attempt.questions[0].solution = '独立答案';
    const before = structuredClone({paper, attempt});
    assert.equal(solutions.paper(state, paper).questions[0].solution, '答案');
    const resolved = withAttempt(state, attempt).questions[0];
    assert.equal(resolved.solution, '独立答案');
    assert.equal(resolved.explain, '推导');
    assert.equal(resolved.note, undefined);
    state.questions[0].explain = '新推导';
    assert.equal(solutions.question(state, attempt, attempt.questions[0]).explain, '新推导');
    assert.deepEqual({paper, attempt}, before);
});

test('题干或选项不同不套用，正式考试、暂停、补交和封存不补充', () => {
    const {state, paper, attempt} = sample();
    for (const active of [{stage: 'exam'}, {stage: 'exam', paused: true}, {stage: 'upload'}]) {
        assert.equal(solutions.archived({...state, active}, attempt), attempt);
        assert.equal(solutions.paper({...state, active}, paper), paper);
    }
    paper.sealed = true;
    assert.equal(solutions.paper(state, paper), paper);
    for (const patch of [{stem: '另一题'}, {options: ['B', 'A']}, {id: 'Q062'}]) {
        const questions = [{...state.questions[0], ...patch}];
        assert.equal(solutions.archived({questions}, attempt).questions[0].explain, '');
    }
});

test('按来源与小问匹配整题和单独收录的小问，重复来源不猜测', () => {
    const root = {id: 'q', stem: '母题', subquestions: [{id: 'a', stem: '第一问'}, {id: 'b', stem: '第二问'}]};
    const paper = {id: 'P', sourcePaperId: 'book', imported: true, questions: [root]};
    const attempt = {stage: 'done', paperId: 'P', sourcePaperId: 'book', questions: expand([root]).reverse()};
    const origin = {paperKey: 'book', questionId: 'q'};
    const item = {...root, id: 'lib', subquestions: [{...root.subquestions[0], solution: '甲'}], paperOrigins: [origin]};
    const part = {...attempt.questions[0], id: 'single', solution: '乙', paperOrigins: [{...origin, partId: 'b'}]};
    const state = {questions: [item, part]};
    assert.deepEqual(solutions.archived(state, attempt).questions.map(q => q.solution), ['乙', '甲']);
    assert.deepEqual(solutions.paper(state, paper).questions[0].subquestions.map(q => q.solution), ['甲', '乙']);
    state.questions.push({...part, id: 'other', solution: '冲突'});
    assert.equal(solutions.archived(state, attempt).questions[0].solution, undefined);
});
