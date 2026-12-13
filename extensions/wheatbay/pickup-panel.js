let pickup = null;

function pickupLink(quote, now) {
    const plan = pickupPlan(quote, now);
    const finish = plan.finish;
    let text = '看收货图';
    if (plan.late) {
        text = '跨日 · 看收货图';
    } else if (finish != null) {
        text = finish <= now ? '现在能收齐' : harvestTime(Math.ceil(finish / 1000) * 1000, now) + ' 能收齐';
    }
    return btn('pickup/open', ico('basket') + text + ' ›', 'positive');
}

function pickupList(plan, now, order, keep) {
    const groups = new Map();
    function add(id, name, quantity, state, plot, at) {
        const key = [state, id, name].join('/');
        if (!groups.has(key)) {
            groups.set(key, {id, name, state, count: 0, plots: [], at});
        }
        const row = groups.get(key);
        row.count += quantity;
        if (plot != null) {
            row.plots.push(cellName(plot));
        }
        row.at = at;
    }
    for (const stop of plan.stops) {
        add(stop.id, stop.name, stop.amount, stop.ready ? 'ripe' : 'growing', stop.plot, stop.at);
    }
    for (const n of plan.dry) {
        const {id, amount} = cropYield(n);
        add(id, '田地', amount, 'thirsty', n);
    }
    const rows = [...groups.values()].sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity));
    const visits = rows.map(({id, name, state, count, plots, at}) => {
        const where = [name, plots.join('、')].filter(Boolean).join(' · ');
        const time = state === 'ripe' ? '可收' : state === 'thirsty' ? '待浇水'
            : harvestTime(Math.ceil(at / 1000) * 1000, now) + (plots.length > 1 ? ' 收齐' : '');
        return `<button data-op="pickup/find/${id}" title="单独查看与收取${cropNames[id]}" aria-pressed="${pickup.focus === id}" class="pickup-row">
            <span class="${state}">${ico(id)}</span><span><b>${cropNames[id]} × ${count}</b><small>${where}</small></span>
            <strong>${time}</strong></button>`;
    }).join('');
    const missing = plan.missing.map(([id, count]) => {
        const action = id < minutes.length ? btn('pickup/sow/' + id, '补种')
            : farm.level >= 2 && bakeryRecipe(id) != null ? btn('bake/open/' + bakeryRecipe(id), '去烘焙')
            : id === 6 || id === 8 ? btn('grain/open', '去分麦')
            : crafts.some(([, product]) => product === id) ? btn('gear', '去工坊') : rawSource(id);
        return `<div class="pickup-row"><span>${ico(id)}</span>
            <b>${cropNames[id]}还差 ${count} 份</b>${action}</div>`;
    }).join('');
    const note = groups.size + plan.missing.length <= 4
        ? `<div class="pickup-orders">${ico('orders')}<div>${order}${keep ? '<small>另留给' + keep + '</small>' : ''}</div></div>`
        : '';
    return visits + missing + note;
}

function pickupLessons(plan, now) {
    const lessons = ['calc', 'rush'].map((kind) => {
        const time = kind === 'calc' ? desk.calcMinutes : desk.rushMinutes;
        const timing = pickupTraining(plan, now, time);
        if (!timing) {
            return '';
        }
        const grade = kind === 'rush' && desk.autoGrade ? ' · AI 批改' : '';
        const forecast = timing.enough ? '预计能收齐' : '预计可收' + timing.name;
        return btn('desk/' + kind, `<b>${parcels[kind][1]} · ${time} 分钟</b>
            <small>${forecast}${grade}</small>`);
    }).join('');
    return lessons ? `<div class="pickup-lessons">${lessons}</div>` : '';
}

function pickupLetter() {
    const kind = pickup.training;
    const letter = kind && readPost().find((stamp) => stamp.endsWith('/' + kind));
    if (!letter) {
        return '';
    }
    const gift = kind === 'rush' ? '顺风车 · 交付加价 50%' : '磨坊的回礼 · 堆肥 × 2';
    return `<div class="delivery-mail">${ico('orders')}${gift}${btn('claim/' + letter, '拆开')}</div>`;
}

function pickupHeading(plan, now) {
    if (plan.late) {
        return '这批要等到明天，码头零点换单';
    }
    if (plan.finish == null) {
        return plan.dry.length ? '先给这批作物浇水' : '还要备些原料';
    }
    if (plan.finish <= now) {
        return '现在能收齐';
    }
    return harvestTime(Math.ceil(plan.finish / 1000) * 1000, now) + ' 能收齐';
}

function showPickup(now, notice = '') {
    const dialog = $('#packing');
    const active = document.activeElement?.dataset.op;
    const scroll = dialog.querySelector('.pickup-stops')?.scrollTop || 0;
    packingEstimate = packingQuote(packing, now);
    const plan = pickupPlan(packingEstimate, now);
    pickup.plan = plan;
    const complete = packingEstimate.ready;
    if (!plan.stops.some((row) => row.id === pickup.focus) && !plan.dry.some((n) => item(n).id === pickup.focus)) {
        pickup.focus = null;
    }
    const title = notice || (complete ? '货已备齐' : pickupHeading(plan, now));
    const order = packingEstimate.stops.map((row) => row.name).join('、');
    const keep = packingEstimate.kept.map((row) => row.name).join('、');
    const back = btn('pickup/back', '回配货桌', complete ? 'positive' : '');
    const load = pickupLoad(plan, pickup.focus);
    const scope = pickup.focus == null ? '' : btn('pickup/all', '显示全部');
    const label = pickup.focus == null ? '收好这批' : '只收' + cropNames[pickup.focus];
    const action = load.goods.length ? btn('pickup/take', label, 'positive') : '';
    const water = load.dry.length ? btn('pickup/water', '浇水 ' + load.dry.length + ' 格', action ? '' : 'positive') : '';
    const card = complete ? `<div class="pickup-done">${packingCoast(packingEstimate, now, false)}
        <b>待送 ${packingEstimate.stops.length} 单</b>${order}
        <div>${inv(packingEstimate.goods)}</div>${keep ? '<small>另留给' + keep + '</small>' : ''}</div>` : pickupList(plan, now, order, keep);
    const canUndo = pickup.before && undo.at(-1) === pickup.before;
    const undoButton = canUndo ? btn('pickup/undo', '↶ ' + pickup.undoLabel) : '';
    const taken = pickup.taken && canUndo ? `<div class="pickup-gain">已入仓 ${inv(pickup.taken)}</div>` : '';
    const extra = load.compost ? '<span>堆肥 +' + load.compost + '</span>' : '';
    const summary = load.goods.length ? '可收 ' + inv(load.goods) + extra : '';
    dialog.innerHTML = `<div class="cart-head"><strong>按单收货</strong>${title}
        <button data-op="pack/close" aria-label="关闭">×</button></div>
        <div class="pickup-columns">
            <section>
                ${pickupMap(plan, now, pickup.focus)}
                <div class="pickup-legend">
                    <span class="ripe">可收</span><span class="growing">生长或加工中</span><span class="thirsty">待浇水</span>${scope}
                </div>
                ${taken}${pickupLetter()}<div id="pickup-study">${pickupLessons(plan, now)}</div>
            </section>
            <section class="pickup-stops">${card}</section>
        </div>
        <div class="cart-actions"><b>${summary}</b>${undoButton}${back}${water}${action}</div>`;
    dialog.querySelector('.pickup-stops').scrollTop = scroll;
    if (active) {
        dialog.querySelector(`[data-op="${active}"]`)?.focus({preventScroll: true});
    }
}

function pickupAction(op, now) {
    const [, action, key] = op.split('/');
    if (action === 'sow') {
        pickup ??= {focus: null};
        pickup.sowing = key == null ? {} : {ids: [Number(key)]};
        showSowing(now);
        return;
    }
    if (pickup?.sowing) {
        sowingAction(action, key, now);
        return;
    }
    if (action === 'open') {
        pickup = {focus: null};
    } else if (!pickup) {
        return;
    } else if (action === 'back') {
        pickup = null;
        renderPacking(now);
        return;
    } else if (action === 'all') {
        pickup.focus = null;
    } else if (action === 'find') {
        pickup.focus = pickup.focus === Number(key) ? null : Number(key);
    } else if (action === 'take' || action === 'water') {
        const load = pickupLoad(pickup.plan, pickup.focus);
        if (!runPickup(packing, packingEstimate, pickup.plan, action, now, pickup.focus)) {
            showPickup(now, '收成已更新');
            return;
        }
        pickup.taken = action === 'take' ? load.goods : null;
        pickup.undoLabel = action === 'take' ? '撤销入仓' : '撤销浇水';
        pickup.before = undo.at(-1);
        paintAll();
    } else if (action === 'undo' && pickup.before && undo.at(-1) === pickup.before) {
        farm = JSON.parse(undo.pop());
        pickup.before = null;
        save();
        paintAll();
    }
    showPickup(now);
}

function refreshPacking(now) {
    if (!$('#packing').open || !packingEstimate) {
        return;
    }
    if (packing.day !== today(now)) {
        $('#pickup-study')?.replaceChildren();
        const footer = $('#packing .cart-actions');
        footer.innerHTML = '<b>已过零点，码头换单</b>' + btn('pack/update', '更新今日货单', 'positive');
    } else if (pickup?.sowing) {
        refreshSowing(now);
    } else if (pickup) {
        showPickup(now);
    } else {
        renderPacking(now);
    }
}
