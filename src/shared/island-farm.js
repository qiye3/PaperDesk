// 只有宿主能改动存档。切岛、收成、试摆确认都使用同一截止时间。
(function (root, factory) {
    if (typeof module === 'object') {
        module.exports = factory(require('./island-items.js'));
    } else {
        root.IslandFarm = factory(root.IslandItems);
    }
})(globalThis, (items) => {
    const correctionPay = 6;
    // 首列是开岛价，后三列分别为普通地、沿岸地和角地。
    const landPrices = [
        [0, 120, 300, 600],
        [240, 180, 450, 900],
        [480, 240, 600, 1200],
    ];
    const names = ['纸帆港', '风车湾', '潮汐岛'];
    const stages = [0, 24, 60, 110, 180, 260, 360, 500, 660, 830, 1010, 1200];
    const islandLevels = [1, 5, 9];
    // 各岛独立计价。建筑按用途收费，收起后再放按原有物件收费。
    const seedPrices = {carrot: 1, wheat: 2, bloom: 3, seed: 4};
    const costs = {path: 0, fence: 0, lamp: 12, mill: 48, coop: 36, glass: 72, beacon: 96};
    function moveCost(type) {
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
    function newIsland() {
        return {owned: [], cells: {461: {type: 'pine'}, 496: {type: 'house'}, 562: {type: 'tree'}}};
    }
    // 旧岛的 8 × 6 区域居中平移，已购的三档土地各换一块同价地，保留作物时间和原址记录。
    function migrate(game) {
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
        return {
            since: now,
            xp: 0,
            level: 1,
            coins: 0,
            paid: [],
            corrected: [],
            qualified: null,
            basic: {},
            used: [],
            completed: {},
            islands: [newIsland()],
            current: 0,
            storage: [],
            stock: {wheat: 0, carrot: 0, bloom: 0, flour: 0, egg: 0},
            collection: [],
            offer: null,
            challenge: null,
            pass: false,
            until: 0,
            light: null,
        };
    }
    const playing = (game, now) => game.until > now;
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
        if (index !== game.islands.length || game.qualified !== index || !(game.level >= islandLevels[index])) {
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
        if (from === index) {
            return;
        }
        if (cells[index]) {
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
        if (!object || object.crop || object.type === 'house' || object.due) {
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
    function sheltered(cells, index) {
        return Object.entries(cells).some(([key, cell]) => {
            if (cell.type !== 'glass') {
                return false;
            }
            const dx = Math.abs((Number(key) % side) - (index % side));
            const dz = Math.abs(Math.floor(Number(key) / side) - Math.floor(index / side));
            return dx <= 1 && dz <= 1;
        });
    }
    function growingMinutes(cells, index, type) {
        const normal = items.minutes[type];
        const boosted = index !== null && sheltered(cells, index);
        return Math.max(60, boosted ? normal * 0.75 : normal);
    }
    function place(game, {index, type, reward}, now) {
        const {cells} = current(game);
        if (cells[index]) {
            return '请选择空地';
        }
        const item = game.collection.find((entry) => entry.date === reward);
        if (reward) {
            const match = items.placement[item?.kind];
            if (!match || match !== type || item.placed) {
                return '此处无法使用该物品';
            }
        }
        if (Object.hasOwn(items.crops, type)) {
            if (type === 'bloom' && game.islands.length < 3) {
                return '需要先解锁潮汐岛';
            }
            const price = seedPrices[item ? 'seed' : type];
            if (game.coins < price) {
                return '金币不足';
            }
            game.coins -= price;
            const duration = growingMinutes(cells, index, item ? 'seed' : type) * 60000;
            cells[index] = {
                type,
                crop: true,
                at: now,
                due: now + duration,
                color: item?.color,
                reward: item?.date,
            };
            return;
        }
        const recipe = items.objects[type];
        if (!recipe?.[3]) {
            return '没有对应的建筑';
        }
        const [, , , level, ingredient, count] = recipe;
        if (item) {
            item.placed = true;
        } else {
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
        }
        cells[index] = {type, color: item?.color, reward: item?.date};
    }
    function produce(game, index, now) {
        const {cells} = current(game);
        const cell = cells[index];
        if (!cell) {
            return '请选择作物或建筑';
        }
        if (cell.crop && cell.due <= now) {
            game.stock[cell.type] += cell.color ? 2 : 1;
            delete cells[index];
        } else if (cell.type === 'mill' || cell.type === 'coop') {
            const mill = cell.type === 'mill';
            if (cell.due) {
                if (now < cell.due) {
                    return mill ? '还在磨面' : '尚未产蛋';
                }
                game.stock[mill ? 'flour' : 'egg']++;
                delete cell.due;
                delete cell.at;
                return;
            }
            const count = mill ? 2 : 1;
            if (game.stock.wheat < count) {
                return '小麦不足';
            }
            const type = cell.reward && !mill ? 'hen' : cell.type;
            game.stock.wheat -= count;
            cell.at = now;
            cell.due = now + items.minutes[type] * 60000;
        } else {
            return '尚未成熟或材料不足';
        }
    }
    function act(game, request, now) {
        const {action, index} = request;
        if (action === 'enter' && game.pass && !playing(game, now)) {
            game.pass = false;
            game.until = now + 300000;
            game.lastResult = null;
            return;
        }
        if (!playing(game, now)) {
            return '通过限时卷后可经营 5 分钟';
        }
        switch (action) {
            case 'leave':
                game.until = 0;
                return;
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
            case 'move':
                return relocate(game, request.from, index);
            case 'light': {
                const item = game.collection.find((entry) => entry.date === request.reward);
                if (!['duck', 'float'].includes(item?.kind)) {
                    return '未获得这盏灯';
                }
                game.light = item;
                return;
            }
        }
        if (!available(game, index)) {
            return '土地尚未解锁';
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
            return produce(game, index, now);
        }
        return '操作无效';
    }
    return {
        act,
        restoreCost,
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
        stages,
        seedPrices,
        costs,
        moveCost,
        names,
        islandLevels,
        current,
        playing,
    };
});
