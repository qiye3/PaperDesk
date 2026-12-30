// 归属、生产与喂食始终查购买格。散养足迹、游泳与互动只存在于当前会话。
const pastureSpecies = {
    mallard:  {speed: 1.02, height: .66, gait: 12, dip: 1.06, pecks: 2.8, idle: 'preen', bird: true, swimmer: true},
    quail:    {speed: 1.44, height: .65, gait: 17, dip: 1.16, pecks: 3.8, idle: 'preen', bird: true},
    goose:    {speed: .91, height: .91, gait: 10, dip: 1.32, pecks: 1.84, idle: 'preen', bird: true, swimmer: true},
    bunny:    {speed: 1.38, height: .82, gait: 10, dip: .91, idle: 'listen'},
    goat:     {speed: .94, height: .76, gait: 9, dip: 1.02, idle: 'stretch'},
    alpaca:   {speed: .78, height: .98, gait: 8, dip: 1.27, idle: 'chew'},
    apiary:   {speed: 1.52, height: .75, gait: 22, dip: 0, range: 7, idle: 'dance'},
    silkworm: {speed: .23, height: .37, gait: 5, dip: .34, range: 2, idle: 'probe'},
};
const pastureMemory = new Map();

// 与 shapePonds 生成的三角面共用高程，包含手挖池塘、建筑让岸和自然河湖。
// 水面在 y=0。冬季、海底和没有水禽时跳过水路计算。
function pastureBank(scene, entries) {
    if (scene.season === 3 || scene.region === 3 || !entries.some(entry => pastureSpecies[entry.kind].swimmer)) {
        return null;
    }
    const {floor, width, rows} = islandTerrains[scene.region];
    const heights = floor.attributes.position.array;
    const stride = (width + 1) * 3;
    return (x, z) => {
        const east = (x + 28) * width / 56;
        const south = (z + 25) * rows / 50;
        const column = Math.floor(east);
        const row = Math.floor(south);
        const offset = row * stride + column * 3 + 1;
        const u = east - column;
        const v = south - row;
        const right = heights[offset + 3];
        const bottom = heights[offset + stride];
        if (u + v < 1) {
            return heights[offset] * (1 - u - v) + right * u + bottom * v;
        }
        return heights[offset + stride + 3] * (u + v - 1) + bottom * (1 - u) + right * (1 - v);
    };
}

const pastureLand = 1;
const pastureShore = 2;
const pasturePool = 3;

// 三种桥的桥台都伸出图鉴占地圆，按 Blender 桥板和桥桩的外沿留出落脚距离。
function pastureBridgeCovers(piece, dx, dz) {
    const yaw = piece.turn * Math.PI / 12;
    const along = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    const across = dz * Math.cos(yaw) + dx * Math.sin(yaw);
    const length = piece.kind === 'bridge' ? 2.02 : 2.2;
    return Math.abs(along) < length * piece.size + .42 && Math.abs(across) < .69 * piece.size + .42;
}

function pastureGround(state, trail = [], bank = null, kittyExits = null) {
    const island = IslandFarm.current(state);
    const {side, positions} = IslandFarm;
    const region = state.current;
    const layout = state.portLayout;
    const free = new Uint8Array(positions.length);
    for (const i of positions) {
        if (!IslandFarm.available(state, i)) {
            continue;
        }
        const cell = island.cells[i];
        if (cell && cell.type !== 'path') {
            continue;
        }
        const ground = island.ground[i];
        const pond = ground === 'water';
        if (ground && !pond && !['gravel', 'sand', 'grass'].includes(ground)) {
            continue;
        }
        const [x, z] = farmPoint(i);
        if (pond || valleyDepth(x, z, region, layout) > -.42 || waterDepth(x, z) > -.33) {
            // 手挖池中的莲花占据格心，给它留出净空。浅滩仅在水禽往返时开放。
            if (bank && !(pond && i % 5 === 0)) {
                free[i] = bank(x, z) < -.1 ? pasturePool : pastureShore;
            }
        } else {
            free[i] = pastureLand;
        }
    }
    // 只在编辑完成或岛景变化时更新摆件净空，不逐帧检查碰撞。
    function exclude(x, z, radius, piece = null) {
        const bridge = piece && PortLayout.catalog[piece.kind].zone === 'bridge';
        const cx = x + (side - 1) / 2, cz = z + (side - 1) / 2;
        for (let row = Math.max(0, Math.ceil(cz-radius)); row <= Math.min(side-1, cz+radius); row++) {
            for (let col = Math.max(0, Math.ceil(cx-radius)); col <= Math.min(side-1, cx+radius); col++) {
                const dx = col - cx;
                const dz = row - cz;
                if (bridge ? pastureBridgeCovers(piece, dx, dz) : dx * dx + dz * dz < radius * radius) {
                    const tile = row * side + col;
                    // 猫可以走出自己的摆件净空。若与其他禁行范围相交，仍须绕开。
                    if (kittyExits && piece?.kind === 'kitty' && free[tile] === pastureLand) {
                        kittyExits.set(tile, piece);
                    } else {
                        kittyExits?.delete(tile);
                    }
                    free[tile] = 0;
                }
            }
        }
    }
    for (const piece of layout?.pieces || []) {
        const definition = PortLayout.catalog[piece.kind];
        if (!definition || definition.zone === 'sea' || definition.zone === 'pier') {
            continue;
        }
        if (portConflict(island, piece, region, layout)) {
            continue;
        }
        if (definition.zone === 'bridge') {
            exclude(piece.x, piece.z, 2.31 * piece.size + .6, piece);
        } else {
            exclude(piece.x, piece.z, definition.radius * piece.size + .36, piece);
        }
    }
    for (const i of positions) {
        if (island.cells[i]?.type === 'house') {
            exclude(...farmPoint(i), .84*portHomeScale(island, i));
        }
    }
    for (const stop of trail) {
        free[stop.index] = 0;
        kittyExits?.delete(stop.index);
    }
    return free;
}

// 每次场景重建时标记连通域。白鸭和白鹅共享一份从水面反向扩展的距离表。
function pastureRoutes(free) {
    const {side} = IslandFarm;
    const queue = new Int16Array(free.length);
    const previous = new Int16Array(free.length);
    const links = Array.from(free, (_, i) => {
        const neighbors = [];
        if (i >= side) {
            neighbors.push(i-side);
        }
        if (i%side) {
            neighbors.push(i-1);
        }
        if (i%side < side-1) {
            neighbors.push(i+1);
        }
        if (i+side < free.length) {
            neighbors.push(i+side);
        }
        return neighbors;
    });

    function components(water) {
        const groups = new Uint16Array(free.length);
        let region = 0;
        for (let start = 0; start < free.length; start++) {
            if (!free[start] || groups[start] || (!water && free[start] !== pastureLand)) {
                continue;
            }
            groups[start] = ++region;
            queue[0] = start;
            let length = 1;
            for (let n = 0; n < length; n++) {
                for (const neighbor of links[queue[n]]) {
                    if (!free[neighbor] || groups[neighbor] || (!water && free[neighbor] !== pastureLand)) {
                        continue;
                    }
                    groups[neighbor] = region;
                    queue[length++] = neighbor;
                }
            }
        }
        return groups;
    }
    // 至少需要相邻两格水面才有划水空间，避开被岸边摆件隔开的孤立浅坑。
    for (let tile = 0; tile < free.length; tile++) {
        if (free[tile] === pasturePool && !links[tile].some(next => free[next] === pasturePool)) {
            free[tile] = pastureShore;
        }
    }
    const land = components(false);
    const distance = new Int16Array(free.length);
    let length = 0;
    for (let i = 0; i < free.length; i++) {
        if (free[i] === pasturePool) {
            distance[i] = 1;
            queue[length++] = i;
        }
    }
    for (let n = 0; n < length; n++) {
        const current = queue[n];
        for (const neighbor of links[current]) {
            if (free[neighbor] && !distance[neighbor]) {
                distance[neighbor] = distance[current] + 1;
                queue[length++] = neighbor;
            }
        }
    }
    const shore = length ? components(true) : land;
    function connected(animal, tile, water) {
        const groups = water ? shore : land;
        return tile === animal.home || (groups[tile] && links[animal.home].some(i => groups[i] === groups[tile]));
    }
    function toWater(animal) {
        if (animal.from !== animal.home) {
            return distance[animal.from];
        }
        let steps = 0;
        for (const neighbor of links[animal.home]) {
            const cost = distance[neighbor];
            if (cost && (!steps || cost + 1 < steps)) {
                steps = cost + 1;
            }
        }
        return steps;
    }

    // 完整避开伙伴已占的位置。回窝时沿同一条路线前进，堵住下一步才重新规划，
    // 避免两只迎面相遇的动物在相邻两行之间反复让行。
    function route(animal, occupied, bathing) {
        if (!bathing && animal.route?.length && !occupied.has(animal.route.at(-1))) {
            return animal.route.pop();
        }
        const water = bathing || !connected(animal, animal.from, false);
        previous.fill(-1);
        queue[0] = animal.from;
        previous[animal.from] = animal.from;
        let length = 1;
        for (let n = 0; n < length; n++) {
            const current = queue[n];
            for (const neighbor of links[current]) {
                if (previous[neighbor] !== -1 || occupied.has(neighbor)) {
                    continue;
                }
                const home = neighbor === animal.home;
                if (!home && (!free[neighbor] || (!water && free[neighbor] !== pastureLand))) {
                    continue;
                }
                previous[neighbor] = current;
                if (bathing ? free[neighbor] === pasturePool : home) {
                    const path = [];
                    for (let step = neighbor; step !== animal.from; step = previous[step]) {
                        path.push(step);
                    }
                    if (!bathing) {
                        animal.route = path;
                    }
                    return path.pop();
                }
                queue[length++] = neighbor;
            }
        }
        return -1;
    }
    return {links, distance, connected, toWater, route};
}

function pastureEast(index) {
    return index % IslandFarm.side - (IslandFarm.side - 1) / 2;
}

function pastureSouth(index) {
    return Math.floor(index / IslandFarm.side) - (IslandFarm.side - 1) / 2;
}

function pastureResident(home, kind, night) {
    const x = pastureEast(home);
    const z = pastureSouth(home);
    return {
        home, kind, info: pastureSpecies[kind], hx: x, hz: z, x, z,
        seed: (home + 17) * 65537, time: 0, phase: home * .72,
        from: home, to: home, last: -1, step: 0, stride: 0, wave: 0,
        startX: x, startZ: z, stepX: 0, stepZ: 0, visible: false, center: 0,
        afloat: false, crossing: 0, preen: false,
        mode: night ? 'sleep' : 'idle',
        wait: night ? 9 + home % 13 : .35 + (home * 17 % 19) * .12,
        rest: night ? 1 : 0, dip: 0, yaw: .06, target: .06,
        response: 0, returning: false, started: 0, reply: 0, side: home % 2 ? -1 : 1,
        route: null, bath: null, nextSwim: 2.2 + home * 17 % 10, nextGreet: 0,
    };
}

function pastureHeading(animal, direction) {
    let change = (direction - animal.yaw) % (Math.PI * 2);
    if (Math.abs(change) > Math.PI) {
        change -= Math.sign(change) * Math.PI * 2;
    }
    animal.target = animal.yaw + change;
}

function pastureRest(animal, mode, duration) {
    animal.mode = mode;
    animal.wait = duration;
    animal.started = animal.time;
    animal.side = animal.seed & 1 ? -1 : 1;
    if (animal.from === animal.home && (mode === 'eat' || mode === 'sleep')) {
        pastureHeading(animal, 0);
    }
}

// 点梳羽时侧过身，露出喙和正在整理的翅膀。再点一次换到另一侧。
function pasturePreen(animal) {
    const side = -animal.side;
    pastureRest(animal, 'preen', 2.7);
    animal.preen = false;
    animal.side = side;
    pastureHeading(animal, cameraState.yaw - side * 1.17);
}

function pastureRecall(animal, mode) {
    animal.bath = null;
    animal.preen = false;
    animal.returning = mode;
    animal.route = null;
    animal.wait = 0;
}

// 步幅和动作分别过渡。先减速转向再迈步，兔子蹬地和落地时的水平速度最低。
function pastureStride(animal, dt) {
    const turn = animal.target - animal.yaw;
    const moving = animal.from !== animal.to;
    const speed = animal.afloat ? Math.max(.38, 1 - Math.abs(turn) * .4) : Math.max(.1, 1 - Math.abs(turn) * .57);
    animal.yaw += turn * Math.min(dt * (animal.afloat ? 5.4 : 9), 1);
    animal.stride += ((moving ? speed : 0) - animal.stride) * Math.min(1, dt * 12);
    const asleep = animal.mode === 'sleep' && !animal.response && (animal.night || animal.wait > .4);
    animal.rest += (Number(asleep) - animal.rest) * Math.min(1, dt * 5);
    if (!moving) {
        animal.wave *= Math.max(0, 1 - dt * 12);
        return;
    }
    let rate = animal.info.speed * speed;
    if (animal.kind === 'silkworm') {
        rate *= 1 - .44 * Math.cos(animal.phase);
    }
    if (animal.afloat) {
        rate *= .87;
    }
    const travel = Math.min(1 - animal.step, dt * rate);
    animal.step += travel;
    animal.phase += travel * animal.info.gait / animal.info.speed;
    animal.wave = Math.sin(animal.phase) * animal.stride;
    const progress = animal.kind === 'bunny' ? animal.step ** 2 * (3 - 2 * animal.step) : animal.step;
    animal.x = animal.startX + animal.stepX * progress;
    animal.z = animal.startZ + animal.stepZ * progress;
}

// 啄食有短促的成组动作，反刍、探叶和低头喝水各有自己的停顿。
function pastureNod(animal) {
    const {mode, kind, info, response} = animal;
    const age = animal.time - animal.started;
    if (response) {
        if (kind === 'alpaca') {
            return .33 * Math.sin(response * 2.38) - .12;
        }
        if (kind === 'silkworm') {
            return -.53;
        }
        return -.18;
    }
    if (mode === 'graze' || mode === 'eat') {
        if (info.bird) {
            const taps = age * info.pecks % 4;
            return info.dip * (taps >= 3 ? .22 : .76 + .24 * Math.sin(6.28 * taps));
        }
        return info.dip * (.79 + .13 * Math.sin(age * 3) + .08 * Math.sin(age * 11));
    }
    if (mode === 'preen') {
        const angle = kind === 'goose' ? .68 : .48;
        return angle + .16 * Math.sin(9.3 * age);
    }
    if (mode === 'bathe') {
        return info.dip * (.42 + .38 * Math.sin(6.5 * age));
    }
    if (mode === 'greet') {
        return .05 + .37 * pasturePulse(age - animal.reply - .22, .82);
    }
    if (mode === 'chew') {
        return .19 + .057 * Math.sin(10 * age);
    }
    if (mode === 'stretch') {
        return -.25;
    }
    if (mode === 'probe') {
        return -.66 + .16 * Math.sin(age * 4);
    }
    return .046 * Math.sin(animal.time * 2.2) + .05 * animal.wave;
}

function pasturePulse(elapsed, duration) {
    if (elapsed <= 0 || elapsed >= duration) {
        return 0;
    }
    return Math.sin(Math.PI * elapsed / duration) ** 2;
}

const pastureLabels = {
    graze: '觅食中', eat: '进食中', idle: '休息中', greet: '打招呼', sleep: '睡觉中',
    swim: '游泳中', bathe: '戏水中', preen: '梳羽中', shake: '抖水中', listen: '侧耳听',
    stretch: '伸懒腰', chew: '反刍中', dance: '绕圈飞', probe: '探头中',
};

// 只在地形改变后与原窝断开时复位。切换预览时保留仍在可达区内的脚步和表情。
function pastureHerd(free, entries, night, memory) {
    const occupied = new Map();
    const herd = [];
    for (const {home, kind, due} of entries) {
        free[home] = 0;
        const old = memory.get(home);
        const animal = old?.kind === kind ? old : pastureResident(home, kind, night);
        if (animal.night !== night && night && old) {
            pastureRecall(animal, 'sleep');
        }
        if (due && animal.due !== due && due > Date.now() && (old || !night)) {
            pastureRecall(animal, 'eat');
            animal.response = 0;
        }
        if (animal.night && !night) {
            if (animal.returning === 'sleep') {
                animal.returning = animal.afloat ? 'preen' : false;
            }
            if (animal.mode === 'sleep') {
                animal.wait = .2 + home % 8 * .32;
            }
        }
        animal.night = night;
        animal.due = due;
        herd.push(animal);
    }
    const routes = pastureRoutes(free);
    memory.clear();
    for (const animal of herd) {
        animal.route = null;
        const stranded = [animal.from, animal.to].some(tile =>
            !routes.connected(animal, tile, animal.info.swimmer) || occupied.has(tile));
        if (stranded) {
            animal.from = animal.home;
            animal.to = animal.home;
            animal.x = animal.hx;
            animal.z = animal.hz;
            animal.step = 0;
            animal.stride = 0;
            animal.wave = 0;
            animal.crossing = 0;
            animal.bath = null;
            animal.afloat = false;
            pastureRest(animal, 'idle', .35);
        }
        if (animal.bath && (!routes.toWater(animal) || (animal.bath.until && free[animal.from] !== pasturePool))) {
            animal.bath = null;
            animal.afloat = false;
        }
        occupied.set(animal.from, animal);
        occupied.set(animal.to, animal);
        memory.set(animal.home, animal);
    }
    return {herd, occupied, routes};
}

// 出发格和落脚格同时预留，不迎面相穿或斜穿篱笆。只有到格、停留结束时才决策。
function pastureWalk(free, entries, night, memory = new Map(), weather = 'clear') {
    const side = IslandFarm.side;
    const {herd, occupied, routes} = pastureHerd(free, entries, night, memory);
    const {links} = routes;
    const rainy = weather === 'rain' || weather === 'storm';
    const distance = (from, to) =>
        Math.abs(pastureEast(from) - pastureEast(to)) + Math.abs(pastureSouth(from) - pastureSouth(to));

    function random(animal) {
        animal.seed = (Math.imul(animal.seed, 1664525) + 1013904223) >>> 0;
        return animal.seed / 4294967296;
    }
    function face(animal, point) {
        const yaw = Math.atan2(pastureEast(point) - pastureEast(animal.from), pastureSouth(point) - pastureSouth(animal.from));
        pastureHeading(animal, yaw);
    }
    function walk(animal, tile) {
        occupied.set(tile, animal);
        animal.to = tile;
        animal.step = 0;
        animal.startX = pastureEast(animal.from);
        animal.startZ = pastureSouth(animal.from);
        animal.stepX = pastureEast(tile) - animal.startX;
        animal.stepZ = pastureSouth(tile) - animal.startZ;
        animal.afloat = free[animal.from] === pasturePool || free[tile] === pasturePool;
        // 水格直接贴着草地时有一圈岸石。跨过这些石头，缓坡则继续走入水中。
        if (animal.afloat && (free[animal.from] <= pastureLand || free[tile] <= pastureLand)) {
            animal.crossing = free[tile] === pasturePool ? 1 : -1;
        }
        animal.mode = free[tile] === pasturePool ? 'swim' : 'walk';
        face(animal, tile);
    }
    function goHome(animal) {
        const goal = animal.returning;
        const ashore = goal === 'preen' && routes.connected(animal, animal.from, false);
        if (animal.from === animal.home || ashore) {
            animal.returning = false;
            animal.route = null;
            if (!ashore) {
                pastureHeading(animal, 0);
            }
            if (goal === 'sleep') {
                return pastureRest(animal, goal, 12 + random(animal) * 14);
            }
            if (goal === 'preen') {
                return pastureRest(animal, goal, 2.4);
            }
            return pastureRest(animal, goal, 3.6 + random(animal) * 1.5);
        }
        const next = routes.route(animal, occupied, false);
        if (next !== -1) {
            return walk(animal, next);
        }
        pastureRest(animal, 'idle', .7 + random(animal));
    }
    function canSwim(index) {
        const animal = memory.get(index);
        return Boolean(animal?.info.swimmer && routes.toWater(animal));
    }
    // 主动点游泳时把入水口一起框进镜头。此后镜头仍由玩家自由控制。
    function swimTarget(animal) {
        let tile = animal.from;
        for (let cost = routes.toWater(animal); cost > 1; cost--) {
            tile = links[tile].find(neighbor => routes.distance[neighbor] === cost - 1);
        }
        return {x: pastureEast(tile), z: pastureSouth(tile)};
    }
    function swim(animal) {
        const {bath, from, time} = animal;
        if (!bath.until && free[from] !== pasturePool) {
            const cost = routes.toWater(animal);
            for (const next of links[from]) {
                if (routes.distance[next] === cost - 1 && !occupied.has(next)) {
                    return walk(animal, next);
                }
            }
            const alternate = routes.route(animal, occupied, true);
            if (alternate !== -1) {
                return walk(animal, alternate);
            }
            return pastureRest(animal, 'idle', .65);
        }
        if (!bath.until) {
            bath.until = time + 9 + random(animal) * 6;
            bath.splash = time + 2.5;
        }
        if (time >= bath.until) {
            animal.nextSwim = time + 26 + random(animal) * 23;
            pastureRecall(animal, 'preen');
            return goHome(animal);
        }
        if (time >= bath.splash) {
            bath.splash = time + 6;
            return pastureRest(animal, 'bathe', 1.92);
        }
        let best = -1;
        let high = -Infinity;
        for (const tile of links[from]) {
            if (free[tile] !== pasturePool || occupied.has(tile)) {
                continue;
            }
            const score = random(animal) + (tile - from === from - animal.last ? .5 : 0) - (tile === animal.last ? 1 : 0);
            if (score > high) {
                best = tile;
                high = score;
            }
        }
        if (best === -1) {
            return pastureRest(animal, 'swim', 1.1);
        }
        walk(animal, best);
    }

    // 一只先探头，另一只稍后回应。双方各自保留脚下位置，短时间内不会反复招呼。
    function greet(animal) {
        if (animal.time < animal.nextGreet) {
            return false;
        }
        for (const tile of links[animal.from]) {
            const other = occupied.get(tile);
            if (!other || other.from !== tile || other.to !== tile) {
                continue;
            }
            if (other.response || other.returning || other.bath || other.time < other.nextGreet) {
                continue;
            }
            if (other.mode !== 'idle' && other.mode !== 'graze') {
                continue;
            }
            if (random(animal) > .77) {
                continue;
            }
            face(animal, tile);
            face(other, animal.from);
            pastureRest(animal, 'greet', 2.1);
            pastureRest(other, 'greet', 2.1);
            animal.reply = 0;
            other.reply = .61;
            animal.nextGreet = animal.time + 8;
            other.nextGreet = other.time + 8;
            return true;
        }
        return false;
    }
    function idle(animal) {
        const shake = rainy && animal.kind !== 'apiary' && animal.kind !== 'silkworm' && random(animal) < .52;
        const mode = shake ? 'shake' : animal.info.idle;
        const duration = shake ? 1.3 : 1.92 + random(animal) * 1.35;
        pastureRest(animal, mode, duration);
    }
    function besideFriend(animal, tile) {
        for (const neighbor of links[tile]) {
            const friend = occupied.get(neighbor);
            if (friend && friend !== animal && (friend.mode === 'graze' || friend.mode === 'idle')) {
                return true;
            }
        }
        return false;
    }
    function wander(animal) {
        const {from, home, info, last} = animal;
        const range = info.range ?? side * 2;
        const far = distance(from, home) > 7;
        let best = -1;
        let high = -Infinity;
        for (const tile of links[from]) {
            if (tile !== home && free[tile] !== pastureLand) {
                continue;
            }
            if (occupied.has(tile) || distance(tile, home) > range) {
                continue;
            }
            // 空旷处倾向顺路前进。附近有停下来的伙伴时，走到它身旁打招呼。
            let score = random(animal) - (tile === last ? .82 : 0) + (tile - from === from - last ? .23 : 0);
            if (far && distance(tile, home) < distance(from, home)) {
                score += .37;
            }
            if (besideFriend(animal, tile)) {
                score += .52;
            }
            if (score > high) {
                high = score;
                best = tile;
            }
        }
        if (best !== -1) {
            return walk(animal, best);
        }
        if (greet(animal)) {
            return;
        }
        pastureHeading(animal, animal.yaw + random(animal) - .5);
        if (random(animal) < .38) {
            return idle(animal);
        }
        pastureRest(animal, random(animal) < .48 ? 'graze' : 'idle', 1 + random(animal) * 2);
    }
    function decide(animal) {
        if (animal.returning) {
            return goHome(animal);
        }
        if (animal.bath) {
            return swim(animal);
        }
        if (night) {
            // 熟睡时继续呼吸，不在计时结束一瞬抬头再躺下。
            if (animal.mode === 'sleep') {
                animal.wait = 12 + random(animal) * 14;
                return;
            }
            pastureRecall(animal, 'sleep');
            return goHome(animal);
        }
        if (animal.time >= animal.nextSwim && canSwim(animal.home)) {
            animal.bath = {until: 0};
            return swim(animal);
        }
        if (animal.mode === 'walk') {
            if (greet(animal)) {
                return;
            }
            const roll = random(animal);
            if (roll < .16) {
                return pastureRest(animal, 'graze', 2 + random(animal) * 2);
            }
            if (roll < .32) {
                return idle(animal);
            }
            if (roll < .38) {
                return pastureRest(animal, 'idle', 1 + random(animal) * 1.6);
            }
            if (roll < .405) {
                return pastureRest(animal, 'sleep', 4.8 + random(animal) * 3);
            }
        }
        wander(animal);
    }
    function step(dt) {
        for (const animal of herd) {
            animal.time += dt;
            animal.response = Math.max(0, animal.response - dt);
            pastureStride(animal, dt);
            animal.dip += (pastureNod(animal) - animal.dip) * Math.min(1, dt * (animal.info.bird ? 17 : 10));
            if (animal.from !== animal.to) {
                if (animal.step < .99999) {
                    continue;
                }
                occupied.delete(animal.from);
                animal.last = animal.from;
                animal.from = animal.to;
                animal.x = pastureEast(animal.from);
                animal.z = pastureSouth(animal.from);
                animal.afloat = free[animal.from] === pasturePool;
                animal.crossing = 0;
                animal.step = 0;
            }
            if (animal.response > 0) {
                pastureHeading(animal, cameraState.yaw);
                continue;
            }
            if (animal.preen) {
                pasturePreen(animal);
            }
            animal.wait -= dt;
            if (animal.wait <= 0) {
                decide(animal);
            }
        }
    }
    // 原有点按与唤回保留布尔参数，梳羽和游泳使用明确的动作名。
    function interact(index, command) {
        const animal = memory.get(index);
        if (!animal) {
            return;
        }
        if (command === 'swim' && !canSwim(index)) {
            return;
        }
        if (command === 'preen' && !animal.info.bird) {
            return;
        }
        animal.response = command ? 0 : 1.32;
        animal.preen = command === 'preen';
        animal.wait = 0;
        if (command === true && animal.returning !== 'eat') {
            pastureRecall(animal, 'idle');
            animal.nextSwim = animal.time + 22;
        }
        if (command === 'swim') {
            animal.bath = {until: 0};
            animal.returning = false;
            animal.route = null;
            if (free[animal.from] === pasturePool && free[animal.to] === pasturePool) {
                animal.bath.until = animal.time + 9;
                animal.bath.splash = animal.time;
                if (animal.from !== animal.to) {
                    return;
                }
                animal.bath.splash = animal.time + 6;
                return pastureRest(animal, 'bathe', 1.92);
            }
        }
        if (animal.from === animal.to) {
            pastureHeading(animal, cameraState.yaw);
            animal.mode = 'idle';
            if (animal.preen) {
                pasturePreen(animal);
            }
        }
    }
    function status(index) {
        const animal = memory.get(index);
        if (!animal) {
            return '';
        }
        if (animal.response) {
            return '回应中';
        }
        if (animal.preen) {
            return '准备梳羽';
        }
        if (animal.mode === 'preen') {
            return pastureLabels.preen;
        }
        if (animal.returning === 'preen') {
            return '上岸中';
        }
        if (animal.returning) {
            return '回窝中';
        }
        if (animal.bath && !animal.bath.until) {
            return '去水边';
        }
        if (animal.mode !== 'walk') {
            return pastureLabels[animal.mode];
        }
        if (animal.kind === 'apiary') {
            return '飞行中';
        }
        return animal.kind === 'silkworm' ? '爬行中' : '散步中';
    }
    return {herd, occupied, step, interact, status, canSwim, swimTarget};
}
