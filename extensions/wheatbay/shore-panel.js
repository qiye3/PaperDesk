let shore;

function shoreEntry() {
    const crops = shoreCrops(farmNow());
    const label = farm.shoreDraft ? '继续种植图' : !farm.level ? '溪畔田垄 · 开垦八格田' :
        crops.ripe.length ? '可收 ' + crops.ripe.length + ' 格' : '溪畔田垄 · E10 至 L10';
    return `<button class="garden-entry shore-entry" data-op="shore/open">
        <svg aria-hidden="true" viewBox="-72 -120 144 124">${strawKeeper(false)}</svg>
        <span><b>南岸菜园</b><small>${label}</small></span><strong>›</strong></button>`;
}

function openShore(now, visit) {
    closePanel();
    focusClear();
    const dialog = $('#shore');
    const saved = visit || farm.shoreDraft;
    const brush = shoreSeed(saved?.brush) ? saved.brush : 0;
    const picks = !farm.level && !saved ? shorePattern('mix', brush) : shoreDraft(saved?.picks);
    shore = {picks, brush, box: saved?.box ?? Boolean(farm.timber), training: visit?.kind};
    renderShore(now);
    dialog.onclose = () => {
        if (!dialog.open) {
            shore = null;
            dialog.replaceChildren();
            if (landscapePending) {
                if (document.hidden) {
                    previous = '';
                } else {
                    paintAll();
                }
            }
        }
    };
    dialog.showModal();
}

function shoreTile(n, i, now) {
    const name = cellName(n);
    const c = item(n);
    const owned = bedAt(n);
    const managed = owned >= 0;
    const mark = managed ? bedFlags[owned].name : farm.gardenDraft?.[n] ? '庭院草图' : '';
    const planned = shore.picks[i];
    let face = '';
    let title = name;
    let op = '';
    let state = '';
    let label = '';
    if (mark || c?.b != null) {
        label = mark || structures[c.b][0];
        face = c?.crop ? shoreBox(c.id, Math.floor(growth(c) * 8), false) :
            shoreStructure(n, owned);
        state = 'protected';
        op = managed ? 'bed/' + owned : mark ? 'garden' : 'cell/' + n;
    } else if (c?.crop) {
        const at = due(c);
        const ready = at <= now;
        state = ready ? 'ripe' : c.at == null ? 'dry' : 'growing';
        label = ready ? '收' + cropNames[c.id] : c.at == null ? '浇水' : timeOfDay(at, now);
        title += ' · ' + cropNames[c.id];
        op = ready ? 'take/' + n : c.at == null ? 'water/' + n : 'inspect/' + n;
        face = shoreBox(c.id, Math.floor(growth(c) * 8), false);
    } else {
        state = planned == null ? 'bare' : 'planned';
        op = 'plot/' + i;
        face = shoreBox(planned, 8, planned != null);
        label = planned == null ? name : cropNames[planned];
        title += ' · ' + (planned == null ? '空地' : '拟种' + label);
    }
    if (planned == null && label !== name) {
        title += ' · ' + label;
    }
    const seed = state === 'growing' && growth(c) < 0.375 ? ico(c.id) : '';
    const stamp = state === 'growing' && seed ? clockText(due(c)) : label;
    return `<button class="shore-tile ${state}" data-op="shore/${op}" data-index="${i}"
        aria-label="${title}" title="${title}">${face}<span>${seed}${stamp}</span></button>`;
}

function shoreSeeds() {
    const types = minutes.map((_, id) => seedEnvelope(id, id === shore.brush, 'shore')).join('');
    const fill = btn('shore/fill', '铺满' + cropNames[shore.brush]);
    const clear = btn('shore/clear', farm.level ? '清空草图' : '只开垦');
    return `<div class="shore-palette">
        <div class="seed-packets">${types}</div>
        <div class="shore-patterns">${fill}${btn('shore/mix', '麦菜各半')}${btn('shore/flowers', '海边花田')}${clear}</div>
    </div>`;
}

function shoreQuote(plan, now) {
    const {opening, useBox, total, seeds, base, cost, returnValue, left} = plan;
    const discount = opening && farm.timber ? `<button data-op="shore/box" aria-pressed="${useBox}">
        ${useBox ? '✓ ' : ''}建材箱 −40</button>` : '';
    const clearing = opening ? '开垦 ' + money(base) : '';
    const seed = seeds.length ? '种子 ' + money(cost) : '';
    const next = Math.min(...seeds.map((row) => row.time));
    const first = seeds.length ? timeOfDay(now + next, now) + ' 起可收 · ' : '';
    const profit = seeds.length ? '首茬估价 ' + money(returnValue) : '';
    const balance = left >= 0 ? '余 ' + money(left) : '<strong class="low">差 ' + money(-left) + '</strong>';
    const fit = total > farm.coins && farm.coins >= base && seeds.length ? btn('shore/fit', '按余额少种') : '';
    return `<div class="shore-estimate">${clearing}${discount}${seed}${balance}${fit}<i></i>${first}${profit}</div>`;
}

function shoreSupplies(plan, now) {
    const {goods, kept, missing, load, supply} = plan.materials;
    if (!goods.length || !missing.length) {
        return '';
    }
    const reserve = kept.length ? '<span>已留 ' + inv(kept) + '</span>' : '';
    const gap = '<b class="low">还差 ' + inv(missing) + '</b>';
    if (load.goods.length) {
        return `<div class="grain-note">${reserve}${gap}${btn('shore/bring', '从田里收 ' + inv(load.goods))}</div>`;
    }
    const next = supply.stops[0];
    const hint = next ? timeOfDay(next.at, now) + ' 可收' + cropNames[next.id] :
        supply.dry.length ? btn('shore/toWater', '去浇水') : btn('shore/sow/' + missing[0][0], '去种' + cropNames[missing[0][0]]);
    return `<div class="grain-note">${reserve}${gap}${hint}${kept.length ? btn('shore/pack', '调留货') : ''}</div>`;
}

function shoreWait(now) {
    const {crops, plan, training} = shore;
    const building = plan.opening && !farm.timber;
    const stamp = readPost().findLast((key) => training ? key.endsWith('/' + training) :
        building ? key.endsWith('/mock') : !plan.opening && /\/(calc|rush)$/.test(key));
    if (stamp) {
        return grainMail(stamp);
    }
    if (plan.materials.missing.length) {
        return '';
    }
    if (plan.left < 0) {
        const sale = plan.sale;
        const quick = sale ? btn('shore/sell', '卖 ' + inv([[sale.id, sale.count]]) + ' 得 ' + money(sale.income)) :
            btn('shore/market', '去集市');
        const mock = building && plan.left >= -40 && suggestStudy('mock', now) ?
            btn('desk/mock', '选模拟卷 · 建材箱省 40') : '';
        return `<div class="grain-note">${quick}${mock}</div>`;
    }
    const lesson = !shore.studied && !plan.opening && !plan.seeds.length && shoreLesson(crops, now);
    if (!lesson) {
        return '';
    }
    const {kind, minutes, count, wait} = lesson;
    const forecast = count ? '预计成熟 ' + count + ' 格' : '预计还要等 ' + wait + ' 分';
    const grade = kind === 'rush' && desk.autoGrade ? ' · AI 批改' : '';
    return `<div class="grain-lessons">${btn('desk/' + kind,
        `<b>${parcels[kind][1]} · ${minutes} 分钟${grade}</b><span>练完${forecast}</span>`)}</div>`;
}

function shoreActions(plan, crops) {
    const {goods} = plan.materials;
    const material = plan.opening ? '<b>用 ' + inv(goods) + '</b>' + btn('shore/reserve', '留料赶集') : '';
    const links = plan.opening ? '' : btn('shore/pack', '配货桌') + btn('shore/grain', '谷仓');
    const keep = plan.seeds.length || farm.shoreDraft ? btn('shore/save', '存图') : '';
    const take = crops.ripe.length ? btn('shore/harvest', '收 ' + crops.ripe.length + ' 格', 'positive') : '';
    const wet = crops.dry.length ? btn('shore/wet', '浇 ' + crops.dry.length + ' 格') : '';
    const text = plan.opening ? (plan.seeds.length ? '开垦并播种' : '开垦') : '种下并浇水';
    const plant = plan.seeds.length || plan.opening ?
        btn('shore/plant', text + ' ' + money(plan.total), 'positive', !plan.ok) : '';
    return `<div class="cart-actions">${material || links + '<b></b>'}${keep}${wet}${take}${plant}</div>`;
}

function shoreKey(now) {
    const stages = shorePlots.map((n) => item(n)?.crop ? Math.floor(growth(item(n)) * 8) : '');
    return [Math.floor(now / MIN), ...stages].join('/');
}

function renderShore(now, notice = '') {
    const dialog = $('#shore');
    const active = dialog.contains(document.activeElement) ? document.activeElement.dataset.op : null;
    shore.picks = shoreDraft(shore.picks);
    const plan = shorePlan(shore.picks, shore.box, now);
    const crops = shoreCrops(now);
    const vacant = shorePlots.some(shoreFree);
    const {supply} = plan.materials;
    const refill = supply?.stops.find((row) => !row.ready)?.at ?? Infinity;
    Object.assign(shore, {plan, crops, key: shoreKey(now), refill});
    const eta = crops.ripe.length ? crops.ripe.length + ' 格可收' :
        crops.growing.length ? harvestTime(crops.growing[0].at, now) + ' 起可收' : '';
    const status = notice || (plan.opening ? '溪畔田垄 · 八格' : eta || '溪畔田垄');
    const scene = shorePlots.map((n, i) => shoreTile(n, i, now)).join('');
    const estimate = plan.opening || plan.seeds.length ? shoreQuote(plan, now) : '';
    dialog.innerHTML = `<div class="cart-head"><strong>南岸菜园</strong><time>${clockText(now)}</time>
        ${money(farm.coins)}<span role="status">${status}</span>
        <button data-op="shore/close" aria-label="关闭">×</button></div>
        <div class="shore-scene">${shoreLandscape(now)}<div class="shore-row">${scene}</div></div>
        ${vacant ? shoreSeeds() : ''}${estimate}${shoreSupplies(plan, now)}${shoreWait(now)}
        ${shoreActions(plan, crops)}`;
    if (vacant) {
        bindShoreStroke(dialog.querySelector('.shore-row'));
    }
    if (active) {
        dialog.querySelector(`[data-op="${active}"]:not(:disabled)`)?.focus({preventScroll: true});
    }
}

function refreshShore(now) {
    if (shoreKey(now) !== shore.key || now >= shore.refill) {
        renderShore(now);
    }
}

// 拖过的格子只改草图。跨过已有作物、田旗或建筑时留下它们原来的位置和状态。
function bindShoreStroke(row) {
    row.onpointerdown = (event) => {
        const button = event.target.closest('[data-op^="shore/plot/"]');
        if (!event.isPrimary || event.button !== 0 || !button) {
            return;
        }
        const start = Number(button.dataset.index);
        shore.stroke = {start, end: start, x: event.clientX, moved: false};
        button.setPointerCapture(event.pointerId);
    };
    row.onpointermove = (event) => {
        const stroke = shore?.stroke;
        if (!event.isPrimary || !stroke || Math.abs(event.clientX - stroke.x) < 5 && !stroke.moved) {
            return;
        }
        stroke.moved = true;
        const bounds = row.getBoundingClientRect();
        const i = Math.floor((event.clientX - bounds.left) * shorePlots.length / bounds.width);
        stroke.end = Math.max(0, Math.min(i, shorePlots.length - 1));
        Array.from(row.children).forEach((node, k) => {
            node.classList.toggle('painting', shoreFree(shorePlots[k]) && (k - stroke.start) * (k - stroke.end) <= 0);
        });
    };
    row.onpointerup = row.onpointercancel = (event) => {
        const stroke = shore?.stroke;
        if (!stroke || !event.isPrimary) {
            return;
        }
        shore.stroke = null;
        if (event.type === 'pointercancel') {
            renderShore(farmNow());
        } else if (stroke.moved) {
            const low = Math.min(stroke.start, stroke.end);
            const high = Math.max(stroke.start, stroke.end);
            for (let i = low; i <= high; i++) {
                if (shoreFree(shorePlots[i])) {
                    shore.picks[i] = shore.brush;
                }
            }
            renderShore(farmNow());
        }
    };
}

function rememberShore(travel = false) {
    if (shore.picks.some(shoreSeed) || (travel && !farm.level)) {
        farm.shoreDraft = {picks: shore.picks.slice(), brush: shore.brush, box: shore.box};
    } else {
        delete farm.shoreDraft;
    }
    save();
}

function shoreAction(op) {
    const dialog = $('#shore');
    const now = farmNow();
    if (op === 'shore/open') {
        openShore(now);
        return;
    }
    if (!dialog.open) {
        return;
    }
    const [, action, value] = op.split('/');
    const index = Number(value);
    if (op.startsWith('desk/')) {
        goStudy(action, 'shore');
        return;
    }
    const links = {garden: 'garden/open', reserve: 'market', pack: 'pack/open', grain: 'grain/open', market: 'market', sow: 's' + index, toWater: 'water'};
    if (links[action] || ['close', 'bed', 'cell'].includes(action)) {
        if (action === 'reserve') {
            holdShore(now);
        }
        if (action !== 'close') {
            rememberShore(true);
        }
        dialog.close();
        if (links[action]) {
            handleAction(links[action]);
        } else if (action === 'bed') {
            visitFlag(index);
        } else if (action === 'cell') {
            selected = index;
            openPanel('cell');
        }
        return;
    }
    const {plan, crops, brush, picks} = shore;
    const before = farm.stock.slice();
    let notice = '';
    let planted = [];
    if (op.startsWith('claim/')) {
        collectPost(op.slice(6), false);
        shore.training = null;
        if (value === 'mock') {
            shore.box = true;
        } else {
            shore.studied = true;
        }
        notice = rewardLabel(value);
    } else if (action === 'plot' && shoreFree(shorePlots[index])) {
        picks[index] = picks[index] === brush ? null : brush;
    } else if (action === 'seed' && shoreSeed(index)) {
        shore.brush = index;
    } else if (['mix', 'flowers', 'clear', 'fill'].includes(action)) {
        shore.picks = shorePattern(action, brush);
    } else if (action === 'fit') {
        shore.picks = shoreBudget(picks, farm.coins - plan.base);
    } else if (action === 'box') {
        shore.box = !shore.box;
    } else if (action === 'save') {
        rememberShore();
        notice = farm.shoreDraft ? '种植图已保存' : '种植图已清空';
    } else if (action === 'inspect' && item(index)?.crop) {
        notice = cropNames[item(index).id] + '　' + harvestTime(due(item(index)), now) + ' 成熟';
    } else if (['bring', 'sell', 'plant'].includes(action)) {
        if (settleShore(plan, action, now)) {
            if (action === 'plant') {
                planted = plan.seeds;
                shore.picks = shoreDraft();
                shore.studied = false;
                notice = plan.opening ? '南岸已开垦' : '种下 ' + plan.seeds.length + ' 格';
            } else {
                notice = action === 'sell' ? '卖出余量 · +' + plan.sale.income + ' 枚金币' : gainLabel(before);
            }
            paintAll(!plan.opening || action !== 'plant');
        } else {
            notice = '农时已变，请再确认';
        }
    } else if (['take', 'harvest', 'water', 'wet'].includes(action)) {
        const gather = action === 'take' || action === 'harvest';
        if (tendShore(crops, gather ? 'take' : 'water', now, value == null ? null : index)) {
            notice = gather ? gainLabel(before) : '浇好水了';
            shore.studied = false;
            paintAll(true);
        } else {
            notice = '收成已变，请再确认';
        }
    }
    renderShore(now, notice);
    for (const {n} of planted) {
        dialog.querySelector(`[data-index="${shorePlots.indexOf(n)}"]`)?.classList.add('just-planted');
    }
}
