// 初始方案只作缺省值。空的 pieces 表示玩家主动腾空布景。
function portHome(island) {
    const number = Object.keys(island.cells).find(index => island.cells[index].type === 'house');
    return number === undefined ? [0, 0] : farmPoint(Number(number));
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

function portHeight(piece, region = 0, banks) {
    const coast = islandTheme(region).coast;
    const {x, z, kind} = piece;
    const {zone} = PortLayout.catalog[kind];
    if (zone === 'sea' || zone === 'pier' || zone === 'bridge') {
        return 0;
    }
    const bank = banks?.find(item => item.contains(x, z));
    if (bank) {
        return bank.top;
    }
    if (coast(x, z, true) > 0.58 || waterDepth(x, z) > -0.4) {
        return 0.207;
    }
    return 0.445;
}

// 长栈桥和船身会旋转。将收藏反向变换到模型坐标，两个桥头也各自留出半格。
function portCoversLight(piece, east, south, span) {
    const {x, z, kind, size, turn} = piece;
    let halfWidth;
    let halfDepth;
    if (kind === 'pier') {
        halfWidth = 1.28 * size;
        halfDepth = 2.97 * size;
    } else if (['ferry', 'sail', 'dinghy'].includes(kind)) {
        const scale = size * PortLayout.catalog[kind].scale;
        halfWidth = 1.34 * scale;
        halfDepth = 0.6 * scale;
    } else {
        return Math.hypot(east - x, south - z) < span + 0.49;
    }
    const angle = (turn * Math.PI) / 12;
    const across = (east - x) * Math.cos(angle) - (south - z) * Math.sin(angle);
    const along = (east - x) * Math.sin(angle) + (south - z) * Math.cos(angle);
    return Math.abs(across) < halfWidth + 0.49 && Math.abs(along) < halfDepth + 0.49;
}

// 装饰永远让位于真实存档、试铺的水面和漂灯。挪走作物后原布景可再次出现。
function portConflict(island, piece, region = 0, layout) {
    const {x, z, kind, size} = piece;
    const {radius, zone} = PortLayout.catalog[kind];
    const extent = {peak: 5.14, terrace: 2.21, windAlpine: 3.35};
    const span = (extent[kind] ?? radius) * size;
    if (Math.abs(x) > 27 || Math.abs(z) > 26) {
        return '已超出海湾';
    }
    if (zone === 'bridge') {
        return Math.max(waterDepth(x, z), valleyDepth(x, z, region, layout)) > 0 ? '' : '请放在河道或湖面';
    }
    if (zone === 'land' && valleyDepth(x, z, region, layout) > -0.44 * span) return '请避开河道与湖泊';
    const shore = islandTheme(region).coast(x, z, false);
    if (zone === 'sea') {
        if (shore < 0.98 || waterDepth(x, z) > -0.35) {
            return '请放在近海';
        }
    } else if (zone === 'pier') {
        if (shore < 0.26 || shore > 3.6) {
            return '请沿海岸安放码头';
        }
    } else {
        if (shore > 0.52 || waterDepth(x, z) > -0.21) {
            return '请放在陆地上';
        }
        if (zone === 'ridge' && Math.max(Math.abs(x), Math.abs(z)) < 16.8) {
            return '请放在岛屿外围';
        }
    }
    if (zone === 'pier' || zone === 'sea') {
        for (const [index] of (island.lights || []).entries()) {
            const [east, south] = lampPoint(index);
            if (portCoversLight(piece, east, south, span)) {
                return '请避开海上收藏';
            }
        }
        return '';
    }
    const side = IslandFarm.side;
    const startX = Math.max(0, Math.floor(x - span + side / 2));
    const startZ = Math.max(0, Math.floor(z - span + side / 2));
    for (let row = startZ; row < Math.min(side, z + span + side / 2); row++) {
        for (let column = startX; column < Math.min(side, x + span + side / 2); column++) {
            const index = row * side + column;
            const [east, south] = farmPoint(index);
            if (Math.hypot(x - east, z - south) >= span + 0.29) {
                continue;
            }
            if (island.cells[index] || island.ground[index]) {
                return '与农场或地形重叠，暂时隐藏';
            }
        }
    }
    return '';
}

function portModel(scene, kind, paint = 0) {
    if (kind === 'windAlpine') return harborModel(scene, 'alpine');
    if (kind.startsWith('wind') && kind !== 'windhouse') {
        return windModel(scene, kind, paint);
    }
    if (kind !== 'reef' && kind.startsWith('reef')) {
        return reefModel(scene, kind, paint);
    }
    if (kind.startsWith('tide')) {
        return tideModel(scene, kind, paint);
    }
    switch (kind) {
        case 'headland':
            return portHeadland(scene);
        case 'windhouse':
            return portWindhouse(scene);
        case 'terrace':
            return portTerrace(scene, paint);
        case 'cobble':
        case 'planks':
        case 'wall':
        case 'picket':
        case 'hedge':
        case 'waypost':
        case 'streetlight':
        case 'pergola':
        case 'sunshade':
        case 'chair':
            return portKit(scene, kind);
        case 'bridge':
            return riverBridge(scene, 0, 0);
        case 'ferry':
        case 'sail':
        case 'dinghy':
        case 'buoy':
            return vesselModel(scene, kind);
        case 'post':
        case 'bakery':
        case 'shop':
        case 'inn':
        case 'cottage':
            return portHouse(scene, kind, paint);
        case 'stall':
        case 'fish':
            return portStall(scene, kind === 'fish');
        case 'cedar':
            return portPine(scene, 0, 0, 1, 0);
        case 'magnolia':
            return harborModel(scene, 'magnolia');
        case 'birch':
        case 'oak':
        case 'orchard':
            return portTree(scene, 0, 0, 1, 0, kind);
        case 'shrub':
        case 'flowerbed':
        case 'rockery':
        case 'peak':
            return portPlanting(scene, kind);
        case 'pier':
        case 'bunting':
        case 'barrel':
        case 'crane':
        case 'crates':
        case 'rope':
        case 'reef':
            return waterfrontObject(scene, kind);
        default:
            return portFurniture(scene, kind);
    }
}

function drawPortLayout(scene, island, layout) {
    for (const piece of layout.pieces) {
        if (portConflict(island, piece, scene.region, layout)) {
            continue;
        }
        const {x, z, kind, size, turn} = piece;
        const {scale, radius} = PortLayout.catalog[kind];
        const yaw = (turn * Math.PI) / 12;
        const base = portHeight(piece, scene.region, scene.portBanks);
        const width = size * radius * 2.9;
        const paved = !scene.region && layout.lane && x > -16 && x < 6 && z > 11 && z < 19;
        const surface = paved ? 0.491 : base + 0.012;
        if (!['cobble', 'planks'].includes(kind)) {
            scene.shade(x, z, width, width * 0.89, surface);
        }
        if (scene.bright && kind === 'streetlight') {
            scene.shade(x, z, size * 2.83, size * 2.6, surface + 0.023, true);
        }
        if (kind === 'pier') {
            for (const side of [-1, 1]) {
                scene.reflections.push({
                    x: x + (side * 1.146 * Math.cos(yaw) + 2.737 * Math.sin(yaw)) * size,
                    z: z + (2.737 * Math.cos(yaw) - side * 1.146 * Math.sin(yaw)) * size,
                    size,
                });
            }
        }
        if (kind === 'buoy' || kind === 'ferry') {
            scene.glow(x, (kind === 'buoy' ? 0.482 : 0.844) * size, z, kind === 'buoy' ? 1.1 : 1.81);
            scene.reflections.push({x, z, size: size * (kind === 'buoy' ? 0.73 : 1.23)});
        }
        if (['ferry', 'buoy', 'sail', 'dinghy'].includes(kind)) {
            portVessel(scene, piece, scale * size, yaw);
            continue;
        }
        scene.smokeOutlet = (dx, dy, dz) => {
            const east = Math.cos(yaw) * dx + Math.sin(yaw) * dz;
            const south = Math.cos(yaw) * dz - Math.sin(yaw) * dx;
            scene.buildingSmoke.push([x + east * scale * size, base + dy * scale * size, z + south * scale * size]);
        };
        scene.local(x, base, z, yaw, scale * size, () => portModel(scene, kind, piece.paint));
        if (scene.bright && ['inn', 'bakery', 'post', 'shop', 'cottage', 'stall', 'fish'].includes(kind)) {
            const door = scale * size * 0.741;
            scene.shade(x + Math.sin(yaw) * door, z + Math.cos(yaw) * door, width, width, surface + 0.025, true);
        }
    }
    scene.smokeOutlet = null;
}
