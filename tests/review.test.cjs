const test = require('node:test');
const assert = require('node:assert/strict');
const review = require('../src/shared/spaced-review.js');
const mistakes = require('../src/shared/mistakes.js');
const daily = require('../src/shared/daily-question.js');
const training = require('../src/shared/training.js');
const analytics = require('../src/shared/analytics.js');
const {encodeBackup, decodeBackup} = require('../src/main/backup.cjs');

function fixture(count = 1) {
    const questions = Array.from({length: count}, (_, i) => ({
        id: 'q' + i, title: '题目' + i, folder: '数学', level: 2, tags: [], score: 5, minutes: 1, stem: '1 + 1',
    }));
    const questionGrades = Object.fromEntries(questions.map(q =>
        [q.id, {score: 0, comment: '批注', diagnosis: {cause: '计算错误', evidence: '符号'}}]));
    const attempt = {
        id: 'a', title: '试卷', date: '2026-12-01', stage: 'done', questions, questionGrades,
        answers: questions.map(() => '0'), modes: questions.map(() => 'electronic'), attachments: questions.map(() => []),
        start: new Date('2026-12-01T12:00:00').getTime(), elapsed: 30, events: [], times: questions.map(() => 10),
        grade: {score: 0, total: 5 * count}, minutes: 10,
    };
    return {settings: {}, folders: ['数学'], questions, papers: [], attempts: [attempt], active: null};
}

test('推荐只抽新题，避开每日题、已做和手动标过的题，题少也不补旧题', () => {
    const state = fixture();
    const today = daily.localDate();
    state.questions = [...state.questions, ...['daily', 'new', 'manual'].map(id => ({...state.questions[0], id}))];
    state.questions.at(-1).status = '部分掌握';
    state.dailyQuestions = [{date: today, questionId: 'daily'}];
    const rules = {minutes: 15, pressure: '标准', newOnly: true, strategy: '随机'};
    assert.deepEqual(training.draw(state, rules).questions.map(q => q.id), ['new']);
    state.mistakes = [{kind: 'manual', libraryQuestionId: 'new', createdAt: '2026-01-01'}];
    assert.equal(training.draw(state, rules).questions.length, 0);
    state.mistakes = [];
    state.questions[2].deletedAt = 'yesterday';
    assert.equal(training.draw(state, rules).questions.length, 0);
    assert.equal(analytics.recommend(state, today).kind, 'calc');
});

test('自动建议可人工改正，主因影响分析且不改原成绩；心理原因只手动设置', () => {
    const state = fixture();
    const original = structuredClone(state.attempts);
    const [record] = mistakes.entries(state);
    assert.deepEqual(record.categoryIds, ['cause-calculation']);
    assert.ok(record.automatic);
    mistakes.save(state, {...record, recordId: record.id}, ['cause-avoidance'], '自己确认');
    assert.equal(mistakes.entries(state)[0].automatic, undefined);
    assert.deepEqual(analytics.summarize(state.attempts, '', state).losses, [['畏难跳过', 5]]);
    assert.deepEqual(state.attempts, original);
    mistakes.removeRecord(state, record.id);
    state.attempts[0].questionGrades.q0.diagnosis.cause = '畏难跳过';
    assert.deepEqual(mistakes.entries(state)[0].categoryIds, []);
});

test('复习按日历跨月推进，忘记回到明天，进度随备份恢复', () => {
    const state = fixture();
    assert.equal(review.queue(state, '2026-12-01').items.length, 0);
    const id = review.queue(state, '2026-12-02').items[0].record.id;
    assert.equal(review.rate(state, id, true, '2026-12-02'), '2026-12-05');
    assert.equal(review.rate(state, id, false, '2026-12-05'), '2026-12-06');
    const restored = decodeBackup(encodeBackup(state));
    const dates = ['2026-12-06', '2026-12-09', '2026-12-16', '2026-12-30', '2027-01-29'];
    for (const [i, date] of dates.entries()) {
        assert.equal(review.rate(restored, id, true, date), dates[i + 1] || null);
    }
    assert.equal(review.queue(restored, '2027-08-20').items.length, 0);
});

test('重复错题合并并优先，后续答对后退出，单日不滚动追加超过五道', () => {
    const state = fixture(8);
    const second = structuredClone(state.attempts[0]);
    second.id = 'b';
    second.start += 1000;
    second.questions = [second.questions[6], second.questions[7]];
    second.questionGrades.q7.score = 5;
    state.attempts.push(second);
    const date = '2026-12-04';
    const queue = review.queue(state, date);
    assert.equal(queue.items[0].record.questionId, 'q6');
    assert.equal(queue.items.length, 5);
    for (const item of queue.items) {
        review.rate(state, item.record.id, true, date);
    }
    assert.equal(review.queue(state, date).items.length, 0);
    assert.equal(review.queue(state, '2026-12-05').items.length, 2);
});
