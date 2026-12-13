// 西滩上的稻草人和菜园里的小像共用草帽、红围巾和背带裤。
function buildScarecrow({local, shape, box, pole, glow, night}) {
    local(-4.72, 0.22, 3.52, 0.17, 1.04, () => {
        const denim = '#366785';
        const straw = '#f2b84d';
        const coral = '#c9462e';
        pole(0, 0.58, 0, 0.047, 1.11, '#894b28');
        box(0, 0.78, 0, 1.11, 0.084, 0.1, '#a0552c');
        shape('pot', 0, 0.645, 0, 0.236, 0.38, 0.16, denim);
        for (const s of [-1, 1]) {
            box(s * 0.264, 0.785, 0, 0.332, 0.179, 0.211, '#fff1d2', 0, 0, -0.1 * s);
            box(s * 0.395, 0.78, 0, 0.069, 0.192, 0.22, coral);
            box(s * 0.119, 0.736, 0.139, 0.063, 0.22, 0.048, '#5596ae', 0, 0, -s * 0.17);
            shape('rock', s * 0.102, 0.69, 0.173, 0.029, 0.029, 0.024, straw);
            for (let k = -1; k <= 1; k++) {
                box(s * 0.515, 0.773 + k * 0.041, 0, 0.189, 0.025, 0.045, straw, 0, 0, s * k * 0.24);
            }
        }
        shape('round', 0, 1.041, 0, 0.264, 0.247, 0.255, '#ffe2ab');
        for (const s of [-1, 1]) {
            shape('round', s * 0.101, 1.043, 0.232, 0.023, 0.035, 0.022, '#492e26');
            shape('round', s * 0.143, 0.982, 0.203, 0.04, 0.021, 0.018, '#e58a5c');
        }
        shape('cone', 0, 1.001, 0.297, 0.044, 0.127, 0.046, '#ee792e', Math.PI / 2);
        pole(0, 0.858, 0, 0.225, 0.099, coral);
        box(-0.213, 0.799, 0.141, 0.308, 0.101, 0.046, coral, 0, 0, 0.33);
        pole(0, 1.207, 0, 0.39, 0.06, straw);
        shape('pot', 0, 1.299, 0, 0.246, 0.178, 0.238, '#efaa36');
        pole(0, 1.257, 0, 0.24, 0.061, '#7c4527');
        shape('round', 0.18, 1.28, 0.147, 0.083, 0.073, 0.05, '#fff2c5');
        shape('round', 0.19, 1.28, 0.184, 0.04, 0.042, 0.03, '#e98624');
        box(0.44, 0.53, 0, 0.024, 0.33, 0.025, '#563923');
        box(0.44, 0.375, 0, 0.154, 0.193, 0.155, '#ffe07b', 0, 0, 0, night);
        for (const y of [0.254, 0.492]) {
            box(0.44, y, 0, 0.197, 0.042, 0.19, '#335052');
        }
        if (night) {
            glow(0.44, 0.37, 0.113, 0.71);
        }
    });
}

function strawKeeper(night) {
    return `<g stroke-linejoin="round" stroke-linecap="round">
        <path d="M0 3V-66M-54-41H54" stroke="#794322" stroke-width="7"/>
        <path d="M-52-47L-65-51M-51-42H-67M-52-37L-65-32M52-47L65-51M51-42H67M52-37L65-32" stroke="#ffc448" stroke-width="4"/>
        <path d="M-19-55L-51-51V-34L-19-36L-24-10L24-10L19-36L51-34V-51L19-55Z" fill="#ffe4bb" stroke="#8e482a" stroke-width="2"/>
        <path d="M-45-51V-34M45-51V-34" stroke="#d34c2d" stroke-width="6"/>
        <path d="M-18-37H18L23-10H-23Z" fill="#367893"/>
        <path d="M-14-50L-10-30M14-50L10-30" stroke="#427797" stroke-width="8"/>
        <path d="M-10-32h1M10-32h1" stroke="#ffd46d" stroke-width="5"/>
        <circle cy="-73" r="28" fill="#ffe2a2" stroke="#90532b" stroke-width="2.7"/>
        <path d="M-11-72v3M11-72v3" stroke="#633826" stroke-width="5"/>
        <path d="M-18-65h2M16-65h2" stroke="#f49c6c" stroke-width="6"/>
        <path d="M-4-71L5-68L-5-65Z" fill="#e66424"/>
        <path d="M-7-59Q0-54 7-59" stroke="#8a4b29" stroke-width="2.8" fill="none"/>
        <path d="M-22-54Q1-46 23-54L23-43Q-2-37-21-43L-38-33L-37-47Z" fill="#d4482c" stroke="#ab3f24" stroke-width="2"/>
        <g transform="rotate(-7 0 -87)">
            <path d="M-31-86Q-28-116-12-116H12Q29-116 31-86Z" fill="#efaa3d" stroke="#aa612b" stroke-width="3"/>
            <path d="M-29-94H29" stroke="#82482a" stroke-width="9"/>
            <rect x="-43" y="-90" width="86" height="11" rx="5" fill="#ffd166" stroke="#a35e2b" stroke-width="2"/>
            <path d="M16-99h12M22-105v12" stroke="#fffbe4" stroke-width="8"/><circle cx="22" cy="-99" r="4" fill="#f48427"/>
        </g>
        <path d="M50-35V-21" stroke="#654726" stroke-width="2"/>
        <rect x="41" y="-24" width="18" height="20" rx="3" fill="${night ? '#fff7a1' : '#ffbc46'}" stroke="#53432f" stroke-width="3"/>
        ${night ? '<circle class="shore-lamp" cx="50" cy="-14" r="24" fill="#ffdb664f"/>' : ''}
    </g>`;
}

function shoreLandscape(now) {
    const night = light(now) === 'night';
    const dusk = light(now) === 'gold';
    const sky = night ? ['#1f3457', '#9b7f9e'] : dusk ? ['#f28c68', '#ffe8a5'] : ['#65c7d6', '#f7f2c1'];
    const sea = night ? '#356c88' : dusk ? '#e19770' : '#50b7bd';
    const sand = night ? '#98836e' : '#f6cb7b';
    const land = night ? '#3f6452' : dusk ? '#9e9e40' : '#95bd50';
    const trees = night ? '#284d4a' : dusk ? '#69733b' : '#4e8643';
    const repeat = (n, part) => Array.from({length: n}, (_, i) => part(i)).join('');
    const stars = repeat(50, (i) => `<circle cx="${(i * 73 + i * i * 13) % 880}" cy="${(i * 37 + i * i * 7) % 74}" r="${i % 3 ? 1 : 1.5}"/>`);
    const glints = repeat(58, (i) => `<path d="M${(i * 107 + i * i * 3) % 880} ${90 + (i * 41) % 56}h${5 + i % 18}"/>`);
    const fence = repeat(17, (i) => `<path d="M${8 + 53 * i} 147v26" stroke="#784426" stroke-width="8"/>
        <path d="M${7 + 53 * i} 145v24" stroke="#ffe09b" stroke-width="5"/>`);
    const flower = repeat(66, (i) => `<circle cx="${(32 + i * 37) % 880}" cy="${162 + i % 8 * 3}"
        r="${i % 2 ? 2.4 : 3.4}" fill="${['#ffebae','#ffa45d','#ea787c','#cfbcff'][i % 4]}"/>`);
    const hill = night ? '#495372' : dusk ? '#c67961' : '#78ac9f';
    const boat = (x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale})">
        <path d="M-23 0H23L13 9H-14Z" fill="#944926"/><path d="M-21 1H21" stroke="#ffcb65" stroke-width="3"/>
        <path d="M0-46V0" stroke="#804f32" stroke-width="2"/>
        <path d="M-3-38V-3H-21ZM3-30V-3H19Z" fill="#ffeec6"/><path d="M1-46L14-42L1-37Z" fill="#cf492f"/></g>`;
    const pine = (x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale})">
        <path d="M0 0V-39" stroke="#885030" stroke-width="5"/>
        <path d="M-17-12L-7-32H-13L0-62L13-32H7L17-12Z" fill="${trees}"/>
        <path d="M0-61L0-12H17L7-32H13Z" fill="#223a3738"/></g>`;
    return `<svg class="shore-art" aria-hidden="true" viewBox="0 0 880 276" stroke-linecap="round" stroke-linejoin="round">
        <defs><linearGradient id="coastal-sky" x2="0" y2="1">
            <stop stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>
        <rect width="880" height="95" fill="url(#coastal-sky)"/>
        <g fill="#fff3cf">${night ? stars : '<path d="M125 38Q131 21 153 23Q175-10 196 23Q232 15 246 38ZM386 55Q403 36 421 41Q440 10 466 40Q498 32 508 55ZM729 23Q743 3 754 17Q784-19 804 23Z"/>'}</g>
        <circle cx="573" cy="${dusk ? 75 : 44}" r="29" fill="#fff5bf"/>
        <path d="M0 57Q104 42 166 71Q219 45 299 77L346 88H0ZM610 87Q704 50 766 68Q821 24 880 51V90Z" fill="${hill}"/>
        <rect y="86" width="880" height="190" fill="${sea}"/>
        <path d="M549 88H592M559 96H601M567 105H582M541 112H594M554 121H582" stroke="#ffeaa8" opacity=".71" stroke-width="4"/>
        <g stroke="#ebffe5" opacity=".59" stroke-width="2.4">${glints}</g>
        <path d="M0 75Q93 68 214 102L241 112H0ZM610 100Q683 66 803 84L880 53V109H636Z" fill="${trees}"/>
        ${pine(37, 95, 1.8)}${pine(77, 109, 1.1)}${pine(174, 99, .66)}
        ${pine(673, 97, .72)}${pine(788, 100, 1)}${pine(854, 117, 1.86)}
        <path d="M683 98L701 65H732V99M736 81H772V102H736Z" fill="#ffe0a4"/>
        <path d="M680 69L702 49H722L739 69ZM731 82L744 65H765L778 82Z" fill="#c95636"/>
        <path d="M701 81h2M719 81h2M748 92h2M761 92h2" stroke="${night ? '#fff08f' : '#724e38'}" stroke-width="8"/>
        <path d="M346 33q8-5 13 3q4-9 15-9M317 52q9-5 14 3q5-8 14-8" stroke="#425d5c" stroke-width="3" fill="none"/>
        ${boat(394,107,.65)}${boat(506,121,1.17)}
        <path d="M-3 115Q85 91 207 135Q282 150 381 142Q553 150 671 123Q798 105 885 113V276H0Z" fill="${sand}"/>
        <path d="M0 119Q121 110 243 149Q375 166 609 147Q791 112 880 121V260H0Z" fill="${land}"/>
        <path d="M0 257Q221 270 440 259T880 257V276H0Z" fill="${sand}"/>
        <path d="M0 267Q152 260 440 271T880 264V276H0Z" fill="${sea}"/>
        <path d="M0 154H880" stroke="#91562b" stroke-width="7"/><path d="M0 151H880" stroke="#e9b167" stroke-width="5"/>
        ${fence}${flower}
        <g transform="translate(125 150) scale(1.1)">${strawKeeper(night)}</g>
        <path d="M777 151L786 114L814 112L820 151Z" fill="#d59e56" stroke="#834824" stroke-width="3"/>
        <path d="M790 120L766 88M809 117L818 80" stroke="#794b33" stroke-width="5"/>
        <path d="M757 95L772 82L760 70Q741 70 744 84Z" fill="#abb9b0" stroke="#515e5a" stroke-width="3"/>
        <path d="M806 77L831 83M809 77L812 68M816 78L819 69M824 80L827 71M831 82L834 73" stroke="#596961" stroke-width="4"/>
    </svg>`;
}

function shorePlant(id, stage) {
    const k = Math.min(1, .47 + stage * .07);
    const bud = '<path d="M0 0V-26Q-32-45-23-28L0-15Q37-46 21-46Q3-45 0-26" fill="#67a744" stroke="#407138" stroke-width="3"/>';
    const stem = '<path d="M0 1L0-58" stroke="#417033" stroke-width="5"/>' +
        '<path d="M0-5Q-24-6-23-25Q-7-25 0-5M0-13Q2-39 23-35Q22-20 0-13" fill="#7ead36" stroke="#427733" stroke-width="2"/>';
    let flower = '';
    if (id === 0) {
        flower = `<path d="M-14-24Q-18-38 1-37Q20-38 14-23Q6-5-3 4Q-11-4-14-24Z" fill="#ff8f2d" stroke="#bd5924" stroke-width="2"/>
            <path d="M-13-23h12M5-14h5M-10-9h6" stroke="#d96928" stroke-width="3"/>
            <path d="M0-32Q-25-47-15-56L-3-45Q-9-70 1-65L5-44Q24-62 18-48Q9-35 0-32" fill="#548c33" stroke="#427231" stroke-width="2"/>`;
    } else if (id === 1 || id === 3) {
        const col = id === 1 ? ['#f7bd30','#ffe474','#a56821'] : ['#9872ca','#c19ce3','#584383'];
        flower = [-1,0,1].map((s) => `<g transform="rotate(${s * 22}) scale(${s ? .78 : 1})">
            <path d="M0 0V-68" stroke="${id === 1 ? '#c78930' : '#537936'}" stroke-width="4"/>
            ${Array.from({length:7}, (_, j) => `<ellipse cx="${j % 2 ? -4 : 4}" cy="${-25 - j * 6}"
                rx="5.5" ry="9" transform="rotate(${j % 2 ? -38 : 38} ${j % 2 ? -4 : 4} ${-25 - j * 6})"
                stroke="${col[2]}" stroke-width="1" fill="${col[j % 2]}"/>`).join('')}</g>`).join('');
    } else if (id === 2) {
        flower = stem + `<path d="M-16-39Q-5-36 0-47L17-49" stroke="#336837" stroke-width="4" fill="none"/>
            ${[[-13,-36],[10,-24],[12,-55]].map(([x,y]) => `<g transform="translate(${x} ${y})">
                <circle r="12" fill="#e7462e" stroke="#a73222" stroke-width="2"/><circle cx="-4" cy="-4" r="3" fill="#ffb679"/>
                <path d="M-7-9L0-14L7-9L2-10L0-6L-2-10Z" fill="#517832"/></g>`).join('')}`;
    } else if (id === 4) {
        flower = `<path d="M-2-36Q-6-51 7-54" stroke="#48712e" stroke-width="7" fill="none"/>
            ${[30,19,9].map((r, i) => `<ellipse cy="-21" rx="${r}" ry="${20+i}" stroke="#bc5421" stroke-width="2"
                fill="${['#e56b24','#f38d20','#ffbd31'][i]}"/>`).join('')}`;
    } else {
        flower = stem + `<g transform="translate(0 -59)">
            ${Array.from({length: 12}, (_, i) => `<ellipse cy="-16" rx="5.4" ry="12" transform="rotate(${i*30})" fill="#ffce38" stroke="#d88725"/>`).join('')}
            <circle r="14" fill="#784028"/><circle cx="-2" cy="-2" r="10" fill="#93572c"/></g>`;
    }
    return `<g transform="scale(${k})">${stage < 3 ? bud : flower}</g>`;
}

function shoreBox(id, stage, planned) {
    const plant = id != null && shorePlant(id, stage);
    const plants = plant ? `<g transform="translate(48 94)">
        <g transform="translate(-22 -11) scale(.65) rotate(-9)">${plant}</g>
        <g transform="translate(22 -11) scale(.65) rotate(10)">${plant}</g>${plant}</g>` : '';
    const edge = planned ? '#fece6d' : '#be793c';
    return `<svg aria-hidden="true" viewBox="0 0 96 118" stroke-linejoin="round" stroke-linecap="round">
        <ellipse cx="48" cy="110" rx="46" ry="7" fill="#63462447"/>
        <path d="M3 92V105L10 111H86L93 105V92Z" fill="#9a552e" stroke="#794529" stroke-width="3"/>
        <path d="M5 92L14 67H82L91 92Q91 99 86 99H10Q4 99 5 92" fill="#825033" stroke="${edge}" stroke-width="6"/>
        <path d="M12 92L18 75H78L84 92" fill="#ad6840"/>
        <path d="M20 85h8M42 79h10M68 87h6M35 91h8" stroke="#8f502e" stroke-width="3"/>
        ${plants}
        ${id == null ? '<path d="M40 84H56M48 76V92" stroke="#ffe8b6" stroke-width="4"/>' : ''}
        ${planned ? '<path d="M12 105H84" stroke="#ffe392" stroke-width="3" stroke-dasharray="4 6"/>' : ''}
    </svg>`;
}

function shoreStructure(n, owner) {
    const cell = item(n) || farm.gardenDraft?.[n];
    if (!cell) {
        return owner < 0 ? ico('seed') : pennant(owner);
    }
    if (gardenTools.includes(cell.b)) {
        return gardenIcon(cell.b, cell.style ?? 0);
    }
    const faces = {
        0: `<path d="M20 36V14M12 13H28" stroke="#536d74" stroke-width="5"/>
            <path d="M6 23Q-1 1 16 10M24 10Q40 1 34 23" stroke="#79d9ef" stroke-width="3"/>`,
        1: `<path d="M8 33V14H32V33Z" fill="#e39c33" stroke="#93562a"/>
            <path d="M9 20H31M9 26H31" stroke="#f8ce68" stroke-width="3"/>
            <path d="M4 14L20 4L36 14Z" fill="#397c73" stroke="#24554f"/>
            <path d="M17 33V29H23V33Z" fill="#68361c"/>`,
        8: `<path d="M4 34V15L20 3L36 15V34Z" fill="#82c7be" stroke="#426d62"/>
            <path d="M4 15H36M12 15V33M28 15V33M20 4V34" stroke="#ecfff4"/>`,
        9: `<path d="M7 35V18H33V35Z" fill="#f6ddaa" stroke="#87492b"/>
            <path d="M4 19L20 4L36 19Z" fill="#dd623d"/>
            <path d="M16 35V24H24V35Z" fill="#86512a"/>`,
        10: `<path d="M6 6H34V34H6Z" fill="#68bdd2" stroke="#9d6631" stroke-width="4"/>
            <path d="M11 16q5-3 9 0t9 0M10 23q5-3 9 0t9 0" stroke="#e5fff7"/>`,
    };
    return pic(faces[cell.b] || faces[0]);
}
