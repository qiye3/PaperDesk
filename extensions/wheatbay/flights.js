// 昼夜两套访客共用已经种下的花。采蜜只读实际田块，不读庭院草图。
function beeRoutes() {
    const routes = [];
    for (const n of producingPlots()) {
        if (item(n)?.b !== 1 || routes.length === 8) {
            continue;
        }
        const [x, z] = coords(n);
        const flowers = flowersInReach(n).filter((k) => growth(item(k)) >= 0.625);
        for (const k of flowers.slice(0, Math.min(3, 8 - routes.length))) {
            const [endX, endZ] = coords(k);
            routes.push({x, z, endX, endZ});
        }
    }
    return routes;
}

// 身体、腹纹和两翅共用一批实例。翅根跟随身体，扇动绕局部轴旋转。
function daytimeBees(world, geometry, material) {
    const T = THREE;
    const bees = new T.InstancedMesh(geometry, material, 8 * 4);
    bees.castShadow = bees.receiveShadow = true;
    bees.frustumCulled = false;
    bees.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const colors = ['#ffb62e', '#533722', '#fff8cd', '#fff8cd'].map((color) => new T.Color(color));
    for (let i = 0; i < 32; i++) {
        bees.setColorAt(i, colors[i % 4]);
    }
    world.add(bees);
    const flight = new T.Object3D();
    const part = new T.Object3D();
    const pose = new T.Matrix4();
    let routes = [];
    function scan() {
        routes = beeRoutes();
        bees.count = routes.length * 4;
        bees.visible = bees.count > 0;
    }
    function set(i, x, y, z, w, h, d, angle = 0) {
        part.position.set(x, y, z);
        part.rotation.z = angle;
        part.scale.set(w, h, d);
        part.updateMatrix();
        bees.setMatrixAt(i, pose.multiplyMatrices(flight.matrix, part.matrix));
    }
    function animate(t) {
        if (!bees.visible) {
            return;
        }
        routes.forEach(({x, z, endX, endZ}, i) => {
            const phase = t * 1.2 + i * 2.4;
            const progress = (1 - Math.cos(phase)) / 2;
            const arc = Math.sin(phase);
            flight.position.set(
                x + (endX - x) * progress + 0.14 * arc,
                1.26 + 0.35 * progress + 0.28 * arc * arc + 0.035 * Math.sin(5 * t),
                z + (endZ - z) * progress + 0.13 * Math.cos(2 * phase),
            );
            flight.rotation.y = Math.atan2(endX - x, endZ - z) + Math.PI * progress;
            flight.updateMatrix();
            set(4 * i, 0, 0, 0, 0.084, 0.065, 0.115);
            set(4 * i + 1, 0, 0, 0.016, 0.087, 0.067, 0.041);
            const flap = 0.36 + Math.sin(t * 21 + i) * 0.52;
            const dx = 0.036 + 0.048 * Math.cos(flap);
            const dy = 0.045 + 0.048 * Math.sin(flap);
            set(4 * i + 2, dx, dy, 0, 0.078, 0.02, 0.046, flap);
            set(4 * i + 3, -dx, dy, 0, 0.078, 0.02, 0.046, -flap);
        });
        bees.instanceMatrix.needsUpdate = true;
    }
    return {scan, animate};
}

// 花丛和开花的作物引来金色萤火。长椅边另有几只，颜色来自书架上最近的练习来信。
const glowLimit = 36;
function fireflySpots() {
    const flowers = [];
    const benches = [];
    for (const n of deckVisible() ? fields.concat(deckTiles) : fields) {
        const c = gardenCell(n);
        if (!c) {
            continue;
        }
        if (c.b === benchId) {
            benches.push(n);
        } else if ((c.b === 5 && !c.crop) || (c.crop && (c.id === 3 || c.id === 5) && growth(c) >= 0.625)) {
            flowers.push(n);
        }
    }
    const spots = [];
    const colors = shelfColors().reverse();
    function add(n, index, height, color) {
        const [x, z] = coords(n);
        spots.push({x, z, height, phase: n * 3.96 + index * 2.4, color});
    }
    // 多把长椅先各分到一只，之后再按书脊从新到旧补足。
    for (const [index, color] of colors.entries()) {
        for (const n of benches) {
            if (spots.length >= 12) {
                break;
            }
            add(n, index, 1.08, color);
        }
    }
    const quota = Math.min(glowLimit - spots.length, 2 * flowers.length);
    for (let i = 0; i < quota; i++) {
        const n = flowers.length > quota ? flowers[Math.floor(i * flowers.length / quota)] : flowers[i % flowers.length];
        const c = gardenCell(n);
        add(n, i < flowers.length ? 0 : 1, c.crop ? (c.id === 3 ? 1.65 : 1.82) : 1.15, null);
    }
    return spots;
}

function nightFireflies(lights) {
    const T = THREE;
    const mesh = lights.instances(glowLimit * 2);
    const pose = new T.Matrix4();
    const tint = new T.Color();
    let spots = [];
    function scan() {
        spots = fireflySpots();
        mesh.count = spots.length * 2;
        mesh.visible = Boolean(mesh.count);
        spots.forEach(({color}, i) => {
            if (color) {
                tint.set(color).multiplyScalar(4.8);
                tint.b *= 2.3;
                tint.g += 0.34;
            } else {
                tint.setRGB(1.36, 1.9, 0.61);
            }
            mesh.setColorAt(2 * i, tint);
            mesh.setColorAt(2 * i + 1, tint.multiplyScalar(2.1));
        });
        if (mesh.instanceColor) {
            mesh.instanceColor.needsUpdate = true;
        }
    }
    function animate(t) {
        if (!mesh.visible) {
            return;
        }
        spots.forEach(({x, z, height, phase}, i) => {
            const p = t * 0.86 + phase;
            const px = x + Math.sin(p) * 0.37 + Math.sin(1.9 * p) * 0.14;
            const py = height + 0.18 * Math.cos(p * 1.48);
            const pz = z + 0.31 * Math.sin(p * 1.73);
            const pulse = 0.38 + 0.62 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.37 + phase), 2);
            const glow = 0.48 * pulse;
            const core = 0.1 + 0.032 * pulse;
            mesh.setMatrixAt(2 * i, pose.makeScale(glow, glow, glow).setPosition(px, py, pz));
            mesh.setMatrixAt(2 * i + 1, pose.makeScale(core, core, core).setPosition(px, py, pz));
        });
        mesh.instanceMatrix.needsUpdate = true;
    }
    return {scan, animate};
}
