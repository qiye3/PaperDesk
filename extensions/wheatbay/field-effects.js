// 发光点、待浇水的水滴共用一批实例。在成熟的田里也不必为每一粒星光单独画一次。
function fieldEffects(world, geos, lit, reduced, season) {
    const T = THREE;
    const pose = new T.Matrix4();
    const tint = new T.Color();
    const point = new T.Vector3();
    const rotation = new T.Quaternion();
    const size = new T.Vector3();
    function batch(geometry, capacity) {
        const mesh = new T.InstancedMesh(geometry, lit, capacity);
        mesh.count = 0;
        mesh.frustumCulled = false;
        mesh.visible = false;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        world.add(mesh);
        return mesh;
    }
    function place(mesh, i, x, y, z, w, h, d, rz = 0) {
        rotation.set(0, 0, Math.sin(rz / 2), Math.cos(rz / 2));
        mesh.setMatrixAt(i, pose.compose(point.set(x, y, z), rotation, size.set(w, h, d)));
    }
    function publish(mesh, count) {
        mesh.count = count;
        mesh.visible = count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) {
            mesh.instanceColor.needsUpdate = true;
        }
    }
    const petals = batch(geos.rock, 55);
    const petalColor = tint.set(season === 3 ? '#fffbe7' : season === 0 ? '#ffcacc' : '#f3c572');
    for (let i = 0; i < 55; i++) {
        petals.setColorAt(i, petalColor);
    }
    publish(petals, 55);
    const lights = batch(geos.rock, fields.length * 2);
    const soil = batch(geos.box, fields.length * 2);
    const leaves = batch(geos.rock, fields.length * 2);
    const drops = reduced ? null : batch(geos.rock, fields.length * 7);
    const height = [1.09, 1.69, 1.58, 1.54, 1.25, 1.75];
    const glints = [];
    const bursts = [];
    function scan() {
        glints.length = 0;
        let i = 0;
        for (const n of fields) {
            const c = item(n);
            if (!c?.crop || (c.at != null && !finished(c))) {
                continue;
            }
            const [x, z] = coords(n);
            const dry = c.at == null;
            glints.push({n, x, z, dry, y: height[c.id]});
            if (dry) {
                lights.setColorAt(i++, tint.set('#6fdafa'));
            } else {
                lights.setColorAt(i++, tint.set('#fff3a4'));
                lights.setColorAt(i++, tint.set('#ffdc68'));
            }
        }
        publish(lights, i);
    }

    function markSoil(selected, plots) {
        let blocks = 0;
        let sprouts = 0;
        for (const n of plots) {
            const [x, z] = coords(n);
            const included = selected.includes(n);
            place(soil, blocks, x, 0.49, z, 0.946, 0.046, 0.946);
            soil.setColorAt(blocks++, tint.set(included ? '#fff3a7' : '#d6d6af'));
            place(soil, blocks, x, 0.52, z, 0.838, 0.06, 0.838);
            soil.setColorAt(blocks++, tint.set(included ? '#b37942' : '#87a556'));
            if (included) {
                for (const sign of [-1, 1]) {
                    place(leaves, sprouts, x + 0.114 * sign, 0.661, z, 0.205, 0.081, 0.101, sign * 0.78);
                    leaves.setColorAt(sprouts++, tint.set(sign < 0 ? '#b7e75d' : '#6eca5c'));
                }
            }
        }
        publish(soil, blocks);
        publish(leaves, sprouts);
    }

    // 播种时水珠落在各自的田里，收获时麦芒、叶片从作物位置向四周散落。
    function scatter(plots, mode) {
        if (reduced) {
            return;
        }
        bursts.length = 0;
        const start = performance.now();
        const water = mode === 'water';
        for (const n of plots) {
            const [x, z] = coords(n);
            const startAt = start + (n % 16) * 6 + (n % 7) * 8 - 12;
            for (let j = 0; j < 7; j++) {
                const angle = j * 2.4 + n * 4.15;
                const vx = Math.sin(angle) * 0.42;
                const vz = Math.cos(angle) * 0.42;
                const color = water ? (j % 2 ? '#74ddff' : '#c3feff') :
                    (j % 2 ? '#ffdb72' : colors[farm.history[n] ?? 0]);
                drops.setColorAt(bursts.length, tint.set(color));
                bursts.push({x, z, vx, vz, start: startAt + 18 * j, water});
            }
        }
        publish(drops, bursts.length);
    }
    function animate(time) {
        for (let j = 0; j < petals.count; j++) {
            const x = ((j * 1.713 + time * 0.48) % 15) - 7.5;
            const y = 4 - ((j * 2.3 + time * 0.43) % 3.55);
            const z = Math.sin(j * 3.72) * 4.5 + 0.25 * Math.cos(j + time);
            place(petals, j, x, y, z, 0.026, 0.011, 0.043, time + j);
        }
        petals.instanceMatrix.needsUpdate = true;
        let i = 0;
        for (const {n, x, z, dry, y} of glints) {
            if (dry) {
                place(lights, i++, x, 0.8 + 0.046 * Math.cos(time * 1.9 + n), z, 0.068, 0.089, 0.068);
            } else {
                const s = reduced ? 0.9 : 0.39 + 0.61 * Math.max(0, Math.sin(time * 1.8 + n * 0.81));
                place(lights, i++, x, y, z, 0.035, 0.122 * s, 0.035);
                place(lights, i++, x, y, z, 0.114 * s, 0.03, 0.03);
            }
        }
        if (i) {
            lights.instanceMatrix.needsUpdate = true;
        }
        if (!bursts.length) {
            return;
        }
        const now = performance.now();
        let complete = true;
        bursts.forEach(({x, z, vx, vz, start, water}, index) => {
            const t = Math.max(0, Math.min(1, (now - start) / (water ? 450 : 590)));
            const y = water ? 1.46 - 0.9 * t * t : 0.93 + 1.8 * t - 2.21 * t * t;
            const r = 0.045 * Math.min(1, t * 8, (1 - t) * 5);
            const distance = water ? 0.67 + t * 0.32 : t;
            place(drops, index, x + vx * distance, y, z + vz * distance, r, 1.8 * r, r, water ? 0 : t * 6);
            if (t < 1) {
                complete = false;
            }
        });
        drops.instanceMatrix.needsUpdate = true;
        if (complete) {
            bursts.length = 0;
            drops.visible = false;
        }
    }
    return {scan, markSoil, scatter, animate};
}
