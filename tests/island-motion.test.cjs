const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const THREE = require('../extensions/wheatbay/three.min.js');
const IslandItems = require('../src/shared/island-items.js');
const IslandMotion = require('../src/shared/island-motion.js');
const designer = require('../src/main/island-item.cjs');
const {loadModels} = require('./harbor-fixture.cjs');

function runtime() {
    const context = vm.createContext({
        THREE, IslandMotion, IslandItems, IslandFarm: {side: 32, current: state => state.island},
        matchMedia: () => ({matches: false}), cameraState: {scale: 1}, islandSeconds: 0,
    });
    loadModels(context);
    for (const file of ['island-effects.js', 'island-art.js', 'island-scene.js']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '../extensions/wheatbay', file), 'utf8'), context);
    }
    return context;
}
const spin = {
    effect: 'spin', targets: [1, 3], axis: 'z', when: 'working', pivot: [0, 0.3, 0],
    strength: 1, period: 4, interval: 0,
};
test('同一份结构化响应保存造型与动效，图鉴目录不携带动作和部件', async t => {
    const directory = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'motion-'));
    t.after(() => fs.rmSync(directory, {force: true, recursive: true}));
    const parts = structuredClone(runtime().localParts({kind: 'duck', color: '金黄'}));
    const sample = {kind: 'seed', name: '风轮麦', motif: '风轮', color: '金黄', parts};
    let calls = 0;
    const invoke = async (config, signal, schema, prompt) => {
        calls++;
        assert.ok(schema.required.includes('motion'));
        assert.match(prompt, /从 0 开始/);
        return {...sample, motion: [{...spin, program: 'ignored'}, {...spin, targets: [999]}]};
    };
    const settings = {root: directory, invoke};
    const open = () => designer.daily({}, {level: 9, used: []}, new AbortController().signal, directory, settings);
    const item = await open();
    assert.deepEqual(item.motion, [spin]);
    assert.deepEqual(await open(), item);
    assert.equal(calls, 1);
    const [summary] = await designer.albumRecords(directory);
    assert.equal(summary.motion, undefined);
    assert.equal(summary.parts, undefined);
    const [detail] = await designer.albumRecords(directory, [item.date]);
    assert.deepEqual(detail.motion, item.motion);
    assert.deepEqual(detail.parts, item.parts);
});

test('过滤未知动作、越界索引和无效周期，原有模型仍有对应的动作', () => {
    const parts = Array(29).fill({y: 0.8});
    const motion = [{...spin, period: 0}, {...spin, effect: 'script'}, {...spin, targets: [-1]}];
    const flower = {kind: 'float', name: '莲花浮灯', motif: '重瓣莲花', motion};
    assert.deepEqual(IslandMotion.resolve(flower, parts).map(t => t.effect), ['bob', 'bloom', 'glow', 'ripple']);
    const lamp = {kind: 'lamp', name: '圆顶提梁灯', motif: '老式煤油灯'};
    assert.deepEqual(IslandMotion.resolve(lamp, parts).find(t => t.effect === 'swing').targets, [21]);
    assert.equal(lamp.motion, undefined);
});

test('转动指定实例，不改变底座。仅在生产时运行，停止后回到初始矩阵', () => {
    const {collectible} = runtime();
    const item = {kind: 'shed', motion: [{...spin, targets: [0]}]};
    const model = collectible(item, 'preview');
    const {motion} = model.userData;
    const mesh = model.children[0].children[0].children[0];
    const original = mesh.instanceMatrix.array.slice();
    motion.update(1, false, false);
    assert.deepEqual(mesh.instanceMatrix.array, original);
    motion.update(1, false, true);
    const rotated = mesh.instanceMatrix.array.slice();
    assert.notDeepEqual(rotated.slice(0, 16), original.slice(0, 16));
    assert.deepEqual(rotated.slice(16), original.slice(16));
    motion.update(5, false, true);
    assert.deepEqual(mesh.instanceMatrix.array, rotated);
    motion.update(6, false, false);
    assert.deepEqual(mesh.instanceMatrix.array, original);
    assert.equal(collectible(item, 'thumbnail').userData.motion, undefined);
});

test('岛上远景降频，画面之外跳过，安放与轻点按需触发', () => {
    const {animateCollectibles, cameraState} = runtime();
    const calls = [];
    const motion = {trigger: (...args) => calls.push(args), update: (...args) => calls.push(args)};
    const actor = {position: new THREE.Vector3(), userData: {motion}};
    const cam = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.01, 20);
    const scene = {cam, clock: [], night: true, collectibles: new Map([[4, actor]])};
    const state = {island: {cells: {4: {type: 'coop', due: Date.now() + 60000}}}};
    const controls = animateCollectibles(state, scene);
    const [draw] = scene.clock;
    draw(0);
    draw(0.04);
    assert.deepEqual(calls, [[0, true, true]]);
    cameraState.scale = 3;
    draw(0.1);
    draw(0.14);
    assert.equal(calls.length, 3);
    actor.position.x = 20;
    draw(0.2);
    assert.equal(calls.length, 3);
    controls.react(4, true);
    controls.react(4);
    assert.deepEqual(calls.slice(-2), [[0, true], [0, false]]);
});

test('新备选有完整三维部件和动效，睡莲不发光', () => {
    const context = runtime();
    for (const kind of ['apple', 'barn', 'lotus', 'root', 'rabbit', 'fountain']) {
        const item = {kind, color:'珊瑚红', name:'本地备选', motif:'实体模型', variant:0};
        const parts = structuredClone(context.localParts(item));
        const model = designer.validated({...item, parts}, [kind], []);
        assert.ok(model.motion.length > 0);
        assert.ok(!model.motion.some(track => track.effect === 'glow'));
    }
});
