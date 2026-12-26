// 风车湾的白边绿墙小屋和红色谷仓共用木构架，塔身、吊桥也沿用同一组木色。
const windTimber = {
    chalk: '#fff0c9',
    wood: '#b87740',
    dark: '#71432b',
    blue: '#44868b',
    slate: '#306a70',
    red: '#ae4831',
    gold: '#f5b456',
    green: '#7fb978',
};

function windWindow(scene, x, y, z, width, height) {
    const {chalk, slate} = windTimber;
    const pane = scene.bright ? '#ffcb65' : slate;
    scene.box(x, y, z, width + 0.057, height + 0.057, 0.06, chalk);
    scene.box(x, y, z + 0.033, width, height, 0.023, pane, 0, 0, 0, scene.bright);
    scene.box(x, y, z + 0.055, 0.02, height, 0.02, chalk);
    scene.box(x, y, z + 0.055, width, 0.02, 0.02, chalk);
    scene.box(x, y - height * 0.5 - 0.023, z + 0.022, width + 0.084, 0.042, 0.1, chalk);
    if (scene.bright && !scene.preview) {
        scene.glow(x, y, z + 0.08, width * 4.3);
    }
}

function windGable(scene, house) {
    const {chalk, red, green, slate} = windTimber;
    const {box, shape} = scene;
    const wall = house ? green : red;
    const boards = house ? '#8abb78' : '#c75d46';
    const roof = house ? '#c8693f' : '#b96039';
    box(0, 0.548, 0, 1.992, 1.096, 1.663, wall);
    box(0, 0.075, 0, 2.065, 0.15, 1.706, '#8b7863');
    shape('gable', 0, 1.08, 0, 2, 0.805, 1.678, wall);
    // 斜瓦面上的每一排轻微覆盖下一排，屋脊和窗套用较浅的旧漆。
    for (const side of [-1, 1]) {
        box(side * 0.55, 1.444, 0, 1.458, 0.109, 1.99, roof, 0, 0, -side * 0.678);
        windRoof(scene, side, house);
        scene.local(0, 0, 0, (side * Math.PI) / 2, 1, () => {
            for (let slat = -5; slat <= 5; slat++) {
                box(slat * 0.144, 0.59, 1, 0.122, 0.879, 0.025, boards);
            }
            for (const end of [-1, 1]) {
                box(end * 0.833, 0.53, 1, 0.069, 1.067, 0.064, house ? chalk : windTimber.wood);
                windWindow(scene, end * 0.392, 0.596, 1.025, 0.301, 0.35);
            }
        });
        scene.local(0, 0, 0, side === 1 ? 0 : Math.PI, 1, () => {
            if (!house) {
                windBarnFront(scene);
                return;
            }
            windCottageFront(scene);
        });
    }
    shape('tube', 0, 1.944, 0, 0.092, 2.088, 0.093, '#c47847', Math.PI / 2);
    if (!house) {
        scene.orb(0, 2.037, 0.907, 0.094, chalk);
        return;
    }
    box(0.564, 1.728, -0.256, 0.226, 0.696, 0.266, '#e9cf9e');
    box(0.564, 2.063, -0.256, 0.283, 0.105, 0.331, chalk);
    box(0.564, 2.123, -0.256, 0.159, 0.022, 0.181, slate);
}

// 屋面比纸帆港更宽，按同一邻格净空换算主宅模型比例。
function windHomeScale(island, index) {
    return island ? portHomeScale(island, index) * 0.741 : 1.15;
}

function windHome(scene, x, z, island, index) {
    const {box} = scene;
    const size = windHomeScale(island, index);
    scene.local(x, 0.448, z, -0.135, size, () => {
        windGable(scene, true);
        box(0, 0.073, 1.025, 0.937, 0.146, 0.227, '#dcae7d');
        box(0, 0.042, 1.192, 0.77, 0.083, 0.19, '#dfc495');
        scene.local(-0.66, 0, 1.232, 0, 1, () => {
            scene.shape('pot', 0, 0.103, 0, 0.122, 0.209, 0.122, '#be7044', Math.PI);
            scene.pole(0, 0.189, 0, 0.139, 0.057, '#df8a57');
            windGeraniums(scene, 0, 0.254, 0, 0.117);
        });
        if (!scene.preview) {
            scene.buildingSmoke.push([x + 0.593 * size, 0.448 + 2.125 * size, z - 0.177 * size]);
        }
    });
}

function windMillTower(scene) {
    const {chalk, wood, dark, slate, blue, gold} = windTimber;
    const {shape, box, pole} = scene;
    pole(0, 0.556, 0, 1.141, 1.115, '#f6deaa');
    pole(0, 0.091, 0, 1.188, 0.183, '#b59c77');
    shape('pot', 0, 2.35, 0, 0.978, 2.482, 0.978, chalk);
    pole(0, 1.125, 0, 1.442, 0.184, dark);
    pole(0, 1.248, 0, 1.454, 0.086, '#bf8448');
    for (let post = 0; post < 12; post++) {
        scene.local(0, 0, 0, (post * Math.PI) / 6, 1, () => {
            box(0.31, 0.906, 1.133, 0.091, 0.62, 0.104, wood, 0.52);
            box(0.368, 1.491, 1.378, 0.06, 0.507, 0.06, wood);
            box(0, 1.714, 1.378, 0.755, 0.059, 0.067, dark);
            box(0, 1.477, 1.378, 0.755, 0.042, 0.049, wood);
            box(0.36, 0.893, 1.228, 0.067, 0.573, 0.071, dark, 0.589);
            box(0, 1.336, 1.378, 0.755, 0.029, 0.046, wood);

            if (post % 3 === 0) {
                box(0, 0.425, 1.138, 0.51, 0.849, 0.08, dark);
                box(0, 0.386, 1.181, 0.408, 0.767, 0.038, blue);
                shape('tube', 0, 0.773, 1.154, 0.253, 0.081, 0.253, dark, Math.PI / 2);
                shape('tube', 0, 0.771, 1.201, 0.204, 0.034, 0.204, blue, Math.PI / 2);
                windWindow(scene, 0, 0.695, 1.214, 0.172, 0.169);
                box(0, 0.073, 1.295, 0.648, 0.146, 0.304, '#ccb18f');
                scene.orb(0.119, 0.483, 1.224, 0.029, gold);
                windWindow(scene, 0, 2.237, 0.867, 0.176, 0.326);
                shape('tube', 0, 2.41, 0.877, 0.113, 0.054, 0.11, dark, Math.PI / 2);
                box(0, 2.981, 0.788, 0.062, 0.176, 0.062, dark, -0.113);
            }
        });
    }
    // 帽檐基座遮住塔身接缝，转轴从帽檐中央穿出。
    pole(0, 3.483, 0, 0.813, 0.151, dark);
    shape('round', 0, 3.542, 0, 0.939, 0.937, 0.998, '#398188');
    pole(0, 3.547, 0, 0.951, 0.134, '#356e75');
    pole(0, 4.446, 0, 0.148, 0.085, slate);
    scene.orb(0, 4.59, 0, 0.13, gold);
    for (let seam = 0; seam < 12; seam++) {
        scene.local(0, 3.571, 0, (seam * Math.PI) / 6, 1, () => {
            for (let strip = 0; strip < 5; strip++) {
                const angle = (strip + 0.5) * 0.292;
                const height = Math.sin(angle) * 0.901;
                const radius = Math.cos(angle) * 0.947;
                shape('tube', 0, height, radius, 0.018, 0.289, 0.02, '#498c8d', -angle);
            }
        });
    }
    shape('tube', 0, 3.782, 1.181, 0.154, 1.136, 0.154, wood, Math.PI / 2);
    shape('tube', 0, 3.782, 0.896, 0.207, 0.249, 0.207, gold, Math.PI / 2);
}

function windVanes(scene, phase) {
    const {dark, wood, gold} = windTimber;
    for (let blade = 0; blade < 4; blade++) {
        const angle = phase + (blade * Math.PI) / 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        function board(offset, radial, depth, width, length, thickness, color) {
            const east = offset * cos - radial * sin;
            const height = radial * cos + offset * sin;
            scene.box(east, height, depth, width, length, thickness, color, 0, 0, angle);
        }
        board(0, 1.471, 0, 0.106, 2.958, 0.103, wood);
        board(0.652, 1.751, -0.011, 0.041, 2.343, 0.051, wood);
        for (let fold = 0; fold < 6; fold++) {
            const linen = fold % 2 ? '#fff6dc' : '#fffbee';
            board(0.336, 0.787 + fold * 0.384, 0, 0.596, 0.387, 0.052, linen);
            board(0.336, 0.596 + fold * 0.384, 0.027, 0.593, 0.014, 0.016, '#ebd5b3');
        }
        for (const band of [2.417, 2.706]) {
            board(0.336, band, 0.039, 0.599, 0.144, 0.021, '#ff7856');
            board(0.336, band, -0.039, 0.599, 0.144, 0.021, '#ff7856');
        }
        board(0.301, 2.907, 0, 0.709, 0.036, 0.062, dark);
        board(0, 0.486, 0.019, 0.12, 0.094, 0.111, gold);
    }
    scene.shape('tube', 0, 0, 0, 0.298, 0.295, 0.298, dark, Math.PI / 2);
    scene.shape('tube', 0, 0, 0.15, 0.22, 0.123, 0.22, wood, Math.PI / 2);
    scene.orb(0, 0, 0.213, 0.143, gold);
}

function windWheel(scene) {
    scene.local(0, 3.782, 1.757, 0, 1, () => {
        if (scene.preview || !scene.dials) {
            windVanes(scene, 0.61);
            return;
        }
        // 单独给轮轴套用外层缩放和朝向，叶片只绕自身法线旋转。
        const base = scene.frameAt();
        const rotor = scene.portGroup(() => windVanes(scene, 0));
        base.decompose(rotor.position, rotor.quaternion, rotor.scale);
        const yaw = Math.atan2(base.elements[8], base.elements[10]);
        const phase = 0.882 + 0.332 * Math.sin(rotor.position.x);
        const speed = 0.192 / Math.sqrt(rotor.scale.x);
        function turn(seconds) {
            const breeze = 0.062 * Math.sin(seconds * 0.734 + phase);
            rotor.rotation.set(0, yaw, phase - seconds * speed + breeze, 'YXZ');
        }
        turn(0);
        scene.clock.push(turn);
    });
}

function windMill(scene) {
    scene.local(0, 0, 0, 0, 1.152, () => windMillBase(scene));
}

function windMillBase(scene) {
    const {shape, box} = scene;
    shape('round', 0, 0.015, 0, 1.926, 0.522, 1.814, scene.weather === 'snow' ? '#d9e6cb' : '#94bb48');
    for (let step = 0; step < 3; step++) {
        box(0, 0.398 - step * 0.123, 1.361 + step * 0.184, 0.837, 0.138, 0.229, '#dcb578');
    }
    for (const side of [-1, 1]) {
        windGeraniums(scene, side * 1.083, 0.402, 1.072, 0.376);
    }
    scene.local(0, 0.423, 0, 0, 1, () => {
        windMillTower(scene);
        windWheel(scene);
    });
}

function windHay(scene) {
    for (const [east, up] of [
        [-0.398, 0.389],
        [0.398, 0.389],
        [0, 1.069],
    ]) {
        scene.shape('tube', east, up, 0, 0.395, 0.939, 0.395, '#e6ac4b', Math.PI / 2);
        for (const side of [-1, 1]) {
            scene.shape('tube', east, up, side * 0.316, 0.406, 0.049, 0.406, '#ad7543', Math.PI / 2);
            for (let roll = 0; roll < 5; roll++) {
                const radius = 0.372 - roll * 0.074;
                const straw = roll % 2 ? '#dda448' : '#f4c76a';
                scene.shape('tube', east, up, side * (0.472 + roll * 0.009), radius, 0.019, radius, straw, Math.PI / 2);
            }
        }
    }
}

function windPoplar(scene) {
    const shades =
        scene.season === 2
            ? ['#8d8031', '#b89038', '#d49938', '#e9b442']
            : ['#59883c', '#689739', '#80ad42', '#abc853'];
    scene.shape('pot', 0, 0.817, 0, 0.122, 1.642, 0.123, '#845537');
    scene.shape('round', 0, 1.927, 0, 0.503, 1.221, 0.486, shades[1]);
    for (let leaf = 0; leaf < 36; leaf++) {
        const angle = leaf * 2.401;
        const offset = Math.sin((Math.PI * (leaf + 4)) / 42);
        const east = 0.419 * offset * Math.cos(angle);
        const south = 0.407 * offset * Math.sin(angle);
        const color = scene.weather === 'snow' && leaf > 24 ? '#def3ee' : shades[Math.floor(leaf / 9)];
        scene.shape('round', east, 0.956 + leaf * 0.059, south, 0.183, 0.373, 0.196, color, 0.204, -angle, 0.137);
        if (leaf % 2) {
            scene.shape(
                'rock',
                east * 1.343,
                0.928 + leaf * 0.059,
                south * 1.343,
                0.089,
                0.206,
                0.103,
                color,
                0,
                -angle,
                0.517,
            );
        }
    }
}

const windBlooms = ['#e67865', '#fff0c2', '#fa997f', '#ffc561', '#a85758'];

function windTulips(scene, paint) {
    scene.box(0, 0.064, 0, 1.168, 0.127, 0.637, '#704723');
    for (const row of [-1, 1]) {
        scene.box(0, 0.083, row * 0.306, 1.192, 0.165, 0.073, '#bd8346');
        for (let column = -2; column <= 2; column++) {
            const east = column * 0.229;
            const south = row * 0.143;
            const up = 0.457 + 0.034 * Math.sin(column * 3.412 + row);
            scene.pole(east, 0.26, south, 0.019, 0.273, '#336636');
            scene.shape('rock', east + 0.049, 0.265, south, 0.049, 0.123, 0.041, '#7b9630', 0, 0, -0.457);
            scene.shape('pot', east, up, south, 0.094, 0.16, 0.094, windBlooms[paint], Math.PI);
            scene.shape('boulder', east, up + 0.068, south, 0.064, 0.028, 0.066, '#ffbc3c');
        }
    }
}

function windLift(scene) {
    const {chalk, wood, blue, slate, gold} = windTimber;
    const {box, shape} = scene;
    for (let board = -9; board <= 9; board++) {
        const crown = 0.145 * (1 - (board / 9) ** 2);
        box(
            board * 0.231,
            0.504 + crown,
            0,
            0.226,
            0.116,
            1.156,
            board % 2 ? '#c28a50' : '#d6a362',
            0,
            0,
            -0.015 * board,
        );
    }
    for (const edge of [-1, 1]) {
        const south = edge * 0.587;
        for (const end of [-1, 1]) {
            box(end * 1.08, 0.495, south, 2.196, 0.206, 0.161, wood, 0, 0, -end * 0.066);
            box(end * 1.08, 0.855, south, 2.196, 0.069, 0.067, blue, 0, 0, -end * 0.066);
            box(end * 1.08, 0.996, south, 2.196, 0.063, 0.078, chalk, 0, 0, -end * 0.066);
            for (let span = 0; span < 4; span++) {
                const distance = 0.252 + span * 0.522;
                box(end * distance, 0.859 - distance * 0.065, south, 0.042, 0.477, 0.041, chalk);
            }
            box(end * 0.886, 1.259, south, 0.128, 2.491, 0.148, chalk);
            box(end * 0.886, 0.491, south, 0.207, 1.031, 0.196, blue);
            box(end * 2.059, 0.683, south, 0.077, 0.759, 0.089, chalk);
            box(end * 1.051, 2.382, south, 1.962, 0.122, 0.127, chalk, 0, 0, -end * 0.171);
            box(end * 1.936, 2.203, south, 0.214, 0.229, 0.159, slate);
            box(end * 0.089, 1.603, south, 0.025, 1.876, 0.027, slate);
            box(end * 1.375, 1.926, south, 0.045, 1.258, 0.046, wood, 0, 0, -end * 0.898);
            box(end * 0.886, 1.143, south, 0.157, 0.065, 0.169, slate);
            shape('tube', end * 0.886, 2.414, south, 0.109, 0.229, 0.109, gold, Math.PI / 2);
        }
        box(edge * 0.886, 2.271, 0, 0.149, 0.138, 1.365, blue);
        box(edge * 1.936, 2.216, 0, 0.166, 0.168, 1.266, chalk);
    }
}

function windModel(scene, kind, paint = 0) {
    switch (kind) {
        case 'windMill':
            return windMill(scene);
        case 'windBarn':
            return windGable(scene, false);
        case 'windPoplar':
            return windPoplar(scene);
        case 'windTulips':
            return windTulips(scene, paint);
        case 'windHay':
            return windHay(scene);
        case 'windLift':
            return windLift(scene);
    }
}

function windRoof(scene, side, house) {
    const colors = house ? ['#c76b3d', '#da7b43', '#cf6b3f'] : ['#b95c38', '#bd693f', '#c77342'];
    for (let row = 0; row < 6; row++) {
        const east = (0.094 + row * 0.188) * side;
        const height = 1.943 - Math.abs(east) * 0.803;
        for (let tile = -5; tile <= 5; tile++) {
            const tint = colors[Math.floor(portNoise(row, tile) * 3)];
            scene.shape('tube', east, height, tile * 0.18, 0.101, 0.257, 0.102, tint, 0, 0, side * 0.891);
        }
    }
    scene.box(side * 1.094, 1.009, 0, 0.084, 0.089, 2.061, '#934c2c');
}

function windBarnFront(scene) {
    const {box, shape} = scene;
    const {red, chalk, dark} = windTimber;
    for (let board = -6; board <= 6; board++) {
        const x = board * 0.145;
        const height = 1.714 - 0.804 * Math.abs(x);
        box(x, 0.13 + height / 2, 0.845, 0.137, height, 0.041, board % 2 ? '#cc6043' : '#bb5136');
    }
    box(0, 0.529, 0.891, 1.068, 1.047, 0.064, dark);
    box(0, 1.086, 0.944, 1.229, 0.079, 0.08, chalk);
    for (const side of [-1, 1]) {
        box(side * 0.563, 1.467, 0.998, 1.485, 0.086, 0.109, chalk, 0, 0, -side * 0.678);
        box(side * 0.528, 0.539, 0.946, 0.079, 1.078, 0.074, chalk);
        box(side * 0.256, 0.532, 0.944, 0.467, 1.008, 0.063, red);
        box(0, 0.533, 0.997 + side * 0.005, 0.09, 1.377, 0.063, chalk, 0, 0, side * 0.787);
    }
    box(0, 1.416, 0.954, 0.137, 0.074, 0.187, dark);
    shape('cone', 0, 1.369, 1.026, 0.141, 0.114, 0.141, dark);
    shape('round', 0, 1.265, 1.027, 0.089, 0.092, 0.089, '#ffde78', 0, 0, 0, scene.bright);
    if (scene.bright && !scene.preview) {
        scene.glow(0, 1.267, 1.036, 1.075);
    }
}

function windCottageFront(scene) {
    const {box, shape, orb} = scene;
    const {green, chalk, blue, gold} = windTimber;
    for (let slat = -7; slat <= 7; slat++) {
        const x = slat * 0.13;
        const height = 1.725 - Math.abs(x) * 0.802;
        box(x, 0.12 + height / 2, 0.847, 0.119, height, 0.058, slat % 2 ? '#99c783' : '#98cc87');
    }
    box(0, 0.355, 0.899, 0.519, 0.715, 0.062, chalk);
    box(0, 0.341, 0.958, 0.426, 0.692, 0.066, blue);
    shape('tube', 0, 0.708, 0.903, 0.262, 0.079, 0.262, chalk, Math.PI / 2);
    shape('tube', 0, 0.691, 0.944, 0.213, 0.094, 0.213, blue, Math.PI / 2);
    windWindow(scene, 0, 0.671, 1.005, 0.165, 0.183);
    orb(0.142, 0.41, 1.013, 0.038, gold);
    // 钟形山墙的白色滚边由一段曲线生成，和侧面筒瓦分开收口。
    const contour = new THREE.CatmullRomCurve3(
        [
            [0, 2.017],
            [0.212, 1.947],
            [0.365, 1.675],
            [0.601, 1.558],
            [0.738, 1.314],
            [0.969, 1.176],
            [1.079, 0.989],
        ].map(([x, y]) => new THREE.Vector3(x, y, 1.034)),
    );
    const points = contour.getPoints(15);
    shape('gable', 0, 1.084, 0.951, 2.122, 0.911, 0.114, green);
    for (const side of [-1, 1]) {
        for (let i = 1; i < points.length; i++) {
            const from = points[i - 1];
            const to = points[i];
            const angle = Math.atan2(to.y - from.y, (to.x - from.x) * side);
            box(
                (side * (to.x + from.x)) / 2,
                (to.y + from.y) / 2,
                1.032,
                from.distanceTo(to) + 0.047,
                0.106,
                0.113,
                chalk,
                0,
                0,
                angle,
            );
        }
        for (const offset of [-0.216, 0.216]) {
            box(side * 0.627 + offset, 0.629, 0.909, 0.103, 0.331, 0.038, blue);
        }
        windWindow(scene, side * 0.627, 0.636, 0.921, 0.276, 0.307);
        box(side * 0.627, 0.266, 0.964, 0.453, 0.157, 0.171, '#bc7445');
        windGeraniums(scene, side * 0.627, 0.361, 1.008, 0.147);
    }
    windWindow(scene, 0, 1.329, 1.031, 0.247, 0.258);
    orb(0, 2.128, 1.034, 0.085, chalk);
}

function windGeraniums(scene, x, y, z, size) {
    for (let stem = 0; stem < 7; stem++) {
        const phase = stem * 2.41;
        const east = x + Math.cos(phase) * size * 0.876;
        const south = z + Math.sin(phase) * size * 0.478;
        const height = y + Math.sin(stem * 1.98) * size * 0.31;
        scene.shape(
            'round',
            east,
            height,
            south,
            size * 0.616,
            size * 0.671,
            size * 0.61,
            stem % 2 ? '#739736' : '#8eb842',
        );
        scene.shape(
            'rock',
            east,
            height + size * 0.622,
            south + size * 0.21,
            size * 0.383,
            size * 0.308,
            size * 0.347,
            stem % 2 ? '#ed7e75' : '#ffb095',
        );
    }
}
