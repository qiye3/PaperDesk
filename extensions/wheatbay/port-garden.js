// 玩家摆放、周边林地和图鉴共用 Blender 母件。配色随所在岛和季节变化。
const portFoliage = [
    ['#417e3a', '#62a83c', '#93cc47', '#bcdf5b'],
    ['#174f3a', '#28753b', '#479539', '#90bd48'],
    ['#9d4d29', '#cc7028', '#e69630', '#ffcc51'],
    ['#3a7157', '#5c905e', '#87ad70', '#b2ce8a'],
];

function portPine(scene,x,z,size,base=.446) {
    const scale = scene.region===0 ? size*.946 : size;
    const cool = portNoise(x,z) > .56;
    const tint = cool ? {'fir.0':'#174e4b','fir.1':'#276758','fir.2':'#408468','fir.3':'#66a076'} : {};
    harborModel(scene,'grove_cedar',0,tint,[x,base,z,scale,scale,scale,0,portNoise(x,z)*5]);
}

function portTree(scene,x,z,size,base=.446,kind='oak') {
    if (kind === 'orchard') return harborModel(scene,'tree',0,{},[x,base,z,size,size,size]);
    const slender = kind==='birch';
    // 树位跟随建造和移动，消雪后原树种自动恢复。果树不换冠。
    const seasonal = !scene.preview && scene.region !== 3 && !slender;
    const specimen = seasonal && (scene.season === 0 ? 'spring_bough' : scene.season === 3 ? 'winter_bough' : null);
    if (specimen) {
        harborModel(scene,specimen,0,{},[x,base,z,size,size,size,0,portNoise(x,z)*4.51]);
        return;
    }
    const palette = scene.season === 2 && portNoise(x,z) > .53 ?
        ['#903129','#c74b25','#ed7832','#ffb342'] : portFoliage[scene.season];
    const tint = slender && scene.season < 2 ? {} : Object.fromEntries(palette.map((value,i)=>['foliage.'+i,value]));
    harborModel(scene,slender?'grove_birch':'grove_oak',0,tint,[x,base,z,size,size,size,0,portNoise(x+2.3,z+7.6)*5.28]);
}

function portFlowers(scene,x,z,size) {
    harborModel(scene,'grove_flowerbed',0,{},[x,.445,z,size,.96,size,0,portNoise(x,z)*6.28]);
}

function portPlanting(scene,kind) {
    if (kind==='peak') return portRidge(scene);
    harborModel(scene,'grove_'+kind);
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
        const flight=Math.abs(course+10);
        const id = flight<=1?'grove_stairs':flight===2?'grove_corner':'grove_wall';
        const color = course%3 || flight<=1 ? {} : {quayStone:'#deb37e'};
        harborModel(scene,id,0,color,[x,0,z,length,1,1,0,quay]);
        if ([-16, -12, -8, -4, 0, 3, 8, 12, 16].includes(course)) {
            positions.push([x, z, course]);
            harborModel(scene,'grove_post',0,{},[x,.49,z]);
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
        harborModel(scene,'grove_link',0,{},[startX,.894,startZ,distance,1,1,0,yaw]);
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
            harborModel(scene,'grove_paver',0,{tile:shade},[x,.003*seed,z,width,1,1]);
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
        harborModel(scene,'grove_step',0,{tile:stone},[x,.443,z,extent,1,width*.81,0,tilt]);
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

function portFlowerBush(scene,x,z,size,base,petal) {
    harborModel(scene,'grove_bush',0,{petal},[x,base,z,size,size,size,0,portNoise(x,z)*5.17]);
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
        portTree(scene, x, z, size);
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
        const width = .867+seed*.216;
        harborModel(scene,seed<.42?'grove_pebbles':'grove_reeds',0,{},[east,.307,south,width,.873,width,0,seed*5]);
    }
}

// 屋脊两端圆收，檐口稍稍上翘。瓦片顺着坡度逐行压在下一行上。
function portFarmhouse(scene) {
    harborModel(scene, 'home');
    scene.smokeOutlet?.(-0.381, 1.636, -0.185);
    scene.glow(-0.161, 0.454, 0.663, scene.season === 3 ? 2.28 : 1.77);
    if (scene.night && scene.season === 3 && !scene.preview) {
        scene.glow(.317,.35,.49,1.13);
        scene.glow(0,.936,.49,.93);
    }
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

// 这些设施共用 Blender 网格。秋千的绳与座板单独绕横梁转动，缩略图保持静止。
function productionBuilding(scene, cell, x, z) {
    const type = cell.type;
    if (!Object.hasOwn(IslandFarm.costs, type) || !Object.hasOwn(harborFiles, type)) return false;
    const growing = type === 'citrus' && cell.due > Date.now();
    harborModel(scene, type, 0, growing ? {growing} : {}, [x, .462, z]);
    if (type === 'swing') {
        if (scene.preview || reducedMotion.matches) {
            scene.local(x, .7, z, 0, 1, () => harborModel(scene, 'swing_seat'));
        } else {
            const seat = scene.portGroup(() => {
                scene.local(0, -.572, 0, 0, 1, () => harborModel(scene, 'swing_seat'));
            });
            seat.position.set(x, 1.272, z);
            scene.clock.push(time => {
                seat.rotation.x = Math.sin(time * 2.08 + x + z) * .19;
            });
        }
    }
    if (type === 'pavilion' && !scene.preview && scene.bright) scene.glow(x, 1.12, z, .86);
    return true;
}

function portFixture(scene, island, index, cell, x, z) {
    if (cell.upgraded) {
        const model = {mill: 'sacks', coop: 'nest', glass: 'tank'}[cell.type] || 'crate';
        const east = cell.type === 'mill' ? -.372 : .345;
        const front = cell.type === 'mill' ? .462 : .438;
        harborModel(scene, model, 0, {}, [x + east, .479, z + front, 1, 1, 1, 0, -.07]);
    }
    if (productionBuilding(scene, cell, x, z)) return true;
    if (cell.type !== 'house') return valleyFarm(scene, island, index, cell, x, z);
    const scale = portHomeScale(island, index);
    scene.porchScale = scale;
    scene.smokeOutlet = (dx, dy, dz) =>
        scene.buildingSmoke.push([x + dx * scale, 0.45 + dy * scale, z + dz * scale]);
    scene.local(x, 0.448, z, 0, scale, () => portFarmhouse(scene));
    scene.smokeOutlet = null;
    return true;
}

// 岩层和草缘的轮廓由同一条曲线生成，按地形高度分层，玩家仍可移动或撤去整座岸坡。
function portCliffGeometries() {
    const source = {geos: {}};
    return {
        earthBank:harborGeometry(source,'grove_bank',true),
        grassLip:harborGeometry(source,'grove_lip',true),
    };
}

function portGrassBank(scene, x, z, width, depth, height, yaw, base = 0) {
    const {shape} = scene;
    const frost = scene.season === 3;
    const top = ['#9dd864', '#599b3d', '#e0a439', '#9dbda5'][scene.season];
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
    portPine(scene, 0.89, -0.279, 0.438, east);
    portFlowerBush(scene, 0.177, 0.228, 0.285, crown, '#ff9a9f');
    portFlowerBush(scene, -1.23, 0.339, 0.291, meadow, '#fff5ba');
}

// 只复制预览需要单独释放的资源，Blender 几何由岛屿缓存统一管理。
function portBuildingPreview(scene, type, upgraded = false) {
    const crop = Object.hasOwn(IslandItems.crops, type);
    if (!crop && !Object.hasOwn(IslandItems.objects, type)) {
        return null;
    }
    const preview = {...scene, preview: true, night: false, bright: false, buildingSmoke: [], glow() {}};
    const body = scene.portGroup(() => {
        if (!regionBuilding(preview, {cells: {}}, 0, {type, crop, upgraded}, 0, 0)) {
            drawBuilding(preview, {type}, 0, 0);
        }
    });
    body.removeFromParent();
    for (const mesh of body.children) {
        mesh.material = mesh.material.clone();
        if (!harborMeta.has(mesh.geometry)) mesh.geometry = mesh.geometry.clone();
    }
    const bounds = new THREE.Box3().setFromObject(body);
    const center = bounds.getCenter(new THREE.Vector3());
    body.position.set(-center.x, -bounds.min.y, -center.z);
    const root = new THREE.Group();
    root.add(body);
    root.userData.span = bounds.getSize(new THREE.Vector3());
    return root;
}
