// 景观不占用经营格，每座岛分别记录已放物件和收回前的原位。
(function (root) {
    const items = typeof module === 'object' ? require('./island-items.js') : root.IslandItems;
    const defaults = typeof module === 'object' ? require('./port-defaults.js') : root.PortDefaults;
    // 小径可以连续铺设，树木、民居和地标按件定价。迁移一件低于重新添购一件。
    const prices = {
        cobble: 2, planks: 2, stones: 2, picket: 3, wall: 4, hedge: 4, rope: 3, barrel: 4,
        shrub: 4, flowerbed: 6, rockery: 4, pot: 4, basket: 4, crates: 6, waypost: 5,
        boxmail: 6, chair: 6, bench: 8, trellis: 10, bunting: 8, well: 14, cart: 10,
        drying: 8, streetlight: 10, pergola: 18, sunshade: 12, kitty: 16, crane: 18,
        cedar: 10, oak: 12, orchard: 14, magnolia: 20, birch: 10, terrace: 24, peak: 80,
        bridge: 32, pier: 40, ferry: 48, sail: 24, dinghy: 14, buoy: 6, reef: 5,
        headland: 88, windhouse: 64, post: 72, bakery: 36, shop: 36, inn: 44, cottage: 28,
        stall: 14, fish: 14, windAlpine: 96, windMill: 56, windBarn: 36, windHay: 6,
        windTulips: 8, windPoplar: 12, windLift: 44, tideMoon: 88, tideHut: 44,
        tideShell: 8, tideVine: 16, tideBasalt: 18, tidePool: 28, tideBridge: 36,
        reefWreck: 96, reefGate: 88, reefPillar: 16, reefFan: 10, reefTube: 8,
        reefShelf: 8, reefFlower: 8, reefStar: 6,
        windWagon: 10, tideChime: 10, reefNursery: 10,
    };
    const dimensions = {
        headland: [1, 1.64],
        windhouse: [1, 1.56],
        terrace: [1, 1.58],
        windAlpine: [1, 4, 'ridge'],
        windMill: [1, 1.42],
        windBarn: [1, 1.24],
        windWagon: [1, 0.79],
        tideChime: [1, 0.81],
        reefNursery: [1, 0.71],
        windHay: [1, 0.84],
        windTulips: [1, 0.6],
        windPoplar: [1, 0.44],
        windLift: [1, 1.8, 'bridge'],
        tideMoon: [1, 2.2, 'ridge'],
        tideHut: [1, 1.38, 'sea'],
        tideShell: [1, 0.78],
        tideVine: [1, 0.96],
        tideBasalt: [1, 1.34, 'sea'],
        tidePool: [1, 1.25],
        tideBridge: [1, 1.4, 'bridge'],
        reefWreck: [1, 3.65, 'ridge'],
        reefGate: [1, 3.08, 'ridge'],
        reefPillar: [1, 0.57],
        reefFan: [1, 0.78],
        reefTube: [1, 0.57],
        reefShelf: [1, 0.74],
        reefFlower: [1, 0.53],
        reefStar: [1, 0.34],
        post: [1.88, 1.63],
        bakery: [1.69, 1.06],
        shop: [1.65, 1.04],
        inn: [1.87, 1.17],
        cottage: [1.36, 0.82],
        stall: [1.23, 0.83],
        fish: [1.19, 0.81],
        bunting: [1.3, 1.36],
        pier: [1, 1, 'pier'],
        ferry: [1.2, 1.54, 'sea'],
        dinghy: [0.82, 1.02, 'sea'],
        sail: [1.28, 1.12, 'sea'],
        buoy: [1, 0.32, 'sea'],
        reef: [1.05, 0.72, 'sea'],
        bridge: [1, 1.4, 'bridge'],
        crane: [1.25, 0.71],
        crates: [1, 0.51],
        barrel: [1, 0.33],
        rope: [1, 0.23],
        boxmail: [1, 0.29],
        bench: [1, 0.54],
        drying: [1, 0.94],
        well: [1, 0.59],
        cart: [1, 0.56],
        trellis: [1, 0.65],
        pot: [1, 0.26],
        stones: [1, 0.37],
        kitty: [1, 0.37],
        basket: [1, 0.31],
        cobble: [1, 0.49],
        planks: [1, 0.49],
        wall: [1, 0.5],
        picket: [1, 0.49],
        hedge: [1, 0.55],
        waypost: [1, 0.28],
        streetlight: [1.15, 0.26],
        pergola: [1, 1],
        sunshade: [1, 0.89],
        chair: [1, 0.43],
        cedar: [1.55, 0.65],
        magnolia: [1.83, 1.49],
        oak: [1.45, 0.71],
        orchard: [1.45, 0.71],
        birch: [1.58, 0.58],
        shrub: [1, 0.46],
        flowerbed: [1, 0.51],
        rockery: [1.15, 0.55],
        peak: [2.86, 2.37, 'ridge'],
    };
    const catalog = {};
    for (const [kind, [scale, radius, zone = 'land']] of Object.entries(dimensions)) {
        const {name} = items.directory.entries['port.' + kind];
        const price = prices[kind];
        const move = Math.ceil(price / 5);
        catalog[kind] = {name, scale, radius, zone, price, move};
    }
    const limit = 240;
    function validPiece(piece) {
        if (!piece || typeof piece.kind !== 'string' || !Object.hasOwn(catalog, piece.kind)) {
            return false;
        }
        const {x, z, turn, size, paint} = piece;
        if (paint !== undefined && (!Number.isInteger(paint) || paint < 0 || paint > 4)) return false;
        return (
            Number.isFinite(x) &&
            Number.isFinite(z) &&
            Math.abs(x) <= 30 &&
            Math.abs(z) <= 30 &&
            Number.isInteger(turn) &&
            turn >= 0 &&
            turn < 24 &&
            Number.isFinite(size) &&
            size >= 0.6 &&
            size <= 1.6
        );
    }
    function valid(layout) {
        return (
            layout?.format === 1 &&
            Array.isArray(layout.pieces) &&
            layout.pieces.length <= limit &&
            layout.pieces.every(validPiece) &&
            ['river', 'lake'].every(key => layout[key] === undefined || typeof layout[key] === 'boolean') &&
            ['lane', 'groves', 'flowers', 'gulls', 'shore'].every(key => typeof layout[key] === 'boolean')
        );
    }
    function sameSpot(first, second) {
        return first.kind === second.kind && first.x === second.x && first.z === second.z;
    }

    // 先保留所有原位物件，再用剩下的同款补位。复制、清空、撤销和恢复默认都走同一笔差额。
    function quote(original, draft) {
        const available = [...original.pieces, ...(original.stored || [])];
        const changes = [];
        const purchases = new Set();
        for (const piece of draft.pieces) {
            const index = available.findIndex(previous => sameSpot(previous, piece));
            if (index >= 0) {
                available.splice(index, 1);
            } else {
                changes.push(piece);
            }
        }
        let moved = 0;
        let bought = 0;
        let moveCost = 0;
        let buyCost = 0;
        for (const piece of changes) {
            const {kind} = piece;
            const index = available.findIndex(previous => previous.kind === kind);
            if (index >= 0) {
                available.splice(index, 1);
                moved++;
                moveCost += catalog[kind].move;
            } else {
                purchases.add(piece);
                bought++;
                buyCost += catalog[kind].price;
            }
        }
        return {stored: available, purchases, moved, bought, moveCost, buyCost, total: moveCost + buyCost};
    }

    function settle(game, original, request, now) {
        const {layout, revision, cost} = request;
        if (!valid(layout) || revision !== (original.revision || 0)) {
            return {error: '景观已变化，请重新打开布置界面'};
        }
        const bill = quote(original, layout);
        if (cost !== bill.total) {
            return {error: '费用已变化，请重新确认'};
        }
        if (bill.total > game.coins) {
            return {error: '还差 ' + (bill.total - game.coins) + ' 枚金币'};
        }
        // 仓库、余额和账本与岛景同一次写入。只使用宿主算出的库存和价格。
        const saved = {format: 1, revision: revision + 1, stored: bill.stored};
        for (const key of ['river', 'lake', 'lane', 'groves', 'flowers', 'gulls', 'shore']) {
            saved[key] = layout[key];
        }
        saved.pieces = layout.pieces.map(({kind, x, z, turn, size, paint}) => ({kind, x, z, turn, size, paint}));
        game.islands[game.current].scenery = saved;
        game.coins -= bill.total;
        const charges = [['添购景观', bill.bought, bill.buyCost], ['移动景观', bill.moved, bill.moveCost]];
        for (const [label, count, price] of charges) {
            if (price) {
                game.ledger.push({at: now, amount: -price, label: label + ' ×' + count, island: game.current});
            }
        }
        return {layout: saved, coins: game.coins, ledgerSize: game.ledger.length, cost: bill.total};
    }
    const api = {...defaults, catalog, limit, valid, quote, settle};
    if (typeof module === 'object') {
        module.exports = api;
    } else {
        root.PortLayout = api;
    }
})(globalThis);
