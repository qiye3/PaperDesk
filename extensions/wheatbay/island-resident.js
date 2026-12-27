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
        return (!cells[i] || ['path', 'picnic'].includes(cells[i].type)) &&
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
    const spot = state.picnic?.spot;
    if (spot === home) {
        route[0].stop = 'picnic';
    } else if (Number.isInteger(spot)) {
        visit('picnic', index => index === spot ? index : undefined);
        if (route.at(-1).stop === 'picnic') {
            route.at(-1).yaw = .16;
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
    const picnicStop = route.findIndex(point => point.stop === 'picnic');
    if (state.picnic?.serving && picnicStop > 0) {
        route.push(...route.splice(0, picnicStop));
    }
    return route;
}

// 每段只沿一条格边走。拐弯时先收脚再转身，避免从两格水面之间斜穿。
function residentWalk(route, island, {root, body, head, eyes, arms, legs}, porch = false) {
    const stepTime = 0.92;
    const stops = {picnic: 10, home: route.length === 1 ? 15 : 4.2, pond: 9.6, field: 3, tree: 12, walk: 8};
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
        root.userData.stop = stop;
        root.userData.elapsed = elapsed;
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
        // 在池边歇脚，在树下打盹。双脚向前伸，起身站稳后再转向下一格。
        const sit = porch ? 1 : pause >= 8 ? ease((elapsed - (resting ? 4 : 0.7)) / 0.9) *
            ease((pause - elapsed - 2.35) / 0.94) : 0;
        const nap = porch ? 0 : stop === 'tree' || resting ? sit * ease((elapsed - 2.1) / 1.5) : 0;
        const stretch = !porch && pause >= 8 ? ease((elapsed - pause + 2.32) / 0.68) * ease((pause - elapsed - 0.4) / 0.64) : 0;
        const wave = !porch && stop === 'home' ? idle * ease((3.8 - elapsed) / 0.5) : 0;
        const lookDown = stop === 'pond' || stop === 'field' ? idle : 0;
        body.position.y = 0.36 - 0.185 * sit + 0.022 * stretch + 0.032 * Math.abs(stride) + 0.008 * Math.sin(seconds * 3);
        body.rotation.x = -0.14 * sit - 0.12 * stretch;
        body.rotation.z = 0.044 * stride - wave * 0.065;
        head.rotation.x = -0.29 + lookDown * 0.58 - wave * 0.14 + 0.045 * Math.cos(seconds * 2.4);
        head.rotation.y = (0.1 + idle * 0.28) * Math.sin(seconds * 1.85);
        head.rotation.x += nap * (0.5 + 0.1 * Math.sin(seconds * 2)) - 0.17 * stretch;
        head.rotation.z = nap * 0.19;
        eyes.scale.y = seconds % 4.3 > 4.16 ? 0.08 : 1 - 0.93 * nap;
        for (let j = 0; j < 2; j++) {
            const sign = j ? 1 : -1;
            const lift = Math.max(0, sign * Math.cos(f * Math.PI * 2)) * motion;
            legs[j].rotation.x = -sign * stride * 0.72 - 1.4 * sit;
            legs[j].position.y = 0.327 + 0.086 * lift - 0.045 * stride * stride - 0.17 * sit;
            arms[j].rotation.x = sign * 0.62 * stride - 0.12 - sit * 0.77;
            arms[j].rotation.z = sign * (0.29 + stretch * 2.17);
        }
        arms[0].rotation.z -= wave * (1.87 + 0.29 * Math.sin(8.3 * seconds));
        return sit;
    };
}

// 一次只显示一句。换地形、切换昼夜重建场景时沿用上一次说话的时间。
const residentLines = {
    morning: ['早呀，昨晚睡得好吗？', '早！我刚从池塘边回来。', '早上好，\n今天先做哪一题？'],
    day: ['嗨，回来啦！', '看我的帽子！\n新别了片小叶子。', '午安，来树下坐一会儿？'],
    evening: ['晚上好，我把灯提来啦。', '回来啦，\n今晚的风真凉快。', '天黑啦，\n别忘了歇歇眼睛。'],
    late: ['还没睡呀？\n我也有点困了。', '夜深啦，\n剩下的明天再想也行。', '晚安，明天见！'],
    pass: ['新物品入库啦！', '两题都写完啦，\n击个掌！', '快看仓库，\n新物品到了！'],
    retry: ['刚才哪一步最难？\n从那儿慢慢拆。', '差一点也没关系，\n先看看卡在哪儿。', '咱们歇一会儿，\n再想想那道题。'],
    wait: ['交卷啦！\n活动一下肩膀吧。', '卷子交好了，喝口水吧。'],
    rest: ['这儿凉快，一起坐坐？', '嘘，听见水声了吗？', '伸个懒腰，舒服多了。'],
    cheer: [
        '卡住啦？\n先写下已知条件吧。',
        '先动笔算一行，我陪你。',
        '试试圈出最难的那一步？',
        '不用一口气做完，\n先写第一步吧。',
        '想不出公式，\n试试画张小图？',
        '认真改完一道题，\n也很了不起。',
    ],
};
function residentLine(state, hour, resting, greeting, recent) {
    let key = hour < 6 || hour >= 23 ? 'late' : hour < 11 ? 'morning' : hour < 18 ? 'day' : 'evening';
    if (greeting && state.lastResult?.newItem) {
        key = 'pass';
    } else if (greeting && state.lastResult?.pending) {
        key = 'wait';
    } else if (greeting && state.lastResult?.passed === false) {
        key = 'retry';
    } else if (!greeting && Math.random() < 0.78) {
        key = resting && Math.random() < 0.55 ? 'rest' : 'cheer';
    }
    const pool = residentLines[key].filter(line => !recent.includes(line));
    const choices = pool.length ? pool : residentLines[key].filter(line => line !== recent.at(-1));
    return choices[Math.floor(Math.random() * choices.length)];
}
const recentGreetings = [];
let nextGreeting = 0;
function residentSpeech(scene, hat, body) {
    const bubble = document.getElementById('residentSpeech');
    const point = new THREE.Vector3();
    let hideTimer;
    let talking = false;
    let tapped = false;
    function hide() {
        talking = false;
        tapped = false;
        bubble.hidden = true;
        clearTimeout(hideTimer);
    }
    function project() {
        // 俯视时头顶和帽檐会重叠，按帽檐在屏幕上的半径留出空间。
        const pixels = innerHeight / (scene.cam.top - scene.cam.bottom);
        point.setFromMatrixPosition(hat.matrixWorld).project(scene.cam);
        point.x = (point.x + 1) * innerWidth / 2;
        point.y = (1 - point.y) * innerHeight / 2 - 0.42 * pixels;
    }
    function show() {
        const seasons = ['帽檐上又落了一片樱花。', '你看，草丛里有小灯！', '接住这片枫叶了吗？', '我在这儿接雪花呢。'];
        const useSeason = tapped && !reducedMotion.matches && scene.seasonAction &&
            recentGreetings.at(-1) !== seasons[scene.season];
        const line = useSeason ? seasons[scene.season] : residentLine(game, climateTime(islandTimeAt(Date.now())).hour,
            body.position.y < 0.24, recentGreetings.length === 0, recentGreetings);
        recentGreetings.push(line);
        if (recentGreetings.length > 5) {
            recentGreetings.shift();
        }
        bubble.textContent = line;
        talking = true;
        nextGreeting = islandSeconds + 48 + Math.random() * 30;
        clearTimeout(hideTimer);
        hideTimer = setTimeout(hide, 4700);
    }
    function update() {
        const visible = screen === 'home' || (tapped && screen === 'detail');
        if (!visible || sceneCovered || !farmForeground) {
            if (talking) {
                hide();
            }
            return;
        }
        if (!talking && islandSeconds < nextGreeting) {
            return;
        }
        project();
        if (tapped && point.x >= 0 && point.x <= innerWidth && point.y >= -60 && point.y <= innerHeight) {
            point.x = Math.max(92, Math.min(innerWidth - 92, point.x));
            point.y = Math.max(132, Math.min(innerHeight - 70, point.y));
        } else if (point.x < 84 || point.x > innerWidth - 84 || point.y < 130 || point.y > innerHeight - 60) {
            bubble.hidden = true;
            return;
        }
        if (!talking) {
            show();
        }
        bubble.hidden = false;
        bubble.style.transform = `translate3d(${point.x}px, ${point.y}px, 0) translate(-50%, -100%)`;
    }
    scene.sayThanks = line => {
        show();
        bubble.textContent = line;
    };
    scene.greet = event => {
        const marker = event.target.closest?.('[data-op="cell"]');
        if (!['home', 'detail'].includes(screen) || sceneCovered || (event.target !== scene.gl.domElement && !marker)) {
            return false;
        }
        project();
        const height = 1.36 * innerHeight / (scene.cam.top - scene.cam.bottom);
        if (Math.abs(event.clientX - point.x) > Math.max(15, height * 0.38) ||
            event.clientY < point.y - 6 || event.clientY > point.y + height + 8) {
            return false;
        }
        // 坐在野餐布上时，脚下的地块按钮也会收到这次点击。
        if (marker) {
            if (marker.dataset.index !== String(game.picnic?.spot)) return false;
            const stop = click => click.stopImmediatePropagation();
            marker.addEventListener('click', stop, {once: true, capture: true});
            setTimeout(() => marker.removeEventListener('click', stop, true), 0);
        }
        tapped = true;
        if (!reducedMotion.matches) scene.seasonAction?.(hat.matrixWorld.elements[12],hat.matrixWorld.elements[14]);
        show();
        update();
        return true;
    };
    scene.clock.push(update);
    scene.hideSpeech = hide;
}

function drawResident(state, scene) {
    let route = residentRoute(state);
    const porch = scene.night && scene.season === 3 && !state.picnic?.serving &&
        !state.survey && !state.tending && route[0]?.stop === 'home' && [undefined,'path'].includes(IslandFarm.current(state).cells[route[0].index]?.type);
    if (porch) {
        route = [route[0]];
        const [x,z] = farmPoint(route[0].index);
        harborModel(scene,'porch_seat',0,{},[x,.45,z,1,1,1,0,route[0].yaw]);
    }
    scene.residentTrail = route;
    if (!route.length) {
        return;
    }
    const {world, geos, night} = scene;
    const root = new THREE.Group();
    root.scale.setScalar(0.92);
    function joint(parent, x, y, z) {
        const group = new THREE.Group();
        group.position.set(x, y, z);
        parent.add(group);
        return group;
    }
    const body = joint(root, 0, 0.36, 0);
    const head = joint(body, 0, 0.51, 0.02);
    const eyes = joint(head, 0, 0.012, 0);
    const mouth = joint(head, 0, -0.056, 0);
    // 帽沿和头部同属一个网格，帽心仍然用来定位问候气泡。
    const hat = joint(head, 0, 0.215, -0.053);
    const arms = [-1, 1].map(side => joint(body, side * 0.208, 0.239, 0));
    const legs = [-1, 1].map(side => joint(root, side * 0.108, 0.327, 0));
    const bubble = document.getElementById('residentSpeech');
    const lantern = joint(arms[1], 0, -0.25, 0.032);
    const glow = night ? scene.lights.instances(1) : null;
    // GLB 按动画支点拆分。衣服和背包跟随躯干，同一对手或脚只需一次绘制。
    const layers = [];
    function attach(id, bones, material = scene.painted) {
        const mesh = new THREE.InstancedMesh(harborGeometry(scene, id), material, bones.length);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        mesh.receiveShadow = material === scene.painted;
        world.add(mesh);
        layers.push({mesh, bones});
    }
    attach('friend_body', [body]);
    attach('friend_head', [head]);
    attach('friend_eyes', [eyes]);
    attach('friend_smile', [mouth]);
    attach('friend_arm', arms);
    attach('friend_leg', legs);
    if (night) {
        attach('friend_lantern', [lantern]);
        attach('friend_light', [lantern], scene.luminous);
    }
    // 脚下阴影随人移动，无须让全岛每帧重新渲染阴影贴图。
    const shadow = new THREE.Mesh(geos.round, new THREE.MeshBasicMaterial({
        color: '#243636', transparent: true, opacity: 0.26, depthWrite: false,
    }));
    shadow.scale.set(0.33, 0.009, 0.234);
    world.add(shadow);
    const pose = new THREE.Matrix4();
    const walk = residentWalk(route, IslandFarm.current(state), {root, body, head, eyes, arms, legs}, porch);
    const receive = picnicReaction(state, scene, {root, arms, head, body, hat}, route);
    let lastTime;
    scene.clock.push((seconds) => {
        if (seconds === lastTime) {
            return;
        }
        lastTime = seconds;
        const sitting = walk(receive.time(seconds));
        if (porch) root.position.y += .18;
        mouth.scale.y = bubble.hidden ? 0.38 : 0.76 + 0.23 * Math.sin(seconds * 13.4);
        if (night) {
            arms[1].rotation.x = arms[1].rotation.x * 0.2 - 0.62 - 0.32 * sitting;
            arms[1].rotation.z = 0.62 + 0.74 * sitting;
            lantern.quaternion.copy(body.quaternion).multiply(arms[1].quaternion).invert();
        }
        receive.pose(seconds);
        root.updateMatrixWorld();
        receive.place();

        shadow.position.copy(root.position);
        shadow.rotation.y = root.rotation.y;
        if (glow) {
            pose.makeScale(1.45, 1.45, 1.45).setPosition(0, -0.194, 0).premultiply(lantern.matrixWorld);
            glow.setMatrixAt(0, pose);
            glow.instanceMatrix.needsUpdate = true;
        }
        for (const {mesh, bones} of layers) {
            for (let i = 0; i < bones.length; i++) {
                mesh.setMatrixAt(i, bones[i].matrixWorld);
            }
            mesh.instanceMatrix.needsUpdate = true;
        }
    });
    residentSpeech(scene, hat, body);
}
