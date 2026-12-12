const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {openStore} = require('../src/main/storage.cjs');
const {createExamService} = require('../src/main/exam.cjs');
const timing = require('../src/shared/exam-timing.js');

function withExam(options, verify) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'paperdesk-pause-'));
    const file = path.join(directory, 'exam.sqlite');
    let now = 1000;
    let store = openStore(file);
    const questions = ['A', 'B'].map((section, index) => ({id: 'q' + index, title: '题目', stem: '题干', score: 5, section}));
    const state = {questions, papers: [], attempts: [], folders: [], settings: {uploadMinutes: 1}, active: {
        id: 'EXAM', title: '暂停验证', stage: 'exam', questions, practice: Boolean(options.practice), minutes: options.sections ? 2 : 1,
        sectionTiming: options.sections ? [{name: 'A', minutes: 1}, {name: 'B', minutes: 1}] : [],
    }};
    const context = {
        service: createExamService(store, () => now),
        setNow(value) { now = value; },
        restart() {
            store.close();
            store = openStore(file);
            context.service = createExamService(store, () => now);
        },
    };
    context.service.commit(state);
    try {
        verify(context);
    } finally {
        store.close();
        fs.rmSync(directory, {recursive: true, force: true});
    }
}

test('timed exam remains frozen across restart, rejects paused edits and excludes pause time', () => withExam({}, context => {
    context.service.commitActive({id: 'EXAM', stage: 'exam', answers: ['已保存答案', ''], revision: 1});
    context.setNow(11000);
    context.service.setPaused('EXAM', true, true);
    const paused = structuredClone(context.service.get().active);
    assert.equal(paused.pauseFullscreen, true);
    assert.equal(timing.remaining(paused, 600000), 50);
    assert.equal(timing.elapsed(paused, 600000), 10);
    context.setNow(600000);
    assert.equal(context.service.tick(), false);
    assert.equal(context.service.commitActive({id: 'EXAM', stage: 'exam', answers: ['暂停中篡改', ''], revision: 2}).accepted, false);
    context.service.transition('EXAM', 'exam');
    assert.deepEqual(context.service.get().active, paused);
    context.restart();
    assert.deepEqual(context.service.get().active, paused);
    context.service.setPaused('EXAM', true);
    assert.equal(context.service.get().active.events.length, 1);
    context.service.setPaused('EXAM', false);
    assert.equal(context.service.get().active.deadline, 650000);
    assert.equal(context.service.get().active.pausedMilliseconds, 589000);
    context.setNow(605000);
    context.service.transition('EXAM', 'exam');
    const record = context.service.get().attempts[0];
    assert.equal(record.elapsed, 15);
    assert.equal(record.answers[0], '已保存答案');
    assert.deepEqual(record.events.map(event => event.type), ['暂停考试', '继续考试']);
}));

test('section deadlines and section history exclude pauses in each independent section', () => withExam({sections: true}, context => {
    context.setNow(11000);
    context.service.setPaused('EXAM', true);
    context.setNow(111000);
    context.service.transitionSection('EXAM', 0);
    assert.equal(context.service.get().active.sectionIndex, 0);
    context.service.setPaused('EXAM', false);
    assert.equal(context.service.get().active.sectionDeadline, 161000);
    context.setNow(161000);
    context.service.tick();
    assert.equal(context.service.get().active.sectionIndex, 1);
    assert.equal(context.service.get().active.sectionHistory[0].pausedMilliseconds, 100000);
    context.setNow(171000);
    context.service.setPaused('EXAM', true);
    context.setNow(471000);
    context.service.setPaused('EXAM', false);
    context.setNow(521000);
    context.service.tick();
    const record = context.service.get().attempts[0];
    assert.equal(record.elapsed, 120);
    assert.equal(record.pausedMilliseconds, 400000);
    assert.deepEqual(record.sectionHistory.map(section => (section.finish - section.start - (section.pausedMilliseconds || 0)) / 1000), [60, 60]);
}));

test('practice elapsed time freezes and resumes without adding paused wall time', () => withExam({practice: true}, context => {
    context.setNow(6000);
    context.service.setPaused('EXAM', true);
    context.setNow(1000000);
    assert.equal(timing.elapsed(context.service.get().active, 1000000), 5);
    context.service.setPaused('EXAM', false);
    context.setNow(1002000);
    context.service.transition('EXAM', 'exam');
    assert.equal(context.service.get().attempts[0].elapsed, 7);
}));

test('deadline wins over late pause requests and upload deadlines remain fixed', () => withExam({}, context => {
    context.service.commitActive({id: 'EXAM', stage: 'exam', modes: ['paper', 'electronic']});
    context.setNow(61000);
    context.service.setPaused('EXAM', true);
    assert.equal(context.service.get().active.stage, 'upload');
    const upload = structuredClone(context.service.get().active);
    context.service.setPaused('EXAM', true);
    assert.deepEqual(context.service.get().active, upload);
    context.setNow(121000);
    context.service.tick();
    assert.equal(context.service.get().active, null);
    assert.equal(context.service.get().attempts[0].elapsed, 60);
}));

test('failed pause persistence leaves the authoritative exam running and unchanged', () => {
    let stored = null;
    let fail = false;
    const store = {load: () => stored, save: next => { stored = structuredClone(next); }, saveActive: next => {
        if (fail) {
            throw Error('模拟暂停保存失败');
        }
        stored = structuredClone(next);
    }};
    const service = createExamService(store, () => 1000);
    service.commit({questions: [], papers: [], attempts: [], folders: [], settings: {}, active: {
        id: 'EXAM', stage: 'exam', questions: [{id: 'q', score: 1}], minutes: 1, practice: false,
    }});
    const before = structuredClone(service.get());
    fail = true;
    assert.throws(() => service.setPaused('EXAM', true), /保存失败/);
    assert.deepEqual(service.get(), before);
    assert.deepEqual(stored, before);
});
