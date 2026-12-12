const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {DatabaseSync} = require('node:sqlite');
const {openStore} = require('../src/main/storage.cjs');
const {createExamService} = require('../src/main/exam.cjs');
const {bankEntries, writeZip, readZip} = require('../src/main/archive.cjs');
const protocol = require('../src/renderer/protocol.js');

function question(id = 'question-one') {
    return {id, title: '测试题', stem: '数学题', score: 10, tags: [], folder: '数学', note: ''};
}

test('question and draft consumption commit or roll back in one SQLite transaction', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'paperdesk-atomic-form-'));
    const file = path.join(directory, 'exam.sqlite');
    const store = openStore(file);
    const control = new DatabaseSync(file);
    try {
        const initial = {
            questions: [], papers: [], attempts: [], folders: ['数学'], settings: {}, active: null,
            formDrafts: {'new-question': {fields: {}, editors: {questionEditor: {value: '草稿', mode: 'source'}}}},
        };
        const service = createExamService(store);
        service.commit(initial);
        const next = {...structuredClone(initial), questions: [question()]};
        control.exec("CREATE TRIGGER fail_question BEFORE INSERT ON entities WHEN NEW.kind = 'questions' BEGIN SELECT RAISE(ABORT, '模拟题目写入失败'); END;");
        assert.throws(() => service.commitForm(next, 'new-question'));
        assert.deepEqual(store.load(), initial);
        assert.deepEqual(service.get(), initial);
        control.exec('DROP TRIGGER fail_question;');
        assert.equal(service.commitForm(next, 'new-question').accepted, true);
        assert.equal(store.load().questions.length, 1);
        assert.deepEqual(store.load().formDrafts, {});
    } finally {
        control.close();
        store.close();
        fs.rmSync(directory, {recursive: true, force: true});
    }
});

test('bank round trips restore images in notes and child notes', () => {
    const image = 'data:image/png;base64,aGVsbG8=';
    const original = {
        ...question(), note: `![笔记](${image})`,
        subquestions: [{...question('part-one'), score: 10, note: `![小问笔记](${image})`}],
    };
    const files = [...readZip(writeZip(bankEntries([original])))].map(([name, bytes]) => ({
        name,
        text: name.endsWith('.json') ? bytes.toString('utf8') : null,
        data: name.endsWith('.png') ? `data:image/png;base64,${bytes.toString('base64')}` : null,
    }));
    const imported = protocol.readBank(files)[0];
    assert.equal(imported.note, original.note);
    assert.equal(imported.subquestions[0].note, original.subquestions[0].note);
});

test('JSON and ZIP use the same composite score and ID validation', () => {
    const children = [{...question('part-one'), score: 5}, {...question('part-two'), score: 5}];
    const invalidTotal = {...question(), score: 20, subquestions: children};
    const duplicateIds = {...question(), subquestions: [children[0], {...children[1], id: 'part-one'}]};
    for (const invalid of [invalidTotal, duplicateIds]) {
        assert.throws(() => protocol.validateQuestion(invalid));
        assert.throws(() => protocol.readBank([{name: 'bank.json', text: JSON.stringify({kind: 'question_bank', questions: [invalid]})}]));
    }
    const noTotal = {...question(), subquestions: children};
    delete noTotal.score;
    const validated = protocol.validateQuestion(noTotal);
    assert.equal(validated.score, 10);
    assert.equal(validated.type, '综合题');
    assert.throws(() => protocol.validateQuestion({...question(), subquestions: [{...children[0], subquestions: [children[1]]}]}));
});
