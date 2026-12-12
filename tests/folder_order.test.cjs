const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const order = require('../src/shared/folder-order.js');
const {normalize} = require('../src/shared/question-model.js');
const {openStore} = require('../src/main/storage.cjs');
const {encodeBackup, decodeBackup} = require('../src/main/backup.cjs');

function fixture() {
    return {
        questions: [normalize({id: 'q1', stem: '原题干', folder: '机器学习/深度学习', note: '原笔记'})],
        papers: [], attempts: [], folders: ['代码练习/算法', '代码练习/实现', '机器学习/深度学习', '机器学习/统计学习', '绿皮书'],
        settings: {}, active: null,
    };
}

const children = (state, directory = '') => order.paths(state).filter(path => order.parent(path) === directory);

test('默认顺序沿用名称排序，拖动父目录移动整棵分支，子目录和待整理可独立排序', () => {
    const state = fixture();
    const before = structuredClone(state);
    assert.deepEqual(children(state), ['代码练习', '机器学习', '绿皮书', '待整理'].sort((left, right) => left.localeCompare(right, 'zh')));
    order.place(state, '绿皮书', '代码练习', 'before');
    assert.equal(children(state)[0], '绿皮书');
    order.place(state, '代码练习', '机器学习', 'after');
    const paths = order.paths(state);
    assert.equal(paths.indexOf('代码练习'), paths.indexOf('机器学习/统计学习') + 1);
    order.place(state, '机器学习/统计学习', '机器学习/深度学习', 'before');
    assert.deepEqual(children(state, '机器学习'), ['机器学习/统计学习', '机器学习/深度学习']);
    order.place(state, '待整理', '绿皮书', 'before');
    assert.equal(children(state)[0], '待整理');
    assert.deepEqual({...state, folderOrder: undefined}, {...before, folderOrder: undefined});
    assert.throws(() => order.place(state, '机器学习', '机器学习/深度学习', 'after'), /同一级/);
});

test('手动排序后新目录追加，重命名保留位置，删除移除关联并清理失效目标', () => {
    const state = fixture();
    order.place(state, '绿皮书', '代码练习', 'before');
    state.folders.push('新增目录');
    assert.equal(children(state).at(-1), '新增目录');
    const originalIndex = children(state).indexOf('机器学习');
    state.folders = state.folders.map(path => path.replace(/^机器学习/, '新机器学习'));
    state.questions[0].folder = '新机器学习/深度学习';
    order.remap(state, '机器学习', '新机器学习');
    assert.equal(children(state).indexOf('新机器学习'), originalIndex);
    assert.deepEqual(children(state, '新机器学习'), ['新机器学习/深度学习', '新机器学习/统计学习']);
    state.folderOrder.push('旧目标');
    state.folders = state.folders.map(path => path === '绿皮书' ? '旧目标' : path);
    order.remap(state, '绿皮书', '旧目标');
    assert.equal(children(state)[0], '旧目标');
    assert.equal(state.folderOrder.filter(path => path === '旧目标').length, 1);
    order.remap(state, '新机器学习', '待整理', true);
    assert(!state.folderOrder.some(path => path.startsWith('新机器学习')));
});

test('目录顺序通过 SQLite 重启和备份恢复保留，错误排序元数据拒绝写入', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-folder-order-'));
    const filename = path.join(directory, 'workspace.sqlite');
    let store = openStore(filename);
    try {
        const state = fixture();
        order.place(state, '绿皮书', '代码练习', 'before');
        order.place(state, '机器学习/统计学习', '机器学习/深度学习', 'before');
        store.save(state);
        store.close();
        store = openStore(filename);
        const restored = decodeBackup(encodeBackup(store.load()));
        assert.deepEqual(order.paths(restored), order.paths(state));
        const invalid = structuredClone(state);
        invalid.folderOrder.push(invalid.folderOrder[0]);
        assert.throws(() => store.save(invalid), /目录排序/);
        assert.deepEqual(store.load().folderOrder, state.folderOrder);
    } finally {
        store.close();
        fs.rmSync(directory, {recursive: true, force: true});
    }
});
