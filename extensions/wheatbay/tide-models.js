// 曲面都在模型坐标下生成一次，岛景、摆放预览和图鉴共用同一份实例几何。
function tideSurface(columns, rows, sample, reverse = false) {
    const vertices = [];
    const faces = [];
    for (let row = 0; row <= rows; row++) {
        for (let column = 0; column <= columns; column++) {
            vertices.push(...sample(column / columns, row / rows));
            if (column === columns || row === rows) continue;
            const start = row * (columns + 1) + column;
            const end = start + columns + 1;
            if (reverse) {
                faces.push(start, end, start + 1, start + 1, end, end + 1);
            } else {
                faces.push(start, start + 1, end, start + 1, end + 1, end);
            }
        }
    }
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    mesh.setIndex(faces);
    mesh.computeVertexNormals();
    return mesh;
}

function tideBranch(points, start, end, segments = 14) {
    const spine = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
    const tube = new THREE.TubeGeometry(spine, segments, 1, 7);
    const positions = tube.attributes.position;
    for (let row = 0; row <= segments; row++) {
        const center = spine.getPointAt(row / segments);
        for (let facet = 0; facet <= 7; facet++) {
            const index = row * 8 + facet;
            const offset = new THREE.Vector3().fromBufferAttribute(positions, index).sub(center);
            const radius = start + ((end - start) * row) / segments;
            const point = center.clone().addScaledVector(offset, radius);
            positions.setXYZ(index, point.x, point.y, point.z);
        }
    }
    tube.computeVertexNormals();
    return tube;
}

// 平顶苔石由弧形截面形成。片与片之间错开起伏，减少相邻石块整齐排列的痕迹。
function tideOutcrop(seed) {
    const profile = [
        [0, 0.59],
        [0.09, 0.96],
        [0.29, 1],
        [0.67, 0.91],
        [0.87, 0.74],
        [0.963, 0.51],
        [1, 0],
    ];
    return tideSurface(seed === 3 ? 6 : 12, profile.length - 1, (u, v) => {
        const a = u * 2 * Math.PI;
        const [y, r] = profile[Math.round(v * (profile.length - 1))];
        const radius = r * (1 + 0.068 * Math.cos(3 * a + seed) + 0.041 * Math.sin(5 * a - seed));
        return [
            Math.sin(a) * radius + 0.18 * y * Math.cos(seed * 3),
            y + 0.049 * r * Math.cos(2 * a + seed),
            Math.cos(a) * radius - 0.064 * y,
        ];
    });
}

// 上部收成偏心螺旋，下檐沿十瓣波浪起伏。奶白镶边与屋盖共用檐口截面。
function tideShellRoof(trim) {
    const profile = trim
        ? [
              [0.91, -0.061],
              [0.994, -0.059],
              [1.036, 0],
              [1.033, 0.092],
              [1, 0.12],
          ]
        : [
              [0.92, -0.089],
              [1, -0.049],
              [1.028, 0.01],
              [1.021, 0.126],
              [0.963, 0.211],
              [0.841, 0.388],
              [0.706, 0.544],
              [0.518, 0.648],
              [0.32, 0.73],
              [0.14, 0.761],
              [0, 0.78],
          ];
    return tideSurface(100, profile.length - 1, (u, v) => {
        const a = u * Math.PI * 2;
        const [radius, y] = profile[Math.round(v * (profile.length - 1))];
        const wave = Math.cos(10 * a - 5.3 * y * y);
        const r = radius * (1 + 0.021 * wave);
        return [Math.sin(a) * r + 0.06 * y, y + wave * 0.058 * radius + 0.05 * Math.sin(a) * radius, Math.cos(a) * r];
    });
}

// 以铰链为原点，沿扇面压出十二道放射纹。下壳翻转后仍需显示内壁。
function tideValve(reverse) {
    return tideSurface(
        96,
        14,
        (u, v) => {
            const a = (u - 0.5) * 2.28;
            const rib = Math.cos(u * 24 * Math.PI);
            const r = v * (1.04 - 0.16 * a * a - 0.025 * rib);
            const bend = 0.25 * r * (r - 0.63) - 0.022 * rib * r + 0.23 * Math.sin(a) ** 2 * r;
            return [Math.sin(a) * r, Math.cos(a) * r, bend];
        },
        reverse,
    );
}

function tideGeometries() {
    const whorl = Array.from({length: 43}, (_, i) => {
        const a = i * 0.281;
        const r = 0.011 + i * 0.0069;
        return [r * Math.cos(a), r * Math.sin(a), 0];
    });
    return {
        tideRoof: tideShellRoof(false),
        tideHem: tideShellRoof(true),
        tideRock0: tideOutcrop(0),
        tideRock1: tideOutcrop(1),
        tideRock2: tideOutcrop(2),
        tideHex: tideOutcrop(3),
        tideRing: new THREE.TorusGeometry(1, 0.068, 7, 36),
        tideCord: new THREE.TorusGeometry(1, 0.016, 6, 48),
        tideDisc: new THREE.CylinderGeometry(1, 1, 1, 48),
        tideStep: new THREE.CylinderGeometry(0.985, 1, 1, 24, 1, false, -0.73, 1.46),
        tidePearl: new THREE.SphereGeometry(1, 24, 16),
        tideValve: tideValve(false),
        tideLid: tideValve(true),
        tideBell: new THREE.SphereGeometry(1, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2),
        tideWhorl: tideBranch(whorl, 0.021, 0.069, 48),

        tideTrunk: tideBranch(
            [
                [0, -0.06, 0],
                [-0.15, 0.4, 0.08],
                [0.126, 0.89, 0.03],
                [-0.11, 1.2, 0],
                [-0.49, 1.4, 0.06],
                [-0.74, 1.7, 0.05],
            ],
            0.155,
            0.024,
        ),
        tideFork: tideBranch(
            [
                [0.045, 0.7, -0.02],
                [0.223, 1.01, 0],
                [0.042, 1.43, -0.09],
                [0.23, 1.75, 0.026],
                [0.626, 1.86, 0.03],
            ],
            0.088,
            0.024,
        ),
        tideRoot: tideBranch(
            [
                [0, 0.43, 0],
                [0.05, 0.217, 0.13],
                [0, 0.07, 0.364],
                [0.086, 0, 0.64],
            ],
            0.091,
            0.018,
            7,
        ),
        tideTwig: tideBranch(
            [
                [0, 0, 0],
                [0.04, 0.16, 0.14],
                [-0.11, 0.24, 0.43],
                [-0.16, 0.51, 0.67],
            ],
            0.055,
            0.012,
            8,
        ),
    };
}

function tideRod(scene, start, end, radius, color) {
    const [x, y, z] = start;
    const dx = end[0] - x;
    const dy = end[1] - y;
    const dz = end[2] - z;
    const pitch = Math.atan2(Math.hypot(dx, dz), dy);
    const yaw = Math.atan2(dx, dz);
    scene.shape(
        'tube',
        x + dx * 0.5,
        y + dy * 0.5,
        z + dz * 0.5,
        radius,
        Math.hypot(dx, dy, dz),
        radius,
        color,
        pitch,
        yaw,
    );
}

function tideCord(scene, start, end, sag, radius) {
    let point = start;
    for (let i = 1; i <= 6; i++) {
        const t = i / 6;
        const next = start.map((coord, axis) => coord + (end[axis] - coord) * t);
        next[1] -= 4 * t * (1 - t) * sag;
        tideRod(scene, point, next, radius, '#ccb68d');
        point = next;
    }
}

function tideLamp(scene, x, base, z, size) {
    scene.local(x, base, z, 0, size, () => {
        scene.pole(0, 0.023, 0, 0.105, 0.046, '#725338');
        scene.shape(
            'tube',
            0,
            0.14,
            0,
            0.082,
            0.204,
            0.082,
            scene.bright ? '#ffd58e' : '#e3b66e',
            0,
            0,
            0,
            scene.bright,
        );
        scene.shape('cone', 0, 0.283, 0, 0.128, 0.12, 0.128, '#af8959');
        scene.shape('tideRing', 0, 0.351, 0, 0.046, 0.061, 0.14, '#7e5d3e');
        for (const side of [-1, 1]) {
            scene.pole(side * 0.069, 0.141, 0.036, 0.008, 0.217, '#80623f');
        }
        scene.glow(0, 0.14, 0, 1.07);
    });
}

function tideBasalt(scene) {
    scene.shape('tideHex', -0.16, -0.32, -0.14, 0.81, 1.79, 0.83, '#8d81a9');
    scene.shape('tideHex', -0.8, -0.23, -0.21, 0.47, 1.11, 0.69, '#a59aba');
    scene.shape('tideHex', 0.24, -0.29, 0.18, 0.84, 0.97, 0.64, '#b5abc8', 0, 0.46);
    scene.shape('tideHex', 0.83, -0.24, -0.26, 0.55, 0.73, 0.51, '#9284a8', 0, 1.6);
    scene.shape('tideHex', -0.76, -0.23, 0.56, 0.58, 0.52, 0.39, '#b9b2c9');
    scene.shape('tideHex', 0.58, -0.31, 0.7, 0.185, 0.49, 0.243, '#d5babc');
    scene.shape('rock', 0.067, 1.448, -0.192, 0.428, 0.106, 0.474, '#a4c966', 0.05, 0.54, 0.085);
}

function tideMoon(scene) {
    const {shape} = scene;
    const ledges = [
        [0, -0.22, 1.83, 1.94, 1.49],
        [-1.35, -0.3, 1.06, 1.76, 1.09],
        [1.27, -0.49, 1.1, 1.85, 1.22],
        [-1.34, 0.46, 0.82, 1.29, 0.91],
        [1.38, 0.42, 0.85, 1.49, 0.95],
        [0.97, 0.73, 0.69, 0.92, 0.86],
        [-1.09, 1.03, 0.73, 1.23, 0.62],
    ];
    for (const [index, [x, z, w, h, d]] of ledges.entries()) {
        shape(
            'tideRock' + (index % 3),
            x,
            -0.19,
            z,
            w,
            h + 0.19,
            d,
            ['#b5a6c6', '#938aaf', '#b1a1bd'][index % 3],
            0,
            index,
        );
        if (index)
            shape(
                'round',
                x,
                h - 0.068,
                z,
                w * 0.75,
                0.159,
                d * 0.72,
                scene.weather === 'snow' ? '#e7f4ff' : '#a7ca65',
                0,
                index,
            );
    }
    // 台阶共享圆心，上缘略收，让侧面也能看到踏步的浅色石沿。
    for (let i = 0; i < 8; i++) {
        const reach = 3.12 - 0.253 * i;
        const y = 0.099 + i * 0.238;
        shape('tideStep', 0, y - 0.137, -0.05, reach, 0.271, reach, '#c9adc5');
        shape('tideStep', 0, y - 0.044, -0.05, reach + 0.024, 0.102, reach + 0.025, '#eed8cc');
    }
    shape('tideDisc', 0, 1.85, -0.12, 1.19, 0.16, 1.18, '#e7d1c7');
    shape('tideDisc', 0, 1.945, -0.12, 1.14, 0.061, 1.14, '#ffe4ce');
    for (const side of [-1, 1]) {
        shape('tideWhorl', 0.876 * side, 2.127, -0.206, 0.84, 0.77, 1.76, '#be8655', 0, side === 1 ? 0 : Math.PI, -1.2);
    }
    shape('round', 0, 2.065, -0.21, 1.055, 0.143, 0.409, '#dfab66');
    scene.local(0.261, 3.822, -0.19, 0, 1.724, () => harborModel(scene, 'moon'));
    for (let link = 0; link < 6; link++) {
        shape('tideRing', 0.985, 5.181 - link * 0.086, -0.19, 0.035, 0.064, 0.184, '#bc7d3d', 0, link % 2);
    }
    shape('pot', 0.985, 4.646, -0.19, 0.118, 0.11, 0.118, '#d99544');
    tidePearl(scene, 0.985, 4.29, -0.19, 0.322);
    scene.glow(-0.91, 3.84, 0.31, 2.36);
}

function tidePearl(scene, x, y, z, r) {
    scene.shape('tidePearl', x, y, z, r, r, r, scene.bright ? '#fff4de' : '#ffe6ee', 0, 0, 0, scene.bright);
    scene.shape(
        'round',
        x - 0.32 * r,
        y + 0.46 * r,
        z + 0.817 * r,
        0.21 * r,
        0.27 * r,
        0.112 * r,
        '#fffefa',
        -0.45,
        -0.37,
        0,
        true,
    );
    scene.glow(x, y, z, r * 4);
}

function tideShell(scene) {
    // 两瓣共用一条铰链，正反两面均有厚度与色差。
    for (const [type, y, rot] of [
        ['tideLid', 0.134, -0.265],
        ['tideValve', 0.168, 1.35],
    ]) {
        for (const [offset, color] of [
            [0, '#ffd1d9'],
            [0.033, '#ffd8eb'],
        ]) {
            const inner = offset === 0 ? type : type === 'tideLid' ? 'tideValve' : 'tideLid';
            scene.shape(inner, 0, y - offset * Math.sin(rot), -0.228 + offset * Math.cos(rot), 1, 1, 1, color, rot);
        }
    }
    scene.shape('tideDisc', 0, 0.026, 0.098, 0.641, 0.109, 0.647, '#f3d5bd');
    tidePearl(scene, 0, 0.41, 0.222, 0.232);
}

function tideBlossom(scene, x, top, z, length, tint) {
    for (let bud = 0; bud < 7; bud++) {
        const y = top - (length * bud) / 7;
        const radius = (0.098 - 0.01 * bud) * Math.sqrt(length);
        const a = bud * 2.19;
        const color = bud === 6 ? '#ffe7ff' : bud % 3 ? tint : '#efc4fe';
        scene.shape(
            'rock',
            x + radius * 0.51 * Math.cos(a),
            y,
            z + radius * 0.46 * Math.sin(a),
            radius,
            0.119 * length,
            radius * 1.14,
            color,
            0.43,
            a,
        );
        if (bud < 5) {
            scene.shape(
                'rock',
                x - radius * 0.72 * Math.cos(a),
                y - 0.052 * length,
                z - radius * 0.71 * Math.sin(a),
                radius * 0.746,
                0.086 * length,
                radius * 0.84,
                color,
                0.395,
                a,
            );
        }
    }
}

function tideVine(scene, paint = 0) {
    const {shape} = scene;
    const tint = [
        ['#e7b3f4', '#c7afff', '#f7abcd', '#b893f5', '#ffc6f2'],
        ['#c79af8', '#a3b1ff', '#dd99ef', '#967de5', '#f0b3e3'],
        ['#d692df', '#b594f4', '#f4a09d', '#b17ad9', '#ffbeab'],
        ['#c0aff9', '#b0ceff', '#d6c7f9', '#9f91e1', '#edcefa'],
    ][scene.season][paint];
    const blossom = scene.weather === 'snow' ? '#e6f6ff' : new THREE.Color(tint).lerp(new THREE.Color('#fff3fc'), 0.39);
    shape('tideTrunk', 0, 0, 0, 1, 1, 1, '#956443');
    shape('tideFork', 0, 0, 0, 1, 1, 1, '#a5724f');
    shape('tideTrunk', -0.068, 0, 0.042, 0.734, 0.966, 0.81, '#c18a5c', 0, 0.32);
    for (let i = 0; i < 6; i++) {
        shape('tideRoot', -0.079, 0, 0, 0.93, 1, 0.81, '#9c6c4b', 0, i * 1.05);
    }
    const groups = [
        [-0.658, 1.59, 0.138, 0.447],
        [0.615, 1.78, 0.02, 0.519],
        [-0.13, 1.854, -0.271, 0.502],
        [-0.115, 1.773, 0.23, 0.381],
        [0.242, 2.037, 0.015, 0.398],
    ];
    for (const [i, [x, y, z, r]] of groups.entries()) {
        shape('tideTwig', x * 0.61, y - 0.372, z * 0.51, 0.72, 0.71, 0.641, '#996946', 0, Math.atan2(x, z));
        shape('round', x, y, z, r, r * 0.476, r * 0.886, '#9077c0');
        // 树梢的花被分两层向外翻卷，在枝端下垂成串。
        for (let leaf = 0; leaf < 22; leaf++) {
            const angle = 2.4 * leaf;
            const spread = Math.sqrt(leaf / 22);
            const dx = Math.sin(angle) * spread;
            const dz = Math.cos(angle) * spread;
            const color = leaf < 6 ? blossom : leaf === 17 || leaf === 20 ? '#ccd976' : tint;
            shape(
                'round',
                x + 0.91 * r * dx,
                y + r * (0.58 - 0.57 * spread * spread),
                z + 0.82 * r * dz,
                r * 0.216,
                r * 0.156,
                r * 0.462,
                color,
                0.7 * spread,
                angle,
            );
            if (leaf > 14 && i !== 4) {
                const length = (1.02 + 1.19 * portNoise(leaf, i)) * r;
                tideBlossom(scene, x + 1.061 * r * dx, y + 0.016, z + 0.986 * r * dz, length, tint);
            }
        }
    }
}

// 窗框和拱门采用同一条弧度，独立玻璃层只在日落后发亮。
function tideArch(scene, door, radius, foot, depth) {
    const {shape, box} = scene;
    const top = foot + radius * (door ? 1.89 : 0.93);
    const light = scene.bright ? '#ffe08d' : '#ffdc92';
    function arch(r, face, color, bright = false) {
        const h = top - foot;
        shape('tube', 0, top, face, r, 0.061, r, color, Math.PI / 2, 0, 0, bright);
        box(0, top - h * 0.5, face, r * 2, h + 0.022, 0.061, color, 0, 0, 0, bright);
    }
    arch(radius + 0.049, depth, '#a56742');
    arch(radius, depth + 0.035, door ? '#548684' : light, !door);
    if (door) {
        for (let i = -2; i <= 2; i++) {
            const dx = i * radius * 0.34;
            const h = top + Math.sqrt(radius * radius - dx * dx) - foot;
            box(dx, foot + h * 0.5, depth + 0.073, 0.009, h, 0.011, '#396162');
        }
        shape('tideRing', -radius * 0.54, top - 0.22, depth + 0.106, 0.046, 0.055, 0.151, '#ffbd53');
        shape('round', -radius * 0.54, top - 0.17, depth + 0.106, 0.028, 0.032, 0.031, '#ffc65a');
        for (const y of [foot + 0.177, top - 0.019]) {
            box(radius * 0.74, y, depth + 0.085, 0.151, 0.039, 0.023, '#644c3b');
        }
    } else {
        box(0, top, depth + 0.08, 2 * radius, 0.024, 0.03, '#b27647');
        box(0, (top + radius + foot) / 2, depth + 0.08, 0.021, top + radius - foot, 0.028, '#9a5a35');
        box(0, foot, depth + 0.076, 2 * radius + 0.132, 0.068, 0.101, '#c08a5e');
        scene.glow(0, top, depth + 0.12, 1.01);
    }
}

function tideHome(scene, x, z, island, index) {
    const size = island ? Math.min(1.91, portHomeScale(island, index) * 0.775) : 1.83;
    scene.local(x, 0.447, z, 0, size, () => {
        const {shape, box} = scene;
        box(0, 0.579, 0, 1.88, 1.148, 1.339, '#ffedd0');
        shape('tube', 0, 1.061, 0, 0.702, 1.328, 0.561, '#ffedd0', Math.PI / 2);
        for (const side of [-1, 1]) {
            scene.pole(0.842 * side, 0.573, 0.585, 0.125, 1.12, '#f8e4c6');
            scene.local(side * 0.603, 0, 0, 0, 1, () => tideArch(scene, false, 0.159, 0.312, 0.676));
            scene.local(0, 0, 0, (side * Math.PI) / 2, 1, () => tideArch(scene, false, 0.236, 0.371, 0.939));
            for (let i = 0; i < 6; i++) {
                shape('round', side * 0.78, 0.119, 0.459 - i * 0.202, 0.221, 0.143, 0.142, '#d8bf9c');
            }
            for (let row = 0; row < 5; row++) {
                const t = row * 0.25;
                const east = side * (0.102 + t * 0.934);
                const height = 1.144 + 0.649 * (1 - t * t * (3 - 2 * t));
                for (let col = -3; col <= 3; col++) {
                    const slope = -side * Math.atan(3.96 * t * (1 - t));
                    const color = ['#55aa93', '#68baa1', '#76bfa4'][(col + row + 3) % 3];
                    const snow = scene.weather === 'snow' && row < 3 && !scene.preview;
                    shape(
                        'round',
                        east,
                        height,
                        col * 0.244,
                        0.297,
                        0.114,
                        0.196,
                        snow ? '#e5f6ff' : color,
                        0,
                        0,
                        slope,
                    );
                }
            }
        }
        tideArch(scene, true, 0.251, 0.066, 0.682);
        tideArch(scene, false, 0.133, 1.091, 0.671);
        shape('tideDisc', 0, 0.06, 0.819, 0.455, 0.112, 0.346, '#f4d9c7');
        box(0.604, 1.578, -0.288, 0.29, 0.767, 0.298, '#fce0ba');
        box(0.604, 1.938, -0.288, 0.36, 0.109, 0.366, '#deb589');
        scene.pole(0.604, 2.05, -0.288, 0.122, 0.171, '#bc7552');
        scene.pole(0.604, 2.139, -0.288, 0.091, 0.008, '#764831');
        tideLamp(scene, 0.593, 0.703, 0.831, 0.781);
        tideRod(scene, [0.595, 0.994, 0.68], [0.595, 0.994, 0.844], 0.019, '#92623d');
        for (const side of [-1, 1]) {
            for (let i = 0; i < 5; i++) {
                const y = 1.046 + 0.061 * Math.cos(i);
                shape(
                    'round',
                    side * (0.423 + i * 0.109),
                    y,
                    0.744,
                    0.141,
                    0.079,
                    0.053,
                    '#94bc59',
                    0.24,
                    0,
                    0.56 * side,
                );
            }
        }
        tideBlossom(scene, -0.52, 1.082, 0.816, 0.417, '#c396ed');
        tideBlossom(scene, -0.709, 1.034, 0.829, 0.309, '#e1b1f3');
    });
}

function tideHut(scene, paint) {
    const {shape, box, pole} = scene;
    const shade = ['#8fbff1', '#b1a3f3', '#f3a4b3', '#80c9b8', '#ffd099'][paint];
    shape('tideDisc', 0, 0.646, 0, 1.363, 0.159, 1.364, '#995f47');
    for (let i = 0; i < 36; i++) {
        scene.local(0, 0, 0, (i * Math.PI) / 18, 1, () => {
            box(0, 0.744, 1.132, 0.226, 0.075, 0.495, i % 3 ? '#e4aa78' : '#d5996b');
            if (i % 4 === 0) {
                pole(0, 0.287, 1.176, 0.089, 0.794, '#905c43');
                pole(0, 0.093, 1.176, 0.092, 0.187, '#705149');
                pole(0, 0.468, 1.176, 0.103, 0.055, '#e9be84');
                tideRod(scene, [0, 0.166, 1.176], [0.467, 0.577, 1.019], 0.041, '#9b7052');
                shape('tideCord', 0, 0.027, 1.176, 0.208, 0.219, 0.232, '#c8ffff', Math.PI / 2, 0, 0, true);
            }
        });
    }
    scene.local(0, 0.773, 0, 0, 1, () => {
        shape('tideDisc', 0, 0.576, 0, 1.054, 1.152, 1.054, '#ffebcc');
        shape('tideDisc', 0, 0.066, 0, 1.065, 0.126, 1.065, '#e6c9a6');
        shape('tideDisc', 0, 1.096, 0, 1.082, 0.099, 1.082, '#a46540');
        tideArch(scene, true, 0.249, 0.026, 1.038);
        for (const a of [-2.317, -1.018, 1.018, 2.317]) {
            scene.local(0, 0, 0, a, 1, () => tideArch(scene, false, 0.243, 0.28, 1.036));
        }
        shape('tideRoof', 0, 1.156, 0, 1.235, 1.115, 1.235, shade);
        shape('tideHem', 0, 1.087, 0, 1.231, 0.93, 1.231, '#fff4de');
        shape('tidePearl', 0.129, 2.063, 0.381, 0.408, 0.371, 0.342, shade, -0.25);
        shape('tideWhorl', 0.134, 2.232, 0.649, 1.28, 1.28, 2.28, '#fff3e1', -0.574, 0, 0.561);
        tideLamp(scene, -0.414, 0.519, 0.998, 0.93);
        tideRod(scene, [-0.414, 0.872, 0.844], [-0.414, 0.872, 1.046], 0.019, '#b9864d');
    });
}

function tideCoral(scene) {
    const {shape} = scene;
    for (const side of [-1, 1]) {
        shape('tube', side * 0.107, 0.229, 0, 0.042, 0.348, 0.042, '#e75e6b', 0, 0, -side * 0.79);
        shape('tube', side * 0.221, 0.415, 0, 0.034, 0.197, 0.034, '#ff7778', 0, 0, -side * 0.126);
        shape('tube', side * 0.302, 0.392, 0, 0.034, 0.195, 0.034, '#f77783', 0, 0, -side * 1.014);
        shape('rock', side * 0.388, 0.45, 0, 0.04, 0.045, 0.044, '#ff9d92');
    }
    shape('pot', 0, 0.317, 0, 0.054, 0.636, 0.054, '#f76d77');
    shape('rock', 0, 0.636, 0, 0.044, 0.052, 0.045, '#ff9d92');
}

function tidePool(scene) {
    const {shape} = scene;
    shape('tube', 0, 0.063, 0, 1.128, 0.131, 0.813, '#45b4cd');
    shape('tube', 0, 0.135, 0, 0.985, 0.011, 0.737, '#7adedf', 0, 0, 0, true);
    shape('tube', -0.096, 0.144, 0.078, 0.715, 0.011, 0.491, '#99e7e9', 0, 0, 0, true);
    for (let index = 0; index < 14; index++) {
        const angle = (index * Math.PI) / 7;
        const height = 0.156 + 0.26 * portNoise(index, 7);
        shape(
            'tideRock' + (index % 3),
            Math.sin(angle) * 1.08,
            -0.08,
            Math.cos(angle) * 0.814,
            0.337,
            height + 0.1,
            0.291,
            index % 2 ? '#b5a3be' : '#c2b2c9',
            0,
            angle,
        );
    }
    tidePearl(scene, -0.697, 0.394, 0.523, 0.172);
    shape('tideCord', 0.236, 0.153, 0.135, 0.341, 0.208, 0.116, '#e6fffa', Math.PI / 2, 0, 0, true);
    shape('tideCord', -0.38, 0.152, -0.071, 0.174, 0.116, 0.131, '#e6fffa', Math.PI / 2, 0, 0, true);
    scene.local(-0.97, 0.21, -0.27, 0.28, 1.2, () => tideCoral(scene));
    scene.local(0.417, 0.25, -0.81, 0.5, 0.79, () => tideCoral(scene));
    for (let arm = 0; arm < 5; arm++) {
        const angle = arm * Math.PI * 0.4;
        shape(
            'rock',
            0.719 + 0.099 * Math.sin(angle),
            0.419,
            0.542 + 0.099 * Math.cos(angle),
            0.056,
            0.047,
            0.141,
            '#ff925c',
            0,
            angle,
        );
    }
}

function tideBridge(scene) {
    const {box, pole} = scene;
    for (let step = -9; step <= 9; step++) {
        const deck = 0.519 + 0.457 * (1 - (step / 9) ** 2);
        const east = step * 0.229;
        box(east, deck, 0, 0.222, 0.107, 1.132, step % 2 ? '#edac83' : '#e29d75', 0, 0, -step * 0.047);
        for (const side of [-1, 1]) {
            box(east, deck + 0.39, side * 0.539, 0.255, 0.066, 0.065, '#bf4d60', 0, 0, -step * 0.047);
            if (step % 3 === 0) {
                scene.local(east, deck, side * 0.539, 0, 0.796, () => tideCoral(scene));
            }
            if (Math.abs(step) === 9) {
                pole(east, 0.5, side * 0.539, 0.083, 0.963, '#855149');
                tideLamp(scene, east, 0.967, side * 0.539, 0.794);
            }
        }
    }
}

function tideModel(scene, kind, paint = 0) {
    switch (kind) {
        case 'tideMoon':
            return tideMoon(scene);
        case 'tideHut':
            return tideHut(scene, paint);
        case 'tideShell':
            return tideShell(scene);
        case 'tideVine':
            return tideVine(scene, paint);
        case 'tideBasalt':
            return tideBasalt(scene);
        case 'tidePool':
            return tidePool(scene);
        case 'tideBridge':
            return tideBridge(scene);
    }
}
