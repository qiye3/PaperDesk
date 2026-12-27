// 只有宿主能改动存档。交易在确认时按当前库存和余额结算。
(function (root, factory) {
    if (typeof module === 'object') {
        module.exports = factory(require('./island-items.js'), require('./beijing-time.js'), require('./island-picnic.js'), require('./island-production.js'));
    } else {
        root.IslandFarm = factory(root.IslandItems, root.PaperdeskTime, root.IslandPicnic, root.IslandProduction);
    }
})(globalThis, (items, clock, picnic, production) => {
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
    function seaMoveCost(game, item) {
        const origins = item.seaOrigins || [];
        if (origins.includes(game.current) || origins.length < inStock(item)) {
            return 0;
        }
        return moveCost(item.kind);
    }
    function seaLabel(game, item) {
        const price = seaMoveCost(game, item);
        return price ? '跨岛安放 · ' + price + ' 金币' : '放到海上';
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
            item.seaOrigins ??= [];
            item.seaOrigins.push(game.current);
            item.stock = inStock(item) + 1;
        } else {
            if (!inStock(item)) {
                return '仓库里没有这款水上物品';
            }
            const cost = seaMoveCost(game, item);
            if (game.coins < cost) {
                return '跨岛安放需要 ' + cost + ' 金币';
            }
            game.coins -= cost;
            const origin = item.seaOrigins?.indexOf(game.current);
            if (origin >= 0 || cost) {
                item.seaOrigins.splice(origin, 1);
            }
            lights.push(item.date);
            island.lights = lights;
            item.stock = inStock(item) - 1;
        }
    }
    // 首列是开岛价，后三列分别为普通地、沿岸地和角地。
    const landPrices = [
        [0, 120, 180, 300],
        [240, 180, 270, 450],
        [480, 240, 360, 600],
        [720, 300, 450, 750],
    ];
    const names = ['纸帆港', '风车湾', '潮汐岛', '珊瑚深湾'];
    // 按本轮题库规模分配 99 次升级。经验只累计，不扣除。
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
    const milestones = [
        [3, '路灯', '入夜后照亮附近地面'],
        [picnic.oven.level, '小屋烤炉', '在纸帆港烤麦饼和面包'],
        [6, '杉树苗和锯木棚', '收获原木，锯成木板'],
        [7, '鸡舍', '用小麦喂鸡，收取鸡蛋'],
        [8, '采石场和砖窑', '采石烧砖，自备建材扩地'],
        [9, '玉米和牛棚', '在饲料坊磨料，喂牛产奶'],
        [10, '橘树', '采下橘子，树上会重新结果'],
        [11, '奶酪坊', '把牛奶做成奶酪'],
        [12, '棉花和织布房', '养羊、织毯，制作羊毛软椅'],
        [14, '布篷秋千', '用木板和棉布搭秋千'],
        [16, '甘蔗和压榨坊', '制糖，在烤炉里熬果酱'],
    ];
    const seedPrices = {
        ...Object.fromEntries(Object.keys(items.gardenCrops).map(key => [key, 1])),
        carrot: 1, wheat: 2, corn: 2, log: 2, cotton: 2, cane: 2, bloom: 2, seed: 4, root: 2,
    };
    const costs = {
        mallard: 8, quail: 14, goose: 16, bunny: 10, goat: 24, alpaca: 24, apiary: 12, silkworm: 18,
        path: 0, fence: 0, lamp: 12, grinder: 8, sawmill: 12, coop: 24, quarry: 18,
        kiln: 12, cowshed: 24, citrus: 18, dairy: 24, pen: 24, loom: 24, seat: 4,
        swing: 8, mill: 36, press: 30, glass: 48, beacon: 60, pavilion: 48,
    };
    function lock(game, type) {
        const island = items.islandGates[type];
        const level = items.cropLevels[type] || items.objects[type]?.[3];
        if (island && game.islands.length <= island) return {island, label: '需开通' + names[island]};
        if (level && game.level < level) return {level, label: 'Lv.' + level + ' 解锁'};
        return null;
    }
    function buildingQuote(game, type) {
        if (!Object.hasOwn(costs, type)) return null;
        const cost = items.buildingMaterials(type);
        return {type, price: costs[type], cost, lock: lock(game, type), missing: production.missing(game, cost)};
    }
    function seedPrice(type, limited) {
        if (limited) {
            return type === 'carrot' ? seedPrices.root : seedPrices.seed;
        }
        return seedPrices[type];
    }
    function grantItem(game, item) {
        game.collection.push({...item});
        if (items.isSeed(item.kind)) {
            game.freeSeeds ??= [];
            game.freeSeeds.push(item.date);
        }
    }
    function sowCost(game, type, reward, count) {
        const gift = reward && game.freeSeeds?.includes(reward);
        const paid = gift ? Math.max(0, count - 1) : count;
        return paid * seedPrice(type, reward);
    }
    function seedLabel(game, type, reward) {
        const unit = seedPrice(type, reward);
        const gift = reward && game.freeSeeds?.includes(reward);
        return (gift ? '首格免费 · 其余每格 ' : '每格 ') + unit + ' 金币';
    }
    function moveCost(type) {
        if (type === 'path' || type === 'fence') {
            return 1;
        }
        if (['mill', 'beacon', 'pavilion'].includes(type)) {
            return 24;
        }
        if (['house', 'glass', 'coop', 'cowshed', 'dairy', 'pen', 'loom', 'press'].includes(type)) {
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
        for (const type of Object.keys(items.stock)) game.stock[type] ??= 0;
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
            stock: Object.fromEntries(Object.keys(items.stock).map(type => [type, 0])),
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
    // 每座岛第一块按标价开放。后续可明确选择自备木板和砖，未选时不动库存。
    function parcelQuote(game, id, supply = false) {
        const price = parcelPrice(game, id);
        const tier = parcels[id].tier;
        const canSupply = current(game).owned.length > 0;
        const amount = tier * (game.current + 1);
        const cost = supply ? {plank: amount, brick: amount} : {};
        return {price: supply ? price / 3 : price, canSupply, cost};
    }
    function expand(game, {index: id, island, supply, cost}) {
        if (!Number.isInteger(id) || !parcels[id] || current(game).owned.includes(id)) {
            return '地块不可重复购买';
        }
        if (!connected(game, id)) {
            return '请先解锁相邻地块';
        }
        const quote = parcelQuote(game, id, supply);
        if (supply && !quote.canSupply) return '本岛首块地按标价解锁';
        if ((island !== undefined && island !== game.current) ||
            (cost !== undefined && cost !== quote.price) ||
            (supply && (island !== game.current || cost !== quote.price))) {
            return '请重新确认扩地费用';
        }
        if (!production.afford(game, quote.cost)) return '建材不足';
        const price = quote.price;
        if (game.coins < price) {
            return '金币不足';
        }
        production.spend(game, quote.cost);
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
        if (!object || object.crop || ['house', 'picnic'].includes(object.type) || (object.due && object.type !== 'citrus')) {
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
    function canReturn(game, record) {
        const land = current(game);
        return record.island === game.current && !land.cells[record.from] && !land.ground[record.from];
    }
    // 同款按落点自动选择。原位用对应的旧件，保留能免费放到任意空地的新库存。
    function placementFor(game, id, index) {
        const base = game.storage.find(entry => entry.id === id);
        if (!base) return null;
        const atOrigin = record => canReturn(game, record);
        const {type, reward} = base.object;
        const item = game.collection.find(entry => entry.date === reward);
        const records = game.storage.filter(entry => entry.object.type === type && entry.object.reward === reward &&
            Boolean(entry.object.upgraded) === Boolean(base.object.upgraded));
        const originals = records.filter(atOrigin);
        const exact = originals.find(entry => entry.from === index);
        const fresh = item && inStock(item) > 0;
        const record = exact || (fresh ? null : records.find(entry => !atOrigin(entry)) || base);
        const price = record ? restoreCost(record, game.current, index) : 0;
        return {type, item, record, originals, price, fresh};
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
            const enhanced = Object.entries(cells).some(([key, cell]) =>
                cell.type === 'glass' && cell.upgraded && adjacent(Number(key), index));
            const percent = enhanced ? items.upgrades.glass.boost : 25;
            return Math.max(60, normal * (100 - percent) / 100);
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
        const base = cell.color ? 2 : items.yields[cell.type] || 1;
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
            const blocked = lock(game, type);
            if (blocked) return blocked.label;
            const price = sowCost(game, type, reward, 1);
            if (game.coins < price) {
                return '金币不足';
            }
            game.coins -= price;
            // 在批量播种副本上替换数组，任何一格失败都保留首格赠送资格。
            if (reward && !price) {
                game.freeSeeds = game.freeSeeds.filter(date => date !== reward);
            }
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
        const quote = buildingQuote(game, type);
        if (!quote) return '没有对应的建筑';
        if (quote.lock) return quote.lock.label;
        if (Object.keys(quote.missing).length) return '材料不足';
        if (game.coins < quote.price) return '金币不足';
        game.coins -= quote.price;
        production.spend(game, quote.cost);
        cells[index] = {type};
        if (type === 'citrus') production.run(game, cells[index], {}, now);
    }
    // 计划不写入 cells，也不预扣原料。地形和库存始终取确认这一刻的值。
    function projectStatus(game, plan) {
        const island = current(game);
        const occupied = Boolean(island.cells[plan.index] || island.ground[plan.index]);
        return {...buildingQuote(game, plan.type), occupied};
    }
    function planAction(game, request, now) {
        const {island, task, id, index, type} = request;
        if (island !== game.current) return '请回原岛操作';
        const plot = current(game);
        const plans = plot.plans || [];
        const plan = task === 'save' ? null : plans.find(item => item.id === id);
        if (task !== 'save' && (!plan || plan.revision !== request.revision)) return '计划已更新，请重新查看';
        if (task === 'save' || task === 'move') {
            if (!available(game, index) || plot.ground[index] || plot.cells[index]) return '请选择已开放的空地';
            if (plans.some(item => item.index === index && item !== plan)) return '这里已有建设计划';
            if (task === 'move') {
                plan.index = index;
                plan.hidden = false;
                plan.revision++;
                return;
            }
            if (!Object.hasOwn(costs, type) || ['path', 'fence'].includes(type)) return '请选择可规划的设施';
            const created = {id: crypto.randomUUID(), revision: 1, index, type, hidden: false};
            plot.plans = [...plans, created];
            return;
        }
        if (task === 'hide') {
            plan.hidden = !plan.hidden;
            plan.revision++;
            return;
        }
        if (task === 'build') {
            const quote = projectStatus(game, plan);
            if (quote.occupied) return '原址已占用，请换位置';
            if (index !== plan.index || type !== plan.type || quote.price !== request.cost) return '请重新确认建造费用';
            const error = place(game, {index, type}, now);
            if (error) return error;
        } else if (task !== 'cancel') {
            return '未知的计划操作';
        }
        plot.plans = plans.filter(item => item.id !== plan.id);
    }
    function ripeCrops(game, now) {
        return Object.entries(current(game).cells)
            .filter(([, cell]) => (cell.crop || cell.type === 'citrus') && Number.isFinite(cell.due) && cell.due <= now)
            .map(([index]) => Number(index));
    }
    function produce(game, index, now, request = {}) {
        const {cells} = current(game);
        const cell = cells[index];
        if (!cell) {
            return '请选择作物或建筑';
        }
        if (cell.crop && cell.due <= now) {
            game.stock[cell.type] += harvestAmount(cell);
            delete cells[index];
        } else if (production.recipes(cell)) {
            return production.run(game, cell, request, now);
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
        if (reward && draft.freeSeeds) {
            game.freeSeeds = draft.freeSeeds;
        }
        game.coins = draft.coins;
    }
    function spendLabel(game, request) {
        const {action, index, type, reward} = request;
        const name = game.collection.find(item => item.date === reward)?.name;
        switch (action) {
            case 'picnic':
                return request.task === 'install' ? '建造 · 小屋烤炉' : '搬迁 · 野餐布';
            case 'light':
                return '跨岛安放 · ' + name;
            case 'copy':
                return '添购 · ' + name;
            case 'buy':
                return '开岛 · ' + names[index];
            case 'unlock':
                return '扩地 · ' + parcels[index].label + (request.supply ? ' · 自备建材' : '');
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
            case 'project':
                return '建造 · ' + items.objects[type][0];
            case 'produce':
                return '开采 · 石料';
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
            case 'project':
                return planAction(game, request, now);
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
                return expand(game, request);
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
        if (action === 'upgrade') {
            const cell = current(game).cells[index];
            if (!cell || request.type !== cell.type || request.island !== game.current) return '请重新选择设施';
            return production.upgrade(game, cell);
        }
        if (action === 'produce') {
            // 收取与开工共用入口。重复到达的收取请求不能开启下一轮生产。
            const due = current(game).cells[index]?.due ?? null;
            if (request.expectedDue !== undefined && request.expectedDue !== due) {
                return '生产状态已更新';
            }
            const cell = current(game).cells[index];
            if ((request.island !== undefined && request.island !== game.current) ||
                (request.type !== undefined && request.type !== cell?.type)) return '请重新选择设施';
            return produce(game, index, now, request);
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
        placementFor,
        canReturn,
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
        parcelQuote,
        connected,
        side,
        landPrices,
        positions,
        available,
        requiredXp,
        promotionDue,
        promotionScore,
        seedPrices,
        seedPrice, seedLabel, sowCost, grantItem, seaLabel,
        costs,
        lock,
        buildingQuote,
        projectStatus,
        moveCost,
        names,
        islandLevels,
        milestones,
        current,
    };
});
