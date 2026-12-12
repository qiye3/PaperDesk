// 远岸随本机时段换色。船身展示本次送出的货物，回执上驶离栈桥。
function packingCoast(quote, now, sent) {
    const sky = light(now);
    const night = sky === 'night';
    const colors = {
        day: ['#9ed9de', '#ffefd3', '#5ab6b5', '#74a884', '#84b157'],
        gold: ['#f5a178', '#ffebad', '#629ea1', '#849275', '#7d974d'],
        night: ['#233855', '#72799c', '#355b77', '#485d73', '#3d6656'],
    }[sky];
    const crates = quote.stops.map((stop, i) => {
        const icon = ico(stop.goods[0][0]);
        const label = stop.bonus ? '#d8542c' : '#cc914c';
        return `<g transform="translate(${61 + 25 * i} ${i % 2 ? 49 : 45})">
            <g transform="scale(.8)">${icon}</g>
            <rect x="1" y="15" width="25" height="17" fill="${label}" rx="2"/>
            <path d="M4 18H23M4 25H23" stroke="#f1bd69" stroke-width="3"/>
            <path d="M6 16V32M20 16V32" stroke="#976138" stroke-width="2"/>
        </g>`;
    }).join('');
    const trees = [0, 17, 43, 56, 74, 272, 289, 301, 345, 359].map((x, i) =>
        `<g transform="translate(${x} ${28 + 9 * Math.sin(i * 4)})">
            <path d="M-13 23L0-3L13 23Z" fill="${colors[3]}"/>
            <path d="M-16 28L0 7L16 28Z" fill="${colors[4]}"/>
        </g>`,
    ).join('');
    return `<svg class="packing-coast" aria-hidden="true" viewBox="0 0 360 114" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="coast" x2="0" y2="1">
            <stop stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/>
        </linearGradient></defs>
        <rect width="360" height="75" fill="url(#coast)"/>
        <circle cx="247" cy="27" r="17" fill="#fff1bf"/>
        <path d="M0 36Q55 9 115 48T198 48Q226 27 273 47T360 24V79H0" fill="${colors[3]}"/>
        ${trees}
        <path d="M0 44Q78 39 126 60Q206 72 276 50Q304 42 360 46V67H0Z" fill="${colors[4]}"/>
        <path d="M0 51L117 60H266L360 46V114H0Z" fill="${colors[2]}"/>
        <path d="M294 51L299 19H314L319 51Z" fill="#fff2cd"/>
        <path d="M293 17L307 7L320 17ZM296 34H317L316 27H298Z" fill="#bb5133"/>
        <path d="M299 16V23H314V16Z" fill="${night ? '#ffd761' : '#624a38'}"/>
        <path d="M319 47V35H343V47" fill="#f7dfa9"/><path d="M314 36L330 25L347 36Z" fill="#bd4837"/>
        <path d="M30 44V29L44 20L57 31V45M58 46V34H76V47" fill="#fff3cb"/>
        <path d="M24 31L44 15L63 31ZM53 35L67 25L81 35Z" fill="#c65d3e"/>
        <path d="M39 44V34H47V44M63 43V38H68V43" fill="${night ? '#ffcc58' : '#6f5135'}"/>
        <path d="M118 15Q125 15 130 22Q131 15 140 14M150 26Q155 25 158 30Q160 24 167 24"
            stroke="#fffbe0" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path d="M18 59H49M248 68H276M282 86H328M244 98H261M312 105H350M7 102H72M95 107H154"
            stroke="#fff4cd" stroke-width="3" opacity=".55" stroke-linecap="round"/>
        <g class="packing-boat" transform="translate(${sent ? 54 : 0} 0)">
            <path d="M166 78V50H201V74L212 77M172 49V42H184V50" fill="#fff1c6"/>
            <path d="M161 50H206M193 47V18" stroke="#695142" stroke-width="3"/>
            <path d="M191 18H167L175 25L167 31H191Z" fill="#e65e36"/>
            <path d="M171 56H182V65H171ZM186 56H196V65H186Z" fill="#365968"/>
            ${crates}
            <path d="M52 74H189L231 65L212 92H69Z" fill="#ba4832"/>
            <path d="M58 81H192L226 73" stroke="#fff1da" fill="none" stroke-width="4"/>
            <path d="M47 74H189L233 65" stroke="#7e3b2b" stroke-width="4" fill="none"/>
            <circle cx="94" cy="79" r="8" fill="none" stroke="#4a4740" stroke-width="4"/>
            <path d="M51 92Q61 87 71 92T91 92T111 92T131 92T151 92T171 92T191 92T211 92T231 92"
                stroke="#d5efe1" stroke-width="5" fill="none"/>
        </g>
        <path d="M12 71V103M41 71V100" stroke="#744832" stroke-width="7"/>
        <path d="M0 79H51" stroke="#af7142" stroke-width="9"/>
        <path d="M0 76H51" stroke="#f3bf7c" stroke-width="4"/>
    </svg>`;
}
