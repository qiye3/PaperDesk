// 有可用车票时阿橘抬头叼票。留票时趴在车顶小憩，动作只读库存。
function stationCat(world, geos, material, matrix, targets) {
    const T = THREE;
    const orange = '#f69123';
    const rust = '#b34b19';
    const cream = '#fff0c8';
    const dark = '#412b27';
    const root = new T.Object3D();
    root.position.set(5.237, 1.01, 3.632);
    root.rotation.y = -0.13;
    function joint(parent, x = 0, y = 0, z = 0) {
        const node = new T.Object3D();
        node.position.set(x, y, z);
        parent.add(node);
        return node;
    }
    const trunk = joint(root, 0, 0, -0.065);
    const head = joint(root);
    const eyes = joint(head, 0, -0.005, 0.18);
    const ticket = joint(head, 0, -0.141, 0.248);
    const tail = joint(root, -0.105, 0.107, -0.161);
    const parts = {round: [], cone: [], box: []};
    function add(node, x, y, z, w, h, d, color, type = 'round', rz = 0) {
        const local = matrix(x, y, z, 0, 0, rz, w, h, d);
        parts[type].push({node, local, color: new T.Color(color)});
    }
    add(trunk, 0, 0.164, 0, 0.195, 0.17, 0.22, orange);
    add(trunk, 0, 0.156, 0.109, 0.142, 0.152, 0.142, cream);
    add(head, 0, 0, 0, 0.237, 0.199, 0.203, orange);
    add(head, 0, -0.077, 0.106, 0.193, 0.102, 0.103, cream);
    add(head, 0, -0.046, 0.214, 0.027, 0.021, 0.02, '#853932');
    add(head, 0, 0.133, 0.136, 0.019, 0.061, 0.017, rust);
    const ears = [];
    for (const side of [-1, 1]) {
        const ear = joint(head, side * 0.134, 0.122, 0.006);
        ears.push(ear);
        add(ear, 0, 0.059, 0, 0.094, 0.19, 0.082, orange, 'cone');
        add(ear, 0, 0.064, 0.039, 0.057, 0.136, 0.045, '#ed825c', 'cone');
        add(head, side * 0.057, 0.135, 0.122, 0.017, 0.045, 0.018, rust, 'round', -side * 0.2);
        add(eyes, side * 0.104, 0, 0.002, 0.024, 0.041, 0.02, dark);
        add(eyes, side * 0.1, 0.015, 0.022, 0.008, 0.009, 0.006, '#ffffff');
        add(head, side * 0.143, -0.054, 0.156, 0.044, 0.021, 0.015, '#f18857');
        for (const i of [-1, 1]) {
            add(head, side * 0.188, -0.079 + i * 0.019, 0.153, 0.129, 0.008, 0.01,
                cream, 'box', i * side * 0.167);
        }
        add(trunk, side * 0.136, 0.084, -0.071, 0.098, 0.099, 0.159, orange);
        add(trunk, side * 0.095, 0.104, 0.16, 0.062, 0.117, 0.068, orange);
        add(root, side * 0.098, 0.047, 0.197, 0.072, 0.05, 0.104, cream);
        add(head, side * 0.101, -0.172, 0, 0.074, 0.03, 0.156, '#36798a');
    }
    add(ticket, 0, 0, 0, 0.283, 0.156, 0.018, '#1e6687', 'box');
    add(ticket, 0, 0, 0.012, 0.244, 0.119, 0.012, '#ffcc4f', 'box');
    add(ticket, -0.019, 0, 0.023, 0.057, 0.057, 0.012, '#9e4124', 'box', Math.PI / 4);
    for (const x of [-0.086, 0.081]) {
        add(ticket, x, 0, 0.023, 0.014, 0.097, 0.012, cream, 'box');
    }
    const links = [];
    let parent = tail;
    for (let i = 0; i < 8; i++) {
        const link = joint(parent, -0.063, 0, 0);
        add(link, 0, 0, 0, 0.065, 0.052, 0.055, i === 7 ? cream : i % 3 ? orange : rust);
        links.push(link);
        parent = link;
    }
    const layers = Object.entries(parts).map(([type, list]) => {
        const mesh = new T.InstancedMesh(geos[type], material, list.length);
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.boundingSphere = new T.Sphere(root.position, 0.96);
        mesh.userData.destination = stationId;
        list.forEach(({color}, i) => mesh.setColorAt(i, color));
        world.add(mesh);
        targets.push(mesh);
        return {mesh, list};
    });
    const pose = new T.Matrix4();
    return (time) => {
        const awake = availableTickets() > 0;
        const breath = Math.sin(time * 2.7);
        const sway = Math.sin(time * 1.26);
        trunk.scale.y = (awake ? 1.12 : 0.86) + 0.025 * breath;
        head.position.set(0, (awake ? 0.44 : 0.241) + 0.007 * breath, awake ? 0.096 : 0.181);
        head.rotation.set(awake ? -0.38 : -0.125, awake ? sway * 0.35 : 0.06, awake ? 0.06 * sway : 0.15);
        const open = awake && (time + 0.6) % 3.74 > 0.125;
        eyes.scale.set(open ? 1 : 1.04, open ? 1 : 0.176, 1);
        ticket.scale.setScalar(awake ? 1 : 0.001);
        ticket.rotation.x = 0.12 + 0.055 * sway;
        ears.forEach((ear, i) => {
            ear.rotation.z = (i ? -1 : 1) * (0.34 + 0.21 * Math.max(0, Math.cos(time * 2.21 + i)) ** 12);
        });
        tail.rotation.y = 0.17;
        links.forEach((bone, i) => {
            bone.rotation.y = 0.279;
            bone.rotation.z = (awake ? -0.11 : 0.014) + 0.048 * Math.sin(time * 2 - 0.36 * i);
        });
        root.updateMatrixWorld();
        for (const {mesh, list} of layers) {
            list.forEach(({node, local}, i) => mesh.setMatrixAt(i, pose.multiplyMatrices(node.matrixWorld, local)));
            mesh.instanceMatrix.needsUpdate = true;
        }
    };
}
