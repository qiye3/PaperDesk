// 阿橘是可以自由摆放的庭院伙伴。家在摆件的精确坐标，短途散步借用牧场的可通行格。
// 每个岛只记住本次会话里还在场的猫。脚步、心情和唤回均不修改布景与账本。
const kittyMemory = new Map();
const kittyActions = {
    sit: '看风景', walk: '散步中', back: '回家中', wash: '舔毛中', sleep: '睡觉中',
    stretch: '伸懒腰', rub: '蹭蹭', sniff: '闻一闻',
};

function kittyRandom(cat) {
    cat.seed = (Math.imul(1664525, cat.seed) + 1013904223) >>> 0;
    return cat.seed / 4294967296;
}

function kittyRest(cat, mode, duration) {
    cat.mode = mode;
    cat.elapsed = 0;
    cat.duration = duration;
}

function kittyAtHome(home, offset, night) {
    const seed = Math.round((home.x + 32) * 3973 + (home.z + 32) * 7951 + 727 * offset);
    const cat = {
        home, seed, x: home.x, z: home.z, floor: home.height, yaw: home.yaw, heading: home.yaw,
        time: 0, phase: seed % 23, stride: 0, distance: 0, awakeUntil: 0,
        trail: [home], index: 0, target: 0, outing: 0, command: null,
        rising: 0, curl: Number(night), attention: 0, night, visible: false,
    };
    kittyRest(cat, night ? 'sleep' : 'sit', 1.2 + kittyRandom(cat) * 2.3);
    return cat;
}

// 建造也允许把猫摆在经营格以外。外围只检查走到的半格中心，按岛景缓存净空。
function kittyMeadow(field, x, z) {
    const {layout, region, banks} = field;
    const tile = x + '/' + z;
    field.meadow ??= new Map();
    if (!field.meadow.has(tile)) {
        const dry = islandTheme(region).coast(x, z, false) < .14 &&
            waterDepth(x, z) < -.42 && valleyDepth(x, z, region, layout) < -.48;
        const clear = dry && !layout.pieces.some(piece => {
            const definition = PortLayout.catalog[piece.kind];
            if (definition.zone === 'bridge') {
                return pastureBridgeCovers(piece, x - piece.x, z - piece.z);
            }
            const radius = definition.radius * piece.size + .36;
            return (piece.x - x) ** 2 + (piece.z - z) ** 2 < radius ** 2;
        });
        const height = clear && portHeight({kind: 'kitty', x, z}, region, banks);
        field.meadow.set(tile, height ? {tile, x, z, height} : null);
    }
    return field.meadow.get(tile);
}

function kittyLanding(field, home, col, row) {
    const {side} = IslandFarm;
    if (col < 0 || row < 0 || col >= side || row >= side) {
        return kittyMeadow(field, col - (side - 1) / 2, row - (side - 1) / 2);
    }
    const tile = row * side + col;
    if (field.free[tile] !== pastureLand) {
        const owner = field.exits?.get(tile);
        if (owner?.x !== home.x || owner.z !== home.z) {
            return null;
        }
    }
    const [x, z] = farmPoint(tile);
    const floor = field.island.ground[tile] ? .48 : .462;
    const height = field.island.cells[tile]?.type === 'path' ? .494 : floor;
    return {tile, x, z, height};
}

// 第一步从非整数坐标接入周围的草地。只允许走向相邻格，不能隔着篱笆斜穿墙角。
function kittyPath(cat, field) {
    const {side} = IslandFarm;
    const {home} = cat;
    const row = Math.floor(home.z + side / 2);
    const col = Math.floor(home.x + side / 2);
    const route = [home];
    const limit = 2 + Math.floor(kittyRandom(cat) * 4);
    const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    let column = col;
    let line = row;
    for (let step = 0; step < limit; step++) {
        let dest = null;
        let best = -1;
        for (const [dx, dz] of directions) {
            const nextCol = column + dx;
            const nextRow = line + dz;
            if (nextCol === col && nextRow === row) {
                continue;
            }
            const point = kittyLanding(field, home, nextCol, nextRow);
            if (!point || field.claims.has(point.tile) || field.occupied.has(point.tile)) {
                continue;
            }
            const {tile, x, z} = point;
            const start = route.at(-1);
            if (Math.abs(start.height - point.height) > .28 || route.some(stop => stop.tile === tile)) {
                continue;
            }
            const middleX = (start.x + x) / 2;
            const middleZ = (start.z + z) / 2;
            if (valleyDepth(middleX, middleZ, field.region, field.layout) > -.28 || waterDepth(middleX, middleZ) > -.25) {
                continue;
            }
            const forward = Math.sin(cat.yaw) * dx + Math.cos(cat.yaw) * dz;
            const score = kittyRandom(cat) + .22 * forward;
            if (score > best) {
                best = score;
                dest = point;
            }
        }
        if (!dest) {
            break;
        }
        route.push(dest);
        column = dest.x + (side - 1) / 2;
        line = dest.z + (side - 1) / 2;
    }
    return route;
}

function kittyColony(homes, field, night, memory) {
    // 猫之间预留本次短途路线。牲畜只需避开猫的当前格和落脚格，仍可从后面通过。
    field.claims = new Set();
    const cats = new Map();

    function reserve(cat) {
        for (let index = 1; index < cat.trail.length; index++) {
            field.claims.add(cat.trail[index].tile);
        }
    }

    function register(home, index) {
        const key = [home.x, home.z, home.size, home.yaw, home.height].join('/');
        let cat = memory.get(key);
        const blocked = cat?.trail.some(({tile, x, z, height}) => {
            if (tile === undefined) {
                return false;
            }
            const point = kittyLanding(field, home, x + (IslandFarm.side - 1) / 2, z + (IslandFarm.side - 1) / 2);
            return point?.height !== height || field.claims.has(tile) || field.occupied.has(tile);
        });
        if (!cat || blocked) {
            cat = kittyAtHome(home, index, night);
        }
        cat.trail[0] = home;
        cat.home = home;
        if (cat.night !== night) {
            cat.night = night;
            cat.awakeUntil = 0;
            cat.command = night ? 'back' : 'stretch';
            if (cat.index === cat.target) {
                cat.duration = cat.elapsed;
            }
        }
        reserve(cat);
        for (const step of [cat.index, cat.target]) {
            if (step) {
                field.occupied.set(cat.trail[step].tile, cat);
            }
        }
        cats.set(key, cat);
    }
    homes.forEach(register);

    function nextStep(cat, direction) {
        const start = cat.trail[cat.index];
        const dest = cat.trail[cat.index + direction];
        if (dest.tile !== undefined) {
            if (field.occupied.has(dest.tile)) {
                kittyRest(cat, 'sit', .55 + kittyRandom(cat));
                cat.command = direction > 0 ? 'walk' : 'back';
                return;
            }
            field.occupied.set(dest.tile, cat);
        }
        cat.heading = Math.atan2(dest.x - start.x, dest.z - start.z);
        cat.target = cat.index + direction;
        cat.distance = 0;
        const length = Math.hypot(dest.x - start.x, dest.z - start.z);
        kittyRest(cat, direction > 0 ? 'walk' : 'back', length / (1.07 * cat.home.size));
    }

    function move(cat, dt, turn) {
        const start = cat.trail[cat.index];
        const dest = cat.trail[cat.target];
        const speed = Math.max(0, 1 - .62 * Math.abs(turn)) * cat.rising;
        const delta = Math.min(1 - cat.distance, speed * dt / cat.duration);
        cat.distance += delta;
        cat.phase += 11.2 * delta * cat.duration;
        cat.stride += (speed - cat.stride) * Math.min(1, 14 * dt);
        cat.x = start.x + (dest.x - start.x) * cat.distance;
        cat.z = start.z + (dest.z - start.z) * cat.distance;
        cat.floor = start.height + (dest.height - start.height) * cat.distance;
        if (cat.distance < 1) {
            return;
        }
        if (start.tile !== undefined) {
            field.occupied.delete(start.tile);
            if (cat.target < cat.index) {
                field.claims.delete(start.tile);
                cat.trail.pop();
            }
        }
        cat.index = cat.target;
        cat.elapsed = cat.duration;
        decide(cat);
    }

    // 中途被叫回时一并释放还没走到的格子，否则下一趟会避开自己的旧路线。
    function releaseAhead(cat) {
        while (cat.trail.length > cat.index + 1) {
            field.claims.delete(cat.trail.pop().tile);
        }
    }

    function startOuting(cat) {
        if (!cat.index) {
            releaseAhead(cat);
            cat.trail = kittyPath(cat, field);
            reserve(cat);
            cat.outing++;
        }
        if (cat.index + 1 < cat.trail.length) {
            nextStep(cat, 1);
        } else if (cat.index) {
            returnHome(cat);
        } else {
            kittyRest(cat, 'sniff', 2.1);
        }
    }

    function returnHome(cat) {
        releaseAhead(cat);
        if (cat.index) {
            nextStep(cat, -1);
            return;
        }
        cat.heading = cat.home.yaw;
        if (night && cat.time >= cat.awakeUntil) {
            kittyRest(cat, 'sleep', Infinity);
        } else {
            kittyRest(cat, 'sit', 3 + 2 * kittyRandom(cat));
        }
    }

    function decide(cat) {
        const requested = cat.command;
        cat.command = null;
        if (requested) {
            cat.heading = cat.attention;
            if (requested === 'walk') {
                return startOuting(cat);
            }
            if (requested === 'back') {
                return returnHome(cat);
            }
            const duration = {sleep: night ? Infinity : 25, stretch: 2.5, wash: 5.15, rub: 2.3};
            return kittyRest(cat, requested, duration[requested]);
        }
        if (night && cat.time >= cat.awakeUntil) {
            return returnHome(cat);
        }
        if (cat.mode === 'walk') {
            if (cat.index + 1 < cat.trail.length) {
                return nextStep(cat, 1);
            }
            cat.heading += (kittyRandom(cat) - .5) * 1.2;
            return kittyRest(cat, cat.outing % 2 ? 'wash' : 'sniff', 4.9);
        }
        if (cat.mode === 'sleep') {
            return kittyRest(cat, 'stretch', 2.5);
        }
        if (cat.index || cat.mode === 'back') {
            return returnHome(cat);
        }
        if (cat.mode === 'sit' && cat.outing % 3 === 2) {
            cat.outing++;
            return kittyRest(cat, 'sleep', 11 + kittyRandom(cat) * 9);
        }
        if (cat.mode === 'sniff') {
            return kittyRest(cat, 'wash', 5.15);
        }
        startOuting(cat);
    }

    function step(dt) {
        for (const cat of cats.values()) {
            cat.time += dt;
            cat.elapsed += dt;
            const walking = cat.target !== cat.index;
            const turn = Math.atan2(Math.sin(cat.heading - cat.yaw), Math.cos(cat.heading - cat.yaw));
            cat.yaw += turn * Math.min(1, dt * 7.8);
            const asleep = cat.mode === 'sleep';
            cat.curl += (Number(asleep) - cat.curl) * Math.min(1, dt * 4.6);
            cat.rising += (Number(walking) - cat.rising) * Math.min(1, dt * 8);
            if (walking) {
                move(cat, dt, turn);
                continue;
            }
            cat.stride *= Math.max(0, 1 - dt * 10);
            if (cat.elapsed >= cat.duration) {
                decide(cat);
            }
        }
    }

    function command(key, mode, yaw) {
        const cat = cats.get(key);
        if (!cat || !['back', 'walk', 'sleep', 'wash', 'rub', 'stretch'].includes(mode)) {
            return;
        }
        cat.command = mode;
        cat.attention = yaw;
        cat.awakeUntil = mode === 'back' || mode === 'sleep' ? 0 : cat.time + 13;
        if (cat.index === cat.target) {
            decide(cat);
        }
    }
    return {cats, step, command};
}
