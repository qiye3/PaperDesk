const homeScale = 2.45;
const cameraState = {scale: homeScale, horizontal: 0, vertical: 0};
const farmNow = () => Date.now();
const growth = (cell) => Math.min(1, Math.max(0, (Date.now() - cell.at) / (cell.due - cell.at)));
let sharedGL = null;
let sky = 'day';
const quiet = true;
function farmPoint(index) {
    const {side} = IslandFarm;
    const origin = (side - 1) / 2;
    return [(index % side) - origin, Math.floor(index / side) - origin];
}
function daylight() {
    const hour = new Date().getHours();
    if (hour < 6 || hour >= 19) {
        return 'night';
    }
    return hour === 6 || hour >= 17 ? 'gold' : 'day';
}

function drawFloat(item, scene) {
    const x = 1.55,
        z = 17.94;
    placeCollectible(scene, item, x, 0.05, z, 1.58, 2);
    scene.glow(x, 0.57, z + 0.51, 2.7);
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
                scene.water.uniforms.beacon.value.set(x, z > 0 ? 17.8 : -17.8);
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
    for (const {id, x, z, width, height} of IslandFarm.parcels) {
        if (island.owned.includes(id)) {
            continue;
        }
        const fog = new THREE.Mesh(
            new THREE.BoxGeometry(width - 0.03, 0.034, height - 0.03),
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
                scene.box(
                    x + (width - 0.14) * offset,
                    0.472,
                    z + (height / 2 - 0.06) * edge,
                    0.16,
                    0.008,
                    0.02,
                    '#c5dec1',
                );
                scene.box(
                    x + (width / 2 - 0.06) * edge,
                    0.472,
                    z + (height - 0.14) * offset,
                    0.02,
                    0.008,
                    0.14,
                    '#c5dec1',
                );
            }
        }
    }
    // 草地细节没有碰撞和经营效果，随占地消失，不另建动画或交互节点。
    for (const position of IslandFarm.positions) {
        if (island.cells[position] || !IslandFarm.available(state, position)) {
            continue;
        }
        const phase = Math.sin(position * 73.47) * 903.17;
        const seed = phase - Math.floor(phase);
        if (seed > 0.43) {
            continue;
        }
        const [east, south] = farmPoint(position);
        const x = east + 0.3 * Math.sin(position * 4.16);
        const z = south + 0.3 * Math.sin(position * 7.31);
        for (const side of [-1, 0, 1]) {
            scene.shape(
                'cone',
                x + side * 0.044,
                0.49,
                z + side * 0.024,
                0.029,
                0.125 + seed * 0.11,
                0.026,
                side ? '#7ea559' : '#96b25d',
                0,
                0,
                -side * 0.33,
            );
        }
        if (seed < 0.12) {
            scene.shape('round', x, 0.589, z, 0.05, 0.046, 0.05, seed < 0.06 ? '#fff4db' : '#ffcd5c');
        }
    }
    for (const [number, cell] of Object.entries(island.cells)) {
        const [x, z] = farmPoint(Number(number));
        const prize = cell.reward && state.collection.find((item) => item.date === cell.reward);
        if (prize) {
            const factor = cell.crop ? 0.24 + growth(cell) * 0.76 : 1;
            if (cell.crop) {
                scene.box(x, 0.47, z, 0.99, 0.08, 0.99, '#865634');
            }
            placeCollectible(scene, prize, x, cell.crop ? 0.53 : 0.45, z, 0.92 * factor, 1.48 * factor);
            if (cell.type === 'lamp') {
                scene.glow(x, 1.18, z, 1.8);
            }
        } else if (cell.crop) {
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
    const controls = new AbortController();
    const canvas = gl.domElement;
    const markers = document.getElementById('markers');
    const pins = document.getElementById('pins');
    let lastProjection = '';
    let firstMarker;
    function focus() {
        cameraState.horizontal = 0;
        cameraState.vertical = 0;
        cameraState.scale = homeScale;
        size();
    }
    let drag = null;
    function basePixels() {
        const compact = innerWidth < 740;
        const reserve = compact ? 0 : document.getElementById('panel').offsetWidth + 36;
        const height = compact ? view.clientHeight * 0.54 : view.clientHeight;
        return Math.min((view.clientWidth - reserve) / 39.5, height / 30.2);
    }
    function clampPan() {
        const max = (cameraState.scale - 1) * 19.3;
        cameraState.horizontal = Math.max(-max, Math.min(max, cameraState.horizontal));
        cameraState.vertical = Math.max(-max, Math.min(max, cameraState.vertical));
    }
    function zoom(factor) {
        const next = factor === 0 ? 1 : Math.min(6, Math.max(1, cameraState.scale * factor));
        const ratio = next / cameraState.scale;
        cameraState.horizontal *= ratio;
        cameraState.vertical *= ratio;
        cameraState.scale = next;
        clampPan();
        size();
    }
    function wheel(event) {
        event.preventDefault();
        zoom(Math.exp(-event.deltaY * 0.002));
    }
    for (const target of [canvas, markers]) {
        target.addEventListener('wheel', wheel, {passive: false, signal: controls.signal});
    }
    canvas.addEventListener(
        'pointerdown',
        (event) => {
            if (cameraState.scale <= 1) {
                return;
            }
            canvas.setPointerCapture(event.pointerId);
            drag = {
                x: event.clientX,
                y: event.clientY,
                left: cameraState.horizontal,
                top: cameraState.vertical,
            };
        },
        {signal: controls.signal},
    );
    canvas.addEventListener(
        'pointermove',
        (event) => {
            if (!drag) {
                return;
            }
            cameraState.horizontal = drag.left + (event.clientX - drag.x) / basePixels();
            cameraState.vertical = drag.top + (event.clientY - drag.y) / basePixels();
            clampPan();
            size();
        },
        {signal: controls.signal},
    );
    canvas.addEventListener(
        'lostpointercapture',
        () => {
            drag = null;
        },
        {signal: controls.signal},
    );

    function size() {
        const width = view.clientWidth,
            height = view.clientHeight;
        const compact = innerWidth < 740;
        const reserve = compact ? 0 : document.getElementById('panel').offsetWidth + 36;
        const heightAvailable = compact ? height * 0.54 : height;
        const baseScale = Math.max(1, Math.min((width - reserve) / 39.5, heightAvailable / 30.2));
        const scale = baseScale * cameraState.scale;
        const panX = cameraState.horizontal * baseScale;
        const panY = cameraState.vertical * baseScale;
        if (
            canvas.width !== Math.floor(width * gl.getPixelRatio()) ||
            canvas.height !== Math.floor(height * gl.getPixelRatio())
        ) {
            gl.setSize(width, height, false);
        }
        cam.left = (-(width - reserve) / 2 - panX) / scale;
        cam.right = cam.left + width / scale;
        cam.top = (heightAvailable / 2 + panY) / scale;
        cam.bottom = cam.top - height / scale;
        cam.position.set(3.8, 33, 34);
        cam.lookAt(0, 0.58, 0);
        document
            .getElementById('markers')
            .style.setProperty('--pin', Math.max(9, Math.min(27, scale * 0.61)) + 'px');
        view.dataset.scale = String(cameraState.scale);

        cam.updateMatrixWorld();
        cam.updateProjectionMatrix();
        // 拖拽只平移整层。缩放、改变窗口或更新格子时才重新投影。
        markers.style.width = width - reserve + 'px';
        markers.style.height = heightAvailable + 'px';
        pins.style.transform = 'translate3d(' + panX + 'px,' + panY + 'px,0)';
        const projection = [width, height, reserve, scale].join('/');
        if (lastProjection === projection && firstMarker === pins.firstElementChild) {
            frames.invalidate();
            return;
        }
        firstMarker = pins.firstElementChild;
        lastProjection = projection;
        for (const marker of pins.children) {
            const [x, z] = marker.dataset.marker.split(',').map(Number);
            const projected = new THREE.Vector3(x, 0.49, z).project(cam);
            const left = ((1 + projected.x) * width) / 2;
            const top = ((1 - projected.y) * height) / 2;

            marker.style.left = left - panX + 'px';
            marker.style.top = top - panY + 'px';
        }
        frames.invalidate();
    }
    const observer = new ResizeObserver(size);
    observer.observe(view);
    size();
    frames.start();
    return {
        sync: frames.sync,
        zoom,
        focus,
        size,
        dispose() {
            controls.abort();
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
