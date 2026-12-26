function portCat(scene) {
    const {shape, orb} = scene;
    const orange = '#f18632';
    const {milk, ink} = portPaint;
    shape('round', 0, 0.217, -0.054, 0.188, 0.232, 0.244, orange);
    shape('round', 0, 0.392, 0.086, 0.213, 0.192, 0.18, orange);
    shape('round', 0, 0.236, 0.114, 0.14, 0.149, 0.094, milk);
    for (const side of [-1, 1]) {
        shape('cone', 0.133 * side, 0.562, 0.072, 0.077, 0.195, 0.071, orange, 0, 0, -side * 0.16);
        shape('cone', 0.134 * side, 0.566, 0.102, 0.045, 0.123, 0.05, '#ffac81');
        shape('round', 0.074 * side, 0.405, 0.251, 0.02, 0.033, 0.017, ink);
        orb(0.049 * side, 0.348, 0.25, 0.045, milk);
        orb(0.106 * side, 0.064, 0.122, 0.073, milk);
        for (let whisker = 0; whisker < 2; whisker++) {
            scene.box(
                0.168 * side,
                0.367 - whisker * 0.036,
                0.248,
                0.126,
                0.012,
                0.01,
                milk,
                0,
                0,
                side * (0.15 - whisker * 0.331),
            );
        }
    }
    orb(0, 0.367, 0.281, 0.022, '#7e3c31');
    for (let step = 0; step < 6; step++) {
        const angle = step * 0.54;
        orb(0.201 + 0.135 * Math.cos(angle), 0.086, -0.121 + 0.153 * Math.sin(angle), 0.061, step % 2 ? milk : orange);
    }
}

function portFurniture(scene, kind) {
    const {box, pole, shape, orb} = scene;
    const {milk, red, sea, cedar, beam, honey, wood, ink} = portPaint;
    switch (kind) {
        case 'boxmail':
            pole(0, 0.34, 0, 0.068, 0.683, wood);
            box(0, 0.684, 0, 0.356, 0.28, 0.355, red);
            shape('tube', 0, 0.819, 0, 0.181, 0.372, 0.18, red, Math.PI / 2);
            box(0, 0.833, 0.186, 0.224, 0.035, 0.024, ink);
            portEnvelope(scene, 0, 0.687, 0.189, 1);
            box(0.194, 0.882, 0, 0.032, 0.396, 0.039, sea);
            box(0.186, 1.034, 0.078, 0.039, 0.094, 0.18, honey);
            break;
        case 'bench':
            for (const side of [-1, 1]) {
                box(side * 0.382, 0.159, 0, 0.06, 0.321, 0.337, ink);
                box(side * 0.382, 0.393, -0.145, 0.051, 0.521, 0.044, ink, -0.142);
            }
            for (const board of [-1, 0, 1]) {
                box(0, 0.315, board * 0.114, 1.039, 0.049, 0.102, cedar);
            }
            box(0, 0.55, -0.18, 1.042, 0.169, 0.053, cedar, -0.142);
            break;
        case 'drying':
            for (const side of [-1, 1]) {
                pole(side * 0.904, 0.677, 0, 0.04, 1.354, wood);
            }
            box(0, 1.178, 0, 1.826, 0.019, 0.023, beam);
            for (let cloth = 0; cloth < 4; cloth++) {
                const x = cloth * 0.435 - 0.653;
                box(x, 0.943, 0, 0.377, 0.497, 0.042, [milk, sea, milk, red][cloth], 0.081);
                box(x, 0.761, 0.01, 0.379, 0.038, 0.043, cloth % 2 ? milk : honey, 0.081);
                for (const end of [-1, 1]) {
                    box(x + end * 0.121, 1.191, 0, 0.031, 0.116, 0.053, cedar);
                }
            }
            break;
        case 'well':
            pole(0, 0.199, 0, 0.465, 0.387, '#9b9486');
            pole(0, 0.387, 0, 0.495, 0.083, '#c7bda1');
            pole(0, 0.433, 0, 0.374, 0.029, '#34565e');
            for (const side of [-1, 1]) {
                box(side * 0.424, 0.731, 0, 0.085, 0.844, 0.089, beam);
                box(0, 1.197, side * 0.211, 1.187, 0.071, 0.508, sea, side * 0.527);
            }
            shape('tube', 0, 0.865, 0, 0.077, 1.144, 0.08, cedar, 0, 0, Math.PI / 2);
            pole(0, 0.638, 0, 0.014, 0.431, wood);
            shape('pot', 0, 0.592, 0, 0.148, 0.226, 0.15, cedar, Math.PI);
            break;
        case 'cart':
            box(0, 0.299, 0, 0.75, 0.079, 0.587, beam);
            for (const side of [-1, 1]) {
                box(0, 0.412, 0.267 * side, 0.799, 0.201, 0.069, cedar);
                box(0.563, 0.322, 0.18 * side, 0.575, 0.044, 0.044, wood, 0, 0, 0.197);
                shape('tube', 0, 0.22, 0.344 * side, 0.223, 0.075, 0.223, ink, Math.PI / 2);
                shape('tube', 0, 0.22, 0.344 * side, 0.162, 0.081, 0.162, wood, Math.PI / 2);
                box(0.358 * side, 0.416, 0, 0.056, 0.211, 0.543, wood);
            }
            for (let fruit = 0; fruit < 12; fruit++) {
                orb(
                    ((fruit % 4) - 1.5) * 0.16,
                    0.526,
                    Math.floor(fruit / 4) * 0.154 - 0.16,
                    0.1,
                    fruit % 2 ? red : honey,
                );
            }
            break;
        case 'trellis':
            for (const side of [-1, 1]) {
                box(side * 0.519, 0.635, 0, 0.082, 1.26, 0.121, milk);
                for (let leaf = 0; leaf < 9; leaf++) {
                    orb(side * 0.522, 0.192 + leaf * 0.131, 0.064 * Math.sin(leaf * 2), 0.1, '#598a3d');
                    orb(side * 0.53, 0.196 + leaf * 0.131, 0.109, 0.057, leaf % 3 ? '#ff7780' : milk);
                }
            }
            for (let step = -5; step <= 5; step++) {
                const height = 1.551 - 0.013 * step * step;
                box(step * 0.099, height, 0, 0.187, 0.075, 0.171, milk, 0, 0, -step * 0.198);
                orb(step * 0.102, height + 0.039, 0.08, 0.093, '#76a133');
                orb(step * 0.102, height + 0.071, 0.161, 0.056, step % 2 ? '#ff7b72' : milk);
            }
            break;
        case 'kitty':
            return portCat(scene);
        case 'stones':
            for (let stone = -1; stone <= 1; stone++) {
                shape(
                    'tube',
                    0.053 * Math.sin(stone),
                    0.022,
                    stone * 0.306,
                    0.233,
                    0.044,
                    0.138,
                    '#cfb994',
                    0,
                    stone * 0.21,
                );
            }
            break;
        case 'pot':
        case 'basket':
            shape('pot', 0, 0.153, 0, 0.229, 0.294, 0.229, kind === 'pot' ? '#c56538' : cedar, Math.PI);
            pole(0, 0.282, 0, 0.246, 0.064, wood);
            for (let petal = 0; petal < 9; petal++) {
                const angle = petal * 0.698;
                const x = 0.177 * Math.sin(angle);
                const z = 0.177 * Math.cos(angle);
                orb(x, 0.389, z, 0.102, '#619344');
                orb(x, 0.456 + 0.053 * Math.cos(petal * 3), z, 0.071, petal % 2 ? '#ff886c' : '#ffdd61');
            }
            break;
    }
}

// 海鸟的两翼独立绕翼根转动，烟团与鸟均跟随场景时钟暂停。
function portLife(scene) {
    const flock = new THREE.InstancedMesh(scene.geos.boulder, scene.mat, 21);
    const pose = new THREE.Object3D();
    flock.frustumCulled = false;
    flock.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.world.add(flock);
    function part(id, x, y, z, width, height, depth, heading, roll) {
        pose.position.set(x, y, z);
        pose.rotation.set(0, heading, roll, 'YXZ');
        pose.scale.set(width, height, depth);
        pose.updateMatrix();
        flock.setMatrixAt(id, pose.matrix);
    }
    const white = new THREE.Color('#fff6d9');
    const tip = new THREE.Color('#355764');
    for (let index = 0; index < flock.count; index++) {
        flock.setColorAt(index, index % 7 > 4 ? tip : white);
    }
    scene.clock.push(seconds => {
        for (let bird = 0; bird < 3; bird++) {
            const phase = seconds * 0.159 + bird * 0.161;
            const radius = 8 + bird * 0.89;
            const x = -6 + radius * Math.sin(phase);
            const z = 19 + radius * 0.43 * Math.cos(phase);
            const y = 2.867 + 0.418 * Math.sin(2.1 * phase) + bird * 0.361;
            const heading = Math.atan2(Math.cos(phase), -0.43 * Math.sin(phase));
            const flap = 0.58 * Math.sin(seconds * 5 + bird) * Math.pow(Math.sin(seconds * 0.68 + bird), 4);
            const start = 7 * bird;
            part(start, x, y, z, 0.1, 0.09, 0.232, heading, 0);
            for (const side of [-1, 1]) {
                const dx = Math.cos(heading) * side;
                const dz = -Math.sin(heading) * side;
                const index = start + (side === 1 ? 1 : 2);
                const up = 0.32 + flap;
                const lift = 0.301 * Math.sin(up);
                const reach = 0.302 * Math.cos(up);
                part(
                    index,
                    x + dx * reach * 0.5,
                    y + lift * 0.5,
                    z + dz * reach * 0.5,
                    0.188,
                    0.045,
                    0.105,
                    heading,
                    side * up,
                );
                part(
                    index + 2,
                    x + dx * (reach + 0.12),
                    y + lift - 0.03,
                    z + dz * (reach + 0.12),
                    0.14,
                    0.034,
                    0.081,
                    heading,
                    -0.24 * side,
                );
                part(
                    index + 4,
                    x + dx * (reach + 0.26),
                    y + lift - 0.091,
                    z + dz * (reach + 0.26),
                    0.091,
                    0.026,
                    0.054,
                    heading,
                    -0.482 * side,
                );
            }
        }
        flock.instanceMatrix.needsUpdate = true;
    });
}

function chimneyPuffs(scene) {
    const chimneys = scene.buildingSmoke;
    if (!chimneys.length) {
        return;
    }
    const mist = new THREE.MeshBasicMaterial({color: '#fff9dc', transparent: true, opacity: 0.263, depthWrite: false});
    const steam = new THREE.InstancedMesh(scene.geos.rock, mist, chimneys.length * 5);
    steam.frustumCulled = false;
    scene.world.add(steam);
    const pose = new THREE.Object3D();
    scene.clock.push(seconds => {
        chimneys.forEach(([x, y, z], index) => {
            for (let puff = 0; puff < 5; puff++) {
                const phase = (seconds * 0.238 + index * 0.176 + puff * 0.2) % 1;
                const width = 0.152 * Math.sin(phase * Math.PI);
                pose.position.set(x + phase * phase * 0.724, y + phase * 1.44, z + phase * 0.131);
                pose.scale.set(width, width * 1.34, width);
                pose.updateMatrix();
                steam.setMatrixAt(index * 5 + puff, pose.matrix);
            }
        });
        steam.instanceMatrix.needsUpdate = true;
    });
}

// 只让鱼在有足够水深的相邻水格间游动。挖填水道后重新取可用水域。
function portMinnows(scene, island) {
    const pools = [{x: -18, z: 3.52, y: 0.011, radius: 0.896}];
    for (const [key, type] of Object.entries(island.ground)) {
        if (type !== 'water') continue;
        const [x, z] = farmPoint(Number(key));
        const deep = [-1, 1].every(dx =>
            [-1, 1].every(dz => pondDepth(island.ground, x + dx * 0.41, z + dz * 0.41) > 0.76),
        );
        if (!deep || pools.some(pool => Math.hypot(pool.x - x, pool.z - z) < 3.4)) continue;
        pools.push({x, z, y: 0.273, radius: 0.71});
        if (pools.length === 5) break;
    }
    const material = new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, opacity: 0.65});
    const shoal = new THREE.InstancedMesh(scene.geos.boulder, material, pools.length * 9);
    shoal.frustumCulled = false;
    shoal.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const colors = ['#215b6a', '#ff973b', '#ffeed6'];
    for (let index = 0; index < shoal.count; index++) {
        shoal.setColorAt(index, new THREE.Color(colors[Math.floor(index / 3) % 3]));
    }
    const pose = new THREE.Object3D();
    scene.world.add(shoal);
    scene.clock.push(seconds => {
        let index = 0;
        for (const pool of pools) {
            for (let fish = 0; fish < 3; fish++) {
                const t = seconds * (0.59 + 0.067 * fish) + fish * 1.11 + pool.x;
                const radius = pool.radius * (0.96 - 0.143 * fish);
                const x = pool.x + radius * Math.cos(t);
                const z = pool.z + radius * 0.67 * Math.sin(t);
                const angle = Math.atan2(-Math.sin(t), 0.67 * Math.cos(t));
                pose.position.set(x, pool.y, z);
                pose.scale.set(0.068, 0.018, 0.177);
                pose.rotation.y = angle;
                pose.updateMatrix();
                shoal.setMatrixAt(index++, pose.matrix);
                const wag = 0.48 * Math.sin(seconds * 7.34 + fish);
                for (const side of [-1, 1]) {
                    const direction = angle + wag + side * 0.37;
                    pose.position.set(
                        x - 0.13 * Math.sin(angle) - 0.061 * Math.sin(direction),
                        pool.y,
                        z - 0.13 * Math.cos(angle) - 0.061 * Math.cos(direction),
                    );
                    pose.rotation.y = direction;
                    pose.scale.set(0.031, 0.012, 0.09);
                    pose.updateMatrix();
                    shoal.setMatrixAt(index++, pose.matrix);
                }
            }
        }
        shoal.instanceMatrix.needsUpdate = true;
    });
}
