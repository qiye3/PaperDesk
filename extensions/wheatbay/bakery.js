const bakeryId = 216;
const bakingRecipes = [1, 4];
const bakeryRecipe = (product) => bakingRecipes.find((i) => crafts[i][1] === product);

function bakedGoods() {
    return farm.jobs.filter((job) => bakingRecipes.includes(job.i)).sort((a, b) => a.done - b.done);
}

function bakingStage(job, now) {
    if (job.done <= now) {
        return 'ready';
    }
    if (job.start > now) {
        return 'queued';
    }
    if (ovenAt(job) > now) {
        return job.assistUntil > now ? 'together' : 'mill';
    }
    return 'oven';
}

function bakingNeed(recipe, demand, now) {
    const product = crafts[recipe][1];
    return cargoItem(product, demand.need[product], now).short;
}

// 各做法只改变磨几袋粉、占用几扇窗。订单中直接要交的原料先留好，点心自身的原料只扣一次。
function bakingPlans(recipe, now, demand = kitchenDemand(now)) {
    if (!bakingRecipes.includes(recipe) || farm.level < 2) {
        return [];
    }
    const [, product, ingredients, minutes] = crafts[recipe];
    const bags = ingredients.find(([id]) => id === 8)[1];
    const opening = nextOpening(now);
    const need = bakingNeed(recipe, demand, now);
    const ship = demand.stops.some((row) =>
        row.tier != null && row.goods.some(([id]) => id === product));
    const plans = [];
    function add(mill, tandem) {
        const {cost, millingMinutes} = productionPlan(recipe, bags - mill);
        const prep = tandem ? crafts[0][3] : millingMinutes;
        const duration = minutes + prep;
        const start = opening?.start;
        const done = opening ? start + duration * MIN : null;
        const blocked = tandem && benches.some((_, bench) => {
            const state = benchState(bench, now);
            return !state.free || state.start > now;
        });
        const short = cost.flatMap(([id, count]) => {
            const gap = count + demand.need[id] - farm.stock[id];
            return gap > 0 ? [[id, gap]] : [];
        });
        const kept = cost.flatMap(([id]) => demand.need[id] ? [[id, demand.need[id]]] : []);
        const late = Boolean(ship && need && done && today(done) !== demand.day);
        const margin = price(product, now) - cartValue(cost, now);
        const ok = Boolean(opening && !blocked && !short.length);
        const method = plans.length;
        // 立即开工的时间随确认时刻平移。农时跨日、出炉或工位变化时重新报价。
        const version = JSON.stringify([recipe, method, demand, farm.stock, farm.jobs, productionState(now),
            opening?.bench, blocked, late, margin]);
        plans.push({recipe, method, product, cost, kept, short, need, mill, tandem, opening,
            blocked, prep, duration, done, margin, late, ok, version});
    }
    for (let mill = 0; mill <= bags; mill++) {
        add(mill, false);
    }
    if (bags === 2) {
        add(bags, true);
    }
    return plans;
}

function preferBaking(plans) {
    const possible = plans.filter((plan) => !plan.blocked);
    const missing = (plan) => plan.short.reduce((sum, [, count]) => sum + count, 0);
    return possible.sort((a, b) => missing(a) - missing(b) || a.duration - b.duration)[0];
}

function startBaking(plan, now) {
    if (!plan?.ok) {
        return false;
    }
    const current = bakingPlans(plan.recipe, now)[plan.method];
    if (!current?.ok || current.version !== plan.version) {
        return false;
    }
    const {recipe, cost, opening, done, prep, tandem} = current;
    const job = {...opening, i: recipe, cost, done};
    if (tandem) {
        job.assistUntil = opening.start + prep * MIN;
    }
    pay(cost);
    farm.jobs.push(job);
    undo = [];
    track((tandem ? '双窗合磨 · ' : '海风烘焙坊 · ') + crafts[recipe][0] + ' ' + timeOfDay(done, now) + ' 出炉');
    save();
    return true;
}

function takeBaking(ready, now) {
    const current = bakedGoods().filter((job) => job.done <= now);
    if (!current.length || current.length !== ready.length || current.some((job, i) => job !== ready[i])) {
        return false;
    }
    const before = farm.stock.slice();
    for (const job of current) {
        farm.stock[crafts[job.i][1]]++;
    }
    farm.jobs = farm.jobs.filter((job) => !current.includes(job));
    undo = [];
    track('出炉 · ' + gainLabel(before));
    save();
    return true;
}

function bakingSupplies(plan, now) {
    if (!plan.short.length) {
        return null;
    }
    const sources = pickupPlan({gaps: plan.short, stops: []}, now);
    const load = pickupLoad(sources);
    const next = sources.stops.find((stop) => !stop.ready);
    return {load, next, dry: sources.dry, missing: sources.missing};
}

function bringIngredients(plan, expected, now) {
    if (!expected?.load.goods.length) {
        return false;
    }
    const current = bakingPlans(plan.recipe, now)[plan.method];
    if (!current || plan.version !== current.version) {
        return false;
    }
    const supplies = bakingSupplies(current, now);
    if (JSON.stringify(expected) !== JSON.stringify(supplies)) {
        return false;
    }
    const {load} = supplies;
    const before = farm.stock.slice();
    remember();
    takePickupLoad(load, now);
    rememberHarvest(load.stops.filter((row) => row.plot != null).map((row) => row.plot));
    const extra = load.compost ? '　堆肥 +' + load.compost : '';
    track('烘焙备料 · ' + gainLabel(before) + extra);
    save();
    return true;
}

// 等待期间只给一场合适的训练。赶不上轮船换单时，留出交货时间。
function bakingLesson(job, now, demand) {
    if (!job || job.done <= now) {
        return null;
    }
    const shipping = demand.stops.some((row) => row.tier != null &&
        row.goods.some(([id]) => id === crafts[job.i][1]));
    for (const [kind, minutes] of [['rush', desk.rushMinutes], ['calc', desk.calcMinutes]]) {
        const back = now + minutes * MIN;
        if (minutes <= 0 || back > job.done + MIN || claimedToday(kind, now) ||
            (shipping && today(back) !== demand.day)) {
            continue;
        }
        const stage = bakingStage(job, back);
        const left = Math.ceil((job.done - back) / MIN);
        return {kind, minutes, stage, left};
    }
    return null;
}
