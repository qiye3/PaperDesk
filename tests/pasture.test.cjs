const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const THREE = require('../extensions/wheatbay/three.min.js');
const IslandFarm = require('../src/shared/island-farm.js');
const IslandItems = require('../src/shared/island-items.js');
const PortLayout = require('../src/shared/port-layout.js');
const {load, loadModels} = require('./harbor-fixture.cjs');

function pasture() {
    const ctx = vm.createContext({THREE, IslandFarm, IslandItems, PortLayout, islandTerrains: [], matchMedia: () => ({matches:false})});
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
            const poses = new THREE.InstancedBufferAttribute(new Float32Array(4), 4);
            const gestures = new THREE.InstancedBufferAttribute(new Float32Array(4), 4);
            const geometry = ctx.pastureGeometry(kind, lod, poses, gestures);
            assert.equal(geometry.attributes.animalGesture, gestures);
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

function waterfowl() {
    const ctx = pasture();
    loadModels(ctx);
    for (const file of ['island-climate', 'island-terrain', 'pasture-art']) {
        vm.runInContext(load(file + '.js'), ctx);
    }
    return ctx;
}

function shore(ctx, state, entries, season, trail = []) {
    const region = state.current;
    const terrain = ctx.islandSurface(region, season, false);
    ctx.shapePonds(terrain, IslandFarm.current(state), region, state.portLayout);
    const bank = ctx.pastureBank({region, season}, entries);
    return {bank, free: ctx.pastureGround(state, trail, bank)};
}

function advance(sim, condition, seconds = 30) {
    for (let frame = 0; frame < seconds * 30; frame++) {
        sim.step(1 / 30);
        if (condition(sim.herd[0])) {
            return;
        }
    }
    assert.fail('没有在预期时间完成动作');
}

test('白鸭和白鹅沿可达河湖划水、戏水、上岸梳羽，鹌鹑只在岸上活动', () => {
    const ctx = waterfowl();
    const state = IslandFarm.create(Date.now());
    state.portLayout = {river: true, lake: true, pieces: []};
    const entries = [{home: 557, kind: 'mallard'}, {home: 558, kind: 'goose'}, {home: 559, kind: 'quail'}];
    for (let region = 0; region < 4; region++) {
        if (region) {
            state.islands.push(IslandFarm.newIsland());
        }
        state.current = region;
        const land = IslandFarm.current(state);
        for (const {home, kind} of entries) {
            land.cells[home] = {type: kind};
        }
        const saved = JSON.stringify(land);
        const {free, bank} = shore(ctx, state, entries, 1);
        const sim = ctx.pastureWalk(free, entries, false);
        for (const {home, kind} of entries) {
            assert.equal(sim.canSwim(home), region !== 3 && kind !== 'quail');
        }
        if (region === 3) {
            continue;
        }
        sim.interact(557, 'swim');
        const target = sim.swimTarget(sim.herd[0]);
        assert.ok(bank(target.x, target.z) < 0);
        const activity = new Set();
        const visited = new Set();
        const pose = {};
        let height = .462;
        advance(sim, duck => {
            const occupied = new Set();
            for (const animal of sim.herd) {
                for (const tile of new Set([animal.from, animal.to])) {
                    assert.ok(!occupied.has(tile));
                    assert.ok(IslandFarm.available(state, tile));
                    if (animal.kind === 'quail') {
                        assert.ok(tile === animal.home || free[tile] === 1);
                    }
                    occupied.add(tile);
                }
            }
            ctx.pastureGesture(duck, pose);
            ctx.pastureLevel(duck, pose, bank, () => .462);
            assert.ok(Math.abs(height - pose.floor) < .14);
            height = pose.floor;
            if (height < -.1) {
                visited.add(duck.from);
            }
            activity.add(sim.status(duck.home));
            return activity.has('上岸中') && duck.mode === 'preen' && Math.abs(pose.look) > 1.4;
        }, 55);
        assert.ok(visited.size >= 2);
        assert.ok(activity.has('游泳中') && activity.has('戏水中'));
        assert.ok(pose.accent > .2 && height > .4);
        assert.equal(JSON.stringify(land), saved);
    }
});

test('手挖池塘支持主动入水和唤回，封路、结冰后不会继续划水或穿过围栏', () => {
    const ctx = waterfowl();
    const state = IslandFarm.create(Date.now());
    const island = IslandFarm.current(state);
    const home = 526;
    const entries = [{home, kind: 'mallard'}];
    const memory = new Map();
    state.portLayout = {river: false, lake: false, pieces: []};
    island.cells = {[home]: {type: 'mallard'}};
    island.ground = {};
    for (const tile of [home - 32, home + 32, home - 1]) {
        island.cells[tile] = {type: 'fence'};
    }
    for (let row = 15; row <= 17; row++) {
        for (let col = 18; col <= 22; col++) {
            island.ground[row * 32 + col] = 'water';
        }
    }
    const start = (season, trail) => ctx.pastureWalk(shore(ctx, state, entries, season, trail).free, entries, false, memory);
    assert.equal(start(0, [{index: home + 1}]).canSwim(home), false);
    let sim = start(0);
    assert.equal(sim.canSwim(home), true);
    sim.interact(home, 'swim');
    advance(sim, duck => duck.bath?.until > 0);
    sim.interact(home, 'preen');
    advance(sim, duck => duck.mode === 'preen');
    assert.equal(sim.status(home), '梳羽中');
    sim.interact(home, 'swim');
    advance(sim, duck => duck.mode === 'bathe');
    sim.interact(home, true);
    advance(sim, duck => duck.from === home && duck.mode === 'idle');
    sim.interact(home, 'swim');
    advance(sim, duck => duck.bath?.until > 0);
    sim = start(3);
    assert.equal(sim.canSwim(home), false);
    const duck = sim.herd[0];
    assert.equal(duck.from, home);
    assert.equal(duck.to, home);
    assert.equal(duck.afloat, false);
    assert.equal(duck.bath, null);
});

test('招呼有先后回应，整夜连续安睡，点按时各品种的耳翼、重心和眼神不同', () => {
    const ctx = pasture();
    vm.runInContext(load('pasture-art.js'), ctx);
    const blocked = new Uint8Array(1024);
    const pair = ctx.pastureWalk(blocked, [{home: 495, kind: 'goat'}, {home: 496, kind: 'alpaca'}], false);
    advance(pair, animal => animal.mode === 'greet');
    const [lead, reply] = pair.herd.slice().sort((a, b) => a.reply - b.reply);
    const first = {}, second = {};
    advance(pair, () => lead.time - lead.started > .58);
    ctx.pastureGesture(lead, first);
    ctx.pastureGesture(reply, second);
    assert.ok(first.forward > .04 && second.forward === 0);
    advance(pair, () => reply.time - reply.started > 1.19);
    ctx.pastureGesture(lead, first);
    ctx.pastureGesture(reply, second);
    assert.ok(second.forward > .04 && first.forward === 0);

    const entries = Object.keys(IslandItems.animals).map((kind, index) => ({kind, home: 401 + index * 2}));
    const night = ctx.pastureWalk(blocked, entries, true);
    for (let frame = 0; frame < 900; frame++) {
        night.step(1 / 15);
        assert.ok(night.herd.every(animal => animal.rest === 1 && animal.from === animal.home));
    }
    for (const {home} of entries) {
        night.interact(home, false);
    }
    const peaks = {};
    const pose = {};
    for (let frame = 0; frame < 36; frame++) {
        night.step(1 / 30);
        for (const animal of night.herd) {
            ctx.pastureGesture(animal, pose);
            const peak = peaks[animal.kind] ??= {accent: 0, bob: 0, forward: 0, pitch: 0};
            for (const key of Object.keys(peak)) {
                peak[key] = Math.max(peak[key], Math.abs(pose[key]));
            }
        }
    }
    assert.ok(peaks.bunny.bob > .16 && peaks.alpaca.forward > .07 && peaks.goat.pitch > .2);
    assert.ok(peaks.mallard.accent > .9 && peaks.quail.accent > .9 && peaks.goose.accent > .9);
    assert.ok(peaks.apiary.accent > .9 && peaks.silkworm.bob < .01);
});

test('动物迎面回窝时能绕路通过，不会在相邻两排反复让行', () => {
    const ctx = pasture();
    const entries = [{home: 465, kind: 'goat'}, {home: 470, kind: 'quail'}];
    const memory = new Map();
    const lane = () => {
        const field = new Uint8Array(1024);
        field.fill(1, 465, 471);
        field.fill(1, 434, 438);
        return field;
    };
    const day = ctx.pastureWalk(lane(), entries, false, memory);
    // 两只动物在主路上迎面相遇，北边有一条可以绕行的小路。
    for (const [index, animal] of day.herd.entries()) {
        animal.from = animal.to = 468 - index;
        [animal.x, animal.z] = ctx.farmPoint(animal.from);
    }
    const night = ctx.pastureWalk(lane(), entries, true, memory);
    let detour = false;
    advance(night, () => {
        const [goat, quail] = night.herd;
        assert.ok(![goat.from, goat.to].includes(quail.from));
        assert.ok(![goat.from, goat.to].includes(quail.to));
        if (goat.from < 465 || quail.from < 465) {
            detour = true;
        }
        return goat.mode === 'sleep' && quail.mode === 'sleep';
    }, 12);
    assert.ok(detour);
    assert.ok(night.herd.every(animal => animal.from === animal.home));
});
