const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {DatabaseSync} = require('node:sqlite');
const tools = require('../src/renderer/paper-tools.js');
const protocol = require('../src/renderer/protocol.js');
const {bankEntries, writeZip, readZip} = require('../src/main/archive.cjs');
const {encodeBackup, decodeBackup, validateRestorableState} = require('../src/main/backup.cjs');
const {openStore} = require('../src/main/storage.cjs');
const {createExamService} = require('../src/main/exam.cjs');

function question(id, stem = id) {
    return {id, title: id, stem, folder: '数学', tags: [], type: '解答题', score: 10, minutes: 10, options: [], solution: '', explain: '', note: ''};
}

function paper(id, questions = [question('q-' + id)]) {
    return {id, sourcePaperId: 'source-' + id, title: id, questions, ids: questions.map(item => item.id), minutes: 60, sealed: false, imported: true};
}

function attempt(exam, id, start) {
    const questions = protocol.expand(exam.questions);
    return {id, title: exam.title, paperId: exam.id, sourcePaperId: exam.sourcePaperId, questions, start, date: '2026-12-01', answers: questions.map(() => ''), modes: questions.map(() => 'electronic'), times: questions.map(() => 0), events: [], attachments: questions.map(() => []), stage: 'done'};
}

function workspace(papers = []) {
    const state = {questions: [], papers, attempts: [], folders: ['数学'], settings: {}, active: null};
    tools.initialize(state);
    return state;
}

const conditions = {topic: 'all', query: '', work: 'all', progress: 'all', seal: 'all', collection: 'all', sort: 'default'};

function filtered(state, values) {
    return tools.filter(tools.createIndex(state).summaries, state.paperTopics, {...conditions, ...values}).map(summary => summary.paper.id);
}

test('topic migration groups known series once and preserves manual organization', () => {
    const first = {...paper('P1'), sourcePaperId: 'prob_01_counting_training'};
    const second = {...paper('P2'), sourcePaperId: 'qr_week02'};
    const state = workspace([first, second]);
    assert.equal(first.topicId, 'topic-probability');
    assert.equal(second.topicId, 'topic-qr-weekly');
    state.paperTopics[0].name = '概率论';
    tools.initialize(state);
    assert.equal(state.paperTopics[0].name, '概率论');
    state.paperTopics.push({id: 'child', name: '子专题', parentId: first.topicId});
    assert.throws(() => tools.moveTopic(state, first.topicId, 'child'), /自身或子/);
    tools.removeTopic(state, first.topicId);
    tools.initialize(state);
    assert.equal(first.topicId, null);
    assert.equal(state.paperTopics.some(topic => topic.id === 'topic-probability'), false);
    assert.equal(state.papers.length, 2);
});

test('filters combine topic, latest submission, grading, seal and collection independently', () => {
    const first = {...paper('A'), sealed: true, topicId: 'child'};
    const second = {...paper('B'), topicId: 'root'};
    const state = workspace([first, second]);
    state.paperTopics = [{id: 'root', name: '专题', parentId: null}, {id: 'child', name: '子专题', parentId: 'root'}];
    const older = attempt(first, 'old', 10);
    older.grade = {score: 9, total: 10};
    const latest = attempt(first, 'new', 20);
    state.attempts = [latest, older];
    assert.deepEqual(filtered(state, {topic: 'root', work: 'done', progress: 'submitted', seal: 'sealed', collection: 'none'}), ['A']);
    tools.setGrade(state, latest.id, 0);
    assert.deepEqual(filtered(state, {progress: 'graded'}), ['A']);
    assert.equal(tools.createIndex(state).summaries.get('A').latest.grade.score, 0);
    delete latest.grade;
    state.active = {...attempt(second, 'active', 30), stage: 'upload'};
    assert.deepEqual(filtered(state, {progress: 'upload'}), ['B']);
    assert.deepEqual(filtered(state, {work: 'new'}), []);
    assert.deepEqual(filtered(state, {query: '子专题', progress: 'submitted'}), ['A']);
    assert.throws(() => tools.setGrade(state, latest.id, 11), /分数/);
    assert.equal(tools.hasGrade(latest), false);
});

test('partial composite collection adds only missing parts and retains bank provenance', () => {
    const root = {...question('shared', '共享题干'), type: '综合题', subquestions: [{...question('a', '第一问'), score: 4}, {...question('b', '第二问'), score: 6}]};
    const exam = paper('COMPOSITE', [root]);
    const state = workspace([exam]);
    const record = attempt(exam, 'A1', 1);
    record.questions[1].solution = '第二问参考答案';
    state.attempts.push(record);
    let serial = 0;
    const uid = () => 'Q-' + (++serial);
    assert.equal(tools.collectAttemptQuestion(state, record, 0, item => item, uid), true);
    let summary = tools.createIndex(state).summaries.get(exam.id);
    assert.equal(summary.collection.status, 'partial');
    assert.equal(summary.collection.collected, 0);
    assert.equal(tools.collectPaper(state, exam.id, item => item, uid), 1);
    assert.equal(state.questions.length, 2);
    assert.deepEqual(state.questions[1].subquestions.map(part => part.id), ['b']);
    assert.equal(state.questions[1].score, 6);
    assert.equal(state.questions[1].subquestions[0].solution, '第二问参考答案');
    assert.equal(tools.collectPaper(state, exam.id, item => item, uid), 0);
    state.questions[0].stem = '收录后自行修改的正文';
    summary = tools.createIndex(state).summaries.get(exam.id);
    assert.equal(summary.collection.status, 'all');
    assert.deepEqual(filtered(state, {collection: 'complete'}), [exam.id]);
    const entries = [...readZip(writeZip(bankEntries(state.questions)))].map(([name, bytes]) => ({name, text: bytes.toString('utf8')}));
    state.questions = protocol.readBank(entries);
    assert.equal(tools.createIndex(state).summaries.get(exam.id).collection.status, 'all');
});

test('sealed unseen content cannot be collected; identical content is not duplicated', () => {
    const exam = {...paper('SEALED', [question('same', '题干'), question('another', '题干')]), sealed: true};
    const state = workspace([exam]);
    assert.throws(() => tools.collectPaper(state, exam.id, item => item, () => 'NEW'), /封存/);
    state.attempts.push(attempt(exam, 'done', 1));
    assert.equal(tools.collectPaper(state, exam.id, item => item, () => 'NEW'), 1);
    assert.equal(state.questions.length, 1);
    exam.questions[0].stem = '交卷后换成未见的新题干';
    assert.equal(tools.createIndex(state).summaries.get(exam.id).canCollect, false);
    const different = paper('OTHER', [question('same', '另一套同编号不同内容')]);
    state.papers.push(different);
    assert.equal(tools.createIndex(state).summaries.get(different.id).collection.status, 'none');
});

test('topics, grades and collection origins survive backups; malformed topics are rejected', () => {
    const exam = paper('BACKUP');
    const state = workspace([exam]);
    state.paperTopics = [{id: 'topic', name: '数学', parentId: null}];
    exam.topicId = 'topic';
    state.attempts.push(attempt(exam, 'record', 1));
    tools.setGrade(state, 'record', 8.5);
    tools.collectPaper(state, exam.id, item => item, () => 'collected');
    assert.deepEqual(decodeBackup(encodeBackup(state)), state);
    const cyclic = structuredClone(state);
    cyclic.paperTopics[0].parentId = 'topic';
    assert.throws(() => validateRestorableState(cyclic), /循环/);
    const missing = structuredClone(state);
    missing.paperTopics = [];
    assert.throws(() => validateRestorableState(missing), /不存在/);
    const invalidGrade = structuredClone(state);
    invalidGrade.attempts[0].grade.score = -1;
    assert.throws(() => validateRestorableState(invalidGrade), /评分/);
});

test('collected history follows paper provenance and keeps original grades and attachments live', () => {
    const exam = paper('HISTORY', [question('first'), question('target')]);
    const other = paper('OTHER', [question('target', '不同试卷中同编号的题目')]);
    const state = workspace([exam, other]);
    const first = attempt(exam, 'first-attempt', 1);
    const recent = attempt(exam, 'recent-attempt', 3);
    const unrelated = attempt(other, 'unrelated', 4);
    first.answers[1] = '原始考试答案';
    first.attachments[1] = [{name: 'answer.png', data: 'data:image/png;base64,AQ=='}];
    state.attempts.push(first, recent, unrelated);
    let serial = 0;
    tools.collectPaper(state, exam.id, item => item, () => 'bank-' + (++serial));
    const collected = state.questions[1];
    const practice = {...attempt(exam, 'practice', 5), questions: protocol.expand([collected]), practice: true};
    state.attempts.push(practice);
    let history = tools.questionHistory(state, collected);
    assert.deepEqual(history.map(record => [record.attempt.id, record.indices]), [
        ['practice', [0]], ['recent-attempt', [1]], ['first-attempt', [1]],
    ]);
    first.questionGrades = {target: {score: 7, comment: '之后导入的逐题批改'}};
    collected.stem = '收录后修改题干';
    history = tools.questionHistory(state, collected);
    assert.equal(history[2].attempt, first);
    assert.equal(history[2].attempt.answers[1], '原始考试答案');
    assert.equal(history[2].attempt.attachments[1][0].name, 'answer.png');
    assert.equal(history[2].attempt.questionGrades.target.score, 7);
    assert.equal(Object.hasOwn(collected, 'answers'), false);
    assert.deepEqual(tools.questionHistory(JSON.parse(JSON.stringify(state)), collected).map(record => record.attempt.id), history.map(record => record.attempt.id));
});

test('whole and partial composite collection link only the relevant independent answers', () => {
    const composite = {...question('joint', '共享题干'), type: '综合题', subquestions: [question('a'), question('b')]};
    const exam = paper('PARTS', [composite]);
    const state = workspace([exam]);
    const record = attempt(exam, 'composite-attempt', 1);
    state.attempts.push(record);
    const whole = structuredClone(state);
    tools.collectPaper(whole, exam.id, item => item, () => 'whole-question');
    assert.deepEqual(tools.questionHistory(whole, whole.questions[0])[0].indices, [0, 1]);
    tools.collectAttemptQuestion(state, record, 0, item => item, () => 'first-part');
    tools.collectPaper(state, exam.id, item => item, () => 'remaining-part');
    assert.deepEqual(tools.questionHistory(state, state.questions[0])[0].indices, [0]);
    assert.deepEqual(tools.questionHistory(state, state.questions[1])[0].indices, [1]);
});

test('deduplicated collection links each paper without duplicating library questions or histories', () => {
    const first = paper('FIRST', [question('q1', '相同题干')]);
    const second = paper('SECOND', [question('q2', '相同题干')]);
    const state = workspace([first, second]);
    state.attempts.push(attempt(first, 'A1', 1), attempt(second, 'A2', 2));
    assert.equal(tools.collectPaper(state, first.id, item => item, () => 'bank-question'), 1);
    assert.equal(tools.collectPaper(state, second.id, item => item, () => 'unused'), 0);
    assert.equal(tools.collectPaper(state, second.id, item => item, () => 'unused'), 0);
    assert.equal(state.questions.length, 1);
    assert.equal(state.questions[0].paperOrigins.length, 2);
    assert.deepEqual(tools.questionHistory(state, state.questions[0]).map(record => record.attempt.id), ['A2', 'A1']);
});

test('failed SQLite writes roll back topic and grade changes together', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'paperdesk-paper-management-'));
    const file = path.join(directory, 'exam.sqlite');
    const store = openStore(file);
    const control = new DatabaseSync(file);
    try {
        const exam = paper('ATOMIC');
        const initial = workspace([exam]);
        initial.paperTopics = [{id: 'topic', name: '原专题', parentId: null}];
        exam.topicId = 'topic';
        initial.attempts.push(attempt(exam, 'A1', 1));
        store.save(initial);
        const service = createExamService(store);
        const next = structuredClone(initial);
        next.paperTopics[0].name = '未写入的改名';
        tools.setGrade(next, 'A1', 6);
        control.exec("CREATE TRIGGER fail_grade BEFORE UPDATE ON entities WHEN NEW.kind='attempts' BEGIN SELECT RAISE(ABORT, '模拟保存失败'); END;");
        assert.throws(() => service.commit(next));
        assert.deepEqual(store.load(), initial);
        assert.deepEqual(service.get(), initial);
    } finally {
        control.close();
        store.close();
        fs.rmSync(directory, {recursive: true, force: true});
    }
});

test('待订正保留旧场次未完成的错题，完成后移出，不改变最近评分', () => {
    const exam = paper('P1', [question('a'), question('b')]);
    const state = workspace([exam, paper('P2')]);
    const older = attempt(exam, 'old', 1);
    const latest = attempt(exam, 'latest', 2);
    older.questionGrades = {a: {score: 0}, b: {score: 5}};
    latest.questionGrades = {a: {score: 10}, b: {score: 10}};
    state.attempts = [older, latest];
    const {identity} = require('../src/shared/corrections.js');
    state.corrections = [{id: identity('old', 'a'), completed: true}];
    const pending = {progress: 'correction'};
    assert.deepEqual(filtered(state, pending), ['P1']);
    assert.deepEqual(filtered(state, {...pending, query: 'P2'}), []);
    const row = tools.createIndex(state).summaries.get('P1').pendingCorrection;
    assert.equal(row.attempt, older);
    assert.equal(row.index, 1);
    state.corrections.push({id: identity('old', 'b'), completed: true});
    assert.deepEqual(filtered(state, pending), []);
    assert.deepEqual(filtered(state, {progress: 'graded'}), ['P1']);
});
