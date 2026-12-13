let cartSelection = new Set();
let cartEstimate = null;
let cartReceipt = null;
let cartPractice = [];
let cartState = '';

function cartButton(now, extra = '') {
    const crops = producingPlots().some((n) => due(item(n)) <= now);
    const other = nest(now)?.ready || farm.jobs.some((job) => job.done <= now);
    if (!crops && !other) {
        return extra ? '<div class="cart-shortcut">' + extra + '</div>' : '';
    }
    const quick = crops ? btn('harvestall', '采收作物') : '';
    return `<div class="cart-shortcut">${btn('cart/open', ico('basket') + '收成小车', 'positive')}${quick}${extra}</div>`;
}

function cartLandscape(goods, now) {
    const night = light(now) === 'night';
    const sky = night ? '#304660' : light(now) === 'gold' ? '#ffc892' : '#acdcd5';
    const canopy = night ? '#405f58' : '#739949';
    const full = goods.length > 0;
    const harvest = full ? Array.from({length: 7}, (_, i) => {
        const id = goods[i % goods.length][0];
        const x = 72 + i * 22;
        const y = 29 + 4 * Math.cos(i * 0.97);
        return `<g transform="translate(${x} ${y}) rotate(${(i - 3) * 9} 16 32)">${ico(id)}</g>`;
    }).join('') : '';
    const wheels = [110, 192].map((x) =>
        `<g transform="translate(${x} 82)">
            <circle r="15" fill="#613d2b"/><circle r="10" fill="#eeb366"/>
            <path d="M-9 0h18M0-9V9M-7-7L7 7M-7 7L7-7" stroke="#85512f" stroke-width="2.5"/>
            <circle r="4" fill="#fbe9b5"/>
        </g>`,
    ).join('');
    return `<svg class="cart-art" aria-hidden="true" preserveAspectRatio="xMidYMid slice" viewBox="0 0 320 109">
        <rect width="320" height="109" fill="${sky}"/>
        <circle cx="239" cy="22" r="14" fill="#fff1c2"/>
        <path d="M0 48Q65-2 163 47Q240 5 320 36V98H0" fill="${night ? '#3c696a' : '#93b783'}"/>
        <path d="M0 57Q89 53 151 63T320 51V109H0" fill="${night ? '#5b774d' : '#bacc67'}"/>
        <path d="M30 66V34M30 46L18 33M30 50L46 42" stroke="#90633c" stroke-width="7"/>
        <path d="M-4 40V10Q23-11 46 9Q67 6 63 26Q74 49 43 44Q28 53 15 44Z" fill="${canopy}"/>
        <path d="M-3 25Q7 37 18 30Q24 41 44 32Q59 31 59 15Q27-8-3 8" fill="${night ? '#608267' : '#98b84d'}"/>
        <path d="M14 22h1M41 17h1M51 33h1M28 37h1" stroke="#eb7343" stroke-linecap="round" stroke-width="6"/>
        <path d="M262 58V33L281 21L301 34V58Z" fill="#fff0c3"/>
        <path d="M256 35L281 16L306 35H318L298 16H281L305 35" fill="#a94736"/>
        <path d="M274 58V42H289V58" fill="${night ? '#ffce76' : '#875335'}"/>
        <path d="M232 67H320M246 57V76M293 56V77" stroke="#fff3cf" stroke-width="5"/>
        <path d="M0 83Q108 77 320 88V109H0" fill="${night ? '#958569' : '#e1c17e'}"/>
        <ellipse cx="152" cy="95" rx="83" ry="6" fill="#6e5835" opacity=".23"/>
        <g class="wagon">
            <path d="M212 72L263 54" stroke="#6c442e" stroke-width="6" stroke-linecap="round"/>
            <path d="M74 48H229L217 79H88Z" fill="#82452f"/>
            ${harvest}
            <path d="M72 52H231L219 80H85Z" fill="#c24d32"/>
            <path d="M70 51H232M83 74H222" stroke="#ffbc63" stroke-width="5" stroke-linecap="round"/>
            <path d="M79 62H226" stroke="#8e422e" stroke-width="2"/>
            <path d="M97 50L103 76M208 50L202 76" stroke="#e69849" stroke-width="6"/>
            <path d="M140 61L151 54L162 61L151 68Z" fill="#fff2bb"/>
            ${wheels}
        </g>
        <path d="M0 108Q23 88 36 101Q55 82 76 109M260 109Q272 92 284 100Q301 83 320 91V109" fill="${canopy}"/>
        <path d="M19 100h1M52 95h1M63 102h1M280 99h1M306 92h1M295 103h1"
            stroke="#fff3d7" stroke-linecap="round" stroke-width="4"/>
    </svg>`;
}

function cartRow(row) {
    const key = row.key;
    const chosen = cartSelection.has(key);
    const mark = key.startsWith('bed') ? pennant(Number(key.slice(3))) : '';
    const compost = row.compost ? '堆肥 +' + row.compost : '';
    return `<button class="cart-load" data-op="cart/toggle/${key}" aria-pressed="${chosen}">
        <span class="cart-check">${chosen ? '✓' : ''}</span>
        <b>${mark}${row.name}</b><span>${inv(cartGoods(row.amounts))}${compost}</span></button>`;
}

function cartOffer(entry, now) {
    const {name, tier, missing, held, stored, coins} = entry;
    const heading = name + (tier == null ? '' : ' · ' + loadNames[tier]);
    const port = tier != null;
    const claim = readPost().some((stamp) => stamp.endsWith('/practice'));
    const bag = claim && missing.some(([id]) => id === 1) ? ' · 有麦袋' : '';
    const ready = (stored ? '已齐 ' : '装车可交 ') + inv(entry.goods);
    const note = missing.length ? '缺 ' + inv(missing) + bag : ready;
    const margin = coins - cartValue(entry.goods, now);
    const diff = margin === 0 ? '与集市同价' : (margin > 0 ? '比直卖多 ' : '比直卖少 ') + Math.abs(margin);
    const tag = held ? '<em>留货</em>' : '';
    const op = port ? 'cart/dock/' + today(now) + '/' + tier : 'cart/orders/' + entry.index;
    const sale = money(coins);
    const action = stored || cartReceipt
        ? btn(op, (missing.length ? '去备货' : sale) + ' ›')
        : missing.length ? '' : sale;
    const delta = missing.length ? '' : `<small>${diff}</small>`;
    return `<div class="cart-offer">
        <div><b>${tag}${heading}</b><small class="${missing.length ? 'lacking' : ''}">${note}</small></div>
        <div class="cart-price">${action}${delta}</div>
    </div>`;
}

function cartSummary(plan) {
    const honey = plan.drops ? '花蜜 ' + plan.nectar + '/' + nectarPerJar : '';
    const compost = plan.compost ? '堆肥 +' + plan.compost : '';
    const text = [honey, compost].filter(Boolean).join('　');
    return `<div class="cart-goods">${inv(plan.goods)}${text ? '<small>' + text + '</small>' : ''}</div>`;
}

function drawCart(now = farmNow()) {
    const dialog = $('#cart');
    const rows = cartSources(now);
    const plan = cartPlan(rows, cartReceipt ? new Set() : cartSelection);
    dialog.dataset.day = today(now);
    cartEstimate = plan;
    cartState = cartKey(rows, now);
    const manifest = cartReceipt || plan;
    const offers = cartOffers(plan, now);
    const allSelected = rows.every((row) => cartSelection.has(row.key));
    const title = cartReceipt ? '已入仓' : '收成小车';
    const selectAll = btn('cart/all', allSelected ? '清空选择' : '全选');
    const listing = rows.length
        ? `<div class="cart-title"><b>这一趟收什么</b>${selectAll}</div>${rows.map(cartRow).join('')}`
        : '<p>这一趟没有待收的货。</p>';
    const receipt = cartReceipt ? cartSummary(manifest) : listing;
    const bonus = !cartReceipt && plan.amounts[7] ? inv([[7, plan.amounts[7]]]) : '';
    const extra = !cartReceipt && plan.drops ? `<div class="cart-honey">蜂箱　${bonus}花蜜 ${plan.nectar}/${nectarPerJar}</div>` : '';
    const previousOp = document.activeElement?.dataset.op;
    const left = dialog.querySelector('.cart-left')?.scrollTop || 0;
    const pending = rows.length && cartReceipt ? btn('cart/open', '还可装车') : '';
    const total = manifest.goods.length ? '集市估价 ' + money(cartValue(manifest.goods, now)) : '';
    const blocked = !plan.loads.length;
    const shoreLink = farm.level === 0 && have(projects[0][2]) ?
        btn('cart/shore', '开垦南岸') : '';
    const actions = cartReceipt
        ? btn('cart/undo', '↶ 撤销入仓', '', !undo.length) + pending + shoreLink + btn('cart/market', '去集市') + btn('cart/packing', '去配货', 'positive')
        : btn('cart/quiz', '估价速算 · 45 秒', '', blocked || Boolean(drill)) + btn('cart/pack', '装车入仓', 'positive', blocked);
    dialog.innerHTML = `<div class="cart-head"><strong>${title}</strong>${dayText(now)}
        <button data-op="cart/close" aria-label="关闭">×</button></div>
        <div class="cart-columns">
            <section class="cart-left">${cartLandscape(manifest.goods, now)}${receipt}${extra}</section>
            <section class="cart-right">
                <div class="cart-title"><b>村里和码头</b>${btn('cart/orders', '看委托 ›')}</div>
                ${offers.map((entry) => cartOffer(entry, now)).join('')}
            </section>
        </div>
        <div class="cart-actions"><b>${total}</b>${actions}</div>`;
    dialog.querySelector('.cart-left').scrollTop = left;
    if (!dialog.open) {
        dialog.querySelector('.cart-left').classList.add('cart-arrival');
    }
    if (previousOp) {
        dialog.querySelector(`[data-op="${previousOp}"]`)?.focus({preventScroll: true});
    }
}

function cartKey(rows, now) {
    return JSON.stringify([today(now), light(now), rows]);
}

function checkCart(now) {
    const rows = cartSources(now);
    if (cartKey(rows, now) === cartState) {
        return;
    }
    if (cartReceipt) {
        drawCart(now);
        return;
    }
    const button = $('#cart [data-op="cart/pack"]');
    if (button) {
        button.dataset.op = 'cart/update';
        button.textContent = '更新清单';
        button.disabled = false;
    }
}

function openCart(resume = false) {
    closePanel();
    focusClear();
    cartReceipt = null;
    if (!resume) {
        cartSelection = new Set(cartSources(farmNow()).map((row) => row.key));
    }
    const dialog = $('#cart');
    drawCart();
    if (!dialog.open) {
        dialog.onclose = () => {
            if (!dialog.open) {
                dialog.replaceChildren();
            }
        };
        dialog.showModal();
    }
}

function cartAction(op) {
    const [, action, key, tier] = op.split('/');
    const now = farmNow();
    const dialog = $('#cart');
    if (action === 'open' || action === 'resume') {
        openCart(action === 'resume');
        return;
    }
    if (!dialog.open) {
        return;
    }
    if (action === 'toggle') {
        if (cartSelection.has(key)) {
            cartSelection.delete(key);
        } else {
            cartSelection.add(key);
        }
    } else if (action === 'all') {
        const keys = cartSources(now).map((row) => row.key);
        cartSelection = new Set(keys.every((id) => cartSelection.has(id)) ? [] : keys);
    } else if (action === 'pack') {
        if (today(now) === Number(dialog.dataset.day) && unloadCart(cartEstimate, now)) {
            cartReceipt = cartEstimate;
            rememberHarvest(cartEstimate.loads.flatMap((row) => row.plots));
            paintAll();
        }
    } else if (action === 'undo' && cartReceipt && undo.length) {
        handleAction('undo');
        cartReceipt = null;
    } else if (action !== 'update') {
        dialog.close();
        if (action === 'shore') {
            openShore(now);
        } else if (action === 'packing') {
            openPacking(now);
        } else if (action === 'quiz') {
            cartPractice = cartEstimate.goods.slice().sort((a, b) => b[1] - a[1]).slice(0, 2);
            startQuiz('cart');
        } else if (action === 'dock') {
            manifestDay = Number(key);
            manifestTab = Number(tier);
            openPanel('dock');
        } else if (action === 'orders' || action === 'market') {
            openPanel(action);
            if (action === 'orders' && key != null) {
                const row = $(`#list [data-op="order/${key}"]`)?.closest('.line');
                row?.classList.add('cart-target');
                row?.scrollIntoView({block: 'nearest'});
            }
        }
        return;
    }
    drawCart(now);
}

function deliveryPost(requirements, reserved) {
    const pending = readPost();
    const needsWheat = requirements.some((goods) => goods.some(([id, q]) => id === 1 && farm.stock[1] < q));
    const ready = requirements.some(have);
    const wheat = needsWheat && pending.find((stamp) => stamp.endsWith('/practice'));
    const express = ready && !farm.express && pending.find((stamp) => stamp.endsWith('/rush'));
    const letter = wheat || express;
    if (letter) {
        const caption = wheat ? '小满的麦袋 · 小麦 × 2' : '顺风车 · 交付加价 50%';
        return `<div class="delivery-mail">${ico('orders')}${caption}${btn('claim/' + letter, '拆开')}</div>`;
    }
    const short = requirements.some((goods) => goods.every(([id, qty]) =>
        farm.stock[id] + (id === 1 ? 2 : 0) >= qty) && !have(goods));
    if (reserved && have(reserved) && !farm.express && !claimedToday('rush', farmNow())) {
        const time = desk.rushMinutes + ' 分钟' + (desk.autoGrade ? ' · AI 批改' : '');
        return `<div class="delivery-mail">${ico('orders')}
            <div>顺风车 · 加价 50%<small>${time}</small></div>${btn('desk/rush', '限时抢分')}</div>`;
    }
    if (short && !claimedToday('practice', farmNow())) {
        const ready = fields.some((n) => item(n)?.id === 1 && finished(item(n)));
        const source = ready ? btn('cart/open', '去采收') : btn('seed', '去播种');
        return `<div class="delivery-mail">${ico(1)}<div>题库练习 · 小麦 × 2</div>
            ${source}${btn('desk/practice', '做道新题')}</div>`;
    }
    return '';
}
