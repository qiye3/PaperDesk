// 纸帆港独立可编辑的地标。预览和落地共享模型，动件只在落地时加入场景时钟。
function portGallery(scene, radius, height, color) {
    const {box, pole, local} = scene;
    pole(0, height, 0, radius + 0.06, 0.125, color);
    for (let segment = 0; segment < 12; segment++) {
        local(0, height, 0, (segment * Math.PI) / 6, 1, () => {
            pole(0, 0.207, radius, 0.027, 0.414, color);
            box(0.25 * radius, 0.39, radius * 0.933, radius * 0.54, 0.037, 0.045, color, 0, Math.PI / 12);
            box(0.25 * radius, 0.21, radius * 0.933, radius * 0.54, 0.028, 0.031, color, 0, Math.PI / 12);
        });
    }
}

function portHeadland(scene) {
    const {shape, pole, box, orb, bright} = scene;
    const cream = '#fff0ce';
    const ochre = '#c18239';
    const bronze = '#875635';
    const lacquer = '#cc4d36';
    pole(0, 0.113, 0, 1.136, 0.266, '#b98b60');
    pole(0, 0.248, 0, 1.103, 0.119, '#f5d8ab');
    for (let row = 0; row < 4; row++) {
        const radius = 1.008 * 0.859 ** row;
        const height = 0.758 + row * 0.947;
        shape('towerStone', 0, height, 0, radius, 0.951, radius, row % 2 ? cream : lacquer);
        scene.local(0, height, 0, row % 2 ? 0.1 : 0.59, 1, () => {
            if (row > 0) {
                box(0, 0, radius * 0.934, 0.207, 0.369, 0.091, '#d2a06e');
                box(0, 0, radius * 0.956, 0.157, 0.292, 0.096, bright ? '#ffe597' : '#588087');
                box(0, -0.037, radius * 0.956 + 0.046, 0.164, 0.018, 0.026, cream);
            }
        });
    }
    scene.local(0, 0.238, 0.818, 0, 1.44, () =>
        harborArch(scene, 0, 0, 0.119, 0.141, 0.307, '#fff1ce', '#a66032', true),
    );
    box(0, 0.114, 1.164, 0.711, 0.234, 0.341, '#dbad77');
    box(0, 0.052, 1.413, 0.812, 0.113, 0.185, '#ebcb9d');
    pole(0, 4.071, 0, 0.794, 0.193, bronze);
    portGallery(scene, 0.967, 4.209, ochre);
    pole(0, 4.291, 0, 0.683, 0.147, bronze);
    shape('tube', 0, 4.751, 0, 0.571, 0.877, 0.571, bright ? '#ffca61' : '#f9c66d', 0, 0, 0, bright);
    shape('fruit', 0, 4.732, 0, 0.605, 0.403, 0.605, '#fff4b9', 0, 0, 0, bright);
    for (let rail = 0; rail < 8; rail++) {
        const angle = (rail * Math.PI) / 4;
        pole(0.618 * Math.cos(angle), 4.741, 0.618 * Math.sin(angle), 0.035, 0.876, bronze);
    }
    pole(0, 5.183, 0, 0.762, 0.096, bronze);
    shape('fruit', 0, 5.248, 0, 0.729, 0.496, 0.729, ochre);
    pole(0, 5.231, 0, 0.799, 0.079, '#ffd077');
    pole(0, 5.796, 0, 0.054, 0.349, bronze);
    orb(0, 5.98, 0, 0.117, '#f2b148');
    for (let light = 0; light < 4; light++) {
        const angle = (light * Math.PI) / 2;
        scene.glow(0.668 * Math.sin(angle), 4.76, 0.668 * Math.cos(angle), 2.39);
    }
}

function portSails(scene, phase) {
    const {box} = scene;
    const {beam, cedar, milk} = portPaint;
    for (let blade = 0; blade < 4; blade++) {
        const angle = phase + (blade * Math.PI) / 2;
        function plank(across, along, width, length, depth, tint) {
            const east = across * Math.cos(angle) - along * Math.sin(angle);
            const up = along * Math.cos(angle) + across * Math.sin(angle);
            box(east, up, depth, width, length, 0.055, tint, 0, 0, angle);
        }
        plank(0, 1.035, 0.103, 2.103, 0, beam);
        plank(0.255, 1.368, 0.469, 1.382, 0.015, milk);
        plank(0.478, 1.397, 0.033, 1.36, 0.05, cedar);
        for (let slat = 0; slat < 5; slat++) {
            plank(0.24, 0.763 + 0.32 * slat, 0.516, 0.039, 0.052, cedar);
        }
    }
}

function portWindhouse(scene) {
    const {shape, pole, box, local} = scene;
    const {beam, sea, wood, milk, red} = portPaint;
    pole(0, 0.151, 0, 1.55, 0.349, '#ab8f71');
    pole(0, 0.349, 0, 1.53, 0.109, '#f3d8a5');
    shape('pot', 0, 1.695, 0, 1.116, 2.626, 1.116, milk);
    for (let arch = 0; arch < 10; arch++) {
        local(0, 0.443, 0, (arch * Math.PI) / 5, 1, () => {
            box(0, 0.074, 1.069, 0.677, 0.19, 0.201, '#c5a785');
            if (arch % 2) {
                portWindow(scene, 0, 1.43, 0.965, 0.229, 0.418, sea);
            }
        });
    }
    pole(0, 2.794, 0, 1.003, 0.161, wood);
    pole(0, 3.04, 0, 0.881, 0.364, milk);
    shape('cone', 0, 3.812, 0, 1.28, 1.306, 1.28, '#99532c');
    shape('cone', 0, 3.938, 0, 1.15, 1.157, 1.15, '#c57744');
    pole(0, 4.469, 0, 0.055, 0.261, beam);
    scene.orb(0, 4.609, 0, 0.098, portPaint.honey);
    local(0, 0.346, 1.01, 0, 1.76, () => harborArch(scene, 0, 0, 0.059, 0.153, 0.389, '#bd773a', '#9c5a26', true));
    shape('tube', 0, 3.381, 1.084, 0.167, 1.012, 0.167, beam, Math.PI / 2);
    shape('tube', 0, 3.381, 1.589, 0.223, 0.168, 0.223, red, Math.PI / 2);
    scene.orb(0, 3.381, 1.704, 0.112, portPaint.honey);
    local(0, 3.381, 1.477, 0, 1, () => {
        if (scene.preview || !scene.dials) {
            portSails(scene, 0.65);
            return;
        }
        const hub = scene.frameAt();
        const wheel = scene.portGroup(() => portSails(scene, 0));
        hub.decompose(wheel.position, wheel.quaternion, wheel.scale);
        for (const blades of wheel.children) {
            blades.castShadow = false;
        }
        const heading = new THREE.Quaternion().copy(wheel.quaternion);
        const axis = new THREE.Vector3(0, 0, 1);
        scene.clock.push(time => {
            wheel.quaternion.setFromAxisAngle(axis, 0.65 - time * 0.267).premultiply(heading);
        });
    });
}

function portTerrace(scene, paint) {
    const palettes = ['#ffcf2b', '#ff8499', '#ad76cb', '#fff9da', '#ff7c48'];
    // 花丛沿三道浅坎各自错开，远看是连续色带，走近能看到花瓣。
    for (let level = 0; level < 3; level++) {
        const radius = 2.18 - level * 0.284;
        const south = 0.679 - level * 0.542;
        const height = 0.12 + level * 0.118;
        const top = portGrassBank(scene, 0, south, radius, 0.678, height, 0);
        for (let plant = 0; plant <= 12; plant++) {
            const angle = (plant - 6) * 0.219 + 0.062 * Math.cos(plant * 1.71 + level);
            const x = radius * 0.792 * Math.sin(angle);
            const z = south + 0.378 * Math.cos(angle) + 0.113 * Math.sin(plant * 2.49 + level);
            const size = 0.291 + 0.21 * portNoise(plant, level);
            portFlowerBush(scene, x, z, size, top, palettes[paint]);
        }
    }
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
            portFruitTree(scene, x, z, index === 10 ? 1.22 : 0.91, top, 'canopy');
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
        scene.local(x, 0.082, z, angle, width * 1.46, () => harborModel(scene, 'shore'));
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
