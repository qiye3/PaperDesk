// 船帆、拱券、海星在建岛时各生成一次。实景、图鉴和落点预览共用同一份几何。
function reefGeometries() {
    const ring = new THREE.TorusGeometry(1, 0.117, 7, 24);
    const star = new THREE.Shape();
    for (let corner = 0; corner < 10; corner++) {
        const radius = corner % 2 ? 0.377 : 1;
        const angle = (corner * Math.PI) / 5;
        const x = radius * Math.sin(angle);
        const z = radius * Math.cos(angle);
        if (corner === 0) {
            star.moveTo(x, z);
        } else {
            star.lineTo(x, z);
        }
    }
    const starfish = new THREE.ExtrudeGeometry(star, {
        depth: 0.121,
        bevelSize: 0.054,
        bevelThickness: 0.071,
        bevelSegments: 1,
    });
    const segment = new THREE.Shape();
    const arc = Math.PI / 26 - 0.005;
    segment.absarc(0, 0, 2.39, -arc, arc, false);
    segment.absarc(0, 0, 1.71, arc, -arc, true);
    const stone = new THREE.ExtrudeGeometry(segment, {
        depth: 0.79,
        bevelSize: 0.022,
        bevelThickness: 0.056,
        bevelSegments: 3,
        curveSegments: 4,
    });
    return {
        reefRing: ring,
        reefStar: starfish.rotateX(-Math.PI / 2),
        reefBlock: stone.translate(0, 0, -0.395),
        reefSail: reefSailGeometry(),
        reefRod: new THREE.CylinderGeometry(0.76, 1, 1, 7),
        reefLeaf: reefLeafGeometry(),
        reefPlate: new THREE.CylinderGeometry(1, 0.27, 1, 14),
    };
}

function reefSailGeometry() {
    const linen = new THREE.Shape();
    linen.moveTo(-0.935, 4.39);
    linen.lineTo(0.859, 4.71);
    linen.bezierCurveTo(1.01, 3.92, 1.33, 3.11, 1.97, 2.46);
    for (const [x, y] of [
        [1.57, 2.69],
        [1.49, 2.39],
        [1.29, 2.46],
        [1.12, 2.81],
        [0.93, 2.47],
        [0.79, 2.19],
        [0.614, 2.35],
        [0.472, 2.263],
        [0.258, 2.69],
        [0.214, 2.25],
        [-0.207, 1.998],
    ]) {
        linen.lineTo(x, y);
    }
    linen.quadraticCurveTo(-0.331, 3.61, -0.935, 4.39);
    for (const [x, y, radius] of [
        [0.151, 3.16, 0.242],
        [0.616, 3.87, 0.123],
        [1.08, 3.06, 0.084],
    ]) {
        const rip = new THREE.Path();
        for (let step = 0; step < 10; step++) {
            const angle = (step * Math.PI) / 5;
            const edge = radius * (step % 2 ? 1 : 0.773);
            const east = x + edge * Math.sin(angle);
            const up = y + edge * 1.36 * Math.cos(angle);
            if (step === 0) {
                rip.moveTo(east, up);
            } else {
                rip.lineTo(east, up);
            }
        }
        linen.holes.push(rip);
    }
    const geometry = new THREE.ExtrudeGeometry(linen, {depth: 0.042, bevelEnabled: false, curveSegments: 7});
    const positions = geometry.attributes.position;
    for (let point = 0; point < positions.count; point++) {
        const x = positions.getX(point);
        const y = positions.getY(point);
        positions.setZ(point, positions.getZ(point) + 0.137 + 0.249 * Math.sin((y - 0.159 * x - 2.22) * 1.32));
    }
    geometry.computeVertexNormals();
    return geometry;
}

function reefLeafGeometry() {
    const blade = new THREE.CylinderGeometry(0.003, 0.19, 1, 5, 8).translate(0, 0.5, 0);
    const positions = blade.attributes.position;
    for (let point = 0; point < positions.count; point++) {
        const y = positions.getY(point);
        const width = 0.25 + 1.42 * Math.sin(y * Math.PI);
        const bend = 0.088 * Math.sin(y * 8.43) * y;
        positions.setX(point, positions.getX(point) * width + bend);
        positions.setZ(point, positions.getZ(point) * 0.32 + 0.047 * y * y);
    }
    blade.computeVertexNormals();
    return blade;
}

// 棒体的长轴是 Y。通过两端点计算旋转，保证缆绳、肋骨与珊瑚分枝在接缝处相连。
function reefRod(scene, from, to, radius, color, type = 'reefRod') {
    const [x, y, z] = from;
    const dx = to[0] - x;
    const dy = to[1] - y;
    const dz = to[2] - z;
    const yaw = Math.atan2(dx, dz);
    const tilt = Math.atan2(Math.hypot(dx, dz), dy);
    scene.shape(type, x + dx / 2, y + dy / 2, z + dz / 2, radius, Math.hypot(dx, dy, dz), radius, color, tilt, yaw);
}

function reefFan(scene, paint = 0) {
    harborModel(scene, 'coral', paint);
}

function reefTube(scene) {
    for (const [x, z, radius, height, tilt] of [
        [-0.28, -0.084, 0.19, 0.843, 0.23],
        [0.049, -0.194, 0.207, 1.121, -0.07],
        [0.258, 0.108, 0.177, 0.727, -0.29],
        [-0.167, 0.223, 0.16, 0.515, 0.1],
        [0.462, -0.104, 0.081, 0.427, -0.37],
    ]) {
        const dx = -Math.sin(tilt) * height;
        const y = Math.cos(tilt) * height;
        scene.shape('pot', x + dx / 2, y / 2, z, radius, height, radius, '#b86fd7', 0, 0, tilt + Math.PI);
        scene.shape('tube', x + dx, y, z, radius * 0.94, 0.019, radius * 0.94, '#602e8d', 0, 0, tilt);
        scene.shape('reefRing', x + dx, y, z, radius, radius, radius, '#eda8fa', Math.PI / 2, -tilt);
        for (let mark = 1; mark <= 3; mark++) {
            const up = mark * 0.197;
            scene.shape(
                'boulder',
                x + dx * up,
                y * up,
                z + radius * (0.729 + 0.252 * up),
                0.029,
                0.043,
                0.022,
                '#da8feb',
            );
        }
    }
}

function reefShelf(scene) {
    scene.shape('rock', 0, 0.19, 0, 0.492, 0.29, 0.378, '#cb6d40');
    for (let plate = 0; plate < 6; plate++) {
        const angle = plate * 2.4;
        const offset = 0.44 - 0.071 * plate;
        const x = Math.cos(angle) * offset;
        const z = Math.sin(angle) * offset;
        const radius = 0.408 - 0.021 * plate;
        const top = 0.236 + plate * 0.106;
        scene.shape('reefPlate', x, top, z, radius, 0.144, radius * 0.88, '#ffd072', 0, angle);
        scene.shape('tube', x, top + 0.078, z, radius * 0.883, 0.031, radius * 0.759, '#f79436', 0, angle);
        scene.shape('rock', x, top + 0.1, z, radius * 0.548, 0.046, radius * 0.47, '#ffb641', 0, angle);
    }
}

function reefFlower(scene) {
    scene.shape('pot', 0, 0.125, 0, 0.246, 0.251, 0.243, '#b95487');
    for (let petal = 0; petal < 15; petal++) {
        const angle = petal * 2.4;
        const reach = petal % 2 ? 0.438 : 0.317;
        const height = 0.373 + 0.107 * Math.cos(3.18 * petal);
        const dx = reach * Math.sin(angle);
        const dz = reach * Math.cos(angle);
        const tint = petal % 2 ? '#ff84b0' : '#e2539a';
        scene.shape('rock', dx * 0.58, height - 0.072, dz * 0.58, 0.082, 0.267, 0.101, tint, 1.21 - height, angle);
        scene.shape('rock', dx, height + 0.071, dz, 0.063, 0.072, 0.064, '#ffcce3', 0, angle, 0, scene.night);
    }
    scene.shape('round', 0, 0.391, 0, 0.155, 0.136, 0.156, '#ffe799');
}

function reefStar(scene) {
    scene.shape('reefStar', 0, 0.028, 0, 0.287, 0.427, 0.287, '#ff7743');
    for (let ray = 0; ray < 5; ray++) {
        const angle = ray * Math.PI * 0.4;
        scene.shape(
            'rock',
            0.129 * Math.sin(angle),
            0.098,
            0.129 * Math.cos(angle),
            0.026,
            0.021,
            0.063,
            '#ffbc6d',
            0,
            angle,
        );
    }
    scene.shape('round', 0, 0.104, 0, 0.074, 0.026, 0.073, '#ffc46a');
    scene.shape('rock', -0.24, 0.046, 0.172, 0.092, 0.073, 0.071, '#a48579');
    scene.shape('rock', -0.145, 0.022, 0.235, 0.048, 0.042, 0.038, '#fff0bf');
}

function reefPillar(scene) {
    const {shape, box, pole} = scene;
    box(0, 0.125, 0, 0.983, 0.25, 0.96, '#ba956b');
    pole(0, 0.316, 0, 0.517, 0.151, '#fbdfaa');
    pole(0, 1.441, 0, 0.356, 2.163, '#eec898');
    for (let flute = 0; flute < 10; flute++) {
        const angle = (flute * Math.PI) / 5;
        shape('tube', 0.323 * Math.sin(angle), 1.451, 0.323 * Math.cos(angle), 0.058, 2.11, 0.058, '#ffdfa7');
    }
    pole(0, 2.514, 0, 0.421, 0.126, '#bc936b');
    pole(0, 2.633, 0, 0.489, 0.152, '#f7d7a1');
    box(0, 2.794, 0, 1.018, 0.203, 1.02, '#ffe3a8');
}

function reefGarland(scene, x, y, z, length) {
    for (let strand = -1; strand <= 1; strand++) {
        const reach = length * (1 - 0.31 * Math.abs(strand));
        scene.shape(
            'reefLeaf',
            x + 0.111 * strand,
            y,
            z,
            0.726,
            reach,
            0.971,
            strand ? '#72bc61' : '#4f935d',
            Math.PI + 0.116,
            0.45 * strand,
        );
    }
}

function reefGate(scene) {
    const {shape, box} = scene;
    const stone = ['#ecc299', '#ffe0aa', '#f3cfa1', '#d9b085'];
    for (let step = 0; step < 4; step++) {
        const width = 5.42 - 0.337 * step;
        box(0, 0.104 + 0.203 * step, 0.486 - 0.188 * step, width, 0.214, 2.78 - 0.381 * step, stone[step]);
        box(0, 0.206 + 0.203 * step, 1.847 - 0.378 * step, width + 0.062, 0.047, 0.131, '#ffe3b2');
    }
    for (const side of [-1, 1]) {
        const x = side * 2.053;
        box(x, 0.857, 0, 1.128, 0.571, 1.224, '#d9ac79');
        for (let row = 0; row < 4; row++) {
            box(x, 1.351 + row * 0.438, 0, 0.768, 0.429, 0.788, stone[(row + side + 1) % 4]);
        }
        box(x, 2.879, 0, 1.027, 0.233, 0.99, '#ffdda4');
        box(x, 0.998, 0, 1.171, 0.137, 1.251, '#ffe1b8');
        shape('reefRing', x, 1.349, 0.397, 0.149, 0.149, 0.18, '#a47863');
        reefGarland(scene, x, 2.993, 0.49, 0.783);
    }
    for (let block = 0; block < 13; block++) {
        const angle = ((block + 0.5) * Math.PI) / 13;
        shape('reefBlock', 0, 2.94, 0, 1, 1, 1, stone[block % 4], 0, 0, angle);
    }
    shape('tube', 0, 5.03, 0, 0.668, 1.072, 0.668, '#f6cea0', Math.PI / 2);
    for (const side of [-1, 1]) {
        shape('reefRing', 0, 5.03, side * 0.539, 0.523, 0.523, 0.576, '#ffe3b8');
        shape('tube', 0, 5.03, side * 0.541, 0.46, 0.033, 0.46, '#ad7557', Math.PI / 2);
        let previous = [0, 5.03, side * 0.577];
        for (let step = 1; step <= 29; step++) {
            const angle = step * 0.395;
            const radius = 0.0141 * step;
            const point = [radius * Math.sin(angle), 5.03 + radius * Math.cos(angle), side * 0.577];
            reefRod(scene, previous, point, 0.043, '#ffe29e', 'tube');
            previous = point;
        }
    }
    reefGarland(scene, -1.43, 4.789, 0.41, 0.906);
    reefGarland(scene, 1.72, 4.577, 0.41, 0.531);
    for (const [x, y, z, scale] of [
        [-2.766, 0.14, 1.18, 0.81],
        [2.406, 0.18, 1.326, 0.43],
        [-0.99, 0.822, 0.48, 0.34],
    ]) {
        scene.local(x, y, z, x, scale, () => reefTube(scene));
    }
}

function reefHull(scene) {
    const timber = ['#97563c', '#7d4435', '#b46840', '#814c40'];
    const {shape, box} = scene;
    for (let plank = -6; plank <= 6; plank++) {
        const x = plank * 0.492;
        const bend = x * x * 0.101 + 0.062 * x;
        const width = 0.978 - x * x * 0.057;
        const pitch = 0.196 * x + 0.062;
        box(x, 1.218 + bend, 0, 0.58, 0.157, width * 2, timber[2], 0, 0, pitch);
        for (const side of [-1, 1]) {
            for (let level = 0; level < 7; level++) {
                const crack = side === 1 && ((plank === -1 && level < 3) || (plank === 4 && level === 4));
                if (crack) {
                    continue;
                }
                const depth = width * (0.52 + 0.079 * level);
                const y = bend + 0.04 + 0.181 * level;
                const tint = timber[(plank + level + 9) % 4];
                box(x, y, side * depth, 0.572, 0.184, 0.136, tint, side * 0.367, x * 0.096 * side, pitch);
            }
            box(x, 1.349 + bend, width * side, 0.58, 0.082, 0.165, '#e3ab65', 0, x * 0.094 * side, pitch);
            if (Math.abs(plank) < 5 && plank % 2 === 0) {
                shape('tube', x, 0.884 + bend, width * 0.942 * side, 0.129, 0.121, 0.129, '#342e3a', Math.PI / 2);
                shape(
                    'reefRing',
                    x,
                    0.884 + bend,
                    (width * 0.942 + 0.074) * side,
                    0.148,
                    0.15,
                    0.18,
                    '#d99650',
                    Math.PI / 2,
                );
            }
            if (plank % 2 === 0) {
                box(x, 1.587 + bend, width * side, 0.081, 0.521, 0.088, '#824b33', 0, 0, -0.11);
            }
            if (plank < -1 || plank > 0) {
                box(x, 1.81 + bend, width * side, 0.569, 0.097, 0.102, '#bf8952', 0, x * 0.11 * side, pitch);
            }
        }
    }
    for (const side of [-1, 1]) {
        box(3.133 * side, 1.494 + 0.167 * side, 0, 0.19, 1.678, 0.973, '#703f36', 0, 0, -0.246 * side);
    }
    box(-2.379, 2.158, 0, 1.174, 0.796, 1.228, '#844332', 0, 0, -0.226);
    box(-2.36, 2.592, 0, 1.394, 0.158, 1.45, '#613d36', 0, 0, -0.248);
    for (const side of [-1, 1]) {
        for (const x of [-2.676, -2.351, -2.026]) {
            box(x, 2.18 - 0.204 * (x + 2.351), 0.613 * side, 0.213, 0.351, 0.069, '#263b49', 0, 0, -0.2);
        }
        reefGarland(scene, -2.513, 2.661, 0.702 * side, 0.961);
    }
}

// 船首饰、横桁和旧索均附着在船体局部坐标内，可整体搬动或旋转。
function reefWreck(scene) {
    reefHull(scene);
    const {shape} = scene;
    reefRod(scene, [0.017, 0.847, 0], [-1.217, 5.438, 0], 0.127, '#633d32');
    reefRod(scene, [-1.873, 4.237, 0], [1.092, 4.782, 0], 0.086, '#a4633f');
    reefRod(scene, [-1.564, 5.05, 0], [-0.615, 5.216, 0], 0.067, '#8a5336');
    shape('reefSail', 0, 0, 0, 1, 1, 1, '#ffe8bc');
    for (const [start, end] of [
        [
            [-1.125, 5.179, 0],
            [-2.861, 2.724, -0.475],
        ],
        [
            [-1.803, 4.237, 0],
            [-1.024, 1.661, 0.754],
        ],
        [
            [1.075, 4.759, 0],
            [2.462, 2.143, 0.294],
        ],
        [
            [0.029, 1.379, 0.818],
            [-1.177, 4.583, 0.014],
        ],
    ]) {
        reefRod(scene, start, end, 0.021, '#e7c28c', 'tube');
    }
    for (const [x, y, z, length] of [
        [-1.328, 1.429, 0.956, 0.819],
        [1.153, 1.562, 0.955, 0.737],
        [2.414, 2.097, 0.676, 1.146],
    ]) {
        reefGarland(scene, x, y, z, length);
    }
    const seahorse = [
        [2.779, 1.317, 0],
        [3.201, 1.961, 0],
        [3.477, 2.346, 0],
        [3.257, 2.654, 0],
        [3.346, 2.995, 0],
        [3.581, 3.126, 0],
    ];
    for (let step = 1; step < seahorse.length; step++) {
        reefRod(scene, seahorse[step - 1], seahorse[step], 0.141, '#f5a939');
        shape('rock', ...seahorse[step], 0.124, 0.126, 0.131, '#ffca54');
    }
    shape('round', 3.631, 3.091, 0, 0.26, 0.21, 0.182, '#ffca54');
    reefRod(scene, [3.719, 3.092, 0], [4.019, 2.934, 0], 0.107, '#f59b29');
    for (const side of [-1, 1]) {
        shape('round', 3.737, 3.128, side * 0.153, 0.052, 0.05, 0.047, '#462943');
    }
    for (let ridge = 0; ridge < 4; ridge++) {
        const angle = ridge * 0.44;
        const base = [3.62 - 0.283 * Math.sin(angle), 3.087 + 0.15 * Math.cos(angle), 0];
        const tip = [base[0] - 0.107 * Math.sin(angle), base[1] + 0.19 * Math.cos(angle), 0];
        reefRod(scene, base, tip, 0.083, '#dc8928');
    }
    scene.local(-0.493, 1.292, 0.764, 0.291, 0.718, () => reefFan(scene));
    scene.local(1.756, 1.493, -0.315, 0, 0.446, () => reefShelf(scene));
}

// 圆顶潜水屋仍对应农舍那一格。箱子和金币只组成门前装饰。
function reefScallop(scene, x, y, z, size) {
    scene.local(x, y, z, 0, size, () => {
        for (let n = -3; n <= 3; n++) {
            const a = n * 0.28;
            const extent = 1 - 0.041 * Math.abs(n);
            scene.shape(
                'round',
                Math.sin(a) * extent * 0.53,
                0.57 * extent * Math.cos(a),
                -0.023 * Math.abs(n),
                0.195,
                0.566 * extent,
                0.148,
                n % 2 ? '#ffcba1' : '#ffab7e',
                0,
                0,
                -a,
            );
        }
        scene.shape('round', 0, 0, 0, 0.342, 0.134, 0.166, '#d98260');
    });
}

function reefHome(scene, x, z, island, index) {
    const scale = 1.083 * portHomeScale(island, index);
    scene.shade(x, z, scale * 1.653, scale * 1.57);
    scene.local(x, 0.447, z, 0, scale, () => {
        const {box, shape, pole, orb} = scene;
        const brass = '#d6854b',
            peach = '#ffb07b';
        pole(0, 0.102, 0, 0.749, 0.202, '#b56545');
        shape('round', 0, 0.337, 0, 0.745, 0.711, 0.745, '#41b2b7');
        pole(0, 0.171, 0, 0.755, 0.09, brass);
        for (let n = 0; n < 8; n++) {
            // 拱形铜肋从底座向贝壳穹顶收拢，肋条中间安圆舷窗。
            scene.local(0, 0, 0, ((n + 0.5) * Math.PI) / 4, 1, () => {
                for (let i = 0; i < 12; i++) {
                    const a = (i + 0.5) * 0.132 - 0.224;
                    shape('round', 0, 0.337 + 0.717 * Math.sin(a), 0.747 * Math.cos(a), 0.021, 0.083, 0.023, peach, -a);
                }
                orb(0, 0.209, 0.742, 0.027, '#ffca67');
            });
        }
        for (const side of [-1, 1]) {
            scene.local(0, 0, 0, side * 0.884, 1, () => {
                shape('tube', 0, 0.516, 0.71, 0.164, 0.084, 0.164, '#85472b', Math.PI / 2);
                shape('tube', 0, 0.516, 0.762, 0.139, 0.021, 0.139, '#ffdc81', Math.PI / 2, 0, 0, true);
                shape('reefRing', 0, 0.516, 0.769, 0.158, 0.158, 0.237, brass);
                box(0, 0.516, 0.788, 0.02, 0.281, 0.018, '#95572d');
                box(0, 0.516, 0.788, 0.287, 0.02, 0.018, '#95572d');
                if (scene.bright) scene.glow(0, 0.516, 0.814, 0.895);
            });
            scene.local(0, 0, 0, side * 2, 1, () => portRoundWindow(scene, 0, 0.455, 0.74, 0.133, false));
        }
        for (let petal = 0; petal < 10; petal++)
            scene.local(0, 0, 0, petal * 0.62832, 1, () => {
                shape('round', 0, 1.009, 0.176, 0.087, 0.062, 0.156, petal % 2 ? peach : '#ef9974', 0.247);
            });
        reefScallop(scene, 0, 1.08, 0, 0.239);
        // 弯顶木门与半圆台阶。
        harborArch(scene, 0, 0.085, 0.734, 0.156, 0.387, '#bc6842', '#51897c');
        for (let k = -3; k <= 3; k++) {
            const height = 0.345 + Math.sqrt(0.156 ** 2 - (0.042 * k) ** 2);
            box(k * 0.042, 0.119 + height * 0.5, 0.812, 0.04, height, 0.028, k % 2 ? '#549891' : '#599f91');
        }
        for (let j = 0; j <= 6; j++) {
            const a = (j * Math.PI) / 6;
            orb(0.18 * Math.cos(a), 0.472 + 0.18 * Math.sin(a), 0.779, 0.013, '#ffd878');
        }
        orb(-0.101, 0.324, 0.862, 0.028, '#ef9527');
        reefScallop(scene, 0, 0.421, 0.841, 0.075);
        for (let k = 0; k < 2; k++)
            pole(0, 0.033 + 0.066 * k, 0.835 - 0.042 * k, 0.276 - 0.036 * k, 0.066, k ? '#ffe4b5' : '#ddab89');
        pole(0.514, 0.228, 0.767, 0.036, 0.456, '#c28554');
        shape('round', 0.514, 0.464, 0.767, 0.157, 0.138, 0.159, '#ffcaad');
        box(0.514, 0.414, 0.777, 0.284, 0.119, 0.242, '#f39874');
        box(0.514, 0.414, 0.912, 0.236, 0.055, 0.022, '#84452f');
        box(0.499, 0.402, 0.943, 0.165, 0.012, 0.081, '#fbe1b3', 0.184);
        for (let k = 0; k < 3; k++) shape('reefRing', 0.514, 0.461, 0.704 + 0.057 * k, 0.148, 0.129, 0.116, '#ffdfb3');
        reefRod(scene, [-0.36, 0.677, 0.61], [-0.36, 0.677, 0.869], 0.026, brass);
        pole(-0.36, 0.622, 0.871, 0.014, 0.131, '#8c5525');
        orb(-0.36, 0.531, 0.871, 0.091, '#ffe183');
        shape('reefRing', -0.36, 0.531, 0.871, 0.091, 0.091, 0.079, brass);
        if (scene.bright) scene.glow(-0.36, 0.533, 0.882, 0.813);
    });
}

function reefModel(scene, kind, paint = 0) {
    switch (kind) {
        case 'reefWreck':
            return reefWreck(scene);
        case 'reefGate':
            return reefGate(scene);
        case 'reefPillar':
            return reefPillar(scene);
        case 'reefFan':
            return scene.local(0, 0, 0, 0, 1.51, () => reefFan(scene, paint));
        case 'reefTube':
            return reefTube(scene);
        case 'reefShelf':
            return reefShelf(scene);
        case 'reefFlower':
            return reefFlower(scene);
        case 'reefStar':
            return reefStar(scene);
    }
}
