// 小禾只在纸帆港活动。按本次画面实际铺好的地形规划路线，试铺也不会改存档。
function residentRoute(state) {
    if (state.current !== 0) {
        return [];
    }
    const {side, positions} = IslandFarm;
    const {cells, ground} = IslandFarm.current(state);
    const house = positions.find((i) => cells[i]?.type === 'house');
    if (house === undefined) {
        return [];
    }
    function neighbors(i) {
        const steps = [i + side];
        if (i % side > 0) {
            steps.push(i - 1);
        }
        if (i % side < side - 1) {
            steps.push(i + 1);
        }
        steps.push(i - side);
        return steps.filter((next) => IslandFarm.available(state, next));
    }
    function free(i) {
        return (!cells[i] || cells[i].type === 'path') &&
            (!ground[i] || ground[i] === 'gravel' || ground[i] === 'sand');
    }
    // 从门口出发，优先站在前院，留出正门。四面封住时留在屋里。
    const exits = neighbors(house).filter(free);
    const door = exits.find((i) => neighbors(i).some(free)) ?? exits[0];
    if (door === undefined) {
        return [];
    }
    const yard = neighbors(door).find((i) => i === door + side && free(i)) ?? door;
    const home = neighbors(yard).find((i) => i === yard - 1 && free(i)) ?? yard;
    function distance(a, b) {
        return Math.abs(a % side - b % side) + Math.abs(Math.floor(a / side) - Math.floor(b / side));
    }
    const route = [{index: home, stop: 'home', yaw: 0.16}];
    function visit(stop, match) {
        const start = route.at(-1).index;
        const queue = [start];
        const previous = new Map([[start, null]]);
        for (let pos = 0; pos < queue.length; pos++) {
            const index = queue[pos];
            const nearby = neighbors(index);
            const target = match(index, nearby, start);
            if (index !== start && target !== undefined) {
                const path = [];
                for (let i = index; i !== start; i = previous.get(i)) {
                    path.push({index: i});
                }
                route.push(...path.reverse());
                const delta = target - index;
                const yaw = Math.abs(delta) === 1 ? Math.sign(delta) * Math.PI / 2 : delta < 0 ? Math.PI : 0;
                Object.assign(route.at(-1), {stop, yaw});
                return;
            }
            for (const i of nearby) {
                if (!previous.has(i) && free(i)) {
                    previous.set(i, index);
                    queue.push(i);
                }
            }
        }
    }
    visit('pond', (_, near) => near.find((i) => ground[i] === 'water'));
    visit('field', (index, near, start) => {
        if (distance(index, start) >= 3) {
            return near.find((i) => cells[i]?.crop || ground[i] === 'flowers');
        }
    });
    visit('tree', (index, near, start) => {
        if (distance(index, start) >= 3) {
            return near.find((i) => ['tree', 'pine'].includes(cells[i]?.type) || ground[i] === 'grove');
        }
    });
    if (route.length === 1) {
        visit('walk', (i) => distance(i, home) >= 4 ? i : undefined);
    }
    if (route.at(-1).index !== home) {
        visit('home', (i) => i === home ? i : undefined);
    }
    if (route.length > 1) {
        route.pop(); // 循环末尾与起点重合。
    }
    return route;
}

// 每段只沿一条格边走。拐弯时先收脚再转身，避免从两格水面之间斜穿。
function residentWalk(route, island, {root, body, head, eyes, arms, legs}) {
    const stepTime = 0.92;
    const stops = {home: 3.8, pond: 4.6, field: 3, tree: 3.5, walk: 2};
    const segments = [];
    let duration = 0;
    for (const [i, point] of route.entries()) {
        const {index, stop, yaw} = point;
        const [x, z] = farmPoint(index);
        const [nx, nz] = farmPoint(route[(i + 1) % route.length].index);
        const heading = Math.atan2(nx - x, nz - z);
        const y = island.cells[index] ? 0.495 : island.ground[index] ? 0.48 : 0.45;
        const pause = stops[stop] || 0;
        segments.push({x, y, z, heading, stop, yaw, pause, start: duration});
        duration += pause + stepTime;
    }
    const mix = (a, b, t) => a + (b - a) * t;
    function ease(t) {
        const f = Math.min(1, Math.max(0, t));
        return f * f * (3 - 2 * f);
    }
    function turn(a, b, t) {
        return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * ease(t);
    }
    // 沿用岛景动画时钟。开场已转向镜头，减少动态效果时也能看见正脸。
    let i = 0;
    return (seconds) => {
        const t = (seconds + 0.4) % duration;
        if (t < segments[i].start) {
            i = 0;
        }
        while (i + 1 < segments.length && segments[i + 1].start <= t) {
            i++;
        }
        const current = segments[i];
        const next = segments[(i + 1) % segments.length];
        const incoming = segments[(i + segments.length - 1) % segments.length].heading;
        const {x, y, z, heading, stop, yaw, pause, start} = current;
        const elapsed = t - start;
        const resting = route.length === 1;
        const f = resting ? 0 : Math.max(0, (elapsed - pause) / stepTime);
        const startSlow = pause > 0 || incoming !== heading;
        const stopSlow = next.pause > 0 || next.heading !== heading;
        // 直行时匀速通过格心，只在起步和收脚处缓动。
        const u = f + f * (1 - f) * ((stopSlow ? f : 0) - (startSlow ? 1 - f : 0));
        root.position.set(mix(x, next.x, u), mix(y, next.y, ease((u - 0.3) / 0.4)), mix(z, next.z, u));
        let angle = turn(incoming, yaw ?? heading, elapsed / 0.28);
        if (pause) {
            angle = turn(angle, heading, (elapsed - pause + 0.34) / 0.34);
        }
        root.rotation.y = resting ? yaw : angle;
        const motion = resting ? 0 : (startSlow ? ease(f * 5) : 1) * (stopSlow ? ease((1 - f) * 5) : 1);
        const stride = Math.sin(f * Math.PI * 2) * motion;
        const idle = ease(elapsed / 0.55) * ease((pause - elapsed) / 0.55);
        const wave = stop === 'home' ? idle : 0;
        const lookDown = stop === 'pond' || stop === 'field' ? idle : 0;
        body.position.y = 0.36 + 0.032 * Math.abs(stride) + 0.008 * Math.sin(seconds * 3);
        body.rotation.z = 0.044 * stride - wave * 0.065;
        head.rotation.x = -0.29 + lookDown * 0.58 - wave * 0.14 + 0.045 * Math.cos(seconds * 2.4);
        head.rotation.y = (0.1 + idle * 0.28) * Math.sin(seconds * 1.85);
        eyes.scale.y = seconds % 4.3 > 4.16 ? 0.08 : 1;
        for (let j = 0; j < 2; j++) {
            const sign = j ? 1 : -1;
            const lift = Math.max(0, sign * Math.cos(f * Math.PI * 2)) * motion;
            legs[j].rotation.x = -sign * stride * 0.72;
            legs[j].position.y = 0.327 + 0.086 * lift - 0.045 * stride * stride;
            arms[j].rotation.x = sign * 0.62 * stride - 0.12;
            arms[j].rotation.z = sign * 0.29;
        }
        arms[0].rotation.z -= wave * (1.87 + 0.29 * Math.sin(8.3 * seconds));
    };
}

function drawResident(state, scene) {
    const route = residentRoute(state);
    if (!route.length) {
        return;
    }
    const {world, geos, matrix, mat, lit, night} = scene;
    const root = new THREE.Group();
    root.scale.setScalar(0.92);
    function joint(parent, x, y, z) {
        const group = new THREE.Group();
        group.position.set(x, y, z);
        parent.add(group);
        return group;
    }
    // 骨架不单独绘制。同种几何体合在一个实例网格中，复用岛景材质。
    const batches = new Map();
    function add(type, bone, x, y, z, w, h, d, color, rx = 0, rz = 0) {
        if (!batches.has(type)) {
            batches.set(type, []);
        }
        batches.get(type).push({bone, local: matrix(x, y, z, rx, 0, rz, w, h, d), color});
    }
    const body = joint(root, 0, 0.36, 0);
    const head = joint(body, 0, 0.51, 0.02);
    const eyes = joint(head, 0, 0.012, 0);
    const arms = [];
    const legs = [];
    const skin = '#ffbf86';
    const hair = '#572e25';
    const cream = '#fff0cb';
    const scarf = '#ec4029';
    const denim = '#147587';
    const boots = '#603423';
    const straw = '#ffbe37';
    // 蓝绿背带裤、红领巾和带铜扣的皮背包。
    add('round', body, 0, 0.14, 0, 0.214, 0.244, 0.161, cream);
    add('round', body, 0, 0.032, 0.01, 0.224, 0.174, 0.179, denim);
    add('box', body, 0, 0.125, 0.136, 0.267, 0.166, 0.071, denim);
    add('round', body, 0, 0.305, 0.017, 0.239, 0.091, 0.208, scarf);
    add('box', body, 0.058, 0.251, 0.18, 0.127, 0.117, 0.068, scarf, 0, 0.56);
    add('box', body, 0, 0.105, -0.19, 0.365, 0.335, 0.179, '#9d492c');
    add('box', body, 0, 0.195, -0.229, 0.38, 0.159, 0.16, '#d87b31');
    add('box', body, 0, 0.113, -0.311, 0.085, 0.085, 0.032, straw);
    add('round', head, 0, 0, 0.01, 0.302, 0.278, 0.284, skin);
    add('round', head, 0, 0.033, -0.102, 0.329, 0.309, 0.251, hair);
    add('round', head, -0.075, 0.197, 0.198, 0.185, 0.103, 0.086, hair, 0, 0.34);
    add('round', head, 0.023, -0.066, 0.279, 0.027, 0.014, 0.014, '#94392a', 0, 0.14);
    for (const side of [-1, 1]) {
        const arm = joint(body, side * 0.208, 0.239, 0);
        arms.push(arm);
        add('round', arm, 0, -0.081, 0, 0.091, 0.151, 0.102, cream);
        add('round', arm, 0, -0.23, 0, 0.08, 0.092, 0.08, skin);
        add('box', body, side * 0.131, 0.219, 0.127, 0.051, 0.19, 0.049, denim, 0, -side * 0.23);
        add('round', body, side * 0.111, 0.181, 0.169, 0.024, 0.024, 0.016, straw);
        const leg = joint(root, side * 0.108, 0.327, 0);
        legs.push(leg);
        add('round', leg, 0, -0.247, 0.035, 0.103, 0.082, 0.146, boots);
        add('round', leg, 0, -0.118, -0.005, 0.095, 0.165, 0.101, denim);
        add('round', head, side * 0.288, -0.026, -0.004, 0.058, 0.067, 0.062, skin);
        add('round', head, side * 0.235, 0.114, 0.12, 0.076, 0.143, 0.109, hair, 0, side * 0.42);
        add('round', eyes, side * 0.105, 0, 0.268, 0.03, 0.046, 0.023, '#2e2023');
        add('round', eyes, side * 0.105 - 0.006, 0.014, 0.288, 0.01, 0.012, 0.007, '#fffdfa');
        add('round', head, side * 0.171, -0.048, 0.231, 0.048, 0.025, 0.021, '#fa8967');
    }
    // 帽檐向后倾，让俯视镜头也能看到脸。帽带上别了一枝嫩芽。
    const hat = joint(head, 0, 0.215, -0.053);
    hat.rotation.x = -0.22;
    hat.rotation.z = -0.065;
    add('tube', hat, 0, 0, 0, 0.449, 0.057, 0.437, straw);
    add('round', hat, 0, 0.065, 0, 0.315, 0.216, 0.305, '#ffcd55');
    add('tube', hat, 0, 0.079, 0, 0.315, 0.095, 0.311, scarf);
    add('round', hat, 0.27, 0.213, 0.157, 0.069, 0.148, 0.045, '#429552', 0, -0.64);
    add('round', hat, 0.17, 0.196, 0.208, 0.052, 0.116, 0.044, '#9ad636', 0, 0.51);

    const lantern = joint(arms[1], 0, -0.25, 0.032);
    const glow = night ? scene.lights.instances(1) : null;
    if (night) {
        add('box', lantern, 0, -0.06, 0, 0.031, 0.125, 0.031, boots);
        add('tube', lantern, 0, -0.118, 0, 0.103, 0.042, 0.103, boots);
        add('round!', lantern, 0, -0.194, 0, 0.11, 0.108, 0.11, '#fff7b2');
        add('tube', lantern, 0, -0.281, 0, 0.085, 0.032, 0.085, boots);
    }
    const layers = [];
    for (const [type, parts] of batches) {
        const mesh = new THREE.InstancedMesh(geos[type.replace('!', '')], type.endsWith('!') ? lit : mat, parts.length);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        parts.forEach(({color}, i) => mesh.setColorAt(i, new THREE.Color(color)));
        world.add(mesh);
        layers.push({mesh, parts});
    }
    // 脚下阴影随人移动，无须让全岛每帧重新渲染阴影贴图。
    const shadow = new THREE.Mesh(geos.round, new THREE.MeshBasicMaterial({
        color: '#243636', transparent: true, opacity: 0.26, depthWrite: false,
    }));
    shadow.scale.set(0.33, 0.009, 0.234);
    world.add(shadow);
    const pose = new THREE.Matrix4();
    const walk = residentWalk(route, IslandFarm.current(state), {root, body, head, eyes, arms, legs});
    let lastTime;
    scene.clock.push((seconds) => {
        if (seconds === lastTime) {
            return;
        }
        lastTime = seconds;
        walk(seconds);
        if (night) {
            arms[1].rotation.x = arms[1].rotation.x * 0.2 - 0.62;
            arms[1].rotation.z = 0.62;
            lantern.quaternion.copy(arms[1].quaternion).invert();
        }
        root.updateMatrixWorld();
        shadow.position.copy(root.position);
        shadow.rotation.y = root.rotation.y;
        if (glow) {
            pose.makeScale(1.45, 1.45, 1.45).setPosition(0, -0.194, 0).premultiply(lantern.matrixWorld);
            glow.setMatrixAt(0, pose);
            glow.instanceMatrix.needsUpdate = true;
        }
        for (const {mesh, parts} of layers) {
            for (let i = 0; i < parts.length; i++) {
                const {bone, local} = parts[i];
                mesh.setMatrixAt(i, pose.multiplyMatrices(bone.matrixWorld, local));
            }
            mesh.instanceMatrix.needsUpdate = true;
        }
    });
}
