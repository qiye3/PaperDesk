// 只有宿主能改动存档。交易在确认时按当前库存和余额结算。
(function (root, factory) {
    if (typeof module === 'object') {
        module.exports = factory(require('./island-items.js'), require('./beijing-time.js'), require('./island-picnic.js'));
    } else {
        root.IslandFarm = factory(root.IslandItems, root.PaperdeskTime, root.IslandPicnic);
    }
})(globalThis, (items, clock, picnic) => {
    const dailyPay = 10;
    const makeupPay = 1;
    const correctionPay = 6;
    const archiveFee = 50;
    const copyPrices = Object.freeze({
        apple: 5, rabbit: 4, fountain: 5, barn: 4, lotus: 2,
        path: 2, fence: 2, lamp: 3, duck: 3, float: 3, hen: 4, shed: 5,
    });

    // 预览只读。宿主确认开考前用本地定稿、实际日期和余额再核对一遍。
    function archiveBlock(game, item, now) {
        const date = item?.date;
        if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            date !== clock.date(clock.midnight(date)) || date >= clock.date(now) ||
            !item.name || !Object.hasOwn(items.collection, item.kind)) {
            return '只能补开往期物品的挑战';
        }
        if (game.collection.some(entry => entry.date === date)) {
            return '已解锁此款';
        }
        if (item.kind !== 'duck' && !items.available(game.level).includes(item.kind)) {
            return '尚未解锁这类物品';
        }
        if (!Number.isSafeInteger(game.coins) || game.coins < archiveFee) {
            return '金币不足';
        }
        if (game.challenge?.archive) {
            return '上一场等待评分';
        }
        if (!game.challenge) {
            return '暂无可用限时卷';
        }
    }

    // 每款只存一份模型。旧档中已安放或已收起的那一件不能重复发放。
    function inStock(item) {
        return item.stock ?? (item.placed ? 0 : 1);
    }
    function copyItem(game, item, cost) {
        const price = copyPrices[item?.kind];
        if (!item || !Number.isSafeInteger(price) || price !== cost || inStock(item) > 0 ||
            game.storage.some(record => record.object.reward === item.date)) {
            return '请先安放仓库中的物品';
        }
        if (!Number.isSafeInteger(game.coins) || game.coins < price) {
            return '金币不足';
        }
        game.coins -= price;
        item.stock = 1;
    }
    function seaLight(game, item, takeBack) {
        if (!items.onSea(item?.kind)) {
            return '未获得这件水上物品';
        }
        const island = current(game);
        const lights = island.lights ?? [];
        if (takeBack) {
            const index = lights.lastIndexOf(item.date);
            if (index < 0) {
                return '这座岛没有这件水上物品';
            }
            lights.splice(index, 1);
            item.stock = inStock(item) + 1;
        } else {
            if (!inStock(item)) {
                return '仓库里没有这款水上物品';
            }
            lights.push(item.date);
            island.lights = lights;
            item.stock = inStock(item) - 1;
        }
    }
    // 首列是开岛价，后三列分别为普通地、沿岸地和角地。
    const landPrices = [
        [0, 120, 300, 600],
        [240, 180, 450, 900],
        [480, 240, 600, 1200],
        [720, 300, 750, 1500],
    ];
    const names = ['纸帆港', '风车湾', '潮汐岛', '珊瑚深湾'];
    // 升到二级需要 30 点，以后每一级比前一级多花 24 点。经验只累计，不扣除。
    function requiredXp(level, size) {
        return 10 * Math.ceil(Math.min(99, level - 1) * size / 99);
    }
    function promotionDue(game) {
        const next = game.level + 1;
        if (!game.roundSize || next > 100 || game.finalPassed) return null;
        return next % 10 === 0 && game.xp >= requiredXp(next, game.roundSize) ? next : null;
    }
    const promotionScore = {total: 75, each: 30}; // 旧版两题卷按开考时规则评分
    const islandLevels = [1, 15, 25, 35];
    // 各岛独立计价。建筑按用途收费，收起后再放按原有物件收费。
    const seedPrices = {carrot: 1, wheat: 2, bloom: 2, seed: 4, root: 2};
    const costs = {path: 0, fence: 0, lamp: 12, mill: 48, coop: 36, glass: 72, beacon: 96};
    function seedPrice(type, limited) {
        if (limited) {
            return type === 'carrot' ? seedPrices.root : seedPrices.seed;
        }
        return seedPrices[type];
    }
    function moveCost(type) {
        if (type === 'path' || type === 'fence') {
            return 1;
        }
        if (['mill', 'beacon'].includes(type)) {
            return 24;
        }
        if (['house', 'glass', 'coop'].includes(type)) {
            return 12;
        }
        return 4;
    }
    const side = 32;
    const positions = Array.from({length: side * side}, (_, index) => index);
    const regions = new Array(positions.length).fill(-1);
    // 先排北边四块，再顺时针旋转三次。每条边只占一个角，四边接缝没有重叠。
    const parcels = Array.from({length: 16}, (_, id) => {
        const segment = id % 4;
        const edge = Math.floor(id / 4);
        let left = segment * 6;
        let top = 0;
        let width = 6;
        let height = 8;
        for (let turn = 0; turn < edge; turn++) {
            [left, top, width, height] = [side - top - height, left, height, width];
        }
        for (let y = top; y < top + height; y++) {
            for (let x = left; x < left + width; x++) {
                regions[y * side + x] = id;
            }
        }
        const tier = [3, 2, 1, 1][segment];
        const label = ['北岸', '东岸', '南岸', '西岸'][edge] + ' ' + (segment + 1);
        return {
            id,
            left,
            top,
            width,
            height,
            tier,
            label,
            x: left + width / 2 - side / 2,
            z: top + height / 2 - side / 2,
        };
    });
    const region = (index) => regions[index];
    // 开局景物与购买的地形用同一份存档。空对象表示已经清空，不能再补发。
    function startingGround(cells) {
        const ground = {};
        function add(type, row, columns) {
            for (const column of columns) {
                const index = row * side + column;
                if (!cells[index]) {
                    ground[index] = type;
                }
            }
        }
        add('water', 11, [19, 20, 21]);
        add('water', 12, [18, 19, 20, 21, 22]);
        add('water', 13, [18, 19, 20, 21]);
        add('water', 14, [20, 21]);
        add('water', 15, [21, 22]);
        add('grove', 10, [17, 21]);
        add('grove', 11, [16]);
        add('grove', 19, [10]);
        add('grove', 20, [11]);
        add('flowers', 13, [17]);
        add('flowers', 15, [20]);
        add('flowers', 18, [11]);
        add('flowers', 21, [12]);
        return ground;
    }
    function newIsland() {
        return {owned: [], ground: {}, cells: {461: {type: 'pine'}, 496: {type: 'house'}, 562: {type: 'tree'}}};
    }
    // 旧岛的 8 × 6 区域居中平移，已购的三档土地各换一块同价地，保留作物时间和原址记录。
    function migrate(game) {
        migratePlots(game);
        game.picnic ??= picnic.initial();
        game.stock.biscuit ??= 0;
        game.stock.bread ??= 0;
        delete game.pass;
        delete game.rounds;
        delete game.until;
        // 旧经营分数不再显示，保留最近一次交卷和入库记录。
        const result = game.lastResult;
        if (result?.label?.startsWith('经营') && !result.receipt?.promotion && !result.receipt?.destination) {
            const {id, date, receipt, newItem} = result;
            game.lastResult = {id, date, receipt, newItem};
        }
        // 旧档只记录每题最近一次计酬，无法根据余额反推消费明细。
        game.ledger ??= game.corrected.map(entry => ({...entry, amount: correctionPay}));
        if (game.light) {
            const lamp = game.collection.find(entry => entry.date === game.light.date);
            if (lamp) {
                current(game).lights = [lamp.date];
                lamp.stock = 0;
            }
            game.light = null;
        }
        game.tileStock ??= {};
        for (const [id, island] of game.islands.entries()) {
            island.ground ??= id === 0 ? startingGround(island.cells) : {};
        }
    }
    function migratePlots(game) {
        if (game.islands[0].owned) {
            return;
        }
        const offset = (index) => (Math.floor(index / 8) + 13) * side + 12 + (index % 8);
        for (const island of game.islands) {
            island.cells = Object.fromEntries(
                Object.entries(island.cells).map(([index, cell]) => [offset(Number(index)), cell]),
            );
            island.owned = [2, 1, 0].slice(0, island.areas - 1);
            delete island.areas;
        }
        for (const record of game.storage) {
            record.from = offset(record.from);
        }
    }

    function create(now) {
        const port = newIsland();
        port.ground = startingGround(port.cells);
        return {
            since: now,
            xp: 0,
            level: 1,
            coins: 0,
            ledger: [],
            paid: [],
            corrected: [],
            qualified: null,
            basic: {},
            used: [],
            completed: {},
            islands: [port],
            tileStock: {},
            current: 0,
            storage: [],
            picnic: picnic.initial(),
            stock: {wheat: 0, carrot: 0, bloom: 0, flour: 0, egg: 0, biscuit: 0, bread: 0},
            collection: [],
            offer: null,
            challenge: null,
            light: null,
        };
    }
    const current = (game) => game.islands[game.current];
    function available(game, index) {
        if (!Number.isInteger(index) || index < 0 || index >= positions.length) {
            return false;
        }
        const id = region(index);
        return id === -1 || current(game).owned.includes(id);
    }
    function parcelPrice(game, id) {
        return landPrices[game.current][parcels[id].tier];
    }
    function connected(game, id) {
        // 每个角地只和外圈相邻，需要先打通任一侧。
        return (
            id % 4 !== 0 || current(game).owned.includes(id + 1) || current(game).owned.includes((id + 15) % 16)
        );
    }
    function expand(game, id) {
        if (!Number.isInteger(id) || !parcels[id] || current(game).owned.includes(id)) {
            return '地块不可重复购买';
        }
        if (!connected(game, id)) {
            return '请先解锁相邻地块';
        }
        const price = parcelPrice(game, id);
        if (game.coins < price) {
            return '金币不足';
        }
        game.coins -= price;
        current(game).owned.push(id);
    }

    function buyIsland(game, index) {
        if (index !== game.islands.length || game.qualified !== index) {
            return '先通过对应的开岛挑战';
        }
        const price = landPrices[index][0];
        if (game.coins < price) {
            return '金币不足';
        }
        game.coins -= price;
        game.islands.push(newIsland());
        game.qualified = null;
        game.current = index;
    }
    function relocate(game, from, index) {
        const {cells} = current(game);
        const source = cells[from];
        if (!available(game, from) || !source || source.crop || !available(game, index)) {
            return '请选择已解锁的土地';
        }
        if (source.type === 'picnic') {
            return '请从小禾的野餐布选择位置';
        }
        if (from === index) {
            return;
        }
        if (cells[index] || current(game).ground[index]) {
            return '请选择空地';
        }
        const price = moveCost(source.type);
        if (game.coins < price) {
            return '金币不足';
        }
        game.coins -= price;
        cells[index] = source;
        delete cells[from];
    }
    function storeObject(game, index) {
        const {cells} = current(game);
        const object = cells[index];
        if (!object || object.crop || ['house', 'picnic'].includes(object.type) || object.due) {
            return '当前物品不能收起';
        }
        game.storage.push({id: crypto.randomUUID(), object, island: game.current, from: index});
        delete cells[index];
    }
    function restoreObject(game, {id, index}) {
        const position = game.storage.findIndex((record) => record.id === id);
        const stored = game.storage[position];
        if (!stored || current(game).cells[index]) {
            return '请选择空地';
        }
        const price = restoreCost(stored, game.current, index);
        if (game.coins < price) {
            return '金币不足';
        }
        game.coins -= price;
        current(game).cells[index] = stored.object;
        game.storage.splice(position, 1);
    }
    function restoreCost(stored, island, index) {
        return stored.island === island && stored.from === index ? 0 : moveCost(stored.object.type);
    }
    function adjacent(first, second) {
        const dx = Math.abs(first % side - second % side);
        const dz = Math.abs(Math.floor(first / side) - Math.floor(second / side));
        return first !== second && dx <= 1 && dz <= 1;
    }
    function nearby(cells, index, type) {
        return Object.entries(cells).some(([key, cell]) => cell.type === type && adjacent(Number(key), index));
    }
    function growingMinutes(cells, index, type) {
        const normal = items.minutes[type];
        if (index === null) {
            return normal;
        }
        if (nearby(cells, index, 'glass')) {
            return Math.max(60, normal * 0.75);
        }
        return nearby(cells, index, 'fountain') ? Math.max(60, normal * 0.9) : normal;
    }
    function extraYield(cells, indices, type) {
        const helper = {wheat: 'apple', carrot: 'rabbit'}[type];
        if (!helper) {
            return 0;
        }
        return indices.filter(index => nearby(cells, index, helper)).length;
    }
    function harvestAmount(cell) {
        const base = cell.color ? 2 : 1;
        return base + (cell.bonus ? 1 : 0);
    }
    function place(game, {index, type, reward}, now) {
        const {cells} = current(game);
        if (cells[index]) {
            return '请选择空地';
        }
        const item = reward && game.collection.find((entry) => entry.date === reward);
        if (reward) {
            const match = items.placement[item?.kind];
            if (!match || match !== type || (!items.isSeed(item.kind) && !inStock(item))) {
                return '此处无法使用该物品';
            }
        }
        if (Object.hasOwn(items.crops, type)) {
            if (type === 'bloom' && game.islands.length < 3) {
                return '需要先解锁潮汐岛';
            }
            const price = seedPrice(type, item);
            if (game.coins < price) {
                return '金币不足';
            }
            game.coins -= price;
            const duration = growingMinutes(cells, index, item ? 'seed' : type) * 60000;
            // 播种时固定增产量，移动和收回设施不追溯修改已经种下的作物。
            cells[index] = {
                type,
                bonus: extraYield(cells, [index], type) > 0,
                crop: true,
                at: now,
                due: now + duration,
                color: item?.color,
                reward: item?.date,
            };
            return;
        }
        if (item) {
            item.stock = inStock(item) - 1;
            cells[index] = {type, color: item.color, reward: item.date};
            return;
        }
        const recipe = items.objects[type];
        if (!recipe?.[3]) {
            return '没有对应的建筑';
        }
        const [, , , level, ingredient, count] = recipe;
        if (
            game.level < level ||
            (type === 'mill' && game.islands.length < 2) ||
            (level === 9 && game.islands.length < 3)
        ) {
            return '尚未解锁';
        }
        if (game.stock[ingredient] < count) {
            return '材料不足';
        }
        if (game.coins < costs[type]) {
            return '金币不足';
        }
        game.coins -= costs[type];
        game.stock[ingredient] -= count;
        cells[index] = {type};
    }
    function ripeCrops(game, now) {
        return Object.entries(current(game).cells)
            .filter(([, cell]) => cell.crop && Number.isFinite(cell.due) && cell.due <= now)
            .map(([index]) => Number(index));
    }
    function produce(game, index, now) {
        const {cells} = current(game);
        const cell = cells[index];
        if (!cell) {
            return '请选择作物或建筑';
        }
        if (cell.crop && cell.due <= now) {
            game.stock[cell.type] += harvestAmount(cell);
            delete cells[index];
        } else if (cell.type === 'mill' || cell.type === 'coop') {
            const mill = cell.type === 'mill';
            const type = cell.reward && !mill ? 'hen' : cell.type;
            const recipe = items.directory.production[type];
            if (cell.due) {
                if (now < cell.due) {
                    return mill ? '还在磨面' : '尚未产蛋';
                }
                game.stock[recipe.output]++;
                delete cell.due;
                delete cell.at;
                return;
            }
            if (game.stock[recipe.input] < recipe.count) {
                return '小麦不足';
            }
            game.stock[recipe.input] -= recipe.count;
            cell.at = now;
            cell.due = now + items.minutes[type] * 60000;
        } else {
            return '尚未成熟或材料不足';
        }
    }
    // 先结算整张草图的库存净变化。同一批收回再铺的地块不重复购买。
    function terrainQuote(game, changes) {
        const island = current(game);
        const ground = {...island.ground};
        const stock = {...game.tileStock};
        if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
            return {error: '地形草图无效'};
        }
        for (const [key, type] of Object.entries(changes)) {
            const index = Number(key);
            if (String(index) !== key || !available(game, index) || island.cells[index]) {
                return {error: '只能编辑已解锁的空地'};
            }
            if (typeof type !== 'string' || !Object.hasOwn(items.terrain, type)) {
                return {error: '未知地形'};
            }
            const previous = ground[index];
            if (previous) {
                stock[previous] = (stock[previous] || 0) + 1;
                delete ground[index];
            }
            if (type !== 'grass') {
                stock[type] = (stock[type] || 0) - 1;
                ground[index] = type;
            }
        }
        let cost = 0;
        let needed = 0;
        for (const [type, count] of Object.entries(stock)) {
            if (count < 0) {
                needed -= count;
                cost -= count * items.terrain[type][3];
                stock[type] = 0;
            }
        }
        return {ground, stock, cost, needed};
    }
    function editTerrain(game, request) {
        if (request.island !== game.current) {
            return '请在原岛修改地形';
        }
        const quote = terrainQuote(game, request.changes);
        if (quote.error) {
            return quote.error;
        }
        // 预览后若库存发生变化，不能擅自追加扣款。
        if (quote.cost !== request.cost) {
            return '地形费用已变化，请重新确认';
        }
        if (game.coins < quote.cost) {
            return '金币不足';
        }
        game.coins -= quote.cost;
        game.tileStock = quote.stock;
        current(game).ground = quote.ground;
    }
    function buyTile(game, type) {
        if (typeof type !== 'string' || !Object.hasOwn(items.terrain, type) || type === 'grass') {
            return '请选择可购买的地形';
        }
        const price = items.terrain[type][3];
        if (game.coins < price) {
            return '金币不足';
        }
        game.coins -= price;
        game.tileStock[type] = (game.tileStock[type] || 0) + 1;
    }
    function placeBatch(game, request, now) {
        const {island, indices, type, reward} = request;
        const building = request.action === 'buildLine';
        const valid = building ? !reward && ['path', 'fence'].includes(type) : Object.hasOwn(items.crops, type);
        if (island !== game.current || !valid ||
            !Array.isArray(indices) || !indices.length || indices.length > positions.length) {
            return '请重新选择类型和空地';
        }
        // 在临时地块上复用单格规则，整批通过后再更新余额与地图。
        const plot = current(game);
        const draft = {...game, islands: game.islands.slice(), stock: {...game.stock}};
        draft.islands[island] = {...plot, cells: {...plot.cells}};
        for (const index of indices) {
            const error = applyAction(draft, {action: 'place', index, type, reward}, now);
            if (error) {
                return error;
            }
        }
        plot.cells = current(draft).cells;
        if (building) game.stock = draft.stock;
        game.coins = draft.coins;
    }
    function spendLabel(game, request) {
        const {action, index, type, reward} = request;
        const name = game.collection.find(item => item.date === reward)?.name;
        switch (action) {
            case 'picnic':
                return '建造 · 小屋烤炉';
            case 'copy':
                return '添购 · ' + name;
            case 'buy':
                return '开岛 · ' + names[index];
            case 'unlock':
                return '扩地 · ' + parcels[index].label;
            case 'terrain':
                return '试铺结算 · 补买地形块';
            case 'buyTile':
                return '地形块 · ' + items.terrain[type][0];
            case 'restore':
            case 'move': {
                const cell = current(game).cells[index];
                const model = game.collection.find(item => item.date === cell.reward);
                return '搬迁 · ' + (model?.name || items.objects[cell.type][0]);
            }
            case 'sow':
                return '播种 · ' + (name || items.crops[type][0]) + ' ×' + request.indices.length;
            case 'place':
                if (items.crops[type]) {
                    return '播种 · ' + (name || items.crops[type][0]);
                }
                return '建造 · ' + items.objects[type][0];
        }
    }
    function act(game, request, now) {
        const before = game.coins;
        const error = applyAction(game, request, now);
        if (!error && game.coins < before) {
            game.ledger.push({
                at: now,
                amount: game.coins - before,
                label: spendLabel(game, request),
                island: game.current,
            });
        }
        return error;
    }
    function applyAction(game, request, now) {
        const {action, index} = request;
        const item = request.reward && game.collection.find(entry => entry.date === request.reward);
        if (action === 'copy') {
            if (request.place && (request.island !== game.current || !items.onSea(item?.kind))) {
                return '请重新选择水上物品和岛屿';
            }
            const error = copyItem(game, item, request.cost);
            if (error || !request.place) return error;
            return seaLight(game, item, false);
        }
        if (action === 'light' || action === 'takeLight') {
            return seaLight(game, item, action === 'takeLight');
        }
        switch (action) {
            case 'picnic':
                return picnic.act(game, request, now, {side, positions, current, available, inStock, isSeed: items.isSeed});
            case 'harvestCrops': {
                if (request.island !== game.current) return '请在原岛收获';
                const crops = ripeCrops(game, now);
                if (!crops.length) return '暂无成熟作物';
                for (const index of crops) produce(game, index, now);
                return;
            }
            case 'sow':
            case 'buildLine':
                return placeBatch(game, request, now);
            case 'visit':
                if (Number.isInteger(index) && game.islands[index]) {
                    game.current = index;
                    return;
                }
                return '岛屿尚未开放';
            case 'buy':
                return buyIsland(game, index);
            case 'unlock':
                return expand(game, index);
            case 'buyTile':
                return buyTile(game, request.type);
            case 'terrain':
                return editTerrain(game, request);
            case 'move':
                return relocate(game, request.from, index);
        }
        if (!available(game, index)) {
            return '土地尚未解锁';
        }
        if (current(game).ground[index]) {
            return '请先收回地形块';
        }
        if (action === 'store') {
            return storeObject(game, index);
        }
        if (action === 'restore') {
            return restoreObject(game, request);
        }
        if (action === 'place') {
            return place(game, request, now);
        }
        if (action === 'produce') {
            // 收取与开工共用入口。重复到达的收取请求不能开启下一轮生产。
            const due = current(game).cells[index]?.due ?? null;
            if (request.expectedDue !== undefined && request.expectedDue !== due) {
                return '生产状态已更新';
            }
            return produce(game, index, now);
        }
        return '操作无效';
    }
    return {
        act, ripeCrops, harvestAmount, extraYield, adjacent,
        localOffer: items.localOffer,
        archiveFee,
        archiveBlock,
        inStock,
        copyPrices,
        restoreCost,
        terrainQuote,
        dailyPay,
        makeupPay,
        correctionPay,
        growingMinutes,
        create,
        newIsland,
        region,
        migrate,
        parcels,
        parcelPrice,
        connected,
        side,
        landPrices,
        positions,
        available,
        requiredXp,
        promotionDue,
        promotionScore,
        seedPrices,
        seedPrice,
        costs,
        moveCost,
        names,
        islandLevels,
        current,
    };
});
