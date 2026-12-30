const farmNow = () => Date.now();
const growth = (cell) => Math.min(1, Math.max(0, (Date.now() - cell.at) / (cell.due - cell.at)));
let sharedGL = null;
let islandShadow;
// Three.js 在最后一份材质销毁时释放对应的 WebGL 程序。四岛轮换时按程序各留一个
// 已经退场的材质，复用编译结果。场景、动画、阴影和实例缓冲仍按原时机释放。
function islandProgramCache(limit) {
    const holders = new Map();

    function retire(renderer, material) {
        // 内置 Three r160 记录了此材质实际绘制时用过的程序。未绘制或不支持查询就直接释放。
        const record = renderer.properties?.get?.(material);
        const program = record?.currentProgram;
        if (!program || !record.programs || record.programs.size > 2) {
            material.dispose();
            return;
        }
        const previous = holders.get(program);
        if (previous) {
            holders.delete(program);
            holders.set(program, previous);
            if (material !== previous) {
                material.dispose();
            }
            return;
        }
        // 退场材质不会再给模型使用。去掉编译回调对旧场景和游戏状态的引用。
        delete material.onBeforeCompile;
        delete material.customProgramCacheKey;
        holders.set(program, material);
        if (holders.size > limit) {
            const oldest = holders.keys().next().value;
            holders.get(oldest).dispose();
            holders.delete(oldest);
        }
    }

    function clear() {
        for (const material of holders.values()) {
            material.dispose();
        }
        holders.clear();
    }
    return {retire, clear};
}

const islandPrograms = islandProgramCache(48);
let sky = 'day';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let farmForeground = true;
function farmPoint(index) {
    const {side} = IslandFarm;
    const origin = (side - 1) / 2;
    return [(index % side) - origin, Math.floor(index / side) - origin];
}

// 沿旧版的宽腰和两侧岬角铺设沙岸。中间的整块农田和外侧沙滩使用独立的边界。
function islandCoast(x, z, grass = false) {
    const east = Math.abs(x);
    const south = Math.abs(z);
    const covered = Math.max(east, south) <= IslandFarm.side / 2;
    if (covered) {
        return 0;
    }
    function rounded(width, height, radius) {
        const dx = Math.max(east - width + radius, 0);
        const dz = Math.max(south - height + radius, 0);
        return Math.sqrt(dx * dx + dz * dz) - radius;
    }
    const curve = 0.23 * Math.sin(1.4 * x + 0.39 * z) + 0.18 * Math.cos(1.12 * z - 0.43 * x);
    const bays = 0.34 * Math.sin(0.52 * x - 0.33 * z) + 0.22 * Math.sin(z * 0.77 + x * 0.18);
    if (grass) {
        const meadow = Math.min(rounded(16.8, 16.8, 2.1), rounded(x > 0 ? 22.9 : 20.9, 13.9, 5.2), rounded(11.8, 18.2, 3.6));
        return Math.max(0, meadow + 0.55 + curve + 0.55 * bays);
    }
    const coast = Math.min(
        rounded(18.8, 18.5, 3.6),
        rounded(22, 15.8, 4.9),
        rounded(24.8, 10.4, 4.1),
        rounded(10.1, 20.9, 3.8),
    );
    return Math.max(0, coast + 0.52 + curve + bays + 0.08 * Math.sin(3.4 * x - z * 1.4));
}

// 浮灯和灯塔跟随实际水线，始终留在近岸的海面上。
function nearWater(x, side) {
    let south = IslandFarm.side / 2;
    while (south < 24 && islandCoast(x, side * south) < 1.65) {
        south += 0.1;
    }
    return side * south;
}
function drawShore(scene) {
    // 岩石和草簇只在可用土地以外，复用场景的实例网格。
    const clusters = [
        [-23.9, -8, 0.9],
        [-22.8, 6.4, 0.76],
        [-17.7, 14.8, 0.75],
        [-7.1, 20.1, 0.46],
        [12.4, 17.7, 0.57],
        [21.8, 12.3, 1.1],
        [24.2, -4.5, 0.66],
        [18.6, -15.2, 0.6],
        [5.4, -20.3, 0.73],
        [-13.1, -17.8, 0.9],
    ];
    for (const [x, z, radius] of clusters) {
        for (let step = 0; step < 5; step++) {
            const angle = step * 2.42 + x;
            const width = radius * (1 - step * 0.16);
            const offset = step === 0 ? 0 : radius * (0.82 + step * 0.16);
            const east = x + offset * Math.sin(angle);
            const south = z + offset * Math.cos(angle);
            const height = islandCoast(east, south) > 0.7 ? 0 : 0.17;
            scene.shape(
                'rock',
                east,
                height + width * 0.15,
                south,
                width,
                width * 0.72,
                width * 0.87,
                ['#8c9186', '#9d9e94', '#c9bfab', '#b1ad9d', '#efe0c1'][step],
                0.15,
                angle,
                0.1,
            );
        }
    }
    for (let n = 0; n < 360; n++) {
        const angle = n * 2.39;
        const radius = 17 + 3.6 * Math.sin(n * 4.7);
        const x = radius * Math.sin(angle) * 1.17;
        const z = radius * Math.cos(angle);
        if (Math.max(Math.abs(x), Math.abs(z)) < 16.36 || islandCoast(x, z, true) > 0.35 || waterDepth(x, z) > -0.6) {
            continue;
        }
        for (const direction of [-1, 0, 1]) {
            scene.shape(
                'rock',
                x + 0.18 * direction,
                0.52,
                z + direction * 0.05,
                0.25,
                0.22 + 0.07 * Math.sin(angle),
                0.22,
                direction ? '#86ac4a' : '#729648',
                0,
                angle,
            );
        }
        scene.shape('round', x + 0.09, 0.76, z, 0.096, 0.088, 0.096, n % 2 ? '#fff9c5' : '#ffc35d');
    }
}

// 不随地块数量增加粒子。冬季飘雪，春秋落花叶，夏天入夜出现萤火。
// 每盏灯单独占用一个近岸位置，保留模型各自的涟漪、灯光和点击动作。
function lampPoint(index) {
    const column = index % 8;
    const x = (1.55 + Math.floor(column / 2) * 3.1) * (column % 2 ? -1 : 1);
    const z = nearWater(x, 1) + Math.floor(index / 8) * 2.9;
    return [x,z];
}
function drawFloat(item, scene, index, firstLamp) {
    const [x,z] = lampPoint(index);
    placeCollectible(scene, item, x, 0.05, z, 1.58, 2, -1 - index);
    if (item.kind === 'lotus') {
        return;
    }
    scene.glow(x, 0.57, z + 0.51, 2.7);
    if (scene.night && firstLamp) {
        scene.water.uniforms.lantern.value.set(x, z);
    }
}
function drawBuilding(scene, cell, x, z) {
    const {pine, house, canopy, box, lamp, fence, windmill, shape, glow} = scene;
    const tint = IslandItems.colors[cell.color];
    switch (cell.type) {
        case 'house':
            house(x, z, 0, '#d45936', 1.13, false);
            if (scene.night) {
                glow(x + 0.16, 0.49, z + 0.78, 2.1);
            }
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
            windmill(x, z, cell.due > Date.now());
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
                scene.water.uniforms.beacon.value.set(x, nearWater(x, z > 0 ? 1 : -1));
            }
            break;
    }
}
function landscape(state, scene) {
    const island = IslandFarm.current(state);
    const roam = !state.survey && !state.tending && !reducedMotion.matches;
    if (roam) {
        scene.catHomes = [];
    }
    drawDistricts(scene,state,island);
    drawGround(scene, island.ground);
    climateParticles(scene,state.portLayout);
    for (const {id, x, z, width, height} of state.survey ? IslandFarm.parcels : []) {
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
        fog.userData.parcel = id;
        scene.plots.push(fog);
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
    if (!scene.port) scatterGrass(state, scene, island);
    drawIslandObjects(state, scene, island, roam);
}
function scatterGrass(state, scene, island) {
    for (const position of IslandFarm.positions) {
        if (island.cells[position] || island.ground[position] || (state.survey && !IslandFarm.available(state, position))) {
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
}
function drawIslandObjects(state, scene, island, roam) {
    const animals = [];
    for (const [number, cell] of Object.entries(island.cells)) {
        const [x, z] = farmPoint(Number(number));
        if (cell.type === 'picnic') {
            continue;
        }
        const prize = cell.reward && state.collection.find((item) => item.date === cell.reward);
        if (prize) {
            const factor = cell.crop ? 0.24 + growth(cell) * 0.76 : 1;
            if (cell.crop) {
                if (scene.port) {
                    valleySoil(scene, x, z);
                } else {
                    scene.box(x, 0.47, z, 0.99, 0.08, 0.99, '#865634');
                }
            }
            placeCollectible(scene, prize, x, cell.crop ? 0.53 : 0.45, z, 0.92 * factor, 1.48 * factor, Number(number));
            if (cell.type === 'lamp') {
                scene.glow(x, 1.18, z, 1.8);
                scene.glow(x, 0.48, z, 2.2);
            }
        } else if (roam && Object.hasOwn(IslandItems.animals, cell.type)) {
            animals.push({home:Number(number), kind:cell.type, due:cell.due});
            pastureHome(scene, cell.type, x, z, cell.due > Date.now());
        } else if (scene.port && regionBuilding(scene,island,Number(number),cell,x,z)) {
            continue;
        } else if (cell.crop) {
            const id = IslandItems.crops[cell.type][4];
            scene.grow(number, x, z, {...cell, id, tint: IslandItems.colors[cell.color]});
        } else {
            if (!productionBuilding(scene, cell, x, z)) drawBuilding(scene, cell, x, z);
        }
    }
    let firstLamp = true;
    for (const [index, date] of (island.lights || []).entries()) {
        const item = state.collection.find(entry => entry.date === date);
        if (item) {
            drawFloat(item, scene, index, firstLamp);
            if (item.kind !== 'lotus') {
                firstLamp = false;
            }
        }
    }
    if (scene.port) {
        finishPort(scene);
    }
    drawPicnic(state, scene);
    drawResident(state, scene);
    drawIslandSeasons(scene, state, island);
    if (roam) {
        const kittyExits = scene.catHomes.length ? new Map() : null;
        scene.pasture = drawPasture(state, scene, animals, kittyExits);
        scene.kitties = drawKitties(scene, state, island, kittyExits);
    }
    scene.finish();
}
// 动画时钟跟随岛景。生产状态只在场景重建时读取，不用动效计时判断是否成熟。
function animateCollectibles(state, scene) {
    const {cells} = IslandFarm.current(state);
    const {collectibles, cam, night} = scene;
    const now = Date.now();
    const growing = Object.keys(cells).map(Number).filter(index => cells[index].crop && cells[index].due > now);
    const projected = new THREE.Vector3();
    const start = islandSeconds;
    let next = 0;
    function working(index) {
        const cell = cells[index];
        if (cell?.type !== 'glass') {
            return cell?.due > now;
        }
        const [x, z] = farmPoint(index);
        return growing.some(crop => {
            const [east, south] = farmPoint(crop);
            return Math.abs(east - x) <= 1 && Math.abs(south - z) <= 1;
        });
    }
    const actors = Array.from(collectibles, ([index, body]) => ({
        index, body, working: working(index), motion: body.userData.motion,
    }));
    function draw(seconds) {
        if (seconds < next) {
            return;
        }
        const far = cameraState.scale < 2;
        next = seconds + (far ? 1 / 12 : 1 / 30) - 0.001;
        for (const actor of actors) {
            projected.copy(actor.body.position).project(cam);
            if (Math.abs(projected.x) > 1.2 || Math.abs(projected.y) > 1.35) {
                continue;
            }
            actor.motion.update(seconds - start, night, actor.working);
        }
    }
    function react(index, placed = false) {
        if (!reducedMotion.matches) {
            collectibles.get(index)?.userData.motion.trigger(islandSeconds - start, placed);
            next = 0;
        }
    }
    // 地块按钮和模型都可触发动效。只在松开鼠标时做一次拾取。
    function tap(event) {
        if (scene.greet?.(event)) {
            return;
        }
        const cat = scene.kitties?.pick(event);
        if (cat !== undefined) {
            inspectKitty(cat, event);
            return;
        }
        const pet = scene.pasture?.pick(event);
        if (pet !== undefined) {
            inspectAnimal(pet, event);
            return;
        }
        const marker = event.target.closest('[data-op="cell"]');
        if (marker) {
            react(Number(marker.dataset.index));
            return;
        }
        const canPlay = scene.seasonProps && scene.seasonAction && !reducedMotion.matches;
        if ((!actors.length && !state.survey && !canPlay) || event.target !== scene.gl.domElement) {
            return;
        }
        const bounds = event.target.getBoundingClientRect();
        const ray = new THREE.Raycaster();
        ray.setFromCamera({
            x: 2 * (event.clientX - bounds.left) / bounds.width - 1,
            y: 1 - 2 * (event.clientY - bounds.top) / bounds.height,
        }, cam);
        if (state.survey) {
            const [hit] = ray.intersectObjects(scene.plots, false);
            if (hit) {
                document.querySelector(`#pins [data-op="area"][data-index="${hit.object.userData.parcel}"]`)?.click();
            }
            return;
        }
        const hit = ray.intersectObjects([...collectibles.values()], true).find(entry => entry.object.isInstancedMesh);
        if (hit) {
            let body = hit.object;
            while (body.parent !== scene.world) {
                body = body.parent;
            }
            react(actors.find(actor => actor.body === body).index);
        } else if (canPlay) {
            const prop = scene.seasonProps.find(zone => ray.ray.intersectsSphere(zone));
            if (prop) {
                scene.seasonAction(prop.center.x, prop.center.z);
            }
        }
    }
    if (actors.length) {
        scene.clock.push(draw);
    }
    return {tap, react};
}
function islandScene(state, scene) {
    const {view, world, cam, water, gl, clock} = scene;
    scene.collectibles = new Map();
    scene.plots = [];
    landscape(state, scene);
    const actors = animateCollectibles(state, scene);
    const reduced = reducedMotion.matches;
    // 只有转动的风车要实时更新阴影。静态岛景在日照变化或重建时重画一次。
    gl.shadowMap.needsUpdate = true;
    const frame = miniatureFrame(scene);
    const cull = harborVisibility(scene);
    const movingShadows = Object.values(IslandFarm.current(state).cells).some(cell=>cell.type==='mill') ||
        state.portLayout?.pieces.some(piece=>['windhouse','windMill'].includes(piece.kind));
    gl.shadowMap.autoUpdate=false;
    let lastShadow = -Infinity;
    const load = islandLoad();
    let interactive = true;
    let compiling = frame.prepare?.(scene);
    const frames = islandFrames((delta) => {
        if (compiling) return;
        const elapsed = reduced || sceneCovered || !farmForeground ? 0 : delta;
        camera.update(elapsed);
        const photo = document.body.classList.contains('portPhoto');
        const light = load(delta * 1000, interactive && !photo && !reduced && elapsed > 0);
        islandSeconds += elapsed;
        water.uniforms.time.value = islandSeconds;
        for (const animate of clock) {
            animate(islandSeconds);
        }
        const shadowInterval = cameraState.scale > 2 ? .16 : .6;
        if (movingShadows && islandSeconds - lastShadow > shadowInterval * (light ? 2 : 1)) {
            gl.shadowMap.needsUpdate=true;
            lastShadow=islandSeconds;
        }
        cull();
        frame.draw(scene, photo, light);
    }, reduced, () => !compiling && farmForeground, now => {
        interactive = camera.active(now);
        return 1000 / (interactive ? 60 : 30);
    });
    // 保持太阳方位和北京时钟同步。每分钟只调整光源，不重新生成网格。
    let previousHour;
    function setSun(hour) {
        if (previousHour === hour) {
            return;
        }
        previousHour = hour;
        gl.shadowMap.needsUpdate = true;
        const {sun, ambient, skyFill, night, sunset} = scene;
        if (night) {
            sun.color.set('#9abaff');
            sun.intensity = 1.04;
            ambient.color.set('#96b6f3');
            ambient.groundColor.set('#534a76');
            ambient.intensity = 1.05;
            skyFill.intensity = 0.25;
            sun.position.set(14, 26, -12);
        } else {
            const angle = ((hour - 6) / 13) * Math.PI;
            const elevation = Math.max(0, Math.sin(angle));
            sun.position.set(-25 * Math.cos(angle), 11 + elevation * 25, 8);
            sun.color.set('#ffb375').lerp(new THREE.Color('#fff3dc'), elevation);
            sun.intensity = 2.3 + 0.5 * (1 - elevation);
            if (sunset) {
                ambient.intensity = 1.18;
                ambient.color.set(hour < 12 ? '#e2e0ff' : '#ffd1be');
            }
        }
        if (scene.port) {
            islandTheme(scene.region).light(scene,hour);
            climateLight(scene);
            miniatureLight(scene,hour);
        }
        frames.invalidate();
    }
    const camera = islandCamera(scene, frames.invalidate, actors.tap);
    // 切图时原帧调度器已经关闭，迟到的编译结果不会唤醒旧场景。
    function start() {
        compiling = null;
        frames.start();
    }
    if (compiling) compiling.then(start, start);
    else if (state.wheatbay === 'prepareScene') frames.start();
    else frames.invalidate();
    return {
        sync() {
            if (!farmForeground || sceneCovered) camera.stopKeys();
            frames.sync();
        },
        buildingPreview: scene.port ? (type, upgraded) => portBuildingPreview(scene, type, upgraded) : null,
        construction: constructionPreview(scene, IslandFarm.current(state), frames.invalidate),
        ghost: scene.port ? portGhost(scene,frames.invalidate) : null,
        thumbnail: (entry,paint) => portThumbnail(scene,entry,paint),
        highlight(id) {
            for (const plot of scene.plots) {
                const selected = plot.userData.parcel === id;
                plot.material.color.set(selected ? '#ffcd60' : scene.night ? '#386883' : '#94bed1');
                plot.material.opacity = selected ? 0.68 : 0.44;
            }
            frames.invalidate();
        },
        pasture: scene.pasture,
        kitties: scene.kitties,
        seasonAction:scene.seasonAction,
        placed: index => actors.react(index, true),
        month: PaperdeskTime.parts().month,
        season:scene.season, weather:scene.weather,
        setSun,
        zoom: camera.zoom,
        reset: camera.reset,
        focus: camera.focus,
        size: camera.size,
        dispose(replacing = false) {
            scene.hideSpeech?.();
            camera.dispose();
            frames.dispose();
            if (!replacing) {
                islandPrograms.clear();
                if (!compiling) frame.dispose();
            }
            if (replacing && scene.sun.shadow.map) {
                islandShadow = scene.sun.shadow.map;
                scene.sun.shadow.map = null;
            }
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
            for (const geometry of geometries) if (!harborMeta.has(geometry)) geometry.dispose();
            harborTrim();
            if (compiling) {
                // Three.js 仍会查询这些材质的编译状态。快速连切时，等查询结束后再释放。
                const release = () => {
                    materials.forEach(material => material.dispose());
                    if (!replacing) frame.dispose();
                };
                compiling.then(release, release);
            } else if (replacing) {
                for (const material of materials) {
                    islandPrograms.retire(gl, material);
                }
            } else {
                materials.forEach(material => material.dispose());
            }
            scene.lights?.dispose();
            scene.shadeTexture?.dispose();
            scene.sun.shadow.dispose();
        },
    };
}
