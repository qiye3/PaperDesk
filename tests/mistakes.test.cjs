const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const mistakes = require('../src/shared/mistakes.js');
const corrections = require('../src/shared/corrections.js');
const papers = require('../src/renderer/paper-tools.js');
const {normalize} = require('../src/shared/question-model.js');
const {openStore} = require('../src/main/storage.cjs');
const {encodeBackup, decodeBackup} = require('../src/main/backup.cjs');

function fixture() {
    const questions = ['a', 'b', 'c'].map(id => normalize({id, title: id, stem: '题目 ' + id, tags: ['递推法']}));
    const paper = {id: 'P1', sourcePaperId: 'source-1', imported: true, title: '专题卷', questions, minutes: 60, sealed: false};
    const attempt = {
        id: 'A1', paperId: 'P1', sourcePaperId: 'source-1', title: paper.title, date: '2026-12-01', start: 1,
        questions: questions.map(question => ({...structuredClone(question), sourceQuestionId: question.id})),
        answers: ['原答案 a', '原答案 b', '原答案 c'], modes: ['electronic', 'electronic', 'electronic'], times: [1, 2, 3], events: [],
        questionGrades: {a: {score: 0, comment: '错'}, b: {score: 5, comment: '半对'}, c: {score: 10, comment: '正确'}},
    };
    return {
        questions: [normalize({id: 'Q1', title: '阅读题目', stem: '独立的题库题目', tags: ['递推法'], note: '已有笔记'})],
        papers: [paper], paperTopics: [], attempts: [attempt], folders: ['待整理'], settings: {}, active: null,
    };
}

test('错题和半对题自动进入未分类，同题多次作答分别保留', () => {
    const state = fixture();
    state.attempts.push({...structuredClone(state.attempts[0]), id: 'A2', date: '2026-12-02', start: 2});
    const before = structuredClone(state);
    const entries = mistakes.entries(state);
    assert.equal(entries.length, 4);
    assert.equal(new Set(entries.map(record => record.id)).size, 4);
    assert(entries.every(record => !record.categoryIds.length && !record.completed));
    assert.deepEqual(state, before);
});

test('分类和具体错误不修改答案、评分或解法标签，完成状态来自订正', () => {
    const state = fixture();
    const before = structuredClone(state.attempts);
    mistakes.save(state, {kind: 'attempt', attemptId: 'A1', questionId: 'a'}, ['cause-conditions', 'cause-calculation'], '漏了适用条件');
    assert.deepEqual(state.attempts, before);
    assert.deepEqual(state.questions[0].tags, ['递推法']);
    const attempt = state.attempts[0];
    corrections.save(state, corrections.source(state, attempt, attempt.questions[0]), '补上完整证明', true);
    const entries = mistakes.entries(state);
    assert.equal(entries.find(record => record.questionId === 'a').completed, true);
    assert.equal(mistakes.filter(entries, {progress: 'pending'}, mistakes.categories(state)).length, 1);
    assert.equal(mistakes.filter(entries, {category: 'cause-conditions', progress: 'completed'}, mistakes.categories(state)).length, 1);
    assert.equal(mistakes.filter(entries, {query: '适用条件', from: '2026-12-02'}, mistakes.categories(state)).length, 0);
});

test('收录后通过来源关联错因，未收录的其他题目不混入', () => {
    const state = fixture();
    mistakes.save(state, {kind: 'attempt', attemptId: 'A1', questionId: 'a'}, ['cause-conditions'], '条件遗漏');
    papers.collectAttemptQuestion(state, state.attempts[0], 0, normalize, () => 'Q-new');
    assert.equal(mistakes.forQuestion(state, state.questions[1]).length, 1);
    assert.equal(mistakes.forQuestion(state, state.questions[1])[0].note, '条件遗漏');
    assert.equal(mistakes.forQuestion(state, state.questions[0]).length, 0);
});

test('阅读错误有独立订正，多条记录互不覆盖，编辑和删除保留已有订正', () => {
    const state = fixture();
    let serial = 0;
    const uid = () => 'M-' + (++serial);
    const first = mistakes.save(state, {kind: 'manual', questionId: 'Q1'}, ['cause-understanding'], '误读定义', uid);
    const second = mistakes.save(state, {kind: 'manual', questionId: 'Q1'}, [], '漏掉边界', uid);
    assert.equal(mistakes.forQuestion(state, state.questions[0]).length, 2);
    assert.equal(corrections.forQuestion(state, state.questions[0]).length, 2);
    const correction = corrections.get(state, first.attemptId, first.questionId);
    corrections.save(state, correction, '自己的订正内容', true);
    mistakes.save(state, {kind: 'manual', recordId: first.id}, ['cause-conditions'], '补齐定义条件', uid);
    assert.equal(corrections.get(state, first.attemptId, first.questionId).content, '自己的订正内容');
    assert.equal(mistakes.entries(state).find(record => record.id === first.id).completed, true);
    const exportedNote = corrections.exportQuestion(state, state.questions[0]).note;
    assert.match(exportedNote, /## 阅读订正 · 补齐定义条件/);
    assert.match(exportedNote, /自己的订正内容/);
    assert(!exportedNote.includes('第  题'));
    mistakes.removeRecord(state, second.id);
    assert.equal(corrections.get(state, second.attemptId, second.questionId), undefined);
    mistakes.removeRecord(state, first.id);
    assert.equal(corrections.forQuestion(state, state.questions[0])[0].content, '自己的订正内容');
    assert.equal(state.questions[0].note, '已有笔记');
});

test('分类重命名、合并和删除保留错误记录，不影响其他工作区默认分类', () => {
    const state = fixture();
    const category = mistakes.addCategory(state, '公式使用', () => 'cause-custom');
    mistakes.save(state, {kind: 'attempt', attemptId: 'A1', questionId: 'a'}, [category.id, 'cause-conditions'], '原说明');
    mistakes.renameCategory(state, category.id, '公式条件');
    mistakes.removeCategory(state, category.id, 'cause-conditions');
    assert.deepEqual(state.mistakes[0].categoryIds, ['cause-conditions']);
    mistakes.removeCategory(state, 'cause-conditions');
    assert.deepEqual(state.mistakes[0].categoryIds, []);
    assert.equal(state.mistakes[0].note, '原说明');
    const other = fixture();
    mistakes.removeCategory(other, 'cause-conditions');
    mistakes.renameCategory(other, 'cause-understanding', '理解偏差');
    assert.equal(mistakes.categories(fixture())[0].name, '概念理解');
});

test('错因和手动订正随 SQLite 重启、备份恢复保留，损坏分类拒绝写入', () => {
    const state = fixture();
    mistakes.save(state, {kind: 'manual', questionId: 'Q1'}, ['cause-understanding'], '具体错误', () => 'M1');
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-mistakes-'));
    try {
        const filename = path.join(directory, 'workspace.sqlite');
        let store = openStore(filename);
        store.save(state);
        store.close();
        store = openStore(filename);
        const saved = store.load();
        store.close();
        const restored = decodeBackup(encodeBackup(saved));
        assert.deepEqual(restored.mistakes, state.mistakes);
        assert.deepEqual(restored.corrections, state.corrections);
        const broken = structuredClone(state);
        broken.mistakes[0].categoryIds = ['unknown'];
        assert.throws(() => mistakes.validate(broken), /分类/);
    } finally {
        fs.rmSync(directory, {recursive: true, force: true});
    }
});
