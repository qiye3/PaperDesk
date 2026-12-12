// 收货图已经扣除了库存、留货以及在田的本茬产出。补种仅处理尚无来源的份数。
function seedNeeds(plan) {
    return plan.missing.filter(([id]) => id < minutes.length);
}

function sowable(n, borrow) {
    return canUse(n) && !item(n) && !farm.gardenDraft?.[n] && (borrow || bedAt(n) < 0);
}

function sowingChoices(plan, saved) {
    const ids = seedNeeds(plan).map(([id]) => id);
    const borrow = saved?.borrow === true;
    return {
        ids: Array.isArray(saved?.ids) ? ids.filter((id) => saved.ids.includes(id)) : ids,
        anchor: sowable(saved?.anchor, borrow) ? saved.anchor : null,
        enrich: saved?.enrich === true,
        borrow,
    };
}

function seedSpots(id, available, network, anchor) {
    // 指定起点就从那格往外种。自动选地优先选能早收的格子，同速时照顾蜂箱和水源。
    const ranked = available.map((n) => {
        const timing = plantingTime(n, id, farm.history[n]);
        const auto = wet(n, network);
        const nectar = (id === 3 || id === 5) && by(n, 1);
        const distance = anchor == null ? 0 : Math.abs(n % 16 - anchor % 16) + Math.abs((n >> 4) - (anchor >> 4));
        return {n, id, ...timing, auto, nectar, distance};
    });
    return ranked.sort((a, b) => a.distance - b.distance || a.time - b.time ||
        Number(b.nectar) - Number(a.nectar) || Number(b.auto) - Number(a.auto) || a.n - b.n);
}

function sowingPlan(plan, options, now, budget = farm.fert) {
    const {ids, enrich, borrow, anchor} = options;
    const network = waterNetwork();
    const available = new Set(fields.filter((n) => sowable(n, borrow)));
    const crops = seedNeeds(plan).filter(([id]) => ids.includes(id));
    // 地块和堆肥有限时，先安排生长期长、种子较贵的作物。
    crops.sort(([a], [b]) => seedPrice[b] - seedPrice[a]);
    const seeds = [];
    const feed = [];
    const waterPlots = [];
    const missing = [];
    let cost = 0;
    let compost = enrich ? budget : 0;
    for (const [id, count] of crops) {
        let need = count;
        const dry = plan.dry.filter((n) => item(n).id === id && (borrow || bedAt(n) < 0));
        const growing = plan.stops.filter((stop) => stop.id === id && !stop.ready).map((stop) => stop.plot);
        // 已经在长的一格加一份堆肥就能补一份产量，不必再买种子。成熟后不再施肥。
        for (const n of [...growing, ...dry]) {
            if (!compost || !need) {
                break;
            }
            if (item(n).rich || (!borrow && bedAt(n) >= 0)) {
                continue;
            }
            feed.push({n, id});
            compost--;
            need--;
        }
        for (const spot of seedSpots(id, [...available], network, anchor)) {
            if (!need || farm.coins < cost + seedPrice[id]) {
                break;
            }
            available.delete(spot.n);
            seeds.push(spot);
            cost += seedPrice[id];
            need--;
            if (need && compost) {
                feed.push({n: spot.n, id});
                compost--;
                need--;
            }
            if (!spot.auto) {
                waterPlots.push(spot.n);
            }
        }
        if (need < count) {
            waterPlots.push(...dry);
        }
        if (need) {
            missing.push([id, need]);
        }
    }
    return {seeds, feed, waterPlots, missing, cost, space: available.size};
}

// 预计时间按实际确认时刻计算。预览期间流逝的时间不能缩短新一茬的生长期。
function sowingFinish(plan, batch, id, now) {
    const times = plan.stops.filter((row) => row.id === id).map((row) => row.at);
    for (const n of plan.dry) {
        if (item(n).id === id) {
            if (!batch.waterPlots.includes(n)) {
                return null;
            }
            times.push(now + item(n).time);
        }
    }
    for (const seed of batch.seeds) {
        if (seed.id === id) {
            times.push(now + seed.time);
        }
    }
    return times.length ? Math.max(...times) : null;
}

function commitSowing(draft, quote, plan, choices, batch, now) {
    if (draft.day !== today(now) || !(batch.seeds.length || batch.feed.length)) {
        return false;
    }
    const liveQuote = packingQuote(draft, now);
    const livePlan = pickupPlan(liveQuote, now);
    const live = sowingPlan(livePlan, choices, now);
    // 田地、货物或可施肥的窗口有变化，就先更新图纸，不临时挪位置、换种子或多扣钱。
    if (JSON.stringify(liveQuote) !== JSON.stringify(quote) || JSON.stringify(livePlan) !== JSON.stringify(plan) ||
        JSON.stringify(live) !== JSON.stringify(batch)) {
        return false;
    }
    remember();
    const network = waterNetwork();
    for (const {n, id} of live.seeds) {
        plantSeed(n, id, now, network);
    }
    for (const {n} of live.feed) {
        item(n).rich = true;
        farm.fert--;
    }
    live.waterPlots.forEach((n) => water(n, now));
    const details = [
        live.seeds.length && '播种 ' + live.seeds.length + ' 格',
        live.cost && '金币 −' + live.cost,
        live.feed.length && '堆肥 −' + live.feed.length,
    ];
    track('按单补种 · ' + details.filter(Boolean).join('　'));
    save();
    return true;
}
