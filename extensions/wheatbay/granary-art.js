function grainSack(flour = false) {
    const fabric = flour ? '#fffcda' : '#f8c360';
    const accent = flour ? '#40899a' : '#b56b2a';
    return `<svg viewBox="0 0 44 50" aria-hidden="true">
        <ellipse cx="22" cy="44" rx="20" ry="5" fill="#613c275c"/>
        <path d="M13 5Q18 1 21 6Q26 0 32 5L28 14Q40 23 40 36Q42 46 22 45Q2 46 4 36Q4 22 16 14Z"
            fill="${fabric}" stroke="#9b5629" stroke-width="2"/>
        <path d="M10 29Q9 43 34 40Q27 46 11 42Q4 41 10 29" fill="#ce8039" opacity=".44"/>
        <path d="M14 13H30M16 10H29" stroke="#693d25" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M22 37V20M21 31L16 27M22 32L28 28M21 26L17 22M22 27L27 23"
            fill="none" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
}

function grainStack(count, type) {
    const total = Math.min(12, Math.max(0, count));
    const cols = total > 6 ? Math.ceil(total / 2) : total;
    const icon = type === 'egg' ? ico(6) : grainSack(type === 'flour');
    return Array.from({length: total}, (_, i) => {
        const row = Math.floor(i / cols);
        const n = Math.min(cols, total - row * cols);
        const x = ((i % cols) - (n - 1) / 2) * (type === 'egg' ? 9 : 10.6);
        return `<span style="left:${50 + x}%;bottom:${row * 8}%;z-index:${13 - i}">${icon}</span>`;
    }).join('');
}

function granaryLandscape(now, choice, active, flock) {
    const night = light(now) === 'night';
    const gold = light(now) === 'gold';
    const sky = night ? ['#253f62','#9383ac'] : gold ? ['#ec8c79','#ffdd80'] : ['#70cdd9','#ffefb8'];
    const hill = night ? '#43626e' : gold ? '#b78369' : '#85b8a0';
    const grass = night ? '#466f55' : gold ? '#a7ae4e' : '#9fc655';
    const green = night ? '#2f5750' : '#498448';
    const windowColor = night || gold ? '#ffdf73' : '#553e33';
    const shade = inOrchard(pasture());
    const repeat = (n, make) => Array.from({length: n}, (_, i) => make(i)).join('');
    const stars = night ? repeat(53, (i) => `<circle cx="${(37 + i * 173) % 820}" cy="${(i * 53) % 93}"
        r="${i % 3 ? 1 : 1.75}" fill="#fff2c3"/>`) : '';
    const tree = (x, y, k, apple) => `<g transform="translate(${x} ${y}) scale(${k})">
        <path d="M-3 0L2 -69M0 -30L-23 -47M-1 -23L23 -45" stroke="#844c2a" stroke-width="11" fill="none"/>
        <path d="M-40 -57Q-45 -84 -20 -86Q-8 -111 16 -97Q36 -99 38 -80Q62 -55 36 -42Q19 -34 3 -45Q-26 -28 -40 -57" fill="${green}"/>
        <path d="M-37 -58Q-47 -79 -20 -86Q-7 -111 16 -97Q32 -98 30 -79Q18 -69 2 -74Q-12 -51 -37 -58"
            fill="${night ? '#557866' : '#87b33d'}"/>
        ${apple ? '<path d="M-24 -70h1M17 -55h1M9 -83h1M29 -75h1M-8 -53h1" stroke="#de4e2e" stroke-width="11" stroke-linecap="round"/>' : ''}
    </g>`;
    const wheel = repeat(4, (i) => `<g transform="rotate(${90 * i})">
        <path d="M-3 -8V-76H17L13 -30Z" fill="#fff6d9" stroke="#955932" stroke-width="3"/>
        <path d="M0 -58H17M0 -43H15M7 -76V-33M0 0V-81" stroke="#9f5c33" stroke-width="2"/>
    </g>`);
    const hen = (x, y, k, color) => `<g transform="translate(${x} ${y}) scale(${k})">
        <ellipse rx="26" ry="5" fill="#32431b42"/>
        <path d="M-7 -15V0H-2M9 -15V0H14" fill="none" stroke="#bd6b29" stroke-width="3"/>
        <g class="${flock ? 'grain-peck' : ''}">
            <path d="M-23 -32Q-33 -49 -18 -44Q-9 -54 -9 -34" fill="#d3472f"/>
            <path d="M-25 -33L-39 -26L-23 -24" fill="#e68225"/>
            <path d="M17 -24L30 -35L32 -21Q26 -8 13 -11" fill="#365b57"/>
            <path d="M-26 -24Q-29 -41 -16 -41Q-5 -41 -6 -27Q18 -31 22 -18C23 -3 -21 -2 -26 -24" fill="${color}"/>
            <path d="M-5 -21Q3 -28 16 -20Q10 -9 -5 -17" fill="#d17e3c" opacity=".54"/>
            <circle cx="-19" cy="-32" r="2.4" fill="#352d32"/>
        </g>
    </g>`;
    const slats = repeat(11, (i) => `<path d="M${313 + i * 19} 91v77" stroke="#a63627" stroke-width="3" opacity=".46"/>`);
    const rows = repeat(3, (r) => repeat(25, (i) => {
        const x = 183 + i * 8 + (r % 2) * 4;
        const y = 130 + r * 14 - 12 * Math.cos(i * 0.21);
        return `<path d="M${x} ${y}l-3 -17" stroke="#a77425" stroke-width="2"/>
            <path d="M${x - 3} ${y - 10}l-2 -9" stroke="${night ? '#c59b60' : '#ffcd57'}" stroke-width="5" stroke-linecap="round"/>`;
    }));
    const lanterns = night || gold || farm.level === projects.length;
    const ribbon = (x, y, length) => {
        if (!lanterns) {
            return '';
        }
        const lights = repeat(7, (i) => {
            const u = (i + 0.5) / 7;
            const color = night || gold ? '#ffe09a' : ['#ef9c63','#ffffd3','#79c6ab'][i % 3];
            const glow = night || gold ? '<circle r="12" fill="#ffe09a" opacity=".2"/>' : '';
            return `<g transform="translate(${length * u} ${4 + 40 * u * (1-u)})">${glow}
                <circle r="4.2" fill="${color}"/></g>`;
        });
        return `<g transform="translate(${x} ${y})">
            <path d="M0 0q${length / 2} 20 ${length} 0" stroke="#7e5733" stroke-width="2" fill="none"/>${lights}</g>`;
    };
    const seeds = choice.meal < 0 && !flock ? '' : repeat(16, (i) =>
        `<circle cx="${599 + (i * 41) % 46}" cy="${157 + (i * 17) % 11}" r="1.7" fill="#ffcd4f"/>`);
    return `<svg class="grain-art" viewBox="0 0 820 243" aria-hidden="true">
        <defs><linearGradient id="mill-sky" x2="0" y2="1"><stop stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>
        <rect width="820" height="180" fill="url(#mill-sky)"/>${stars}
        ${night ? '<circle cx="547" cy="51" r="42" opacity=".13" fill="#ffedbc"/>' : ''}
        <circle cx="547" cy="51" r="29" fill="#fff6c5"/>
        <path d="M201 54Q204 34 230 36Q242 15 263 29Q280 28 285 43Q309 41 313 54ZM617 32Q621 17 636 20Q654 1 674 26Q690 19 700 32"
            fill="#fff8e3" opacity="${night ? 0.17 : 0.86}"/>
        <path d="M0 109Q87 50 185 101Q274 53 360 102Q416 131 510 87Q580 49 665 99Q758 38 820 77V188H0" fill="${hill}"/>
        <path d="M0 117Q91 92 171 111Q252 74 360 129Q505 122 615 103Q775 90 820 114V243H0Z" fill="${grass}"/>
        <path d="M483 117Q523 106 583 117L620 147H472Z" fill="${night ? '#538088' : '#66b6bc'}"/>
        <path d="M494 123h19m10 -3h21m-12 11h26" stroke="#fae6c1" stroke-width="2"/>
        ${tree(23,148,0.94,false)}${tree(293,139,0.73,false)}${tree(804,147,1.12,shade)}${rows}
        <path d="M0 168Q80 152 178 169Q287 164 401 155Q498 151 619 166T820 165V243H0Z" fill="${night ? '#aa8967' : '#e7b774'}"/>
        <path d="M0 165Q86 152 163 165M515 149L642 149M780 145L820 145" stroke="#fff1c7" stroke-width="5"/>
        ${repeat(5, (i) => `<path d="M${528 + i * 26} 131v28" stroke="#fff1cb" stroke-width="5"/>`)}
        <path d="M673 149V99L722 64L775 98V149Z" fill="#d26838"/>
        <path d="M665 103L721 55L783 103H810L751 58L721 55L777 106" fill="#22535a"/>
        <path d="M664 104L721 56L778 104" stroke="#fff0c8" stroke-width="6" fill="none"/>
        <path d="M708 149V120Q722 103 736 120V149" fill="${windowColor}"/>
        <path d="M696 139H750M682 148H755" stroke="#a35330" stroke-width="4"/>
        <path d="M670 161L708 143H739L710 161Z" fill="#ab7b4c"/>
        ${seeds}${hen(667,169,.93,'#fffce7')}${hen(727,165,.78,'#e58535')}${hen(603,170,.49,'#ffdc5d')}
        <ellipse cx="130" cy="166" rx="73" ry="8" fill="#512e2644"/>
        <path d="M83 166L101 72H167L179 166Z" fill="#fff1c1"/>
        <path d="M144 76L158 166H180L166 76Z" fill="#e9b679"/>
        <path d="M86 84L119 44Q137 27 151 47L180 84Z" fill="#aa3b28"/>
        <path d="M119 44Q137 32 152 47L172 76H141Z" fill="#ef6c34"/>
        <path d="M88 86H177" stroke="#733730" stroke-width="8"/>
        <path d="M117 166V139Q133 121 147 139V166" fill="${windowColor}"/>
        <path d="M102 118V105H115V118M151 118V105H164V118" fill="#578182"/>
        <g transform="translate(132 85) rotate(27)"><g class="mill-vanes ${active ? 'working' : ''}">${wheel}</g>
            <circle r="12" fill="#874526"/><circle r="6" fill="#ffe0a0"/></g>
        <path d="M308 167V90L408 44L514 90V167Z" fill="#d55636"/>${slats}
        <path d="M292 96L316 57L409 24L503 57L526 96H482L409 66L341 96Z" fill="#315763"/>
        <path d="M298 96L327 60L409 36L493 61L521 96" fill="none" stroke="#567e79" stroke-width="5"/>
        <path d="M303 94L409 49L517 94M309 94V168M510 94V168" stroke="#fff1c4" stroke-width="7" fill="none"/>
        <path d="M351 168V102H469V168" fill="#703524" stroke="#ffe6ae" stroke-width="6"/>
        <path d="M358 162V110H462V162" fill="#422829"/>
        <path d="M318 108H346V162H318ZM475 108H502V162H475Z" fill="#ad4027" stroke="#f6af70" stroke-width="4"/>
        <path d="M318 108L346 162M346 108L318 162M475 108L502 162M502 108L475 162" stroke="#e9a366" stroke-width="4"/>
        <svg x="373" y="111" width="67" height="57">${vanCat()}</svg>
        ${ribbon(177, 86, 132)}${ribbon(511, 86, 159)}
        <circle cx="410" cy="79" r="14" fill="#fff1c2"/><path d="M410 68V90M399 79H421" stroke="#9d5729" stroke-width="4"/>
        <path d="M0 199Q153 213 270 193T542 195Q690 212 820 197V243H0Z" fill="${night ? '#a8865c' : '#f7ce89'}"/>
        ${repeat(24, (i) => `<path d="M${23 + (i * 71) % 790} ${169 + i * 29 % 71}h6" stroke="#8e572d" stroke-linecap="round" opacity=".34" stroke-width="3"/>`)}
        <path d="M0 208Q31 174 36 212Q59 208 67 243H0M820 192Q783 175 776 216Q737 213 738 243H820" fill="${green}"/>
        <path d="M11 213h1M42 229h1M764 232h1M800 210h1" stroke="#ffdf8b" stroke-width="8" stroke-linecap="round"/>
    </svg>`;
}
