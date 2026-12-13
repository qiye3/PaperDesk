// 田地位置沿用三维岛的 16 × 12 坐标。上岸的三个地标依次是工坊、农舍和鸡舍。
function pickupPoint(plot) {
    if (onDeck(plot)) {
        return [428 + 18 * (plot % 16), 128 + 18 * ((plot - deckStart) >> 4)];
    }
    return [21 + 26 * (plot % 16), 16 + 24 * (plot >> 4)];
}

function pickupPlot(n, marks) {
    const [x, y] = pickupPoint(n);
    const c = item(n);
    const marked = marks.get(n);
    const dirt = c?.crop ? '#be8959' : c?.b === 3 ? '#f1d38c' : '#81a356';
    const tone = marked || dirt;
    const symbol = c?.crop ? ico(c.id)
        : gardenTools.includes(c?.b) ? gardenIcon(c.b, c.style ?? 0)
        : c?.b === 1 ? ico(7) : c?.b === pastureId ? ico(6)
        : c?.b === 8 ? ico('seed') : c?.b === 0 || c?.b === canalId ? ico('water') : '';
    const label = c?.crop ? cropNames[c.id] : c ? structures[c.b][0] : '空地';
    return `<g transform="translate(${x} ${y}) scale(${onDeck(n) ? .72 : 1})" opacity="${marked ? 1 : .52}">
        <title>${cellName(n)} · ${label}</title>
        <rect x="-12" y="-11" width="24" height="22" rx="5" fill="${tone}"
            stroke="${marked ? '#fffadd' : '#765436'}" stroke-width="${marked ? 2.3 : .7}"/>
        <g transform="translate(-11 -11) scale(.69)">${symbol}</g>
    </g>`;
}

function pickupCottage(x, y, roof, windowColor, chicken) {
    const bird = chicken ? `<g transform="translate(-29 3)">
        <path d="M-4 5V11M2 5V11" stroke="#714528" stroke-width="2"/>
        <path d="M-10-2Q-8-7-3-2Q2-10 6-5L6 3Q0 11-8 5Z" fill="#fff7db"/>
        <path d="M5-4L12-1L5 0Z" fill="#dda126"/><circle cx="2" cy="-3" r="1"/>
        <circle cy="-8" r="3" fill="#c44335"/></g>` : '';
    return `<g transform="translate(${x} ${y})">
        <ellipse cx="1" cy="14" rx="33" ry="6" fill="#493d2f" opacity=".18"/>
        <path d="M-21 13V-13L-4-23L22-10V13Z" fill="#fff0c4"/>
        <path d="M7-18V-29H13V-14" fill="#9a5939"/>
        <path d="M-27-6L-8-26H13L28-6H12L-8-20L-21-6Z" fill="${roof}"/>
        <path d="M-27-6L-8-24L12-6" stroke="#ffdf9d" stroke-width="2" fill="none"/>
        <path d="M-14 13V-2H-3V13" fill="#87553a"/>
        <path d="M5-2H15V7H5Z" fill="${windowColor}"/>
        <path d="M10-2V7M5 2H15" stroke="#ebe3c9" stroke-width="1.6"/>
        ${bird}</g>`;
}

function pickupMill(glass) {
    const sails = [0, 90, 180, 270].map((angle) => `<g transform="rotate(${angle})">
        <path d="M0 0V-32" stroke="#835330" stroke-width="2.8"/>
        <path d="M-1-31H-9L-6-10H-1Z" fill="#fff5cf" stroke="#ad7441" stroke-width="1"/>
    </g>`).join('');
    return `<g transform="translate(116 69)">
        <ellipse cx="0" cy="27" rx="29" ry="5" fill="#493d2f" opacity=".2"/>
        <path d="M-18 26L-11-14H11L18 26Z" fill="#ffe4ae"/>
        <path d="M-17-11L-7-25H6L17-11Z" fill="#bd5034"/>
        <path d="M-5 26V15H5V26" fill="#784632"/><path d="M-4 2H4V10H-4Z" fill="${glass}"/>
        <g transform="translate(0 -6)"><g class="pickup-blades">${sails}</g>
            <circle r="4.8" fill="#915536" stroke="#ffda97" stroke-width="2"/></g>
    </g>`;
}

function pickupMap(plan, now, focus) {
    const night = light(now) === 'night';
    const water = night ? '#375b74' : light(now) === 'gold' ? '#679e99' : '#73bfc3';
    const land = night ? '#567455' : '#a6bf63';
    const glass = night ? '#ffca55' : '#567777';
    const marks = new Map();
    const places = new Map();
    const ready = '#c8ef89';
    const waiting = '#ffe29a';
    const thirsty = '#aae1ff';
    for (const stop of plan.stops) {
        if (focus != null && stop.id !== focus) {
            continue;
        }
        const color = stop.ready ? ready : waiting;
        if (stop.plot != null) {
            marks.set(stop.plot, color);
        } else {
            const x = stop.job == null ? 321 : 116;
            if (!places.has(x)) {
                places.set(x, color);
            }
        }
    }
    for (const n of plan.dry) {
        if (focus == null || item(n).id === focus) {
            marks.set(n, thirsty);
        }
    }
    const tiles = fields.filter(canUse).map((n) => pickupPlot(n, marks)).join('');
    const deck = [...marks.keys()].some(onDeck);
    const flowers = deck ? `<path d="M370 114H422" stroke="#d4a163" stroke-width="8"/>
        <rect x="416" y="115" width="97" height="81" rx="5" fill="#a96e41"/>
        <text x="464" y="106" text-anchor="middle" font-size="12" fill="#fff9e3">灯塔花圃</text>
        ${deckTiles.map((n) => pickupPlot(n, marks)).join('')}` : '';
    const destinations = [...marks.keys()].map((n) => pickupPoint(n));
    for (const x of places.keys()) {
        destinations.push([x, 90]);
    }
    const roads = destinations.map(([x, y]) => `<path d="M216 103H${x}V${y}"/>`).join('');
    const rings = [...places].map(([x, color]) => `<ellipse cx="${x}" cy="78" rx="38" ry="23" fill="${color}"
        stroke="#fff4c1" stroke-width="3"/>`).join('');
    const coast = 'M80 57Q90 28 154 26L186 24Q201 9 238 20Q290 18 343 46Q385 56 383 98Q411 132 390 168Q404 217 365 231Q313 267 263 252Q191 270 126 248Q56 244 47 213Q27 178 44 143Q32 84 80 57Z';
    const woods = [[68,97],[78,76],[158,58],[176,51],[246,41],[274,55],[348,61],[365,91],[380,184],[52,191]];
    const trees = woods.map(([x,y]) => `<g transform="translate(${x} ${y})">
        <ellipse cy="6" rx="10" ry="3.4" fill="#344b37" opacity=".25"/>
        <path d="M0-4V6" stroke="#8e6135" stroke-width="4"/>
        <path d="M-12 0L0-24L12 0Z" fill="#396953"/><path d="M-10-8L0-28L10-8Z" fill="#588c60"/>
    </g>`).join('');
    return `<svg class="pickup-map" role="img" aria-label="本次收货的田地和设施" viewBox="0 0 ${deck ? 530 : 432} 278">
        <rect width="${deck ? 530 : 432}" height="278" fill="${water}"/>
        <path d="M5 86H25M9 92H18M15 148H28M395 69H428M407 76H416M394 231H416M30 240H66M55 248H73"
            stroke="#c7f1db" stroke-linecap="round" stroke-width="3" opacity=".7"/>
        <path d="${coast}" fill="none" stroke="#e4fff0" stroke-width="26" opacity=".4"/>
        <path d="${coast}" fill="${land}" stroke="${night ? '#ac966e' : '#f5d696'}" stroke-width="13"/>
        ${trees}
        <path d="M67 103H364M216 103V119" stroke="#e8c57a" stroke-linecap="round" stroke-width="12"/>
        <g stroke="#9b623b" stroke-dasharray="3 5" stroke-width="2" fill="none" stroke-linecap="round">${roads}</g>
        ${rings}${pickupMill(glass)}
        ${pickupCottage(216, 71, '#b54735', glass, false)}
        ${pickupCottage(321, 71, '#447f81', glass, true)}
        <g transform="translate(215 102)">
            <path d="M-17-7H18L13 4H-13Z" fill="#c4502c" stroke="#803329" stroke-width="1.5"/>
            <path d="M-17-7H18" stroke="#ffba56" stroke-width="3"/>
            <circle cx="-9" cy="5" r="4" fill="#5b422d"/><circle cx="9" cy="5" r="4" fill="#5b422d"/>
        </g>
        ${tiles}${flowers}
        <g transform="translate(24 31) rotate(-11)">
            <circle r="16" stroke="#fff5d1" stroke-width="1.7" fill="none"/>
            <path d="M0-13L5 0H-5Z" fill="#bb482a"/><path d="M0 13L5 0H-5Z" fill="#fff9d5"/>
        </g>
        <path d="M347 254Q353 254 357 259Q362 251 368 252M369 244Q377 244 380 249Q384 242 391 242"
            stroke="#fffae0" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    </svg>`;
}
