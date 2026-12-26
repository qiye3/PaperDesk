function portPine(scene, x, z, size, base = 0.446) {
    if (scene.region === 0) {
        return portFir(scene, x, z, size * 0.79, base);
    }
    const {shape, pole} = scene;
    const phase = portNoise(x, z);
    const colors =
        phase < 0.43 ? ['#18594e', '#28705d', '#398f61', '#74aa60'] : ['#184b4d', '#23695f', '#368369', '#60a080'];
    scene.local(x, base, z, phase * 6, size, () => {
        pole(0, 0.36, 0, 0.075, 0.72, portPaint.beam);
        for (let row = 0; row < 4; row++) {
            const width = 0.49 - row * 0.083;
            const top = 0.71 + row * 0.31;
            shape('cone', 0, top, 0, width, 0.827, width * 0.98, colors[row], 0, row);
            if (row < 3) {
                for (let branch = 0; branch < 5; branch++) {
                    const angle = branch * 1.257 + row * 1.88;
                    const extent = width * 0.65;
                    shape(
                        'boulder',
                        extent * Math.sin(angle),
                        top - 0.234,
                        extent * Math.cos(angle),
                        width * 0.36,
                        0.174,
                        width * 0.41,
                        colors[row],
                        -0.32,
                        angle,
                    );
                }
            }
            if (scene.season === 3 && (scene.weather === 'snow' || phase > 0.69)) {
                shape('cone', 0, top + 0.157, 0, width * 0.712, 0.611, width * 0.708, '#d8ecda', 0, row);
            }
        }
    });
}

function portTree(scene, x, z, size, base = 0.446, kind = 'oak') {
    const {shape, orb} = scene;
    if (kind === 'orchard') return scene.local(x, base, z, 0, size, () => harborModel(scene, 'tree'));
    if (scene.region === 0 && kind !== 'birch') {
        return portFruitTree(scene, x, z, size, base, kind);
    }
    const slender = kind === 'birch';
    const trunk = slender ? '#faf0ce' : '#79442b';
    const shades = [
        ['#cf6b77', '#ef9694', '#ffb7af', '#ffdfc0'],
        ['#427744', '#68983e', '#8cb63d', '#bcd962'],
        ['#a74526', '#e6722c', '#f59129', '#ffc84b'],
        ['#4e8871', '#86b698', '#aed0ae', '#eef2d7'],
    ];
    const foliage = {
        cherry: scene.season === 2 ? 2 : scene.season === 3 ? 3 : 0,
        orchard: scene.season === 0 ? 1 : scene.season,
        canopy: scene.season,
    };
    const colors = shades[foliage[kind] ?? scene.season];
    const phase = portNoise(x + 3.11, z);
    scene.local(x, base, z, phase * 4.8, size, () => {
        const height = slender ? 1.74 : 1.25;
        if (kind === 'oak' && base === 0) {
            for (const side of [-1, 1]) {
                shape('tube', side * 0.202, 0.615, 0, 0.079, 0.718, 0.087, trunk, 0, 0, -side * 0.684);
                shape('rock', side * 0.566, 1.021, 0, 0.442, 0.361, 0.354, colors[1], 0, side);
                shape('rock', side * 0.563, 1.184, 0, 0.338, 0.328, 0.323, colors[2]);
            }
        }
        shape('pot', 0, height * 0.38, 0, 0.087, height * 0.76, 0.093, trunk, 0, 0, -0.052);
        for (let side of [-1, 1]) {
            shape('tube', side * 0.133, height * 0.569, 0, 0.043, height * 0.52, 0.045, trunk, 0, 0, -side * 0.45);
        }
        for (let leaf = 0; leaf < 9; leaf++) {
            const angle = leaf * 2.41;
            const radius = (slender ? 0.193 : 0.39) * Math.sqrt(leaf / 8);
            const lift = height + 0.38 - leaf * 0.081;
            const width = (slender ? 0.27 : 0.398) * (0.9 + 0.19 * Math.cos(leaf));
            const east = radius * Math.cos(angle);
            const south = radius * Math.sin(angle);
            const color = colors[Math.round((8 - leaf) * 0.36)];
            shape('rock', east, lift, south, width, slender ? 0.56 : 0.355, width, color, 0.23, angle, 0.11);
        }
        if (kind === 'orchard') {
            for (let fruit = 0; fruit < 17; fruit++) {
                const angle = fruit * 2.4;
                const radius = 0.56 + 0.088 * Math.cos(fruit);
                const y = 1.278 + 0.265 * Math.sin(fruit * 4.11);
                orb(radius * Math.sin(angle), y, radius * Math.cos(angle), 0.086, fruit % 3 ? '#ff872a' : '#ffb42d');
            }
        }
    });
}

function portFlowers(scene, x, z, size) {
    const {shape, orb} = scene;
    const palette = ['#ffffdc', '#ffc245', '#ff7041', '#fff6bf', '#ee6486'];
    for (let stem = 0; stem < 14; stem++) {
        const angle = stem * 2.399;
        const radius = Math.sqrt(stem) * 0.115 * size;
        const east = x + radius * Math.sin(angle);
        const south = z + radius * Math.cos(angle);
        const height = 0.15 + 0.114 * portNoise(east, south);
        shape('boulder', east, 0.531, south, 0.106, 0.147, 0.087, stem % 2 ? '#518842' : '#86af44', 0.37, angle);
        orb(east, 0.449 + height, south, 0.067, palette[stem % 5]);
        orb(east, 0.498 + height, south, 0.026, '#f9ac37');
    }
}

function portPlanting(scene, kind) {
    const {shape, orb} = scene;
    if (kind === 'flowerbed') {
        scene.local(0, -0.445, 0, 0, 1, () => portFlowers(scene, 0, 0, 1));
        return;
    }
    if (kind === 'peak') {
        return portRidge(scene);
    }
    for (let stone = 0; stone < 6; stone++) {
        const angle = stone * 2.4;
        const width = 0.339 - stone * 0.026;
        const east = stone ? 0.34 * Math.sin(angle) : 0;
        const south = stone ? 0.32 * Math.cos(angle) : 0;
        if (kind === 'shrub') {
            orb(east, width * 0.7, south, width, stone % 2 ? '#689740' : '#94bc49');
            orb(east, width * 1.61, south, 0.046, stone % 2 ? '#ffd766' : '#f96656');
        } else {
            shape('rock', east, width * 0.39, south, width, width * 0.842, width * 0.92, '#839592', 0, angle);
            shape(
                'boulder',
                east,
                width * 1.041,
                south,
                width * 0.724,
                width * 0.31,
                width * 0.63,
                '#8eac53',
                0,
                angle,
            );
        }
    }
}

function portFieldFree(island, x, z, radius) {
    const west = Math.max(-16, Math.floor(x - radius));
    const north = Math.max(-16, Math.floor(z - radius));
    for (let row = north; row < Math.min(16, z + radius); row++) {
        for (let column = west; column < Math.min(16, x + radius); column++) {
            const index = (row + 16) * 32 + column + 16;
            if (island.cells[index] || island.ground[index]) {
                return false;
            }
        }
    }
    return true;
}

// 半月港的拱形岸墙。水阶下到西侧泊位，中央木栈桥前留通路。
function portSeaWall(scene, island) {
    const {box, pole, shape} = scene;
    const pitch = 0.592;
    const positions = [];
    for (let course = -17; course <= 17; course++) {
        const x = -5.2 + course * pitch;
        const z = portQuayEdge(x) + 0.241;
        if (!portFieldFree(island, x, z, 0.34)) {
            continue;
        }
        const slope = (portQuayEdge(x + 0.1) - portQuayEdge(x - 0.1)) * 5;
        const length = pitch * Math.hypot(slope, 1);
        const quay = -Math.atan(slope);
        scene.local(x, 0, z, quay, 1, () => {
            box(0, 0.15, -0.366, length + 0.036, 0.603, 1.226, '#ccac85');
            if (Math.abs(course + 10) <= 1) {
                for (let step = 0; step < 5; step++) {
                    box(0, 0.424 - step * 0.117, 0.258 + step * 0.227, length + 0.023, 0.137, 0.252, '#ffe0af');
                }
                return;
            }
            box(0, 0.106, 0.252, length - 0.011, 0.244, 0.177, '#c39872');
            box(0, 0.313, 0.268, length - 0.014, 0.186, 0.149, course % 3 ? '#e4bb89' : '#deb37e');
            box(0, 0.451, 0.071, length + 0.005, 0.148, 0.557, '#f8d8a6');
            if (Math.abs(course + 10) === 2) {
                box(0, 0.254, 0.772, length, 0.428, 0.714, '#e5be8f');
                box(0, 0.179, 1.262, length, 0.309, 0.377, '#d9a876');
            }
        });
        if ([-16, -12, -8, -4, 0, 3, 8, 12, 16].includes(course)) {
            positions.push([x, z, course]);
            pole(x, 0.724, z, 0.088, 0.467, '#a66736');
            pole(x, 0.554, z, 0.136, 0.087, '#7c502d');
            pole(x, 0.909, z, 0.114, 0.083, '#f4b254');
            shape('fruit', x, 0.979, z, 0.115, 0.103, 0.115, '#fec35a');
        }
    }
    for (let index = 1; index < positions.length; index++) {
        const [startX, startZ, from] = positions[index - 1];
        const [endX, endZ, to] = positions[index];
        if (from === -12 || from === 3 || to - from > 4) {
            continue;
        }
        const yaw = Math.atan2(startZ - endZ, endX - startX);
        const distance = Math.hypot(endX - startX, endZ - startZ);
        scene.local(startX, 0.894, startZ, yaw, 1, () => {
            const width = distance / 8;
            for (let step = 0; step < 8; step++) {
                const start = -0.246 * Math.sin((step * Math.PI) / 8);
                const end = -0.246 * Math.sin(((step + 1) * Math.PI) / 8);
                const tilt = Math.atan2(end - start, width);
                shape(
                    'tube',
                    width * (step + 0.5),
                    (start + end) / 2,
                    0,
                    0.029,
                    Math.hypot(width, end - start) + 0.012,
                    0.029,
                    '#b88742',
                    0,
                    0,
                    tilt - Math.PI / 2,
                );
            }
        });
    }
}

function portPromenade(scene, island, path) {
    const stones = ['#f9ddba', '#f4d6af', '#f8dfbe', '#eacd9f', '#f5d9ac'];
    // 偶数行以半块铺砖收口。边沿向内收窄，与两侧草坡相接。
    for (let course = 0; course < 21; course++) {
        const z = 11.46 + course * 0.466;
        const extent = Math.min(10.27, Math.sqrt((z - 10.99) / 0.016));
        const tile = 0.818;
        for (let block = -13; block <= 13; block++) {
            const start = (block - 0.5 + (course % 2) * 0.5) * tile;
            const west = Math.max(-extent, start);
            const east = Math.min(extent, start + tile);
            const width = east - west;
            const x = -5.2 + (east + west) * 0.5;
            if (width < 0.021 || z > portQuayEdge(x) + 0.029 || !portFieldFree(island, x, z, width * 0.501)) {
                continue;
            }
            const seed = portNoise(x, z);
            const shade = stones[Math.floor(stones.length * seed)];
            scene.box(x, 0.186, z, width + 0.004, 0.512, 0.471, '#bc946f');
            scene.box(x, 0.447 + 0.003 * seed, z, width - 0.014, 0.054, 0.452, shade);
            path.push({x, z});
        }
    }
    portSeaWall(scene, island);
}

// 沿小径等弧长铺设踏石，主径的石块较大。每块石头避开玩家放下的作物和水面。
function portTrail(scene, island, path, nodes, width) {
    const points = nodes.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(points);
    const samples = curve.getSpacedPoints(Math.ceil(curve.getLength() / (width * 1.544)));
    for (let index = 1; index < samples.length; index++) {
        const sample = samples[index];
        const yaw = Math.atan2(sample.x - samples[index - 1].x, sample.z - samples[index - 1].z);
        const seed = portNoise(sample.x, sample.z);
        const x = sample.x + Math.cos(yaw) * (seed - 0.5) * width * 0.619;
        const z = sample.z - Math.sin(yaw) * (seed - 0.5) * width * 0.619;
        const extent = width * (0.881 + 0.216 * seed);
        if (!portFieldFree(island, x, z, extent) || portCoast(x, z, true) > 0.43 || waterDepth(x, z) > -0.59) {
            continue;
        }
        if (scene.portBanks?.some(bank => bank.contains(x, z))) {
            continue;
        }
        path.push({x, z});
        const tilt = yaw + 0.65 * (seed - 0.5);
        const stone = ['#efc585', '#ffda94', '#ecbd77'][Math.floor(seed * 3)];
        scene.shape('earthBank', x, 0.443, z, extent, 0.022, width * 0.815, '#c7945c', 0, tilt);
        scene.shape('grassLip', x, 0.455, z, extent * 0.964, 0.037, width * 0.793, stone, 0, tilt);
    }
}

function portLane(scene, island, layout) {
    const [east, south] = portHome(island);
    const path = [];
    portPromenade(scene, island, path);
    const access = [
        [east - 0.407, south + 1.25],
        [east - 0.418, south + 2.68],
        [-2.18, 4.39],
        [-2.04, 5.59],
        [-2.27, 6.99],
        [-2.51, 9.38],
        [-1.92, 11.94],
    ];
    portTrail(scene, island, path, access, 0.513);
    portTrail(
        scene,
        island,
        path,
        [
            [16.76, 1.37],
            [18.07, 0.63],
            [18.64, 0.56],
        ],
        0.374,
    );
    portTrail(
        scene,
        island,
        path,
        [
            [-9.41, -5.39],
            [-10.32, -5.74],
            [-11.91, -7.16],
        ],
        0.369,
    );
    for (const pier of layout.pieces) {
        if (pier.kind !== 'pier' || pier.z >= 16 || portConflict(island, pier)) {
            continue;
        }
        const distance = ([x, z]) => Math.hypot(x - pier.x, z - pier.z);
        const start = access.reduce((nearest, point) => (distance(point) < distance(nearest) ? point : nearest));
        portTrail(scene, island, path, [start, [pier.x, pier.z]], 0.287);
    }
    return path;
}

function portLandscaping(scene, island, layout) {
    if (!layout.shore) {
        scene.portBanks = [];
    }
    const path = layout.lane ? portLane(scene, island, layout) : [];
    if (layout.groves) {
        portWoods(scene, island, layout, path);
    }
    if (layout.flowers) {
        portGrass(scene, island, path, layout);
    }
    for (const [number, type] of Object.entries(island.ground)) {
        const [x, z] = farmPoint(Number(number));
        if (type === 'water') {
            pondReeds(scene, island.ground, Number(number), x, z);
        } else if (type === 'grove' || type === 'flowers') {
            scene.shade(x, z, 1.48, 1.15);
        }
    }
    for (const [number, cell] of Object.entries(island.cells)) {
        const [x, z] = farmPoint(Number(number));
        if (cell.type !== 'path') {
            scene.shade(x, z, 1.72, 1.25);
        }
        if (scene.bright && (cell.type === 'lamp' || cell.type === 'house')) {
            scene.shade(x, z + 0.63, 2.25, 2.24, 0.464, true);
        }
    }
}

// 果树的枝条、叶尖和果实一起绕根部旋转。相同树种成组放置时也会有不同朝向。
function portFruitTree(scene, x, z, size, base, kind) {
    const {shape, local} = scene;
    const phase = portNoise(x + 2.3, z + 7.6);
    const palettes = [
        ['#45974b', '#63b944', '#8bd956', '#acd951'],
        ['#397637', '#559831', '#7ab632', '#a9d749'],
        ['#ad5724', '#d58429', '#eaa93c', '#ffd764'],
        ['#457b55', '#609565', '#86b672', '#afce81'],
    ];
    const colors = palettes[scene.season];
    const trunk = '#9a572e';
    local(x, base, z, phase * 5.28, size, () => {
        shape('pot', 0, 0.488, 0, 0.151, 1.013, 0.141, trunk, 0, 0, -0.038);
        for (let root = 0; root < 5; root++) {
            local(0, 0, 0, root * 1.257, 1, () => {
                shape('leafCloud', 0.14, 0.085, 0, 0.156, 0.081, 0.065, trunk, 0, 0, -0.467);
                shape('pot', 0.15, 0.789, 0, 0.069, 0.52, 0.063, trunk, 0, 0, -0.631);
            });
        }
        for (let crown = 0; crown < 8; crown++) {
            const angle = 2.4 * crown;
            const reach = crown === 0 ? 0 : 0.438;
            const east = reach * Math.cos(angle);
            const south = reach * Math.sin(angle);
            const lift = crown === 0 ? 1.697 : 1.247 + 0.108 * Math.sin(angle * 2.39);
            shape('leafCloud', east, lift, south, 0.496, 0.477, 0.508, colors[crown === 0 ? 2 : 0], 0.19, angle);
            for (let leaf = 0; leaf < 9; leaf++) {
                const yaw = leaf * 2.4 + phase;
                const radius = Math.sqrt(leaf / 9);
                const dx = 0.393 * radius * Math.sin(yaw);
                const dz = 0.393 * radius * Math.cos(yaw);
                const y = lift + 0.421 - 0.209 * radius ** 2;
                const tint = scene.weather === 'snow' && leaf < 6 ? '#e4efea' : colors[1 + ((leaf + crown) % 3)];
                shape('leafCloud', east + dx, y, south + dz, 0.165, 0.126, 0.279, tint, 0.51 * radius, yaw);
            }
        }
        if (kind !== 'orchard') {
            return;
        }
        // 果实与树冠同角度、同高度，沿每簇枝叶的外缘生长。
        for (let fruit = 1; fruit <= 7; fruit++) {
            const angle = fruit * 2.4;
            const lift = 1.247 + 0.108 * Math.sin(angle * 2.39) + 0.096 * Math.sin(1.8 * fruit);
            const reach = 0.939;
            const tint = fruit % 3 ? '#f45b24' : '#ff9826';
            local(0, lift, 0, Math.PI / 2 - angle, 1, () => {
                shape('fruit', 0, 0, reach, 0.149, 0.155, 0.149, tint);
                shape('tube', 0, 0.166, reach, 0.014, 0.092, 0.014, '#68482c', 0, 0, 0.216);
                shape('leafCloud', 0.058, 0.186, reach, 0.089, 0.025, 0.052, '#50762b', 0, 0, 0.416);
            });
        }
    });
}

function portFir(scene, x, z, size, base) {
    const colors = ['#216848', '#2d7954', '#419a59', '#62a954'];
    scene.local(x, base, z, portNoise(x, z) * 5, size, () => {
        scene.shape('pot', 0, 0.315, 0, 0.129, 0.681, 0.123, '#96512b');
        for (let layer = 0; layer < 4; layer++) {
            const width = 0.603 - 0.096 * layer;
            const top = 0.936 + 0.387 * layer;
            scene.shape('cone', 0, top, 0, width * 0.86, 0.949, width * 0.86, colors[layer], 0, layer);
            for (let bough = 0; bough < 9; bough++) {
                const yaw = (bough * Math.PI * 2) / 9 + layer * 0.37;
                const reach = width * 0.61;
                const lift = top - 0.169 + 0.034 * Math.sin(bough * 2.43);
                const dx = reach * Math.sin(yaw);
                const dz = reach * Math.cos(yaw);
                const slope = 0.841 + layer * 0.089;
                const tint = scene.weather === 'snow' && bough % 3 ? '#e6f3ee' : colors[layer];
                scene.shape('leafCloud', dx, lift, dz, width * 0.359, 0.137, width * 0.793, tint, slope, yaw);
            }
        }
    });
}

function portFlowerBush(scene, x, z, size, base, petal) {
    const {shape} = scene;
    for (let leaf = 0; leaf < 10; leaf++) {
        const angle = leaf * 2.4;
        const radius = Math.sqrt(leaf / 10) * size * 0.461;
        const dx = radius * Math.sin(angle);
        const dz = radius * Math.cos(angle);
        const y = base + (0.391 - 0.023 * leaf) * size;
        const tint = leaf % 2 ? '#79b534' : '#589830';
        shape('leafCloud', x + dx, y, z + dz, 0.282 * size, 0.269 * size, 0.342 * size, tint, 0.18, angle);
        if (leaf % 2 !== 0) {
            continue;
        }
        for (let tip = 0; tip < 5; tip++) {
            const yaw = tip * 1.257;
            shape(
                'leafCloud',
                x + dx + 0.112 * size * Math.sin(yaw),
                y + 0.24 * size,
                z + dz + 0.112 * size * Math.cos(yaw),
                0.09 * size,
                0.046 * size,
                0.113 * size,
                petal,
                0.217,
                yaw,
            );
        }
        scene.orb(x + dx, y + 0.277 * size, z + dz, 0.067 * size, '#f7b839');
    }
}

function portWoods(scene, island, layout, path) {
    const stands = [
        [-21.74, 0.89, 1.29],
        [-20.86, -1.35, 0.78],
        [-22.46, 3.48, 0.81],
        [-16.41, 10.26, 0.91],
        [-16.92, 11.73, 0.73],
        [-8.49, -11.02, 0.88],
        [16.74, 9.59, 0.94],
    ];
    for (const [x, z, size] of stands) {
        if (
            !treeSite(island, x, z) ||
            valleyDepth(x, z, 0, layout) > -0.84 ||
            !portFieldFree(island, x, z, size * 0.77) ||
            scene.portBanks?.some(bank => bank.contains(x, z))
        ) {
            continue;
        }
        const distance = point => Math.hypot(x - point.x, z - point.z);
        if (path.some(point => distance(point) < 0.64)) {
            continue;
        }
        if (
            layout.pieces.some(
                piece => distance(piece) < size * 0.47 + PortLayout.catalog[piece.kind].radius * piece.size,
            )
        ) {
            continue;
        }
        scene.shade(x, z, size * 1.98, size * 1.83);
        portFruitTree(scene, x, z, size, 0.446, 'canopy');
    }
}

function portGrass(scene, island, path, layout) {
    const margins = [
        [-9.89, -10.39, 1.17],
        [-8.74, -10.14, 0.767],
        [4.67, -10.92, 1.18],
        [3.63, -10.55, 0.881],
        [14.18, -8.27, 1.14],
        [15.27, -8.06, 0.74],
        [16.06, -7.88, 0.382],
        [-17.49, 8.98, 1.21],
        [-18.21, 8.24, 0.868],
        [16.68, 3.43, 0.862],
        [16.06, 3.08, 0.693],
        [5.04, 13.46, 1.19],
        [6.12, 13.43, 0.987],
        [-15.42, -0.47, 0.682],
        [-7.86, 0.26, 1.09],
        [7.72, -3.78, 0.92],
        [9.84, 7.83, 1.06],
    ];
    for (const [index, [x, z, size]] of margins.entries()) {
        if (
            valleyDepth(x, z, 0, layout) > -0.54 ||
            !portFieldFree(island, x, z, size * 0.72) ||
            waterDepth(x, z) > -0.67 ||
            portCoast(x, z, true) > 0.41
        ) {
            continue;
        }
        if (path.some(point => Math.hypot(point.x - x, point.z - z) < 0.64)) {
            continue;
        }
        const petal = index % 4 === 1 ? '#ffcf43' : '#fff9d6';
        portFlowerBush(scene, x, z, size, 0.443, petal);
    }
}

function pondReeds(scene, ground, index, x, z) {
    const edge = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
    ];
    for (const [dx, dz] of edge) {
        const next = index + dz * 32 + dx;
        if (ground[next] === 'water' && Math.abs(x + dx) < 16) {
            continue;
        }
        const seed = portNoise(index, dx + dz * 5);
        const east = x + dx * 0.397 + dz * (seed - 0.5) * 0.61;
        const south = z + dz * 0.397 + dx * (seed - 0.5) * 0.61;
        scene.shape('rock', east, 0.338, south, 0.154 + seed * 0.102, 0.119, 0.176, '#8c9a80', 0, seed * 5);
        scene.shape('rock', east + 0.146, 0.344, south + 0.115, 0.1, 0.092, 0.08, '#bbb596');
        if (seed < 0.42) {
            continue;
        }
        for (let leaf = -2; leaf <= 2; leaf++) {
            const offset = leaf * 0.057;
            const height = 0.385 + 0.18 * portNoise(index, leaf);
            scene.shape(
                'boulder',
                east + offset,
                0.499,
                south + offset,
                0.038,
                0.22,
                0.038,
                '#7eaa39',
                0.23,
                0,
                -leaf * 0.28,
            );
            scene.pole(east + offset, 0.321 + height * 0.5, south, 0.014, height, '#839240');
            if (leaf % 2) {
                scene.pole(east + offset, 0.31 + height, south, 0.027, 0.153, '#aa5c27');
            }
        }
    }
}

// 屋脊两端圆收，檐口稍稍上翘。瓦片顺着坡度逐行压在下一行上。
function portFarmhouse(scene) {
    harborModel(scene, 'home');
    scene.smokeOutlet?.(-0.381, 1.636, -0.185);
    scene.glow(-0.161, 0.454, 0.663, 1.77);
}

// 在真实格位上按周边净空缩放主宅，玩家紧挨房屋另放作物或建筑时让出相邻格。
function portHomeScale(island, index) {
    let scale = 2.77;
    const row = Math.floor(index / 32);
    const column = index % 32;
    for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
            if ((dx === 0 && dy === 0) || column + dx < 0 || column + dx > 31 || row + dy < 0 || row + dy > 31) {
                continue;
            }
            const near = index + dy * 32 + dx;
            const type = island.cells[near]?.type;
            if ((!type || type === 'path') && !island.ground?.[near]) {
                continue;
            }
            const distance = Math.max(Math.abs(dx), Math.abs(dy));
            scale = Math.min(scale, distance === 1 ? 0.97 : 2.51);
        }
    }
    return scale;
}

function portFixture(scene, island, index, cell, x, z) {
    const {local, box, shape} = scene;
    switch (cell.type) {
        case 'mill': {
            const running = cell.due > Date.now();
            local(x, 0.446, z, 0, 0.49, () => portWindhouse(scene));
            if (scene.preview) {
                for (const [dx, radius] of [
                    [0, 0.17],
                    [0.28, 0.11],
                ]) {
                    shape('tube', x + dx, 1.5, z + 0.48, radius, 0.05, radius, portPaint.honey, Math.PI / 2);
                }
            } else {
                scene.millDrive(x, 1.5, z + 0.48, running);
            }
            return true;
        }
        case 'house': {
            const scale = portHomeScale(island, index);
            scene.smokeOutlet = (dx, dy, dz) =>
                scene.buildingSmoke.push([x + dx * scale, 0.45 + dy * scale, z + dz * scale]);
            local(x, 0.448, z, 0, scale, () => portFarmhouse(scene));
            scene.smokeOutlet = null;
            return true;
        }
        case 'lamp':
            local(x, 0.448, z, 0, 1, () => portStreetLamp(scene));
            return true;
        case 'path':
            box(x, 0.458, z, 0.999, 0.035, 0.999, '#b19068');
            for (let tile = 0; tile < 4; tile++) {
                const tint = portNoise(index, tile) > 0.52 ? '#dcb680' : '#e7c893';
                box(
                    x + ((tile % 2) - 0.5) * 0.5,
                    0.488,
                    z + (Math.floor(tile / 2) - 0.5) * 0.5,
                    0.485,
                    0.045,
                    0.483,
                    tint,
                );
            }
            return true;
        case 'fence':
            local(x, 0.448, z, 0, 1, () => portRail(scene, island, index));
            return true;
        case 'glass':
            local(x, 0.448, z, 0, 1, () => gardenGlass(scene));
            return true;
        case 'coop':
            local(x, 0.448, z, 0, 1, () => chickenYard(scene));
            return true;
        case 'beacon':
            for (let row = 0; row < 5; row++) {
                const width = 0.469 - row * 0.044;
                shape('pot', x, 0.675 + 0.446 * row, z, width, 0.459, width, row % 2 ? '#d84834' : '#fff2ce');
            }
            scene.pole(x, 2.72, z, 0.535, 0.104, portPaint.ink);
            for (let bar = 0; bar < 10; bar++) {
                const angle = bar * 0.6283;
                scene.pole(
                    x + 0.434 * Math.sin(angle),
                    2.851,
                    z + 0.434 * Math.cos(angle),
                    0.016,
                    0.234,
                    portPaint.ink,
                );
            }
            scene.pole(x, 2.964, z, 0.28, 0.42, scene.bright ? '#ffe999' : '#85bcba');
            shape('cone', x, 3.32, z, 0.46, 0.402, 0.46, portPaint.red);
            scene.glow(x, 3, z, 2.7);
            if (scene.night) {
                scene.water.uniforms.beacon.value.set(x, nearWater(x, z > 0 ? 1 : -1));
            }
            return true;
        default:
            return false;
    }
}

function portRail(scene, island, index) {
    const {box} = scene;
    const neighbors = [-1, 1, -32, 32].filter(
        delta => island.cells[index + delta]?.type === 'fence' && Math.abs(((index + delta) % 32) - (index % 32)) <= 1,
    );
    if (!neighbors.length) {
        neighbors.push(-1, 1);
    }
    box(0, 0.24, 0, 0.084, 0.48, 0.084, portPaint.milk);
    for (const delta of neighbors) {
        const along = Math.abs(delta) > 1;
        const offset = Math.sign(delta) * 0.25;
        for (const height of [0.169, 0.333]) {
            box(
                along ? 0 : offset,
                height,
                along ? offset : 0,
                along ? 0.052 : 0.501,
                0.055,
                along ? 0.501 : 0.052,
                '#d4a36a',
            );
        }
        box(along ? 0 : offset, 0.206, along ? offset : 0, 0.067, 0.412, 0.067, portPaint.milk);
    }
}

function gardenGlass(scene) {
    const {box} = scene;
    box(0, 0.316, 0, 0.906, 0.57, 0.921, '#70b9b7');
    box(0, 0.084, 0, 0.954, 0.167, 0.963, '#a4533a');
    for (const side of [-1, 1]) {
        box(side * 0.241, 0.737, 0, 0.581, 0.072, 1, '#bfede1', 0, 0, -side * 0.52);
        for (const beam of [-0.456, 0, 0.456]) {
            box(beam, 0.41, side * 0.459, 0.041, 0.571, 0.049, portPaint.milk);
            box(side * 0.458, 0.41, beam, 0.041, 0.571, 0.049, portPaint.milk);
            box(side * 0.241, 0.784, beam, 0.606, 0.038, 0.041, portPaint.milk, 0, 0, -side * 0.52);
        }
    }
    box(0, 0.919, 0, 0.062, 0.067, 1.04, portPaint.milk);
    for (let leaf = 0; leaf < 5; leaf++) {
        scene.orb(-0.331 + leaf * 0.162, 0.203, 0.487, 0.065, leaf % 2 ? '#5a9c4a' : '#98be4c');
    }
}

function chickenYard(scene) {
    const {box, shape, orb} = scene;
    box(-0.081, 0.32, -0.153, 0.707, 0.532, 0.512, '#d49654');
    box(-0.081, 0.241, 0.104, 0.27, 0.376, 0.021, portPaint.beam);
    for (const sign of [-1, 1]) {
        box(-0.081 + sign * 0.2, 0.633, -0.135, 0.47, 0.07, 0.72, '#416b87', 0, 0, -sign * 0.458);
        box(-0.081 + sign * 0.314, 0.287, 0.103, 0.039, 0.576, 0.059, portPaint.milk);
    }
    box(-0.081, 0.083, 0.264, 0.251, 0.047, 0.36, '#9d6035', 0.345);
    shape('round', 0.247, 0.192, 0.268, 0.169, 0.17, 0.182, '#fff4cf');
    orb(0.246, 0.371, 0.337, 0.109, '#fff3d4');
    orb(0.245, 0.48, 0.321, 0.056, portPaint.red);
    box(0.245, 0.363, 0.456, 0.075, 0.046, 0.083, '#ff9c28');
    orb(0.299, 0.394, 0.416, 0.021, portPaint.ink);
    orb(0.192, 0.394, 0.416, 0.021, portPaint.ink);
}

// 草缘、上下两层泥岩沿用同一条起伏的轮廓，缩放后不会在边沿露出缝隙。
// 各圈共享顶点法线。纵向沟纹只影响土层的外缘，草皮与顶面保持柔和的轮廓。
function portLedgeGeometry(profile, lobes, earth = false) {
    const positions = [];
    const triangles = [];
    const count = earth ? 80 : 40;
    for (const [layer, [radius, height]] of profile.entries()) {
        for (let side = 0; side < count; side++) {
            const angle = (side * Math.PI * 2) / count;
            const ripple =
                1 +
                lobes *
                    (0.056 * Math.sin(angle * 3 + 0.5) +
                        0.032 * Math.cos(angle * 5 - 0.3) +
                        0.022 * Math.sin(angle * 8));
            const groove = earth ? 0.016 * Math.cos(angle * 16 + Math.sin(angle * 5) + height * 0.31) : 0;
            const distance = radius * (ripple + groove);
            positions.push(distance * Math.sin(angle), height, distance * Math.cos(angle));
            if (layer === 0) {
                continue;
            }
            const left = (layer - 1) * count + side;
            const right = (layer - 1) * count + ((side + 1) % count);
            triangles.push(left, right, left + count, right, right + count, left + count);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(triangles);
    geometry.computeVertexNormals();
    return geometry;
}

function portCliffGeometries() {
    return {
        earthBank: portLedgeGeometry(
            [
                [0, 0],
                [0.87, 0],
                [0.948, 0.023],
                [0.996, 0.139],
                [1, 0.276],
                [0.966, 0.853],
                [0.918, 0.96],
                [0.789, 1],
                [0, 1],
            ],
            1,
            true,
        ),
        grassLip: portLedgeGeometry(
            [
                [0, 0],
                [0.86, 0],
                [0.953, 0.044],
                [0.997, 0.25],
                [1, 0.463],
                [0.967, 0.741],
                [0.891, 0.941],
                [0.76, 1],
                [0.51, 1],
                [0, 1],
            ],
            1,
        ),
        leafCloud: new THREE.SphereGeometry(1, 10, 8),
        fruit: new THREE.SphereGeometry(1, 16, 10),
        towerStone: new THREE.CylinderGeometry(0.859, 1, 1, 32),
        roofTile: portLedgeGeometry(
            [
                [0, -0.5],
                [0.81, -0.5],
                [0.94, -0.39],
                [1, -0.11],
                [0.92, 0.28],
                [0.71, 0.46],
                [0, 0.5],
            ],
            0,
        ),
    };
}

function portGrassBank(scene, x, z, width, depth, height, yaw, base = 0) {
    const {shape} = scene;
    const frost = scene.weather === 'snow';
    const top = ['#95cb48', '#91c443', '#b3b54c', '#94b674'][scene.season];
    const courses = Math.max(1, Math.round(height / 0.69));
    const stoneHeight = height / courses;
    for (let row = 0; row < courses; row++) {
        const taper = 1 - (0.036 * row) / courses;
        const color = ['#c88345', '#e69e53', '#edaa66'][Math.floor((row * 3) / courses)];
        shape(
            'earthBank',
            x,
            base + stoneHeight * row,
            z,
            width * taper,
            stoneHeight + 0.022,
            depth * taper,
            color,
            0,
            yaw,
        );
    }
    const grass = Math.min(0.501, height * 0.427);
    const cap = width > 1.3 ? 0.978 : 0.992;
    shape('grassLip', x, base + height - grass * 0.48, z, width * cap, grass, depth * cap, top, 0, yaw);
    if (frost) {
        shape(
            'grassLip',
            x,
            base + height - grass * 0.11,
            z,
            width * cap * 0.98,
            grass * 0.81,
            depth * cap * 0.98,
            '#edf6ef',
            0,
            yaw,
        );
    }
    return base + height + grass * (frost ? 0.7 : 0.52);
}

function portRidge(scene) {
    const meadow = portGrassBank(scene, 0, 0, 1.697, 0.939, 0.42, 0.087, -0.09);
    const crown = portGrassBank(scene, -0.411, -0.054, 0.889, 0.741, 0.397, -0.27, meadow - 0.041);
    const east = portGrassBank(scene, 0.857, -0.208, 0.729, 0.629, 0.245, 0.201, meadow - 0.03);
    scene.local(-0.41, crown, -0.012, 0.19, 0.667, () => harborModel(scene, 'magnolia'));
    portFir(scene, 0.89, -0.279, 0.37, east);
    portFlowerBush(scene, 0.177, 0.228, 0.285, crown, '#ff9a9f');
    portFlowerBush(scene, -1.23, 0.339, 0.291, meadow, '#fff5ba');
}

// 详情、移位和建造栏沿用岛上的造型。独立复制网格资源供预览窗口释放。
function portBuildingPreview(scene, type) {
    if (!['house', 'lamp', 'fence', 'path', 'glass', 'beacon', 'coop', 'pine', 'tree', 'mill'].includes(type)) {
        return null;
    }
    const preview = {...scene, preview: true, night: false, bright: false, buildingSmoke: [], glow() {}};
    const body = scene.portGroup(() => {
        if (!regionBuilding(preview, {cells: {}}, 0, {type}, 0, 0)) {
            drawBuilding(preview, {type}, 0, 0);
        }
    });
    body.removeFromParent();
    for (const mesh of body.children) {
        mesh.material = mesh.material.clone();
        mesh.geometry = mesh.geometry.clone();
    }
    const bounds = new THREE.Box3().setFromObject(body);
    const center = bounds.getCenter(new THREE.Vector3());
    body.position.set(-center.x, -bounds.min.y, -center.z);
    const root = new THREE.Group();
    root.add(body);
    root.userData.span = bounds.getSize(new THREE.Vector3());
    return root;
}

function portCropSoil(scene, x, z) {
    scene.box(x, 0.47, z, 0.989, 0.081, 0.989, '#835232');
    for (let bed = -2; bed <= 2; bed++) {
        const offset = x + bed * 0.188;
        scene.shape('rock', offset, 0.498, z, 0.119, 0.036, 0.486, bed % 2 ? '#a3683f' : '#b17248');
        const seed = portNoise(offset, z);
        scene.shape('boulder', offset, 0.523, z + 0.876 * (seed - 0.5), 0.062, 0.027, 0.05, '#ba825c', 0, seed);
        if (Math.abs(bed) === 2) {
            scene.box(offset, 0.527, z + 0.24, 0.09, 0.011, 0.019, '#e6b274', 0, seed * 3);
        }
    }
}
