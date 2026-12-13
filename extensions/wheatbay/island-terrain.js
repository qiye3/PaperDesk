// 水格共边处不留岸，斜对角的干地仍保留。地面和水纹共用同一个离岸距离。
function pondDepth(ground, x, z) {
    const side = IslandFarm.side;
    const column = Math.floor(x + side / 2);
    const row = Math.floor(z + side / 2);
    function wet(dx, dz) {
        const horizontal = column + dx;
        if (horizontal < 0 || horizontal >= side) {
            return false;
        }
        return ground[(row + dz) * side + horizontal] === 'water';
    }
    if (!wet(0, 0)) {
        return 0;
    }
    const east = x + side / 2 - column - 0.5;
    const south = z + side / 2 - row - 0.5;
    const dx = east > 0 ? 1 : -1;
    const dz = south > 0 ? 1 : -1;
    const width = 0.5 - Math.abs(east);
    const height = 0.5 - Math.abs(south);
    const horizontal = wet(dx, 0);
    const vertical = wet(0, dz);
    if (!horizontal && !vertical) {
        return 0.5 - Math.hypot(east, south);
    }
    let depth = Math.min(horizontal ? 1 : width, vertical ? 1 : height);
    if (!wet(dx, dz)) {
        depth = Math.min(depth, Math.hypot(width, height));
    }
    return depth;
}

// 海岸网格在三座岛之间复用。只在水格发生变化时更新内陆高度和水纹贴图。
function shapePonds(terrain, ground) {
    const water = Object.keys(ground).filter((key) => ground[key] === 'water');
    const signature = water.join(',');
    if (terrain.ponds === signature) {
        return;
    }
    terrain.ponds = signature;
    const {floor, dist} = terrain;
    const {position, color} = floor.attributes;
    for (const [index, y, red, green, blue] of terrain.banks || []) {
        position.setY(index, y);
        color.setXYZ(index, red, green, blue);
    }
    const banks = [];
    const sand = new THREE.Color('#e5c779');
    for (let index = 0; index < position.count; index++) {
        const x = position.getX(index);
        const z = position.getZ(index);
        if (Math.max(Math.abs(x), Math.abs(z)) >= IslandFarm.side / 2) {
            continue;
        }
        const depth = pondDepth(ground, x, z);
        if (depth <= 0) {
            continue;
        }
        banks.push([index, position.getY(index), color.getX(index), color.getY(index), color.getZ(index)]);
        position.setY(index, 0.445 - Math.min(0.45, depth * 1.66));
        color.setXYZ(index, sand.r, sand.g, sand.b);
    }
    terrain.banks = banks;
    position.needsUpdate = true;
    color.needsUpdate = true;
    floor.computeVertexNormals();
    const {data, width} = dist.image;
    const density = 4;
    const edge = IslandFarm.side * density / 2;
    for (let row = -edge; row < edge; row++) {
        for (let col = -edge; col < edge; col++) {
            const depth = pondDepth(ground, (col + 0.5) / density, (row + 0.5) / density);
            const offset = (row + width / 2) * width + col + width / 2;
            data[offset] = Math.round(Math.max(0, Math.min(0.42, depth * 0.55)) * 255);
        }
    }
    dist.needsUpdate = true;
}

function drawGround(scene, ground) {
    // 内陆水位略低于草地，让浅俯角也看得见一格宽的水道。
    const level = 0.266;
    if (Object.values(ground).includes('water')) {
        const floor = new THREE.PlaneGeometry(IslandFarm.side, IslandFarm.side);
        floor.rotateX(-Math.PI / 2);
        const pond = new THREE.Mesh(floor, scene.water);
        pond.position.y = level;
        scene.world.add(pond);
    }
    for (const [key, type] of Object.entries(ground)) {
        const [x, z] = farmPoint(Number(key));
        switch (type) {
            case 'water':
                if (Number(key) % 5 === 0) {
                    scene.pole(x, level + 0.024, z, 0.19, 0.035, '#6fb453');
                    scene.pole(x + 0.145, level + 0.022, z - 0.165, 0.12, 0.032, '#97c858');
                    for (let i = 0; i < 5; i++) {
                        const angle = 2 * Math.PI * i / 5;
                        scene.shape('rock', x + Math.sin(angle) * 0.073, level + 0.084, z + Math.cos(angle) * 0.073,
                            0.055, 0.057, 0.078, i % 2 ? '#ff9eb8' : '#ffe5e2', 0.36, angle);
                    }
                    scene.orb(x, level + 0.12, z, 0.048, '#ffcf49');
                }
                break;
            case 'grove':
                scene.pine(x, z, 1.12);
                scene.pine(x + 0.28, z + 0.25, 0.57);
                break;
            case 'flowers':
                scene.flowers(x, z, 0.79);
                break;
            case 'sand':
                scene.box(x, 0.45, z, 1, 0.035, 1, '#f2d28e');
                break;
            case 'gravel':
                scene.box(x, 0.45, z, 1, 0.035, 1, '#b8af98');
                for (let i = 0; i < 7; i++) {
                    const angle = i * 2.4;
                    const radius = i ? 0.3 : 0;
                    scene.shape('rock', x + Math.sin(angle) * radius, 0.47, z + Math.cos(angle) * radius,
                        0.16, 0.049, 0.13, i % 2 ? '#d7d2bd' : '#f5e7d3', 0, angle);
                }
                break;
        }
    }
}
