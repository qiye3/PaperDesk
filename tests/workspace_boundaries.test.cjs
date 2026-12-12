const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {openStore} = require('../src/main/storage.cjs');
const {createExamService} = require('../src/main/exam.cjs');
const {encodeBackup, decodeBackup, validateRestorableState} = require('../src/main/backup.cjs');

function workspace() {
    return {questions: [], papers: [], attempts: [], folders: [], settings: {}, active: null};
}

function draft(title) {
    return {
        fields: {'#newTitle': {value: title}},
        editors: {questionEditor: {mode: 'source', value: '草稿公式 $x^2$'}},
    };
}

test('form drafts survive restart and stale renderer commits cannot replace them', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'paperdesk-drafts-'));
    const file = path.join(directory, 'exam.sqlite');
    let store = openStore(file);
    try {
        let service = createExamService(store);
        service.commit(workspace());
        const oldRendererState = structuredClone(service.get());
        service.replaceFormDrafts({'new-question': draft('需要保留的草稿')});
        service.commit(oldRendererState);
        assert.equal(service.get().formDrafts['new-question'].fields['#newTitle'].value, '需要保留的草稿');
        store.close();
        store = openStore(file);
        service = createExamService(store);
        assert.equal(service.get().formDrafts['new-question'].fields['#newTitle'].value, '需要保留的草稿');
        service.restoreWorkspace(workspace());
        assert.deepEqual(service.get().formDrafts, {});
        store.close();
        store = openStore(file);
        assert.deepEqual(store.load().formDrafts, {});
    } finally {
        store.close();
        fs.rmSync(directory, {recursive: true, force: true});
    }
});

test('complete backups preserve draft images and replace the current drafts when restored', () => {
    const image = 'data:image/png;base64,aGVsbG8=';
    const saved = {...workspace(), formDrafts: {'new-question': draft('备份中的草稿')}};
    saved.formDrafts['new-question'].editors.questionEditor.value += `\n![草图](${image})`;
    const restored = decodeBackup(encodeBackup(saved));
    assert.deepEqual(restored, saved);
    assert.throws(() => validateRestorableState({...workspace(), formDrafts: {'new-question': {fields: {}}}}));
});

test('failed draft writes and workspace restores keep the authoritative state unchanged', () => {
    const initial = {...workspace(), formDrafts: {'new-question': draft('原草稿')}};
    const store = {
        load: () => structuredClone(initial),
        save: () => {
            throw Error('模拟工作区写入失败');
        },
        saveFormDrafts: () => {
            throw Error('模拟草稿写入失败');
        },
    };
    const service = createExamService(store);
    assert.throws(() => service.replaceFormDrafts({'new-question': draft('未写入的草稿')}));
    assert.deepEqual(service.get(), initial);
    assert.throws(() => service.restoreWorkspace(workspace()));
    assert.deepEqual(service.get(), initial);
});
