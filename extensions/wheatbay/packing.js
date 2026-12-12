// 配货笺只记委托编号和停靠日期。码头换单或村民换货后不能把新单静默装上车。
function packingOptions(now) {
    const day = today(now);
    const held = farm.hold?.day === day ? farm.hold.tier : null;
    const village = farm.orders.map((id, index) => {
        const [name, goods] = sheets[id];
        return {key: 'v' + id, index, name, goods, base: orderValue(goods, false), held: farm.pinned === id};
    });
    const port = routeFor(now);
    const harbor = shipment(now) ? [] : port.loads.map((goods, tier) => ({
        key: 'd' + tier, tier, name: port.name, goods, base: cargoPrice(goods, false, now),
        held: held === tier, locked: held != null && held !== tier,
    }));
    const keep = [
        {key: 'feed', name: '喂鸡', goods: rations[0].cost, op: 'coopPanel'},
        {key: 'flour', name: '磨面', goods: crafts[0][2], op: 'gear'},
    ];
    const next = projects[farm.level];
    if (next) {
        keep.push({key: 'build' + farm.level, name: next[0], goods: next[2], op: 'farm'});
    }
    return {day, village, harbor, keep};
}

function packingDraft(now, saved = farm.waybill) {
    const {day, village, harbor, keep} = packingOptions(now);
    const marked = (row) => saved?.keys?.includes(row.key);
    const dock = harbor.find((row) => row.held) ??
        harbor.find((row) => saved?.day === day && row.tier === saved.tier) ?? harbor[0];
    const keys = [...village, ...keep].filter(marked).map((row) => row.key);
    if (dock && saved?.day === day && marked(dock)) {
        keys.push(dock.key);
    }
    return {day, keys, tier: dock?.tier ?? 0};
}

function packingQuote(draft, now) {
    const {day, village, harbor, keep} = packingOptions(now);
    const rows = [...village, ...harbor];
    const chosen = (row) => draft.keys.includes(row.key);
    const stops = rows.filter(chosen);
    const kept = [...rows.filter((row) => row.held && !chosen(row)), ...keep.filter(chosen)];
    const amounts = (list) => {
        const total = farm.stock.map(() => 0);
        for (const row of list) {
            for (const [id, count] of row.goods) {
                total[id] += count;
            }
        }
        return total;
    };
    const reserve = amounts(kept);
    const goods = cartGoods(amounts(stops));
    const remaining = farm.stock.slice();
    const gaps = [];
    for (const [id, count] of goods) {
        remaining[id] -= count;
        if (remaining[id] < reserve[id]) {
            gaps.push([id, reserve[id] - remaining[id]]);
        }
    }
    // 每张顺风车票只用一次，大单优先。交付顺序仍沿用村民的原顺序。
    const ranked = stops.slice().sort((a, b) => b.base - a.base);
    const express = ranked.slice(0, availableTickets());
    for (const row of stops) {
        row.bonus = express.includes(row) ? rideBonus(row.base) : 0;
    }
    const coins = stops.reduce((sum, row) => sum + row.base + row.bonus, 0);
    const margin = coins - cartValue(goods, now);
    const fert = stops.filter((row) => row.tier == null).length;
    const valid = day === draft.day && draft.keys.length === stops.length + keep.filter(chosen).length &&
        stops.every((row) => !row.locked && (row.tier == null || row.tier === draft.tier));
    const ready = valid && stops.length > 0 && !gaps.length;
    return {day, village, harbor, keep, stops, kept, reserve, goods, remaining, gaps, coins, margin, fert, ready};
}

// 三张村民委托和至多一张货单，共 32 种选法。比较同批货物在集市直售后的差额。
function suggestPacking(draft, now) {
    const {village, harbor, keep} = packingOptions(now);
    const saved = keep.map((row) => row.key).filter((key) => draft.keys.includes(key));
    let best = {...draft, keys: saved};
    let lead = {margin: 0, coins: 0};
    for (let mask = 0; mask < 2 ** village.length; mask++) {
        const selected = village.filter((row, i) => mask & (1 << i)).map((row) => row.key);
        for (const dock of [null, ...harbor.filter((row) => !row.locked)]) {
            const keys = saved.concat(selected, dock ? [dock.key] : []);
            const next = {...draft, keys, tier: dock?.tier ?? draft.tier};
            const quote = packingQuote(next, now);
            if (quote.ready && (quote.margin > lead.margin ||
                (quote.margin === lead.margin && quote.coins > lead.coins))) {
                best = next;
                lead = quote;
            }
        }
    }
    return best;
}

function dispatchPacking(draft, quote, now) {
    // 同步核对整单，全部通过后再扣货。中途不落盘，也不会用新一轮报价替换旧报价。
    const current = packingQuote(draft, now);
    if (!current.ready || JSON.stringify(current) !== JSON.stringify(quote)) {
        return false;
    }
    for (const stop of current.stops) {
        if (stop.tier == null) {
            takeOrder(stop.index, stop.bonus > 0, true);
        } else {
            sendCargo(current.day, stop.tier, stop.bonus > 0, now, true);
        }
    }
    rideReceipt(current.stops, now);
    delete farm.waybill;
    undo = [];
    save();
    return true;
}

function packingQuestions(quote) {
    const [id, count] = quote.goods.find(([product]) => quote.reserve[product]) ?? quote.goods[0];
    const product = cropNames[id];
    const kept = quote.reserve[id];
    const largest = quote.stops.reduce((a, b) => a.base >= b.base ? a : b);
    const base = quote.stops.reduce((sum, row) => sum + row.base, 0);
    const market = quote.coins - quote.margin;
    const bonus = Math.ceil(largest.base / 2);
    const stock = farm.stock[id];
    const left = stock - kept - count;
    return [
        [
            `仓里有 ${stock} 份${product}，留下 ${kept} 份，送出 ${count} 份。${left < 0 ? '还差' : '还可用'}几份？`,
            Math.abs(left), `|${stock} − ${kept} − ${count}|`, {title: '仓库点货', product: id, unit: '份'},
        ],
        [
            `「${largest.name}」原价 ${largest.base} 枚，顺风车加价 50%，向上取整。多得几枚？`,
            bonus, `⌈${largest.base} ÷ 2⌉`, {title: '搭车加价', product: largest.goods[0][0], unit: '枚'},
        ],
        [
            `全单原价 ${base} 枚，只用一张顺风车票，多得 ${bonus} 枚。和集市直卖 ${market} 枚相差多少？`,
            Math.abs(base + bonus - market), `|${base} + ${bonus} − ${market}|`,
            {title: '两地比价', product: id, unit: '枚'},
        ],
    ];
}
