// 左侧是这一炉的原料，炉里只画正在烤的点心，右边晾架上的每一份都可以取走。
function pastryShape(recipe) {
    const loaf = `<path d="M-36 1C-40-23-13-27 0-26C21-27 41-17 37 1L32 14Q2 20-31 14Z"
        fill="#ca692c" stroke="#83401f" stroke-width="2.5"/>
        <path d="M-35-4Q-32-25 1-25Q33-24 36-4Q31 10 0 9Q-27 10-35-4" fill="#ed9a39"/>
        <path d="M-32-10Q-25-24 2-24Q20-24 31-13Q6-17-5-11Q-24-2-32-10" fill="#ffbf54"/>
        <g fill="#ffecac"><path d="M-25-17Q-14-19-11-3Q-20-6-25-17M-8-23Q5-19 6-3Q-4-8-8-23M11-22Q23-16 23-5Q14-10 11-22"/>
        <circle cx="-26" cy="-3" r="1.4"/><circle cx="9" cy="2" r="1.4"/><circle cx="-9" cy="-4" r="1"/></g>`;
    const pie = `<path d="M-36-6L-30 12Q-6 24 31 12L37-6" fill="#cc7336" stroke="#7a3a25" stroke-width="3"/>
        <ellipse cy="-6" rx="39" ry="16" fill="#ffe3a0" stroke="#a34b27" stroke-width="3"/>
        <ellipse cy="-7" rx="33" ry="12" fill="#bf4c25"/>
        <path d="M-31-10L-10 3M-20-16L12 4M-4-18L26-1M12-18L32-7M31-11L10 4M20-16L-12 4M4-18L-26-1M-12-17L-32-6"
            stroke="#f9bc56" fill="none" stroke-width="4.7"/>
        <ellipse cy="-6" rx="37" ry="15" fill="none" stroke="#ef9a38" stroke-width="4" stroke-dasharray="3 6"/>`;
    return `<ellipse cy="15" rx="40" ry="6.5" fill="#5e2e214d"/>${recipe === 1 ? loaf : pie}`;
}

function pastryIcon(recipe) {
    return `<svg aria-hidden="true" viewBox="-43 -30 86 54" width="58" height="38">${pastryShape(recipe)}</svg>`;
}

function bakeWindow(now) {
    const night = light(now) === 'night';
    const dusk = light(now) === 'gold';
    const sky = night ? ['#223860', '#927bad'] : dusk ? ['#ee896b', '#ffda82'] : ['#62c5e1', '#fff5bf'];
    const waves = night ? '#467694' : dusk ? '#dd9172' : '#4bafba';
    const distant = night ? '#384f77' : dusk ? '#be8265' : '#71af9c';
    const stars = Array.from({length: 27}, (_, i) =>
        `<circle cx="${(i * 73 + i * i * 7) % 217}" cy="${((i * 43 + i * i * 11) % 61) + 8}" r="${i % 4 ? 1 : 1.7}"/>`).join('');
    const clouds = `<path d="M0 54Q6 39 21 44C30 27 51 32 56 43Q73 40 81 54ZM126 37Q132 27 141 29Q155 4 169 28Q182 25 188 37Z"/>`;
    return `<linearGradient id="bay-sky" x2="0" y2="1">
        <stop stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>
        <g id="bay-window">
            <rect x="-10" y="-8" width="240" height="145" rx="11" fill="#754327"/>
            <rect width="220" height="126" fill="url(#bay-sky)"/>
            <g fill="#fff3cb">${night ? stars : clouds}</g>
            <path d="M0 78Q28 59 59 72Q89 54 113 66Q151 80 172 65Q197 58 220 71V91H0Z" fill="${distant}"/>
            <path fill="${waves}" d="M0 83H220V126H0Z"/>
            <path d="M6 90H38M67 96H82M167 90H198M128 105H154M185 115H215M52 118H75M36 101H48"
                stroke="#fff6ce" stroke-width="2" opacity=".65"/>
            <path d="M-3 0H223V129H-3ZM0 61H220M109 0V126" stroke="#ad6233" stroke-width="7" fill="none"/>
            <path d="M2 67H105M113 67H217M114 2V59M114 67V124" stroke="#f2b564" stroke-width="2"/>
            <rect x="-15" y="126" width="250" height="11" rx="4" fill="#d58748"/>
        </g>`;
}

function bakeHearth(inside) {
    const brick = Array.from({length: 15}, (_, i) => `<rect x="398" y="32" width="24" height="34" rx="4"
        fill="${['#b35132', '#d56732', '#da8140', '#c86334'][i % 4]}" transform="rotate(${(i - 7) * 12} 410 145)"/>`).join('');
    const fire = Array.from({length: 7}, (_, i) => `<g transform="translate(${353 + i * 19} 143)">
        <path class="oven-flame" style="animation-delay:-${i * .21}s" fill="#ff9931"
            d="M-14 0Q-20-18-6-31L-5-18Q7-25 3-${44 + (i % 3) * 11}Q22-21 12 0"/>
        <path d="M-8 0Q-12-12 0-24Q0-13 6-17L10 0" fill="#ffe374"/></g>`).join('');
    const trays = inside.map(({i}, n) => {
        const x = inside.length > 1 ? 372 + 76 * n : 410;
        return `<g transform="translate(${x} 130) scale(${inside.length > 1 ? .84 : 1.15})">${pastryShape(i)}</g>`;
    }).join('');
    return `<path d="M313 2L354-48H466L507 2L562 144V189H258V144Z" fill="#ac5733"/>
        <path d="M277 159V131Q278 21 389 13H431Q537 19 543 132V160" fill="#f3bb74"/>
        <path d="M293 169V141A117 117 0 0 1 527 141V169" fill="#833e28"/>
        ${brick}
        <path d="M329 155V144A81 76 0 0 1 491 144V155Z" fill="url(#oven-glow)" stroke="#5b3029" stroke-width="5"/>
        <g>${fire}</g>
        <path d="M335 138H485L490 154H329Z" fill="#773725"/>
        <path d="M342 141H383M447 140H480M373 147H420" stroke="#f0772f" stroke-width="3"/>
        ${trays}
        <rect x="286" y="154" width="248" height="27" rx="4" fill="#844128"/>
        <rect x="272" y="153" width="276" height="11" rx="5" fill="#f7c880" stroke="#9d5630" stroke-width="3"/>
        <circle cx="410" cy="33" r="23" fill="#653823"/><circle cx="410" cy="33" r="19" fill="#305f5c" stroke="#ffcc70" stroke-width="3"/>
        <path d="M410 45V22M410 39L402 33M410 39L418 33M410 32L403 26M410 32L417 26" stroke="#ffdf8c" stroke-width="3"/>
        <path d="M261 5H337M485 5H559" stroke="#824426" stroke-width="13"/>`;
}

function bakingKitchen(now, plan, jobs, running) {
    const night = light(now) === 'night';
    const inside = jobs.filter((job) => bakingStage(job, now) === 'oven');
    const ready = jobs.filter((job) => job.done <= now);
    const mixing = running && jobs.find((job) => job.start <= now && now < ovenAt(job));
    const ingredients = running ? mixing?.cost ?? [] : plan.cost;
    const amount = (id) => ingredients.find(([key]) => key === id)?.[1] ?? 0;
    const sacks = [8, 1].flatMap((id) => Array(amount(id) / (id === 1 ? millCost : 1)).fill(id))
        .map((id, n) => `<g transform="translate(${(amount(4) ? 49 : 20) + n * 44} ${115 + n * 8}) scale(1.43)">
            ${grainSack(id === 8).replace('<svg ', '<svg width="44" height="50" ')}</g>`).join('');
    const cooling = ready.map(({i}, n) => {
        const row = Math.floor(n / 3);
        const x = 667 + (n % 3 - (Math.min(3, ready.length - row * 3) - 1) / 2) * 65;
        const steam = `<path class="bake-steam" d="M-11-27Q-22-38-12-48T-8-65M6-29Q0-38 10-48T13-66"
            fill="none" stroke="#fffbe8" stroke-width="3.3" opacity=".82"/>`;
        return `<g transform="translate(${x} ${(ready.length < 4 ? 166 : 151) + row * 26}) scale(${ready.length < 3 ? 1 : .8})">
            ${steam}${pastryShape(i)}</g>`;
    }).join('');
    const herbs = Array.from({length: 6}, (_, n) => {
        const x = [8, 35, 252, 562, 794, 816][n];
        const leaves = Array.from({length: 7}, (_, j) => `<ellipse cy="${j * 9}" cx="${j % 2 ? 7 : -6}"
            rx="6" ry="11" transform="rotate(${j % 2 ? 42 : -42} 0 ${j * 9})" fill="${['#4f7740', '#78953e', '#9da941'][j % 3]}"/>`).join('');
        return `<g transform="translate(${x} ${n % 2 ? -19 : 6})"><path d="M0 0V66" stroke="#4e6839" stroke-width="3"/>${leaves}</g>`;
    }).join('');
    return `<svg class="bake-art" aria-hidden="true" viewBox="0 0 820 216" stroke-linecap="round" stroke-linejoin="round">
        <defs>
            ${bakeWindow(now)}
            <radialGradient id="oven-glow" cy=".9" r=".78"><stop stop-color="#ffbc34"/>
                <stop offset=".58" stop-color="#b64119"/><stop offset="1" stop-color="#462626"/></radialGradient>
            <pattern id="bake-cloth" width="18" height="18" patternUnits="userSpaceOnUse">
                <rect width="18" height="18" fill="#fff1d0"/><path d="M0 4H18M4 0V18" stroke="#dc6644" stroke-width="8" opacity=".46"/>
            </pattern>
            <pattern id="bake-wire" width="15" height="11" patternUnits="userSpaceOnUse">
                <path d="M0 0H15M0 0V11" stroke="#754630" stroke-width="3"/>
            </pattern>
        </defs>
        <rect width="820" height="216" fill="#c68249"/>
        <use href="#bay-window" x="28" y="10"/><use href="#bay-window" x="572" y="10"/>
        <circle cx="630" cy="45" r="18" fill="#fff3ae"/>
        <path d="M702 105Q726 92 749 95Q773 95 792 104V110H702Z" fill="#446b55"/>
        <path d="M738 95L743 51H755L761 95Z" fill="#fff0ca"/>
        <path d="M742 68H757M740 83H759" stroke="#c45442" stroke-width="8"/>
        <rect x="741" y="45" width="16" height="12" fill="#ffdc6c" stroke="#734331" stroke-width="3"/>
        <path d="M736 45L749 34L762 45Z" fill="#d4583d"/>
        <path d="M174 108H216L209 115H181Z" fill="#995633"/><path d="M193 106V74L174 106ZM198 105V85L212 106Z" fill="#fff2cc"/>
        <path d="M196 77L206 79L196 83Z" fill="#ed7b45"/>
        ${night ? '<path d="M748 49L632 20V69Z" fill="#ffe7884a"/>' : ''}
        <g transform="translate(81 112)" stroke-width="2.3" stroke="#76432a">
            <path d="M-5 14V23H1M9 14V23H15" stroke-width="3"/>
            <path d="M-29-8L-16-5Q-4 0-1-12Q-1-28 12-28Q29-28 26-9Q25 12 9 17Q-13 20-20 2Z" fill="#fff7db"/>
            <path d="M-31-8Q-12-9 3 1Q-14 10-31-8" stroke="#466076" fill="#799396"/>
            <path d="M25-15L39-10L25-8Z" fill="#f59933"/>
            ${night ? '<path d="M9-14Q14-10 18-14" stroke="#4a3430" fill="none"/>' : '<circle cx="15" cy="-14" r="2.4" fill="#4a3430" stroke="none"/>'}
            <path d="M-1-6Q14-2 24-7L23-2Q13 3-5-2Z" fill="#d94e38" stroke="#a93923"/>
            <path d="M-5-5L-17-3L-16-11Z" fill="#d94e38" stroke="#a93923"/>
        </g>
        ${bakeHearth(inside)}${herbs}
        <path d="M0 154H248V165H570V154H820V216H0Z" fill="#e9a55e"/>
        <path d="M0 159H250M572 159H820M0 184H820M0 209H820" stroke="#b86d3b" stroke-width="3"/>
        <path d="M0 163H228M570 163H820M0 188H820M0 213H820" stroke="#ffd68b" stroke-width="2"/>
        <path d="M572 151H790L815 216H547Z" fill="url(#bake-cloth)"/>
        <path d="M569 150H769L785 196H549Z" fill="#63331b45"/>
        <path d="M569 144H769L785 189H549Z" fill="url(#bake-wire)" stroke="#71422b" stroke-width="4"/>
        ${cooling}
        <ellipse cx="187" cy="189" rx="78" ry="10" fill="#8b442f4d"/>
        <path d="M234 161L270 97" stroke="#7e4528" stroke-width="11"/>
        <ellipse cx="270" cy="97" rx="10" ry="18" transform="rotate(29 270 97)" fill="#b06838" stroke="#7e4528" stroke-width="3"/>
        <path d="M134 146Q141 192 180 191H207Q242 189 250 146Z" fill="#378283" stroke="#68432b" stroke-width="3"/>
        <path d="M145 165Q197 172 239 165M151 174Q182 183 233 174" fill="none" stroke="#ffe7af" stroke-width="4"/>
        <ellipse cx="192" cy="146" rx="59" ry="8" fill="#224f53" stroke="#ffdfa0" stroke-width="5"/>
        ${ingredients.length ? '<path d="M141 147Q150 130 167 136Q183 112 208 133Q226 124 242 147Q211 155 141 147" fill="#fff4d5"/>' : ''}
        ${sacks}
        ${amount(6) ? '<ellipse cx="118" cy="187" rx="19" ry="13" transform="rotate(-23 118 187)" fill="#ffe7bd" stroke="#c8814d" stroke-width="2.8"/>' : ''}
        ${amount(4) ? `<g transform="translate(35 171) scale(.84)"><path d="M-1-17Q3-33 13-35" fill="none" stroke="#4c6936" stroke-width="8"/>
            <ellipse rx="39" ry="25" fill="#ea6a20" stroke="#ad4a22" stroke-width="2.5"/>
            <ellipse rx="24" ry="26" fill="#f29224" stroke="#cf5925" stroke-width="3"/><ellipse rx="10" ry="26" fill="#ffb32d"/></g>` : ''}
        <g transform="translate(383 191) rotate(-5)">
            <ellipse cy="7" rx="97" ry="10" fill="#6a382634"/>
            <path d="M-89 0H89" stroke="#743c25" stroke-width="13"/>
            <rect x="-63" y="-13" width="126" height="26" rx="10" fill="#cb763b" stroke="#8d4824" stroke-width="3"/>
            <path d="M-55-6H55" stroke="#ffcd7c" stroke-width="5"/></g>
        <g transform="translate(486 171)">
            <path d="M0-23H37V20Q37 27 30 27H7Q0 27 0 20Z" fill="#b43437" stroke="#783328" stroke-width="3"/>
            <rect y="-10" width="37" height="24" fill="#fff4d1"/><path d="M18 8Q3-1 15-4L18-2Q24-8 27-2Q29 2 18 8" fill="#cc4937"/>
            <path d="M-5-16L1-29H36L42-16Z" fill="url(#bake-cloth)"/><path d="M1-24H35" stroke="#a85a32" stroke-width="3"/></g>
    </svg>`;
}
