const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const THREE = require('../extensions/wheatbay/three.min.js');
const IslandFarm = require('../src/shared/island-farm.js');
const IslandItems = require('../src/shared/island-items.js');
const PortLayout = require('../src/shared/port-layout.js');
const {load, loadModels} = require('./harbor-fixture.cjs');

function pasture() {
    const ctx = vm.createContext({THREE, IslandFarm, IslandItems, PortLayout, matchMedia: () => ({matches:false})});
    for (const file of ['island-scene', 'island-camera', 'island-nature', 'port-layout', 'port-garden', 'pasture']) {
        vm.runInContext(load(file+'.js'), ctx);
    }
    return ctx;
}

test('四岛散养不踩作物、水道、建筑、小禾路线和未开放区域，不改原存档', () => {
    const ctx = pasture();
    const state = IslandFarm.create(Date.now());
    state.portLayout = {river:true, lake:true, pieces:[]};
    for (let region = 0; region < 4; region++) {
        if (region) state.islands.push(IslandFarm.newIsland());
        state.current = region;
        const land = IslandFarm.current(state);
        const entries = Object.keys(IslandItems.animals).map((kind,n) => ({kind, home: 395+n*33}));
        land.cells = Object.fromEntries(entries.map(({kind, home}) => [home, {type:kind}]));
        land.cells[493] = {type:'wheat',crop:true};
        land.cells[494] = {type:'house'};
        land.cells[495] = {type:'fence'};
        land.ground = {496:'water', 497:'grove'};
        const saved = JSON.stringify(state);
        const free = ctx.pastureGround(state, [{index:498}]);
        for (let i=493; i<=498; i++) assert.equal(free[i], 0);
        const sim = ctx.pastureWalk(free, entries, false);
        const walked = new Set(), modes = new Set();
        for (let n=0; n<2700; n++) {
            sim.step(1/30);
            const occupied = new Set();
            for (const a of sim.herd) {
                modes.add(a.mode);
                if (a.from !== a.home) walked.add(a.kind);
                for (const i of new Set([a.from, a.to])) {
                    assert.ok(!occupied.has(i));
                    occupied.add(i);
                    assert.ok(IslandFarm.available(state,i));
                    assert.ok(i === a.home || free[i]);
                }
                assert.ok([0,1,32].includes(Math.abs(a.from-a.to)));
                assert.ok(Number.isFinite(a.x+a.z+a.yaw+a.rest+a.dip));
            }
        }
        assert.equal(walked.size, entries.length);
        assert.ok(modes.has('graze'));
        assert.equal(JSON.stringify(state), saved);
    }
});

test('召回只走连通格，进食不重复发放，夜间能叫醒，改地形后不会困在围栏外', () => {
    const ctx = pasture();
    const home = 488;
    const entries = [{home,kind:'goat'}], memory = new Map();
    const field = () => {
        const free = new Uint8Array(1024);
        free.fill(1, home+1, home+9);
        return free;
    };
    let sim = ctx.pastureWalk(field(), entries, false, memory);
    function until(test) {
        for (let n=0; n<2400; n++) {
            sim.step(1/30);
            if (test(sim.herd[0])) return;
        }
        assert.fail('动物没有在预期内完成动作');
    }
    until(a => a.from > home+1);
    sim.interact(home, true);
    until(a => a.from === home && a.mode === 'idle');
    until(a => a.from > home+1);
    entries[0].due = Date.now()+60000;
    sim = ctx.pastureWalk(field(), entries, false, memory);
    until(a => a.from === home && a.mode === 'eat');
    until(a => a.from > home+1);
    const blocked = field();
    blocked[home+1] = 0;
    sim = ctx.pastureWalk(blocked, entries, true, memory);
    assert.equal(sim.herd[0].from,home);
    until(a => a.rest > .95);
    sim.interact(home,false);
    until(a => a.response > 0 && a.rest < .1);
    assert.equal(sim.status(home), '回应中');
});

test('近景和远景关节完整，蜂巢和桑叶留在家中，近景图鉴保留完整模型', () => {
    const ctx = pasture();
    loadModels(ctx);
    vm.runInContext(load('pasture-art.js'),ctx);
    for (const kind of Object.keys(IslandItems.animals)) {
        for (let lod=0; lod<2; lod++) {
            const geometry = ctx.pastureGeometry(kind,lod,new THREE.InstancedBufferAttribute(new Float32Array(4),4));
            const joints = geometry.attributes.animalJoint;
            assert.equal(joints.count, geometry.attributes.position.count);
            assert.ok(joints.array.every(Number.isFinite));
            const spec = ctx.harborFiles[kind][lod];
            const anchor = ctx.harborMesh(spec,false,false,0,{},'anchor');
            assert.equal(!!anchor, kind === 'apiary' || kind === 'silkworm');
            assert.equal(geometry.index.count + (anchor?.index.count || 0), spec.count);
            assert.equal(ctx.harborMesh(spec,false,false,0,{},'full').index.count,spec.count);
        }
    }
});
