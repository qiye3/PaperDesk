const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const THREE = require('../extensions/wheatbay/three.min.js');
const {load} = require('./harbor-fixture.cjs');

function fixture() {
    let now = 0;
    const parent = {};
    const window = Object.assign(new EventTarget(), {parent});
    const canvas = new EventTarget();
    const markers = Object.assign(new EventTarget(), {style: {setProperty() {}}, classList: {toggle() {}}});
    const nodes = {markers, pins: {firstElementChild: null, children: []}};
    let modal = false;
    const document = Object.assign(new EventTarget(), {
        body: {classList: {contains: () => false}},
        getElementById: id => nodes[id] || {hidden: true},
        querySelector: query => modal && query.startsWith('dialog') ? {} : null,
    });
    const context = vm.createContext({
        window, document, THREE, AbortController, clearTimeout, setTimeout,
        innerWidth: 900, devicePixelRatio: 1, reducedMotion: {matches: true},
        ResizeObserver: class {observe() {} disconnect() {}},
        performance: {now: () => now}, rememberWork() {}, farmForeground: true, sceneCovered: false,
    });
    vm.runInContext(load('island-camera.js'), context);
    const camera = new THREE.OrthographicCamera();
    const control = context.islandCamera({
        view: {clientWidth: 900, clientHeight: 610}, cam: camera, port: true, region: 0,
        gl: {domElement: canvas, getPixelRatio: () => 1, setSize() {}},
    }, () => {});
    const state = vm.runInContext('cameraState', context);
    Object.assign(state, {yaw: 0, scale: 3});
    control.size();
    function key(code, down = true, extras = {}) {
        const event = Object.assign(new Event(down ? 'keydown' : 'keyup', {cancelable: true}), {code, ...extras});
        window.dispatchEvent(event);
        return event.defaultPrevented;
    }
    function forward(code, down, source = parent) {
        window.dispatchEvent(Object.assign(new Event('message'), {source, data: {wheatbay: 'cameraKey', code, down}}));
    }
    function step() {
        now += 50;
        control.update(.05);
        const point = new THREE.Vector3(0, .58, 0).project(camera);
        return [point.x * 450, point.y * 305];
    }
    return {key, forward, step, state, window, document, control, modal: value => { modal = value; }};
}

test('WASD 按屏幕方向平移，旋转和俯仰后斜向与直行等速，松键停止', () => {
    const {state, step, key, control} = fixture();
    state.touring = true;
    assert.equal(key('KeyW'), true);
    const [x, y] = step();
    assert.ok(Math.abs(x) < 1e-6 && y < 0);
    assert.equal(state.touring, false);
    key('KeyW', false);
    assert.deepEqual(step(), [x, y]);
    Object.assign(state, {south: 0, east: 0, yaw: 1.28, pitch: .51});
    control.size();
    key('KeyA');
    key('KeyS');
    const [right, up] = step();
    assert.ok(right > 0 && up > 0);
    assert.ok(Math.abs(right - up) < 1e-6);
    assert.ok(Math.abs(Math.hypot(right, up) + y) < 1e-6);
    key('KeyW');
    key('KeyD');
    assert.deepEqual(step(), [right, up]);
    control.dispose();
});

test('只接收宿主按键，失焦、打开窗口、输入文字、组合键及销毁后不移动', () => {
    const {window, document, forward, step, control, key, state, modal} = fixture();
    forward('KeyD', true, {});
    step();
    assert.equal(state.east, 0);
    forward('KeyD', true);
    const left = step();
    assert.ok(left[0] < 0);
    forward('KeyD', false);
    assert.deepEqual(step(), left);
    key('KeyS');
    window.dispatchEvent(new Event('blur'));
    assert.deepEqual(step(), left);
    key('KeyA');
    modal(true);
    assert.deepEqual(step(), left);
    forward('KeyW', true);
    modal(false);
    assert.deepEqual(step(), left);
    document.activeElement = {matches: () => true};
    assert.equal(key('KeyD'), false);
    document.activeElement = null;
    for (const flag of ['metaKey', 'altKey', 'ctrlKey', 'isComposing']) {
        assert.equal(key('KeyS', true, {[flag]: true}), false);
    }
    control.dispose();
    forward('KeyW', true);
    assert.equal(key('KeyD'), false);
    assert.deepEqual(step(), left);
});

test('交互慢帧触发减负，单帧阻塞、静置和重新唤醒不降档', () => {
    const make = vm.runInNewContext(load('island-clock.js') + '\nislandLoad;', {FarmClock: {}});
    const loadFrame = make();
    assert.equal(loadFrame(82, true), false);
    for (let i = 0; i < 8; i++) assert.equal(loadFrame(16, true), false);
    for (let i = 0; i < 40; i++) assert.equal(loadFrame(33, false), false);
    for (let i = 0; i < 6; i++) loadFrame(33, true);
    assert.equal(loadFrame(33, true), true);
    for (let i = 0; i < 30; i++) loadFrame(16, true);
    assert.equal(loadFrame(16, true), false);
});

test('静置控制绘制次数，拖动与操作请求不等待下一个空闲帧', () => {
    let now = 0;
    let next;
    let draws = 0;
    let active = false;
    const context = {
        performance: {now: () => now}, document: {hidden: false}, sceneCovered: false,
        requestAnimationFrame: callback => { next = callback; return 1; },
        cancelAnimationFrame: () => { next = null; },
    };
    const frames = vm.runInNewContext(load('island-clock.js') + '\nislandFrames;', context)(
        () => draws++, false, () => true, () => 1000 / (active ? 60 : 30));
    frames.start();
    for (let i = 1; i <= 60; i++) {
        now = i * 1000 / 60;
        next();
    }
    assert.equal(draws, 31);
    now += 6;
    frames.invalidate();
    next();
    assert.equal(draws, 32);
    active = true;
    for (let i = 0; i < 60; i++) {
        now += i % 2 ? 19 : 14;
        next();
    }
    assert.equal(draws, 92);
    frames.dispose();
    assert.equal(next, null);
});
test('岛景着色程序仅保留最近使用的材质，未绘制与多变体材质立即释放，退出时清空', () => {
    const ctx = vm.createContext({matchMedia: () => ({matches: false})});
    vm.runInContext(load('island-scene.js'), ctx);
    const cache = ctx.islandProgramCache(2);
    const renderer = {properties: new WeakMap()};
    const disposed = [];
    function retire(id, program, count = 1) {
        const material = new THREE.MeshBasicMaterial();
        material.onBeforeCompile = () => id;
        material.customProgramCacheKey = () => id;
        material.addEventListener('dispose', () => disposed.push(id));
        if (program) {
            renderer.properties.set(material, {currentProgram: program, programs: {size: count}});
        }
        cache.retire(renderer, material);
        return material;
    }
    const water = retire('蓝色水面', 1);
    assert.equal(water.onBeforeCompile, THREE.Material.prototype.onBeforeCompile);
    assert.equal(water.customProgramCacheKey, THREE.Material.prototype.customProgramCacheKey);
    retire('麦浪', 2);
    retire('同一水面切换季节', 1);
    retire('蝠鲼', 3);
    retire('没有绘制', null);
    retire('变体过多', 4, 3);
    assert.deepEqual(disposed, ['同一水面切换季节', '麦浪', '没有绘制', '变体过多']);
    cache.clear();
    cache.clear();
    assert.deepEqual(disposed.slice(4), ['蓝色水面', '蝠鲼']);
});
