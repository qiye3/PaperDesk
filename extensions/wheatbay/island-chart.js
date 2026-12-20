const wrap = (x, y, k, s) => `<g transform="translate(${x} ${y}) scale(${k})">${s}</g>`;
const use = (id, x, y, k = 1) => wrap(x, y, k, `<use href="#${id}"/>`);
function base(n) {
    const p = Array.from({length: 90}, (_, i) => {
        const a = (i * Math.PI) / 45,
            r = 1 + 0.063 * Math.sin(5 * a + n) + 0.037 * Math.cos(9 * a) + 0.024 * Math.sin(17 * a + n);
        return (r * 136 * Math.cos(a)).toFixed(1) + ',' + (r * 56 * Math.sin(a)).toFixed(1);
    }).join(' ');
    return [
        [1.33, 0, '#c4e6e7', '#a8d5d9'],
        [1.21, 0, '#b0dedd', '#99d0cc'],
        [1.1, 0, '#98d3cf', '#81c4c1'],
        [1.04, 0, '#ffffef', '#ffffef'],
        [1, 0, '#e6c693', '#c4ad87'],
        [0.94, -10, '#fce9b6', '#d1b783'],
        [0.88, -15, 'url(#grass)', '#7fac84'],
    ]
        .map(([k, y, f, s]) =>
            wrap(0, y, k, `<polygon points="${p}" fill="${f}" stroke="${s}" stroke-linejoin="round"/>`),
        )
        .join('');
}
const defs = `<defs>
<linearGradient id="water" x2=".3" y2="1"><stop stop-color="#def5ed"/><stop offset="1" stop-color="#9ed6de"/></linearGradient>
<linearGradient id="grass" x2=".2" y2="1"><stop stop-color="#91c29a"/><stop offset="1" stop-color="#dfe7a8"/></linearGradient>
<linearGradient id="beam"><stop stop-color="#ffe176"/><stop offset="1" stop-color="#ffcd41" stop-opacity="0"/></linearGradient>
<pattern id="mesh" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M0 48V0H48" fill="none" stroke="#83adb1" stroke-opacity=".17"/></pattern>
<g id="tree"><ellipse cx="4" rx="11" ry="3" fill="#487e68" opacity=".21"/><path d="M0 0V-19" stroke="#785c44" stroke-width="3"/><path d="M0-47 -11-20H-7L-14-8H14L7-20H11Z" fill="#318471"/><path d="M0-47 11-20H7L14-8H0" fill="#235865"/><path d="M-10-21 0-31 0-47Z" fill="#69a880"/></g>
<g id="stone"><path d="M-10 0 -7-9 2-13 9-7 12 0 1 3Z" fill="#729796"/><path d="M-10 0 -7-9 2-13 0-1Z" fill="#a5b7a8"/></g>
<g id="house"><path d="M-24 0V-21L-9-39 21-18V0" fill="#fffae7" stroke="#5d7772"/><path d="M3-20H21V0H3" fill="#dabf98"/><path d="M-29-19 -10-43 13-43 30-19 5-19 -10-37 -24-19Z" fill="#b76042"/><path d="M-15 0V-14H-7V0M9-14H15V-7H9Z" fill="#315465"/></g>
<g id="bird" fill="none" stroke="#527387" stroke-width="2" stroke-linecap="round"><path d="M-10-4Q-3-5 0 1Q4-5 10-4"/></g>
<g id="peak"><path fill="#719c9c" d="M-90 0 -22-91 -6-87 5-106 82 0Z"/><path fill="#477780" d="M5-106 82 0 2-9 -11-36Z"/><path fill="#f4f6de" d="M-52-51 -22-91 -6-87 5-106 46-50 15-71 12-52 -9-67 -18-59 -23-71Z"/></g>
<g id="boat"><path d="M-29 0Q0 5 28-2L15 10H-18Z" fill="#2f556c"/><path d="M-1 0V-50" stroke="#31546c" stroke-width="2"/><path d="M-5-45 -27-4 -5-4Z" fill="#fdfbef" stroke="#96aca7"/><path fill="#db7d4d" d="M3-39 24-6 3-4Z" fill="#db7d4d"/><path d="M-32 13H12M18 13H30" stroke="#fff" stroke-width="3"/></g>
</defs>`;
function island(i, on) {
    const trees = [
        [
            [-101, 1, 0.75],
            [-85, 18, 0.95],
            [-70, -9, 1.1],
            [-57, 9, 0.78],
            [63, -19, 0.91],
            [85, 0, 0.78],
            [100, 6, 0.55],
        ],
        [
            [-96, 0, 0.62],
            [-74, -16, 1.1],
            [-53, -6, 0.94],
            [58, -21, 1.15],
            [79, -6, 0.87],
            [97, 1, 0.6],
        ],
        [
            [-105, 3, 0.84],
            [-83, -9, 1.17],
            [-64, 13, 0.78],
            [72, 5, 1],
            [92, 9, 0.85],
        ],
    ][i];
    return (
        base(i + 1) +
        (i === 0
            ? use('peak', -44, -24, 0.79)
            : i === 2
              ? use('peak', 36, -22, 1.04) + use('peak', -36, -21, 0.77)
              : '') +
        `<path d="M-24 49 Q-65 27 -6 19 T-2-20" fill="none" stroke="#f5e3b6" stroke-width="9" stroke-linecap="round"/>` +
        trees.map((p) => use('tree', ...p)).join('') +
        (i === 0 ? wheatFields() : i === 1 ? flowerBank() : '') +
        (i === 2 ? port() : landmark(i, on)) +
        use('house', i === 1 ? 35 : -44, 14, 0.79) +
        use('tree', i === 1 ? -61 : 58, 24, 0.9) +
        use('tree', i === 1 ? -80 : 74, 21, 0.65) +
        use('stone', -66, 36, 0.76) +
        use('stone', 55, 34, 0.6)
    );
}
function landmark(i, on) {
    if (i === 0)
        return `<path d="M-9 1L4-74H32L46 1Z" fill="#fff7dd" stroke="#755c49" stroke-width="1.5"/><path d="M19-74H32L46 1H18Z" fill="#e4c9a4"/><path d="M-1-66 17-91 39-66Z" fill="#ad5a42"/><path d="M12 1V-14H23V1" fill="#325369"/>
 <g transform="translate(18 -48)"><g class="${on ? 'spin' : ''}">${[0, 90, 180, 270].map((a) => `<path transform="rotate(${a + 30})" d="M0 0V-53H14V-20H1" fill="#fcf8da" stroke="#715443" stroke-width="2"/>`).join('')}<circle r="5" fill="#724031"/></g></g>`;
    if (i === 1)
        return `${on ? '<path d="M3-113L218-178V-70Z" fill="url(#beam)"/><circle cy="-113" r="32" fill="#ffdc68" opacity=".36"/>' : ''}
 <path d="M-24 0 -12-98H12L24 0Q0 9-24 0Z" fill="#fffee9" stroke="#486677" stroke-width="1.5"/>
 <path d="M-15-76Q0-72 15-76L18-54Q0-50-18-54ZM-21-33Q0-28 21-33L23-12Q0-7-23-12Z" fill="#d65e45"/>
 <path d="M5-96H12L24 0L8 3Z" fill="#3d526d" opacity=".2"/>
 <path d="M-6 3V-10A6 6 0 0 1 6-10V3M-3-39V-48H3V-39" fill="#294762"/>
 <rect x="-14" y="-126" width="28" height="26" rx="2" fill="${on ? '#ffdb64' : '#88adbf'}" stroke="#2c4a62" stroke-width="4"/>
 <path d="M-23-125 0-142 23-125Z M-23-102H23V-97H-23" fill="#324f69"/><path d="M0-139V-151M-21-102V-110H21V-102M-5-126V-103M5-126V-103" fill="none" stroke="#324f69" stroke-width="2"/>`;
    return `<ellipse cy="1" rx="50" ry="13" fill="#739d8c"/><path d="M-41-47H41V0Q0 16-41 0Z" fill="#fcf4d8" stroke="#566774"/><path d="M-41-38H41M-31-27V-9M-20-26V-8M-9-25V-7M2-24V-6M13-25V-7M24-26V-8M34-28V-10" stroke="#587688" stroke-width="5"/>
 <path d="M-46-45A46 46 0 0 1 46-45Z" fill="#427393"/><path d="M-36-45Q-35-86 0-91Q-14-79-14-45" fill="#78adc3"/>
 <path d="M4-87 56-119" stroke="#243d60" stroke-width="12"/><path d="M50-115 58-120" stroke="#d4a451" stroke-width="19"/>
 ${on ? '<g class="twinkle" fill="#eda52e"><path d="M93-160l5 14 14 5-14 5-5 14-5-14-14-5 14-5Z"/><circle cx="63" cy="-156" r="4"/><circle cx="116" cy="-118" r="5"/></g>' : ''}`;
}

function wheatFields() {
    return [-38, 2, 42].map(x => wrap(x, 22, 1,
        '<path d="M-15 -8H22L12 7H-25Z" fill="#bf8837" stroke="#ffdf87" stroke-width="3"/>' +
        [0, 4, 8].map(y => `<path d="M${-17-y/2} ${y-6}h34" stroke="#ffca46" stroke-width="2"/>`).join(''))).join('');
}
function flowerBank() {
    return Array.from({length:28}, (_, i) => wrap((i%14)*10-64, 14+Math.floor(i/14)*9+Math.sin(i)*4, 1,
        '<path d="M0 0v8" stroke="#48845a" stroke-width="2"/><circle r="5" fill="#ffcc3c"/><circle r="2.4" fill="#944e23"/>')).join('');
}
function port() {
    return (
        use('house', -11, -23, 1.25) +
        use('house', 26, 1, 0.86) +
        (false
            ? `<g transform="translate(-27 0)">${use('house', 0, 0, 1.36)}<rect x="5" y="-69" width="9" height="19" fill="#894735"/><path d="M9-70Q-6-80 9-90T6-110" fill="none" stroke="#faffff" opacity=".8" stroke-width="7"/><circle cy="-6" cx="20" r="14" fill="#97663c" stroke="#633921" stroke-width="3"/><path d="M9-6H31M20-17V5" stroke="#ffdc98" stroke-width="3"/></g>`
            : '') +
        (true
            ? `<g transform="translate(55 32) rotate(-30)"><rect y="-3" width="18" height="78" fill="#84573d"/>${Array.from({length: 10}, (_, i) => `<rect x="-2" y="${i * 7}" width="22" height="6" fill="#d9a369"/>`).join('')}</g>${use('boat', 125, 79, 0.77)}`
            : '')
    );
}
const artPos = [
    [185, 240, 2],
    [514, 155, 0],
    [834, 240, 1],
];
function chartImage(n) {
    const waves = Array.from({length: 100}, (_, i) =>
        wrap(
            (i * 157 + 24) % 1030,
            (i * 79 + 83) % 410,
            0.53 + (i % 4) * 0.13,
            '<path d="M-17 0q5 4 10 0t10 0t10 0" fill="none" stroke="#78b0bb" opacity=".5" stroke-width="1.6"/>',
        ),
    ).join('');

    return `<svg viewBox="0 0 1030 400">${defs}<rect width="1030" height="400" fill="url(#water)"/><rect width="1030" height="400" fill="url(#mesh)"/>${waves}
 <path d="M194 237C192 58 344 119 506 151S648 380 832 240" fill="none" stroke="#427886" stroke-width="3" stroke-linecap="round" stroke-dasharray="3 10"/>
 ${artPos.map(([x, y, i], j) => wrap(x, y, 0.95, `<g class="mapLink" data-op="pick" data-index="${j}" opacity="${!game.islands[j] && j !== n ? 0.74 : 1}">${island(i, n === j)}</g>`)).join('')}
 ${use('boat', 682, 298, 0.83)}${use('boat', 296, 121, 0.67)}${[
     [75, 111],
     [110, 90],
     [145, 102],
     [678, 69],
     [712, 46],
     [744, 54],
     [966, 312],
 ]
     .map(([x, y]) => use('bird', x, y, 0.94))
     .join('')}
 <g transform="translate(947 70)" stroke="#648f9f" opacity=".74"><circle r="32" fill="none"/><circle r="27" fill="none"/><path d="M0-41 7-6 39 0 6 6 0 41-6 6-39 0-6-6Z" fill="#faf7e7"/><path d="M0-41 0 0-6-6ZM0 0 0 41 6 6ZM0 0 39 0 7-6ZM0 0-39 0-6 6Z" fill="#457987"/></g></svg>`;
}
