const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const order = require('../src/shared/paper-order.js');
const protocol = require('../src/renderer/protocol.js');
const {normalize} = require('../src/shared/question-model.js');
const {openStore} = require('../src/main/storage.cjs');
const {createExamService} = require('../src/main/exam.cjs');
const {paperEntries, readZip, writeZip} = require('../src/main/archive.cjs');
const {validateRestorableState} = require('../src/main/backup.cjs');

function question(id, section = '') {
    return {...normalize({id, title: id, stem: id, score: 10}, () => 'unused'), section};
}

function paper() {
    const composite = {...question('c', '一'), subquestions: [question('x'), question('y')], type: '综合题', score: 20};
    return {id: 'P1', sourcePaperId: 'source', title: '随机卷', minutes: 2, questionOrder: 'random',
        sectionTiming: [{name: '一', minutes: 1}, {name: '二', minutes: 1}],
        questions: [question('a', '一'), composite, {...question('b', '二'), options: ['选项1', '选项2']}, question('d', '二')]};
}

test('shuffle moves whole questions within timed sections and preserves source identities and options', () => {
    const template = paper();
    const original = structuredClone(template);
    const questions = order.prepare(template, [], () => 0);
    assert.deepEqual(questions.map(item => item.id), ['c--x', 'c--y', 'a', 'd', 'b']);
    assert.deepEqual(questions.map(item => item.number), ['1.1', '1.2', '2', '3', '4']);
    assert.deepEqual(questions.slice(0, 2).map(item => [item.sourceQuestionId, item.partId]), [['c', 'x'], ['c', 'y']]);
    assert.deepEqual(questions.at(-1).options, ['选项1', '选项2']);
    assert.deepEqual(template, original);
    const fixed = order.prepare({...template, questionOrder: 'fixed'}, [], () => { throw Error('顺序模式不使用随机数'); });
    assert.deepEqual(fixed.map(item => item.id), ['a', 'c--x', 'c--y', 'b', 'd']);
    const ordinary = order.prepare({...template, sectionTiming: []}, [], () => 0);
    assert.deepEqual(ordinary.map(item => item.sourceQuestionId), ['c', 'c', 'b', 'd', 'a']);
    assert.throws(() => order.prepare({...template, questionOrder: 'other'}), /题目顺序/);
});

test('native start owns shuffle; pause and restart keep the snapshot and each new attempt shuffles once', t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-order-'));
    const filename = path.join(directory, 'exam.sqlite');
    let store = openStore(filename);
    let now = 1000;
    let randomValue = 0;
    let randomCalls = 0;
    let service;
    const template = paper();
    store.save({questions: [], papers: [template], attempts: [], folders: [], settings: {}, active: null});
    t.after(() => {
        store.close();
        fs.rmSync(directory, {recursive: true, force: true});
    });
    function start(id) {
        const next = structuredClone(service.get());
        next.active = {id, stage: 'exam', paperId: 'P1', questions: protocol.expand(template.questions), minutes: 2, sectionTiming: template.sectionTiming};
        assert(service.commit(next).accepted);
    }
    service = createExamService(store, () => now, () => { randomCalls++; return randomValue; });
    start('FIRST');
    const first = structuredClone(service.get().active);
    assert.equal(randomCalls, 2);
    assert.equal(first.questions.length, first.answers.length);
    assert.deepEqual(first.sections.map(section => [section.start, section.end]), [[0, 3], [3, 5]]);
    service.commitActive({id: 'FIRST', answers: ['原始答案', '', '', '', '']});
    service.setPaused('FIRST', true);
    store.close();
    store = openStore(filename);
    service = createExamService(store, () => now, () => { throw Error('恢复作答不能再次打乱'); });
    assert.deepEqual(service.get().active.questions, first.questions);
    assert.equal(service.get().active.answers[0], '原始答案');
    now += 20000;
    service.setPaused('FIRST', false);
    assert.deepEqual(service.get().active.questions, first.questions);
    service.transitionSection('FIRST', 0);
    service.transitionSection('FIRST', 1);
    assert.equal(service.get().active, null);
    randomValue = 0.999999;
    service = createExamService(store, () => now, () => { randomCalls++; return randomValue; });
    start('SECOND');
    assert.equal(randomCalls, 4);
    assert.notDeepEqual(service.get().active.questions, first.questions);
    assert.deepEqual(service.get().attempts[0].questions, first.questions);
    assert.deepEqual(service.get().papers[0], JSON.parse(JSON.stringify(template)));
});

test('paper packages and workspace validation preserve the optional ordering mode', () => {
    const template = paper();
    const entries = [...readZip(writeZip(paperEntries(template)))].map(([name, data]) => ({name, text: data.toString('utf8')}));
    const imported = protocol.readExam(entries);
    assert.equal(imported.question_order, 'random');
    assert.deepEqual(imported.questions.map(item => item.id), ['a', 'c', 'b', 'd']);
    const state = {questions: [], papers: [template], attempts: [], folders: [], settings: {}, active: null};
    validateRestorableState(state);
    assert.throws(() => validateRestorableState({...state, papers: [{...template, questionOrder: 'invalid'}]}), /题目顺序/);
    assert.throws(() => protocol.readExam([{name: 'paper.json', text: JSON.stringify({...imported, question_order: 'invalid'})}]), /题目顺序/);
});
