let bakery;

function openBakery(now, visit = {}) {
    if (farm.level < 2) {
        openPanel('farm');
        return;
    }
    closePanel();
    focusClear();
    const dialog = $('#bakery');
    const demand = kitchenDemand(now);
    const requested = bakingRecipes.includes(visit.recipe);
    const recipe = requested ? visit.recipe :
        bakingRecipes.find((i) => bakingNeed(i, demand, now)) ?? 1;
    const running = visit.running ?? (!requested && bakedGoods().length > 0);
    bakery = {recipe, method: visit.method, running, training: visit.kind};
    renderBakery(now);
    dialog.onclose = () => {
        if (!dialog.open) {
            bakery = null;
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

function pastryMenu(demand, now) {
    return '<div class="pastry-menu">' + bakingRecipes.map((recipe) => {
        const [name, product] = crafts[recipe];
        const need = bakingNeed(recipe, demand, now);
        const stock = need ? '订单还缺 ' + need + ' 份' : '仓里 ' + farm.stock[product] + ' 份';
        return `<button data-op="bake/recipe/${recipe}" aria-pressed="${recipe === bakery.recipe}">
            ${pastryIcon(recipe)}<b>${name}</b><small>${stock}</small></button>`;
    }).join('') + '</div>';
}

function bakeMethod(plan) {
    const {method, cost, short, opening, duration, margin, tandem, mill, blocked} = plan;
    const flour = cost.some(([id]) => id === 8);
    const name = tandem ? '双窗合磨' : !mill ? '用现成面粉' : flour ? '加磨一袋' : '单窗现磨';
    const label = !opening ? '工位已满' : blocked ? '需两扇空窗' : short.length ?
        '缺' + short.map(([id, qty]) => cropNames[id] + ' ' + qty).join('、') : '';
    const diff = margin < 0 ? '少卖 ' : '多卖 ';
    return `<button data-op="bake/method/${method}" aria-pressed="${method === bakery.method}">
        <b>${name}<span>${duration} 分</span></b>
        <span class="bake-cost">${inv(cost)}</span>
        <small class="${label ? 'short' : ''}">${label || '比直售' + diff + Math.abs(margin) + ' 枚'}</small>
    </button>`;
}

function bakingMail(gap) {
    const kind = bakery.training || (gap ? 'practice' : null);
    return kind && readPost().findLast((stamp) => stamp.endsWith('/' + kind));
}

function supplyHint(now) {
    const {supplies} = bakery;
    if (!supplies || supplies.load.goods.length) {
        return '';
    }
    const {next, dry, missing} = supplies;
    if (next) {
        return '<small>' + timeOfDay(next.at, now) + ' 可取' + cropNames[next.id] + '</small>';
    }
    if (dry.length) {
        return btn('bake/water', '去浇水');
    }
    const id = missing[0]?.[0];
    if (id === 4 || id === 1) {
        return btn('bake/plant/' + id, '去种' + cropNames[id], '', farm.coins < seedPrice[id]);
    }
    return btn('bake/grain', id === 6 ? '去喂鸡' : '去磨面');
}

function bakingNote(plan, now) {
    const {opening, short, kept, blocked, done, prep, late, tandem} = plan;
    const gap = short.find(([id]) => id === 1)?.[1];
    const letter = bakingMail(gap);
    const lesson = gap && gap <= 2 && short.length === 1 && !letter && opening && !blocked &&
        !claimedToday('practice', now) ? btn('desk/practice', '做道新题 · 小麦 +2') : '';
    const hold = kept.length ? '<span>已留 ' + inv(kept) + '</span>' : '';
    const bake = opening && (prep || opening.start > now) ?
        timeOfDay(opening.start + prep * MIN, now) + ' 入炉' : '立即入炉';
    const other = opening && benchState(1 - opening.bench, now);
    const spare = other && other.free && other.start === now;
    const when = tandem ? bake + ' · 北窗空出' : spare ? bake + ' · 北窗可接单' : bake;
    const schedule = !opening ? '请先去工坊取货' : blocked ? '两扇窗空闲时可以合磨' :
        `${benches[opening.bench]} · ${when}　→　${timeOfDay(done, now)} 出炉`;
    const reason = short.length ? '<b class="low">还差 ' + inv(short) + '</b>' + lesson :
        late ? '<small>赶不上今天的船</small>' : '';
    const label = short.length && !blocked ? '备齐后约 ' + plan.duration + ' 分' : schedule;
    return `<div class="grain-note">${hold}<b>${label}</b>${reason}</div>` + (letter ? grainMail(letter) : '');
}

function bakeProgress(job, now) {
    const stage = bakingStage(job, now);
    const [name] = crafts[job.i];
    const status = {
        queued: timeOfDay(job.start, now) + ' 开工',
        mill: '现磨中',
        together: '双窗合磨',
        oven: '烘烤中',
        ready: '可取',
    };
    const fill = Math.min(100, Math.max(0, 100 * (now - job.start) / (job.done - job.start)));
    const grind = 100 * (ovenAt(job) - job.start) / (job.done - job.start);
    const next = now < ovenAt(job) && grind > 0 ? timeOfDay(ovenAt(job), now) + ' 入炉　' : '';
    const timing = stage === 'ready' ? '' : next + timeOfDay(job.done, now) + ' 出炉';
    return `<div class="oven-row ${stage}">${pastryIcon(job.i)}<b>${name}</b><span>${benches[job.bench]}</span>
        <strong>${status[stage]}</strong>
        <div class="oven-progress" aria-hidden="true"><i style="width:${fill}%"></i>
            ${grind ? '<em style="left:' + grind + '%"></em>' : ''}</div>
        <time>${timing}</time></div>`;
}

function bakingWait(jobs, demand, now) {
    const rows = jobs.map((job) => bakeProgress(job, now)).join('');
    const rack = '<div class="oven-rack">' + rows + '</div>';
    const letter = bakingMail() || readPost().findLast((s) => s.endsWith('/rush') || s.endsWith('/calc'));
    if (letter) {
        return rack + grainMail(letter);
    }
    const lesson = bakingLesson(jobs[0], now, demand);
    if (!lesson || bakery.studied) {
        return rack;
    }
    const {kind, minutes, stage, left} = lesson;
    const progress = stage === 'ready' ? '预计正好出炉' : stage === 'oven' ? '预计还要烤 ' + left + ' 分' :
        '预计离出炉还剩 ' + left + ' 分';
    const grade = kind === 'rush' && desk.autoGrade ? ' · AI 批改' : '';
    return rack + `<div class="grain-lessons">${btn('desk/' + kind,
        `<b>${parcels[kind][1]} · ${minutes} 分钟${grade}</b><span>练完${progress}</span>`)}</div>`;
}

function bakingKey(now) {
    return [Math.floor(now / MIN), productionState(now), nest(now)?.ready].join('/');
}

function renderBakery(now, notice = '') {
    const dialog = $('#bakery');
    const focus = dialog.contains(document.activeElement) ? document.activeElement.dataset.op : null;
    const demand = kitchenDemand(now);
    const plans = bakingPlans(bakery.recipe, now, demand);
    const plan = plans[bakery.method] ?? preferBaking(plans);
    const jobs = bakedGoods();
    const ready = jobs.filter((job) => job.done <= now);
    const running = bakery.running && jobs.length > 0;
    const supplies = running ? null : bakingSupplies(plan, now);
    Object.assign(bakery, {running, plan, ready, supplies, method: plan.method, key: bakingKey(now)});
    const stock = [1, 8, 6, 4].map((id) => [id, farm.stock[id]]);
    const delivery = demand.deliver.find((row) => row.goods.some(([id]) => bakeryRecipe(id) != null));
    const pack = delivery ? btn('bake/pack', delivery.name + ' · 去配货 ›', 'bake-delivery') : btn('bake/pack', '配货桌');
    const title = notice || (running ? '烤炉与晾架' : '<span>仓里 ' + inv(stock) + '</span>');
    const menu = running ? bakingWait(jobs, demand, now) : pastryMenu(demand, now) +
        '<div class="bake-methods">' + plans.map(bakeMethod).join('') + '</div>' + bakingNote(plan, now);
    const bring = supplies?.load.goods.length ? btn('bake/bring', '取 ' + inv(supplies.load.goods)) : '';
    const rack = jobs.length ? btn('bake/wait', ready.length ? '出炉 × ' + ready.length : '看进度') : '';
    const take = ready.length ? btn('bake/take', '收下点心 × ' + ready.length, 'positive') : '';
    const label = plan.opening?.start > now ? '加入排队' : '开工';
    const primary = running ? btn('bake/plan', '再烤一炉') + take :
        bring + rack + btn('bake/start', label, 'positive', !plan.ok);
    dialog.innerHTML = `<div class="cart-head"><strong>海风烘焙坊</strong><time>${clockText(now)}</time>
        <span role="status">${title}</span><button data-op="bake/close" aria-label="关闭">×</button></div>
        <div class="bake-scene">${bakingKitchen(now, plan, jobs, running)}
            ${ready.length ? `<button class="take-pastry" aria-label="收下晾架上的点心" title="收下晾架上的点心" data-op="bake/take"></button>` : ''}
        </div>${menu}
        <div class="cart-actions">${btn('bake/grain', '谷仓')}${btn('bake/gear', '工坊')}
        ${pack}<b></b>${primary}</div>`;
    if (focus) {
        dialog.querySelector(`[data-op="${focus}"]:not(:disabled)`)?.focus({preventScroll: true});
    }
}

function refreshBakery(now) {
    if (bakery.key !== bakingKey(now) || (bakery.supplies?.next?.at ?? Infinity) <= now) {
        renderBakery(now);
    }
}

function bakeryAction(op) {
    const dialog = $('#bakery');
    const now = farmNow();
    const [, action, value] = op.split('/');
    if (op.startsWith('bake/open')) {
        openBakery(now, {recipe: Number(value)});
        return;
    }
    if (!dialog.open) {
        return;
    }
    if (op.startsWith('desk/')) {
        goStudy(action, 'bakery');
        return;
    }
    const links = {grain: 'grain/open', gear: 'gear', pack: 'pack/open', water: 'water', plant: 's' + Number(value)};
    if (action === 'close' || links[action]) {
        dialog.close();
        if (links[action]) {
            handleAction(links[action]);
        }
        return;
    }
    const {plan, supplies, ready} = bakery;
    let notice = '';
    if (op.startsWith('claim/')) {
        collectPost(op.slice(6), false);
        bakery.studied = value === 'calc' || value === 'rush';
        bakery.training = null;
        notice = '已拆开 · ' + rewardLabel(value);
    } else if (action === 'recipe' && bakingRecipes.includes(Number(value))) {
        bakery.recipe = Number(value);
        bakery.method = null;
    } else if (action === 'method') {
        bakery.method = Number(value);
    } else if (action === 'wait' || action === 'plan') {
        bakery.running = action === 'wait';
        if (!bakery.running) {
            bakery.method = null;
        }
    } else if (action === 'start') {
        if (!bakery.running && startBaking(plan, now)) {
            bakery.running = true;
            paintAll();
        } else {
            notice = '农时已变，请再确认';
        }
    } else if (action === 'take' || action === 'bring') {
        const before = farm.stock.slice();
        if (action === 'take' ? takeBaking(ready, now) : bringIngredients(plan, supplies, now)) {
            const extra = action === 'bring' ? supplies?.load.compost : 0;
            notice = gainLabel(before) + (extra ? '　堆肥 +' + extra : '');
            if (action === 'take') {
                bakery.method = null;
            }
            paintAll();
        } else {
            notice = '现货有变，请再确认';
        }
    }
    renderBakery(now, notice);
}
