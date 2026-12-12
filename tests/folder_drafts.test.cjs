const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {DatabaseSync} = require('node:sqlite');
const {openStore} = require('../src/main/storage.cjs');
const {createExamService} = require('../src/main/exam.cjs');

test('folder changes commit with current drafts and roll back together on write failure', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'paperdesk-folder-drafts-'));
    const file = path.join(directory, 'exam.sqlite');
    const store = openStore(file);
    const control = new DatabaseSync(file);
    try {
        const initial = {
            questions: [{id: 'q-one', folder: '数学/统计'}],
            papers: [], attempts: [], folders: ['数学/统计'], settings: {}, active: null,
            formDrafts: {},
        };
        const service = createExamService(store);
        service.commit(initial);
        const staleSnapshot = structuredClone(initial);
        const latestDrafts = {
            'question:q-one': {
                fields: {'#newFolder': {value: '数学/统计'}},
                editors: {questionEditor: {value: '快照之后新增的内容', mode: 'source'}},
            },
            'quick-question': {
                fields: {'#quickFolder': {value: '数学/统计/练习'}}, editors: {},
            },
            'new-question': {fields: {'#newFolder': {value: '数学基础'}}, editors: {}},
            'note:q-one': {fields: {}, editors: {noteEditor: {value: '笔记原文', mode: 'rich'}}},
        };
        service.replaceFormDrafts(latestDrafts);
        const before = store.load();
        staleSnapshot.folders = ['新数学/统计'];
        staleSnapshot.questions[0].folder = '新数学/统计';
        control.exec("CREATE TRIGGER fail_draft BEFORE UPDATE ON metadata WHEN NEW.key = 'formDrafts' BEGIN SELECT RAISE(ABORT, '模拟草稿写入失败'); END;");
        assert.throws(() => service.commitFolderChange(staleSnapshot, {from: '数学', to: '新数学'}));
        assert.deepEqual(store.load(), before);
        assert.deepEqual(service.get(), before);
        control.exec('DROP TRIGGER fail_draft;');
        assert.equal(service.commitFolderChange(staleSnapshot, {from: '数学', to: '新数学'}).accepted, true);
        const renamed = store.load();
        assert.equal(renamed.questions[0].folder, '新数学/统计');
        assert.equal(renamed.formDrafts['question:q-one'].fields['#newFolder'].value, '新数学/统计');
        assert.equal(renamed.formDrafts['question:q-one'].editors.questionEditor.value, '快照之后新增的内容');
        assert.equal(renamed.formDrafts['quick-question'].fields['#quickFolder'].value, '新数学/统计/练习');
        assert.deepEqual(renamed.formDrafts['new-question'], latestDrafts['new-question']);
        assert.deepEqual(renamed.formDrafts['note:q-one'], latestDrafts['note:q-one']);

        const deleted = structuredClone(renamed);
        deleted.folders = ['待整理'];
        deleted.questions[0].folder = '待整理';
        service.commitFolderChange(deleted, {from: '新数学', to: '待整理', deleted: true});
        assert.equal(store.load().formDrafts['quick-question'].fields['#quickFolder'].value, '待整理');
    } finally {
        control.close();
        store.close();
        fs.rmSync(directory, {recursive: true, force: true});
    }
});
