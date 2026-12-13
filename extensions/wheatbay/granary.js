// 粮仓与配货桌共用一份库存。合并送货、单独留货、工程和自用的原料只预留一次。
const millCost = crafts[0][2][0][1];
function kitchenDemand(now) {
    const quote = packingQuote(packingDraft(now), now);
    const need = quote.reserve.slice();
    for (const [id, amount] of quote.goods) {
        need[id] += amount;
    }
    const stops = quote.stops.concat(quote.kept);
    return {day: quote.day, need, stops, deliver: quote.ready ? quote.stops : []};
}

function grainDemand(now) {
    const {day, need, stops} = kitchenDemand(now);
    const supply = farm.stock.slice();
    for (const job of farm.jobs) {
        supply[crafts[job.i][1]]++;
    }
    const flock = nest(now);
    supply[6] += flock?.eggs ?? 0;
    // 已排入烤炉的糕点已扣过材料，只为剩余的缺口备料。
    if (farm.level >= 2) {
        for (const [, product, ingredients] of crafts) {
            const batches = Math.max(0, need[product] - supply[product]);
            for (const [id, qty] of ingredients) {
                if (id === 8 || id === 6) {
                    need[id] += batches * qty;
                }
            }
        }
    }
    return {
        day,
        keys: stops.map((row) => row.key),
        reserve: need,
        flour: Math.max(0, need[8] - supply[8]),
        eggs: Math.max(0, need[6] - supply[6]),
        baking: farm.level >= 2 && [9, 12].some((id) => need[id] > supply[id]),
        ship: stops.some((row) => row.tier != null),
    };
}

function grainChoice(now) {
    const demand = grainDemand(now);
    const flock = nest(now);
    const canFeed = !flock || flock.ready;
    const wheat = Math.max(0, farm.stock[1] - demand.reserve[1]);
    const free = freeSlots(now);
    if (demand.flour || demand.eggs) {
        return {bags: Math.min(free, demand.flour), meal: canFeed && demand.eggs ? 0 : -1};
    }
    const meal = canFeed && (wheat === 1 || wheat >= 3) ? 0 : -1;
    const bags = Math.min(2, free, Math.floor((wheat - Number(meal === 0)) / millCost));
    return {bags, meal};
}

// 两扇窗和鸡舍可以同时开工。先在队列副本上试排，满位时不拆单扣麦。
function grainPlan(choice, now, demand = grainDemand(now)) {
    const {bags, meal} = choice;
    if (!Number.isInteger(bags) || bags < 0 || bags > benches.length * slotsPerBench ||
        !Number.isInteger(meal) || meal < -1 || meal >= rations.length) {
        return null;
    }
    const jobs = farm.jobs.slice();
    const [, , cost, duration] = crafts[0];
    for (let i = 0; i < bags; i++) {
        const opening = nextOpening(now, jobs);
        if (!opening) {
            return null;
        }
        jobs.push({...opening, i: 0, cost, done: opening.start + duration * MIN});
    }
    const milling = jobs.slice(farm.jobs.length);
    const flock = nest(now);
    const feeding = meal === -1 ? null : rationPlan(meal);
    if (feeding && (feeding.locked || (flock && !flock.ready))) {
        return null;
    }
    const ration = rations[meal];
    const spend = farm.stock.map(() => 0);
    spend[1] = bags * millCost;
    for (const [id, qty] of ration?.cost ?? []) {
        spend[id] += qty;
    }
    const short = spend.flatMap((qty, id) => {
        const gap = qty + demand.reserve[id] - farm.stock[id];
        return qty && gap > 0 ? [[id, gap]] : [];
    });
    const eggsAt = feeding ? now + ration.length * MIN : null;
    const finish = Math.max(eggsAt ?? 0, milling.at(-1)?.done ?? 0);
    const late = Boolean(finish && demand.ship && today(finish) !== demand.day);
    const used = cartGoods(spend);
    const ok = used.length > 0 && !short.length;
    const collect = feeding && flock?.ready ? flock.eggs : 0;
    // 预览时间相对点击时刻滚动。跨日、原料、留货、鸡舍、工位和放养收益的变化必须重新确认。
    const version = JSON.stringify([demand, bags, meal, farm.stock, farm.jobs, freeSlots(now), flock, feeding, late]);
    return {bags, meal, demand, milling, feeding, collect, eggsAt, used, wheat: spend[1],
        left: farm.stock[1] - spend[1], short, late, ok, version};
}

function startGrain(plan, now, skiff = false) {
    if (!plan?.ok) {
        return false;
    }
    const current = grainPlan(plan, now);
    if (!current?.ok || current.version !== plan.version) {
        return false;
    }
    if (current.collect) {
        collectNest(now, false);
    }
    if (current.feeding) {
        feedFlock(current.meal, now);
        if (skiff) {
            farm.coop.skiff = true;
        }
    }
    if (current.bags) {
        farm.stock[1] -= current.bags * millCost;
        if (skiff) {
            current.milling.forEach((job) => job.skiff = true);
        }
        farm.jobs.push(...current.milling);
    }
    undo = [];
    const flour = current.bags ? ' · 磨面 ' + current.bags + ' 袋' : '';
    const eggs = current.collect ? ' · 收蛋 ' + current.collect + ' 枚' : '';
    track('谷仓分麦 ' + current.wheat + ' 份' + flour + eggs);
    // 麦船还要送单、卖余麦，整笔交易只在最后存一次。
    if (!skiff) {
        save();
    }
    return true;
}

function grainOutput(now) {
    const flour = farm.jobs.filter((job) => job.i === 0).map((job) => job.done).sort((a, b) => a - b);
    const flock = nest(now);
    const ready = flour.filter((at) => at <= now).length;
    const eggs = flock?.ready ? flock.eggs : 0;
    const compost = flock?.ready ? flock.compost : 0;
    return {flour, flock, ready, eggs, compost};
}

function takeGrain(output, now) {
    if (!output || (!output.ready && !output.eggs) ||
        JSON.stringify(output) !== JSON.stringify(grainOutput(now))) {
        return false;
    }
    const before = farm.stock.slice();
    farm.jobs = farm.jobs.filter((job) => job.i !== 0 || job.done > now);
    farm.stock[8] += output.ready;
    if (output.eggs) {
        collectNest(now, false);
    }
    undo = [];
    const extra = output.compost ? ' · 堆肥 +' + output.compost : '';
    track('谷仓取货 · ' + gainLabel(before) + extra);
    save();
    return true;
}

function grainHarvest(plan, now) {
    const missing = plan?.short.find(([id]) => id === 1)?.[1] ?? 0;
    const plots = [];
    let amount = 0;
    for (const n of fields) {
        if (amount >= missing) {
            break;
        }
        if (item(n)?.id === 1 && due(item(n)) <= now) {
            plots.push(n);
            amount += cropYield(n).amount;
        }
    }
    return {plots, amount};
}

function gatherGrain(plan, expected, now) {
    const fresh = grainPlan(plan, now);
    if (!expected?.plots.length || fresh?.version !== plan.version ||
        JSON.stringify(grainHarvest(fresh, now)) !== JSON.stringify(expected)) {
        return false;
    }
    collectGrain(expected, now);
    return true;
}

function collectGrain(expected, now) {
    remember();
    expected.plots.forEach((n) => gatherAt(n, now));
    rememberHarvest(expected.plots);
    track('谷仓收麦 · +' + expected.amount + ' 份');
    save();
}

// 不把尚未喂下的饲料当成未来收成。练习时长沿用 Paperdesk 设置。
function grainLesson(output, now, duration, ship) {
    const until = now + duration * MIN;
    if (ship && today(until) !== today(now)) {
        return null;
    }
    const flour = output.flour.filter((at) => at > now && at <= until).length;
    const eggs = output.flock && !output.flock.ready && output.flock.done <= until ? output.flock.eggs : 0;
    return flour || eggs ? {flour, eggs} : null;
}
