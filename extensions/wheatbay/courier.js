// 西滩上的麦粒只看信封的颜色和是否还有未拆的信，和长椅上的书脊用同一套颜色。
function beachCourier(world, geos, material, matrix, targets, reduced) {
    const T = THREE;
    const carrying = readPost().length > 0;
    const cap = shelfColors().at(-1) || '#246c75';
    const cream = '#fff5d5';
    const sun = '#f99b2b';
    const ink = '#352c30';
    const body = new T.Object3D();
    const head = new T.Object3D();
    const eyes = new T.Object3D();
    const legs = [new T.Object3D(), new T.Object3D()];
    const wings = [new T.Object3D(), new T.Object3D()];
    const parts = {round: [], rock: [], box: []};
    function add(type, joint, x, y, z, w, h, d, color, rx = 0, rz = 0) {
        const local = matrix(x, y, z, rx, 0, rz, w, h, d);
        parts[type].push({joint, local, color: new T.Color(color)});
    }
    const root = new T.Object3D();
    root.add(...legs, body);
    body.add(head, ...wings);
    head.add(eyes);
    add('round', body, 0, 0, -0.05, 0.29, 0.26, 0.355, cream);
    add('rock', body, 0, 0.09, -0.36, 0.135, 0.093, 0.165, '#ffedb4', 0.52);
    add('round', body, 0, 0.18, 0.055, 0.246, 0.081, 0.248, '#bd4625');
    add('round', head, 0, 0, 0, 0.259, 0.236, 0.26, '#fff3bc');
    add('round', head, 0, -0.054, 0.232, 0.141, 0.056, 0.152, sun);
    add('round', head, 0, -0.083, 0.226, 0.112, 0.034, 0.14, '#da7020');
    add('round', head, 0, 0.182, 0, 0.267, 0.118, 0.258, cap);
    add('round', head, 0, 0.141, 0.178, 0.244, 0.028, 0.197, '#224259', -0.09);
    add('rock', head, 0, 0.211, 0.25, 0.044, 0.043, 0.018, '#ffcf40');
    add('rock', head, 0, 0.308, 0, 0.041, 0.032, 0.04, sun);
    for (const [i, side] of [-1, 1].entries()) {
        add('round', eyes, side * 0.129, 0, 0.217, 0.028, 0.041, 0.025, ink);
        add('round', eyes, side * 0.128, 0.013, 0.238, 0.01, 0.012, 0.008, '#ffffff');
        add('round', head, side * 0.192, -0.047, 0.165, 0.048, 0.022, 0.035, '#ffac72');
        wings[i].position.set(side * 0.236, 0.089, -0.035);
        add('rock', wings[i], side * 0.051, -0.079, -0.041, 0.09, 0.156, 0.218, '#ffe9a7', -0.31);
        add('round', legs[i], 0, 0.034, 0.039, 0.104, 0.05, 0.161, sun);
        add('rock', legs[i], 0, 0.119, 0, 0.042, 0.098, 0.048, sun);
    }
    add('box', body, 0, 0, 0.243, 0.38, 0.229, 0.11, '#975434');
    add('box', body, 0, 0.041, 0.304, 0.39, 0.131, 0.025, '#c66d35');
    add('box', body, 0, -0.018, 0.326, 0.066, 0.075, 0.025, '#ffd15d');
    if (carrying) {
        add('box', head, 0, -0.18, 0.346, 0.434, 0.27, 0.031, '#fff9e3', -0.25);
        for (const side of [-1, 1]) {
            add('box', head, 0.102 * side, -0.138, 0.366, 0.237, 0.019, 0.021, '#bd9558', -0.25, side * 0.47);
        }
        add('round', head, 0, -0.185, 0.379, 0.056, 0.055, 0.026, '#d53421');
    }

    const layers = Object.entries(parts).map(([type, list]) => {
        const mesh = new T.InstancedMesh(geos[type], material, list.length);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData.destination = 209;
        mesh.boundingSphere = new T.Sphere(new T.Vector3(-4.93, 0.79, 3.51), 1.55);
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        list.forEach(({color}, i) => mesh.setColorAt(i, color));
        world.add(mesh);
        targets.push(mesh);
        return {mesh, list};
    });

    const pose = new T.Matrix4();
    function animate(time) {
        const moving = !reduced && !carrying;
        const step = moving ? time * 4 : 0;
        const sway = Math.sin(time * 0.65);
        root.position.set(-4.9 + (moving ? 0.53 * sway : 0), 0.225, 3.5);
        root.rotation.y = moving ? 1.26 * Math.cos(time * 0.65) : 0.47;
        const stride = moving ? Math.abs(Math.cos(time * 0.65)) : 0;
        body.position.y = 0.373 + 0.038 * stride * Math.abs(Math.sin(step));
        body.rotation.z = 0.074 * Math.sin(step) * stride;
        head.position.set(0, 0.344, 0.087);
        head.rotation.y = 0.23 * Math.sin(1.6 * time);
        head.rotation.x = -0.24 + 0.076 * Math.cos(2.9 * time);
        eyes.position.y = 0.012;
        eyes.scale.y = time % 4.31 > 4.17 ? 0.08 : 1;
        const wave = carrying && !reduced ? Math.max(0, Math.cos(1.67 * time)) ** 3 : 0;
        for (let i = 0; i < 2; i++) {
            const side = 2 * i - 1;
            wings[i].rotation.z = side * (0.07 + wave * (1.28 + 0.3 * Math.sin(time * 14)));
            legs[i].position.set(side * 0.116, 0.08 * stride * Math.max(0, side * Math.cos(step)),
                side * 0.086 * stride * Math.sin(step));
        }
        root.updateMatrixWorld();
        for (const {mesh, list} of layers) {
            list.forEach(({joint, local}, i) => mesh.setMatrixAt(i, pose.multiplyMatrices(joint.matrixWorld, local)));
            mesh.instanceMatrix.needsUpdate = true;
        }
    }
    return animate;
}
