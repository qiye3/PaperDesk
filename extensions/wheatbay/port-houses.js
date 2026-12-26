// 房屋在脚点附近建模。港街与庭院共享檐口、窗框和店招，缩放及朝向由布局决定。
function portWindow(scene, x, y, z, width, height, shutter, flowers = false) {
    const {box, glow, bright} = scene;
    const {milk, beam, glass, cedar} = portPaint;
    box(x, y, z, width + 0.052, height + 0.05, 0.04, beam);
    box(x, y, z + 0.025, width, height, 0.022, bright ? '#ffd471' : glass, 0, 0, 0, bright);
    box(x, y, z + 0.045, 0.022, height, 0.025, milk);
    box(x, y + 0.022, z + 0.046, width, 0.022, 0.024, milk);
    box(x, y - height / 2 - 0.027, z + 0.04, width + 0.096, 0.036, 0.1, cedar);
    if (bright) {
        glow(x, y, z + 0.084, width * 2.4);
    }
    if (shutter) {
        for (const side of [-1, 1]) {
            const center = x + side * (width * 0.5 + 0.072);
            box(center, y, z, 0.09, height + 0.028, 0.033, shutter);
            for (const offset of [-0.27, 0.27]) {
                box(center, y + height * offset, z + 0.022, 0.094, 0.021, 0.021, beam);
            }
        }
    }
    if (flowers) {
        box(x, y - height / 2 - 0.048, z + 0.088, width + 0.04, 0.081, 0.096, '#bb5233');
        for (let bud = 0; bud < 7; bud++) {
            const east = x + width * (bud / 6 - 0.5);
            scene.orb(east, y - height / 2 + 0.009, z + 0.091, 0.05, '#5c883b');
            scene.orb(
                east,
                y - height / 2 + 0.052 + 0.031 * Math.sin(4 * bud),
                z + 0.11,
                0.032,
                bud % 2 ? '#ffc538' : '#fff5c4',
            );
        }
    }
}

function portRoundWindow(scene, x, y, z, radius, clock) {
    const {ink, milk, honey} = portPaint;
    const {shape, box, bright} = scene;
    shape('tube', x, y, z, radius, 0.045, radius, ink, Math.PI / 2);
    const face = clock ? milk : '#498697';
    shape(
        'tube',
        x,
        y,
        z + 0.026,
        radius * 0.8,
        0.02,
        radius * 0.8,
        bright ? '#ffe69c' : face,
        Math.PI / 2,
        0,
        0,
        bright,
    );
    if (clock) {
        for (let tick = 0; tick < 12; tick++) {
            const angle = (tick * Math.PI) / 6;
            scene.orb(x + radius * 0.65 * Math.sin(angle), y + radius * 0.65 * Math.cos(angle), z + 0.05, 0.013, ink);
        }
        if (scene.dials) {
            scene.dials.push({base: scene.frameAt(), x, y, z, radius});
        } else {
            box(x + 0.027, y + 0.025, z + 0.05, 0.021, 0.088, 0.024, ink, 0, 0, -0.78);
            box(x - 0.042, y + 0.025, z + 0.05, 0.021, 0.11, 0.024, ink, 0, 0, 1.07);
        }
        scene.orb(x, y, z + 0.074, 0.026, honey);
    } else {
        box(x, y, z + 0.05, 0.02, radius * 1.72, 0.022, milk);
        box(x, y, z + 0.05, radius * 1.72, 0.02, 0.022, milk);
    }
}

function portRoof(scene, wallHeight, roof, ridge) {
    const {box, shape} = scene;
    const {milk, wood, beam} = portPaint;
    shape('gable', 0, wallHeight, 0, 1, 0.52, 0.85, milk);
    const slope = Math.PI / 4;
    for (const side of [-1, 1]) {
        const angle = -side * slope;
        box(side * 0.297, wallHeight + 0.219, 0, 0.891, 0.074, 1.08, beam, 0, 0, angle);
        for (let row = 0; row < 5; row++) {
            const across = 0.56 - row * 0.124;
            box(across * side, wallHeight + 0.58 - across, 0, 0.197, 0.062, 1.064, roof, 0, 0, angle * 0.9);
        }
        if (scene.weather === 'snow' && !scene.preview) {
            box(side * 0.253, wallHeight + 0.389, 0, 0.656, 0.042, 1.04, '#f1faff', 0, 0, angle);
            for (let strip = 0; strip < 6; strip++) {
                const offset = 0.49 + 0.047 * Math.sin(strip * 2.7);
                box(
                    side * offset,
                    wallHeight + 0.64 - offset,
                    strip * 0.17 - 0.42,
                    0.18,
                    0.044,
                    0.17,
                    '#e0edf6',
                    0,
                    0,
                    angle,
                );
            }
        }
        for (let seam = -3; seam <= 3; seam++) {
            box(side * 0.306, wallHeight + 0.31, seam * 0.149, 0.879, 0.035, 0.026, ridge, 0, 0, angle);
        }
        for (const end of [-1, 1]) {
            box(side * 0.308, wallHeight + 0.259, end * 0.536, 0.892, 0.065, 0.043, wood, 0, 0, angle);
            box(side * 0.308, wallHeight + 0.3, end * 0.54, 0.907, 0.041, 0.05, ridge, 0, 0, angle);
        }
        box(side * 0.613, wallHeight - 0.048, 0, 0.042, 0.058, 1.097, ridge);
    }
    shape('tube', 0, wallHeight + 0.62, 0, 0.052, 1.134, 0.052, ridge, Math.PI / 2);
    box(0.301, wallHeight + 0.465, -0.21, 0.151, 0.483, 0.172, '#ce7950');
    box(0.301, wallHeight + 0.718, -0.21, 0.195, 0.069, 0.206, '#ffe2ad');
    box(0.301, wallHeight + 0.76, -0.21, 0.142, 0.022, 0.147, beam);
    scene.smokeOutlet?.(0.301, wallHeight + 0.79, -0.21);
}

function portDoor(scene, x, paint) {
    const {box, shape, orb} = scene;
    const {beam, milk, honey} = portPaint;
    box(x, 0.29, 0.445, 0.308, 0.58, 0.055, beam);
    box(x, 0.29, 0.484, 0.25, 0.54, 0.03, paint);
    for (const sign of [-1, 1]) {
        box(x + sign * 0.081, 0.163, 0.506, 0.013, 0.256, 0.02, beam);
    }
    shape('tube', x, 0.414, 0.509, 0.073, 0.025, 0.073, milk, Math.PI / 2);
    shape('tube', x, 0.414, 0.53, 0.054, 0.02, 0.054, scene.bright ? honey : '#2b5162', Math.PI / 2);
    orb(x + 0.088, 0.26, 0.526, 0.023, honey);
    box(x, 0.047, 0.533, 0.385, 0.084, 0.176, '#b79678');
    box(x, 0.025, 0.648, 0.431, 0.05, 0.082, '#e5cda3');
}

function portAwning(scene, width, height, depth, color) {
    const {box, shape} = scene;
    const strips = 9;
    for (let index = 0; index < strips; index++) {
        const offset = ((index - 4) * width) / strips;
        const stripe = index % 2 ? '#fff1ca' : color;
        box(offset, height, depth, width / strips + 0.001, 0.042, 0.48, stripe, 0.36);
        shape('tube', offset, height - 0.089, depth + 0.222, (width / strips) * 0.5, 0.049, 0.071, stripe, Math.PI / 2);
    }
}

// 半圆门窗把顶拱、百叶和圆窗共用一套用料。台阶按门宽向外逐级收小。
function harborArch(scene, x, y, z, radius, height, trim, fill, door = false) {
    const {box, shape} = scene;
    const glass = scene.bright && !door;
    const top = y + height;
    for (const [extra, depth, tint] of [
        [0.037, 0, trim],
        [0, 0.022, glass ? '#ffd482' : fill],
    ]) {
        const r = radius + extra;
        const glowing = glass && extra === 0;
        shape('tube', x, top, z + depth, r, 0.056, r, tint, Math.PI / 2, 0, 0, glowing);
        box(x, y + height / 2, z + depth, r * 2, height, 0.059, tint, 0, 0, 0, glowing);
    }
    if (door) {
        for (const side of [-1, 1]) {
            box(
                x + side * radius * 0.44,
                top - 0.027,
                z + 0.057,
                radius * 0.7,
                radius * 0.91,
                0.018,
                scene.bright ? '#ffcd70' : '#e5bc72',
                0,
                0,
                0,
                scene.bright,
            );
            box(x + side * radius * 0.44, y + height * 0.34, z + 0.058, radius * 0.67, height * 0.39, 0.022, trim);
            scene.orb(x + side * 0.037, y + height * 0.62, z + 0.087, 0.021, '#efb950');
        }
        box(x, y + height * 0.59, z + 0.052, 0.014, height * 1.17, 0.022, '#65432f');
        for (let k = 0; k < 3; k++)
            box(
                x,
                y + 0.016 + k * 0.035,
                z + 0.185 - k * 0.05,
                radius * 2 + 0.23 - k * 0.046,
                0.046,
                0.14,
                k % 2 ? '#e4b589' : '#ffe4af',
            );
    } else {
        box(x, y + height * 0.66, z + 0.059, 0.016, height + radius, 0.022, trim);
        box(x, top - 0.026, z + 0.061, radius * 2, 0.019, 0.026, trim);
        box(x, y, z + 0.055, 2 * radius + 0.121, 0.047, 0.118, '#ffe1a5');
    }
}

function harborPost(scene, paint) {
    const {shape, box, pole, orb} = scene;
    const roof = ['#418e87', '#3a9690', '#cb6450', '#687fa9', '#649356'][paint];
    const edge = '#f6d599',
        milk = '#fff0cb',
        shadow = '#ba7f48',
        frame = '#956137';
    // 奶油色石基与双侧窗。背面也有窗户、檐口和门廊。
    box(0, 0.436, 0, 1.82, 0.844, 0.801, milk);
    box(0, 0.08, 0, 1.884, 0.127, 0.852, '#dfac79');
    for (const side of [-1, 1]) {
        scene.local(side * 0.918, 0, 0, (side * Math.PI) / 2, 1, () => {
            for (const step of [-0.174, 0.174]) harborArch(scene, step, 0.28, 0.002, 0.092, 0.231, frame, '#527e79');
        });
        scene.local(0, 0, 0, side === 1 ? 0 : Math.PI, 1, () => {
            for (const end of [-1, 1]) {
                box(end * 0.868, 0.459, 0.406, 0.066, 0.751, 0.072, edge);
                harborArch(scene, end * 0.631, 0.296, 0.413, 0.101, 0.234, frame, '#5d918b');
                scene.local(end * 0.636, 0, 0.52, 0, 0.84, () => flowerTub(scene, end === 1 ? '#ea95aa' : '#ffcb4f'));
            }
            box(0, 0.813, 0.41, 1.895, 0.06, 0.076, edge);
            box(0, 0.543, 0.454, 0.774, 1.066, 0.151, '#ffeab6');
            shape('gable', 0, 1.062, 0.46, 0.824, 0.241, 0.18, milk);
            for (const end of [-1, 1]) {
                box(end * 0.352, 0.526, 0.551, 0.067, 1.02, 0.068, edge);
                box(end * 0.21, 1.18, 0.48, 0.536, 0.07, 0.235, '#bc8550', 0, 0, -end * 0.515);
                box(end * 0.21, 1.201, 0.494, 0.542, 0.056, 0.249, milk, 0, 0, -end * 0.515);
                box(end * 0.319, 0.653, 0.608, 0.064, 0.131, 0.079, '#6f492e');
                shape(
                    'round',
                    end * 0.319,
                    0.682,
                    0.646,
                    0.042,
                    0.065,
                    0.045,
                    scene.bright ? '#ffda77' : '#eeaf50',
                    0,
                    0,
                    0,
                    scene.bright,
                );
                if (scene.bright) scene.glow(end * 0.319, 0.68, 0.683, 0.61);
            }
            harborArch(scene, 0, 0.08, 0.55, 0.181, 0.445, frame, '#388279', true);
            box(0, 0.963, 0.566, 0.313, 0.21, 0.054, '#cf9148');
            portEnvelope(scene, 0, 0.963, 0.6, 1.29);
        });
        box(0, 0.978, side * 0.237, 1.95, 0.099, 0.596, roof, side * 0.55);
        for (let i = -8; i <= 8; i++) box(i * 0.111, 1.016, side * 0.241, 0.021, 0.052, 0.597, '#74b9ae', side * 0.55);
    }
    box(0, 1.173, 0, 1.934, 0.069, 0.082, roof);
    // 四面走时的钟仓，铜肋青瓦圆顶。
    box(0, 1.337, 0, 0.535, 0.791, 0.533, milk);
    for (let index = 0; index < 4; index++)
        scene.local(0, 0, 0, (index * Math.PI) / 2, 1, () => {
            box(0.244, 1.421, 0.265, 0.043, 0.555, 0.04, edge);
            portRoundWindow(scene, 0, 1.485, 0.269, 0.176, true);
        });
    box(0, 1.733, 0, 0.609, 0.06, 0.612, shadow);
    box(0, 1.778, 0, 0.638, 0.055, 0.636, milk);
    pole(0, 1.838, 0, 0.36, 0.066, '#206264');
    shape('round', 0, 1.835, 0, 0.335, 0.329, 0.335, roof);
    for (let i = 0; i < 10; i++)
        scene.local(0, 1.838, 0, (i * Math.PI) / 5, 1, () => {
            for (let j = 0; j < 5; j++) {
                const a = (j + 0.5) * 0.29;
                box(0, 0.333 * Math.sin(a), 0.333 * Math.cos(a), 0.019, 0.104, 0.023, '#82bdb1', -a);
            }
        });
    pole(0, 2.188, 0, 0.026, 0.257, '#955923');
    orb(0, 2.185, 0, 0.057, '#f9c04f');
    box(0.077, 2.294, 0, 0.154, 0.088, 0.018, '#d4593c', 0, 0, -0.08);
}

function flowerTub(scene, color) {
    scene.shape('pot', 0, 0.105, 0, 0.125, 0.208, 0.125, '#bd663d', Math.PI);
    scene.pole(0, 0.199, 0, 0.143, 0.061, '#ef9962');
    for (let index = 0; index < 7; index++) {
        const angle = index * 2.4;
        const x = 0.114 * Math.cos(angle),
            z = 0.115 * Math.sin(angle);
        scene.orb(x, 0.246, z, 0.078, '#678c40');
        scene.orb(x * 0.78, 0.327 + 0.043 * Math.sin(index), z * 0.78, 0.057, index % 4 ? color : '#fff6d8');
    }
}

function portHouse(scene, kind, paint = 0) {
    if (kind === 'post') return harborPost(scene, paint);
    const {box, shape} = scene;
    const preset = {
        cottage: ['#d56b43', '#f79063', '#fff0cc', '#48857a'],
        bakery: ['#638cc0', '#85abe4', '#ffb381', '#d86b46'],
        inn: ['#77a267', '#91b974', '#ffdf9b', '#619863'],
        shop: ['#c95632', '#e77747', '#ffedbc', '#d55832'],
    };
    const [roof, ridge, wall, door] = [
        preset[kind],
        ['#4f8e9c', '#80b5b3', '#ffedb4', '#d0893e'],
        ['#c86263', '#f4a385', '#ffe3c9', '#a76155'],
        ['#6d80a6', '#98b8d7', '#f3dbbb', '#6488a7'],
        ['#ca6842', '#f1a476', '#fff1ce', '#5d9488'],
    ][paint];
    const height = kind === 'inn' ? 1.13 : 0.91;
    box(0, height / 2, 0, 1, height, 0.852, wall);
    box(0, 0.079, 0, 1.057, 0.137, 0.897, '#d09864');
    box(0, height - 0.037, 0, 1.087, 0.065, 0.943, '#fff4d4');
    for (const side of [-1, 1]) {
        for (const end of [-1, 1]) box(side * 0.47, height / 2, end * 0.42, 0.066, height, 0.057, '#fbdda4');
        scene.local(side * 0.503, 0, 0, (side * Math.PI) / 2, 1, () =>
            harborArch(scene, 0, 0.311, 0.014, 0.149, 0.25, '#955c3b', '#6199a3'),
        );
    }
    scene.local(0, 0, 0, Math.PI, 1, () => portWindow(scene, 0, 0.514, 0.432, 0.242, 0.292, door, true));
    portRoof(scene, height, roof, ridge);
    harborArch(scene, -0.181, 0.047, 0.441, 0.132, 0.416, '#905331', door, true);
    harborArch(scene, 0.221, 0.281, 0.437, 0.116, 0.206, '#986036', '#508697');
    harborArch(scene, 0, height + 0.019, 0.451, 0.086, 0.105, '#9b6036', '#5d999a');
    if (kind !== 'cottage') portAwning(scene, 0.885, 0.745, 0.598, kind === 'bakery' ? '#ea9371' : door);
    if (kind === 'inn') {
        for (const dx of [-0.243, 0.243]) portWindow(scene, dx, 0.94, 0.437, 0.147, 0.16, null);
    }
    scene.local(0.326, 0, 0.618, 0, 0.811, () => flowerTub(scene, kind === 'shop' ? '#f68ba5' : '#ffc745'));
}

function portEnvelope(scene, x, y, z, scale) {
    scene.local(x, y, z, 0, scale, () => {
        scene.box(0, 0, 0, 0.183, 0.126, 0.022, portPaint.milk);
        for (const side of [-1, 1]) {
            scene.box(0.043 * side, 0.018, 0.015, 0.11, 0.012, 0.012, portPaint.wood, 0, 0, side * 0.61);
        }
        scene.orb(0, -0.014, 0.023, 0.02, portPaint.red);
    });
}

function portStreetLamp(scene) {
    const {ink, milk, honey} = portPaint;
    const {shape, box, pole, bright, glow} = scene;
    pole(0, 0.082, 0, 0.124, 0.164, ink);
    pole(0, 0.58, 0, 0.054, 1.02, ink);
    for (const level of [0.179, 0.86, 1]) {
        pole(0, level, 0, 0.074, 0.048, honey);
    }
    pole(0, 1.02, 0, 0.167, 0.063, ink);
    box(0, 1.191, 0, 0.203, 0.281, 0.203, bright ? '#ffda7c' : milk, 0, 0, 0, bright);
    for (const east of [-0.11, 0.11]) {
        for (const south of [-0.11, 0.11]) {
            box(east, 1.188, south, 0.023, 0.332, 0.023, ink);
        }
    }
    shape('cone', 0, 1.412, 0, 0.286, 0.197, 0.286, ink, 0, 0.785);
    scene.orb(0, 1.521, 0, 0.039, honey);
    glow(0, 1.19, 0, 1.85);
}

function portStall(scene, fish) {
    const {cedar, beam, sea, red, milk} = portPaint;
    const {box, orb} = scene;
    for (const side of [-1, 1]) {
        box(side * 0.547, 0.592, 0, 0.064, 1.171, 0.061, beam);
        box(0, 1.105, side * 0.2, 1.216, 0.045, 0.044, cedar);
    }
    portAwning(scene, 1.363, 1.15, 0.209, fish ? sea : red);
    scene.local(0, 0, 0, Math.PI, 1, () => portAwning(scene, 1.363, 1.15, 0.209, fish ? sea : red));
    box(0, 0.24, 0.06, 1.117, 0.452, 0.571, cedar);
    for (let plank = -4; plank <= 4; plank++) {
        box(plank * 0.121, 0.238, 0.355, 0.113, 0.44, 0.04, plank % 2 ? '#af6337' : '#c37e42');
    }
    for (const bin of [-1, 0, 1]) {
        const paint = fish ? '#86c8cc' : ['#e3492e', '#f9bc32', '#89c044'][bin + 1];
        box(bin * 0.397, 0.511, 0.08, 0.374, 0.121, 0.574, beam);
        box(bin * 0.397, 0.564, 0.08, 0.323, 0.048, 0.495, fish ? milk : cedar);
        for (let index = 0; index < 6; index++) {
            const x = bin * 0.397 + ((index % 2) - 0.5) * 0.143;
            const z = Math.floor(index / 2) * 0.139 - 0.062;
            if (fish) {
                scene.shape('rock', x, 0.619, z, 0.086, 0.047, 0.033, paint, 0, 0.33);
            } else {
                orb(x, 0.62, z, 0.082, paint);
            }
        }
    }
}

// 同一批指针每分钟更新一次。基矩阵包含每座邮局的朝向和缩放。
function portClockHands(scene) {
    if (!scene.dials.length) {
        return;
    }
    const hands = new THREE.InstancedMesh(scene.geos.box, scene.mat, scene.dials.length * 2);
    hands.frustumCulled = false;
    for (let index = 0; index < hands.count; index++) {
        hands.setColorAt(index, new THREE.Color(portPaint.ink));
    }
    scene.world.add(hands);
    scene.updateDials = hour => {
        let index = 0;
        for (const {base, x, y, z, radius} of scene.dials) {
            for (const [turn, length] of [
                [hour / 12, 0.41],
                [hour % 1, 0.65],
            ]) {
                const angle = turn * Math.PI * 2;
                const half = radius * length * 0.5;
                const pose = scene.matrix(
                    x + half * Math.sin(angle),
                    y + half * Math.cos(angle),
                    z + 0.058,
                    0,
                    0,
                    -angle,
                    0.02,
                    half * 2,
                    0.025,
                );
                hands.setMatrixAt(index++, pose.premultiply(base));
            }
        }
        hands.instanceMatrix.needsUpdate = true;
    };
}
