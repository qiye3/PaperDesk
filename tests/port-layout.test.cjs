const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const farm = require('../src/shared/island-farm.js');
const items = require('../src/shared/island-items.js');
const port = require('../src/shared/port-layout.js');

function loadLayout() {
    const world = vm.createContext({
        IslandItems: items,
        IslandFarm: farm,
        PortLayout: port,
        matchMedia: () => ({}),
        document: {getElementById: () => ({})},
    });
    for (const name of [
        'island-scene',
        'island-nature',
        'port',
        'port-layout',
        'island-themes',
        'wind-models',
        'wind-bay',
        'tide-models',
        'tide-bay',
        'reef-models',
        'reef',
        'island-book',
        'island-climate',
    ]) {
        const file = require.resolve('../extensions/wheatbay/' + name + '.js');
        vm.runInContext(fs.readFileSync(file, 'utf8'), world);
    }
    return world;
}

test('纸帆港的起始布景跟随旧屋，保持九格作物与收藏计时，挪走后布景恢复', () => {
    const view = loadLayout();
    const island = farm.newIsland();
    delete island.cells[496];
    island.cells[526] = {type: 'house'};
    for (const row of [18, 19, 20]) {
        for (const column of [17, 18, 19]) {
            island.cells[row * 32 + column] = {type: 'seed', crop: true, reward: '2026-11-01', at: 1000, due: 5000};
        }
    }
    const original = structuredClone(island);
    const plan = view.defaultPort(island);
    assert.ok(port.valid(plan));
    assert.deepEqual([...view.portHome(island)], [-1.5, 0.5]);
    const bench = {kind: 'bench', x: 1.5, z: 2.5, turn: 0, size: 1};
    assert.ok(view.portConflict(island, bench));
    assert.deepEqual(island, original);
    delete island.cells[593];
    assert.equal(view.portConflict(island, bench), '');
    island.ground[593] = 'water';
    assert.ok(view.portConflict(island, bench));
    const [x, z] = view.lampPoint(0);
    const ferry = {...bench, kind: 'ferry', x, z};
    assert.equal(view.portConflict(island, ferry), '');
    island.lights = ['2026-11-02'];
    assert.ok(view.portConflict(island, ferry));
});

test('自定义空岛不会回填默认港街。无效种类、朝向、坐标和过量布景不写入', () => {
    const view = loadLayout();
    const defaults = view.defaultPort(farm.newIsland());
    const base = {...defaults, pieces: []};
    assert.ok(port.valid(base));
    const piece = {kind: 'post', x: 2, z: 3, size: 0.8, turn: 23, paint: 2};
    assert.ok(port.valid({...base, pieces: [piece]}));
    for (const delta of [{kind: 'constructor'}, {turn: 25}, {paint: -1}, {x: NaN}, {z: Infinity}, {size: 2}]) {
        assert.equal(port.valid({...base, pieces: [{...piece, ...delta}]}), false);
    }
    assert.equal(port.valid({...base, pieces: Array(port.limit + 1).fill(piece)}), false);
});

test('宿主继承旧版自定义布局，校验失败和存储失败时保留上一版', () => {
    const saveKey = 'paperdesk.wheatbay.islands.v2';
    const layoutKey = 'paperdesk.wheatbay.port.v1';
    const original = JSON.stringify(farm.create(Date.now()));
    const values = new Map([
        [saveKey, original],
        ['paperdesk.wheatbay.enabledSince', '1'],
    ]);
    const replies = [];
    const frame = {contentWindow: {postMessage: data => replies.push(data)}};
    let receive;
    let fail = false;
    const host = vm.createContext({
        PortLayout: port,
        document: {hasFocus: () => true, getElementById: () => frame},
        localStorage: {
            getItem: key => values.get(key),
            setItem(key, value) {
                if (fail) throw Error('空间不足');
                values.set(key, value);
            },
        },
        addEventListener: (event, fn) => {
            if (event === 'message') receive = fn;
        },
        setInterval() {},
    });
    host.window = host;
    vm.runInContext(fs.readFileSync(require.resolve('../src/renderer/wheatbay-host.js'), 'utf8'), host);
    host.PaperdeskWheatbay.connect({getState: () => ({}), busy: () => false, toast: assert.fail});
    const request = (layout, island = 0, revision = 0, cost = 0) => {
        receive({source: frame.contentWindow, data: {
            wheatbay: 'request', action: 'savePort', layout, island, cost, revision,
        }});
        return replies.at(-1);
    };
    const plan = port.initial(0, farm.newIsland());
    const old = {...plan, pieces: plan.pieces.slice(1)};
    values.set(layoutKey, JSON.stringify(old));
    assert.ok(request(plan).error);
    assert.ok(request({...old, format: 13}).error);
    assert.equal(request(old).error, undefined);
    const first = values.get(saveKey);
    const saved = JSON.parse(first);
    assert.deepEqual(saved.islands[0].scenery.pieces, old.pieces);
    assert.equal(saved.coins, 0);
    assert.equal(request(old).error.includes('已变化'), true);
    fail = true;
    assert.match(request({...old, pieces: []}, 0, 1).error, /空间不足/);
    assert.equal(values.get(layoutKey), JSON.stringify(old));
    assert.equal(values.get(saveKey), first);
    fail = false;
    saved.coins = 200;
    values.set(saveKey, JSON.stringify(saved));
    assert.ok(request(plan, 1).error);
    const added = request(plan, 0, 1, port.catalog.peak.price);
    assert.equal(added.error, undefined);
    const game = JSON.parse(values.get(saveKey));
    assert.equal(game.coins, 200 - port.catalog.peak.price);
    assert.equal(game.ledger.at(-1).amount, -port.catalog.peak.price);
    assert.equal(game.islands[0].scenery.revision, 2);
    assert.equal(request(plan, 0, 1, port.catalog.peak.price).error.includes('已变化'), true);
    assert.equal(JSON.parse(values.get(saveKey)).coins, game.coins);
});

test('四岛原位免单，复制与移动分项结算，收回后恢复默认不增发', () => {
    for (const item of Object.values(port.catalog)) {
        assert.ok(item.price > item.move && item.move > 0);
    }
    const game = farm.create(Date.now());
    game.coins = 500;
    game.islands.push(farm.newIsland(), farm.newIsland(), farm.newIsland());
    for (const [index, land] of game.islands.entries()) {
        game.current = index;
        const initial = port.initial(index, land);
        assert.equal(port.quote(initial, initial).total, 0);
        const [piece, ...rest] = initial.pieces;
        const {move, price} = port.catalog[piece.kind];
        const layout = {...initial, pieces: [...rest, {...piece, x: piece.x + 1}, {...piece, x: piece.x + 2}]};
        const before = game.coins;
        const request = {layout, cost: price + move, revision: 0};
        assert.ok(port.settle(game, initial, {...request, cost: 0}, 1).error);
        assert.equal(game.coins, before);
        const paid = port.settle(game, initial, request, 1);
        assert.equal(paid.coins, before - price - move);
        assert.deepEqual(game.ledger.slice(-2).map(row => row.amount), [-price, -move]);
        const cleared = port.settle(game, paid.layout, {layout: {...initial, pieces: []}, revision: 1, cost: 0}, 2);
        assert.equal(cleared.layout.stored.length, initial.pieces.length + 1);
        assert.equal(port.quote(cleared.layout, paid.layout).total, 0);
        const reset = port.quote(cleared.layout, initial);
        assert.equal(reset.total, move);
        assert.equal(reset.stored.length, 1);
    }
});

test('四岛完整覆盖经营格。默认方案可以保存，海上收藏和跨岛库存独立计数', () => {
    const view = loadLayout();
    const state = farm.create(Date.now());
    state.islands.push(farm.newIsland(), farm.newIsland(), farm.newIsland());
    for (const [region, island] of state.islands.entries()) {
        const layout = view.islandLayout(region, island);
        assert.ok(port.valid(layout), farm.names[region]);
        const coast = view.islandTheme(region).coast;
        for (const position of farm.positions) {
            const [x, z] = view.farmPoint(position);
            assert.ok(coast(x, z, false) < 0.51 && view.waterDepth(x, z) < -0.4);
        }
        for (let slot = 0; slot < 8; slot++) assert.ok(coast(...view.lampPoint(slot), false) > 0.51);
    }
    const day = '2026-12-12';
    state.collection.push({kind: 'hen', date: day, stock: 1}, {kind: 'duck', date: '2026-12-14', stock: 0});
    state.islands[1].cells[522] = {type: 'coop', reward: day};
    state.islands[2].cells[523] = {type: 'coop'};
    state.islands[3].lights = ['2026-12-14'];
    state.storage.push({id: 'saved', object: {type: 'coop', reward: day}});
    state.stock.wheat = 8;
    state.islands[0].cells[522] = {type: 'wheat', crop: true};
    const before = structuredClone(state);
    const directory = view.islandContents(state, (island, region) => view.islandLayout(region, island));
    const hen = directory.get('edition.' + day);
    assert.equal(hen.chapter, '动物');
    assert.equal(hen.stock, 1);
    assert.equal(hen.places.length, 1);
    assert.equal(hen.stored[0].id, 'saved');
    assert.equal(directory.get('base.coop').chapter, '经营建筑');
    assert.equal(directory.get('base.coop').places[0].island, 2);
    assert.equal(directory.get('edition.2026-12-14').places[0].island, 3);
    assert.equal(directory.get('crop.wheat').places.length, 1);
    assert.equal(directory.get('stock.wheat').stock, 8);
    assert.deepEqual(state, before);
});

test('所有物品唯一归档，生产材料与效果指向有效的关联条目', () => {
    const {volumes, entries} = items.directory;
    const ids = Object.values(volumes).flatMap(volume =>
        Object.values(volume).flatMap(chapter => Object.values(chapter).flatMap(group => group.split(' '))),
    );
    assert.equal(ids.length, new Set(ids).size);
    for (const [type, source] of Object.entries({
        crop: items.crops,
        base: items.objects,
        daily: items.collection,
        port: port.catalog,
        terrain: items.terrain,
        stock: items.stock,
    })) {
        for (const kind of Object.keys(source)) {
            const id = type + '.' + kind;
            assert.ok(entries[id], id);
            assert.ok(entries[id].what && entries[id].use, id);
            for (const link of entries[id].links) {
                assert.ok(entries[link.id].links.some(reverse => reverse.id === id));
            }
        }
    }
    assert.deepEqual(entries['stock.rice'].links.map(link => link.id), ['crop.rice', 'base.mallard', 'base.quail']);
    assert.ok(entries['stock.egg'].links.some(link => link.id === 'daily.hen'));
    assert.ok(entries['stock.egg'].links.some(link => link.id === 'base.coop'));
});

test('季节按北京时间月份切换，三小时内天气一致，试景只作用于当前画面', () => {
    const view = loadLayout();
    for (let month = 0; month < 12; month++) {
        const time = {month, hour: 12, day: '2026-' + String(month + 1).padStart(2, '0') + '-01'};
        const actual = view.islandClimate(time, 0);
        assert.equal(actual.season, [3, 3, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3][month]);
        assert.deepEqual(view.islandClimate({...time, hour: 14.99}, 0), actual);
        const preview = {season: 3, weather: 'snow'};
        assert.equal(view.islandClimate(time, 0, preview).weather, 'snow');
        assert.deepEqual(view.islandClimate(time, 0), actual);
    }
});

test('自然河湖可独立收起，桥随河道显示，旧布局不自动开河', () => {
    const view = loadLayout();
    const island = farm.newIsland();
    const layout = view.defaultPort(island);
    const bridge = layout.pieces.find(piece => piece.kind === 'bridge');
    assert.equal(view.portConflict(island, bridge, 0, layout), '');
    const dryRiver = {...layout, river: false};
    assert.ok(view.portConflict(island, bridge, 0, dryRiver));
    assert.ok(view.valleyDepth(-12, 2, 0, dryRiver) > 0);
    assert.ok(view.valleyDepth(-12, 2, 0, {...layout, lake: false}) < 0);
    assert.ok(view.valleyDepth(9, 5, 0, {}) < 0);
    assert.equal(port.valid({...layout, river: 'false'}), false);
    for (const region of [0, 1, 2]) {
        for (let z = -9; z < 19; z += 0.25)
            assert.ok(view.valleyDepth(view.valleyRiver(z, region), z, region, layout) > 0);
    }
});

test('三岛四季陈设可单独移动、固定外观和收起，默认位置避开经营格', () => {
    const view = loadLayout();
    const types = [
        ['windWagon', 'wind_petalcart', 'wind_suncart', 'wind_cidercart', 'wind_snowcart'],
        ['tideChime', 'tide_fanbell', 'tide_azurebell', 'tide_redbell', 'tide_moonbell'],
        ['reefNursery', 'reef_bud', 'reef_conch', 'reef_fire', 'reef_lace'],
    ];
    let model;
    view.harborModel = view.valleyDrive = (_, id) => { model = id; };
    for (const [index, [kind, ...models]] of types.entries()) {
        const region = index + 1;
        const island = farm.newIsland();
        const layout = view.islandLayout(region, island);
        const prop = layout.pieces.find(piece => piece.kind === kind);
        assert.equal(view.districtOf(kind), region);
        assert.equal(view.portConflict(island, prop, region, layout), '');
        assert.equal(items.directory.entries['port.' + kind].group, '四季陈设');
        for (const [season, automatic] of models.entries()) {
            view.portModel({season}, kind, prop.paint);
            assert.equal(model, automatic);
            for (const [i, expected] of models.entries()) {
                const moved = {...prop, x: -4, z: 2, turn: 17, size: 1.21, paint: i+1};
                assert.ok(port.valid({...layout, pieces: [moved]}));
                view.portModel({season}, kind, moved.paint);
                assert.equal(model, expected);
            }
        }
        assert.equal(prop.paint, 0);
        assert.ok(port.valid({...layout, pieces: []}));
        assert.deepEqual(island, farm.newIsland());
    }
});
test('四季陈设换款和原位收放免费，已有自定义布局按普通景观计价', () => {
    const now = Date.parse('2026-12-27T12:00:00+08:00');
    const game = farm.create(now);
    game.coins = 60;
    for (const kind of ['windWagon', 'tideChime', 'reefNursery']) {
        const land = farm.newIsland();
        const region = game.islands.push(land) - 1;
        game.current = region;
        const plan = port.initial(region, land);
        const original = plan.pieces.find(piece => piece.kind === kind);
        const custom = {...plan, pieces: plan.pieces.filter(piece => piece !== original)};
        assert.equal(port.quote(custom, custom).total, 0);
        const {price, move} = port.catalog[kind];
        assert.equal(port.quote(custom, plan).total, price);
        const fixed = {...plan, pieces: custom.pieces.concat({...original, paint: 4, turn: 0, size: 1.2})};
        const ledger = game.ledger.length;
        const select = (before, layout) => port.settle(game, before, {
            layout, revision: before.revision || 0, cost: 0,
        }, now).layout;
        const saved = select(plan, fixed);
        assert.equal(saved.pieces.at(-1).paint, 4);
        const removed = select(saved, custom);
        assert.equal(removed.stored[0].kind, kind);
        const restored = select(removed, plan);
        assert.deepEqual(restored.stored, []);
        assert.equal(game.coins, 60);
        assert.equal(game.ledger.length, ledger);
        const moved = {...original, x: original.x + 1};
        assert.equal(port.quote(restored, {...plan, pieces: custom.pieces.concat(moved)}).total, move);
        assert.equal(port.quote(restored, {...plan, pieces: plan.pieces.concat(moved)}).total, price);
    }
});
