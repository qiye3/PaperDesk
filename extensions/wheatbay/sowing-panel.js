// 种子铺只挂一张有缺口的配货笺。已选的组合优先，没有选单时才采用留货委托。
function seedShopOrder(now) {
    const draft = packingDraft(now);
    let quote = packingQuote(draft, now);
    if (!quote.stops.length) {
        const pinned = [...quote.village, ...quote.harbor].filter((row) => row.held);
        if (!pinned.length) {
            return null;
        }
        draft.keys.push(...pinned.map((row) => row.key));
        quote = packingQuote(draft, now);
    }
    const needs = seedNeeds(pickupPlan(quote, now));
    return needs.length ? {draft, needs, names: quote.stops.map((row) => row.name)} : null;
}

function seedShopLink() {
    const order = seedShopOrder(farmNow());
    if (!order) {
        return '';
    }
    const title = order.names.length === 1 ? order.names[0] : order.names.length + ' 张订单';
    return `<button data-op="sowOrder" class="sow-link">
        <span><b>${title}</b><small>${inv(order.needs)}</small></span>按单补种 ›</button>`;
}

function openShopOrder() {
    const now = farmNow();
    const order = seedShopOrder(now);
    if (!order || $('#list')?.dataset.day !== String(today(now))) {
        openPanel('seed');
        return;
    }
    farm.waybill = order.draft;
    save();
    openPacking(now);
    pickupAction('pickup/sow', now);
}

function sowingCell(n, batch, choices, network) {
    const cell = item(n);
    const seed = batch.seeds.find((row) => row.n === n);
    const richer = batch.feed.some((row) => row.n === n);
    const owner = bedAt(n);
    const free = sowable(n, choices.borrow);
    const sketch = !cell && farm.gardenDraft?.[n];
    const built = sketch || cell;
    const water = batch.waterPlots.includes(n);
    const classes = ['sow-cell'];
    if (free) {
        classes.push('free');
    }
    if (seed || richer || water) {
        classes.push('planned');
    }
    if (sketch) {
        classes.push('sketch');
    }
    if (choices.anchor === n) {
        classes.push('anchor');
    }
    const icon = seed ? ico(seed.id) : cell?.crop ? ico(cell.id)
        : gardenTools.includes(built?.b) ? gardenIcon(built.b, built.style ?? 0)
        : built?.b === 0 || built?.b === canalId ? ico('water')
        : built?.b === 8 ? ico('seed') : built?.b === 1 ? ico(7) : built?.b === pastureId ? ico(6) : '';
    const state = sketch ? '庭院草图' : seed ? '补种' + cropNames[seed.id] : tileLabel(n, network);
    const flag = owner < 0 ? '' : `<span class="sow-flag" style="background:${bedFlags[owner].color}"></span>`;
    const detail = [cellName(n), bedFlags[owner]?.name, state, richer && '堆肥增收一份',
        seed?.rotate && '轮作', seed?.nectar && '近蜂箱', water && '浇水', free && '从这格开始种'];
    const label = detail.filter(Boolean).join(' · ');
    const where = `grid-column:${n % 16}; grid-row:${(n >> 4) - 3}`;
    const inside = icon + flag + (richer ? '<em>+1</em>' : '');
    return free
        ? `<button data-op="pickup/spot/${n}" class="${classes.join(' ')}" style="${where}"
            aria-label="${label}" title="${label}">${inside}</button>`
        : `<div class="${classes.join(' ')}" style="${where}" title="${label}">${inside}</div>`;
}

function sowingBoard(batch, choices, now) {
    const headings = Array.from('CDEFGHIJKLMN', (letter, i) =>
        `<small style="grid-column:${i + 2};grid-row:1">${letter}</small>`,
    ).join('');
    const rows = Array.from({length: farm.level ? 5 : 4}, (_, i) =>
        `<small style="grid-column:1;grid-row:${i + 2}">${i + 6}</small>`,
    ).join('');
    const network = waterNetwork();
    const tiles = fields.filter(canUse).map((n) => sowingCell(n, batch, choices, network)).join('');
    const rotation = batch.seeds.filter((seed) => seed.rotate).length;
    const nectar = batch.seeds.filter((seed) => seed.nectar).length;
    const irrigated = batch.seeds.filter((seed) => seed.auto).length;
    const hints = [rotation && '轮作 ' + rotation, irrigated && '自动供水 ' + irrigated, nectar && '近蜂箱 ' + nectar];
    const label = choices.anchor == null ? '点空地选起点' : '从 ' + cellName(choices.anchor) + ' 起种';
    const caption = batch.seeds.length ? label : batch.feed.length ? '原地施肥' : batch.space ? '' : '暂无可用空地';
    return `<div class="sow-board">${sowingLandscape(now)}
        <div class="sow-grid">${headings}${rows}${tiles}</div>
        <div class="sow-location"><b>${caption}</b><span>${hints.filter(Boolean).join(' · ')}</span>
            ${choices.anchor == null ? '' : btn('pickup/auto', '自动选地')}</div>
        </div>`;
}

function sowingCrop([id, need], plan, choices, batch, now) {
    const on = choices.ids.includes(id);
    const quantity = batch.seeds.filter((row) => row.id === id).length;
    const used = batch.feed.filter((row) => row.id === id).length;
    const extra = quantity && used ? ' · ' : '';
    const allocation = (quantity ? '种 ' + quantity + ' 格' : '') + extra + (used ? '堆肥 ' + used : '');
    const gap = batch.missing.find(([product]) => id === product)?.[1];
    const at = sowingFinish(plan, batch, id, now);
    const estimate = at == null ? '还有田待浇水' : timeOfDay(at, now) + ' 左右可收';
    const note = gap ? '仍缺 ' + gap + ' 份' : `<span data-sow-at="${id}">${estimate}</span>`;
    const cost = quantity * seedPrice[id];
    return `<button class="sow-crop" data-op="pickup/crop/${id}" aria-pressed="${on}">
        ${sowingPacket(id)}<span><b>${cropNames[id]} · 补 ${need} 份</b>
        <small>${on ? allocation || (batch.space ? '金币不足' : '空地不够') : '暂不补种'}</small></span>
        <span>${on ? money(cost) + `<small class="${gap ? 'low' : ''}">${note}</small>` : ''}</span>
    </button>`;
}

function sowingGift(plan, possible, now) {
    const letter = readPost().find((stamp) => stamp.endsWith('/calc'));
    if (!letter && claimedToday('calc', now)) {
        return '';
    }
    if (!letter && plan.ship && today(now + desk.calcMinutes * MIN) !== today(now)) {
        return '';
    }
    if (possible.feed.length <= farm.fert && !letter) {
        return '';
    }
    const action = letter ? btn('claim/' + letter, '拆开') : btn('desk/calc', '计算速练 · ' + desk.calcMinutes + ' 分钟');
    return `<div class="delivery-mail">${ico('compost')}磨坊回礼 · 堆肥 × 2${action}</div>`;
}

function sowingControls(plan, choices, batch, now) {
    const rows = seedNeeds(plan).map((entry) => sowingCrop(entry, plan, choices, batch, now)).join('');
    const canBorrow = fields.some((n) => bedAt(n) >= 0 && canUse(n) && !farm.gardenDraft?.[n] &&
        (!item(n) || item(n).crop));
    const possible = sowingPlan(plan, {...choices, enrich: true}, now, farm.fert + 2);
    const saved = batch.feed.reduce((sum, row) => sum + seedPrice[row.id], 0);
    const gain = saved ? ' · 省 ' + saved + ' 枚' : '';
    const compost = !possible.feed.length ? '' : `<button data-op="pickup/enrich" aria-pressed="${choices.enrich}" ${farm.fert ? '' : 'disabled'}>
        ${choices.enrich ? '✓ ' : ''}用堆肥${gain}</button>`;
    const borrow = canBorrow ? `<button data-op="pickup/borrow" aria-pressed="${choices.borrow}">
        ${choices.borrow ? '✓ ' : ''}借用田旗区</button>` : '';
    return `<div class="sow-packets">${rows}</div>
        <div class="sow-options">${compost}${borrow}</div>${sowingGift(plan, possible, now)}`;
}

function sowingStatus(plan, choices, batch, now) {
    if (!choices.ids.length) {
        return '选择种子袋';
    }
    if (plan.ship && choices.ids.some((id) => {
        const at = sowingFinish(plan, batch, id, now);
        return at != null && today(at) !== today(now);
    })) {
        return '预计明天成熟，码头零点换单';
    }
    if (batch.missing.length) {
        return batch.space ? '金币不足' : '这批还差空地';
    }
    return packingEstimate.stops.map((row) => row.name).join(' · ');
}

function sowingFooter(batch) {
    const cost = money(farm.coins) + (batch.cost ? ' → ' + money(farm.coins - batch.cost) : '');
    const feed = ico('compost') + farm.fert + (batch.feed.length ? ' → ' + (farm.fert - batch.feed.length) : '');
    const water = batch.waterPlots.length ? '并浇水' : '';
    const work = batch.seeds.length ? '播种 ' + batch.seeds.length + ' 格' : '施肥 ' + batch.feed.length + ' 格';
    const ok = batch.seeds.length || batch.feed.length;
    const action = btn('pickup/plant', ok ? work + water : '确认补种', 'positive', !ok);
    return `<div class="cart-actions"><b class="sow-cost">${cost}<span>${feed}</span></b>
        ${btn('pickup/return', '回收货图')}${action}</div>`;
}

function showSowing(now, message = '') {
    const dialog = $('#packing');
    const active = document.activeElement?.dataset.op;
    const scroll = dialog.querySelector('.sow-right')?.scrollTop || 0;
    packingEstimate = packingQuote(packing, now);
    const plan = pickupPlan(packingEstimate, now);
    pickup.plan = plan;
    const choices = sowingChoices(plan, pickup.sowing);
    const batch = sowingPlan(plan, choices, now);
    pickup.sowing = choices;
    pickup.batch = batch;
    pickup.minute = Math.floor(now / MIN);
    pickup.light = light(now);
    const status = message || sowingStatus(plan, choices, batch, now);
    dialog.innerHTML = `<div class="cart-head"><strong>按单补种</strong><span class="sow-status">${status}</span>
        <button data-op="pack/close" aria-label="关闭">×</button></div>
        <div class="sow-columns">
            <section>${sowingBoard(batch, choices, now)}</section>
            <section class="sow-right">${sowingControls(plan, choices, batch, now)}</section>
        </div>${sowingFooter(batch)}`;
    dialog.querySelector('.sow-right').scrollTop = scroll;
    if (active) {
        dialog.querySelector(`[data-op="${active}"]`)?.focus({preventScroll: true});
    }
}

function sowingAction(action, key, now) {
    const options = pickup.sowing;
    if (action === 'return') {
        delete pickup.sowing;
        showPickup(now);
        return;
    }
    if (action === 'plant') {
        if (!commitSowing(packing, packingEstimate, pickup.plan, options, pickup.batch, now)) {
            showSowing(now, '田地有变化，已更新');
            return;
        }
        pickup = {focus: null, before: undo.at(-1), undoLabel: '撤销补种'};
        paintAll();
        showPickup(now);
        return;
    }
    if (action === 'crop') {
        const id = Number(key);
        const index = options.ids.indexOf(id);
        if (index < 0) {
            options.ids.push(id);
        } else {
            options.ids.splice(index, 1);
        }
    } else if (action === 'spot') {
        options.anchor = options.anchor === Number(key) ? null : Number(key);
    } else if (action === 'auto') {
        options.anchor = null;
    } else if (action === 'enrich' || action === 'borrow') {
        options[action] = !options[action];
    }
    showSowing(now);
}

function refreshSowing(now) {
    const quote = packingQuote(packing, now);
    const plan = pickupPlan(quote, now);
    const current = sowingPlan(plan, pickup.sowing, now);
    if (JSON.stringify(current) !== JSON.stringify(pickup.batch)) {
        const button = $('#packing [data-op="pickup/plant"]');
        if (button) {
            button.dataset.op = 'pickup/update';
            button.textContent = '更新补种方案';
            button.disabled = false;
        }
    } else {
        packingEstimate = quote;
        pickup.plan = plan;
    }
}

function refreshSowingClock(now) {
    const minute = Math.floor(now / MIN);
    if (pickup.minute === minute || $('#packing [data-op="pickup/update"]')) {
        return;
    }
    pickup.minute = minute;
    const {plan, sowing, batch} = pickup;
    document.querySelectorAll('#packing [data-sow-at]').forEach((element) => {
        const at = sowingFinish(plan, batch, Number(element.dataset.sowAt), now);
        const text = at == null ? '还有田待浇水' : timeOfDay(at, now) + ' 左右可收';
        if (text !== element.textContent) {
            element.textContent = text;
        }
    });
    if (pickup.light !== light(now)) {
        pickup.light = light(now);
        $('#packing .sow-sky').outerHTML = sowingLandscape(now);
    }
    $('#packing .sow-status').textContent = sowingStatus(plan, sowing, batch, now);
    if (plan.ship && today(now + desk.calcMinutes * MIN) !== today(now)) {
        $('#packing [data-op="desk/calc"]')?.closest('.delivery-mail')?.remove();
    }
}
