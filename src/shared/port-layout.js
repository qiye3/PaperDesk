// 布景不占用经营格，不具备生产或库存功能。只持久化按件编辑的空间数据。
(function (root) {
    const items = typeof module === 'object' ? require('./island-items.js') : root.IslandItems;
    const dimensions = {
        headland: [1, 1.64],
        windhouse: [1, 1.56],
        terrace: [1, 1.58],
        windAlpine: [1, 4, 'ridge'],
        windMill: [1, 1.42],
        windBarn: [1, 1.24],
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
        catalog[kind] = {name, scale, radius, zone};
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
    const api = {catalog, limit, valid};
    if (typeof module === 'object') {
        module.exports = api;
    } else {
        root.PortLayout = api;
    }
})(globalThis);
