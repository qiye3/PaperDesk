// 小车只收已到点的一批。预览与入仓共用同一份采收规则，不在离线期间模拟多轮收获。
function cartSources(now) {
    const groups = new Map();
    function source(key, name) {
        if (!groups.has(key)) {
            groups.set(key, {key, name, plots: [], amounts: [], drops: 0, compost: 0});
        }
        return groups.get(key);
    }
    for (const n of producingPlots()) {
        const c = item(n);
        if (due(c) > now) {
            continue;
        }
        const owner = bedAt(n);
        let row;
        if (onDeck(n)) {
            row = source('flowers', '灯塔花圃');
        } else if (c.b === 2) {
            row = source('orchard', '果园');
        } else if (owner < 0) {
            row = source('field', farm.beds.some((bed) => bed.plots.length) ? '其他田地' : '田地');
        } else {
            row = source('bed' + owner, bedFlags[owner].name);
        }
        const {id, amount, nectar} = cropYield(n);
        row.plots.push(n);
        row.amounts[id] = (row.amounts[id] || 0) + amount;
        row.drops += nectar;
    }
    const eggs = nest(now);
    if (eggs?.ready) {
        const row = source('coop', '鸡舍');
        row.amounts[6] = eggs.eggs;
        row.compost = eggs.compost;
    }
    for (const job of farm.jobs) {
        if (job.done <= now) {
            const row = source('mill', '风车工坊');
            const id = crafts[job.i][1];
            row.amounts[id] = (row.amounts[id] || 0) + 1;
        }
    }
    const order = [...bedFlags.map((_, i) => 'bed' + i), 'field', 'flowers', 'orchard', 'coop', 'mill'];
    return [...groups.values()].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}

function cartGoods(amounts) {
    return amounts.flatMap((qty, id) => qty ? [[id, qty]] : []);
}

function cartPlan(rows, selected) {
    const loads = rows.filter((row) => selected.has(row.key));
    const amounts = farm.stock.map(() => 0);
    let drops = 0;
    let compost = 0;
    for (const row of loads) {
        row.amounts.forEach((qty, id) => amounts[id] += qty);
        drops += row.drops;
        compost += row.compost;
    }
    amounts[7] += Math.floor((farm.nectar + drops) / nectarPerJar);
    return {loads, goods: cartGoods(amounts), amounts, drops, compost, nectar: (farm.nectar + drops) % nectarPerJar};
}

function unloadCart(estimate, now) {
    const selected = new Set(estimate.loads.map((row) => row.key));
    const current = cartPlan(cartSources(now), selected);
    // 只核对勾选的来源。打开清单后新出炉的一批也需玩家确认。
    if (!current.loads.length || JSON.stringify(current) !== JSON.stringify(estimate)) {
        return false;
    }
    remember();
    for (const row of current.loads) {
        if (row.key === 'coop') {
            collectNest(now, false);
        } else if (row.key === 'mill') {
            collectReady(now, false);
        } else {
            row.plots.forEach((n) => gatherAt(n, now));
        }
    }
    const names = current.goods.map(([id, amount]) => cropNames[id] + ' +' + amount);
    if (current.compost) {
        names.push('堆肥 +' + current.compost);
    }
    track('小车入仓 · ' + names.join('　'));
    save();
    return true;
}

// 货单逐笔试算，玩家选定去向后仍在原委托或码头页面交付。
function cartOffers(plan, now) {
    function offer(name, goods, coins, held, tier = null) {
        const missing = goods.flatMap(([id, count]) => {
            const gap = count - farm.stock[id] - plan.amounts[id];
            return gap > 0 ? [[id, gap]] : [];
        });
        return {name, goods, coins, held, tier, missing, stored: have(goods)};
    }
    const list = farm.orders.map((id, index) => {
        const [name, goods] = sheets[id];
        return {...offer(name, goods, orderValue(goods), id === farm.pinned), index};
    });
    if (!shipment(now)) {
        const route = routeFor(now);
        const options = route.loads.map((goods, tier) => {
            const held = farm.hold?.day === today(now) && farm.hold.tier === tier;
            return offer(route.name, goods, cargoPrice(goods, false, now), held, tier);
        });
        const ready = options.filter((candidate) => !candidate.missing.length);
        const best = ready.sort((a, b) => b.coins - a.coins)[0];
        list.push(options.find((entry) => entry.held) ?? best ?? options[0]);
    }
    return list.sort((a, b) => Number(b.held) - Number(a.held) ||
        Number(!b.missing.length) - Number(!a.missing.length) || b.coins - a.coins);
}

function cartValue(goods, now) {
    return goods.reduce((sum, [id, qty]) => sum + price(id, now) * qty, 0);
}

function cartQuestions(now) {
    const goods = cartPractice;
    const [first, count] = goods[0];
    const unit = price(first, now);
    const total = cartValue(goods, now);
    const cost = structures[0][1];
    const extra = Math.abs(total - cost);
    const rows = goods.map(([id, qty]) => cropNames[id] + ' ' + qty + ' 份，每份 ' + price(id, now) + ' 枚');
    const formula = goods.map(([id, qty]) => qty + ' × ' + price(id, now));
    const name = cropNames[first];
    const keep = Math.ceil(count / 3);
    return [
        [
            `车上的${name}有 ${count} 份，每份 ${unit} 枚。都卖给集市能收入多少？`,
            count * unit, `${count} × ${unit}`, {title: '单品收入', product: first, unit: '枚'},
        ],
        [
            `其中 ${keep} 份${name}留下自用。剩下的仍按每份 ${unit} 枚出售，能卖多少？`,
            (count - keep) * unit, `(${count} − ${keep}) × ${unit}`, {title: '留货', product: first, unit: '枚'},
        ],
        [
            `取车上的${rows.join('，')}。这些货的总价与一台 ${cost} 枚的喷灌器相差多少？`,
            extra, `|${formula.join(' + ')} − ${cost}|`, {title: '添置农具', product: first, unit: '枚'},
        ],
    ];
}
