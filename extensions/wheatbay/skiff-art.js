// 小船系在西滩外。船身、货物和阿栗都并入岛上原有的实例批次。
function buildSkiff({local, shape, box, pole, glow, night}) {
    const brown = '#935438', gold = '#f9ad32', sea = '#177f79', red = '#df5032', cream = '#fff1cc';
    local(-4.14, 0, 5.57, -0.13, 1, () => {
        shape('pot', 0, .15, 0, 1.06, .34, .48, sea, 0, 0, Math.PI);
        shape('tube', 0, .33, 0, 1.09, .076, .49, cream);
        shape('tube', 0, .375, 0, .98, .039, .41, '#ba7841');
        for (const x of [-.68, .25]) {
            pole(x, .74, -.14, .032, .8, brown);
        }
        for (let i = -3; i <= 3; i++) {
            const cloth = i % 2 ? skiffStripe() : cream;
            const x = -.21 + i * .194;
            box(x, 1.19, -.075, .196, .071, .84, cloth, .14);
            box(x, 1.09, .343, .196, .127, .046, cloth);
        }
        const ball = (...args) => shape('round', ...args);
        ball(-.23, .55, .1, .21, .24, .16, brown);
        ball(-.23, .652, .12, .24, .077, .21, red);
        ball(-.23, .844, .12, .255, .219, .22, brown);
        ball(-.23, .78, .295, .18, .115, .08, cream);
        for (const s of [-1, 1]) {
            ball(-.23 + s * .207, .955, .12, .083, .083, .065, brown);
            ball(-.23 + s * .102, .87, .322, .03, .038, .022, '#311e21');
            ball(-.23 + s * .166, .524, .268, .087, .092, .075, brown);
        }
        ball(-.23, .807, .375, .054, .036, .026, '#311e21');
        box(.576, .5, .08, .495, .25, .485, brown);
        const now = farmNow();
        const flour = farm.jobs.some((job) => job.skiff && job.done <= now);
        const eggs = farm.coop?.skiff && farm.coop.done <= now;
        if (flour || eggs) {
            // 到货时，船头摆上这批新货。沿用工坊和鸡舍的农时更新，不开独立轮询。
            if (flour) {
                ball(.49, .77, .08, .196, .282, .185, cream);
                pole(.49, 1.035, .08, .091, .085, '#327097');
                box(.49, .763, .262, .13, .085, .021, '#327097');
            }
            if (eggs) {
                for (const z of [-.039, .204]) {
                    ball(flour ? .752 : .589, .738, z, .104, .155, .114, '#fff4dc');
                }
            }
            pole(.746, 1.011, -.14, .018, .809, brown);
            box(.868, 1.29, -.14, .274, .194, .03, '#ec5933');
            box(.868, 1.29, -.118, .104, .104, .014, cream, 0, 0, .785);
        } else if (!skiffBusy()) {
            for (const x of [.465, .69]) {
                ball(x, .658, .08, .139, .181, .144, gold);
                pole(x, .85, .08, .066, .07, cream);
            }
        }
        pole(-.83, .841, .25, .05, .38, red);
        shape('round', -.83, .821, .25, .115, .145, .11, '#ffe472', 0, 0, 0, night);
        glow(-.83, .821, .25, .37);
        const flags = farm.skiffFlags ?? [];
        if (flags.length) {
            pole(.27, 1.32, -.11, .015, .55, brown);
            flags.forEach((index, i) => {
                box(.386 + i * .134, 1.545 - i * .043, -.11, .13, .119, .02, skiffCloth[index].color);
            });
        }
    });
}

function otterMerchant(cheer) {
    const eyes = cheer ?
        '<path d="M-31 -9q8 -13 16 0M15 -9q8 -13 16 0" fill="none" stroke="#3b2420" stroke-width="5" stroke-linecap="round"/>' :
        [-1, 1].map((side) => `<g transform="translate(${side * 23} -10)">
            <ellipse rx="5.5" ry="7.5" fill="#2e2024"/><circle cx="1.8" cy="-2.7" r="2" fill="#fff"/></g>`).join('');
    return `<g transform="translate(258 109) scale(.91)">
        <path d="M-45 70Q-42 22 -27 18H26Q44 23 48 71" fill="#874529"/>
        <path d="M-29 35Q0 18 30 36L36 70H-36Z" fill="#31a492"/>
        <path d="M22 30Q56 24 65 38L50 40L58 51Q32 47 22 30" fill="#b43525"/>
        <g class="skiff-otter">
            <path d="M-43 15Q0 28 42 15V30Q5 46 -40 30Z" fill="#ea4c2b" stroke="#963a27" stroke-width="2"/>
            <path d="M-38 23Q-2 38 37 23" stroke="#ffb85b" stroke-width="4" fill="none"/>
            ${[-1,1].map((s) => `<g transform="translate(${s * 42} -31)"><circle r="15" fill="#753c2c"/>
                <circle r="9" fill="#e59470"/></g>`).join('')}
            <path d="M-52 -8C-48 -55 -10 -52 7 -50C39 -49 52 -29 54 -3C57 40 -58 42 -52 -8" fill="#995130" stroke="#663726" stroke-width="2.6"/>
            <path d="M-45 -16Q-34 -44 -9 -42Q26 -47 42 -21Q20 -35 2 -26Q-23 -36 -45 -16" fill="#b96a42"/>
            <ellipse cy="9" rx="39" ry="21" fill="#f8cc91"/>
            ${eyes}
            <path d="M-43 1h9M34 1h9" stroke="#f5946f" stroke-width="7" stroke-linecap="round"/>
            <path d="M-9 14q9 21 18 0" fill="#702e23"/>
            <ellipse cx="-12" cy="8" rx="17" ry="11" fill="#fff4ce"/>
            <ellipse cx="12" cy="8" rx="17" ry="11" fill="#fff4ce"/>
            <path d="M-10 0Q-10 -6 0 -5Q11 -5 10 0Q0 15 -10 0" fill="#402226"/>
            <path d="M-23 9l-33 -2m32 7l-28 7M23 9l33 -2m-32 7l28 7" stroke="#71382a" stroke-width="2" stroke-linecap="round"/>
            <g transform="translate(-10 -44) rotate(-9)">
                <path d="M-28 2Q-41 -19 1 -19T30 0Z" fill="#247b74"/>
                <ellipse rx="36" ry="6" fill="#225653"/>
                <path d="M-29 -2Q0 -10 29 -2" stroke="#6cd0a6" stroke-width="5" fill="none"/>
                <circle cy="-10" r="5.5" fill="#ffe980"/>
            </g>
        </g>
        <path d="M-58 67v-12h115v12" fill="#ffc472"/>
        ${[-1, 1].map((s) => `<g transform="translate(${s*34} 54) rotate(${s*14})"><ellipse rx="16" ry="12" fill="#723923"/>
            <path d="M-7 6v5m7 -4v5M7 6v5" stroke="#b6754e" stroke-width="2"/></g>`).join('')}
    </g>`;
}

function skiffPicture(now, cargo, cheer) {
    const night = light(now) === 'night', dusk = light(now) === 'gold';
    const sky = night ? ['#1c3655','#7b7eaf'] : dusk ? ['#e17d68','#ffe5a7'] : ['#62cbd9','#fff2b6'];
    const sea = night ? ['#286484','#203958'] : dusk ? ['#81b5aa','#317978'] : ['#71d9d0','#2094a4'];
    const repeat = (n, draw) => Array.from({length: n}, (_, i) => draw(i)).join('');
    const glow = night || dusk;
    const stars = night ? repeat(43, (i) => `<circle cx="${(i*197)%820}" cy="${(19+i*31)%93}" r="1.2" fill="#fff3cf"/>`) : '';
    const flags = (farm.skiffFlags ?? []).map((index) => {
        const {name, color} = skiffCloth[index];
        const icon = [
            '<path d="M20 31V10M20 18L14 12M20 25L11 18M20 18L26 12M20 25L29 18"/>',
            '<path d="M20 18L10 23L7 18H20L15 8L20 5V18L30 13L33 18H20L25 28L20 31Z" fill="#fff4d1"/>',
            '<circle cx="20" cy="20" r="9" fill="#ffed95"/><circle cx="24" cy="17" r="1.8" stroke="none" fill="#713725"/><path d="M29 20h4M18 8l-2 -2m6 2 2 -2"/>',
            '<path d="M8 12H32V28H8ZM8 12L20 22L32 12"/>',
        ][index];
        const selected = (farm.skiffColor ?? 0) === index;
        const label = name + (selected ? index ? ' · 恢复黄篷' : ' · 黄篷' : ' · 换同色船篷');
        return `<button data-op="skiff/flag/${index}" title="${label}" aria-label="${label}" aria-pressed="${selected}">
            <svg viewBox="0 0 40 44" aria-hidden="true">
                <path d="M2 2H38V42L20 35L2 42Z" fill="${color}" stroke="#fff1c9" stroke-width="2"/>
                <g fill="none" stroke="#fff1c9" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">${icon}</g>
            </svg></button>`;
    }).join('');
    const waves = repeat(39, (i) => `<path d="M${(i*197)%820} ${105+(i*23)%106}q8 3 17 0h${8+i%7}" stroke="#edffeb" opacity=".47" stroke-width="2" stroke-linecap="round" fill="none"/>`);
    const cloth = repeat(9, (i) => `<path d="M${156+i*22} 9h22l${(i-3)*8} 31v6q-15 17 -30 0v-6Z" fill="${i%2 ? '#ffedce' : skiffStripe()}"/>`);
    const crates = cargo.map(([id, q], i) => {
        const image = id === 6 ? '<ellipse cx="22" cy="17" rx="12" ry="16" fill="#fff1d0" stroke="#b5814b" stroke-width="2"/>' :
            grainSack(id === 8);
        const x = 525 + (i - (cargo.length - 1) / 2) * 111;
        return `<g transform="translate(${x} ${132 - (x-410)*.06})">
            <path d="M-46 31v-47h92V31" fill="#844626"/>
            ${repeat(Math.min(q, 3), (j) => `<svg viewBox="0 0 44 50" x="${(j - (Math.min(q,3)-1)/2)*23-22}" y="${(id===6 ? -39 : -58) - (j%2)*7}" width="44" height="52">${image}</svg>`)}
            <rect x="-47" y="-15" width="94" height="44" rx="4" fill="#bd733c"/>
            <path d="M-47 -15h94M-47 8h94" stroke="#ffc16e" stroke-width="6"/>
            <rect x="-32" y="-20" width="64" height="29" rx="6" fill="#fff2ca" stroke="#a85d2d" stroke-width="2"/>
            <text x="0" y="0" text-anchor="middle" font-size="14" font-weight="700" fill="#653e24">${cropNames[id]} ${q}</text>
        </g>`;
    }).join('');
    return `<div class="skiff-scene"><svg class="skiff-art" viewBox="0 0 820 218" aria-hidden="true">
        <defs>
            <linearGradient id="oat-sky" x2="0" y2="1"><stop stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>
            <linearGradient id="oat-water" x2="0" y2="1"><stop stop-color="${sea[0]}"/><stop offset="1" stop-color="${sea[1]}"/></linearGradient>
        </defs>
        <rect width="820" height="111" fill="url(#oat-sky)"/>${stars}
        <circle cx="603" cy="51" r="39" fill="#fff0c1" opacity=".26"/>
        <circle cx="603" cy="51" r="27" fill="#fff3bc"/>
        <path d="M-8 51q8 -17 27 -13q22 -35 48 0q23 -4 31 13M412 28q9 -10 21 -11q20 -25 37 -4q29 -2 32 15" opacity="${night?.15:.77}" fill="#fff6df"/>
        <path d="M517 49q12 -6 20 4q7 -10 18 -7m-80 15q10 -4 17 4q5 -8 14 -6" fill="none" stroke="#38585b" stroke-width="3" stroke-linecap="round"/>
        <path d="M0 91Q52 61 97 87Q125 57 166 80L209 104H0M642 102Q670 69 711 77Q737 62 757 75Q785 63 820 70V102" fill="${night?'#345963':'#519675'}"/>
        <rect y="100" width="820" height="118" fill="url(#oat-water)"/>
        ${waves}
        <path d="M570 105h55m-44 8h29m-39 11h48m-37 9h14" stroke="#ffe2a2" stroke-width="4" opacity=".7"/>
        <g transform="translate(737 92)">
            <path d="M-16 0l6 -57h20l6 57" fill="#fff4d0"/>
            <path d="M-11 -45h22l1 12h-24M-14 -19h28l1 12h-30" fill="#da5132"/>
            <path d="M-10 -57v-15h20v15" fill="${glow?'#ffe8a2':'#446773'}"/>
            <path d="M-16 -72L0 -84L16 -72M-16 -57h32" fill="#78402e" stroke="#85432c" stroke-width="3"/>
            ${glow?'<circle cy="-65" r="22" fill="#fff3a1" opacity=".28"/>':''}
            <path d="M-70 11q7 -14 19 -13q24 -13 50 -4q34 -8 51 3l33 -1V11" fill="${night?'#253b4d':'#886c50'}"/>
        </g>
        <ellipse cx="407" cy="198" rx="274" ry="13" fill="#153e46" opacity=".36"/>
        <g class="skiff-rock">
            <path d="M127 151Q329 121 668 137L624 170H151" fill="#814730"/>
            <path d="M149 156V35M367 153V36" stroke="#834a2c" stroke-width="9"/>
            ${otterMerchant(cheer)}
            <path d="M120 40h270" stroke="#974924" stroke-width="11"/>
            ${cloth}
            <path d="M123 41h264" stroke="#ad6c2a" opacity=".47" stroke-width="3"/>
            <path d="M115 39h284" stroke="#773f29" stroke-width="4"/>
            <path d="M121 41v19m276 -19v19" stroke="#703525" stroke-width="3"/>
            ${[121,397].map((x)=>`<g transform="translate(${x} 74)">
                ${glow?'<circle r="36" fill="#ffda73" opacity=".22"/>':''}
                <ellipse rx="14" ry="18" fill="#dc4b28"/><ellipse rx="10" ry="18" fill="${glow?'#ffe799':'#ff9732'}"/>
                <path d="M-7 -16h14m-14 32h14" stroke="#703525" stroke-width="5"/></g>`).join('')}
            ${crates}
            <path d="M84 138Q359 183 722 129Q704 180 634 195H167Q116 189 84 138" fill="#216666" stroke="#154c4d" stroke-width="4"/>
            <path d="M86 138Q359 183 722 129" stroke="#ffefbf" stroke-width="10" stroke-linecap="round" fill="none"/>
            <path d="M113 165Q362 196 690 155" fill="none" stroke="#50b49b" stroke-width="5"/>
            ${[181,633].map((x)=>`<g transform="translate(${x} 168)"><circle r="20" fill="#124948" opacity=".5"/><circle r="15" fill="none" stroke="#ffedc2" stroke-width="9"/>
                <circle r="15" fill="none" stroke="#e2552f" stroke-dasharray="11.78" stroke-width="9"/></g>`).join('')}
        </g>
        <path d="M91 196q25 8 62 1h70m345 4h96q37 0 70 -10" stroke="#fff8cb" fill="none" stroke-width="4" opacity=".85" stroke-linecap="round"/>
    </svg><div class="skiff-flags">${flags}</div></div>`;
}
