// 南岸就是主岛上的 E10–L10。图纸只记打算种下的种子，库存、工程、田旗和作物都用原存档。
const shoreId = 217;
const shorePlots = fields.filter((n) => n >> 4 === 9);

function shoreFree(n) {
    return shorePlots.includes(n) && !item(n) && bedAt(n) < 0 && !farm.gardenDraft?.[n];
}

function shoreSeed(id) {
    return Number.isInteger(id) && id >= 0 && id < minutes.length;
}

function shoreDraft(saved) {
    return shorePlots.map((n, i) => shoreFree(n) && shoreSeed(saved?.[i]) ? saved[i] : null);
}

function shorePattern(key, brush) {
    return shorePlots.map((n, i) => {
        if (!shoreFree(n)) {
            return null;
        }
        if (key === 'mix') {
            return i < 4 ? 0 : 1;
        }
        if (key === 'flowers') {
            return [5, 3, 3, 5, 5, 3, 3, 5][i];
        }
        return key === 'fill' && shoreSeed(brush) ? brush : null;
    });
}

function shoreBudget(picks, amount) {
    return picks.map((id) => {
        if (!shoreSeed(id) || amount < seedPrice[id]) {
            return null;
        }
        amount -= seedPrice[id];
        return id;
    });
}

// 工程本身已列入配货笺时，只备一份。给订单、鸡舍和磨坊留下的原料不能拿来开垦或凑钱。
function holdShore(now) {
    if (farm.level !== 0) {
        return;
    }
    const draft = packingDraft(now);
    if (!draft.keys.includes('build0')) {
        draft.keys.push('build0');
    }
    farm.waybill = draft;
}

function shoreMaterials(now) {
    const demand = kitchenDemand(now);
    const goods = farm.level ? [] : projects[0][2];
    const reserve = demand.need.slice();
    if (goods.length && demand.stops.some((row) => row.key === 'build0')) {
        for (const [id, amount] of goods) {
            reserve[id] -= amount;
        }
    }
    const missing = [];
    const kept = [];
    const need = reserve.slice();
    for (const [id, amount] of goods) {
        need[id] += amount;
        const gap = need[id] - farm.stock[id];
        if (gap > 0) {
            missing.push([id, gap]);
        }
        if (reserve[id]) {
            kept.push([id, reserve[id]]);
        }
    }
    const supply = missing.length ? pickupPlan({gaps: missing, stops: []}, now) : null;
    return {goods, need, kept, missing, supply, load: supply && pickupLoad(supply)};
}

// 只给出能一次补足差额的单品，优先减少超卖金额，再减少件数。每一次出售都要玩家单独点选。
function shoreSale(gap, need, now) {
    if (gap <= 0) {
        return null;
    }
    let best = null;
    for (const id of farm.stock.keys()) {
        const unit = price(id, now);
        const count = Math.ceil(gap / unit);
        const income = unit * count;
        if (farm.stock[id] >= need[id] + count &&
            (!best || income < best.income || (income === best.income && count < best.count))) {
            best = {id, count, income};
        }
    }
    return best;
}

function shorePlan(picks, box, now) {
    if (!Array.isArray(picks) || picks.length !== shorePlots.length ||
        shorePlots.some((n, i) => picks[i] !== null && (!shoreFree(n) || !shoreSeed(picks[i])))) {
        return null;
    }
    const opening = farm.level === 0;
    const useBox = Boolean(opening && box && farm.timber);
    const base = opening ? projectCost(projects[0], useBox) : 0;
    const materials = shoreMaterials(now);
    const seeds = [];
    let cost = 0;
    let returnValue = 0;
    for (const [i, id] of picks.entries()) {
        if (id === null) {
            continue;
        }
        const n = shorePlots[i];
        const timing = plantingTime(n, id, farm.history[n]);
        seeds.push({n, id, ...timing});
        cost += seedPrice[id];
        returnValue += price(id, now);
    }
    const total = cost + base;
    const left = farm.coins - total;
    const sale = shoreSale(-left, materials.need, now);
    const ok = (opening || seeds.length > 0) && left >= 0 && !materials.missing.length;
    const version = JSON.stringify([today(now), farm.level, farm.coins, farm.timber, farm.stock,
        useBox, materials, seeds, sale, total]);
    return {picks: picks.slice(), opening, useBox, base, cost, total, left, returnValue, sale, seeds, materials, ok, version};
}

function settleShore(estimate, action, now) {
    if (!estimate) {
        return false;
    }
    const plan = shorePlan(estimate.picks, estimate.useBox, now);
    if (!plan || estimate.version !== plan.version) {
        return false;
    }
    const {sale, materials, opening, seeds, useBox} = plan;
    if (action === 'bring' && materials.load?.goods.length) {
        remember();
        const before = farm.stock.slice();
        takePickupLoad(materials.load, now);
        rememberHarvest(materials.load.stops.map((row) => row.plot));
        track('南岸备料 · ' + gainLabel(before));
    } else if (action === 'sell' && sale) {
        remember();
        farm.stock[sale.id] -= sale.count;
        farm.coins += sale.income;
        track('卖出' + cropNames[sale.id] + ' × ' + sale.count + ' · +' + sale.income + ' 枚金币');
    } else if (action === 'plant' && plan.ok) {
        remember();
        if (opening && !completeProject(useBox)) {
            undo.pop();
            return false;
        }
        const network = waterNetwork();
        for (const {n, id} of seeds) {
            plantSeed(n, id, now, network);
            water(n, now);
        }
        if (seeds.length) {
            track('南岸播种 ' + seeds.length + ' 格 · 种子 −' + plan.cost + ' 枚金币');
        }
        delete farm.shoreDraft;
        stubble = freeStubble(stubble);
    } else {
        return false;
    }
    save();
    return true;
}

// 田旗里的格子交给原有轮作安排。番茄留根、花蜜和增产与主岛逐格收获一致。
function shoreCrops(now) {
    const ripe = [];
    const dry = [];
    const growing = [];
    for (const n of shorePlots) {
        const c = item(n);
        if (!c?.crop || bedAt(n) >= 0) {
            continue;
        }
        if (c.at == null) {
            dry.push(n);
        } else if (due(c) <= now) {
            ripe.push(n);
        } else {
            growing.push({n, id: c.id, at: due(c)});
        }
    }
    growing.sort((a, b) => a.at - b.at);
    return {ripe, dry, growing};
}

function tendShore(expected, action, now, single = null) {
    const current = shoreCrops(now);
    if (!['take', 'water'].includes(action)) {
        return false;
    }
    const key = action === 'take' ? 'ripe' : 'dry';
    const plots = current[key].filter((n) => single == null || single === n);
    if (!plots.length || JSON.stringify(expected[key]) !== JSON.stringify(current[key])) {
        return false;
    }
    const before = farm.stock.slice();
    remember();
    if (key === 'ripe') {
        plots.forEach((n) => gatherAt(n, now));
        rememberHarvest(plots);
        track('南岸收获 · ' + gainLabel(before));
    } else {
        plots.forEach((n) => water(n, now));
        track('南岸浇水 ' + plots.length + ' 格');
    }
    save();
    return true;
}

// 沿用训练时长，只推荐一场。先找能在交卷前成熟的，再找快到收成的小麦。
function shoreLesson(crops, now) {
    if (crops.ripe.length || !crops.growing.length) {
        return null;
    }
    const next = crops.growing[0].at - now;
    if (next < MIN) {
        return null;
    }
    const options = [];
    for (const [kind, minutes] of [['calc', desk.calcMinutes], ['rush', desk.rushMinutes]]) {
        const back = now + minutes * MIN;
        if (minutes > 0 && next <= minutes * MIN * 1.75 && suggestStudy(kind, now)) {
            const count = crops.growing.filter(({at}) => at <= back).length;
            const wait = Math.max(0, Math.ceil(next / MIN - minutes));
            options.push({kind, minutes, count, wait});
        }
    }
    return options.sort((a, b) => a.wait - b.wait || a.minutes - b.minutes)[0] ?? null;
}
