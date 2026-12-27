// 四岛原生资产只定义一次。场景预览与宿主结算均以同一套坐标为准。
(function (root) {
    const farm = typeof module === 'object' ? require('./island-farm.js') : root.IslandFarm;

    function portHome(island) {
        const number = Object.keys(island.cells).find(index => island.cells[index].type === 'house');
        if (number === undefined) {
            return [0, 0];
        }
        const origin = (farm.side - 1) / 2;
        return [number % farm.side - origin, Math.floor(number / farm.side) - origin];
    }

    function valleyRiver(z, region) {
        if (region === 1) {
            return 7.25 + 2.41 * Math.sin(z * .324 + .35) + 1.06 * Math.sin(z * .59);
        }
        if (region === 2) {
            return -7.64 + 2.71 * Math.sin(z * .296);
        }
        return 9.23 + 1.71 * Math.sin(.44 * z + .41) + Math.max(0, -z - 4) * 1.09;
    }

    function defaultPort(island) {
        const pieces = [];
        function put(kind, x, z, turn = 0, size = 1, paint = 0) {
            const piece = {kind, x, z, turn: (turn + 24) % 24, size};
            if (paint) {
                piece.paint = paint;
            }
            pieces.push(piece);
        }
        // 高峰和山脚不排成一线。主峰右侧留出能看见海面的低鞍部。
        put('peak', -7.18, -17.63, 0, 1.52);
        put('shrub', -12.15, -12.07, 3, 1.41);
        put('cedar', -10.58, -11.89, 0, 1.34);
        put('flowerbed', -8.13, -11.96, 4, 1.27);
        put('magnolia', 4.24, -12.71, 11, 1.27);
        put('cedar', 1.65, -12.14, 6, 0.88);
        put('rockery', 5.12, -11.86, 1, 1.22);

        // 花田顺坡向海展开。西侧浅塘只放一张木椅。
        put('windhouse', -16.19, -9.63, 1, 1.58);
        put('terrace', -15.69, -6.31, 1, 1.41);
        put('magnolia', -20.37, -9.13, 7, 1.06);
        put('cedar', -19.62, -4.98, 4, 1.16);
        put('magnolia', -21.34, 3.45, 2, 1.23);
        put('bench', -20.91, 5.07, 4, 0.93);
        put('shrub', -20.1, 5.92, 3, 1.12);
        put('rockery', -18.08, 6.49, 1, 0.93);
        put('rockery', -20.09, -3.09, 3, 1.01);
        put('waypost', -9.65, -5.71, 2, 1.11);

        // 石堤后方左右各一对建筑，钟楼两侧留出步道和眺海的视线。
        put('inn', -13.06, 13.64, 2, 1.15);
        put('bakery', -10.22, 12.71, 1, 1.08);
        put('post', -5.12, 12.63, 0, 1.52, 1);
        put('inn', 0.22, 12.88, -1, 1.16, 3);
        put('shop', 3.01, 13.84, -2, 1.13);
        put('pot', -14.26, 14.71, 1, 0.74);
        put('pot', -8.98, 13.79, 0, 0.84);
        put('boxmail', -7.85, 13.56, 0, 0.84);
        put('bench', -1.93, 13.48, -1, 1.12);
        put('pot', 1.23, 14.15, 1, 0.79);
        put('streetlight', -12.43, 16.11, 2, 0.88);
        put('streetlight', 1.96, 16.13, -1, 0.88);
        put('magnolia', -15.87, 10.98, 1, 1.19);
        put('shrub', -8.09, 10.27, 4, 1.21);
        put('flowerbed', -0.27, 10.34, 6, 1.21);
        put('oak', 4.31, 10.51, 7, 1.04);
        put('shrub', 8.36, 8.58, 4, 1.33);
        put('shrub', -15.26, 12.75, 0, 1.21);
        put('rockery', 4.64, 13.68, 3, 1.24);
        put('shrub', 4.06, 12.58, 0, 1.19);

        // 保留单一泊位，中央水道留给海上收藏。
        put('pier', -1.84, 18.96, 0, 0.88);
        put('ferry', 0.59, 20.61, -1, 0.9);
        put('sail', -9.33, 23.46, 1, 1.25);
        put('bench', -7.97, 16.01, 1, 1.21);
        put('reef', -24.36, 11.18, 2, 0.92);
        put('reef', 25.71, -6.83, 2, 0.86);
        put('reef', 8.72, 23.51, 1, 0.83);

        // 细桥与塔台之间保留连片草坡，前景两棵果树框住塔身。
        put('bridge', valleyRiver(4.5, 0), 4.5, 0, 1.29);
        put('shrub', 17.38, -0.24, 0, 0.84);
        put('rockery', 16.42, -0.63, 2, 1.11);
        put('headland', 14.48, 14.29, -1, 1.29);
        put('shrub', 11.62, 13.37, 4, 1.43);
        put('orchard', 17.57, 13.55, 8, 1.23);
        put('rockery', 10.35, 14.29, 2, 1.22);
        put('shrub', 13.13, 15.83, 2, 0.85);

        const [east, south] = portHome(island);
        put('orchard', east - 3.79, south - 1.94, 2, 1.23);
        put('flowerbed', east + 2.27, south - 0.13, 2, 1.49);
        put('picket', east + 2.28, south + 1.04, 0, 1.13);
        put('boxmail', east - 1.98, south + 1.02, 1, 1.27);
        put('kitty', east - 4.04, south + 1.21, 1, 1.16);
        put('pot', east + 3.22, south + 0.49, 1, 1.18);
        put('bench', east - 0.78, south - 2.29, 2, 1.09);
        return {
            format: 1,
            river: true,
            lake: true,
            pieces,
            shore: true,
            lane: true,
            groves: true,
            flowers: true,
            gulls: true,
        };
    }

    function windDefaults(island) {
        const [homeX, homeZ] = portHome(island);
        const pieces = [];
        function put(kind, x, z, size, turn = 0) {
            pieces.push({kind, x, z, size, turn, paint: 0});
        }
        // 西北侧只保留一座迎风塔，谷仓与草垛在西南角围合出前院。
        put('windAlpine', 0, -17.6, 1);
        put('windMill', -13.495, -8.029, 1.6, 1);
        put('windLift', valleyRiver(2.8, 1), 2.8, 1.31, 0);
        put('windBarn', -11.24, 12.91, 1.6, 2);
        put('windHay', -14.14, 13.64, 1.26, 2);
        put('windWagon', homeX - 2.94, homeZ + 2.75, 1.43, 1);
        put('bench', homeX + 1.247, homeZ + 2.629, 1.048, 0);
        return pieces;
    }

    function tideDefaults(island) {
        const [x, z] = portHome(island);
        return [
            {kind: 'tideChime', x: x + 3.57, z: z + 1.09, turn: 23, size: 1.29, paint: 0},
            {kind: 'tideBridge', x: valleyRiver(4.6, 2), z: 4.6, turn: 0, size: 1.4, paint: 0},
            {kind: 'tideMoon', x: -13.88, z: -19.13, turn: 1, size: 1.58, paint: 0},
            {kind: 'tideHut', x: 15.89, z: 20.07, turn: 22, size: 1.6, paint: 0},
            {kind: 'tideShell', x: -17.75, z: -5.37, turn: 2, size: 1.59, paint: 0},
        ];
    }

    function reefDefaults(island) {
        const pieces = [];
        function put(kind, x, z, size = 1, turn = 0, paint = 0) {
            pieces.push({kind, x, z, turn: ((turn % 24) + 24) % 24, size, paint});
        }
        put('reefWreck', -15.64, -17.64, 1.594, 1);
        put('reefGate', 13.54, -17.68, 1.56, -1);
        put('reefPillar', 18.49, -16.44, 0.871, 1);
        put('reefStar', -12.37, -14.28, 1.34, 2);
        put('tideShell', 10.42, -15.01, 1.31);
        // 只在两侧留四处珊瑚花丛。每株都可以独立收起或换位置。
        for (const [east, south, turn] of [
            [-15.01, 9.02, 1],
            [14.93, 9.37, -1],
            [-9.96, -17.67, 0],
            [8.78, -17.35, -2],
        ]) {
            const size = Math.abs(east) > 13 ? 1.52 : 1.073;
            const direction = Math.sign(east);
            put('reefFan', east, south, size, turn);
            if (south > 0) {
                put('reefFan', east - 2.05 * direction, south + 1.06, 1.15, turn * 2, 4);
                put('reefShelf', east + 1.79 * direction, south + 1.38, 1.21, turn);
            }
            put('reefFlower', east - 0.88 * direction * size, south + 0.46 * size, size * 0.88, turn);
            put('reefTube', east + 0.81 * direction * size, south + 0.43 * size, size * 0.86, turn);
        }
        const [x, z] = portHome(island);
        put('reefNursery', x + 2.79, z + 0.57, 1.34, -1);
        put('reefFlower', x - 1.81, z - 0.27, 0.931);
        put('reefShelf', x + 1.43, z - 0.99, 0.81);
        put('reefStar', x - 1.06, z + 0.872, 0.894, 2);
        return pieces;
    }

    function islandLayout(index, island) {
        if (!index) {
            return defaultPort(island);
        }
        const pieces = [null, windDefaults, tideDefaults, reefDefaults][index](island);
        return {
            format: 1,
            river: index !== 3,
            lake: index !== 3,
            pieces,
            shore: true,
            lane: true,
            groves: true,
            flowers: true,
            gulls: true,
        };
    }

    const api = {initial: islandLayout, home: portHome, river: valleyRiver};
    if (typeof module === 'object') {
        module.exports = api;
    } else {
        root.PortDefaults = api;
    }
})(globalThis);
