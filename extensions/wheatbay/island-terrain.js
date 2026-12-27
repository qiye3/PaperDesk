// 预览四季时只换顶点色。地形、法线和水面遮罩保留到实际改变水陆布局时重算。
function islandSurface(region, season, snowy) {
    const previous = islandTerrains[region];
    if (previous && previous.season === season && previous.snowy === snowy) {
        return previous;
    }
    const surface = previous ? {...previous, season, snowy} : islandBase(region, season, snowy);
    tintIslandSurface(surface, region);
    islandTerrains[region] = surface;
    return surface;
}

function tintIslandSurface(surface, region) {
    const {floor, coast, season, snowy, sand} = surface;
    const {color, position} = floor.attributes;
    const tint = new THREE.Color();
    const ground = seasonMeadow(region, season, snowy);
    for (let i = 0; i < color.count; i++) {
        const at = 8 + 6*i;
        tint.setRGB(coast[at+2] / 220, coast[at+3] / 220, coast[at+4] / 220);
        const stripe = coast[at+5];
        if (stripe) {
            ground(tint, position.getX(i), position.getZ(i), (stripe-1)/254);
        }
        tint.toArray(color.array, i*3);
    }
    // 水位不变时仍要更新岸下草色，保证次日撤销地形能还原到新季节。
    for (const bank of surface.banks || []) {
        const index = bank[0];
        bank[2] = color.getX(index);
        bank[3] = color.getY(index);
        bank[4] = color.getZ(index);
        if (bank[5]) {
            color.setXYZ(index, sand.r, sand.g, sand.b);
        }
    }
    color.needsUpdate = true;
}

// Blender 基底固定顶点顺序，经营布局和四季只改高度与顶点色。每座岛首次访问时才解码。
function islandBase(region, season, snowy) {
    const [offset, length] = coastFiles[region];
    const bytes = new Uint8Array(harborBytes, offset, length);
    const info = new DataView(harborBytes, offset, length);
    const width = info.getUint16(0, true),
        rows = info.getUint16(2, true);
    const count = (width + 1) * (rows + 1);
    const positions = new Float32Array(3 * count);
    const colors = new Float32Array(3 * count);
    const indices = new Uint32Array(6 * width * rows);
    let face = 0;
    for (let i = 0; i < count; i++) {
        const col = i % (width + 1),
            row = Math.floor(i / (width + 1)),
            at = 8 + i * 6;
        const x = (col * 56) / width - 28,
            z = (row * 50) / rows - 25;
        positions[i * 3] = x;
        positions[i * 3 + 1] = info.getInt16(at, true) / 32000;
        positions[i * 3 + 2] = z;
        if (row < rows && col < width) {
            indices[face++] = i;
            indices[face++] = i + width + 1;
            indices[face++] = i + 1;
            indices[face++] = i + width + 1;
            indices[face++] = i + width + 2;
            indices[face++] = i + 1;
        }
    }
    const floor = new THREE.BufferGeometry();
    floor.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    floor.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    floor.setIndex(new THREE.BufferAttribute(indices, 1));
    const start = 8 + 6 * count;
    const originalMask = bytes.subarray(start, start + 65536);
    const dist = new THREE.DataTexture(originalMask.slice(), 256, 256, THREE.RedFormat);
    dist.magFilter = dist.minFilter = THREE.LinearFilter;
    const channel = region === 3 ? null : bytes.subarray(start + 65536);
    const sand = new THREE.Color(region === 1 ? '#c7cfb4' : '#f1cf94');
    return {floor, dist, seed: info.getUint32(4, true), channel, season, snowy, originalMask, width, rows,
        coast: bytes, sand};
}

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

// 规则网格每个三角形的水平边长恒定。直接累加两条坡向，省去逐面读取九个坐标和向量运算。
function islandNormals({floor, width, rows}) {
    const position = floor.attributes.position;
    if (!floor.attributes.normal)
        floor.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(position.array.length), 3));
    const height = position.array,
        normal = floor.attributes.normal.array;
    const stride = (width + 1) * 3;
    const east = width / 56,
        south = rows / 50;
    normal.fill(0);
    function add(i, x, z) {
        normal[i] += x;
        normal[i + 1]++;
        normal[i + 2] += z;
    }
    for (let y = 0; y < rows; y++) {
        const end = y * stride + width * 3;
        for (let a = y * stride; a < end; a += 3) {
            const b = a + stride,
                c = a + 3,
                d = b + 3;
            const x1 = (height[a + 1] - height[c + 1]) * east;
            const z1 = (height[a + 1] - height[b + 1]) * south;
            const x2 = (height[b + 1] - height[d + 1]) * east;
            const z2 = (height[c + 1] - height[d + 1]) * south;
            add(a, x1, z1);
            add(b, x1, z1);
            add(c, x1, z1);
            add(b, x2, z2);
            add(d, x2, z2);
            add(c, x2, z2);
        }
    }
    for (let i = 0; i < normal.length; i += 3) {
        const x = normal[i],
            y = normal[i + 1],
            z = normal[i + 2];
        const strength = 1 / Math.sqrt(x * x + y * y + z * z);
        normal[i] = x * strength;
        normal[i + 1] = y * strength;
        normal[i + 2] = z * strength;
    }
    floor.attributes.normal.needsUpdate = true;
}

// 自然河湖只改变空地表面。原有水格并入水系，其余经营格、地形和收藏优先。
function shapePonds(terrain, island, region, layout) {
    const {ground, cells} = island;
    const signature = JSON.stringify([ground, Object.keys(cells), layout?.river, layout?.lake]);
    if (terrain.ponds === signature) return;
    terrain.ponds = signature;
    const {floor, dist} = terrain;
    const {position, color} = floor.attributes;
    terrain.originalMask ??= dist.image.data.slice();
    dist.image.data.set(terrain.originalMask);
    for (const [i, y, r, g, b] of terrain.banks || []) {
        position.setY(i, y);
        color.setXYZ(i, r, g, b);
    }
    const banks = [];
    const {sand} = terrain;
    const channel = layout?.river && layout.lake && terrain.channel;
    const natural = region !== 3 && (layout?.river || layout?.lake);
    const ponds = Object.values(ground).includes('water');
    // 只在水格内计算共边和内角。沿河向外扩两格记录建筑，避免每个岸点逐一检查空格。
    const waterCells = new Uint8Array(1024);
    const nearBuildings = new Uint8Array(36 * 36);
    const occupied = new Uint8Array(1024);
    for (const key of Object.keys(cells)) occupied[key] = 1;
    for (const [key, type] of Object.entries(ground)) {
        if (type === 'water') waterCells[key] = 1;
        else occupied[key] = 1;
    }
    for (let i = 0; i < occupied.length; i++) {
        if (!occupied[i]) continue;
        const start = (i >>> 5) * 36 + (i % 32);
        for (let offset = 0; offset < 180; offset += 36) nearBuildings.fill(1, start + offset, start + offset + 5);
    }
    function wet(x, z, sample) {
        let depth = channel ? (channel[sample] - 1) / 88 - 0.56 : natural ? valleyDepth(x, z, region, layout) : -20;
        if (ponds && Math.abs(x) < 16 && Math.abs(z) < 16 && waterCells[Math.floor(z + 16) * 32 + Math.floor(x + 16)]) {
            const manual = pondDepth(ground, x, z);
            if (manual > 0) depth = Math.max(depth, manual * 2.74 - 0.138);
        }
        if (
            depth < -0.54 ||
            Math.abs(x) >= 18 ||
            Math.abs(z) >= 18 ||
            !nearBuildings[Math.floor(x + 18) + 36 * Math.floor(z + 18)]
        )
            return depth;
        for (let j = Math.max(0, Math.floor(z + 14.6)); j <= Math.min(31, z + 17.4); j++) {
            for (let i = Math.max(0, Math.floor(x + 14.6)); i <= Math.min(31, x + 17.4); i++) {
                const key = j * 32 + i;
                if (!occupied[key]) continue;
                const dx = Math.max(0, Math.abs(x - i + 15.5) - 0.48),
                    dz = Math.max(0, Math.abs(z - j + 15.5) - 0.48);
                depth = Math.min(depth, Math.hypot(dx, dz) - 0.546);
            }
        }
        return depth;
    }
    for (let i = 0; i < position.count; i++) {
        if (!ponds && !natural) break;
        if (!ponds && channel && !channel[i]) continue;
        const d = wet(position.getX(i), position.getZ(i), i);
        if (d <= -0.54) continue;
        const y = position.getY(i);
        const sandy = d > -.39;
        banks.push([i, y, color.getX(i), color.getY(i), color.getZ(i), sandy]);
        position.setY(
            i,
            Math.min(
                y,
                0.445 -
                    0.232 * THREE.MathUtils.smoothstep(d, -0.54, -0.19) -
                    0.64 * THREE.MathUtils.smoothstep(d, -0.12, 0.29),
            ),
        );
        if (sandy) {
            color.setXYZ(i, sand.r, sand.g, sand.b);
        }
    }
    terrain.banks = banks;
    position.needsUpdate = color.needsUpdate = true;
    islandNormals(terrain);
    const {data, width} = dist.image;
    for (let i = 0; i < data.length; i++) {
        if (!ponds && !natural) break;
        if (!ponds && channel && !channel[i + position.count]) continue;
        const d = wet(
            ((i % width) + 0.5 - width / 2) / 4,
            (Math.floor(i / width) + 0.5 - width / 2) / 4,
            i + position.count,
        );
        if (d > 0) data[i] = Math.max(data[i], Math.min(255, Math.round(111 * d)));
    }
    dist.needsUpdate = true;
}

function drawGround(scene, ground) {
    for (const [key, type] of Object.entries(ground)) {
        const [x, z] = farmPoint(Number(key));
        switch (type) {
            case 'water':
                if (Number(key) % 5 === 0) {
                    harborModel(scene, 'grove_lotus', 0, {}, [x, 0, z, 0.536, 0.671, 0.536, 0, Number(key)]);
                    harborModel(scene, 'grove_pad', 0, {}, [x + 0.154, 0, z - 0.168, 0.328, 0.592, 0.328]);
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
            case 'gravel':
                harborModel(scene, 'grove_' + type, 0, {}, [
                    x,
                    0.432,
                    z,
                    1,
                    1,
                    1,
                    0,
                    ((Number(key) % 4) * Math.PI) / 2,
                ]);
                break;
        }
    }
}
