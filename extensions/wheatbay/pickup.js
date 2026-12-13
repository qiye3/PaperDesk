// 每块田、果树、鸡舍只列本轮产出。这里只看真实的开工时间，不假定玩家会回来续种或补料。
function pickupSources(now) {
    const rows = [];
    for (const plot of producingPlots()) {
        const c = item(plot);
        if (!c?.crop && c?.b !== 2) {
            continue;
        }
        const at = due(c);
        const owner = bedAt(plot);
        const name = onDeck(plot) ? '灯塔花圃' : c.b === 2 ? '果园' : owner < 0 ? '田地' : bedFlags[owner].name;
        rows.push({...cropYield(plot), name, plot, at: Number.isFinite(at) ? at : null});
    }
    const flock = nest(now);
    if (flock) {
        rows.push({name: '鸡舍', id: 6, amount: flock.eggs, compost: flock.compost, at: flock.done});
    }
    farm.jobs.forEach(({i, done}, job) => {
        rows.push({name: '风车工坊', id: crafts[i][1], amount: 1, job, at: done});
    });
    return rows.sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity) || b.amount - a.amount);
}

function pickupPlan(quote, now, sources = pickupSources(now)) {
    const needed = new Map(quote.gaps);
    const stops = [];
    const dry = [];
    for (const source of sources) {
        const {id, amount, at} = source;
        const remaining = needed.get(id);
        if (!remaining) {
            continue;
        }
        needed.set(id, Math.max(0, remaining - amount));
        if (at == null) {
            dry.push(source.plot);
            continue;
        }
        stops.push({...source, ready: at <= now});
    }
    const missing = [...needed].filter(([, count]) => count > 0);
    const finish = dry.length || missing.length ? null : stops.at(-1)?.at ?? null;
    const ship = quote.stops.some((stop) => stop.tier != null);
    const late = ship && stops.some((stop) => !stop.ready && today(stop.at) !== quote.day);
    return {stops, dry, missing, finish, ship, late};
}

function pickupLoad(plan, focus = null) {
    const stops = plan.stops.filter((stop) => stop.ready && (focus == null || stop.id === focus));
    const dry = plan.dry.filter((plot) => focus == null || item(plot)?.id === focus);
    const amounts = farm.stock.map(() => 0);
    let nectar = farm.nectar;
    let compost = 0;
    for (const stop of stops) {
        amounts[stop.id] += stop.amount;
        nectar += stop.nectar || 0;
        compost += stop.compost || 0;
    }
    amounts[7] += Math.floor(nectar / nectarPerJar);
    return {stops, dry, goods: cartGoods(amounts), compost};
}

// 仅在调用处已复核配货或烘焙预览后执行。田块和鸡舍按整批收，工坊按单取。
function takePickupLoad(load, now) {
    const jobs = new Set();
    for (const stop of load.stops) {
        if (stop.plot != null) {
            gatherAt(stop.plot, now);
        } else if (stop.job != null) {
            jobs.add(stop.job);
            farm.stock[stop.id] += stop.amount;
        } else {
            collectNest(now, false);
        }
    }
    farm.jobs = farm.jobs.filter((_, i) => !jobs.has(i));
}

// 核对画面上列出的田块、鸡舍和工坊任务。新成熟的货需要再次确认，收货与交付分开。
function runPickup(draft, quote, plan, action, now, focus = null) {
    const current = packingQuote(draft, now);
    const live = pickupPlan(current, now);
    if (draft.day !== today(now) || JSON.stringify(quote) !== JSON.stringify(current) ||
        JSON.stringify(plan) !== JSON.stringify(live)) {
        return false;
    }
    const load = pickupLoad(live, focus);
    if (action === 'water' && load.dry.length) {
        remember();
        load.dry.forEach((plot) => water(plot, now));
        track('按单浇水 · ' + load.dry.map(cellName).join('、'));
    } else if (action === 'take' && load.goods.length) {
        remember();
        const before = farm.stock.slice();
        takePickupLoad(load, now);
        const extra = load.compost ? '　堆肥 +' + load.compost : '';
        track('按单入仓 · ' + gainLabel(before) + extra);
    } else {
        return false;
    }
    save();
    return true;
}

function pickupTraining(plan, now, minutes) {
    const end = now + minutes * MIN;
    if (plan.ship && today(end) !== today(now)) {
        return null;
    }
    const next = plan.stops.filter((stop) => !stop.ready && stop.at <= end);
    if (!next.length) {
        return null;
    }
    const enough = plan.finish != null && plan.finish <= end;
    return {enough, name: cropNames[next.at(-1).id]};
}
