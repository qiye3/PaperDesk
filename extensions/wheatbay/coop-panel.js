function coopLandscape(batch, shade, now) {
    const night = light(now) === 'night';
    const appleTree = shade ? `<path d="M51 74L48 26M48 51L27 36M48 48L65 29" stroke="#81522d" stroke-width="9"/>
        <path d="M-4 7Q15 -3 25 3Q50 -15 75 4C111 14 95 46 76 42Q60 57 43 43Q15 58 7 36H-4" fill="#477d47"/>
        <path d="M-4 4Q21 -17 72 -1Q99 14 75 25Q56 38 36 29Q10 41 -4 19" fill="#85ab4a"/>
        <path d="M18 13h1M52 31h1M79 14h1M28 38h1M62 6h1" stroke-linecap="round" stroke="#de5937" stroke-width="9"/>` : '';
    const hen = (x, y, size, color) => `<g transform="translate(${x} ${y}) scale(${size})">
        <ellipse rx="32" ry="5" fill="#5e6927" opacity=".28"/>
        <path d="M-9 -14v12h-6m23-12v12h6" stroke="#b96931" stroke-width="3" fill="none"/>
        <path d="M-19 -19Q-35 -19 -32 -39L-22 -34L-21 -41Q-7 -34 -9 -19" fill="#405957"/>
        <path d="M6 -45Q1 -56 9 -56Q14 -69 18 -56Q30 -59 23 -47" fill="#d54c32"/>
        <path d="M18 -38L37 -33L20 -28" fill="#ef9232"/>
        <path d="M-24 -27Q-16 -34 0 -34Q0 -52 15 -51Q28 -51 27 -35Q30 -10 4 -9Q-23 -7 -24 -27" fill="${color}"/>
        <path d="M-21 -24Q-11 -34 3 -24Q-3 -10 -21 -24" fill="#bb773d" opacity=".36"/>
        <circle cx="18" cy="-39" r="2.3" fill="#34352e"/></g>`;
    const eggs = batch?.ready
        ? Array.from({length: batch.eggs}, (_, i) =>
              `<ellipse cx="${260 + (i % 4) * 10 + Math.floor(i / 4) * 4}" cy="${88 - Math.floor(i / 4) * 8}" rx="5" ry="7" fill="#fff7db" stroke="#e7c18c"/>`,
          ).join('')
        : '';
    return `<svg viewBox="0 0 360 108" class="coop-art" aria-hidden="true">
        <rect width="360" height="108" fill="${night ? '#35485f' : '#f8dfae'}"/>
        <circle cx="121" cy="33" r="21" fill="${night ? '#fff3c8' : '#fff1c7'}"/>
        <path d="M0 51Q61 26 134 61Q226 16 360 49V108H0" fill="${night ? '#466969' : '#93b28a'}"/>
        <path d="M0 73Q120 37 360 71V108H0" fill="${night ? '#5e804b' : '#a8be63'}"/>
        <path d="M0 56H241M0 65H241M17 45v26M77 45v26M139 45v26M200 45v26" stroke="#fff3cd" stroke-width="5"/>
        <path d="M253 74V36L291 12L329 36V74" fill="#cc7143"/>
        <path d="M250 34L291 6L334 34H355L335 13L292 6" fill="#31595a"/>
        <path d="M243 37L291 5L339 37" stroke="#ffefd1" stroke-width="6" fill="none"/>
        <path d="M277 74V50Q291 32 305 50V74" fill="${night ? '#ffce79' : '#694024'}"/>
        <path d="M0 91Q133 66 360 85V108H0" fill="${night ? '#81914d' : '#cfd478'}"/>
        ${appleTree}
        ${hen(96, 94, 0.96, '#fff9e7')}${hen(174, 84, 0.79, '#e59442')}
        ${hen(133, 99, 0.39, '#ffdb62')}${hen(210, 96, 0.46, '#ffdb62')}
        <path d="M251 88Q270 63 298 88" stroke="#9a6030" stroke-width="3" fill="none"/>
        ${eggs}<path d="M245 87H304L296 100H252Z" fill="#ac622c"/>
        <path d="M247 88H303M251 94H298" stroke="#e6a553" stroke-width="4"/>
        <path d="M23 81h2M42 90h2M61 76h2M225 88h2M329 98h2M342 83h2" stroke="#fff4db" stroke-width="5" stroke-linecap="round"/>
    </svg>`;
}

function nestOutput(plan) {
    return plan.eggs + ' 枚蛋' + (plan.compost ? ' · ' + plan.compost + ' 份堆肥' : '');
}

function coopSummary(now) {
    const batch = nest(now);
    const text = !batch ? '喂食与放养' : batch.ready ? nestOutput(batch) : live(batch.done);
    const collect = batch?.ready ? btn('coop', '收蛋', 'positive') : '';
    return line(ico(6) + '鸡舍', text, collect + btn('coopPanel', '去鸡舍'));
}

function rationRow(ration, index, now) {
    const plan = rationPlan(index);
    const heading = ration.name + ' · ' + timeText(ration.length * MIN).trim();
    const when = timeOfDay(now + ration.length * MIN, now);
    const action = plan.locked
        ? '<span class="yard-needed">需放养坪</span>'
        : btn(
              'feed/' + index,
              (index ? '放养' : '喂食') +
                  `<small data-feed-minutes="${ration.length}">${when} 收蛋</small>`,
              'make-job' + (index && have(ration.cost) ? ' positive' : ''),
              !have(ration.cost),
          );
    return line(heading, inv(ration.cost, true) + '<br>' + nestOutput(plan), action);
}

function yardRow(plot) {
    const price = structures[pastureId][1];
    if (plot == null) {
        return line(
            '建一块放养坪',
            '占一格，解锁两种放养餐。靠近苹果树可多收一枚蛋。',
            btn('b' + pastureId, money(price), '', farm.coins < price),
        );
    }
    const hint = inOrchard(plot) ? '树荫下放养，每餐多一枚蛋' : '周围八格种苹果树，放养多收一枚蛋';
    return line('放养坪 · ' + cellName(plot), hint, btn('moveYard', '搬迁'));
}

function grainSupply(now) {
    const parcel = readPost().find((stamp) => stamp.endsWith('/practice'));
    if (parcel) {
        return line('小满的麦袋', '小麦 × 2', btn('claim/' + parcel, '拆开', 'positive'));
    }
    if (farm.stock[1] >= 2) {
        return '';
    }
    const sent = farm.claimed.some((stamp) =>
        stamp.endsWith('/practice') && Number(stamp.split('/')[0].replaceAll('-', '')) === today(now),
    );
    const sow = btn('s1', '种小麦', '', farm.coins < seedPrice[1]);
    const study = sent ? '' : btn('desk/practice', '做道新题');
    return line('补充小麦', sent ? '仓库 × ' + farm.stock[1] : '今日题库练习可收两份小麦', sow + study);
}

function coopPanel(now) {
    const plot = pasture();
    const batch = nest(now);
    const scene = coopLandscape(batch, inOrchard(plot), now);
    const heading = !batch ? '选一餐' : batch.ready ? '鸡蛋装好啦' : rations[batch.index].name;
    const detail = !batch
        ? '仓库　小麦 ' + farm.stock[1] + '　鸡蛋 ' + farm.stock[6]
        : nestOutput(batch) + (batch.shade ? '（含树荫加成）' : '');
    const action = !batch ? '' : batch.ready
        ? btn('coop', '收蛋', 'positive')
        : `<div class="nest-due"><b>${timeOfDay(batch.done, now)} 收蛋</b><small>还要 ${live(batch.done)}</small></div>`;
    const meals = batch ? '' : rations.map((ration, index) => rationRow(ration, index, now)).join('');
    const dock = farm.hold?.day === today(now) ? btn('dock', '看货单') : '';
    return `<section class="coop-sheet">
        ${scene}
        <div class="coop-current"><div><b>${heading}</b><small>${detail}</small></div>${action}</div>
        ${meals}
        ${yardRow(plot)}
        ${grainSupply(now)}
        <div class="coop-links">${btn('coopQuiz', '算算养鸡这笔账')}${btn('gear', '去工坊')}${dock}</div>
    </section>`;
}
