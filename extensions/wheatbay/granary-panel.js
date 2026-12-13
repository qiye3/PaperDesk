let granary;

function openGranary(now, visit) {
    closePanel();
    focusClear();
    const dialog = $('#granary');
    const output = grainOutput(now);
    const started = output.flour.length > 0 || (output.flock && !output.flock.ready);
    const choice = visit?.choice && grainPlan(visit.choice, now) ? visit.choice : grainChoice(now);
    granary = {choice, skiff: visit?.skiff, running: Boolean(visit?.running ?? started), training: visit?.kind};
    renderGranary(now);
    dialog.onclose = () => {
        if (!dialog.open) {
            granary = null;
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

function millingNow(now) {
    return farm.jobs.some((job) => job.start <= now && (job.i === 0 ? job.done : ovenAt(job)) > now);
}

function grainPicture(now, plan, output, running) {
    const {ready, flock, eggs} = output;
    const working = millingNow(now);
    const yard = granaryLandscape(now, running ? {meal: -1} : plan, working, flock && !flock.ready);
    const pile = (zone, count, type, action, label) => {
        const goods = grainStack(count, type);
        if (running) {
            return `<span class="grain-pile">${goods}</span>`;
        }
        return `<button class="grain-pile" data-place="${zone}" data-op="grain/${action}"
            title="${label}" aria-label="${label}">${goods}</button>`;
    };
    const mill = pile('mill', running ? ready : plan.bags * millCost, running ? 'flour' : 'grain', 'more', '加磨一袋');
    const barn = pile('barn', running ? farm.stock[1] : plan.left, 'grain', 'clear', '全部留仓');
    const hens = pile('yard', running ? eggs : plan.wheat - plan.bags * millCost, running ? 'egg' : 'grain',
        plan.feeding ? 'skip' : 'feed/0', plan.feeding ? '收回饲料' : '分一把麦粒');
    return `<div class="grain-scene">${yard}${mill}${barn}${hens}</div>`;
}

function grainPortions(plan, output, now) {
    const {bags, meal, feeding, demand, milling, eggsAt} = plan;
    const busy = output.flock && !output.flock.ready;
    const more = bags < freeSlots(now);
    const step = (op, icon, label, disabled) => `<button data-op="grain/${op}" aria-label="${label}"
        ${disabled ? 'disabled' : ''}>${icon}</button>`;
    const mill = bags ? `小麦 ${bags * millCost} 份 · ${timeOfDay(milling.at(-1).done, now)} 磨好` :
        more ? `每袋用 ${millCost} 份小麦` : '南北窗已排满';
    const reserve = demand.reserve[1];
    const room = plan.left - reserve;
    const kept = reserve ? `订单和自用需 ${reserve} 份` : '小麦共 ' + farm.stock[1] + ' 份';
    const left = room < 0 ? `<span class="low">差 ${-room} 份</span>` : `留仓 ${plan.left} 份`;
    const food = busy ? `${timeOfDay(output.flock.done, now)} 收蛋` :
        feeding ? `${timeOfDay(eggsAt, now)} 收蛋 ${feeding.eggs} 枚` + (feeding.compost ? ' · 堆肥 +' + feeding.compost : '') :
            (output.eggs ? '有 ' + output.eggs + ' 枚蛋可取' : '鸡舍歇一歇');
    const last = pasture() == null ? 0 : rations.length - 1;
    const selected = busy ? '已喂食' : meal < 0 ? '暂不喂' : rations[meal].name;
    return `<div class="grain-portions">
        <div><div class="grain-step">${step('less', '−', '少磨一袋', !bags)}
        面粉 ${bags} 袋${step('more', '＋', '加磨一袋', !more)}</div><small>${mill}</small></div>
        <div><div class="grain-step">${left}</div><small>${kept}</small></div>
        <div><div class="grain-step">${step('feed/' + (meal - 1), '−', '换较轻的饲料', busy || meal < 0)}
        ${selected}${step('feed/' + (meal + 1), '＋', '增加饲料', busy || meal === last)}</div>
        <small>${food}</small></div>
    </div>`;
}

function grainSummary(plan, harvest, now) {
    const {used, short, demand, feeding, bags, late} = plan;
    const gap = short.find(([id]) => id === 1)?.[1];
    const stamp = readPost().find((s) => s.endsWith('/practice'));
    const letter = grainReturn() || (gap && stamp);
    const fill = gap ? grainRefill(harvest, now) : '';
    const lesson = !letter && gap && gap <= 2 && short.length === 1 && !claimedToday('practice', now)
        ? btn('desk/practice', '做道新题 · 小麦 +2') : '';
    const cut = short.length ? `<b class="low">还差 ${inv(short)}</b>` : '';
    const needs = [demand.flour && '面粉 ' + demand.flour + ' 袋', demand.eggs && '鸡蛋 ' + demand.eggs + ' 枚']
        .filter(Boolean).join('、');
    const order = needs ? (demand.baking ? '配货和烘焙还需 ' : '配货还需 ') + needs : '';
    const forecast = price(8, now) * bags + price(6, now) * (feeding?.eggs ?? 0);
    const margin = forecast - cartValue(used, now);
    const value = margin < 0 ? '直接卖原料多得 ' : '按今日价多卖 ';
    const trade = short.length || !used.length ? '' : `<b>${value}${money(Math.abs(margin))}</b>`;
    const use = used.length ? `<span>用去 ${inv(used)}</span>` : '全部留仓';
    const notice = late ? '码头零点换单，这批要等到明天' : order;
    return `<div class="grain-note">${use}${cut}${trade}${fill}${lesson}
        ${notice ? '<small>' + notice + '</small>' : ''}</div>` + (letter ? grainMail(letter) : '');
}

function grainRefill(harvest, now) {
    if (harvest.amount) {
        return btn('grain/gather', '收麦 ' + harvest.amount + ' 份');
    }
    const wheat = fields.map(item).filter((c) => c?.crop && c.id === 1);
    const next = Math.min(...wheat.map(due));
    if (Number.isFinite(next)) {
        return '<small>' + harvestTime(Math.ceil(next / 1000) * 1000, now) + ' 有新麦</small>';
    }
    return wheat.length ? btn('grain/water', '去浇水') : btn('grain/sow', '去种小麦');
}

function grainReturn() {
    const kind = granary.training;
    return kind && readPost().findLast((stamp) => stamp.endsWith('/' + kind));
}

function grainMail(stamp) {
    const kind = stamp.split('/')[1];
    return `<div class="grain-note mail">${ico('orders')}<b>${parcels[kind][0]}</b>
        ${rewardLabel(kind)}${btn('claim/' + stamp, '拆开')}</div>`;
}

function grainWait(output, now, demand) {
    const {flour, ready, flock, eggs} = output;
    const times = new Map();
    for (const at of flour.slice(ready)) {
        times.set(at, (times.get(at) ?? 0) + 1);
    }
    const mill = Array.from(times, ([at, qty]) => timeOfDay(at, now) + ' 出 ' + qty + ' 袋').join('　');
    const food = flock && !eggs ? timeOfDay(flock.done, now) + ' 收蛋 ' + flock.eggs + ' 枚' : '';
    const portion = (name, qty, unit, later, empty) =>
        `<div><b>${qty ? name + '可取 ' + qty + unit : later ? name : empty}</b>
        <small>${later}</small></div>`;
    const pantry = `<div class="grain-portions">
        ${portion('面粉', ready, ' 袋', mill, '磨坊歇工')}
        <div><b>小麦 ${farm.stock[1]} 份</b><small>面粉 ${farm.stock[8]} 袋 · 鸡蛋 ${farm.stock[6]} 枚</small></div>
        ${portion('鸡蛋', eggs, ' 枚', eggs && output.compost ? '堆肥 +' + output.compost : food,
            '鸡舍歇息')}
    </div>`;
    const letter = grainReturn();
    if (letter) {
        return pantry + grainMail(letter);
    }
    const lessons = ['calc', 'rush'].map((kind) => {
        const time = kind === 'calc' ? desk.calcMinutes : desk.rushMinutes;
        const due = grainLesson(output, now, time, demand.ship);
        if (!due || !suggestStudy(kind, now)) {
            return '';
        }
        const grade = kind === 'rush' && desk.autoGrade ? ' · AI 批改' : '';
        const goods = [due.flour && '面粉 ' + due.flour + ' 袋', due.eggs && '鸡蛋 ' + due.eggs + ' 枚'];
        return btn('desk/' + kind, `<b>${parcels[kind][1]} · ${time} 分钟${grade}</b>
            <span>预计新出 ${goods.filter(Boolean).join('、')}</span>`);
    }).join('');
    return pantry + (lessons ? `<div class="grain-lessons">${lessons}</div>` : '');
}

function renderGranary(now, notice = '') {
    const dialog = $('#granary');
    const active = dialog.contains(document.activeElement) ? document.activeElement.dataset.op : null;
    const output = grainOutput(now);
    Object.assign(granary, {output, minute: Math.floor(now / MIN), working: millingNow(now), free: freeSlots(now)});
    dialog.innerHTML = granary.skiff ? renderSkiff(now, notice) : grainBody(output, now, notice);
    if (!granary.skiff && !granary.running) {
        bindGrainDrag(dialog.querySelector('.grain-scene'));
    }
    // 同一只时钟同时照看麦船和谷仓。还剩完整一场练习的那一秒就显示入口。
    const batch = granary.skiff ? granary.load : granary.running ? output : null;
    const times = batch ? batch.flour.concat(batch.flock?.done ?? []) : [];
    granary.nextLesson = Math.min(...times.flatMap((at) =>
        [at - desk.calcMinutes * MIN, at - desk.rushMinutes * MIN]).filter((at) => at > now));
    if (dialog.open) {
        armWall();
    }
    if (active) {
        dialog.querySelector(`[data-op="${active}"]:not(:disabled)`)?.focus({preventScroll: true});
    }
}

function grainBody(output, now, notice) {
    const {running} = granary;
    let plan = grainPlan(granary.choice, now);
    if (!plan) {
        granary.choice = grainChoice(now);
        plan = grainPlan(granary.choice, now);
    }
    const harvest = grainHarvest(plan, now);
    Object.assign(granary, {plan, harvest});
    const body = running ? grainWait(output, now, plan.demand) :
        grainPortions(plan, output, now) + grainSummary(plan, harvest, now);
    const available = output.ready || output.eggs;
    const take = available ? btn('grain/take', '取现货', running ? 'positive' : '') : '';
    const label = plan.collect ? '收蛋 ' + plan.collect + ' 枚再开工' : '开工';
    const title = notice || (running ? '等候与取货' : '分麦子');
    const clock = `<time>${clockText(now)}</time>`;
    const primary = running ? btn('grain/plan', '接着分麦') + take :
        take + btn('grain/start', label, 'positive', !plan.ok);
    const reset = plan.demand.flour || plan.demand.eggs ? '按单分麦' : '推荐分法';
    const other = output.flour.length || (output.flock && !output.flock.ready)
        ? btn('grain/wait', '看进度') : btn('grain/clear', '全留仓');
    const change = running ? '' : other + btn('grain/reset', reset);
    const boat = skiffReady(now) ? '麦船取货' : '阿栗的麦船';
    const tools = btn('skiff/open', boat) + btn('grain/pack', '配货桌') + (farm.level >= 2 ? btn('grain/bake', '去烘焙') : btn('grain/gear', '工坊'));
    return `<div class="cart-head"><strong>风车谷仓</strong>${clock}
        <span role="status">${title}</span><button data-op="grain/close" aria-label="关闭">×</button></div>
        ${grainPicture(now, plan, output, running)}${body}
        <div class="cart-actions">${tools}<b></b>${change}${primary}</div>`;
}

function refreshGranary(now) {
    if (!granary || granary.dragging) {
        return;
    }
    if (now >= granary.nextLesson || Math.floor(now / MIN) !== granary.minute ||
        granary.working !== millingNow(now) || granary.free !== freeSlots(now) ||
        JSON.stringify(grainOutput(now)) !== JSON.stringify(granary.output) ||
        JSON.stringify(granary.skiff ? skiffHarvest(now) : grainHarvest(granary.plan, now)) !== JSON.stringify(granary.harvest)) {
        renderGranary(now);
    }
}

function grainAction(op) {
    const dialog = $('#granary');
    const now = farmNow();
    if (op === 'skiff/open' && !dialog.open) {
        openGranary(now, {skiff: {}});
        return;
    }
    if (op === 'grain/open') {
        openGranary(now);
        return;
    }
    if (!dialog.open) {
        return;
    }
    if (op.startsWith('skiff/')) {
        skiffAction(op, now);
        return;
    }
    if (op.startsWith('desk/')) {
        goStudy(op.slice(5), 'grain');
        return;
    }
    const [, action, value] = op.split('/');
    const links = {bake: 'bake/open', gear: 'gear', pack: 'pack/open', sow: 's1', water: 'water'};
    if (action === 'close' || links[action]) {
        dialog.close();
        if (links[action]) {
            handleAction(links[action]);
        }
        return;
    }
    const {plan, choice, output, harvest} = granary;
    let notice = '';
    if (op.startsWith('claim/')) {
        collectPost(op.slice(6), false);
        granary.training = null;
        notice = '已拆开 · ' + rewardLabel(value);
    } else if (action === 'take') {
        const before = farm.stock.slice();
        if (takeGrain(output, now)) {
            notice = gainLabel(before) + (output.compost ? '　堆肥 +' + output.compost : '');
            if (!farm.jobs.some((job) => job.i === 0) && !farm.coop && granary.running) {
                granary.running = false;
                granary.choice = grainChoice(now);
            }
            paintAll();
        } else {
            notice = '现货已更新';
        }
    } else if (action === 'plan' || action === 'wait') {
        granary.running = action === 'wait';
        if (!granary.running && !granary.resume) {
            granary.choice = grainChoice(now);
        }
        granary.resume = granary.running;
    } else if (action === 'start') {
        if (!granary.running && startGrain(plan, now)) {
            notice = '已分麦 ' + plan.wheat + ' 份';
            granary.running = true;
            granary.resume = false;
            granary.choice = {bags: 0, meal: -1};
            paintAll();
        } else {
            notice = '农时有变，请再确认';
        }
    } else if (action === 'gather') {
        if (gatherGrain(plan, harvest, now)) {
            notice = '收麦 +' + harvest.amount;
            paintAll(true);
        } else {
            notice = '收成已更新';
        }
    } else {
        const options = {
            clear: {bags: 0, meal: -1}, less: {...choice, bags: choice.bags - 1},
            more: {...choice, bags: choice.bags + 1}, skip: {...choice, meal: -1},
            feed: {...choice, meal: Number(value)},
        };
        const next = action === 'reset' ? grainChoice(now) : options[action];
        if (next && grainPlan(next, now)) {
            granary.choice = next;
        } else {
            notice = action === 'more' ? '两扇窗都排满了' : '这餐还没吃完';
        }
    }
    renderGranary(now, notice);
}

// 只在图内拖动，释放时修改预览。所有操作也有可聚焦的按钮。
function bindGrainDrag(scene) {
    let source;
    let ghost;
    const zone = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-place]');
    scene.onpointerdown = (e) => {
        if (!e.isPrimary || e.button !== 0) {
            return;
        }
        const pile = e.target.closest('[data-place]');
        if (!pile?.childElementCount) {
            return;
        }
        source = {name: pile.dataset.place, x: e.clientX, y: e.clientY};
        granary.dragging = true;
        pile.setPointerCapture(e.pointerId);
    };
    scene.onpointermove = (e) => {
        if (!source || !e.isPrimary) {
            return;
        }
        if (!ghost) {
            if (Math.hypot(e.clientX - source.x, e.clientY - source.y) < 7) {
                return;
            }
            ghost = document.createElement('span');
            ghost.className = 'grain-ghost';
            ghost.innerHTML = grainSack();
            scene.append(ghost);
        }
        ghost.style.transform = `translate(${e.clientX - 21}px, ${e.clientY - 28}px)`;
        const target = zone(e);
        scene.querySelectorAll('[data-place]').forEach((node) => node.classList.toggle('over', node === target));
    };
    scene.onpointerup = scene.onpointercancel = (e) => {
        if (!source || !e.isPrimary || !granary) {
            return;
        }
        const from = source.name;
        source = null;
        granary.dragging = false;
        if (!ghost) {
            return;
        }
        const to = e.type === 'pointerup' ? zone(e)?.dataset.place : null;
        const action = { 'barn:mill': 'more', 'barn:yard': 'feed/0', 'mill:barn': 'less', 'yard:barn': 'skip' };
        const key = action[from + ':' + to];
        if (key) {
            grainAction('grain/' + key);
        } else {
            renderGranary(farmNow());
        }
    };
}
