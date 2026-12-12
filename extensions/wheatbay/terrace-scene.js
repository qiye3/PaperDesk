// 花台与农场共用海面、日照、相机和合批材质。栈桥、礁石与灯塔只在建成或预览时出现。
function buildTerrace({world, shape, box, pole, orb, local, glow, sailboat, clock, night, sunset, towerTarget}) {
    const pi = Math.PI;
    const pine = '#9c5835';
    const beam = '#6c4734';
    const rope = '#efd5a3';
    const cream = '#fff6d7';
    const red = '#d84832';
    const navy = '#294559';
    const amber = '#ffc354';
    const bright = night || sunset;
    const plank = ['#d19054', '#cb8651', '#de9f64', '#d49256', '#c98048'];
    const ledge = (x, z, h = 0.8) => {
        pole(x, h / 2, z, 0.076, h, pine);
        pole(x, h - 0.1, z, 0.08, 0.069, rope);
        pole(x, h, z, 0.082, 0.042, cream);
    };
    function cable(x, z, turn, span, y, drop, tint) {
        local(x, y, z, turn, 1, () => {
            const arc = (t) => 4 * drop * t * (t - 1);
            for (let i = 0; i < 8; i++) {
                const a = arc(i / 8);
                const b = arc((i + 1) / 8);
                box((i + 0.5) * span / 8, (a + b) * 0.5, 0, Math.hypot(span / 8, b - a) + 0.007,
                    0.026, 0.025, tint, 0, 0, Math.atan2(b - a, span / 8));
            }
        });
    }

    // 从鸡舍东侧上桥，台面和田地在同一高度。
    box(7, 0.341, -1.5, 2.3, 0.085, 0.96, beam);
    for (let i = 0; i < 12; i++) {
        box(5.99 + i * 0.175, 0.403, -1.5, 0.161, 0.083, 1.05, plank[(i * 3) % 5]);
    }
    for (const z of [-2.01, -0.99]) {
        for (const x of [6.08, 7.04, 8]) {
            ledge(x, z, 0.953);
            if (x !== 8) {
                cable(x, z, 0, 0.96, 0.865, 0.127, rope);
            }
        }
    }
    box(10.5, 0.292, 0, 5.14, 0.198, 4.14, beam);
    for (const n of deckTiles) {
        const [x, z] = coords(n);
        for (let j = -2; j <= 2; j++) {
            const c = plank[(n * 3 + j + 2) % 5];
            box(x, 0.405, z + j * 0.195, 0.982, 0.081, 0.182, c);
            if (j % 2 === 0) {
                for (const side of [-1, 1]) {
                    pole(x + 0.419 * side, 0.446, z + j * 0.195, 0.015, 0.006, beam);
                }
            }
        }
    }
    for (const x of [7.96, 13.04]) {
        box(x, 0.423, 0, 0.098, 0.084, 4.146, pine);
        for (let i = 0; i < 4; i++) {
            const z = -2.03 + i * 1.015;
            if (x < 8 && i === 0) {
                continue;
            }
            ledge(x, z);
            cable(x, z, -pi / 2, 1.015, 0.728, 0.111, rope);
        }
    }
    for (const z of [-2.04, 2.04]) {
        box(10.5, 0.403, z, 5.13, 0.106, 0.117, pine);
        box(10.5, 0.264, z, 5.133, 0.06, 0.128, cream);
        for (let j = 0; j < 5; j++) {
            const x = 8 + j;
            if (z > 0 || j !== 3) {
                cable(x, z, 0, 1, 0.699, 0.133, rope);
            }
            ledge(x, z);
        }
        ledge(13, z);
    }
    for (const x of [8, 13]) {
        for (const z of [-2.04, 2.04]) {
            box(x, 0.905, z, 0.149, 0.212, 0.149, amber, 0, 0, 0, bright);
            shape('cone', x, 1.067, z, 0.153, 0.137, 0.153, navy);
            glow(x, 0.92, z, 0.97);
        }
    }
    // 梯子、救生圈、海鸥。
    for (const x of [9.33, 9.66]) {
        pole(x, 0.31, 2.158, 0.024, 0.704, navy);
    }
    for (let j = 0; j < 4; j++) {
        box(9.495, 0.088 + j * 0.16, 2.158, 0.351, 0.033, 0.048, cream);
    }
    for (let i = 0; i < 16; i++) {
        const a = pi * i / 8;
        box(11.5 + 0.226 * Math.cos(a), 0.438 + 0.226 * Math.sin(a), 2.157,
            0.087, 0.098, 0.077, i % 4 < 2 ? cream : red, 0, 0, a);
    }
    for (const [x, z, turn] of [[12, 2.04, -0.88], [7.96, 1.02, 1.14]]) {
        local(x, 0.83, z, turn, 1, () => {
            shape('round', 0, 0.12, 0, 0.087, 0.091, 0.162, cream);
            orb(0, 0.196, 0.103, 0.079, cream);
            box(0, 0.185, 0.203, 0.039, 0.026, 0.093, amber);
            for (const side of [-1, 1]) {
                orb(side * 0.061, 0.21, 0.137, 0.013, navy);
                shape('rock', side * 0.069, 0.133, -0.051, 0.036, 0.068, 0.143, '#7e99a9');
                pole(side * 0.036, 0.034, 0.01, 0.011, 0.08, amber);
            }
        });
    }
    // 塔旁的信号旗按练习来信着色，拆过的信仍在。
    for (const x of [8.02, 10.92]) {
        pole(x, 1.23, -2.061, 0.029, 1.537, pine);
        orb(x, 2.029, -2.061, 0.062, amber);
    }
    cable(8.02, -2.061, 0, 2.9, 1.989, 0.252, beam);
    const flags = shelfColors();
    for (let j = 0; j < 6; j++) {
        const t = (j + 1) / 7;
        const y = 1.989 - 1.008 * t * (1 - t);
        shape('tri', 8.02 + 2.9 * t, y - 0.1, -2.061, 0.202, 0.023, 0.211, flags[j] || cream, pi / 2);
    }

    // 北礁的灯室和环形护栏。灯束由顶点透明度渐隐，随钟摆动。
    towerTarget();
    const tx = 11.63;
    const tz = -3.14;
    for (let i = 0; i < 19; i++) {
        const a = i * pi * 2 / 19;
        const x = tx + 0.95 * Math.cos(a);
        const z = tz + 0.821 * Math.sin(a);
        const h = 0.211 + (i % 4) * 0.057;
        shape('rock', x, 0.063, z, 0.416, h, 0.364, i % 3 ? '#71808a' : '#9da2a2', 0, a);
        if (i % 3 === 0) {
            orb(x, h + 0.054, z, 0.174, '#8cad4e');
        }
        shape('round', tx + 1.24 * Math.cos(a), 0.014, tz + 1.055 * Math.sin(a),
            0.179, 0.012, 0.27, '#93dbd2', 0, -a);
    }
    local(tx, 0, tz, 0, 1, () => {
        pole(0, 0.22, 0, 0.954, 0.41, '#6f7885');
        pole(0, 0.444, 0, 0.877, 0.132, '#dfc395');
        for (let j = 0; j < 4; j++) {
            box(-0.107, 0.501 - j * 0.021, 0.613 + j * 0.156, 0.68, 0.064, 0.158, plank[j]);
        }
        pole(0, 0.61, 0, 0.688, 0.22, navy);
        for (let j = 0; j < 5; j++) {
            pole(0, 0.85 + j * 0.315, 0, 0.584 - j * 0.041, 0.317, j % 2 ? red : cream);
        }
        box(0, 0.828, 0.559, 0.268, 0.546, 0.071, navy);
        box(0, 0.802, 0.608, 0.209, 0.474, 0.05, '#43837d');
        orb(0.061, 0.81, 0.641, 0.025, amber);
        for (const [y, z] of [[1.482, 0.513], [2.105, 0.43]]) {
            shape('tube', 0, y, z, 0.123, 0.034, 0.123, navy, pi / 2);
            shape('tube', 0, y, z + 0.023, 0.082, 0.034, 0.082, bright ? amber : '#5697a2', pi / 2, 0, 0, bright);
        }
        pole(0, 2.303, 0, 0.646, 0.13, navy);
        pole(0, 2.377, 0, 0.602, 0.05, cream);
        for (let i = 0; i < 12; i++) {
            const a = i * pi / 6;
            local(0, 0, 0, a, 1, () => {
                pole(0, 2.507, 0.567, 0.018, 0.308, navy);
                box(0.1418, 2.652, 0.529, 0.303, 0.033, 0.031, navy, 0, pi / 12);
                if (!(i % 2)) {
                    pole(0, 2.672, 0.324, 0.022, 0.595, navy);
                }
            });
        }
        shape('tube', 0, 2.669, 0, 0.33, 0.548, 0.33, bright ? '#ffe48d' : '#88c5d0', 0, 0, 0, bright);
        pole(0, 2.959, 0, 0.457, 0.1, navy);
        shape('cone', 0, 3.155, 0, 0.474, 0.37, 0.474, red);
        pole(0, 3.391, 0, 0.022, 0.238, navy);
        orb(0, 3.499, 0, 0.056, amber);
        glow(0, 2.69, 0.073, 2.11);
    });
    if (bright) {
        lighthouseBeam(world, clock, tx, tz, night);
    }
    sailboat(14.46, 1.21, 0.826, 0);
}

function lighthouseBeam(world, clock, x, z, night) {
    const T = THREE;
    const beam = new T.CylinderGeometry(0.9, 0.137, 4.8, 16, 1, true);
    beam.translate(0, 2.4, 0);
    beam.rotateZ(-Math.PI / 2);
    const material = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: {intensity: {value: night ? 0.31 : 0.128}},
        vertexShader: `varying float fade;
            void main() {
                fade = 1. - uv.y;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            }`,
        fragmentShader: `varying float fade;
            uniform float intensity;
            void main() {
                gl_FragColor = vec4(1., .89, .48, intensity * fade * fade);
            }`,
    });
    const light = new T.Mesh(beam, material);
    light.position.set(x, 2.682, z);
    world.add(light);
    clock.push((time) => {
        light.rotation.y = -0.16 + Math.sin(time * 0.47) * 0.96;
    });
}
