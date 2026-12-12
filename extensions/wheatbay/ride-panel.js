function deliveryVan() {
    const wheels = [21, 70].map((x) => `<circle cx="${x}" cy="44" r="9" fill="#263b47"/>
        <circle cx="${x}" cy="44" r="5" fill="#fff4cb"/><circle cx="${x}" cy="44" r="2" fill="#cb6641"/>`).join('');
    return `<svg class="ride-van" viewBox="0 0 92 56" aria-hidden="true">
        <ellipse cx="46" cy="50" rx="43" ry="5" fill="#29364230"/>
        <path d="M10 25V12H27V25M30 25V8H46V25" fill="#b56330" stroke="#90502c" stroke-width="2"/>
        <path d="M11 16H26M11 21H26M31 12H45M31 17H45" stroke="#ffc574" stroke-width="3"/>
        <path d="M11 9Q7 1 17 7Q24 0 24 10M32 6Q31 0 37 4Q43 -3 45 6" fill="#799538"/>
        <path d="M5 23H51V10Q51 6 56 6H72Q76 6 79 16L82 24L87 27V44H5Z" fill="#22576d"/>
        <path d="M50 7Q50 3 55 3H74Q78 3 78 7Z" fill="#fff8df"/>
        <path d="M54 10H74L79 24H54Z" fill="#afe1db"/>
        <path d="M68 10V24" stroke="#22576d" stroke-width="3"/>
        <path d="M5 25H50V37H5ZM53 26H87V37H53Z" fill="#4295a7"/>
        <path d="M6 31H85" stroke="#f9ce57" stroke-width="3"/>
        <path d="M53 27H67V35H53Z" fill="#fffbe6"/>
        <path d="M53 27L60 32L67 27" fill="none" stroke="#c9804a" stroke-width="1.5"/>
        <path d="M1 40H10M81 40H91" stroke="#e46b43" stroke-width="6"/>
        <path d="M84 29V34" stroke="#ffe4a9" stroke-width="5"/>${wheels}</svg>`;
}

function vanCat() {
    const awake = availableTickets() > 0;
    const eyes = awake ? 'M-5 0h.5M5 0h.5' : 'M-7 0Q-5 2-3 0M3 0Q5 2 7 0';
    const fare = awake ? `<rect x="-7" y="4" width="14" height="9" rx="1" fill="#f9cd54" stroke="#236480" stroke-width="2"/>` : '';
    return `<svg class="van-cat" viewBox="0 0 46 40" aria-hidden="true">
        <path d="M19 35Q0 35 7 23" fill="none" stroke="#d97b27" stroke-width="6" stroke-linecap="round"/>
        <ellipse cx="26" cy="31" rx="12" ry="9" fill="#dc7726"/>
        <g transform="translate(26 ${awake ? 19 : 28})">
            <path d="M-11 -2L-10 -13L-2 -8H3L11 -13L12 -2" fill="#f18d25"/>
            <ellipse rx="13" ry="10" fill="#ffad48"/>
            <path d="M-4 -8V-5M0 -9V-4M4 -8V-5" stroke="#c66330" stroke-width="2"/>
            <ellipse cy="5" rx="9" ry="5" fill="#fff5c7"/>
            <path d="${eyes}M0 3h.5" stroke="#49362e" fill="none" stroke-width="2" stroke-linecap="round"/>${fare}
        </g></svg>`;
}

function rideLandscape() {
    const night = sky === 'night';
    const gold = sky === 'gold';
    const tower = farm.deck ? `<path d="M285 56L289 22H299L303 56" fill="#fff7db"/>
        <path d="M288 31H300L301 39H287Z" fill="#c1523e"/>
        <path d="M286 23H302M286 15H302L294 9L286 15" fill="#c1523e" stroke="#374e5c" stroke-width="2"/>
        <path d="M289 16H299V22H289Z" fill="#ffe490"/>` : '';
    const dots = night ? Array.from({length: 14}, (_, i) =>
        `<circle cx="${(i * 59 + 19) % 355}" cy="${(i * 11 + 4) % 31}" r="1" fill="#ffeed6"/>`).join('') : '';
    const arrival = $('#list .ride-coast') ? '' : ' arriving';
    return `<div class="ride-coast${arrival}"><svg viewBox="0 0 368 99" aria-hidden="true">
        <rect width="368" height="99" fill="${night ? '#2d4864' : gold ? '#f1a46a' : '#a9e1ee'}"/>${dots}
        <circle cx="210" cy="29" r="18" fill="#fff1b6"/>
        <path d="M0 34Q19 19 43 34Q62 13 95 34Q124 18 150 34V48H0" fill="${night ? '#495677' : '#fff1dc'}"/>
        <path d="M0 42H368V79H0" fill="${night ? '#285570' : gold ? '#cb9485' : '#459cb4'}"/>
        <path d="M192 45H227M208 49H234M197 54H224M117 51H151M62 57H86" stroke="#fce4a1" stroke-width="2" opacity=".8"/>
        ${tower}<path d="M245 59L259 53L299 49L331 37L368 46V64Z" fill="${night ? '#4f6f64' : '#70946b'}"/>
        <path d="M0 59L24 46L108 61L131 63H368V99H0" fill="${night ? '#54755b' : '#b0c764'}"/>
        <path d="M0 75H368V94H0Z" fill="${night ? '#a7957c' : '#e1b676'}"/>
        <path d="M0 67H368M9 57V76M56 57V76M103 57V76M150 57V76M197 57V76M244 57V76M291 57V76M338 57V76" stroke="#7e5c3e" stroke-width="4"/>
        <path d="M31 11V78" stroke="#66392f" stroke-width="5"/>
        <rect x="14" y="13" width="34" height="26" rx="7" fill="#cd5035" stroke="#fff4d6" stroke-width="3"/>
        <path d="M20 26H39L33 20M39 26L33 32" fill="none" stroke="#fff2da" stroke-width="3"/>
        <path d="M0 93H368" stroke="#fff0bf" stroke-dasharray="18 11" stroke-width="3"/>
    </svg><div class="ride-truck">${deliveryVan()}${vanCat()}</div></div>`;
}

function ticketPicker(context, summary = '') {
    const available = availableTickets();
    const held = heldTickets();
    const title = context === 'station' ? '顺风车票' : '顺风车';
    const count = !available && held ? '已留 ' + held + ' 张' : '可用 ' + available + ' 张';
    const info = summary || (farm.express ? count : '看线路 · 比价速算');
    const emblem = context === 'station' ? `<svg viewBox="0 0 56 42" class="ride-fare" aria-hidden="true">
        <g transform="rotate(-10 28 21)">
        <path d="M5 7H51V16A5 5 0 0 0 51 26V35H5V26A5 5 0 0 0 5 16Z" fill="#317e97"/>
        <path d="M37 7V35" stroke="#ebf3df" stroke-width="2" stroke-dasharray="3 3"/>
        <path d="M21 11L24 18L31 18L26 23L27 30L21 26L14 30L16 23L11 18L18 18Z" fill="#ffdb6d"/>
        </g></svg>` : deliveryVan();
    const body = `${emblem}<span><b>${title}</b><small>${info}</small></span>`;
    const link = context === 'orders' || context === 'dock';
    const head = link ? btn('ride', body + '<i>›</i>', 'ride-link') : '<div class="ride-link">' + body + '</div>';
    const action = context === 'packing' ? 'pack/ticket/' : 'ticket/';
    const one = btn(action + (held ? '-1' : '1'), held ? '取出使用' : '留到下次');
    const many = `<button aria-label="取出一张" data-op="${action}-1" ${held ? '' : 'disabled'}>−</button>
        <b>留 ${held} 张</b><button aria-label="多留一张" data-op="${action}1" ${available ? '' : 'disabled'}>＋</button>`;
    const tools = farm.express ? '<div class="ride-count">' + (farm.express === 1 ? one : many) + '</div>' : '';
    return `<div class="ride-pass ${held && !available ? 'stored' : ''}">${head}${tools}</div>`;
}

function stationTraining(now, offers) {
    const stamp = readPost().find((key) => key.endsWith('/rush'));
    if (stamp) {
        return `<div class="ride-training">${ico('orders')}限时抢分 · 车票到站${btn('claim/' + stamp, '拆信', 'positive')}</div>`;
    }
    if (claimedToday('rush', now)) {
        return '';
    }
    const time = desk.rushMinutes + ' 分钟' + (desk.autoGrade ? ' · AI 批改' : '');
    const trip = onReturnTrip(offers, now, desk.rushMinutes);
    const label = trip ? trip.title + ' · 预计可收齐' : '顺风车票 × 1';
    return `<div class="ride-training">${ico('orders')}<span>${label}<small>${time}${trip ? ' · 车票 × 1' : ''}</small></span>
        ${btn('desk/rush', '限时抢分', 'positive')}</div>`;
}

function stationReceipt() {
    const receipt = farm.lastRide;
    if (!receipt) {
        return '';
    }
    const amount = receipt.routes.reduce((sum, r) => sum + r.bonus, 0);
    const rows = receipt.routes.map(({name, bonus}) => `<div>${name.replaceAll('<', '&lt;')}<b>＋${Number(bonus)}</b></div>`).join('');
    return `<details class="ride-receipt"><summary>上趟回执 · ${receipt.routes.length} 张票多赚 ${amount} 枚</summary>
        <small>${dayText(receipt.at)}　${clockText(receipt.at)}</small>${rows}</details>`;
}

function stationPanel(now) {
    const {offers, best, day} = stationTrips(now);
    const stop = (row) => {
        const chosen = row === best;
        const op = row.collect ? 'ride-pick' : 'ride-stop';
        let label = row.locked ? '另有留货' : row.missing.length ? '缺 ' + inv(row.missing) : '货已齐';
        if (row.collect) {
            const at = Math.ceil(row.collect.at / 1000) * 1000;
            label = row.collect.at <= now ? '去收齐 ›' : harvestTime(at, now) + ' 收齐';
        }
        return `<button class="ride-stop ${chosen ? 'recommended' : ''}" data-op="${op}/${day}/${row.key}">
            <span>${row.title}</span><span class="${row.collect ? 'ride-collect' : ''}">${label}</span>
            <b>${row.base} <em>+${row.bonus}</em></b><i>›</i></button>`;
    };
    const local = offers.filter((row) => row.tier == null).map(stop).join('');
    const port = offers.filter((row) => row.tier != null).map(stop).join('');
    const harbor = port ? `<div class="ride-heading">${routeFor(now).name}<small>今日可选一船</small></div>${port}` : '';
    const ticket = farm.express ? ticketPicker('station') : '';
    return `<div class="ride-panel">
        ${rideLandscape()}${ticket}${stationTraining(now, offers)}
        <div class="ride-heading">村民委托<small>原价 ＋ 搭车加价</small></div>${local}${harbor}
        <div class="ride-foot">${btn('rideQuiz', '比价速算 · 45 秒', '', !!drill)}${btn('pack/open', '配货桌 ›')}</div>
        ${stationReceipt()}</div>`;
}

function chooseRideStop(op) {
    const [action, date, key] = op.split('/');
    const now = farmNow();
    const {day, offers} = stationTrips(now);
    const row = offers.find((item) => item.key === key);
    if (!row || day !== Number(date)) {
        openPanel('ride');
        return;
    }
    if (action === 'ride-pick') {
        if (!row.collect) {
            openPanel('ride');
            return;
        }
        farm.waybill = row.collect.draft;
        save();
        openPacking(now);
        pickupAction('pickup/open', now);
    } else if (row.tier != null) {
        manifestDay = day;
        manifestTab = row.tier;
        openPanel('dock');
    } else {
        openPanel('orders');
        const target = $('#list [data-op="order/' + row.index + '"]')?.closest('.line');
        target?.classList.add('cart-target');
        target?.scrollIntoView({block: 'nearest'});
    }
}

function chooseTicket(op) {
    const scroll = $('#side').scrollTop;
    if (adjustTickets(Number(op.split('/')[1]))) {
        openPanel(ledger);
        $('#side').scrollTop = scroll;
        const button = $('#list [data-op="' + op + '"]:not(:disabled)') || $('#list .ride-count button:not(:disabled)');
        button?.focus({preventScroll: true});
    }
}
