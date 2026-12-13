const walkPrice = [6, archId, benchId].reduce((sum, id) => sum + structures[id][1], 0);
const gardenShelf = ['walk', ...gardenTools, 'erase'];

function gardenName(id) {
    if (id === 'walk') {
        return '花廊一角';
    }
    return id === 'erase' ? '还原' : nurseryLabel(id) || structures[id][0];
}

function gardenCost(id) {
    if (id === 'walk') {
        return walkPrice;
    }
    return id === 'erase' || potSpec(id, 0) ? 0 : structures[id][1];
}

function gardenIcon(b, style) {
    const {flower, wood, trim, roof, stone} = gardenColors[style];
    const leaves = `<path d="M7 12L8 7L16 5L20 7L27 4L34 11" stroke="#629147" stroke-width="8" fill="none"/>
        <path d="M5 12h1M14 6h1M23 8h1M32 9h1M33 18h1" stroke="${flower}" stroke-width="6"/>`;
    const arch = `<path d="M7 34V13L20 6L33 13V34" fill="none" stroke="${wood}" stroke-width="5"/>
        <path d="M4 33H10M30 33H36" stroke="${trim}" stroke-width="6"/>${leaves}
        <path d="M20 10V16" stroke="#79513b"/><circle cx="20" cy="18" r="3" fill="#ffcd52"/>`;
    const bench = `<path d="M10 15V33M30 15V33" stroke="#354958" stroke-width="3"/>
        <path d="M5 10H35V20H5ZM5 23H35L38 28H2Z" fill="${wood}"/>
        <rect x="21" y="13" width="9" height="10" rx="2" transform="rotate(-9 25 18)" fill="${flower}"/>`;
    const icons = {
        walk: arch + `<g transform="translate(13 17) scale(.6)">${bench}</g>`,
        erase: '<path fill="#d09175" d="M4 23L22 5L36 18L19 35H14Z"/><path d="M4 23L13 14L27 27L19 35H14Z" fill="#94a8a6"/><path d="M14 35H36" stroke="#4b695e"/>',
        2: '<path d="M20 13V35" stroke="#936038" stroke-width="5"/><circle cx="20" cy="16" r="13" fill="#75a345"/><path d="M14 11h1M24 21h1M26 12h1M12 21h1" stroke="#d75a39" stroke-width="6"/>',
        3: `<path fill="${stone}" d="M4 36L13 5H27L36 36Z"/><path d="M11 14H29M8 24H32M19 24V36M20 5V14" stroke="#fff4de"/>`,
        4: `<path d="M4 15H36M4 27H36" stroke="${wood}" stroke-width="5"/>
            <path d="M9 8V33M20 8V33M31 8V33" stroke="#b18c62" stroke-width="7"/>
            <path d="M9 8V33M20 8V33M31 8V33" stroke="${trim}" stroke-width="5"/>`,
        5: `<path d="M7 31Q0 16 18 16L30 11Q43 30 24 34" fill="#6a994f"/>
            <path d="M9 20h1M18 11h1M29 18h1M21 24h1" stroke="${flower}" stroke-width="13"/>
            <path d="M9 20h1M18 11h1M29 18h1M21 24h1" stroke="#fff9bd" stroke-width="4"/>`,
        6: `<path d="M20 9V34M15 34H25" stroke="${wood}" stroke-width="5"/>
            <rect x="12" y="10" width="16" height="14" rx="3" fill="#ffce5a" stroke="#755335"/>
            <path d="M7 11L20 3L33 11Z" fill="#334e50"/><path d="M19 14V19" stroke="#fffcd5"/>`,
        7: `<path d="M6 32V17L20 6L34 17V32Z" fill="#f8e3bb"/><path d="M4 18L20 5L36 18" fill="none" stroke="${roof}" stroke-width="5"/>
            <path d="M11 32V21H18V32" fill="#916044"/><path d="M24 23H27" stroke="#5a8b8a" stroke-width="6"/>`,
        [archId]: arch,
        [benchId]: bench,
    };
    return pic(icons[b]);
}

function gardenEntry() {
    const count = Object.keys(farm.gardenDraft || {}).length;
    const label = count ? '继续草图 · ' + count + ' 格' : '沿路种花 · 布置庭院';
    const stamp = readPost().find((letter) => letter.endsWith('/mock'));
    const letter = stamp ? line('木匠的建材箱', rewardLabel('mock'), btn('claim/' + stamp, '拆开')) : '';
    return `<button class="garden-entry" data-op="garden/open">${gardenIcon('walk', 2)}
        <span><b>庭院布置</b><small>${label}</small></span><strong>›</strong></button>${letter}`;
}

function gardenBrush(brush) {
    const cost = gardenCost(brush);
    const label = gardenName(brush);
    const detail = brush === 'walk' ? '路灯、花拱门和长椅' : brush === 'erase' ? '撤回这格草图' : structures[brush][2];
    return `<button data-op="garden/brush/${brush}" title="${detail}" aria-pressed="${garden.brush === brush}">
        ${gardenIcon(brush, garden.style)}<span>${label}</span>${cost ? '<small>' + cost + '</small>' : ''}</button>`;
}

function gardenBudget(quote) {
    if (quote.price - flowerCost(garden.draft) < 40) {
        return '';
    }
    if (farm.timber) {
        return `<button class="garden-discount" aria-pressed="${garden.useBox}" data-op="garden/box">
            ${garden.useBox ? '✓ ' : ''}建材箱 −40</button>`;
    }
    if (readPost().some((stamp) => stamp.endsWith('/mock'))) {
        return btn('garden/post', '存图拆信');
    }
    if (!claimedToday('mock', farmNow())) {
        return '<button data-op="garden/mock" title="保存草图，去选模拟试卷。交卷后可收建材箱">存图选卷</button>';
    }
    return '';
}

function gardenHud() {
    const {draft, style, brush, turn, compare} = garden;
    const quote = gardenQuote(draft, garden.useBox, garden.deck);
    const creating = garden.deck && !farm.deck;
    const changed = creating || quote.count;
    const saved = garden.deck ? farm.deckDraft : farm.gardenDraft;
    const balance = farm.coins - quote.due;
    const budget = compare ? '' : gardenBudget(quote);
    const label = balance < 0 ? '差 ' + money(-balance) : '建成' + (quote.due ? money(quote.due) : '');
    const palette = gardenColors.map(({name, flower}, i) =>
        `<button data-op="garden/style/${i}" aria-pressed="${style === i}" title="${name}" aria-label="${name}">
            <span style="background:${flower}"></span></button>`,
    ).join('');
    const rotate = ['walk', 4, archId, benchId, 7].includes(brush);
    const arrow = ['↓', '→', '↑', '←'][turn];
    const hint = gardenName(brush) + (brush === 'walk' ? ' · 3 格' : '');
    const gridLabel = garden.deck ? '平面图' : '田垄图';
    const plan = supports3D ? btn('garden/view', flat ? '回到岛上' : gridLabel) : '';
    const shelf = garden.deck ? gardenShelf.filter((b) => b !== 2) : gardenShelf;
    const description = garden.nursery ? nurseryHint(draft) :
        `${brush === 'erase' || brush === 2 ? '' : palette}<b>${hint}</b>${rotate ? btn('garden/turn', '旋转 ' + arrow) : ''}`;
    const picker = `<div class="garden-options chip">
        ${description}
        <i></i>${btn('garden/back', '<span aria-label="撤销" title="撤销">↶</span>', 'step', !garden.past.length)}
        ${btn('garden/forward', '<span aria-label="重做" title="重做">↷</span>', 'step', !garden.future.length)}
    </div>`;
    const focus = document.activeElement?.dataset.op;
    $('#design').innerHTML = `<div class="garden-top">
        <div class="chip"><b>${garden.nursery ? '灯塔花圃' : garden.deck ? '灯塔花台' : '庭院布置'}</b>${plan}${btn('garden/compare', compare ? '看草图' : '看原貌', '', !quote.count)}</div>
        <div class="chip">${money(farm.coins)}${btn('garden/save', '存图退出', '', !changed && !saved)}
            ${btn('garden/finish', label, 'positive', compare || !changed || balance < 0)}
            <button data-op="garden/cancel" aria-label="取消修改" title="取消修改">×</button></div>
    </div>
    <div class="garden-bottom">
        ${garden.deck && !compare ? deckPatternsHTML() : ''}
        <div class="garden-subrow">${compare ? btn('garden/compare', '原貌 · 返回草图', 'positive') : picker}
            ${budget ? '<div class="garden-extra chip">' + budget + '</div>' : ''}
        </div>
        <div class="garden-shelf chip">${garden.nursery ? nurseryTools() : shelf.map(gardenBrush).join('')}</div>
    </div>`;
    if (focus?.startsWith('garden/')) {
        $(`#design [data-op="${focus}"]`)?.focus({preventScroll: true});
    }
}

function openGarden(deck = false, flowers = false) {
    select('hand');
    const {draft, blocked} = restoreGarden(deck);
    const preview = deck && !farm.deck && !farm.deckDraft;
    const nursery = deck && (flowers || Object.values(draft).some(floralSpec));
    garden = {
        deck, nursery, draft: preview ? (nursery ? nurseryPattern(0, {}) : deckPattern(0)) : draft,
        brush: nursery ? 'p3' : 'walk', style: preview ? 1 : 2, turn: 0,
        compare: false, useBox: false, past: [], future: [],
    };
    if (deck || deckFocus) {
        setGardenCamera(deck);
    }
    document.body.classList.add('designing');
    document.body.classList.toggle('designing-deck', deck);
    if (blocked) {
        notify('跳过了 ' + blocked + ' 格已占用的地方');
    }
    paintAll();
}

function exitGarden() {
    if (garden.deck && !farm.deck) {
        setGardenCamera(false);
    }
    garden = null;
    document.body.classList.remove('designing', 'designing-deck');
    $('#design').replaceChildren();
    focusClear();
    paintAll();
}

function gardenStamp(n) {
    return gardenPlacement(n, garden.brush, garden.style, garden.turn);
}

function updateGarden() {
    if (flat) {
        paintAll();
    } else {
        lens.redrawGarden();
        gardenHud();
    }
}

function gardenPaint(plots) {
    if (garden.compare || !plots.length) {
        return;
    }
    const {draft, brush, style, turn} = garden;
    const next = drawStroke(draft, plots, brush, style, turn);
    if (JSON.stringify(draft) === JSON.stringify(next)) {
        if (plots.length === 1 && !validStamp(gardenStamp(plots[0]), draft)) {
            notify(brush === 'walk' ? '花廊需要相连的三格空地或小路' : '这里没有可修改的草图或空地');
        }
        return;
    }
    replaceSketch(next);
}

function replaceSketch(next) {
    garden.past.push(garden.draft);
    if (garden.past.length > 48) {
        garden.past.shift();
    }
    garden.future = [];
    garden.draft = next;
    if (gardenQuote(next, false, garden.deck).price - flowerCost(next) < 40) {
        garden.useBox = false;
    }
    updateGarden();
}

function gardenAction(op) {
    const [, action, value] = op.split('/');
    if (action === 'open' || action === 'deck') {
        openGarden(action === 'deck');
        return;
    }
    if (!garden) {
        return;
    }
    const deck = garden.deck;
    if (deck && (action === 'move' || $('#deck-transfer').open)) {
        transferAction(action, value);
        return;
    }
    if (deck && !garden.compare && ['flowers', 'furniture', 'layout', 'repeat'].includes(action)) {
        nurseryAction(action, value);
        return;
    }
    if (action === 'pattern' && deck && !garden.compare) {
        const next = deckPattern(Number(value));
        if (next && JSON.stringify(next) !== JSON.stringify(garden.draft)) {
            garden.style = deckPatterns[Number(value)].style;
            replaceSketch(next);
        }
        return;
    }
    if (action === 'finish') {
        if (!garden.compare && buildGarden(garden.draft, garden.useBox, deck)) {
            exitGarden();
            notify(deck ? '花台已建成' : '庭院已建成');
        }
        return;
    }
    if (['cancel', 'save', 'mock', 'post'].includes(action)) {
        if (action !== 'cancel') {
            storeGarden(garden.draft, deck);
        }
        exitGarden();
        if (action === 'mock') {
            goStudy('mock', deck ? 'deck' : 'garden');
        } else if (action === 'post') {
            openPanel('build');
        }
        return;
    }
    if (action === 'view') {
        switchPlan();
        return;
    }
    const compared = garden.compare;
    garden.compare = action === 'compare' && !compared;
    if (action === 'brush') {
        garden.brush = ['walk', 'erase'].includes(value) || potSpec(value, 1) ? value : Number(value);
    } else if (action === 'style') {
        garden.style = Number(value);
    } else if (action === 'box') {
        garden.useBox = !garden.useBox;
    } else if (action === 'turn') {
        garden.turn = (garden.turn + 1) % 4;
    } else if (action === 'back' || action === 'forward') {
        const forward = action === 'forward';
        const from = forward ? garden.future : garden.past;
        const to = forward ? garden.past : garden.future;
        if (from.length) {
            to.push(garden.draft);
            garden.draft = from.pop();
            if (gardenQuote(garden.draft, false, deck).price - flowerCost(garden.draft) < 40) {
                garden.useBox = false;
            }
        }
        updateGarden();
        return;
    }
    if (garden.compare !== compared) {
        updateGarden();
    } else {
        gardenHud();
    }
}

function gardenKey(event) {
    if ($('#deck-transfer').open) {
        if (event.key === 'Escape') {
            event.preventDefault();
            transferAction('dismiss');
            return;
        }
        const step = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -16, ArrowDown: 16}[event.key];
        if (step) {
            event.preventDefault();
            $('#deck-transfer [data-op="garden/shift/' + step + '"]')?.click();
        }
        return;
    }
    const cmd = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (cmd && key === 'z') {
        event.preventDefault();
        gardenAction(event.shiftKey ? 'garden/forward' : 'garden/back');
    } else if (key === 'escape') {
        gardenAction(garden.compare ? 'garden/compare' : 'garden/cancel');
    } else if (!cmd && key === 'r') {
        gardenAction('garden/turn');
    }
}

let benchTraining;

function benchPost() {
    const letters = readPost();
    const stamp = letters.findLast((s) => s.endsWith('/' + benchTraining)) ?? letters.at(-1);
    if (!stamp) {
        return '';
    }
    const kind = stamp.split('/')[1];
    const reward = kind === 'rush' ? '车票 × 1 · 交货加价 50%' : rewardLabel(kind);
    return `<div class="bench-mail">${ico('orders')}<span><b>${parcels[kind][0]}</b>
        <small>${reward}</small></span>${btn('claim/' + stamp, '拆信')}</div>`;
}

function bookLights() {
    return shelfColors().map((color, i) => {
        const x = [58, 111, 175, 278, 214, 308][i];
        const y = [43, 75, 61, 79, 51, 47][i];
        return `<g transform="translate(${x} ${y})">
            <g class="book-light" style="animation-delay:-${i * 1.27}s">
                <circle r="11" fill="${color}" opacity=".46"/>
                <circle r="6" fill="${color}"/><circle r="2.5" fill="#fff9bc"/>
            </g></g>`;
    }).join('');
}

function benchPanel(c) {
    const palette = gardenColors[c.style];
    const sky = light(farmNow());
    const night = sky === 'night';
    const books = shelfColors().map((color, i) => {
        const h = 24 + ((i * 17) % 13);
        return `<rect x="${24 + 12 * i}" y="${84 - h}" width="11" height="${h}" rx="2" fill="${color}"/>
            <path d="M${26 + 12 * i} ${90 - h}h7m-7 4h7" stroke="#ffeba9" stroke-width="2"/>`;
    }).join('');
    const time = desk.rushMinutes + ' 分钟' + (desk.autoGrade ? ' · AI 批改' : '');
    return `<svg class="bench-art" aria-hidden="true" viewBox="0 0 360 132">
        <rect width="360" height="132" fill="${night ? '#354960' : sky === 'gold' ? '#ffcd94' : '#b7e5df'}"/>
        <circle cx="264" cy="31" r="18" fill="#fff2c1"/>
        <path d="M0 56Q75 37 162 57T360 48V132H0" fill="${night ? '#35566d' : '#67b6ba'}"/>
        <path d="M13 61H43M56 68H92M275 58H317M266 65H298M283 71H328" stroke="#f4f3c2" stroke-width="2"/>
        <path d="M0 78Q123 92 360 78V132H0" fill="${night ? '#56724f' : '#a6bf63'}"/>
        <path d="M0 110Q128 99 360 111V132H0" fill="#dbb985"/>
        <path d="M148 40V113M264 40V113" stroke="#354a4d" stroke-width="7"/>
        <path d="M138 53H277M138 68H277M128 88H287" stroke="${palette.wood}" stroke-width="12"/>
        <rect x="225" y="54" width="33" height="29" rx="4" fill="${palette.flower}" transform="rotate(-8 241 68)"/>
        <path d="M158 80Q173 65 191 73Q204 63 221 71L222 80Q207 75 191 82Q173 77 158 80" fill="#fff7d5"/>
        <path d="M191 74V81" stroke="#ddae74" stroke-width="2"/>
        <path d="M17 83H103V110H17Z" fill="#a9683d"/><path d="M16 85H104M16 108H104" stroke="#e7ab60" stroke-width="5"/>
        ${books}
        <path d="M0 0Q201 82 360 0" stroke="#835234" stroke-width="2" fill="none"/>
        <path d="M30 11h1M96 33h1M168 40h1M225 39h1M303 24h1" stroke="#ffea99" stroke-width="8" stroke-linecap="round"/>
        <path d="M319 102Q299 86 317 67Q337 62 355 83L362 117H310Z" fill="#548049"/>
        <path d="M314 84h1M330 70h1M349 92h1M330 98h1" stroke="${palette.flower}" stroke-width="14" stroke-linecap="round"/>
        ${night ? bookLights() : ''}
    </svg>
    ${benchPost()}
    <div class="bench-choices">
        ${btn('desk/rush', ico('clock') + '<span>限时抢分<small>' + time + '</small></span>', 'positive')}
        ${btn('desk/practice', ico('book') + '做道新题')}
    </div>`;
}
