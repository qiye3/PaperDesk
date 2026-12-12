function sowingLandscape(now) {
    const sky = light(now);
    const night = sky === 'night';
    const sun = sky === 'gold' ? '#ffb47e' : night ? '#384762' : '#a8dada';
    const near = night ? '#445f4c' : '#87aa50';
    const far = night ? '#46646c' : '#86b58b';
    const wood = night ? '#71513a' : '#9c6533';
    const trees = [8, 24, 97, 115, 130, 161, 300, 313, 337, 361, 456, 471].map((x, i) =>
        `<g transform="translate(${x} ${50 + 8 * Math.cos(i)})">
            <path d="M0-11V8" stroke="${wood}" stroke-width="5"/>
            <path d="M-14 0L0-24L14 0Z" fill="#376851"/>
            <path d="M-12-8L0-33L12-8Z" fill="${night ? '#507669' : '#559559'}"/>
        </g>`,
    ).join('');
    const fence = [12, 56, 100, 295, 339, 383, 427, 471].map((x) =>
        `<path d="M${x} 85v-29l5-5 5 5v30" fill="#efcc8d"/>`,
    ).join('');
    const rows = [0, 1, 2, 3, 4, 5].map((i) =>
        `<path d="M${207 + i * 12} 54L${146 + i * 31} 90" stroke="${night ? '#af8a50' : '#f6c964'}" stroke-width="8"/>`,
    ).join('');
    return `<svg class="sow-sky" aria-hidden="true" viewBox="0 0 480 86" preserveAspectRatio="xMidYMid slice">
        <rect width="480" height="86" fill="${sun}"/>
        <circle cx="248" cy="28" r="21" fill="#fff1b5"/>
        <path d="M0 39Q30 10 93 31T216 36Q255 24 287 34Q317 43 364 24T480 25V70H0" fill="${far}"/>
        <path d="M0 35Q77 28 144 43T290 41T480 34V86H0" fill="${near}"/>
        ${trees}
        <g transform="translate(60 36) scale(1.36)">${pickupCottage(0, 0, '#bc4d2c', night ? '#ffd77a' : '#4b6a70', false)}</g>
        <path d="M0 57Q78 51 132 58T278 52T480 62V88H0" fill="${night ? '#516946' : '#a9bb58'}"/>
        <path d="M116 86L193 53H268L315 86Z" fill="${night ? '#816447' : '#c68b4c'}"/>${rows}
        <path d="M0 64H116M287 64H480M0 77H116M287 77H480" stroke="#f9dfae" stroke-width="7"/>
        ${fence}
        <g transform="translate(396 28)">
            <path d="M0 10V60M-34 19L34 13" stroke="#73432c" stroke-width="6" stroke-linecap="round"/>
            <path d="M-31 11L-8 12L11 10L31 6L32 20L15 23L16 41L5 37L-2 43L-17 39L-15 25L-30 25Z" fill="#497e87"/>
            <path d="M-7 13L-6 35M7 15V36M-26 12L-25 22M25 9L27 20" stroke="#7ca694" stroke-width="4"/>
            <circle cy="-2" r="15" fill="#ffe1a1"/>
            <path d="M-14 12Q7 8 16 10L11 18H-3L-20 29L-22 23L-9 15Z" fill="#c54d30"/>
            <g transform="rotate(7)">
                <path d="M-15-8L-10-23H7L13-7" fill="#e0a43c"/>
                <path d="M-14-12H11" stroke="#9e4c28" stroke-width="5"/>
                <ellipse cx="-2" cy="-8" rx="24" ry="4" fill="#ffce63"/>
            </g>
            <path d="M-6-3h.1M5-3h.1" stroke="#4e3a2a" stroke-width="3.8" stroke-linecap="round"/>
            <path d="M-5 4Q0 9 5 4" fill="none" stroke="#975636" stroke-width="1.7"/>
            <path d="M-38 17l-6-3v9l7-2M38 10l5-4v11l-6-2" fill="#fbcc61"/>
        </g>
        <path d="M177 13Q185 13 190 20Q194 13 201 14M207 25Q213 24 217 29Q220 23 227 24"
            stroke="#fff5da" stroke-width="2.5" stroke-linecap="round" fill="none"/>
        <path d="M-6 86Q13 65 36 81Q52 68 76 86M307 86Q336 63 356 81Q383 71 405 86M416 86Q445 58 477 86"
            fill="#52834f"/>
        <path d="M16 79h1M57 78h1M330 78h1M378 81h1M455 78h1" stroke="#fff6b7" stroke-width="5" stroke-linecap="round"/>
    </svg>`;
}

function sowingPacket(id) {
    return `<svg class="sow-packet" aria-hidden="true" viewBox="0 0 54 60">
        <g transform="rotate(-7 27 30)">
            <rect x="6" y="4" width="42" height="53" rx="4" fill="#edca87" stroke="#cc9a57" stroke-width="1"/>
            <rect x="6" y="4" width="42" height="11" rx="3" fill="${colors[id]}"/>
            <path d="M10 9H44M10 52H44" stroke="#fff4ca" stroke-width="1.5" stroke-dasharray="3 2"/>
            <circle cx="27" cy="32" r="16" fill="#fffae4"/>
            <g transform="translate(11 16)">${ico(id)}</g>
        </g>
    </svg>`;
}
