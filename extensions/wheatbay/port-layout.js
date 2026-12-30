// 初始方案只作缺省值。空的 pieces 表示玩家主动腾空布景。
function portHome(island) {
    return PortLayout.home(island);
}

function defaultPort(island) {
    return PortLayout.initial(0, island);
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

// 沿用布景的五档外观。0 跟随当前季节，1 至 4 固定春夏秋冬，预览不写入布局。
const seasonalPieces = {
    windWagon: ['wind_petalcart', 'wind_suncart', 'wind_cidercart', 'wind_snowcart'],
    tideChime: ['tide_fanbell', 'tide_azurebell', 'tide_redbell', 'tide_moonbell'],
    reefNursery: ['reef_bud', 'reef_conch', 'reef_fire', 'reef_lace'],
};

function portModel(scene, kind, paint = 0) {
    if (kind === 'windAlpine') {
        return harborModel(scene, scene.season === 3 ? 'frostpeak' : 'alpine');
    }
    if (Object.hasOwn(seasonalPieces, kind)) {
        const season = paint ? paint - 1 : scene.season;
        const model = seasonalPieces[kind][season];
        if (kind === 'tideChime') {
            return tideChime(scene, model);
        }
        return harborModel(scene, model);
    }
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
        if (kind === 'kitty' && scene.catHomes) {
            scene.catHomes.push({x, z, yaw, size, height: base});
            continue;
        }
        const width = size * radius * 2.9;
        if (Object.hasOwn(seasonalPieces, kind) && districtOf(kind) === scene.region) {
            // 只登记本次真正绘出的陈设，布景收起或被经营格遮挡后不留点击区。
            scene.seasonProps ??= [];
            const height = kind === 'tideChime' ? .897 : .607;
            const center = new THREE.Vector3(x, base + size * height, z);
            scene.seasonProps.push(new THREE.Sphere(center, size * radius));
        }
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
