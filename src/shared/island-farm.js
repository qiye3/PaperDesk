// 只有宿主能改动存档。切岛、收成、试摆确认都使用同一截止时间。
(function (root, factory) {
    if (typeof module === 'object') {
        module.exports = factory(require('./island-items.js'));
    } else {
        root.IslandFarm = factory(root.IslandItems);
    }
})(globalThis, (items) => {
    const correctionPay = 6;
    // 首列是开岛价，后三列分别购买第二、第三、第四块地。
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
    const positions = Array.from({length: 48}, (_, index) => index);
    function region(index) {
        const east = index % 8 >= 4;
        return index < 24 ? (east ? 3 : 1) : east ? 2 : 0;
    }
    function newIsland() {
        return {areas: 1, cells: {26: {type: 'house'}, 24: {type: 'pine'}, 43: {type: 'tree'}}};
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
        return Number.isInteger(index) && index >= 0 && index < 48 && region(index) < current(game).areas;
    }
    function expand(game, area) {
        const island = current(game);
        if (area !== island.areas || area >= 4) {
            return '请按顺序解锁土地';
        }
        const price = landPrices[game.current][area];
        if (game.coins < price) {
            return '金币不足';
        }
        game.coins -= price;
        island.areas++;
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
            const dx = Math.abs((Number(key) % 8) - (index % 8));
            const dz = Math.abs(Math.floor(Number(key) / 8) - Math.floor(index / 8));
            return dx <= 1 && dz <= 1;
        });
    }
    function place(game, {index, type, reward}, now) {
        const {cells} = current(game);
        if (cells[index]) {
            return '请选择空地';
        }
        const item = game.collection.find((entry) => entry.date === reward);
        if (reward) {
            const match = {seed: 'wheat', shed: 'glass', hen: 'coop'}[item?.kind];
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
            const minutes = item ? 20 : items.crops[type][3];
            const duration = minutes * 60000 * (sheltered(cells, index) ? 0.75 : 1);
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
        } else if (cell.type === 'mill' && game.stock.wheat >= 2) {
            game.stock.wheat -= 2;
            game.stock.flour++;
        } else if (cell.type === 'coop' && cell.due <= now) {
            game.stock.egg++;
            delete cell.due;
        } else if (cell.type === 'coop' && !cell.due && game.stock.wheat > 0) {
            game.stock.wheat--;
            cell.due = now + (cell.reward ? 20 : 30) * 60000;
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
        create,
        newIsland,
        region,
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
