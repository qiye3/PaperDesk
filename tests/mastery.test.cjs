const test = require('node:test');
const assert = require('node:assert/strict');
const {records, topics, profile, summarize} = require('../src/shared/mastery.js');

function session(i, extra = {}) {
    return {id: 'a' + i, stage: 'done', date: '2026-12-11', start: i + 1, minutes: 10,
        questions: [{id: 'q' + i, type: '解答题', folder: '数学/矩阵', tags: ['矩阵'], score: 5, stem: '计算' + i, level: 2, minutes: 1}],
        questionGrades: {['q' + i]: {score: 5}}, times: [40], modes: ['electronic'], ...extra};
}
function rows(attempts) {
    return records({attempts}, 0, '');
}

test('早期练习不算独立，考后辅导不影响掌握，空分和同题重复不抬高样本', () => {
    const old = session(1, {practice: true});
    const tracked = session(2, {practice: true, tutorTracked: true, tutoring: {0: [{review: true, level: 4}]}});
    const missing = session(3, {questionGrades: {}});
    const helped = session(4, {practice: true, tutorTracked: true, tutoring: {0: [{kind: 'hint', level: 1}]}});
    const result = summarize(rows([old, tracked, missing, helped, tracked]));
    assert.equal(result.sample, 2);
    assert.equal(result.assisted, 1);
    assert.equal(result.accuracy, 1);
    assert.equal(result.rate, 0.5);
    assert.equal(result.status, '样本不足');
});

test('熟练需要中高难度独立满分，目录和日期筛选不混入其他样本', () => {
    const attempts = [session(1), session(2), session(3)];
    assert.equal(summarize(rows(attempts)).status, '基本掌握');
    attempts[2].questions[0].level = 3;
    assert.equal(summarize(rows(attempts)).status, '熟练');
    const now = new Date(2026,11,12);
    assert.equal(records({attempts}, 7, '数学', now).length, 3);
    assert.equal(records({attempts}, 7, '数', now).length, 0);
    assert.equal(records({attempts}, 1, '', now).length, 0);
});

test('同类对比去重、排除辅助和不同难度，行为缺失与纸笔题不补零', () => {
    const free = session(1, {practice: true, tutorTracked: true});
    const timed = session(2, {questionGrades: {q2: {score: 2}}, behavior: {rows: [
        {firstAt: 10, firstInput: 35, skipAfter: 8, firstStay: 8, returns: 1, seconds: 70}]}});
    const other = session(3, {modes: ['paper'], behavior: {rows: [{firstAt: 0}]}});
    other.questions[0].level = 4;
    const result = profile(rows([free, free, timed, other]));
    assert.equal(result.match.count, 1);
    assert.equal(result.match.free, 1);
    assert.equal(result.match.timed, 0);
    assert.equal(result.returned, 1);
    assert.equal(result.delay, 25);
    assert.equal(result.axes[3].count, 1);
    assert.equal(profile(rows([free])).delay, null);
    assert.equal(profile(rows([timed])).match.free, null);
});

test('专项练习排除做过的题、同题副本和每日一题', () => {
    const attempts = [session(1)];
    const questions = [1,2,3].map(i => session(i).questions[0]);
    questions.push({...questions[0], id: 'copy'});
    const state = {attempts, questions, papers: [], dailyQuestions: [{date: require('../src/shared/daily-question.js').localDate(), questionId: 'q2'}]};
    const result = topics(state, rows(attempts), '数学', false);
    assert.deepEqual(result[0].fresh.map(q => q.id), ['q3']);
});
