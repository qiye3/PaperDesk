const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const IslandFarm = require('../src/shared/island-farm.js');
const IslandStudy = require('../src/shared/island-study.js');
const PaperdeskDaily = require('../src/shared/daily-question.js');

function windowFixture({on = true, active = null, hasSave = true} = {}) {
    const island = IslandFarm.create(Date.now());
    island.ledger.push({attemptId: 'private-attempt'});
    island.challenge = {id: 'private-challenge', ids: ['private-question']};
    island.picnic.serving = 'carrot';
    island.storage.push({id: 'stored', object: {type: 'lamp', reward: '2026-12-01'}});
    const state = {active, questions: [], attempts: [], papers: [], settings: {}};
    const key = 'paperdesk.wheatbay.islands.v2';
    const enabledKey = 'paperdesk.wheatbay.enabledSince';
    const local = new Map();
    if (on) local.set(enabledKey, '1');
    if (hasSave) local.set(key, JSON.stringify(island));
    let visits = 0;
    const entries = [];
    let tab, slot, receive;
    const parent = {
        append(frame) {
            frame.parentNode = this;
            frame.isConnected = true;
        },
        moveBefore(frame) {
            assert.ok(frame.isConnected);
            this.append(frame);
        },
        getBoundingClientRect: () => ({width: 1120, height: 800}),
    };
    const document = {
        hasFocus: () => true,
        body: parent,
        getElementById: id => (id === 'wheatbaySlot' ? slot : tab?.isConnected && tab.id === id ? tab : null),
        querySelector: () => parent,
        createElement(tag) {
            assert.equal(tag, 'iframe');
            visits++;
            tab = {
                style: {},
                contentWindow: {postMessage: d => entries.push(structuredClone(d))},
                getBoundingClientRect: parent.getBoundingClientRect,
                remove() {
                    this.isConnected = false;
                },
            };
            return tab;
        },
    };
    const context = vm.createContext({
        IslandFarm,
        IslandStudy,
        PaperdeskDaily,
        document,
        setInterval() {},
        addEventListener: (_, fn) => {
            receive = fn;
        },
        localStorage: {
            getItem: key => local.get(key) ?? null,
            setItem: (k, v) => local.set(k, v),
            removeItem: k => local.delete(k),
        },
        sessionStorage: {getItem: () => null, removeItem() {}},
    });
    context.window = context;
    vm.runInContext(fs.readFileSync(require.resolve('../src/renderer/wheatbay-host.js'), 'utf8'), context);
    const host = context.PaperdeskWheatbay;
    const before = local.get(key);
    host.connect({getState: () => state, busy: () => !slot, toast: assert.fail});
    const request = (data, source = tab?.contentWindow) => receive({source, data: {wheatbay: 'request', ...data}});
    function switchTab(visible) {
        host.detach(Boolean(state.active));
        slot = visible ? Object.create(parent) : null;
        if (!state.active) host.attach();
    }
    return {
        state,
        host,
        entries,
        before,
        request,
        switchTab,
        get frame() {
            return tab;
        },
        get visits() {
            return visits;
        },
        saved: () => local.get(key),
    };
}

test('预热只传当前游戏画面，不读草稿、不触发结算，离开时暂停，考试立即销毁', () => {
    const app = windowFixture();
    const first = app.frame;
    assert.equal(first.sandbox, 'allow-scripts');
    assert.ok(first.inert);
    app.request({action: 'ready'}, {});
    assert.equal(app.entries.length, 0);
    app.request({action: 'ready'});
    assert.equal(app.entries[0].wheatbay, 'prepareScene');
    assert.equal(app.entries[0].picnic.serving, 'carrot');
    assert.equal(app.entries[0].storage[0].id, 'stored');
    assert.doesNotMatch(JSON.stringify(app.entries), /private-/);
    app.request({action: 'picnicSeen', version: 0});
    assert.equal(app.saved(), app.before);
    app.switchTab(true);
    assert.equal(app.entries.at(-1).wheatbay, 'islands');
    assert.equal(first.inert, false);
    app.switchTab(false);
    assert.equal(app.entries.at(-1).wheatbay, 'suspend');
    const save = app.saved();
    app.request({action: 'unlock', index: 2});
    assert.equal(app.saved(), save);
    app.switchTab(true);
    assert.equal(app.visits, 1);
    assert.equal(app.frame, first);
    app.state.active = {stage: 'paused'};
    app.switchTab(false);
    assert.equal(first.isConnected, false);
    app.request({action: 'ready'}, first.contentWindow);
    assert.equal(app.entries.at(-1).wheatbay, 'islands');
});

test('正式打开抢先于预热时，宿主只发送正式场景，禁用后不保存旧窗口', () => {
    const app = windowFixture();
    app.switchTab(true);
    app.request({action: 'ready'});
    assert.deepEqual(
        app.entries.map(entry => entry.wheatbay),
        ['islands'],
    );
    app.host.toggle(false);
    app.switchTab(false);
    assert.equal(app.frame.isConnected, false);
    assert.equal(windowFixture({on: false}).visits, 0);
    assert.equal(windowFixture({active: {stage: 'exam'}}).visits, 0);
});

test('首次使用的空档只预览初始地形，不提前创建存档', () => {
    const app = windowFixture({hasSave: false});
    app.request({action: 'ready'});
    assert.equal(app.entries[0].current, 0);
    assert.equal(app.saved(), undefined);
});
