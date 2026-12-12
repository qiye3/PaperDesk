// 四支田旗只标记位置和轮作顺序。每格按自己最近一次真正收获的作物决定下一茬。
const bedFlags = [
    {name: '晨露田', color: '#bc5134', pair: [0, 1]},
    {name: '风车田', color: '#2b796a', pair: [1, 4]},
    {name: '蜜蜂田', color: '#8961a3', pair: [3, 5]},
    {name: '晚霞田', color: '#a96916', pair: [2, 4]},
];

function emptyBeds() {
    return bedFlags.map(({pair: [first, second]}) => ({first, second, plots: []}));
}

function bedAt(n, beds = farm.beds) {
    return beds.findIndex((bed) => bed.plots.includes(n));
}

function bedSoil(n) {
    return canUse(n) && (!item(n) || item(n).crop);
}

function flagLocation(bed) {
    const plots = bed.plots.filter(bedSoil);
    return plots.sort((a, b) => (b >> 4) - (a >> 4) || a - b)[0];
}

// 连片选择只沿同种作物或空地扩展。已经划给其他田旗的格子是边界。
function sameField(start, beds, active) {
    const region = new Set([start]);
    const crop = item(start)?.id;
    for (const n of region) {
        for (const k of beside(n)) {
            if (region.has(k) || !bedSoil(k) || item(k)?.id !== crop) {
                continue;
            }
            const owner = bedAt(k, beds);
            if (owner === -1 || owner === active) {
                region.add(k);
            }
        }
    }
    return [...region];
}

function plantingTime(n, id, previous) {
    const rotate = previous != null && previous !== id;
    return {rotate, time: minutes[id] * MIN * (rotate ? 0.85 : 1) * (by(n, 8) ? 0.75 : 1)};
}

function plantSeed(n, id, now, network) {
    const timing = plantingTime(n, id, farm.history[n]);
    farm.cells[n] = {id, crop: true, at: wet(n, network) ? now : null, ...timing};
    farm.coins -= seedPrice[id];
}

function bedQuote(bed, now, waterAfter) {
    const harvest = [];
    const seeds = [];
    const dry = [];
    const schedule = [];
    const network = waterNetwork();
    let cost = 0;
    for (const n of bed.plots.filter(bedSoil)) {
        const c = item(n);
        const ripe = c && due(c) <= now;
        if (ripe) {
            harvest.push(n);
        }
        const regrows = ripe && c.id === 2 && (c.round || 0) < 2;
        if (c && !ripe && c.at != null) {
            schedule.push({n, id: c.id, at: due(c)});
            continue;
        }
        const thirsty = !wet(n, network);
        if (thirsty) {
            dry.push(n);
        }
        const start = !thirsty || waterAfter;
        if (regrows || (c && !ripe)) {
            const time = regrows ? 30 * MIN : c.time;
            schedule.push({n, id: c.id, at: start ? now + time : Infinity});
            continue;
        }
        const previous = ripe ? c.id : farm.history[n];
        const id = previous === bed.first ? bed.second : bed.first;
        const timing = plantingTime(n, id, previous);
        seeds.push({n, id, rotate: timing.rotate});
        cost += seedPrice[id];
        schedule.push({n, id, at: start ? now + timing.time : Infinity});
    }
    return {harvest, seeds, cost, dry, schedule};
}

function validBeds(beds) {
    if (beds.length !== bedFlags.length) {
        return false;
    }
    const assigned = new Set();
    for (const bed of beds) {
        if (![bed.first, bed.second].every((id) => Number.isInteger(id) && id >= 0 && id < minutes.length)) {
            return false;
        }
        for (const n of bed.plots) {
            if (assigned.has(n) || !canUse(n)) {
                return false;
            }
            assigned.add(n);
        }
    }
    return true;
}

function bedWork(quote, waterAfter) {
    return quote.harvest.length || quote.seeds.length || (waterAfter && quote.dry.length);
}

function saveBeds(beds, index, waterAfter, estimate = null, harvestOnly = false) {
    if (!validBeds(beds) || !beds[index]) {
        return false;
    }
    const now = farmNow();
    const quote = bedQuote(beds[index], now, waterAfter);
    if (estimate) {
        // 读图时有作物成熟，需重新展示报价，以免连带收获或多扣种子钱。
        if (quote.harvest.length !== estimate.harvest.length || quote.cost !== estimate.cost) {
            return false;
        }
        if (harvestOnly) {
            if (!quote.harvest.length) {
                return false;
            }
        } else if (!bedWork(quote, waterAfter) || quote.cost > farm.coins) {
            return false;
        }
    }
    remember();
    farm.beds = structuredClone(beds);
    farm.lastBed = index;
    if (estimate) {
        const before = farm.stock.slice();
        quote.harvest.forEach((n) => gather(n));
        if (!harvestOnly) {
            const network = waterNetwork();
            for (const {n, id} of quote.seeds) {
                plantSeed(n, id, now, network);
            }
            if (waterAfter) {
                quote.dry.forEach((n) => water(n, now));
            }
        }
        const label = gainLabel(before);
        const expense = !harvestOnly && quote.cost ? '种子 −' + quote.cost + ' 金币' : '';
        const summary = [label, expense].filter(Boolean).join('　') || '浇水 ' + quote.dry.length + ' 格';
        track(bedFlags[index].name + ' · ' + summary);
        notify(summary);
    }
    save();
    return true;
}

function harvestTime(at, now) {
    const seconds = new Date(at).getSeconds();
    return timeOfDay(at, now) + (seconds ? ':' + String(seconds).padStart(2, '0') : '');
}

function harvestWindow(bed, now, duration) {
    return bed.plots.filter((n) => {
        const c = item(n);
        return c?.crop && due(c) > now && due(c) <= now + duration * MIN;
    }).length;
}
