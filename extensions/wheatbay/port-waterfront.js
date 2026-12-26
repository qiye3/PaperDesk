function portCrate(scene) {
    const {box} = scene;
    const {cedar, wood} = portPaint;
    box(0, 0.211, 0, 0.46, 0.421, 0.46, wood);
    for (const side of [-1, 1]) {
        for (const level of [0.055, 0.375]) {
            box(0, level, side * 0.233, 0.476, 0.072, 0.042, cedar);
            box(side * 0.233, level, 0, 0.042, 0.072, 0.476, cedar);
        }
        box(0, 0.213, side * 0.231, 0.459, 0.048, 0.039, cedar, 0, 0, 0.583);
    }
    for (let slat = -2; slat <= 2; slat++) {
        box(slat * 0.093, 0.421, 0, 0.086, 0.027, 0.457, cedar);
    }
}

function portBarrel(scene) {
    const {shape, pole} = scene;
    shape('tube', 0, 0.283, 0, 0.245, 0.549, 0.245, '#be7a42');
    for (const height of [0.089, 0.449]) {
        pole(0, height, 0, 0.254, 0.046, portPaint.ink);
    }
    pole(0, 0.566, 0, 0.219, 0.028, '#df9e5b');
    pole(0.096, 0.585, 0, 0.035, 0.028, portPaint.beam);
}

function stringFlags(scene) {
    const {box, shape, glow} = scene;
    const {wood, honey, milk, red, sea} = portPaint;
    for (const side of [-1, 1]) {
        scene.pole(side, 0.79, 0, 0.049, 1.58, wood);
        scene.orb(side, 1.601, 0, 0.073, honey);
    }
    const paints = [red, milk, sea, honey];
    for (let i = -6; i <= 6; i++) {
        const top = 1.326 + 0.0055 * i * i;
        box(i * 0.155, top, 0, 0.16, 0.015, 0.016, wood, 0, 0, i * 0.07);
        if (i % 2) {
            shape('gable', i * 0.155, top - 0.005, 0, 0.154, 0.211, 0.024, paints[((i + 5) / 2) % 4], 0, 0, Math.PI);
        } else {
            shape('round', i * 0.155, top - 0.034, 0, 0.041, 0.063, 0.041, '#ffdf89', 0, 0, 0, scene.bright);
            glow(i * 0.155, top, 0, 0.51);
        }
    }
}

function portPier(scene) {
    const {box, pole, local, shape, glow} = scene;
    const {wood, beam, cedar, milk, honey} = portPaint;
    for (let plank = 0; plank < 26; plank++) {
        const z = -2.86 + plank * 0.215;
        const tint = [cedar, '#d89350', '#e1a565', '#bd783a'][plank % 4];
        const width = plank > 20 ? 2.56 : 1.696;
        box(0, 0.396, z, width, 0.117, 0.206, tint);
        for (const side of [-1, 1]) {
            pole(side * 0.643, 0.46, z, 0.018, 0.018, beam);
        }
    }
    for (const side of [-1, 1]) {
        box(0.563 * side, 0.307, -0.137, 0.133, 0.212, 5.67, wood);
        for (let post = 0; post < 6; post++) {
            const z = -2.46 + post * 0.981;
            const x = (post === 5 ? 1.146 : 0.757) * side;
            pole(x, 0.269, z, 0.098, 0.962, beam);
            pole(x, 0.75, z, 0.113, 0.057, cedar);
            for (const band of [0.57, 0.623]) {
                pole(x, band, z, 0.109, 0.036, milk);
            }
            if (post === 2 || post === 5) {
                pole(x, 0.973, z, 0.044, 0.484, wood);
                shape('tube', x, 1.232, z, 0.094, 0.213, 0.094, honey, 0, 0, 0, scene.bright);
                shape('cone', x, 1.389, z, 0.155, 0.138, 0.155, beam);
                glow(x, 1.21, z, 1.83);
            }
            if (post < 3) {
                for (const half of [-1, 1]) {
                    box(x, 0.582, z + 0.49 + half * 0.245, 0.038, 0.034, 0.51, milk, -half * 0.202);
                }
            }
        }
    }
    local(-0.385, 0.461, 1.571, 0.131, 0.9, () => portCrate(scene));
    local(-0.773, 0.462, 2.062, 0, 0.73, () => portBarrel(scene));
    local(0.478, 0.46, -0.561, 0.25, 0.8, () => portCrate(scene));
}

function waterfrontObject(scene, kind) {
    const {box, pole, shape, local} = scene;
    const {beam, milk, wood, cedar, honey, ink} = portPaint;
    switch (kind) {
        case 'pier':
            return portPier(scene);
        case 'bunting':
            return stringFlags(scene);
        case 'barrel':
            return portBarrel(scene);
        case 'crates':
            local(-0.228, 0, 0, 0, 1, () => portCrate(scene));
            local(0.267, 0, 0.062, 0.08, 1, () => portCrate(scene));
            return local(-0.084, 0.434, 0.018, -0.238, 0.85, () => portCrate(scene));
        case 'rope':
            pole(0, 0.222, 0, 0.123, 0.485, beam);
            pole(0, 0.463, 0, 0.162, 0.065, wood);
            for (let ring = 0; ring < 4; ring++) {
                pole(0, 0.208 + ring * 0.052, 0, 0.148, 0.041, milk);
            }
            break;
        case 'crane':
            box(0, 0.111, 0, 0.66, 0.222, 0.7, beam);
            box(0, 0.977, 0, 0.18, 1.801, 0.18, wood);
            box(0.4, 1.763, 0, 1.651, 0.135, 0.154, cedar, 0, 0, 0.21);
            box(0.38, 1.46, 0, 1.102, 0.102, 0.115, wood, 0, 0, 0.763);
            shape('tube', 1.116, 1.902, 0, 0.133, 0.199, 0.133, ink, Math.PI / 2);
            box(1.131, 1.483, 0, 0.027, 0.838, 0.026, ink);
            box(1.131, 1.062, 0, 0.132, 0.152, 0.135, honey);
            local(1.131, 0.59, 0, 0.174, 1, () => portCrate(scene));
            break;
        case 'reef':
            harborModel(scene, 'shore');
            break;
    }
}

function ferryCabin(scene) {
    const {box, pole, shape} = scene;
    const {milk, honey, ink, red, sea} = portPaint;
    box(-0.138, 0.734, 0, 1.237, 0.613, 0.774, milk);
    for (const side of [-1, 1]) {
        for (let pane = -2; pane <= 2; pane++) {
            box(
                pane * 0.219 - 0.139,
                0.835,
                side * 0.393,
                0.17,
                0.195,
                0.028,
                scene.bright ? '#ffe99d' : ink,
                0,
                0,
                0,
                scene.bright,
            );
        }
        for (let ring = -1; ring <= 1; ring += 2) {
            shape('tube', ring * 0.515, 0.604, side * 0.426, 0.124, 0.054, 0.124, red, Math.PI / 2);
            shape('tube', ring * 0.515, 0.604, side * 0.426, 0.071, 0.058, 0.071, milk, Math.PI / 2);
        }
        box(-0.138, 0.524, side * 0.392, 1.259, 0.075, 0.051, sea);
    }
    box(-0.138, 1.057, 0, 1.453, 0.091, 1.016, red);
    pole(-0.53, 1.313, 0.04, 0.143, 0.433, ink);
    pole(-0.53, 1.398, 0.04, 0.148, 0.097, honey);
    pole(0.322, 1.552, 0, 0.028, 1.001, ink);
    box(0.135, 1.914, 0, 0.378, 0.201, 0.055, sea);
    portEnvelope(scene, 0.132, 1.913, 0.033, 0.953);
    for (const offset of [-0.19, 0.19]) {
        box(0.49, 0.842, offset, 0.03, 0.221, 0.269, ink);
    }
    box(0.781, 0.515, 0, 0.446, 0.185, 0.434, '#de9c4f');
    box(0.778, 0.615, 0, 0.096, 0.026, 0.445, milk);
}

function vesselModel(scene, kind) {
    if (kind === 'sail') return harborModel(scene, 'sail');
    const {shape, box, pole} = scene;
    const {ink, sea, red, milk, wood} = portPaint;
    if (kind === 'buoy') {
        pole(0, 0.157, 0, 0.259, 0.279, red);
        pole(0, 0.301, 0, 0.231, 0.078, milk);
        pole(0, 0.532, 0, 0.057, 0.481, ink);
        shape('round', 0, 0.806, 0, 0.096, 0.141, 0.096, '#ffcb55', 0, 0, 0, scene.bright);
        return;
    }
    shape('pot', 0, 0.159, 0, 1.324, 0.41, 0.572, kind === 'ferry' ? sea : red, Math.PI);
    shape('tube', 0, 0.286, 0, 1.329, 0.061, 0.578, milk);
    shape('tube', 0, 0.38, 0, 1.334, 0.092, 0.592, ink);
    shape('tube', 0, 0.425, 0, 1.231, 0.045, 0.518, '#e6ac63');
    if (kind === 'ferry') {
        ferryCabin(scene);
    } else {
        for (const plank of [-0.71, 0, 0.71]) {
            box(plank, 0.462, 0, 0.173, 0.055, 0.808, wood);
        }
        box(0.1, 0.506, 0.451, 1.902, 0.052, 0.066, milk, 0, -0.212);
    }
}

function portVessel(scene, piece, size, yaw) {
    const {kind, x, z} = piece;
    const boat = scene.portGroup(() => vesselModel(scene, kind));
    const span = kind === 'buoy' ? 0.97 : 2.98;
    scene.shade(x, z, size * span, size * span * 0.65, 0.013);
    boat.scale.setScalar(size);
    scene.clock.push(time => {
        boat.position.set(x, 0.047 + 0.042 * Math.sin(time * 1.407 + x), z);
        boat.rotation.set(0.031 * Math.sin(time + z), yaw, 0.028 * Math.cos(time * 1.24 + x));
    });
}

// 把水面的碎光沿视线铺开。所有灯影共用水面时钟和一次绘制。
function portReflections(scene) {
    if (!scene.bright || !scene.reflections.length) return;
    const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {time: scene.water.uniforms.time},
        vertexShader: `
            varying vec2 patchUV;
            varying float phase;
            void main() {
                vec3 origin = instanceMatrix[3].xyz;
                vec2 side = normalize(vec2(viewMatrix[0].x,viewMatrix[2].x));
                vec2 toward = vec2(-side.y,side.x);
                float size = instanceMatrix[0].x;
                vec2 offset = (side * position.x * 1.36 + toward * uv.y * 2.87)*size;
                patchUV = vec2(position.x,uv.y);
                phase = origin.x * 2.752;
                gl_Position = projectionMatrix * viewMatrix * vec4(origin.x+offset.x,.023,origin.z+offset.y,1.);
            }`,
        fragmentShader: `
            uniform float time;
            varying vec2 patchUV;
            varying float phase;
            void main() {
                float along = patchUV.y;
                float crossWave = patchUV.x + .057*sin(34.*along + time*2. + phase);
                float wave = sin(along*61. - time*1.78 + sin(crossWave*9.+time+phase) + phase);
                float width = .09 + .08*sin(along*31.+phase+time) + .15*along;
                float fade = (1.-smoothstep(0.,width+.09,abs(crossWave)))*(1.-along);
                float sparkle = smoothstep(.31,.97,wave) * smoothstep(.07,.28,1.-along);
                gl_FragColor = vec4(1.,.663,.203,fade*(.22+.82*sparkle));
                #include <colorspace_fragment>
            }`,
    });
    const lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, scene.reflections.length);
    scene.reflections.forEach(({x, z, size}, index) => {
        lights.setMatrixAt(index, scene.matrix(x, 0, z, 0, 0, 0, size, 1, 1));
    });
    lights.renderOrder = 1;
    lights.frustumCulled = false;
    scene.world.add(lights);
}
