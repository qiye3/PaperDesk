const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const THREE = require('../extensions/wheatbay/three.min.js');
const IslandFarm = require('../src/shared/island-farm.js');
const {load, loadModels} = require('./harbor-fixture.cjs');

const runtime = vm.createContext({THREE, IslandFarm, islandTerrains: [], cameraState: {scale: 1}});
loadModels(runtime);
for (const file of ['island-climate.js', 'island-terrain.js']) vm.runInContext(load(file), runtime);

test('模型包的远近景、积雪与灯光共用材质分组，三角面索引保持在各自顶点内', () => {
    for (const [id, levels] of Object.entries(runtime.harborFiles)) {
        for (const spec of levels) {
            assert.equal(spec.offset % 4, 0, id);
            const full = runtime.harborMesh(spec, true, false, 0, {}, 'full');
            assert.equal(full.attributes.position.count, spec.vertices, id);
            assert.equal(full.index.count, spec.count, id);
            assert.ok(full.boundingSphere.radius > 0, id);
            assert.ok(full.attributes.normal.normalized, id);
            assert.ok(full.attributes.color.normalized, id);
            let base = 0;
            let face = 0;
            for (const [group, vertices, count] of spec.groups) {
                const end = face + count;
                for (; face < end; face++) {
                    const vertex = full.index.array[face];
                    if (vertex < base || vertex >= base + vertices) assert.fail(id + ' ' + group);
                }
                base += vertices;
            }
            const expected = spec.groups.reduce((sum, [tag, , count]) => sum + (tag.startsWith('snow') ? 0 : count), 0);
            const visible = ['solid', 'lit'].map(layer => runtime.harborMesh(spec, false, true, 0, {}, layer));
            assert.equal(
                visible.reduce((sum, mesh) => sum + (mesh?.index.count ?? 0), 0),
                expected,
                id,
            );
        }
    }
});

test('同一树型共享缓冲，远景首次使用低面数，放大和预览恢复母件', () => {
    function tree(zoom, preview = false) {
        const scene = {geos: {}, port: true, preview};
        runtime.cameraState.scale = zoom;
        return scene.geos[runtime.harborPart(scene, 'grove_oak', 'solid')];
    }
    const far = tree(1);
    const near = tree(4);
    assert.ok(far.index.count < near.index.count);
    assert.equal(far, tree(1));
    assert.equal(near, tree(1, true));
});

test('四岛地形法线与逐三角面计算一致，改水、撤销与换季不改原始岛岸', () => {
    const dry = {river: false, lake: false};
    const natural = {river: true, lake: true};
    for (const region of [0, 1, 2, 3]) {
        const terrain = runtime.islandSurface(region, 1, false);
        assert.equal(runtime.islandSurface(region, 1, false), terrain);
        const {floor, dist} = terrain;
        const base = floor.attributes.position.array.slice();
        const color = floor.attributes.color.array.slice();
        const mask = dist.image.data.slice();
        const island = {ground: {528: 'water', 529: 'water'}, cells: {496: {type: 'house'}}};
        runtime.shapePonds(terrain, island, region, natural);
        assert.notDeepEqual(floor.attributes.position.array, base);
        const copy = floor.clone();
        copy.computeVertexNormals();
        const expected = copy.attributes.normal.array;
        const actual = floor.attributes.normal.array;
        let gap = 0;
        for (let i = 0; i < expected.length; i++) gap = Math.max(gap, Math.abs(expected[i] - actual[i]));
        assert.ok(gap < 0.0001, '岛 ' + region + ' 法线误差 ' + gap);
        runtime.shapePonds(terrain, {cells: {}, ground: {}}, region, dry);
        assert.deepEqual(floor.attributes.position.array, base);
        assert.deepEqual(floor.attributes.color.array, color);
        assert.deepEqual(dist.image.data, mask);
        assert.notEqual(runtime.islandSurface(region, 3, true), terrain);
    }
});

test('生长中的橘树和作物不会提前显示果实，远近景共用成熟状态', () => {
    for (const id of ['citrus', 'corn', 'cotton', 'cane', 'log']) {
        for (const spec of runtime.harborFiles[id]) {
            const mature = runtime.harborMesh(spec, false, false, 0, {}, 'solid');
            const growing = runtime.harborMesh(spec, false, false, 0, {growing: true}, 'solid');
            const separateFruit = ['citrus', 'corn', 'cotton'].includes(id);
            if (separateFruit) assert.ok(growing.index.count < mature.index.count, id);
            else assert.equal(growing.index.count, mature.index.count, id);
            assert.ok(growing.index.count > 0);
        }
    }
});

test('切季不重建地形，河岸下方的草色在填塘和撤销后与直接进入该季一致', () => {
    const empty = {ground: {}, cells: {}};
    const pond = {ground: {528: 'water', 529: 'water'}, cells: {496: {type: 'house'}}};
    const open = {river: true, lake: true};
    const dry = {river: false, lake: false};
    for (const region of [0, 1, 2, 3]) {
        const summer = runtime.islandSurface(region, 1, false);
        runtime.shapePonds(summer, pond, region, open);
        const mesh = summer.floor;
        const mask = summer.dist;
        const heights = mesh.attributes.position.array.slice();
        const summerColor = mesh.attributes.color.array.slice();
        const winter = runtime.islandSurface(region, 3, true);
        runtime.shapePonds(winter, pond, region, open);
        assert.equal(winter.floor, mesh);
        assert.equal(winter.dist, mask);
        assert.deepEqual(mesh.attributes.position.array, heights);
        assert.notDeepEqual(mesh.attributes.color.array, summerColor);
        runtime.shapePonds(winter, empty, region, dry);
        const winterColor = mesh.attributes.color.array.slice();
        runtime.islandTerrains[region] = null;
        const fresh = runtime.islandSurface(region, 3, true);
        runtime.shapePonds(fresh, empty, region, dry);
        assert.deepEqual(winterColor, fresh.floor.attributes.color.array);
        const restored = runtime.islandSurface(region, 1, false);
        runtime.shapePonds(restored, pond, region, open);
        assert.deepEqual(restored.floor.attributes.color.array, summerColor);
    }
});
