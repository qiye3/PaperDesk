// 东岸沿用二十块木地板。花箱不占田地和水网，种下即浇水，收花后把原来的地板或绣球放回去。
const flowerVarieties = [
    {name: '雾海铃', pair: [3, 3], petals: '#99d5ff', light: '#d6f7ff', center: '#5c67b1'},
    {name: '星灯花', pair: [3, 5], petals: '#ffa4c3', light: '#fff0bc', center: '#ffb02f'},
    {name: '朝阳菊', pair: [5, 5], petals: '#ff8654', light: '#ffd35c', center: '#8d4428'},
];

function producingPlots() {
    return farm.deck ? fields.concat(deckTiles) : fields;
}

function flowerSeed(id) {
    return id === 3 || id === 5;
}

function blossomIndex(a, b) {
    return Number(a === 5) + Number(b === 5);
}

function deckFlower(cell) {
    return cell?.crop ? cell.id : cell?.plant;
}

function flowerNeighbors(n) {
    return [n - 16, n + 1, n + 16, n - 1].filter(onDeck);
}

function deckPollinated(n, get = item) {
    return deckTiles.some((hive) => get(hive)?.b === 1 && range(hive, n) <= 2);
}

// 相邻两箱都开花才可留种。先采哪一箱都一样，批收、小车或按单收货也只发现一次。
function harvestFlowers(n, cell, now) {
    for (const k of flowerNeighbors(n)) {
        const next = item(k);
        if (!isFlower(k) || due(next) > now) {
            continue;
        }
        const id = blossomIndex(cell.id, next.id);
        farm.blossoms ??= [];
        if (!farm.blossoms.includes(id)) {
            farm.blossoms.push(id);
            track('花圃新花 · ' + flowerVarieties[id].name);
        }
    }
    if (cell.under) {
        farm.cells[n] = cell.under;
    } else {
        delete farm.cells[n];
    }
}

function potSpec(brush, style) {
    if (brush === 'p3' || brush === 'p5') {
        return {b: 5, plant: Number(brush[1]), style, turn: 0};
    }
    if (typeof brush === 'string' && /^f[012]$/.test(brush)) {
        return {b: 5, bloom: Number(brush[1]), style, turn: 0};
    }
    return null;
}

function floralSpec(spec) {
    return spec && (spec.plant != null || spec.bloom != null || spec.b === 1);
}

function validFlowerSpec(n, spec) {
    if (!onDeck(n) || spec.from != null || spec.turn !== 0 || item(n)?.crop) {
        return false;
    }
    if (spec.b === 1) {
        return spec.plant == null && spec.bloom == null && !item(n);
    }
    if (spec.b !== 5 || (item(n) && item(n).b !== 5)) {
        return false;
    }
    if (spec.plant != null) {
        return flowerSeed(spec.plant) && spec.bloom == null;
    }
    return Number.isInteger(spec.bloom) && !!flowerVarieties[spec.bloom] && farm.blossoms?.includes(spec.bloom);
}

function makeFlower(spec, old, now) {
    const {plant, style} = spec;
    return {b: 5, style, crop: true, id: plant, at: now, time: minutes[plant] * MIN, under: old};
}

function flowerCost(draft) {
    return Object.values(draft).reduce((sum, spec) => sum + (spec?.plant == null ? 0 : seedPrice[spec.plant]), 0);
}

const nurseryPatterns = [
    {name: '窗边双盆', rows: ['ppppf', '..p.r', 'vvp.f', 'r...r']},
    {name: '蜜蜂小径', rows: ['ppppf', 'vvhss', 'fsp..', 'r...r']},
    {name: '晚风花廊', rows: ['pfppf', 'l.p.l', 'sva.v', 'rb.br']},
];

function nurseryPattern(index, source) {
    const pattern = nurseryPatterns[index];
    const draft = {};
    // 套用图案时保留待搬迁的家具。点「照上茬」也只补原来种过的空位。
    for (const [key, spec] of Object.entries(source)) {
        if (spec.from != null || !pattern) {
            draft[key] = spec;
        }
    }
    const brushes = {f: 5, r: 4, p: 3, l: 6, h: 1, a: archId, b: benchId, s: 'p5', v: 'p3'};
    for (const n of deckTiles) {
        if (draft[n]) {
            continue;
        }
        const code = pattern?.rows[(n - deckStart) >> 4]?.[n % 16];
        const brush = pattern ? brushes[code] : flowerSeed(farm.history[n]) ? 'p' + farm.history[n] : null;
        if (!brush || (item(n) && !potSpec(brush, 1))) {
            continue;
        }
        const spec = gardenPlacement(n, brush, 1, 0)[n];
        if (canDecorate(n, spec, true)) {
            draft[n] = spec;
        }
    }
    return draft;
}

function flowerForecast(draft) {
    const get = (n) => draft[n] ?? item(n);
    const plants = deckTiles.filter((n) => draft[n]?.plant != null);
    const nectar = plants.filter((n) => deckPollinated(n, get)).length;
    const next = new Set();
    for (const n of plants) {
        for (const k of flowerNeighbors(n)) {
            const mate = deckFlower(get(k));
            if (flowerSeed(mate)) {
                const id = blossomIndex(draft[n].plant, mate);
                if (!farm.blossoms?.includes(id)) {
                    next.add(id);
                }
            }
        }
    }
    return {plants, nectar, next: [...next]};
}

function deckCompost(n, now) {
    const c = item(n);
    if (!farm.deck || !onDeck(n) || !isFlower(n) || c.rich || due(c) <= now || farm.fert < 1) {
        return false;
    }
    remember();
    c.rich = true;
    farm.fert--;
    track(cellName(n) + ' · ' + cropNames[c.id] + '施肥');
    save();
    return true;
}
