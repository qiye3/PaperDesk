// 动物的归属始终是购买时的格子。足迹、招呼和小睡只在内存中，既不写入存档也不结算产物。
const pastureSpecies = {
    mallard:  {speed: 1.02, height: .66, gait: 12, dip: 1.06, bird: true},
    quail:    {speed: 1.44, height: .65, gait: 17, dip: 1.16, bird: true},
    goose:    {speed: .91, height: .91, gait: 10, dip: 1.49, bird: true},
    bunny:    {speed: 1.38, height: .82, gait: 10, dip: .91},
    goat:     {speed: .94, height: .76, gait: 9, dip: 1.02},
    alpaca:   {speed: .78, height: .98, gait: 8, dip: 1.38},
    apiary:   {speed: 1.52, height: .75, gait: 22, dip: 0},
    silkworm: {speed: .23, height: .37, gait: 5, dip: .34},
};
const pastureMemory = new Map();

function pastureGround(state, trail = []) {
    const island = IslandFarm.current(state);
    const {side, positions} = IslandFarm;
    const region = state.current;
    const layout = state.portLayout;
    const free = new Uint8Array(positions.length);
    for (const i of positions) {
        if (!IslandFarm.available(state, i)) continue;
        const cell = island.cells[i];
        if (cell && cell.type !== 'path') continue;
        const ground = island.ground[i];
        if (ground && !['gravel', 'sand', 'grass'].includes(ground)) continue;
        const [x, z] = farmPoint(i);
        if (valleyDepth(x, z, region, layout) > -.42 || waterDepth(x, z) > -.33) continue;
        free[i] = 1;
    }
    // 摆放物件的净空按实际尺寸计算，地砖允许踩踏。只在编辑完成或岛景变化时更新。
    function exclude(x, z, radius) {
        const cx = x + (side - 1) / 2, cz = z + (side - 1) / 2;
        for (let row = Math.max(0, Math.ceil(cz-radius)); row <= Math.min(side-1, cz+radius); row++) {
            for (let col = Math.max(0, Math.ceil(cx-radius)); col <= Math.min(side-1, cx+radius); col++) {
                if ((row-cz)**2 + (col-cx)**2 < radius*radius) free[row*side+col] = 0;
            }
        }
    }
    for (const piece of layout?.pieces || []) {
        const definition = PortLayout.catalog[piece.kind];
        if (!definition || definition.zone !== 'land' || portConflict(island, piece, region, layout)) continue;
        exclude(piece.x, piece.z, definition.radius * piece.size + .36);
    }
    for (const i of positions) {
        if (island.cells[i]?.type === 'house') exclude(...farmPoint(i), .84*portHomeScale(island, i));
    }
    // 小禾按循环路线行走，预留他要经过的格子，省去逐帧角色碰撞检测。
    for (const stop of trail) free[stop.index] = 0;
    return free;
}

// 只在要迈出下一步时决策。出发格和落脚格同时预留，不能迎面穿过彼此或斜穿篱笆。
function pastureWalk(free, entries, night, memory = new Map()) {
    const side = IslandFarm.side;
    const occupied = new Map();
    const herd = [];
    const queue = new Int16Array(free.length);
    const first = new Int16Array(free.length);
    const dx = i => i % side - (side - 1) / 2;
    const dz = i => Math.floor(i / side) - (side - 1) / 2;
    const distance = (a, b) => Math.abs(dx(a)-dx(b)) + Math.abs(dz(a)-dz(b));
    const links = Array.from(free, (_, i) => {
        const neighbors = [];
        if (i >= side) neighbors.push(i-side);
        if (i%side) neighbors.push(i-1);
        if (i%side < side-1) neighbors.push(i+1);
        if (i+side < free.length) neighbors.push(i+side);
        return neighbors;
    });
    for (const {home, kind, due} of entries) {
        free[home] = 0;
        const old = memory.get(home);
        const a = old?.kind === kind ? old : {
            home, kind, info: pastureSpecies[kind], hx:dx(home), hz:dz(home), x: dx(home), z: dz(home), yaw: .06,
            seed: (home+17)*65537, time: 0, phase: home*.72, from: home, to: home, step: 0,
            mode: night ? 'sleep' : 'idle', wait: night ? 9+home%13 : .35+(home*17%19)*.12,
            rest: night ? 1 : 0, dip: 0, response: 0, last: -1, target: .06, returning: false,
        };
        if (a.night !== night && night && old) {
            a.returning = 'sleep';
            a.wait = 0;
        }
        if (due && a.due !== due && due > Date.now() && (old || !night)) {
            a.returning = 'eat';
            a.response = a.wait = 0;
        }
        if (a.night && !night) {
            if (a.returning === 'sleep') a.returning = false;
            if (a.mode === 'sleep') a.wait = .2 + home%8*.32;
        }
        a.night = night;
        a.due = due;
        herd.push(a);
    }
    // 重新布置篱笆后，只在动物被新布局隔离时将它放回原窝，保留其它动物的步态。
    const components = new Uint16Array(free.length);
    let region = 0;
    for (let start=0; start<free.length; start++) {
        if (!free[start] || components[start]) continue;
        components[start] = ++region;
        queue[0] = start;
        let length = 1;
        for (let n=0; n<length; n++) {
            for (const j of links[queue[n]]) {
                if (free[j] && !components[j]) {
                    components[j] = region;
                    queue[length++] = j;
                }
            }
        }
    }
    memory.clear();
    for (const a of herd) {
        const stranded = a.from !== a.home && !links[a.home].some(i => components[i] === components[a.from]);
        if (stranded || [a.from, a.to].some(i => (i !== a.home && !free[i]) || occupied.has(i))) {
            a.from = a.to = a.home;
            a.step = 0;
            a.mode = 'idle';
            a.wait = .35;
        }
        a.x = dx(a.from) + (dx(a.to)-dx(a.from))*a.step;
        a.z = dz(a.from) + (dz(a.to)-dz(a.from))*a.step;
        occupied.set(a.from, a);
        occupied.set(a.to, a);
        memory.set(a.home, a);
    }
    function random(a) {
        a.seed = (Math.imul(a.seed, 1664525) + 1013904223) >>> 0;
        return a.seed / 4294967296;
    }
    function allowed(a, i) {
        return (i === a.home || free[i]) && !occupied.has(i);
    }
    // 回窝才搜索最短路。绕开被占的第一步，后续路段在真正经过时再查。
    function route(a) {
        first.fill(-1);
        let length = 1;
        queue[0] = a.from;
        first[a.from] = a.from;
        for (let n=0; n<length; n++) {
            const i = queue[n];
            for (const j of links[i]) {
                if (first[j] !== -1 || (j !== a.home && !free[j])) continue;
                if (!n && !allowed(a, j)) continue;
                first[j] = n ? first[i] : j;
                if (j === a.home) return first[j];
                queue[length++] = j;
            }
        }
        return -1;
    }
    function face(a, point) {
        a.target = Math.atan2(dx(point)-dx(a.from), dz(point)-dz(a.from));
    }
    function pause(a, mode, wait) {
        a.mode = mode;
        a.wait = wait;
        if (a.from === a.home && (mode === 'eat' || mode === 'sleep')) a.target = 0;
    }
    function walk(a, i) {
        occupied.set(i, a);
        a.to = i;
        a.step = 0;
        a.mode = 'walk';
        face(a, i);
    }
    function decide(a) {
        if (a.returning) {
            if (a.from === a.home) {
                a.target = 0;
                const mode = a.returning;
                a.returning = false;
                return pause(a, mode, mode === 'sleep' ? 12+random(a)*14 : 3.6+random(a)*1.5);
            }
            const next = route(a);
            if (next !== -1) return walk(a, next);
            // 邻格暂时被其他动物占用，稍后再尝试。
            return pause(a, 'idle', 1 + random(a));
        }
        if (night && a.mode !== 'sleep' && random(a) < .86) {
            a.returning = 'sleep';
            return;
        }
        if (a.mode === 'walk') {
            for (const i of links[a.from]) {
                const other = occupied.get(i);
                if (!other || other.response || other.returning || other.from !== i ||
                    (other.mode !== 'idle' && other.mode !== 'graze') || random(a) > .77) continue;
                face(a, i);
                face(other, a.from);
                pause(a, 'greet', 2);
                pause(other, 'greet', 2);
                return;
            }
            const roll = random(a);
            if (roll < .19) return pause(a, 'graze', 1.9 + random(a)*2);
            if (roll < .28) return pause(a, 'idle', 1 + random(a)*1.6);
            if (roll < .305) return pause(a, 'sleep', 4.8 + random(a)*3);
        }
        const range = a.kind === 'silkworm' ? 2 : a.kind === 'apiary' ? 7 : side*2;
        const far = distance(a.from, a.home) > 7;
        let best = -1, high = -Infinity;
        for (const i of links[a.from]) {
            if (!allowed(a, i) || distance(i, a.home) > range) continue;
            // 空旷处倾向顺路前进；附近有停下来的伙伴时，走到它身旁打招呼。
            let score = random(a) - (i === a.last ? .82 : 0) + (i-a.from === a.from-a.last ? .23 : 0);
            if (far && distance(i, a.home) < distance(a.from, a.home)) score += .37;
            for (const j of links[i]) {
                const friend = occupied.get(j);
                if (friend && friend !== a && (friend.mode === 'graze' || friend.mode === 'idle')) {
                    score += .52;
                    break;
                }
            }
            if (score > high) {
                high = score;
                best = i;
            }
        }
        if (best !== -1) return walk(a, best);
        a.target += random(a) - .5;
        pause(a, random(a) < .48 ? 'graze' : 'idle', 1+random(a)*2);
    }
    function step(dt) {
        for (const a of herd) {
            a.time += dt;
            a.response = Math.max(0, a.response-dt);
            const diff = a.target-a.yaw;
            a.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(dt*10, 1);
            const asleep = a.mode === 'sleep' && !a.response;
            a.rest += ((asleep && a.wait > .36 ? 1 : 0) - a.rest)*Math.min(1, dt*5);
            const eating = a.mode === 'graze' || a.mode === 'eat';
            const nibble = .76 + .24*Math.sin(a.time*(a.info.bird ? 8 : 4));
            const bow = eating ? a.info.dip*nibble :
                a.mode === 'greet' ? .16+.21*Math.sin(a.time*6) : .046*Math.sin(a.time*2.2);
            a.dip += ((a.response ? -.17 : bow)-a.dip)*Math.min(1, dt*10);
            if (a.from !== a.to) {
                const travel = Math.min(1-a.step, dt*a.info.speed);
                a.step += travel;
                a.phase += travel*a.info.gait/a.info.speed;
                a.x = dx(a.from) + (dx(a.to)-dx(a.from))*a.step;
                a.z = dz(a.from) + (dz(a.to)-dz(a.from))*a.step;
                if (a.step < .99999) continue;
                occupied.delete(a.from);
                a.last = a.from;
                a.from = a.to;
                a.step = 0;
            }
            if (a.response > 0) {
                a.target = cameraState.yaw;
                continue;
            }
            a.wait -= dt;
            if (a.wait <= 0) decide(a);
        }
    }
    function interact(index, call) {
        const a = memory.get(index);
        if (!a) return;
        a.response = call ? 0 : 1.32;
        if (call && a.returning !== 'eat') a.returning = 'idle';
        a.wait = 0;
        if (a.from === a.to) {
            a.target = cameraState.yaw;
            a.mode = 'idle';
        }
    }
    function status(index) {
        const a = memory.get(index);
        if (!a) return '';
        if (a.response) return '回应中';
        if (a.returning) return '回窝中';
        if (a.mode === 'walk') return a.kind === 'apiary' ? '飞行中' : a.kind === 'silkworm' ? '爬行中' : '散步中';
        return {graze:'觅食中', eat:'进食中', idle:'休息中', greet:'打招呼', sleep:'睡觉中'}[a.mode];
    }
    return {herd, step, interact, status};
}
