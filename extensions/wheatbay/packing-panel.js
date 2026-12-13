let packing;
let packingEstimate;
let packingPractice;

function packingLink() {
    const resume = packingDraft(farmNow()).keys.length > 0;
    return btn('pack/open', ico('basket') + (resume ? '接着配货' : '配货桌') + '<span>合并送货 ›</span>', 'packing-link');
}

function packingRow(row, quote) {
    const {key, goods, name, held, base, bonus} = row;
    const selected = quote.stops.includes(row);
    const lacking = goods.filter(([id, count]) => {
        const required = quote.reserve[id] + (selected || held ? 0 : count);
        return required > quote.remaining[id];
    }).map(([id]) => cropNames[id]);
    const label = lacking.length ? '<small class="low">缺' + lacking.join('、') + '</small>' : '';
    const ticket = bonus ? `<small>顺风车 +${bonus}</small>` : '';
    const pin = held ? '<em>留货</em>' : '';
    return `<button class="packing-row" data-op="pack/pick/${key}" aria-pressed="${selected}">
        <span class="cart-check">${selected ? '✓' : ''}</span>
        <span><b>${pin}${name}</b><span>${inv(goods)}</span></span>
        <span>${money(base + (bonus || 0))}${ticket}${label}</span>
    </button>`;
}

function packingDock(quote) {
    if (!quote.harbor.length) {
        return btn('dock', '今天已发船 · 沿岸邮戳 ›', 'packing-sent');
    }
    const tabs = quote.harbor.map(({tier, locked}) =>
        btn('pack/tier/' + tier, loadNames[tier], tier === packing.tier ? 'positive' : '', locked),
    ).join('');
    const tag = quote.harbor.some((row) => row.held) ? '调整留货' : '看货单';
    return `<div class="packing-title"><b>码头</b>${btn('dock', tag + ' ›')}</div>
        <div class="packing-tabs">${tabs}</div>${packingRow(quote.harbor[packing.tier], quote)}`;
}

// 同一份原料有多个去处时，把缺口画在最后一叠。单次用量由委托和配方限定。
function packingShare(quote) {
    const split = quote.goods.find(([id]) => quote.reserve[id]) ??
        quote.goods.find(([id]) => quote.stops.filter((row) => row.goods.some(([k]) => id === k)).length > 1);
    if (!split) {
        return '';
    }
    const [id, sent] = split;
    const stock = farm.stock[id];
    let available = stock;
    const stack = (label, count) => {
        const icons = Array.from({length: count}, () =>
            `<span class="${available-- > 0 ? '' : 'unfilled'}">${ico(id)}</span>`,
        ).join('');
        return `<span><span class="packing-stack">${icons}</span>${label} ${count}</span>`;
    };
    const keep = quote.reserve[id];
    const grouped = keep ? stack('送出', sent) + stack('留用', keep)
        : quote.stops.filter((row) => row.goods.some(([k]) => k === id)).map((row) => {
            const count = row.goods.find(([k]) => k === id)[1];
            return stack(row.tier == null ? row.name : '码头', count);
        }).join('');
    return `<div class="packing-share"><b>${cropNames[id]} × ${stock}</b>${grouped}</div>`;
}

function packingGapAction(quote, now) {
    if (!quote.gaps.length) {
        return '';
    }
    const plan = pickupPlan(quote, now);
    if (seedNeeds(plan).length) {
        return btn('pickup/sow', '按单补种 ›');
    }
    if (plan.stops.some((row) => row.ready)) {
        return btn('cart/open', '去采收 ›');
    }
    if (!plan.missing.length) {
        return '';
    }
    const [id] = plan.missing[0];
    if (farm.level >= 2 && bakeryRecipe(id) != null) {
        return btn('bake/open/' + bakeryRecipe(id), '去烘焙 ›');
    }
    if (id === 6 || id === 8) {
        return btn('grain/open', '去分麦 ›');
    }
    if (id === 7) {
        return btn('build', '去看蜂箱');
    }
    if (crafts.some(([, output]) => output === id)) {
        return btn('gear', '去工坊');
    }
    return rawSource(id);
}

function packingShelf(quote) {
    const kept = quote.kept.filter((row) => row.held);
    const held = kept.length ? '<small>留给' + kept.map((row) => row.name).join('、') + '</small>' : '';
    const supplies = quote.remaining.map((left, id) => {
        const keep = quote.reserve[id];
        const show = quote.stops.length ? left !== farm.stock[id] : left > 0;
        if (!show && !keep) {
            return '';
        }
        const gap = quote.gaps.find(([product]) => id === product)?.[1];
        const label = gap ? '差 ' + gap : '× ' + Math.max(0, left - keep);
        return `<span class="packing-stock ${gap ? 'short' : ''}" title="${cropNames[id]} · 库存 ${farm.stock[id]} · 留用 ${keep}">
            ${ico(id)}${label}</span>`;
    }).join('');
    const tags = quote.keep.map((row) => {
        const chosen = quote.kept.includes(row);
        return `<button data-op="pack/pick/${row.key}" aria-pressed="${chosen}">
            ${chosen ? '✓ ' : ''}${row.name}${inv(row.goods)}</button>`;
    }).join('');
    return `<div class="packing-title"><b>${quote.stops.length ? '送货后可用' : '仓库可用'}</b>${held}</div>
        <div class="packing-stocklist">${supplies || '暂时没有存货'}</div>
        ${packingShare(quote)}
        <div class="packing-title"><b>这一趟先留出</b></div><div class="packing-keep">${tags}</div>`;
}

// 只在一袋小麦能补齐整单，或顺风车还能为其中一站加价时提供训练入口。
function packingLetter(quote, now) {
    const wheat = quote.gaps.length === 1 && quote.gaps[0][0] === 1 && quote.gaps[0][1] <= 2;
    const extra = !heldTickets() && quote.ready && quote.stops.filter((row) => !row.bonus).sort((a, b) => b.base - a.base)[0];
    if (!wheat && !extra) {
        return '';
    }
    const kind = wheat ? 'practice' : 'rush';
    const stamp = readPost().find((key) => key.endsWith('/' + kind));
    if (!stamp && claimedToday(kind, now)) {
        return '';
    }
    const label = wheat ? '小满的麦袋 · 小麦 × 2' : '顺风车 · 多得 ' + Math.ceil(extra.base / 2) + ' 枚';
    const time = desk.rushMinutes + ' 分钟' + (desk.autoGrade ? ' · AI 批改' : '');
    const action = stamp
        ? btn('claim/' + stamp, '拆开')
        : btn('desk/' + kind, wheat ? '做道新题' : '限时抢分');
    const note = stamp || wheat ? '' : '<small>' + time + '</small>';
    return `<div class="delivery-mail">${ico('orders')}<div>${label}${note}</div>${action}</div>`;
}

function packingFooter(quote, now) {
    const delta = (quote.margin < 0 ? '比直售少 ' : '比直售多 ') + Math.abs(quote.margin) + ' 枚';
    const details = quote.fert ? ` · 堆肥 +${quote.fert}` : '';
    const message = quote.gaps.length ? '还缺 ' + inv(quote.gaps) : quote.stops.length ? delta + details : '';
    const quiz = btn('pack/quiz', '配货速算 · 45 秒', '', !quote.stops.length || drill);
    const send = quote.gaps.length ? pickupLink(quote, now)
        : btn('pack/send', '送出 ' + quote.stops.length + ' 单　' + money(quote.coins), 'positive', !quote.ready);
    return `<div class="cart-actions"><b aria-live="polite">${message}</b>${quiz}${send}</div>`;
}

function packingReceipt(quote, now) {
    const docket = quote.stops.map((row) => {
        const name = row.name + (row.tier == null ? '' : ' · ' + loadNames[row.tier]);
        const ticket = row.bonus ? `<small>顺风车 +${row.bonus}</small>` : '';
        return `<div><b>${name}</b>${ticket}${money(row.base + row.bonus)}</div>`;
    }).join('');
    const port = quote.stops.some((row) => row.tier != null);
    const stamp = port ? destinationStamp(routes.indexOf(routeFor(now))) : ico('basket');
    const next = quote.kept.filter((row) => row.op).map((row) => btn(row.op, row.name + ' ›')).join('');
    const reward = quote.fert ? ico('compost') + '堆肥 +' + quote.fert : '';
    return `<div class="packing-receipt">
        ${packingCoast(quote, now, true)}
        <div class="packing-slip"><span class="packing-seal">${stamp}已送达</span>
        <h2>${quote.stops.length} 单送达</h2>
        ${docket}
        <div>${reward}<strong>入账 ${money(quote.coins)}</strong></div></div>
        <div class="cart-actions">${next}${btn(port ? 'dock' : 'orders', port ? '沿岸邮戳' : '看新委托')}
        ${btn('pack/close', '回农场', 'positive')}</div></div>`;
}

function renderPacking(now, notice = '') {
    const dialog = $('#packing');
    const active = document.activeElement?.dataset.op;
    const scroll = [...dialog.querySelectorAll('section')].map((el) => el.scrollTop);
    packingEstimate = packingQuote(packing, now);
    const rows = packingEstimate.village.map((row) => packingRow(row, packingEstimate)).join('');
    const header = notice || dayText(now);
    const help = packingGapAction(packingEstimate, now);
    const bonus = packingEstimate.stops.reduce((sum, row) => sum + row.bonus, 0);
    const ticket = farm.express ? ticketPicker('packing', bonus ? '多赚 ' + bonus + ' 枚' : '') : '';
    const clear = btn('pack/clear', '清空');
    dialog.innerHTML = `<div class="cart-head"><strong>配货桌</strong>${header}
        <button data-op="pack/close" aria-label="关闭">×</button></div>
        <div class="packing-columns">
            <section class="packing-list">
                <div class="packing-title"><b>村民委托</b>${clear}${btn('pack/suggest', '多赚优先')}</div>
                ${rows}${packingDock(packingEstimate)}
            </section>
            <section class="packing-view">${packingCoast(packingEstimate, now, false)}
                ${ticket}${packingShelf(packingEstimate)}
                <div class="packing-aid">${help}${packingLetter(packingEstimate, now)}</div>
            </section>
        </div>${packingFooter(packingEstimate, now)}`;
    dialog.querySelectorAll('section').forEach((el, i) => el.scrollTop = scroll[i] || 0);
    if (active) {
        dialog.querySelector(`[data-op="${active}"]`)?.focus({preventScroll: true});
    }
}

function openPacking(now) {
    closePanel();
    focusClear();
    pickup = null;
    packing = packingDraft(now);
    const dialog = $('#packing');
    renderPacking(now);
    dialog.onclose = () => {
        if (!dialog.open) {
            pickup = null;
            packingEstimate = null;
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

function packingAction(op) {
    const now = farmNow();
    const dialog = $('#packing');
    if (op === 'pack/open') {
        openPacking(now);
        return;
    }
    if (!dialog.open) {
        return;
    }
    const [, action, key] = op.split('/');
    if (op === 'pack/close') {
        dialog.close();
        return;
    }
    if (!op.startsWith('pack/') && !op.startsWith('pickup/') && !op.startsWith('claim/')) {
        dialog.close();
        if (op.startsWith('desk/')) {
            goStudy(op.slice(5), pickup?.sowing ? 'sowing' : pickup ? 'pickup' : 'packing');
        } else if (op === 'dock') {
            manifestDay = packing.day;
            manifestTab = packing.tier;
            openPanel('dock');
        } else {
            handleAction(op);
        }
        return;
    }
    if (!packingEstimate) {
        return;
    }
    if (packing.day !== today(now)) {
        pickup = null;
        packing = packingDraft(now, packing);
        renderPacking(now, '已换今日货单');
        return;
    }
    if (op.startsWith('pickup/')) {
        pickupAction(op, now);
        return;
    }
    if (op.startsWith('claim/')) {
        collectPost(op.slice(6), false);
        if (pickup?.sowing) {
            showSowing(now);
        } else {
            refreshPacking(now);
        }
        return;
    }
    let note = '';
    if (action === 'ticket') {
        if (adjustTickets(Number(key))) {
            renderPacking(now);
        }
        return;
    }
    if (action === 'pick') {
        const i = packing.keys.indexOf(key);
        if (i < 0) {
            packing.keys.push(key);
        } else {
            packing.keys.splice(i, 1);
        }
    } else if (action === 'tier') {
        if (packingEstimate.harbor[Number(key)]?.locked) {
            return;
        }
        packing.tier = Number(key);
        packing.keys = packing.keys.map((id) => id.startsWith('d') ? 'd' + key : id);
    } else if (action === 'clear') {
        packing.keys = [];
    } else if (action === 'suggest') {
        const best = suggestPacking(packing, now);
        if (!packingQuote(best, now).ready) {
            renderPacking(now, '暂无可多赚的组合');
            return;
        }
        packing = best;
        note = '按与直售的差价选单';
    } else if (action === 'quiz') {
        packingPractice = packingQuestions(packingEstimate);
        dialog.close();
        startQuiz('packing');
        return;
    } else if (action === 'send') {
        if (dispatchPacking(packing, packingEstimate, now)) {
            dialog.innerHTML = packingReceipt(packingEstimate, now);
            packingEstimate = null;
            paintAll();
        } else {
            packing = packingDraft(now, packing);
            renderPacking(now, '配货已更新，请重新确认');
        }
        return;
    } else {
        return;
    }
    farm.waybill = structuredClone(packing);
    save();
    renderPacking(now, note);
}
