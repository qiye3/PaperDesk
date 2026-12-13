// 16 × 12 的海岸图内有 8 × 6 格可用草地。每个区恰好 4 × 3 格。
const coast = [
    '................',
    '......ssss......',
    '....ssssssss....',
    '...sggggggggs...',
    '..ssggggggggss..',
    '..ssggggggggss..',
    '..ssggggggggss..',
    '..ssggggggggss..',
    '...sggggggggs...',
    '....ssssssss....',
    '......ssss......',
    '................',
];
const tile = (index) => coast[index >> 4][index % 16];
const farmNow = () => Date.now();
const growth = (cell) => Math.min(1, Math.max(0, (Date.now() - cell.at) / (cell.due - cell.at)));
let sharedGL = null;
let sky = 'day';
const quiet = true;
const farmPoint = (index) => [(index % 8) - 3.5, Math.floor(index / 8) - 2.5];
function daylight() {
    const hour = new Date().getHours();
    if (hour < 6 || hour >= 19) {
        return 'night';
    }
    return hour === 6 || hour >= 17 ? 'gold' : 'day';
}

function drawFloat(item, scene) {
    const {shape, glow, box, pole} = scene;
    // 提灯鸭是一只鸭形灯壳，灯芯位于透明的腹部，光圈由海面着色器绘制。
    const tint = IslandItems.colors[item.color];
    const x = 1.55,
        z = 4.74;
    const lit = '#fff2a0';
    pole(x, 0.14, z, 0.49, 0.18, '#ab6b32');
    if (item.kind === 'duck') {
        shape('round', x, 0.51, z, 0.56, 0.42, 0.59, tint);
        shape('round', x, 0.46, z + 0.32, 0.38, 0.31, 0.38, lit, 0, 0, 0, true);
        shape('round', x, 1.02, z + 0.18, 0.42, 0.38, 0.4, tint);
        shape('round', x, 0.93, z + 0.57, 0.18, 0.08, 0.18, '#ff853e');
        for (const sign of [-1, 1]) {
            shape('round', x + sign * 0.23, 1.025, z + 0.5, 0.045, 0.061, 0.04, '#342932');
            shape('round', x + sign * 0.48, 0.54, z - 0.03, 0.14, 0.24, 0.36, '#ffcd51');
        }
        const handle = new THREE.Mesh(
            new THREE.TorusGeometry(0.19, 0.027, 6, 20),
            new THREE.MeshStandardMaterial({color: '#9f5d28'}),
        );
        handle.position.set(x, 1.42, z + 0.18);
        scene.world.add(handle);
    } else {
        shape('tube', x, 0.65, z, 0.33, 0.87, 0.33, lit, 0, 0, 0, true);
        shape('cone', x, 1.32, z, 0.53, 0.46, 0.53, tint);
        for (const corner of [-1, 1]) {
            box(x + corner * 0.31, 0.65, z, 0.06, 0.9, 0.06, tint);
        }
    }
    glow(x, 0.44, z + 0.55, 2.35);
    scene.water.uniforms.lantern.value.set(x, z);
}
function drawBuilding(scene, cell, x, z) {
    const {pine, house, canopy, box, lamp, fence, windmill, shape, glow} = scene;
    const tint = IslandItems.colors[cell.color];
    switch (cell.type) {
        case 'house':
            house(x, z, 0, '#d45936', 1.13, false);
            break;
        case 'pine':
            pine(x, z, 1.12);
            break;
        case 'tree':
            canopy(x, z, 0.94);
            break;
        case 'lamp':
            lamp(x, z);
            if (scene.night) {
                scene.shape('tube', x, 0.467, z, 0.46, 0.01, 0.46, '#dcba65');
            }
            break;
        case 'path':
            box(x, 0.463, z, 0.96, 0.06, 0.96, '#ddc38f');
            break;
        case 'fence':
            fence(x, z, 0, 0.93);
            break;
        case 'mill':
            windmill(x, z);
            break;
        case 'coop':
            house(x, z, 0, '#668ba1', 0.52, false);
            shape('round', x + 0.19, 0.66, z + 0.28, 0.23, 0.21, 0.23, tint || '#fff7df');
            shape('round', x + 0.18, 0.89, z + 0.32, 0.14, 0.15, 0.14, tint || '#fff7df');
            shape('round', x + 0.18, 1.04, z + 0.32, 0.055, 0.09, 0.045, '#cc4127');
            box(x + 0.18, 0.88, z + 0.46, 0.08, 0.05, 0.09, '#ff8d12');
            break;
        case 'glass':
            box(x, 0.78, z, 0.84, 0.65, 0.88, '#96cdcf');
            for (const side of [-1, 1]) {
                box(x + 0.22 * side, 1.19, z, 0.55, 0.09, 1, tint || '#c0eeee', 0, 0, -side * 0.42);
            }
            for (const offset of [-0.4, 0, 0.4]) {
                box(x + offset, 0.78, z + 0.45, 0.042, 0.66, 0.046, '#fff2d1');
            }
            break;
        case 'beacon':
            for (let band = 0; band < 5; band++) {
                const width = 0.43 - band * 0.035;
                shape('tube', x, 0.7 + band * 0.46, z, width, 0.46, width, band % 2 ? '#d95b3d' : '#fff1d6');
            }
            shape('tube', x, 2.98, z, 0.34, 0.46, 0.34, '#ffdf84', 0, 0, 0, scene.night);
            shape('cone', x, 3.37, z, 0.49, 0.4, 0.49, '#cf4930');
            glow(x, 2.98, z, 2.5);
            if (scene.night) {
                scene.water.uniforms.beacon.value.set(x, z > 0 ? 4.6 : -4.6);
            }
            break;
    }
}
function landscape(state, scene) {
    const island = IslandFarm.current(state);
    // 海面随岛屿变化，入夜保留暖色灯光。
    if (state.current === 1) {
        scene.water.uniforms.light.value.lerp(new THREE.Color('#62c6a5'), 0.32);
        scene.water.uniforms.deep.value.lerp(new THREE.Color('#126470'), 0.23);
    } else if (state.current === 2) {
        scene.water.uniforms.light.value.lerp(new THREE.Color('#7eacfa'), 0.34);
        scene.water.uniforms.deep.value.lerp(new THREE.Color('#293384'), 0.3);
    }
    for (let area = island.areas; area < 4; area++) {
        const x = area >= 2 ? 2 : -2;
        const z = area % 2 ? -1.5 : 1.5;
        const fog = new THREE.Mesh(
            new THREE.BoxGeometry(3.97, 0.034, 2.97),
            new THREE.MeshBasicMaterial({
                color: scene.night ? '#386883' : '#94bed1',
                transparent: true,
                opacity: 0.44,
                depthWrite: false,
            }),
        );
        fog.position.set(x, 0.45, z);
        scene.world.add(fog);
        for (const edge of [-1, 1]) {
            for (let i = 0; i < 12; i++) {
                const offset = (i + 0.5) / 12 - 0.5;
                scene.box(x + 3.86 * offset, 0.472, z + 1.42 * edge, 0.16, 0.008, 0.02, '#c5dec1');
                scene.box(x + 1.92 * edge, 0.472, z + 2.82 * offset, 0.02, 0.008, 0.14, '#c5dec1');
            }
        }
    }
    for (const [number, cell] of Object.entries(island.cells)) {
        const [x, z] = farmPoint(Number(number));
        if (cell.crop) {
            const id = IslandItems.crops[cell.type][4];
            scene.grow(number, x, z, {...cell, id, tint: IslandItems.colors[cell.color]});
        } else {
            drawBuilding(scene, cell, x, z);
        }
    }
    if (state.light) {
        drawFloat(state.light, scene);
    }
    scene.finish();
}
function islandScene(state, scene) {
    const {view, world, cam, water, gl, clock} = scene;
    landscape(state, scene);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frames = islandFrames((delta) => {
        islandSeconds += delta;
        water.uniforms.time.value = islandSeconds;
        for (const animate of clock) {
            animate(islandSeconds);
        }
        gl.render(world, cam);
    }, reduced);
    function size() {
        const width = view.clientWidth,
            height = view.clientHeight;
        const compact = innerWidth < 740;
        const reserve = compact ? 0 : document.getElementById('panel').offsetWidth + 36;
        const heightAvailable = compact ? height * 0.54 : height;
        const scale = Math.max(1, Math.min((width - reserve) / 14.1, heightAvailable / 11.5));
        gl.setSize(width, height, false);
        cam.left = -(width - reserve) / 2 / scale;
        cam.right = cam.left + width / scale;
        cam.top = (heightAvailable * 0.5) / scale;
        cam.bottom = cam.top - height / scale;
        cam.position.set(4.2, 20.1, 20);
        cam.lookAt(0, 0.58, 0);
        cam.updateMatrixWorld();
        cam.updateProjectionMatrix();
        for (const marker of document.querySelectorAll('[data-marker]')) {
            const [x, z] = marker.dataset.marker.split(',').map(Number);
            const projected = new THREE.Vector3(x, 0.49, z).project(cam);
            marker.style.left = ((1 + projected.x) * width) / 2 + 'px';
            marker.style.top = ((1 - projected.y) * height) / 2 + 'px';
        }
        frames.invalidate();
    }
    const observer = new ResizeObserver(size);
    observer.observe(view);
    size();
    frames.start();
    return {
        sync: frames.sync,
        size,
        dispose() {
            observer.disconnect();
            frames.dispose();
            const geometries = new Set(Object.values(scene.geos)),
                materials = new Set();
            world.traverse((mesh) => {
                if (mesh.geometry) {
                    geometries.add(mesh.geometry);
                }
                if (mesh.material) {
                    materials.add(mesh.material);
                }
                if (mesh.isInstancedMesh) {
                    mesh.dispose();
                }
            });
            geometries.delete(scene.floor);
            geometries.forEach((geometry) => geometry.dispose());
            materials.forEach((material) => material.dispose());
            scene.lights?.dispose();
            scene.sun.shadow.dispose();
        },
    };
}
