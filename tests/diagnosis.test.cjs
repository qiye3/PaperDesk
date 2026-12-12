const test = require('node:test');
const assert = require('node:assert/strict');
const {createExamService} = require('../src/main/exam.cjs');
const {analyze} = require('../src/shared/diagnosis.js');
const {applyReview} = require('../src/main/grading-queue.cjs');
const {setQuestionGrade} = require('../src/shared/grading.js');
const {prepare} = require('../src/main/codex-grader.cjs');

function setup(sectionTiming = []) {
    let now = 0;
    let state = null;
    const store = {load: () => state, save: next => { state = structuredClone(next); }};
    const restart = () => createExamService(store, () => now);
    const service = restart();
    const questions = ['a', 'b', 'c'].map(id => ({id, score: 4, minutes: 1, section: id === 'a' ? 'A' : 'B'}));
    const active = {id: 'exam', stage: 'exam', questions, minutes: 2, sectionTiming};
    service.commit({active, questions, settings: {}, folders: [], attempts: [], papers: []});
    return {service, restart, at: seconds => { now = seconds * 1000; }};
}

test('切题、暂停和重启保留节奏，迟到的保存不产生额外回访', () => {
    const {service, at, restart} = setup();
    at(6);
    service.commitActive({id: 'exam', index: 1, revision: 1});
    at(16);
    service.setPaused('exam', true);
    at(36);
    service.setPaused('exam', false);
    const resumed = restart();
    at(40);
    resumed.commitActive({id: 'exam', index: 0, revision: 2});
    resumed.commitActive({id: 'exam', index: 1, revision: 1});
    at(120);
    resumed.commitActive({id: 'exam', answers: ['2', '', ''], revision: 3});
    at(151);
    resumed.tick();
    const attempt = resumed.get().attempts[0];
    const [a, b, c] = attempt.behavior.rows;
    assert.deepEqual(a, {firstAt: 0, firstStay: 6, skipAfter: 6, returns: 1, seconds: 106, firstInput: 100, lastEdit: 100});
    assert.equal(b.seconds, 14);
    assert.ok(!c);
    const {rows, phases} = analyze(attempt);
    assert.equal(rows[0].over, true);
    assert.equal(rows[1].status, '未录入');
    assert.equal(rows[2].status, '未切到');
    assert.equal(phases[1].answers, 1);
    assert.equal(phases[1].graded, 0);
});

test('分区到时自动跳转与补交不计为主动跳题和答题时间', () => {
    const {service, at} = setup([{name: 'A', minutes: 1}, {name: 'B', minutes: 1}]);
    at(72);
    service.tick();
    service.commitActive({id: 'exam', modes: ['electronic', 'paper', 'mixed']});
    at(85);
    service.transition('exam', 'exam');
    at(120);
    service.transition('exam', 'upload');
    const attempt = service.get().attempts[0];
    const rows = analyze(attempt).rows;
    assert.equal(rows[0].visit.seconds, 60);
    assert.equal(rows[0].visit.skipAfter, undefined);
    assert.equal(rows[1].visit.seconds, 25);
    assert.equal(rows[1].status, '纸笔待核');
    assert.equal(rows[1].visit.skipAfter, undefined);
});

test('按正式答案归因，草稿仅本地标记，改分后重算损失', async () => {
    const {service, at} = setup();
    at(5);
    service.commitActive({id: 'exam', drafts: ['private-draft', '', '']});
    at(10);
    service.commitActive({id: 'exam', index: 1});
    at(99);
    service.commitActive({id: 'exam', answers: ['', '3', '']});
    service.transition('exam', 'exam');
    const state = service.get();
    const attempt = state.attempts[0];
    attempt.aiGrading = {status: 'queued'};
    const {prompt} = await prepare(attempt);
    assert.ok(!prompt.includes('private-draft') && !prompt.includes('drafted'));
    assert.ok(prompt.includes('"firstInput":99'));
    const grades = [0, 2, null].map((score, index) => ({
        index, score, comment: '批注', cause: '计算错误', evidence: '加法有误', advice: '复核末步',
    }));
    applyReview(state, attempt, {grades, report: '建议'});
    const {groups, rows, phases} = analyze(attempt);
    assert.deepEqual(groups.map(g => [g.cause, g.loss]), [['待确认', 4], ['计算错误', 2]]);
    assert.equal(rows[0].status, '仅写草稿');
    assert.equal(phases[1].graded, 1);
    assert.equal(phases[1].correct, 0);
    setQuestionGrade(attempt, 'b', 4, '人工复核');
    assert.equal(analyze(attempt).groups.length, 1);
    assert.equal(analyze(attempt).phases[1].correct, 1);
});
