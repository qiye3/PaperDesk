const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const corrections = require('../src/shared/corrections.js');
const protocol = require('../src/renderer/protocol.js');
const papers = require('../src/renderer/paper-tools.js');
const {normalize} = require('../src/shared/question-model.js');
const {openStore} = require('../src/main/storage.cjs');
const {encodeBackup, decodeBackup} = require('../src/main/backup.cjs');
const {bankEntries, submissionEntries, writeZip, readZip} = require('../src/main/archive.cjs');
const submission = require('../src/shared/submission.js');

const image = 'data:image/png;base64,aW1hZ2U=';

function fixture() {
    const parent = normalize({
        id: 'joint', title: '联合分布', stem: '共享题干', score: 10,
        subquestions: [
            {id: 'a', stem: '求边缘分布', score: 4},
            {id: 'b', stem: '判断独立性', score: 6},
        ],
    });
    const paper = {id: 'P1', sourcePaperId: 'source-1', imported: true, title: '概率测试', questions: [parent], minutes: 30, sealed: true};
    const questions = protocol.expand(paper.questions);
    const attempt = {
        id: 'A1', paperId: 'P1', sourcePaperId: 'source-1', title: paper.title, date: '2026-12-02',
        questions, answers: ['原答案 a', '原答案 b'], modes: ['electronic', 'electronic'], times: [2, 3], events: [], elapsed: 5,
        questionGrades: {'joint--a': {score: 2, comment: '扣分原因'}, 'joint--b': {score: 6, comment: '正确'}},
        grade: {score: 8, total: 10}, stage: 'done',
    };
    return {questions: [], papers: [paper], paperTopics: [], attempts: [attempt], folders: ['待整理'], settings: {}, active: null};
}

test('订正按本次作答和稳定小问编号保存，不改变原答案和评分', () => {
    const state = fixture();
    const attempt = state.attempts[0];
    const before = structuredClone(attempt);
    corrections.save(state, corrections.source(state, attempt, attempt.questions[0]), '第一次推导', false);
    attempt.questions.reverse();
    const original = attempt.questions.find(question => question.id === 'joint--a');
    corrections.save(state, corrections.source(state, attempt, original), '修正后的推导', true);
    assert.equal(state.corrections.length, 1);
    assert.equal(corrections.get(state, 'A1', 'joint--a').content, '修正后的推导');
    assert.equal(corrections.get(state, 'A1', 'joint--b'), undefined);
    attempt.questions.reverse();
    assert.deepEqual(attempt, before);
    const retake = {...attempt, id: 'A2'};
    corrections.save(state, corrections.source(state, retake, original), '另一次考试', false);
    assert.equal(state.corrections.length, 2);
});

test('整卷与单小问收录均关联订正，修改无重复且保留原笔记', () => {
    const state = fixture();
    const attempt = state.attempts[0];
    corrections.save(state, corrections.source(state, attempt, attempt.questions[0]), '小问 a 订正', false);
    let serial = 0;
    const uid = prefix => prefix + '-' + (++serial);
    assert.equal(papers.collectAttemptQuestion(state, attempt, 0, normalize, uid), true);
    const part = state.questions[0];
    part.note = '已有个人笔记';
    assert.equal(corrections.forQuestion(state, part).length, 1);
    assert.equal(papers.collectPaper(state, 'P1', normalize, uid), 1);
    const remaining = state.questions[1];
    assert.equal(corrections.forQuestion(state, remaining).length, 0);
    corrections.save(state, corrections.source(state, attempt, attempt.questions[0]), '修改后的订正', true);
    assert.equal(corrections.forQuestion(state, part)[0].content, '修改后的订正');
    assert.equal(part.note, '已有个人笔记');
    state.attempts = [];
    assert.equal(corrections.forQuestion(state, part).length, 1);
    const exported = corrections.exportQuestion(state, part);
    assert.match(exported.note, /已有个人笔记/);
    assert.match(exported.note, /修改后的订正/);
});

test('收录整道综合题时保留各小问及多次作答的独立订正', () => {
    const state = fixture();
    const attempt = state.attempts[0];
    corrections.save(state, corrections.source(state, attempt, attempt.questions[0]), '小问 a', true);
    corrections.save(state, corrections.source(state, attempt, attempt.questions[1]), '小问 b', false);
    assert.equal(corrections.forQuestion(state, state.papers[0].questions[0]).length, 0);
    papers.collectPaper(state, 'P1', normalize, () => 'Q1');
    assert.equal(corrections.forQuestion(state, state.questions[0]).length, 2);
    assert.equal(corrections.forQuestion(state, {...state.questions[0], paperOrigins: [{paperKey: 'other', questionId: 'joint', partId: ''}]}).length, 0);
});

test('订正图片随 SQLite 重启、备份和导出保留，题库导入可解析', () => {
    const state = fixture();
    const attempt = state.attempts[0];
    corrections.save(state, corrections.source(state, attempt, attempt.questions[0]), `正确推导\n\n![订正图](${image})`, true);
    papers.collectAttemptQuestion(state, attempt, 0, normalize, () => 'Q1');
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-corrections-'));
    try {
        const filename = path.join(directory, 'exam.sqlite');
        let store = openStore(filename);
        store.save(state);
        store.close();
        store = openStore(filename);
        const restored = store.load();
        store.close();
        assert.deepEqual(restored.corrections, state.corrections);
        assert.deepEqual(decodeBackup(encodeBackup(restored)).corrections, state.corrections);
        const exported = corrections.exportQuestion(state, state.questions[0]);
        const files = readZip(writeZip(bankEntries([exported])));
        const entries = [...files].map(([name, bytes]) => ({
            name,
            text: name.endsWith('.json') ? bytes.toString() : null,
            data: name.endsWith('.png') ? 'data:image/png;base64,' + bytes.toString('base64') : null,
        }));
        assert.match(protocol.readBank(entries)[0].note, /data:image\/png;base64/);
        const portable = corrections.withAttempt(state, attempt);
        const markdown = submission.markdown(portable);
        assert.match(markdown, /我的订正/);
        const submissionFiles = readZip(writeZip(submissionEntries(portable, markdown)));
        assert.equal(JSON.parse(submissionFiles.get('submission.json')).corrections.length, 1);
        assert.match(submissionFiles.get('submission.md').toString(), /assets\//);
    } finally {
        fs.rmSync(directory, {recursive: true, force: true});
    }
});

test('单条订正原子消费草稿，拒绝过期、考试中和写入失败的更新', () => {
    const state = fixture();
    const attempt = state.attempts[0];
    const metadata = corrections.source(state, attempt, attempt.questions[0]);
    state.formDrafts = {[metadata.id]: {}, other: {}};
    const store = {load: () => state, save(next, previous) {
        assert.equal(next.attempts, previous.attempts);
        assert.deepEqual(next.formDrafts, {other: {}});
    }};
    const service = require('../src/main/exam.cjs').createExamService(store);
    const save = epoch => service.commitCorrection(metadata, '新内容', true, epoch);
    assert.throws(() => save(1), /工作区已变化/);
    save(0);
    store.save = () => { throw Error('写入失败'); };
    assert.throws(() => service.commitCorrection(metadata, '未写入', false, 0), /写入失败/);
    assert.equal(service.get().corrections[0].content, '新内容');
    service.get().active = {stage: 'exam'};
    assert.throws(() => save(0), /工作区已变化/);
});
