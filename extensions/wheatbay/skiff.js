// 同一批小麦可直接卖、送村单或交给谷仓。现钱和未取货的估价分别计算。
const skiffId = 218;
const skiffRoutes = ['卖原麦', '开磨', '喂鸡', '磨面和喂鸡'];

// 船旗只在对应的第一笔实际成交后缝上。换篷布没有花费，旧存档从原来的黄篷开始。
const skiffCloth = [
    {name: '麦穗旗', color: '#d38a24', stripe: '#f5a32b'},
    {name: '风磨旗', color: '#287590', stripe: '#4094b7'},
    {name: '小鸡旗', color: '#b45a70', stripe: '#ed8b98'},
    {name: '信封旗', color: '#308169', stripe: '#41aa89'},
];

function stitchFlag(index) {
    farm.skiffFlags ??= [];
    if (!farm.skiffFlags.includes(index)) {
        farm.skiffFlags.push(index);
    }
}

function skiffStripe() {
    return skiffCloth[farm.skiffColor ?? 0].stripe;
}

function dressSkiff(index) {
    if (!skiffCloth[index] || !farm.skiffFlags?.includes(index)) {
        return false;
    }
    remember();
    farm.skiffColor = farm.skiffColor === index ? 0 : index;
    save();
    return true;
}

function skiffStock(now, choice) {
    const demand = grainDemand(now);
    const clear = !farm.level && !demand.keys.includes('build0') ? projects[0][2].find(([id]) => id === 1)[1] : 0;
    const reserve = demand.reserve[1] + (choice.hold === false ? 0 : clear);
    const free = Math.max(0, farm.stock[1] - reserve);
    const amount = Number.isInteger(choice.amount) ? Math.max(0, Math.min(free, choice.amount)) : free;
    const offer = packingOptions(now).village.find((row) => row.goods.length === 1 &&
        row.goods[0][0] === 1 && !demand.keys.includes(row.key));
    const bill = choice.order ? offer : null;
    const send = bill?.goods[0][1] ?? 0;
    const ticket = Boolean(send && choice.ticket && availableTickets());
    const bonus = ticket ? rideBonus(bill.base) : 0;
    return {demand, clear, reserve, free, amount, offer, send, ticket, bonus};
}

function skiffSales(goods, demand, savedEggs = 0) {
    const kept = [];
    const sell = [];
    for (const [id, count] of goods) {
        const stock = farm.stock[id] + (id === 6 ? savedEggs : 0);
        const hold = Math.min(count, Math.max(0, demand.reserve[id] - stock));
        if (hold) {
            kept.push([id, hold]);
        }
        if (count > hold) {
            sell.push([id, count - hold]);
        }
    }
    return {kept, sell};
}

function skiffRoute(info, mode, now) {
    const {demand, send, offer, amount, bonus} = info;
    const meal = mode >= 2 ? 0 : -1;
    const rest = amount - send - (meal === 0 ? rations[0].cost[0][1] : 0);
    const bags = mode % 2 ? Math.min(freeSlots(now), Math.floor(rest / millCost)) : 0;
    if (rest < 0 || (mode % 2 && !bags)) {
        return null;
    }
    const plan = grainPlan({bags, meal}, now, demand);
    if (!plan || (mode && !plan.ok)) {
        return null;
    }
    const raw = rest - bags * millCost;
    const cash = price(1, now) * raw + (send ? offer.base + bonus : 0);
    const goods = [[8, bags], [6, plan.feeding?.eggs ?? 0]].filter(([, q]) => q);
    const {kept, sell} = skiffSales(goods, demand, plan.collect);
    const later = cartValue(sell, now);
    const end = Math.max(plan.eggsAt ?? 0, plan.milling.at(-1)?.done ?? 0);
    return {mode, plan, raw, cash, goods, kept, sell, later, total: cash + later, end};
}

function skiffQuote(choice, now) {
    const info = skiffStock(now, choice);
    const routes = skiffRoutes.map((_, i) => skiffRoute(info, i, now));
    const picked = Number.isInteger(choice.mode) ? routes[choice.mode] ?? routes[0] : routes[0];
    const gap = Math.max(0, info.reserve + (info.send || 1) - farm.stock[1]);
    const ok = Boolean(picked && info.amount && (!choice.order || info.send));
    // 码头换单、车票或工位变化时重新报价。相对开工时刻随现实时间滚动。
    const version = JSON.stringify([info, farm.level, farm.coins, availableTickets(), picked?.plan.version,
        picked?.mode, picked?.cash, picked?.later, picked?.end && today(picked.end)]);
    return {...info, choice: {...choice}, routes, picked, gap, ok, version};
}

function sendSkiff(quote, now) {
    if (!quote?.ok || skiffBusy()) {
        return false;
    }
    const fresh = skiffQuote(quote.choice, now);
    if (!fresh.ok || fresh.version !== quote.version) {
        return false;
    }
    const {picked, send, offer, ticket, bonus} = fresh;
    const {raw, mode, plan} = picked;
    // 谷仓先核实原料与工位。送单和直售仅分配扣完麦粉、饲料和留货之后的余量。
    if (mode && !startGrain(plan, now, true)) {
        return false;
    }
    if (send) {
        takeOrder(offer.index, ticket, true);
        rideReceipt([{...offer, bonus}], now);
        stitchFlag(3);
    }
    if (raw) {
        const income = raw * price(1, now);
        farm.stock[1] -= raw;
        farm.coins += income;
        stitchFlag(0);
        track('阿栗收麦 ' + raw + ' 份 · +' + income + ' 枚金币');
    }
    undo = [];
    save();
    return true;
}

// 只在真实工位和鸡舍上标记这一趟。照常从小车取货或撤销排队后，船上就不再有这批货。
function skiffBusy() {
    return farm.jobs.some((job) => job.skiff) || Boolean(farm.coop?.skiff);
}

function skiffReady(now) {
    return farm.jobs.some((job) => job.skiff && job.done <= now) ||
        Boolean(farm.coop?.skiff && farm.coop.done <= now);
}

function skiffLoad(now) {
    const flour = farm.jobs.filter((job) => job.skiff).map((job) => job.done).sort((a, b) => a - b);
    const flock = farm.coop?.skiff ? nest(now) : null;
    const ready = flour.filter((at) => at <= now).length;
    const eggs = flock?.ready ? flock.eggs : 0;
    const goods = [[8, ready], [6, eggs]].filter(([, q]) => q);
    const demand = grainDemand(now);
    const {kept, sell} = skiffSales(goods, demand);
    const cash = cartValue(sell, now);
    return {day: demand.day, flour, ready, flock, eggs, goods, kept, sell, cash};
}

function unloadSkiff(load, trade, now) {
    if (!load?.goods.length || (trade && !load.sell.length) ||
        JSON.stringify(load) !== JSON.stringify(skiffLoad(now))) {
        return false;
    }
    farm.jobs = farm.jobs.filter((job) => !job.skiff || job.done > now);
    farm.stock[8] += load.ready;
    if (load.eggs) {
        collectNest(now, false);
    }
    if (trade) {
        pay(load.sell);
        farm.coins += load.cash;
        for (const [id] of load.sell) {
            stitchFlag(id === 8 ? 1 : 2);
        }
    }
    const store = (trade ? load.kept : load.goods).map(([id, q]) => cropNames[id] + ' × ' + q);
    const receipt = trade ? ['卖出 +' + load.cash + ' 枚金币'] : [];
    if (store.length) {
        receipt.push('入仓 ' + store.join('、'));
    }
    track('麦船到货 · ' + receipt.join(' · '));
    undo = [];
    save();
    return true;
}

function skiffHarvest(now) {
    return grainHarvest({short: [[1, Infinity]]}, now);
}

function collectSkiffWheat(harvest, now) {
    if (!harvest?.amount || JSON.stringify(harvest) !== JSON.stringify(skiffHarvest(now))) {
        return false;
    }
    collectGrain(harvest, now);
    return true;
}
