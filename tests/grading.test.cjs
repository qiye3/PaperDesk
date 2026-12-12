const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const grading = require('../src/shared/grading.js');
const papers = require('../src/renderer/paper-tools.js');
const {encodeBackup, decodeBackup, validateRestorableState} = require('../src/main/backup.cjs');
const {openStore} = require('../src/main/storage.cjs');
const {createExamService} = require('../src/main/exam.cjs');
const {DatabaseSync} = require('node:sqlite');

function attempt() {
    const questions = [4, 6].map((score, index) => ({
        id: 'joint--' + index, sourceQuestionId: 'joint', partId: String(index), number: '1.' + (index + 1),
        title: '小问', stem: '共享题干和小问', score, folder: '数学', tags: [], options: [],
    }));
    return {id: 'A1', title: '试卷', paperId: 'P1', questions, answers: ['', ''], modes: ['paper', 'paper'],
        times: [1, 1], events: [], attachments: [[], []], stage: 'done'};
}

test('individual scores count zero, leave blanks pending and sum without decimal drift', () => {
    const record = attempt();
    grading.setQuestionGrade(record, 'joint--0', 0, '推导错误');
    assert.equal(grading.summary(record).gradedCount, 1);
    assert.equal(papers.hasGrade(record), false);
    assert.equal(record.grade, undefined);
    grading.setQuestionGrade(record, 'joint--1', null, '需要补充依据');
    assert.equal(grading.summary(record).complete, false);
    grading.setQuestionGrade(record, 'joint--0', 0.1, '第一问');
    grading.setQuestionGrade(record, 'joint--1', 0.2, '第二问');
    assert.equal(record.grade.score, 0.3);
    assert.equal(record.grade.total, 10);
    assert.equal(papers.hasGrade(record), true);
    grading.clearQuestionGrade(record, 'joint--1');
    assert.equal(record.grade, undefined);
    assert.equal(grading.summary(record).gradedCount, 1);
    assert.throws(() => grading.setQuestionGrade(record, 'joint--0', 5, ''), /分数/);
});

test('correct, partial and incorrect judgments follow the score and keep ungraded questions separate', () => {
    const record = attempt();
    assert.equal(grading.outcome(null, 4), 'pending');
    assert.equal(grading.outcome(0, 4), 'incorrect');
    assert.equal(grading.outcome(3, 4), 'partial');
    assert.equal(grading.outcome(4, 4), 'correct');
    assert.equal(grading.outcome(5, 4), 'pending');
    assert.deepEqual(grading.summary(record).outcomes, {correct: 0, partial: 0, incorrect: 0, pending: 2});
    grading.setQuestionGrade(record, 'joint--0', 4, '正确');
    grading.setQuestionGrade(record, 'joint--1', 3, '部分正确');
    assert.deepEqual(grading.summary(record).outcomes, {correct: 1, partial: 1, incorrect: 0, pending: 0});
    grading.setQuestionGrade(record, 'joint--0', 0, '错误');
    assert.deepEqual(grading.summary(record).outcomes, {correct: 0, partial: 1, incorrect: 1, pending: 0});
    grading.clearQuestionGrade(record, 'joint--0');
    assert.deepEqual(grading.summary(record).outcomes, {correct: 0, partial: 1, incorrect: 0, pending: 1});
});

test('old overall grades remain intact until individually regraded and are retained separately', () => {
    const record = attempt();
    record.grade = {score: 8, total: 10, gradedAt: 'old'};
    assert.equal(grading.summary(record).legacyOnly, true);
    assert.equal(papers.hasGrade(record), true);
    grading.setQuestionGrade(record, 'joint--0', 3, '扣一分');
    assert.deepEqual(record.legacyGrade, {score: 8, total: 10, gradedAt: 'old'});
    assert.equal(record.grade, undefined);
    assert.equal(grading.summary(record).complete, false);
    grading.setQuestionGrade(record, 'joint--1', 4, '扣两分');
    assert.equal(record.grade.score, 7);
    assert.equal(record.legacyGrade.score, 8);
});

test('review import matches the exact attempt and each independent part before applying changes', () => {
    const record = attempt();
    const review = {kind: 'grading', schema_version: 1, attempt_id: 'A1', report: '整卷意见', grades: [
        {question_id: 'joint', part_id: '0', score: 3, comment: '**扣分**'},
        {question_id: 'joint', part_id: '1', score: 5, comment: '$x=1$'},
    ]};
    const before = structuredClone(record);
    assert.throws(() => grading.importReview(record, {...review, attempt_id: 'A2'}), /本次作答/);
    const invalid = structuredClone(review);
    invalid.grades[1].score = 7;
    assert.throws(() => grading.importReview(record, invalid), /分数/);
    assert.deepEqual(record, before);
    const duplicate = structuredClone(review);
    duplicate.grades.push(duplicate.grades[0]);
    assert.throws(() => grading.importReview(record, duplicate), /重复/);
    assert.deepEqual(record, before);
    assert.deepEqual(grading.importReview(record, review), ['joint--0', 'joint--1']);
    assert.equal(record.grade.score, 8);
    assert.equal(record.report, '整卷意见');
    assert.equal(record.questionGrades['joint--1'].comment, '$x=1$');
});

test('individual grades, comments and original images survive SQLite restart and full backup', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'paperdesk-grading-'));
    const file = path.join(directory, 'exam.sqlite');
    const record = attempt();
    const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    record.attachments[0].push({name: '手写.png', data: image, rotation: 90});
    grading.setQuestionGrade(record, 'joint--0', 4, '步骤完整');
    grading.setQuestionGrade(record, 'joint--1', 5, '结论少一个条件');
    const state = {questions: [], papers: [], attempts: [record], folders: [], settings: {}, active: null};
    let store;
    try {
        store = openStore(file);
        store.save(state);
        store.close();
        store = openStore(file);
        assert.deepEqual(store.load(), state);
        assert.deepEqual(decodeBackup(encodeBackup(state)), state);
        const invalid = structuredClone(state);
        invalid.attempts[0].grade.score = 10;
        assert.throws(() => validateRestorableState(invalid), /总分/);
        invalid.attempts[0] = structuredClone(record);
        invalid.attempts[0].questionGrades.unknown = {score: 1, comment: ''};
        assert.throws(() => validateRestorableState(invalid), /不存在/);
    } finally {
        store.close();
        fs.rmSync(directory, {recursive: true, force: true});
    }
});

test('bulk review consumes only its own drafts and rolls back grades if draft cleanup fails', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'paperdesk-grading-import-'));
    const file = path.join(directory, 'exam.sqlite');
    const store = openStore(file);
    const control = new DatabaseSync(file);
    try {
        const draft = {fields: {}, editors: {}};
        const initial = {questions: [], papers: [], attempts: [attempt()], folders: [], settings: {}, active: null,
            formDrafts: {'grading:A1:joint--0': draft, 'grading:A1:joint--1': draft, 'note:other': draft}};
        store.save(initial);
        const service = createExamService(store);
        const next = structuredClone(initial);
        grading.setQuestionGrade(next.attempts[0], 'joint--0', 3, '第一问');
        grading.setQuestionGrade(next.attempts[0], 'joint--1', 5, '第二问');
        const keys = ['grading:A1:joint--0', 'grading:A1:joint--1'];
        control.exec("CREATE TRIGGER fail_grading_drafts BEFORE UPDATE ON metadata WHEN NEW.key='formDrafts' BEGIN SELECT RAISE(ABORT, '草稿清理失败'); END;");
        assert.throws(() => service.commitForm(next, keys), /草稿清理失败/);
        assert.deepEqual(service.get(), initial);
        assert.deepEqual(store.load(), initial);
        control.exec('DROP TRIGGER fail_grading_drafts');
        assert.equal(service.commitForm(next, keys).accepted, true);
        assert.deepEqual(store.load().formDrafts, {'note:other': draft});
        assert.equal(store.load().attempts[0].grade.score, 8);
    } finally {
        control.close();
        store.close();
        fs.rmSync(directory, {recursive: true, force: true});
    }
});
