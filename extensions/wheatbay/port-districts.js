// 灯塔与风车分件来自 Blender。底座和风轴坐标沿用原布景。
function portHeadland(scene) {
    harborModel(scene, 'quay_headland');
    for (let side = 0; side < 4; side++) {
        const angle = side * Math.PI / 2;
        scene.glow(0.668 * Math.sin(angle), 4.76, 0.668 * Math.cos(angle), 2.39);
    }
}

function portWindhouse(scene) {
    harborModel(scene, 'quay_windhouse');
    scene.local(0, 3.381, 1.477, 0, 1, () => {
        if (scene.preview || !scene.dials) {
            harborModel(scene, 'quay_rotor');
            return;
        }
        const hub = scene.frameAt();
        const wheel = scene.portGroup(() => harborModel(scene, 'quay_rotor'));
        hub.decompose(wheel.position, wheel.quaternion, wheel.scale);
        const heading = wheel.quaternion.clone();
        const axis = new THREE.Vector3(0, 0, 1);
        scene.clock.push(time => {
            wheel.quaternion.setFromAxisAngle(axis, -time * 0.267).premultiply(heading);
        });
    });
}

function portTerrace(scene, paint = 0) {
    const hues = [0xffcf2b, 0xff8499, 0xad76cb, 0xfff9da, 0xff7c48];
    harborModel(scene, 'quay_terrace', paint, {petal: hues[paint]});
}

// 两处岬角为自然土坡。布景在同一片草地上跟随高差，玩家换地或建房时整坡让位。
function portPlatforms(scene, island, layout) {
    const platforms = [
        [-16.72, -8.19, 6.31, 5.27, 1.84, 0.15],
        [-17.78, -4.29, 4.72, 2.53, 1.17, 0.06],
        [14.56, 14.99, 5.96, 4.61, 1.659, -0.17],
    ];
    scene.portBanks = [];
    for (const [x, z, width, depth, height, yaw] of platforms) {
        if (!portFieldFree(island, x, z, Math.max(width, depth))) {
            continue;
        }
        const top = portGrassBank(scene, x, z, width, depth, height, yaw);
        function contains(east, south) {
            const dx = (east - x) * Math.cos(yaw) - (south - z) * Math.sin(yaw);
            const dz = (south - z) * Math.cos(yaw) + (east - x) * Math.sin(yaw);
            return Math.hypot(dx / width, dz / depth) < 0.941;
        }
        scene.portBanks.push({contains, top});
    }
    // 花和小石块分布在崖缘，中央留给可移动的建筑和果树。
    const borders = [
        [-18.41, -6.11, 1.08, '#fff6d9'],
        [-12.37, -9.64, 1.01, '#ffe36b'],
        [-20.48, -4.93, 0.96, '#fffbed'],
        [-16.22, -3.29, 0.76, '#ffe45c'],
        [12.08, 16.03, 1.02, '#fff7e3'],
        [12.99, 16.55, 0.741, '#fffdc9'],
        [16.16, 16.37, 0.839, '#fff5d7'],
        [16.87, 15.9, 0.588, '#ffec81'],
    ];
    for (const [x, z, size, color] of borders) {
        const bank = scene.portBanks.find(item => item.contains(x, z));
        if (
            !bank ||
            !layout.flowers ||
            layout.pieces.some(
                piece =>
                    Math.hypot(piece.x - x, piece.z - z) <
                    0.42 * size + PortLayout.catalog[piece.kind].radius * piece.size,
            )
        ) {
            continue;
        }
        portFlowerBush(scene, x, z, size, bank.top, color);
    }
}

// 同一段土崖高度渐变。岸外侧保留沙滩和不连续的卵石滩。
function portRockCoast(scene, island, layout) {
    portPlatforms(scene, island, layout);
    const banks = [
        [-20.51, -11.91, 3.42, 2.62, 1.11, 0.21],
        [-21.75, -7.16, 2.41, 3.73, 0.91, 0.39],
        [-21.21, -3.71, 2.05, 2.16, 0.59, -0.12],
        [-21.84, 9.32, 1.56, 2.48, 0.76, 0.47],
        [-18.22, 13.39, 2.73, 2.84, 1.03, 0.35],
        [-14.71, 16.07, 2.21, 1.46, 0.69, -0.27],
        [-15.56, -15.34, 3.78, 2.58, 1.96, 0.49],
        [1.13, -16.72, 3.01, 2.48, 1.63, -0.53],
        [5.44, -16.64, 3.42, 2.65, 1.31, -0.33],
        [8.34, -14.84, 3.61, 3.43, 1.57, -0.19],
        [12.81, -14.87, 4.12, 3.43, 2.21, 0.41],
        [14.16, -12.28, 2.61, 1.64, 1.25, -0.64],
        [22.22, -5.37, 1.41, 2.93, 1.04, -0.21],
        [22.83, 4.77, 1.68, 2.14, 0.88, 0.14],
        [19.54, 11.21, 1.51, 2.04, 0.72, 0.12],
    ];
    for (const [index, [x, z, width, depth, height, yaw]] of banks.entries()) {
        if (!portFieldFree(island, x, z, Math.max(width, depth))) {
            continue;
        }
        const crowded = layout.pieces.some(piece => {
            const allowance = PortLayout.catalog[piece.kind].radius * piece.size * 0.59;
            return Math.hypot((piece.x - x) / (width + allowance), (piece.z - z) / (depth + allowance)) < 0.98;
        });
        if (crowded || scene.portBanks.some(bank => bank.contains(x, z))) {
            continue;
        }
        const top = portGrassBank(scene, x, z, width, depth, height, yaw);
        if ([0, 3, 4, 6, 7, 9, 10, 12].includes(index) && layout.groves) {
            portTree(scene, x, z, index === 10 ? 1.22 : 0.91, top);
        }
        if ([1, 3, 4, 7, 10, 13].includes(index) && layout.flowers) {
            portFlowerBush(scene, x + width * 0.391, z + depth * 0.286, 1.068, top, index % 3 ? '#ff9e91' : '#ffe9aa');
        }
    }
    for (let step = 0; step < 126; step++) {
        const angle = (step * 2 * Math.PI) / 126;
        const east = Math.cos(angle);
        const south = Math.sin(angle);
        const strength = Math.sin(9 * angle + 0.3) + 0.48 * Math.cos(16 * angle);
        if (strength < 0.498 || portNoise(71.29, step) < 0.093) {
            continue;
        }
        let radius = 16.4;
        while (radius < 27 && portCoast(radius * east, radius * south, false) < 0.303) {
            radius += 0.177;
        }
        const drift = (portNoise(step, 9.63) - 0.5) * 0.923;
        const x = (radius + drift) * east;
        const z = (radius + drift) * south;
        if ((z > 15 && x > -16 && x < 12.53) || waterDepth(x, z) > -0.62) {
            continue;
        }
        const width = 0.293 + 0.52 * strength * portNoise(x, z);
        scene.local(x, 0.082, z, angle, width * 1.46, () => harborModel(scene, 'quay_foreshore'));
    }
}

function portCascade(scene, x, z, width, height) {
    const {shape, box, world} = scene;
    const foam = '#dcffff';
    const lip = z - 0.084 * height;
    // 进水沟、圆弧形溢水口和下落水幕共用每股水的偏移量。
    for (let ribbon = 0; ribbon < 9; ribbon++) {
        const offset = ((ribbon - 4) * width) / 9;
        const phase = Math.cos(ribbon * 1.76);
        const breadth = width * 0.139;
        const color = ['#5eb7c1', '#81d5d2', '#65c6cd', '#a0dfd6'][ribbon % 4];
        const front = lip + phase * 0.067;
        box(x + offset, height * 0.49, z + phase * 0.067, breadth, height - 0.049, 0.615, color, -0.168);
        box(x + offset, height + 0.04, front - 0.99, breadth, 0.174, 1.68, color, 0.081);
        box(x + offset, height - 0.079, front + 0.018, breadth, 0.21, 0.539, color, 0.45);
        shape('rock', x + offset, height - 0.191, front + 0.164, 0.138, 0.263, 0.19, color);
        shape(
            'rock',
            x + offset,
            0.131,
            z + 0.085 * height + 0.233 + phase * 0.08,
            0.19,
            0.203,
            0.347,
            foam,
            0.11,
            phase,
        );
        shape('boulder', x + offset, 0.037, z + 0.086 * height + 0.587 + phase * 0.13, 0.204, 0.101, 0.27, '#abeddb');
    }
    for (let bubble = 0; bubble < 22; bubble++) {
        const angle = bubble * 2.4;
        const radius = Math.sqrt(bubble / 22);
        const east = x + radius * Math.sin(angle) * width * 0.74;
        const south = z + 0.094 * height + 0.483 + radius * Math.cos(angle) * 0.549;
        const foamSize = 0.068 + 0.113 * portNoise(x, bubble);
        shape('boulder', east, 0.07, south, foamSize, 0.118, foamSize * 1.41, foam, 0.16, angle);
    }
    const streams = new THREE.InstancedMesh(
        scene.geos.box,
        new THREE.MeshBasicMaterial({
            color: scene.night ? '#73acc6' : foam,
        }),
        34,
    );
    streams.frustumCulled = false;
    streams.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    world.add(streams);
    const pose = new THREE.Object3D();
    scene.clock.push(seconds => {
        for (let index = 0; index < 24; index++) {
            const fall = ((seconds * 0.786 + index * 0.414) % 1) ** 1.47;
            const altitude = (height - 0.19) * (1 - fall);
            const offset = (((index % 9) - 4) * width) / 9;
            const front = z + 0.321 + Math.cos((index % 9) * 1.76) * 0.067 + (height * 0.5 - altitude) * 0.17;
            pose.rotation.x = -0.168;
            pose.position.set(x + offset, altitude, front);
            pose.scale.set(0.039, 0.084 + fall * 0.654, 0.026);
            pose.updateMatrix();
            streams.setMatrixAt(index, pose.matrix);
        }
        for (let index = 24; index < streams.count; index++) {
            const age = (seconds * 1.58 + index * 0.621) % 1;
            const reach = age * 0.48;
            pose.position.set(x + Math.sin(index * 2.4) * reach, 0.146 + 1.29 * age * (1 - age), z + 0.68 + reach);
            pose.rotation.x = age * 2.4;
            pose.scale.setScalar(0.065 * (1 - age));
            pose.updateMatrix();
            streams.setMatrixAt(index, pose.matrix);
        }
        streams.instanceMatrix.needsUpdate = true;
    });
}

function portWaterfall(scene, island, layout) {
    const cliffs = [
        [16.32, -14.97, 2.94, 2.94, 3.37, 0.47],
        [18.92, -14.37, 3.13, 2.59, 3.46, 0.12],
        [15.81, -12.43, 1.94, 1.83, 2.16, -0.25],
        [16.78, -13.14, 1.28, 1.57, 3.74, 0.48],
        [21.39, -13.11, 1.89, 2.12, 3.35, 0.29],
        [22.26, -10.82, 2.04, 2.17, 1.85, 0.86],
        [21.68, -8.86, 1.53, 1.21, 1.11, 0.74],
        [16.83, -11.13, 0.86, 0.75, 1.18, -0.31],
    ];
    for (const [index, [x, z, width, depth, height, yaw]] of cliffs.entries()) {
        if (!portFieldFree(island, x, z, Math.max(width, depth))) {
            continue;
        }
        const top = portGrassBank(scene, x, z, width, depth, height, yaw);
        if ((index === 0 || index === 4) && layout?.groves !== false) {
            scene.local(x, top, z, 0.32, index === 4 ? 2.58 : 1.81, () => harborModel(scene, 'magnolia'));
        } else if ((index === 5 || index === 2 || index === 7) && layout?.flowers !== false) {
            portFlowerBush(scene, x, z, 1.24, top, '#ff9d95');
        }
    }
    scene.shape('leafCloud', 18.97, 3.725, -13.63, 1.58, 0.176, 1.43, '#73c9db');
    portCascade(scene, 18.31, -11.41, 1.29, 3.721);
    portCascade(scene, 19.86, -11.22, 1.035, 3.691);
    for (let rock = 0; rock < 39; rock++) {
        const south = -10.13 + rock * 0.484;
        const side = rock % 2 ? -1 : 1;
        const east = riverEast(south) + side * (1.13 + 0.153 * Math.sin(1.4 * south));
        const width = 0.167 + 0.24 * portNoise(rock, 57);
        if (Math.abs(south - 0.6) > 1) {
            scene.shape('fruit', east, 0.225, south, width, width * 0.84, width * 1.08, '#bda583', 0.27, rock, 0.1);
        }
    }
}
