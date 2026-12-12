const test = require('node:test');
const assert = require('node:assert/strict');
const tags = require('../src/shared/tags.js');
const papers = require('../src/renderer/paper-tools.js');
const library = require('../src/renderer/library-tools.js');
const protocol = require('../src/renderer/protocol.js');
const {normalize} = require('../src/shared/question-model.js');
const {encodeBackup, decodeBackup} = require('../src/main/backup.cjs');

function fixture() {
    const original = normalize({id: 'joint', stem: '共享题干', tags: [], subquestions: [
        {id: 'a', stem: '第一问', score: 4},
        {id: 'b', stem: '第二问', score: 6},
    ]});
    const paper = {id: 'P1', sourcePaperId: 'source-1', imported: true, title: '专题卷', questions: [original], minutes: 60, sealed: false};
    const questions = protocol.expand([original]);
    const attempt = {
        id: 'A1', paperId: 'P1', sourcePaperId: 'source-1', questions, title: '专题卷',
        answers: ['原答案 a', '原答案 b'], modes: ['electronic', 'electronic'], times: [1, 2], events: [],
        attachments: [[], []], stage: 'done', date: '2026-12-03',
    };
    return {questions: [], papers: [paper], paperTopics: [], attempts: [attempt], folders: [], settings: {}, active: null};
}

test('复盘标签同步同源小问，收录时保留，不影响其他小问和作答', () => {
    const state = fixture();
    const attempt = state.attempts[0];
    const answers = structuredClone(attempt.answers);
    tags.set(state, {kind: 'attempt', attemptId: 'A1', questionId: 'joint--a'}, ['递推法']);
    assert.deepEqual(attempt.questions[0].tags, ['递推法']);
    assert.deepEqual(attempt.questions[1].tags, []);
    assert.deepEqual(attempt.answers, answers);
    papers.collectAttemptQuestion(state, attempt, 0, normalize, () => 'Q1');
    assert.deepEqual(state.questions[0].tags, ['递推法']);
    tags.set(state, {kind: 'library', id: 'Q1'}, ['条件期望']);
    assert.deepEqual(attempt.questions[0].tags, ['条件期望']);
    assert.deepEqual(state.papers[0].questions[0].subquestions[0].tags, ['条件期望']);
    assert.deepEqual(attempt.questions[1].tags, []);
});

test('综合题整体收录汇总小问标签，分小问标签仍独立', () => {
    const state = fixture();
    tags.set(state, {kind: 'attempt', attemptId: 'A1', questionId: 'joint--b'}, ['对称性']);
    papers.collectPaper(state, 'P1', normalize, () => 'Q1');
    const collected = state.questions[0];
    assert.deepEqual(tags.questionTags(collected), ['对称性']);
    assert.deepEqual(collected.subquestions[0].tags, []);
    assert.deepEqual(collected.subquestions[1].tags, ['对称性']);
    tags.batch(state, ['Q1'], ['对称性'], true);
    assert.deepEqual(state.attempts[0].questions[1].tags, []);
    assert.deepEqual(tags.questionTags(collected), []);
});

test('重复收录关联多个来源后，标签跨来源同步，避免相同题号串题', () => {
    const state = fixture();
    papers.collectAttemptQuestion(state, state.attempts[0], 0, normalize, () => 'Q1');
    const other = structuredClone(state.attempts[0]);
    other.id = 'A2';
    other.paperId = 'P2';
    other.sourcePaperId = 'source-2';
    state.attempts.push(other);
    tags.set(state, {kind: 'attempt', attemptId: 'A2', questionId: 'joint--a'}, ['独立来源']);
    assert.deepEqual(state.questions[0].tags, []);
    papers.collectAttemptQuestion(state, other, 0, normalize, () => 'unused');
    assert.deepEqual(state.questions[0].tags, ['独立来源']);
    tags.set(state, {kind: 'attempt', attemptId: 'A1', questionId: 'joint--a'}, ['独立来源', '联通来源']);
    assert.deepEqual(other.questions[0].tags, ['独立来源', '联通来源']);
});

test('标签精确筛选与目录、搜索组合，支持全部和任一匹配', () => {
    const questions = [
        normalize({id: 'q1', stem: '例题', folder: '数学', tags: ['递推']}),
        normalize({id: 'q2', stem: '例题', folder: '数学/概率', tags: ['递推', '条件期望']}),
        normalize({id: 'q3', stem: '例题', folder: '其他', tags: ['递推法']}),
    ];
    assert.deepEqual(library.filter(questions, {folder: '数学', tags: ['递推', '条件期望']}).map(question => question.id), ['q2']);
    assert.deepEqual(library.filter(questions, {tags: ['递推', '条件期望'], tagMode: 'any'}).map(question => question.id), ['q1', 'q2']);
    assert.deepEqual(library.filter(questions, {tags: ['递推'], query: '不存在'}), []);
});

test('重命名、合并和删除同步常用筛选与题目，备份保留空标签', () => {
    const state = fixture();
    tags.create(state, '暂未使用');
    tags.set(state, {kind: 'attempt', attemptId: 'A1', questionId: 'joint--a'}, ['递推', '条件期望']);
    state.settings.savedFilters = [{name: '我的筛选', tags: ['递推', '条件期望'], tagMode: 'all'}];
    tags.rename(state, '递推', '条件期望');
    assert.deepEqual(state.settings.savedFilters[0].tags, ['条件期望']);
    assert.deepEqual(state.attempts[0].questions[0].tags, ['条件期望']);
    tags.remove(state, '条件期望');
    assert.deepEqual(state.attempts[0].questions[0].tags, []);
    assert.deepEqual(state.settings.savedFilters[0].tags, []);
    assert.deepEqual(decodeBackup(encodeBackup(state)).tagCatalog, ['暂未使用']);
});

test('未作答封存试卷的解法标签不进入标签栏', () => {
    const state = fixture();
    state.attempts = [];
    state.papers[0].sealed = true;
    state.papers[0].questions[0].tags = ['隐含解法'];
    assert.deepEqual(tags.names(state), []);
});
