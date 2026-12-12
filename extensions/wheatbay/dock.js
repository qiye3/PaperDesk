function dockButton(action, label, style = '', disabled = false) {
    return btn(`dock/${manifestDay}/${manifestTab}/${action}`, label, style, disabled);
}

function harborIcon() {
    return `<svg aria-hidden="true" viewBox="0 0 90 64" width="84" height="60">
        <circle cx="68" cy="15" r="10" fill="#f7ce79"/>
        <path d="M13 38H78L66 53H25Z" fill="#bc5837"/>
        <path d="M16 42H74L71 46H20Z" fill="#fff1cd"/>
        <path d="M24 38V23H49V38M30 23V16H36V23" fill="#ffe5ae"/>
        <path d="M21 24H52M55 10V38" stroke="#634b36" stroke-width="3"/>
        <path d="M55 9L73 14L55 19Z" fill="#dc643c"/>
        <path d="M29 28H35V34H29ZM39 28H45V34H39Z" fill="#385c65"/>
        <path d="M10 53Q18 49 26 53T42 53T58 53T74 53T88 53M16 59H59" fill="none" stroke="#58979b" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
}

function dockPreview(now) {
    const receipt = shipment(now);
    const route = routeFor(now);
    const label = receipt ? '今日已发船' : '今日停靠 · ' + route.name;
    return `<button class="dock-preview" data-op="dock">
        ${harborIcon()}<span><b>码头订货</b><small>${label}</small></span><strong>›</strong>
    </button>`;
}

function rawSource(id) {
    if (id < minutes.length) {
        return btn('s' + id, '去播种', '', farm.coins < seedPrice[id]);
    }
    if (id === 6) {
        return btn('coopPanel', '去鸡舍');
    }
    return btn('build', '种果树');
}

function cargoRow([id, count], now) {
    const item = cargoItem(id, count, now);
    const name = ico(id) + cropNames[id] + ' × ' + count;
    if (!item.missing) {
        return line(name, '库存 ' + item.inStock, '<b class="packed">✓ 齐了</b>');
    }
    const notes = ['还差 ' + item.missing + ' 份'];
    if (item.ready) {
        notes.push(item.ready + ' 份待取');
    }
    if (item.working) {
        notes.push(item.working + ' 份加工中，' + timeOfDay(item.finish, now) + ' 完工');
    }
    if (item.ready) {
        return line(name, notes.join(' · '), dockButton('collect', '工坊取货'));
    }
    const batch = id === 6 ? nest(now) : null;
    if (batch) {
        const when = batch.ready ? '待收' : timeOfDay(batch.done, now) + ' 可收';
        notes.push('鸡舍 ' + batch.eggs + ' 枚' + when);
        const action = batch.ready ? dockButton('eggs', '收蛋') : btn('coopPanel', '去鸡舍');
        return line(name, notes.join(' · '), action);
    }
    if (item.recipe < 0) {
        return line(name, notes.join(' · '), rawSource(id));
    }
    if (!item.short) {
        return line(name, notes.join(' · '), btn('gear', '看排期'));
    }
    const plan = productionPlan(item.recipe);
    if (plan.locked) {
        return line(name, notes.join(' · '), btn('farm', '建烘焙坊'));
    }
    const opening = nextOpening(now);
    const ingredients = inv(plan.cost, true);
    const details = notes.join(' · ') + '<br>' + ingredients;
    if (!opening || !have(plan.cost)) {
        return line(name, details, btn('gear', '去工坊'));
    }
    const end = timeOfDay(opening.start + plan.duration * MIN, now);
    return line(
        name,
        details,
        dockButton('prepare/' + id, '做一批<small>' + end + ' 完工</small>', 'make-job'),
    );
}

function shipmentReceipt(receipt) {
    return `<div class="dock-receipt">
        <span>已发船</span>
        <b>${loadNames[receipt.tier]}　${money(receipt.coins)}</b>
        <small>${clockText(receipt.at)} 离港${receipt.bonus ? ' · 顺风车多赚 ' + receipt.bonus + ' 枚' : receipt.express ? ' · 顺风车' : ''}</small>
    </div>
    <h3>沿岸邮戳</h3>${postmarks()}`;
}

function destinationStamp(index) {
    const shapes = [
        'M11 25L14 10H21L24 25ZM13 6H22L18 3ZM15 15H20M6 9L2 7M29 9L34 7',
        'M18 28V13M18 21Q11 24 7 17Q14 15 18 21M18 24Q24 15 29 18Q25 24 18 24M18 14Q9 10 12 5Q17 4 18 8Q21 2 25 6Q27 12 18 14',
        'M6 26H30M12 26L15 15H21L24 26M18 10V17M10 3L26 19M10 19L26 3',
        'M4 18H32L27 25H10ZM9 18V11H20V18M13 11V5H17V11M20 15H27V18',
        'M24 4A11 11 0 1 0 30 20Q15 19 24 4M4 27Q10 24 17 27T31 27',
        'M18 4V22M17 5L5 20H17M21 8L29 20H21ZM4 23H32L27 28H9Z',
    ];
    return `<svg viewBox="0 0 36 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="${shapes[index]}"/></svg>`;
}

function postmarks() {
    const ports = visitedPorts();
    return `<div class="postmarks">${routes
        .map(
            (route, index) =>
                `<div class="${ports.has(route.name) ? 'visited' : ''}">${ports.has(route.name) ? destinationStamp(index) : '·'}<br>${route.name}</div>`,
        )
        .join('')}</div>`;
}

function dockPanel(now) {
    const route = routeFor(now);
    const receipt = shipment(now);
    const heading = `<div class="manifest-head">${harborIcon()}
        <div><b>${route.name}</b><small>${route.note}</small></div></div>`;
    if (receipt) {
        return heading + shipmentReceipt(receipt);
    }
    const goods = currentLoad(now);
    const heldTier = farm.hold?.day === manifestDay ? farm.hold.tier : null;
    const choices = loadNames.map((name, tier) => {
        const label = tier === heldTier ? '• ' + name : name;
        return dockButton('tier/' + tier, label, tier === manifestTab ? 'positive' : '');
    }).join('');
    const pinned = heldTier === manifestTab;
    const canSend = have(goods);
    const normal = dockButton('send', '发船 ' + money(cargoPrice(goods, false, now)), 'positive', !canSend);
    const express = availableTickets()
        ? dockButton('express', '用顺风车 ' + money(cargoPrice(goods, true, now)), '', !canSend)
        : '';
    return (
        heading +
        `<div class="dock-top"><b>今天可发一船</b><small>当地零点换单</small></div>
        <div class="dock-choices">${choices}</div>
        ${deliveryPost([goods], pinned ? goods : null)}
        ${goods.map((goodsRow) => cargoRow(goodsRow, now)).join('')}
        ${farm.express ? ticketPicker('dock', availableTickets() ? '这船多赚 ' + rideBonus(cargoPrice(goods, false, now)) + ' 枚' : '') : ''}
        <div class="dispatch">${normal}${express}</div>
        <div class="freight-tools">${dockButton('hold', pinned ? '取消留货' : '为这单留货')}
            ${btn('freightQuiz', '算算这船货')}</div>
        <details><summary>沿岸邮戳</summary>${postmarks()}</details>`
    );
}

function toggleHold(day, tier) {
    const held = farm.hold?.day === day && farm.hold.tier === tier;
    farm.hold = held ? null : {day, tier};
    if (!held) {
        notify('集市批量出售时保留这单的货');
    }
}

function dockAction(op) {
    const [, date, choice, action, arg] = op.split('/');
    const now = farmNow();
    const day = today(now);
    if (Number(date) !== day || Number(choice) !== manifestTab || shipment(now)) {
        openPanel('dock');
        return;
    }
    if (action === 'tier') {
        manifestTab = Number(arg);
        openPanel('dock');
        return;
    }
    const dispatch = action === 'send' || action === 'express';
    if (dispatch) {
        if (!sendCargo(day, manifestTab, action === 'express', now)) {
            return;
        }
        const {coins, bonus} = shipment(now);
        notify('已发船　+' + coins + ' 金币' + (bonus ? ' · 顺风车多赚 ' + bonus : ''));
    } else if (action === 'hold') {
        toggleHold(day, manifestTab);
    } else if (action === 'eggs') {
        if (!collectNest(now)) {
            return;
        }
    } else if (action === 'collect') {
        if (!collectReady(now)) {
            return;
        }
    } else if (action === 'prepare') {
        if (!prepareCargo(Number(arg), now)) {
            return;
        }
    } else {
        return;
    }
    undo = [];
    save();
    if (dispatch) {
        closePanel();
    }
    if (action !== 'hold') {
        paintAll();
    }
    if (!dispatch) {
        openPanel('dock');
    }
}
