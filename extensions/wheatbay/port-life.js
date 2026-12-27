function portCat(scene) {
    harborModel(scene, 'friend_cat');
    if (scene.preview) {
        harborModel(scene, 'friend_tail', 0, {}, [0.114, 0.084, -0.13]);
        return;
    }
    // 摆尾支点随摆件的旋转、缩放一起变换，图鉴里使用同一副静止姿态。
    const tail = scene.portGroup(() => harborModel(scene, 'friend_tail'));
    const frame = scene.frameAt();
    tail.applyMatrix4(frame);
    tail.position.set(0.114, 0.084, -0.13).applyMatrix4(frame);
    tail.rotation.reorder('YXZ');
    tail.children[0].castShadow = false;
    const angle = tail.rotation.y;
    const phase = tail.position.x + tail.position.z;
    scene.clock.push(seconds => {
        tail.rotation.y = angle + 0.22 * Math.sin(phase + seconds * 1.79);
        tail.rotation.z = 0.062 * Math.cos(phase + seconds * 2.13);
    });
}

function portFurniture(scene, kind) {
    if (kind === 'kitty') return portCat(scene);
    harborModel(scene, 'yard_' + kind);
}

// 所有同类生物共享一份顶点色几何，每帧只更新动画关节的实例矩阵。
function friendBatch(scene, id, count, material = scene.painted) {
    const group = new THREE.InstancedMesh(harborGeometry(scene, id), material, count);
    group.frustumCulled = false;
    group.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.world.add(group);
    return group;
}

// 海鸟双翼绕各自翼根转动。羽尖的后掠和下弯直接保留在 Blender 网格里。
function portLife(scene) {
    const bodies = friendBatch(scene, 'friend_gull', 3);
    const left = friendBatch(scene, 'friend_wing_l', 3);
    const right = friendBatch(scene, 'friend_wing_r', 3);
    const pose = new THREE.Object3D();
    const wings = new THREE.Object3D();
    pose.add(wings);
    scene.clock.push(seconds => {
        for (let bird = 0; bird < 3; bird++) {
            const phase = seconds * 0.159 + bird * 0.161;
            const radius = 8 + bird * 0.89;
            const x = -6 + radius * Math.sin(phase);
            const z = 19 + radius * 0.43 * Math.cos(phase);
            const y = 2.867 + 0.418 * Math.sin(2.1 * phase) + bird * 0.361;
            const heading = Math.atan2(Math.cos(phase), -0.43 * Math.sin(phase));
            const flap = 0.58 * Math.sin(seconds * 5 + bird) * Math.pow(Math.sin(seconds * 0.68 + bird), 4);
            pose.position.set(x, y, z);
            pose.rotation.y = heading;
            for (const side of [-1, 1]) {
                wings.position.set(side * 0.051, 0.014, -0.017);
                wings.rotation.z = side * (0.32 + flap);
                pose.updateMatrixWorld();
                (side < 0 ? left : right).setMatrixAt(bird, wings.matrixWorld);
            }
            bodies.setMatrixAt(bird, pose.matrixWorld);
        }
        bodies.instanceMatrix.needsUpdate = true;
        left.instanceMatrix.needsUpdate = true;
        right.instanceMatrix.needsUpdate = true;
    });
}

function chimneyPuffs(scene) {
    const chimneys = scene.buildingSmoke;
    if (!chimneys.length) {
        return;
    }
    const cold = scene.season === 3;
    const mist = new THREE.MeshBasicMaterial({color: cold ? '#f3faff' : '#fff9dc', transparent:true, opacity:cold ? .46 : .21, depthWrite:false});
    const steam = new THREE.InstancedMesh(scene.geos.round, mist, chimneys.length * 5);
    steam.frustumCulled = false;
    scene.world.add(steam);
    const pose = new THREE.Object3D();
    scene.clock.push(seconds => {
        chimneys.forEach(([x, y, z], index) => {
            for (let puff = 0; puff < 5; puff++) {
                const phase = (seconds * 0.238 + index * 0.176 + puff * 0.2) % 1;
                const width = (cold ? .213 : .152) * Math.sin(phase * Math.PI);
                const curl = Math.sin(seconds*1.44+index+phase*3.1)*phase*.19;
                pose.position.set(x + phase * phase * 0.724 + curl, y + phase * (cold ? 2.02 : 1.44), z + phase * 0.131);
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
    if (scene.season === 3) return;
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
    const material = new THREE.MeshBasicMaterial({
        transparent: true, depthWrite: false, opacity: 0.65, vertexColors: true,
    });
    const shoal = friendBatch(scene, 'friend_minnow', pools.length * 3, material);
    const fins = friendBatch(scene, 'friend_fin', pools.length * 3, material);
    const colors = ['#326881', '#ffab4c', '#ffeed6'].map(tint => new THREE.Color(tint));
    for (let index = 0; index < shoal.count; index++) {
        shoal.setColorAt(index, colors[index % 3]);
        fins.setColorAt(index, colors[index % 3]);
    }
    const pose = new THREE.Object3D();
    const tail = new THREE.Object3D();
    // 浅水中只露鱼背，保留原先在水面下的厚度和游动范围。
    pose.scale.y = 0.29;
    tail.position.z = -0.146;
    pose.add(tail);
    scene.clock.push(seconds => {
        let index = 0;
        for (const pool of pools) {
            for (let fish = 0; fish < 3; fish++) {
                const t = seconds * (0.59 + 0.067 * fish) + fish * 1.11 + pool.x;
                const radius = pool.radius * (0.96 - 0.143 * fish);
                pose.position.set(pool.x + radius * Math.cos(t), pool.y, pool.z + radius * 0.67 * Math.sin(t));
                pose.rotation.y = Math.atan2(-Math.sin(t), 0.67 * Math.cos(t));
                tail.rotation.y = 0.48 * Math.sin(seconds * 7.34 + fish);
                pose.updateMatrixWorld();
                shoal.setMatrixAt(index, pose.matrixWorld);
                fins.setMatrixAt(index, tail.matrixWorld);
                index++;
            }
        }
        shoal.instanceMatrix.needsUpdate = true;
        fins.instanceMatrix.needsUpdate = true;
    });
}
