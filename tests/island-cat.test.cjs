const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const THREE = require('../extensions/wheatbay/three.min.js');
const IslandFarm = require('../src/shared/island-farm.js');
const IslandItems = require('../src/shared/island-items.js');
const PortLayout = require('../src/shared/port-layout.js');
const {load, loadModels} = require('./harbor-fixture.cjs');

function yard() {
    const ctx = vm.createContext({THREE, IslandFarm, IslandItems, PortLayout, islandTerrains: [],
        matchMedia: () => ({matches: false})});
    for (const name of ['island-scene', 'island-camera', 'island-nature', 'port-layout', 'port-garden',
        'port', 'island-themes', 'tide-models', 'tide-bay', 'pasture', 'island-cat', 'island-cat-art']) {
        vm.runInContext(load(name + '.js'), ctx);
    }
    const state = IslandFarm.create(Date.now());
    const island = IslandFarm.current(state);
    const layout = state.portLayout = PortLayout.initial(0, island);
    const {x, z, turn, size} = layout.pieces.find(piece => piece.kind === 'kitty');
    const home = {x, z, size, height: .445, yaw: turn * Math.PI / 12};
    const field = {island, region: 0, layout, free: ctx.pastureGround(state), occupied: new Map()};
    function create(night = false, memory = new Map()) {
        field.occupied = new Map();
        const sim = ctx.kittyColony([home], field, night, memory);
        const [key, cat] = sim.cats.entries().next().value;
        return {sim, cat, act: action => sim.command(key, action, 0)};
    }
    return {ctx, state, home, field, create};
}

test('原版纸帆港的阿橘会出门、洗脸、小睡、伸懒腰并回到摆件的精确坐标，不写存档', () => {
    const {state, field, create, home} = yard();
    const saved = JSON.stringify(state);
    const {sim, cat} = create();
    const modes = new Set();
    for (let frame = 0; frame < 4500; frame++) {
        sim.step(1 / 30);
        modes.add(cat.mode);
        assert.ok(Number.isFinite(cat.x + cat.z + cat.floor + cat.yaw));
        for (const tile of field.occupied.keys()) {
            assert.equal(field.free[tile], 1);
            assert.ok(IslandFarm.available(state, tile));
        }
        if (cat.mode === 'sleep') {
            assert.deepEqual([cat.x, cat.z], [home.x, home.z]);
        }
    }
    for (const mode of ['sit', 'walk', 'wash', 'sniff', 'back', 'sleep', 'stretch']) {
        assert.ok(modes.has(mode), mode);
    }
    assert.equal(JSON.stringify(state), saved);
});

test('中途唤回、路上改建与夜间叫醒都能恢复，散步结束不占路', () => {
    const {home, field, create} = yard();
    const {sim, cat, act} = create();
    act('walk');
    sim.step(.09);
    assert.ok(cat.target);
    act('back');
    for (let frame = 0; frame < 100 && cat.mode !== 'sit'; frame++) {
        sim.step(.05);
    }
    assert.equal(cat.mode, 'sit');
    assert.deepEqual([cat.x, cat.z], [home.x, home.z]);
    assert.equal(field.claims.size, 0);
    assert.equal(field.occupied.size, 0);
    act('walk');
    field.free[cat.trail[1].tile] = 0;
    const dark = create(true, sim.cats);
    assert.equal(dark.cat.index, 0);
    assert.equal(dark.cat.mode, 'sleep');
    dark.act('stretch');
    assert.equal(dark.cat.mode, 'stretch');
    dark.act('rub');
    assert.equal(dark.cat.mode, 'rub');
    dark.act('wash');
    assert.equal(dark.cat.mode, 'wash');
    for (let frame = 0; frame < 750; frame++) {
        dark.sim.step(.05);
    }
    assert.equal(dark.cat.mode, 'sleep');
    const morning = create(false, dark.sim.cats);
    morning.sim.step(.05);
    assert.equal(morning.cat.mode, 'stretch');
});

test('多只阿橘互相让路并避开牧场动物，封路时在原地活动', () => {
    const {home, field, ctx} = yard();
    const homes = [home, {...home, x: home.x - 2}];
    const goat = {kind: 'goat'};
    const tile = field.free.indexOf(1, 521);
    field.occupied.set(tile, goat);
    const sim = ctx.kittyColony(homes, field, false, new Map());
    assert.equal(sim.cats.size, 2);
    for (let frame = 0; frame < 1100; frame++) {
        sim.step(.08);
        const reserved = new Set();
        for (const cat of sim.cats.values()) {
            for (const point of cat.trail.slice(1)) {
                assert.ok(!reserved.has(point.tile));
                reserved.add(point.tile);
                assert.notEqual(tile, point.tile);
            }
        }
        assert.deepEqual(new Set(field.claims), reserved);
        assert.equal(field.occupied.get(tile), goat);
    }
    field.free.fill(0);
    field.occupied.clear();
    const rest = ctx.kittyColony(homes, field, false, sim.cats);
    for (let frame = 0; frame < 240; frame++) {
        rest.step(.1);
    }
    for (const cat of rest.cats.values()) {
        assert.deepEqual([cat.x, cat.z], [cat.home.x, cat.home.z]);
    }
});

test('内联模型的远近两档都有全套关节，眼睑、舌尖、铃铛和尾巴独立', () => {
    const {ctx} = yard();
    loadModels(ctx);
    const joints = Object.keys(vm.runInContext('kittyBones', ctx)).sort();
    assert.equal(ctx.harborFiles.aju.length, 2);
    for (const model of ctx.harborFiles.aju) {
        const names = new Set(model.groups.map(([tag]) => tag.split('.')[0]));
        assert.deepEqual([...names].sort(), joints);
        assert.equal(model.groups.reduce((total, [, n]) => total + n, 0), model.vertices);
    }
});

test('摆到耕地外围仍能在岸上散步，途中不进水也不踩其他摆件', () => {
    const {home, field, ctx, create} = yard();
    Object.assign(home, {x: -18.5, z: -6.5});
    field.layout.pieces = [{...home, kind: 'kitty'}, {x: -19.5, z: -6.5, kind: 'bench', size: 1}];
    const {sim, cat, act} = create();
    act('walk');
    assert.equal(cat.mode, 'walk');
    for (let frame = 0; frame < 500; frame++) {
        sim.step(.08);
        assert.ok(ctx.waterDepth(cat.x, cat.z) < 0);
        assert.ok(ctx.valleyDepth(cat.x, cat.z, 0, field.layout) < 0);
        assert.ok(Math.hypot(cat.x + 19.5, cat.z + 6.5) > .8);
    }
});

test('潮汐岛的桥头伸出占地圆，散步路线按桥板的实际方向让行', () => {
    const {ctx, state} = yard();
    state.current = 2;
    state.islands[2] = IslandFarm.newIsland();
    const layout = state.portLayout = PortLayout.initial(2, state.islands[2]);
    const bridge = layout.pieces.find(piece => piece.kind === 'tideBridge');
    const home = {x: -2.25, z: 3.15, size: 1.36, height: .445, yaw: 0};
    layout.pieces.push({...home, kind: 'kitty', turn: 0});
    const exits = new Map();
    const free = ctx.pastureGround(state, [], null, exits);
    assert.equal(free[653], 0);
    assert.ok(!exits.has(653));
    assert.equal(exits.get(589).kind, 'kitty');
    const field = {island: state.islands[2], region: 2, free, layout, exits, occupied: new Map(), claims: new Set()};
    const route = ctx.kittyPath(ctx.kittyAtHome(home, 0, false), field);
    assert.equal(route[1].tile, 589);
    assert.ok(!route.some(point => point.tile === 653));
    assert.equal(ctx.pastureBridgeCovers(bridge, 2.49, -.1), true);
    bridge.turn = 6;
    assert.equal(ctx.pastureBridgeCovers(bridge, 2.49, -.1), false);
    assert.equal(ctx.pastureBridgeCovers(bridge, -.1, 2.49), true);
});
