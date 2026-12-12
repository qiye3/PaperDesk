// 留票只圈住现有车票。新拆的信可以马上使用，跨日、撤销田间操作都不动留票。
function heldTickets() {
    if (!Number.isInteger(farm.ticketHold)) {
        return 0;
    }
    return Math.min(farm.express, Math.max(0, farm.ticketHold));
}

function availableTickets() {
    return farm.express - heldTickets();
}

function adjustTickets(step) {
    const next = heldTickets() + step;
    if (![-1, 1].includes(step) || next < 0 || next > farm.express) {
        return false;
    }
    if (next) {
        farm.ticketHold = next;
    } else {
        delete farm.ticketHold;
    }
    save();
    lens?.refreshTicket?.();
    return true;
}

const rideBonus = (base) => Math.ceil(base / 2);

// 只记最近一次实际用过车票的交付。配货桌在整趟送达后合并成一张回单。
function rideReceipt(stops, now) {
    const rides = stops.filter((row) => row.bonus > 0);
    if (rides.length) {
        farm.lastRide = {
            at: now,
            routes: rides.map(({name, tier, bonus}) => ({
                name: tier == null ? name : name + ' · ' + loadNames[tier], bonus,
            })),
        };
    }
}

function rideOffers(now) {
    const {day, village, harbor} = packingOptions(now);
    const offers = [...village, ...harbor].map((row) => {
        const missing = row.goods.flatMap(([i, n]) => farm.stock[i] < n ? [[i, n - farm.stock[i]]] : []);
        const title = row.tier == null ? row.name : loadNames[row.tier];
        return {...row, title, missing, bonus: rideBonus(row.base)};
    });
    // 比较单独送出一单的加价。仓里已有的粮食若要跨单留用，交给配货桌统筹。
    const ready = offers.filter((row) => !row.missing.length && !row.locked);
    const ranked = (ready.length ? ready : offers.filter((row) => !row.locked)).sort((a, b) => b.base - a.base);
    return {day, offers, best: ranked[0]};
}

function rideQuestions(now) {
    const {offers, best} = rideOffers(now);
    const alternative = offers.filter((row) => row !== best && !row.locked &&
        (row.tier == null || best.tier == null))
        .sort((a, b) => Number(!a.missing.length) - Number(!b.missing.length) || a.base - b.base).at(-1);
    const [id] = best.goods[0];
    const [a, b] = best.base >= alternative.base ? [best, alternative] : [alternative, best];
    const total = a.base + b.base + a.bonus;
    const direct = cartValue(a.goods, now) + cartValue(b.goods, now);
    return [
        [
            `「${best.title}」原价 ${best.base} 枚。顺风车加价一半，零头向上取整。搭车共收几枚？`,
            best.base + best.bonus, `${best.base} + ⌈${best.base} ÷ 2⌉`, {title: '车票估价', product: id, unit: '枚'},
        ],
        [
            `两单原价各 ${a.base} 枚、${b.base} 枚。每单搭车多得一半，向上取整。把唯一的车票给高价单比给低价单多得几枚？`,
            a.bonus - b.bonus, `⌈${a.base} ÷ 2⌉ − ⌈${b.base} ÷ 2⌉`, {title: '车票给谁', product: a.goods[0][0], unit: '枚'},
        ],
        [
            `备齐两单，分别卖 ${a.base} 枚和 ${b.base} 枚，搭车另加 ${a.bonus} 枚。与集市直售 ${direct} 枚相差多少？`,
            Math.abs(total - direct), `|${a.base} + ${b.base} + ${a.bonus} − ${direct}|`,
            {title: '两站合算', product: b.goods[0][0], unit: '枚'},
        ],
    ];
}

// 车站只为当前这单试排收货，不覆盖配货桌上另一趟的选择。
function stationTrips(now) {
    const {day, offers} = rideOffers(now);
    const draft = packingDraft(now);
    const chosen = draft.keys.filter((key) => key.startsWith('v') || key.startsWith('d'));
    const sources = pickupSources(now);
    for (const row of offers) {
        if (row.locked || !row.missing.length || chosen.some((key) => key !== row.key)) {
            continue;
        }
        const plan = {...draft, tier: row.tier ?? draft.tier, keys: [...new Set([...draft.keys, row.key])]};
        const estimate = packingQuote(plan, now);
        const load = pickupPlan(estimate, now, sources);
        if (load.finish != null && !load.late) {
            row.collect = {draft: plan, at: load.finish};
        }
    }
    const feasible = offers.filter((row) => !row.locked && (!row.missing.length || row.collect?.at <= now));
    const best = feasible.sort((a, b) => b.bonus - a.bonus || b.base - a.base)[0];
    return {day, offers, best};
}

function onReturnTrip(offers, now, minutes) {
    const until = now + minutes * MIN;
    return offers.filter((row) => row.collect?.at > now && row.collect.at <= until &&
        (row.tier == null || today(now) === today(until))).sort((a, b) => b.bonus - a.bonus)[0];
}
