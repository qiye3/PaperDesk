const pic = (body) =>
    `<svg aria-hidden="true" viewBox="0 0 40 40" width="32" height="32" fill="none" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ico = (i) => {
    const icons = {
        hand: '<path fill="#f4bd7e" stroke="#96572e" d="M9 18Q6 12 10 11L15 18V7Q18 4 20 8V15L22 5Q25 3 27 7L26 16Q29 7 32 11L30 19Q36 11 35 18L32 28Q28 36 15 34L5 21Q4 16 9 18Z"/>',
        water: '<path stroke="#497785" stroke-width="4" d="M13 19Q10 4 23 7T33 24M12 24L5 12"/><path d="M10 15H33L30 33H13Z" fill="#7cbbcf" stroke="#356577"/><path d="M16 20H26M5 10L2 13" stroke="#ecffff"/><path d="M3 18Q-1 26 5 24T3 18Z" fill="#419bc8"/>',
        seed: '<path d="M19 36Q26 23 12 15M20 24L29 13" stroke="#446b35" stroke-width="3"/><path d="M20 21Q1 21 4 5Q20 4 20 21" fill="#8fb439" stroke="#547e3b"/><path d="M22 22Q21 8 36 8Q37 21 22 22" fill="#459365" stroke="#296d4c"/>',
        build: '<path d="M10 34L27 14" stroke="#945938" stroke-width="8"/><path d="M10 34L27 14" stroke="#d9a45f" stroke-width="4"/><path d="M14 7L19 4 36 18 30 25 17 14 10 14 6 18Z" stroke="#334d56" fill="#80959a"/>',
        compost:
            '<path fill="#cea26b" stroke="#935e35" d="M15 13L10 5H30L25 13Q44 37 21 36Q-3 37 15 13Z"/><path d="M13 13H27" stroke="#785330"/><path d="M20 30Q10 21 27 18Q29 28 20 30" fill="#fdf6d8"/>',
        remove: '<path stroke="#885630" stroke-width="5" d="M12 30L29 10M25 5L35 13"/><path d="M5 35Q1 25 13 19L21 27Q18 37 5 35Z" fill="#819699" stroke="#38525a"/>',
        coin: '<circle cx="20" cy="20" r="16" fill="#ffc446" stroke="#c17d28"/><circle cx="20" cy="20" r="11" stroke="#ffe9a0"/><path fill="#b97a21" d="M20 12L26 20 20 28 14 20Z"/>',
        sun: '<circle cx="20" cy="20" r="9" fill="#f2b340"/><path d="M20 3V6M3 20H6M34 20H37M20 34V37M8 8L11 11M29 29L32 32M8 32L11 29M32 8L29 11" stroke="#ce8e37" stroke-width="3"/>',
        moon: '<path fill="#ebba57" d="M25 4Q5 19 34 30C12 44-9 8 25 4"/>',
        book: '<path stroke="currentColor" d="M20 32Q13 26 4 28V8Q13 6 20 12Q27 6 36 8V28Q26 26 20 32ZM20 12V32"/>',
        market: '<path d="M7 17V33H33V17M6 17L10 7H30L35 17Q32 23 27 17Q24 23 20 17Q16 23 13 17Q10 23 6 17ZM15 33V24H24V33" stroke="currentColor"/>',
        gear: '<path d="M4 32L15 21M14 10L30 29M7 14L17 5 24 9 16 18ZM24 18L33 8M26 32L31 27 36 32 31 37Z" stroke="currentColor"/>',
        farm: '<path d="M4 17L12 7H27L36 17M8 17V34H32V17M14 34V20H26V34M14 20L26 34M26 20L14 34M18 13H22" stroke="currentColor"/>',
        orders: '<path d="M6 11H34V31H6ZM6 11L20 22 34 11" stroke="currentColor"/>',
        basket: '<path d="M5 17H35L30 34H10ZM11 17L20 5 29 17M16 22V29M24 22V29" stroke="currentColor"/>',
        clock: '<circle cx="20" cy="20" r="15" stroke="currentColor"/><path d="M20 9V20L27 24" stroke="currentColor"/>',
    };
    if (icons[i]) {
        return pic(icons[i]);
    }
    const leaf = '<path d="M20 14Q7 12 10 5Q19 4 20 14M20 14Q21 2 31 4Q31 12 20 14" fill="#548646"/>';
    if (i === 0) {
        return pic(
            leaf +
                '<path d="M12 13Q20 9 28 13Q29 21 15 37Q10 28 12 13" fill="#f08a35"/><path d="M12 19L18 21M22 23L25 24M13 27L16 28" stroke="#c96220"/>',
        );
    }
    if (i === 1 || i === 3) {
        return pic(
            '<path d="M10 36L26 7" stroke="#788839"/>' +
                [0, 1, 2, 3]
                    .map(
                        (j) =>
                            `<ellipse cx="${14 + j * 3}" cy="${23 - j * 5}" rx="4" ry="6" fill="${colors[i]}"/><ellipse cx="${22 + j * 3}" cy="${26 - j * 5}" rx="5" ry="3" fill="${i === 1 ? '#efa832' : '#b299d9'}"/>`,
                    )
                    .join(''),
        );
    }
    if (i === 5) {
        return pic(
            '<path d="M19 37V22" stroke="#418049" stroke-width="3"/>' +
                Array.from(
                    {length: 9},
                    (_, j) =>
                        `<circle cx="${20 + 10 * Math.sin(j * 0.7)}" cy="${16 + 10 * Math.cos(j * 0.7)}" r="5.4" fill="#f4b31d"/>`,
                ).join('') +
                '<circle cx="20" cy="16" r="7" fill="#835428"/>',
        );
    }
    if ([2, 4, 13].includes(i)) {
        return pic(
            `<ellipse cx="20" cy="23" rx="15" ry="13" fill="${colors[i]}"/><ellipse cx="15" cy="19" rx="4" ry="3" fill="#fff" opacity=".45"/>${leaf}`,
        );
    }
    if (i === 6) {
        return pic('<path d="M20 3C8 3-2 35 20 36C42 35 32 3 20 3" fill="#f1d6ad" stroke="#c49967"/>');
    }
    if (i === 12) {
        return pic('<path d="M3 17H37L32 31Q21 37 8 31Z" fill="#d78537" stroke="#924626"/>' +
            '<ellipse cx="20" cy="17" rx="17" ry="8" fill="#bd532a" stroke="#e4a14c" stroke-width="4"/>' +
            '<path d="M7 14L21 23M14 11L31 21M29 12L12 22M34 15L22 23" stroke="#ffe095" />');
    }
    if (i === 9) {
        return pic(
            '<path d="M5 28Q-2 6 20 9Q40 7 35 28L30 32H9Z" fill="#d98c42"/><path d="M10 12L14 20M19 10L23 18M28 11L32 18" stroke="#ffe0a8"/>',
        );
    }
    if (i === 8) {
        return pic('<path d="M11 6Q17 3 21 7Q26 2 29 6L26 13Q37 25 34 33Q18 40 6 33Q3 25 14 13Z" fill="#fff6d4" stroke="#ad743e"/>' +
            '<path d="M12 13H28" stroke="#985329"/><path d="M20 30V18M20 26L15 22M20 26L25 22" stroke="#35808c"/>');
    }
    return pic(
        `<rect x="9" y="10" width="22" height="25" rx="6" fill="${colors[i]}"/><rect x="9" y="6" width="22" height="6" rx="2" fill="#886142"/><path stroke="#fff6cf" stroke-width="7" d="M10 23H30"/>`,
    );
};
const btn = (op, s, cl = '', off = false) =>
    `<button data-op="${op}" class="${cl}" ${off ? 'disabled' : ''}>${s}</button>`;
const inv = (list, check = false) =>
    list
        .map(
            ([i, q]) =>
                `<span class="num ${check && farm.stock[i] < q ? 'low' : ''}" title="${cropNames[i]}">${ico(i)}${check ? farm.stock[i] + '/' : ''}${q}</span>`,
        )
        .join('');
const money = (q) => `<span class="num">${ico('coin')}${q}</span>`;
const toolset = [
    ['hand', '采收'],
    ['seed', '播种'],
    ['water', '浇水'],
    ['compost', '施肥'],
    ['build', '建设'],
    ['remove', '清理'],
];
const menus = [
    ['market', '集市'],
    ['gear', '工坊'],
    ['orders', '委托'],
    ['farm', '农场'],
    ['book', '练习'],
];
const title = (t) =>
    toolset.find((m) => m[0] === t)?.[1] ||
    (t.startsWith('s') ? cropNames[+t.slice(1)] : t.startsWith('b') ? structures[+t.slice(1)][0] : '搬迁');
const hasOrder = () => farm.orders.some((id) => have(sheets[id][1]));
const getSun = () => (light(farmNow()) === 'night' ? 'moon' : 'sun');
function hud() {
    if (garden) {
        gardenHud();
        return;
    }
    const now = farmNow();
    $('#top').innerHTML =
        `<div class="chip timeChip">${btn('info', ico(getSun()) + '<b id="wall">' + clockText(now) + '</b><span>' + dayText(now) + '</span>')}<i></i>${money(farm.coins)}</div>
 <div class="chip menu">${menus.map(([t, l]) => btn(t, ico(t) + '<span>' + l + '</span>', (t === 'book' && readPost().length) || (t === 'orders' && hasOrder()) || (t === 'gear' && (nest(now)?.ready || farm.jobs.some((j) => j.done <= now))) ? 'dot' : '')).join('')}</div>`;
    $('#bar').innerHTML =
        toolset
            .map(([t, l]) => {
                const sel =
                    t === tool ||
                    (t === 'seed' && tool.startsWith('s')) ||
                    (t === 'build' && tool.startsWith('b'));
                return btn(
                    t,
                    (sel && tool.startsWith('s') ? ico(+tool.slice(1)) : ico(t)) +
                        '<span>' +
                        (sel ? title(tool) : l) +
                        '</span>' +
                        (t === 'compost' ? '<em>' + farm.fert + '</em>' : ''),
                    sel ? 'picked' : '',
                );
            })
            .join('') +
        '<i></i>' +
        btn('undo', '↶', 'undo', !undo.length);
    $('#batch').innerHTML =
        `${tool === 'water' ? btn('waterall', '全部浇水', 'positive') : tool === 'hand' ? (deckFocus ? deckRibbon() : fieldRibbon(now)) : tool === 'move' ? btn('hand', '取消搬迁') : tool.startsWith('s') ? btn('sowall', '播满空地', 'positive') : ''}`;
    $('#corner').innerHTML = sceneTools();
}
const tabTitles = {
    seed: '种子铺',
    build: '营造铺',
    market: '港口集市',
    gear: '农场工坊',
    orders: '村民委托',
    ride: '顺风车站',
    dock: '码头订货',
    farm: '麦穗湾',
    book: '田间练习',
    info: '农场日历',
    cell: '地块',
    coop: '鸡舍',
};
function live(t) {
    return `<span data-due="${t}">${timeText(t - farmNow())}</span>`;
}
const line = (s, d, actions) =>
    `<div class="line"><div><b>${s}</b><small>${d}</small></div><div class="actions">${actions}</div></div>`;
function seedShop() {
    return (
        bedEntry() + seedShopLink() +
        `<div class="seedgrid">${minutes.map((m, i) => btn('s' + i, ico(i) + `<b>${cropNames[i]}</b><small>${timeText(m * MIN)}${i === 2 ? ' · 三茬' : ''}</small>${money(seedPrice[i])}`, 'seedCard', seedPrice[i] > farm.coins)).join('')}</div>` +
        (!farm.coins ? btn('relief', '领取一枚播种币', 'positive') : '') +
        `<details><summary>耕种规则</summary><p>播种后浇一次水即可，换种其他作物能省 15% 时间。成熟后等待采收。番茄再收两茬，每茬 30 分钟，每次重新浇水。堆肥使本茬多收一份。</p></details>`
    );
}

function buildingShop() {
    return shoreEntry() + gardenEntry() + deckEntry() + irrigationEntry() + structures
        .map(([n, c, d], i) => {
            if ([canalId, archId, benchId].includes(i)) {
                return '';
            }
            if (i === pastureId && pasture() != null) {
                return line(n + ' · ' + cellName(pasture()), d, btn('coopPanel', '去鸡舍'));
            }
            return line(n, d, btn('b' + i, c ? money(c) : '免费', '', c > farm.coins));
        })
        .join('');
}

function marketPanel(t) {
    const {need, stops} = kitchenDemand(t);
    const returnLink = stops.some((row) => row.key === 'build0') ? shoreEntry() : '';
    const rows = farm.stock.map((q, i) => {
        if (!q) {
            return '';
        }
        const available = surplus(i, need);
        const kept = q > available ? ' · 已留 ' + (q - available) : '';
        const label = (available === q ? '全卖 ' : '卖余量 ') + price(i, t) * available;
        return line(ico(i) + cropNames[i] + ' × ' + q, '单价 ' + price(i, t) + kept,
            btn('sell/' + i, '卖一份') + btn('all/' + i, label, '', !available));
    }).join('');
    return (
        `<div class="banner">今日收购 · ${cropNames[today(t) % 6]}　${money(price(today(t) % 6, t))}</div>` +
        returnLink + skiffEntry(t) + (rows || '<p>仓库空置</p>') +
        (stops.length ? btn('pack/open', '调整留货') : '') +
        (!farm.coins ? btn('relief', '领取一枚播种币', 'positive') : '')
    );
}

function ordersPanel() {
    return (
        dockPreview(farmNow()) +
        packingLink() +
        deliveryPost(farm.orders.map((id) => sheets[id][1]), sheets[farm.pinned]?.[1]) +
        ticketPicker('orders') +
        farm.orders
            .map((v, i) => {
                const [name, req] = sheets[v];
                const bonus = availableTickets() ? rideBonus(orderValue(req, false)) : 0;
                const badge = bonus ? '<span class="ride-plus">+' + bonus + '</span>' : '';
                return line(
                    name + badge,
                    inv(req, true),
                    btn('pin/' + v, farm.pinned === v ? '取消留货' : '留货') +
                        btn('order/' + i, '交付 ' + money(orderValue(req)), 'positive', !have(req)),
                );
            })
            .join('') +
        '<p>交付另得一份堆肥。留货后，批量出售会保留这单需要的货物。</p>'
    );
}

function recipeCost(product, ingredients) {
    const raw = ingredients.reduce((sum, [id, count]) => sum + count * price(id), 0);
    const margin = price(product) - raw;
    const caption = margin >= 0 ? '加工多卖' : '直接卖原料多得';
    return `<small>按今日价，${caption} ${Math.abs(margin)} 金币</small>`;
}

function workshopPanel(now) {
    const opening = nextOpening(now);
    const recipes = crafts.map((_, index) => recipeRow(index, opening, now)).join('');
    const freightLink =
        farm.hold?.day === today(now)
            ? btn(
                  'dock',
                  routeFor(now).name + ' · ' + loadNames[farm.hold.tier] + '<span>查看货单 ›</span>',
                  'return-dock',
              )
            : '';
    const workshop = schedulePanel(now) + freightLink + '<h3>加工配方</h3>' + recipes;
    const granaryLink = btn('grain/open', grainSack() + '风车谷仓<span>磨面 · 喂鸡 ›</span>', 'packing-link');
    const entrance = farm.level >= 2 ? '<div class="mill-shops">' +
        btn('grain/open', grainSack() + '风车谷仓 ›', 'packing-link') +
        btn('bake/open', ico(9) + '海风烘焙坊 ›', 'packing-link') + '</div>' : granaryLink;
    return entrance + coopSummary(now) + workshop;
}

function projectPanel() {
    return (
        shoreEntry() + btn('cart/open', ico('basket') + '收成小车', 'cart-open') +
        (farm.timber ? '<div class="banner">建材箱 × ' + farm.timber + '　·　工程减免 40 金币</div>' : '') +
        projects
            .map(([nm, c, req, d], i) => i === 0 ? '' :
                line(
                    nm,
                    d + (farm.level === i ? '<br>' + inv(req, true) : ''),
                    i === farm.level
                        ? btn(
                              'project',
                              money(projectCost(projects[i])),
                              'positive',
                              farm.coins < projectCost(projects[i]) || !have(req),
                          )
                        : i > farm.level
                          ? '待开放'
                          : '已落成',
                ),
            )
            .join('') +
        '<h3>农场手记</h3>' +
        farm.fieldBook
            .slice(0, 10)
            .map(([time, t]) => `<p>${clockText(time)}　${t}</p>`)
            .join('') +
        btn('info', '农场日历')
    );
}

function calendarPanel(t) {
    return `<div class="banner">${dayText(t)}　${clockText(t)}　·　本地时间</div>${line('待浇水', fields.filter((n) => item(n)?.crop && item(n).at == null).length + ' 格', btn('waterall', '浇水'))}${line('待采收', producingPlots().filter((n) => finished(item(n))).length + ' 格', btn('harvestall', '采收'))}<h3>接下来</h3>${producingPlots()
        .filter((n) => due(item(n)) < Infinity && !finished(item(n)))
        .sort((a, b) => due(item(a)) - due(item(b)))
        .slice(0, 5)
        .map((n) =>
            line(
                cellName(n) + '　' + cropNames[item(n).id ?? 13],
                new Date(due(item(n))).toLocaleString('zh-CN', {
                    month: 'numeric',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                }),
                live(due(item(n))),
            ),
        )
        .join(
            '',
        )}<details><summary>时间与操作</summary><p>跟随设备本地时钟。关闭后，已浇水作物与工坊按实际经过时间继续，成熟或完工后等待领取。每天零点刷新集市。画面随时段和月份变化。</p><p>选工具后可拖动批量操作，右键拖动旋转，按住 Shift 拖动平移，滚轮缩放。点农舍、风车、鸡舍进入对应菜单。</p></details>`;
}

function contents(id) {
    const t = farmNow();
    if (id === 'bed') {
        return visitBed(t);
    }
    if (id === 'seed') {
        return seedShop();
    }
    if (id === 'build') {
        return buildingShop();
    }
    if (id === 'market') {
        return marketPanel(t);
    }
    if (id === 'dock') {
        return dockPanel(t);
    }
    if (id === 'ride') {
        return stationPanel(t);
    }
    if (id === 'orders') {
        return ordersPanel();
    }
    if (id === 'coop') {
        return coopPanel(t);
    }
    if (id === 'gear') {
        return workshopPanel(t);
    }
    if (id === 'farm') {
        return projectPanel();
    }
    if (id === 'info') {
        return calendarPanel(t);
    }
    if (id === 'cell') {
        return inspectPlot();
    }
    if (id === 'book') {
        return practice();
    }
    return '';
}
function openPanel(which) {
    if (which === 'book' && drill?.kind === 'canal') {
        showCanalQuiz();
        return;
    }
    focusClear();
    ledger = which;
    const reading = which === 'cell' && item(selected)?.b === benchId;
    const move = reading ? btn('move', '搬迁', 'move-bench') : '';
    const title = reading ? '海边长椅' : which === 'bed' ? bedFlags[activeBed].name :
        which === 'book' && drill ? quizModes[drill.kind].title : tabTitles[which];
    // 鸡舍和地块的操作栏放在另一侧，给正在观察的设施留出视野。
    const showCoop = which === 'coop' || (which === 'book' && drill?.kind === 'coop');
    const left = which === 'bed' ? lens.isOnRight(flagLocation(farm.beds[activeBed])) :
        which === 'ride' ? !flat && lens.isOnRight(156) :
        showCoop ? lens.isOnRight(pasture()) : which === 'cell' && lens.isOnRight(selected);
    $('#side').classList.toggle('on-left', left);
    $('#side').hidden = false;
    $('#side').scrollTop = 0;
    $('#side').innerHTML =
        `<header><strong>${title || ''}${which === 'cell' ? ' · ' + cellName(selected) : ''}</strong>${move}${btn('close', '×')}</header><div id="list" data-day="${today(farmNow())}">${contents(which)}</div>`;
}
function closePanel() {
    benchTraining = null;
    flowerTraining = null;
    ledger = '';
    $('#side').hidden = true;
    $('#side').replaceChildren();
}
function hivePanel() {
    const flowers = flowersInReach(selected);
    const ready = flowers.filter((plot) => finished(item(plot))).length;
    const remaining = nectarPerJar - farm.nectar;
    const drops = Array.from(
        {length: nectarPerJar},
        (_, index) => `<i class="drop ${index < farm.nectar ? 'filled' : ''}"></i>`,
    ).join('');
    return (
        line('蜂箱', `周围有 ${flowers.length} 格花，${ready} 格可采`, btn('move', '搬迁')) +
        `<div class="honeycomb">${drops}<b>再采 ${remaining} 格酿一罐</b></div>` +
        line(ico(7) + '蜂蜜 × ' + farm.stock[7], '全岛蜂箱合酿', btn('gear', '做香草蜜')) +
        btn('study', '算算能酿几罐', 'positive') +
        ' ' +
        btn(onDeck(selected) ? 'flower/open' : 'seed', '种花')
    );
}

function inspectPlot() {
    if (onDeck(selected) && farm.deck) {
        return deckInspect();
    }
    const c = item(selected);
    if (!canUse(selected)) {
        return shoreEntry();
    }
    const owner = bedAt(selected);
    const link = owner < 0 ? '' : btn('visitBed/' + owner, bedFlags[owner].name);
    if (!c) {
        return (
            link +
            (wet(selected) ? '<p>自动供水</p>' : '') +
            btn('seed', '选择种子', 'positive') +
            ' ' +
            btn('build', '建设') +
            (farm.history[selected] != null ? '<p>上茬 · ' + cropNames[farm.history[selected]] + '</p>' : '')
        );
    }
    if (c.crop) {
        const ripe = finished(c);
        return (
            line(
                ico(c.id) + cropNames[c.id],
                ripe ? '已成熟' : c.at == null ? '待浇水' : live(due(c)),
                ripe
                    ? btn('one', '采收')
                    : c.at == null
                      ? btn('onewater', '浇水', 'positive')
                      : clockText(due(c)) + ' 成熟',
            ) +
            line(
                '本茬产量',
                c.rich ? '已施肥' : '未施肥',
                btn('addfert', '施肥 × 1', '', c.rich || ripe || !farm.fert),
            ) +
            (c.rotate ? '<p>轮作 · 生长期缩短 15%</p>' : '') +
            btn('study', '田间练习', 'positive') + ' ' + link
        );
    }
    if (c.b === 1) {
        return hivePanel();
    }
    if (c.b === benchId) {
        return benchPanel(c);
    }
    const downstream = c.b === canalId || isPump(selected) ? disconnectedBranches(selected) : 0;
    const notice = downstream ? '<br>单独拆除会使 ' + downstream + ' 格水渠断流' : '';
    if (c.b === canalId) {
        const name = c.bridge ? '水渠 · 木桥' : '水渠';
        const active = waterNetwork().supplied.has(selected);
        const hint = active ? '已通水 · 上下左右自动浇灌' : '断流 · 可以重新接水';
        return line(name, hint + notice, btn('move', '搬迁')) + irrigationEntry();
    }
    const [name, , d] = structures[c.b];
    return (
        line(name, d + notice, btn('move', '搬迁')) +
        (isPump(selected) ? irrigationEntry() : '') +
        (c.b === 2 ? line('苹果', live(due(c)), btn('one', '采收', '', !finished(c))) : '') +
        btn('study', '田间练习')
    );
}
let messageTimer;
function notify(s) {
    const e = $('#toast');
    e.hidden = false;
    e.textContent = s;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => (e.hidden = true), 2300);
}
