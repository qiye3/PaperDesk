const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const daily = require('../src/shared/daily-question.js');
const grading = require('../src/shared/grading.js');
const protocol = require('../src/renderer/protocol.js');
const {normalize} = require('../src/shared/question-model.js');
const {openStore} = require('../src/main/storage.cjs');
const {createExamService} = require('../src/main/exam.cjs');
const {encodeBackup, decodeBackup} = require('../src/main/backup.cjs');

function fixture() {
    const questions = [
        normalize({id: 'new-a', title: '新题 A', folder: '数学/概率', level: 3}),
        normalize({id: 'new-b', title: '新题 B', folder: '数学/概率', level: 4}),
        normalize({id: 'review', title: '复习题', folder: '数学/统计', status: '值得重做'}),
        normalize({id: 'mastered', folder: '数学', status: '已掌握'}),
    ];
    return {
        questions, papers: [{id: 'sealed', title: '封存试卷', minutes: 60, sealed: true, questions: [normalize({id: 'hidden'})]}],
        attempts: [], folders: ['数学/概率', '数学/统计'], settings: {}, active: null,
    };
}

test('按北京时间固定选题，抽中即锁定，设置变更不换题，次日独立选题', () => {
    const state = fixture();
    assert.equal(daily.localDate(new Date('2026-12-03T15:59:59.999Z')), '2026-12-03');
    assert.equal(daily.localDate(new Date('2026-12-03T16:00:00Z')), '2026-12-04');
    assert.equal(daily.addDays('2024-03-01', -1), '2024-02-29');
    assert.equal(daily.midnight('2026-12-04'), Date.parse('2026-12-03T16:00:00Z'));
    const selected = daily.choose(state, '2026-12-03', () => 0);
    assert.equal(selected.questionId, 'new-a');
    assert.equal(daily.choose(state, '2026-12-03', () => 0.9), selected);
    state.settings.dailyQuestion = {folder: '数学/统计', level: 'all', mode: 'review'};
    assert.equal(daily.choose(state, '2026-12-03'), selected);
    selected.attemptId = 'started';
    assert.equal(daily.choose(state, '2026-12-03'), selected);
    daily.choose(state, '2026-12-04', () => 0);
    assert.equal(daily.get(state, '2026-12-04').questionId, 'review');
    assert.equal(state.dailyQuestions.length, 2);
    assert.equal(daily.get(state, '2026-12-03').attemptId, 'started');
    assert(!state.dailyQuestions.some(record => ['hidden', 'mastered'].includes(record.questionId)));
});

test('目录包含子目录，难度和新题/复习偏好生效，范围为空时不扩大选题', () => {
    const state = fixture();
    state.settings.dailyQuestion = {folder: '数学', level: '4', mode: 'new'};
    assert.equal(daily.choose(state, '2026-12-03').questionId, 'new-b');
    const before = structuredClone(state.dailyQuestions);
    assert.equal(daily.choose(state, '2026-12-03').questionId, 'new-b');
    assert.deepEqual(state.dailyQuestions, before);
    state.settings.dailyQuestion = {folder: '数学/统计', level: 'all', mode: 'review'};
    assert.equal(daily.choose(state, '2026-12-04').questionId, 'review');
    state.settings.dailyQuestion.folder = '不存在的目录';
    assert.equal(daily.choose(state, '2026-12-05'), null);
});

test('未做过的题始终优先，不因连续练习而强制复习', () => {
    const state = fixture();
    const question = protocol.expand([state.questions[0]])[0];
    state.attempts.push({id: 'recent', practice: true, title: '练习', questions: [question], start: new Date(2026, 11, 2).getTime()});
    assert.equal(daily.choose(state, '2026-12-03', () => 0).questionId, 'new-b');
    daily.get(state, '2026-12-03').attemptId = 'day-1';
    daily.choose(state, '2026-12-04', () => 0).attemptId = 'day-2';
    const third = daily.choose(state, '2026-12-05', () => 0);
    assert.equal(third.questionId, 'new-b');
    state.attempts.push({id: 'second', practice: true, questions: [state.questions[1]], start: 1});
    assert.equal(daily.choose(state, '2026-12-06', () => 0).questionId, 'review');
});

test('已收录题目按来源关联作答和评分，复习不混入别的试卷同名题号', () => {
    const state = fixture();
    state.questions[0].paperOrigins = [{paperKey: 'exam-1', questionId: 'q1', partId: 'a'}];
    const question = normalize({id: 'q1--a', sourceQuestionId: 'q1', partId: 'a'});
    const attempt = {id: 'attempt', paperId: 'imported', sourcePaperId: 'exam-1', title: '试卷', questions: [question], start: 1};
    state.papers.push({id: 'imported', imported: true});
    grading.setQuestionGrade(attempt, question.id, 0, '错');
    state.attempts.push(attempt);
    state.settings.dailyQuestion = {mode: 'review', folder: '数学/概率'};
    assert.equal(daily.choose(state, '2026-12-03').questionId, 'new-a');
    state.settings.dailyQuestion.mode = 'new';
    assert.equal(daily.choose(state, '2026-12-04').questionId, 'new-b');
    state.questions[0].paperOrigins[0].paperKey = 'other-exam';
    assert.equal(daily.candidates(state, '2026-12-05').find(item => item.question.id === 'new-a').previous, null);
});

test('每日作答与选题原子保存，暂停跨天重启和备份后仍关联原作答', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-daily-'));
    const filename = path.join(directory, 'workspace.sqlite');
    let store = openStore(filename);
    let now = Date.parse('2026-12-03T23:55:00+08:00');
    try {
        const state = fixture();
        const record = daily.choose(state, '2026-12-03', () => 0);
        record.attemptId = 'daily-attempt';
        state.active = {
            id: record.attemptId, dailyDate: record.date, date: record.date, title: '每日一题',
            questions: protocol.expand([state.questions[0]]), practice: true, stage: 'exam', minutes: 0,
        };
        let service = createExamService(store, () => now);
        service.commit(state);
        service.commitActive({id: record.attemptId, answers: ['保留的答案'], revision: 1});
        service.setPaused(record.attemptId, true);
        now += 24 * 60 * 60 * 1000;
        store.close();
        store = openStore(filename);
        service = createExamService(store, () => now);
        assert.equal(daily.attemptFor(service.get(), record).answers[0], '保留的答案');
        service.setPaused(record.attemptId, false);
        service.transition(record.attemptId, 'exam');
        const restored = decodeBackup(encodeBackup(service.get()));
        assert.equal(daily.attemptFor(restored, record).stage, 'done');
        assert.equal(daily.attemptFor(restored, record).dailyDate, '2026-12-03');
        assert.equal(restored.papers.length, state.papers.length);
        const broken = structuredClone(restored);
        broken.dailyQuestions.push({...record});
        assert.throws(() => store.save(broken), /每日一题/);
        assert.deepEqual(store.load().dailyQuestions, restored.dailyQuestions);
    } finally {
        store.close();
        fs.rmSync(directory, {recursive: true, force: true});
    }
});
