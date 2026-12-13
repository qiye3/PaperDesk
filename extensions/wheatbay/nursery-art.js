function bloomIcon(index) {
    const {petals, light, center} = flowerVarieties[index];
    const stem = '<path d="M19 35L20 13" stroke="#40834c" stroke-width="3"/><path d="M20 32Q6 33 6 21Q18 21 20 32Q25 19 36 23Q31 34 20 32" fill="#69a446"/>';
    if (index === 0) {
        return pic(stem + `<path d="M9 18Q8 4 19 6Q32 4 31 18" fill="none" stroke="#438557" stroke-width="2"/>
            <path d="M1 23Q9 3 17 23Q12 28 9 24Q5 28 1 23M23 21Q31 1 39 21Q34 26 31 22Q27 26 23 21" fill="${petals}" stroke="${center}" stroke-width="1.5"/>
            <circle cx="19" cy="6" r="5" fill="${light}" stroke="${center}" stroke-width="1.5"/>`);
    }
    const count = index === 1 ? 5 : 10;
    const ring = Array.from({length: count}, (_, i) => {
        const shape = index === 1 ? 'M20 1Q31 14 20 17Q9 14 20 1' : 'M20 0Q26 7 20 17Q14 7 20 0';
        return `<path d="${shape}" transform="rotate(${i*360/count} 20 16)" fill="${index === 1 || i%2 ? petals : light}"/>`;
    }).join('');
    return pic(stem + ring + `<circle cx="20" cy="16" r="6" fill="${center}"/><circle cx="19" cy="15" r="2" fill="${light}"/>`);
}

function flowerBrushIcon(brush) {
    if (brush === 1) {
        return pic('<path d="M7 12H33V35H7Z" fill="#f5b33d" stroke="#8a542e"/><path d="M5 12L20 3L35 12Z" fill="#398279" stroke="#355e54"/><path d="M8 20H32" stroke="#fff1c2" stroke-width="6"/><path d="M15 30H25" stroke="#81532a" stroke-width="4"/>');
    }
    const spec = potSpec(brush, 1);
    return spec?.plant ? ico(spec.plant) : spec?.bloom != null ? bloomIcon(spec.bloom) : null;
}

function flowerIllustration(n, now) {
    const c = item(n);
    const night = light(now) === 'night';
    const sunset = light(now) === 'gold';
    const sky = night ? '#394967' : sunset ? '#ffbc86' : '#a8e4df';
    const sea = night ? '#235278' : sunset ? '#74b2af' : '#4eaeb4';
    const potted = c.crop ? shoreBox(c.id, Math.floor(growth(c)*8), false) : bloomIcon(c.bloom);
    const neighbor = flowerNeighbors(n).find((k) => isFlower(k));
    const second = c.crop && neighbor != null ? shoreBox(item(neighbor).id, Math.floor(growth(item(neighbor))*8),false) : '';
    const blooms = (c.crop && deckPollinated(n)) ?
        `<g class="nursery-bee" transform="translate(62 42)">
            <ellipse cx="-4" cy="-6" rx="6" ry="4" fill="#fff5df" transform="rotate(30)"/>
            <ellipse cx="4" cy="-6" rx="6" ry="4" fill="#e9f7ff" transform="rotate(-30)"/>
            <ellipse rx="10" ry="6" fill="#ffc446"/><path d="M-4 -6v12M1 -6v12" stroke="#5c3524" stroke-width="3"/>
            <circle cx="7" cy="-1" r="1.5" fill="#522c1c"/></g>` : '';
    return `<svg viewBox="0 0 350 145" preserveAspectRatio="xMidYMid slice" class="nursery-card" aria-hidden="true">
        <rect width="350" height="145" fill="${sky}"/>
        <circle cx="270" cy="34" r="21" fill="#fff1ba"/>
        <path d="M0 69Q12 39 36 49Q61 52 78 70M229 70Q255 50 299 53Q328 37 350 39V71" fill="${night?'#31515c':'#72a580'}"/>
        <path d="M0 69H350V135H0" fill="${sea}"/>
        <path d="M0 91h21m34 -12h53m108 0h25m17 7h23m50 -9h47" stroke="#fff4d2" stroke-width="2" opacity=".7"/>
        <path d="M24 68L30 26H43L50 68Z" fill="#fdf6d5"/>
        <path d="M29 33H44L45 42H28ZM25 53H47L48 62H24Z" fill="#d55837"/>
        <path d="M30 27V15H43V27" fill="${night?'#ffde82':'#43646b'}"/>
        <path d="M23 17L36 8L51 17M25 26H49" fill="#424956" stroke="#424956" stroke-width="3"/>
        <path d="M0 109H350V145H0Z" fill="#cc925b"/>
        <path d="M0 122H350M0 138H350" stroke="#945a32" stroke-width="4"/>
        <path d="M6 94Q58 114 118 94T232 94T346 94" stroke="#ffe8b9" stroke-width="4" fill="none"/>
        <svg x="${second? 53:114}" y="4" width="124" height="136" viewBox="0 0 ${c.crop ? '96 118' : '32 32'}">${potted}</svg>
        <svg x="179" y="4" width="124" height="136" viewBox="0 0 96 118">${second}</svg>
        ${blooms}
    </svg>`;
}

// 三种花只作布置，使用同一组几何和材质。星灯花在入夜后亮起花芯。
function buildBlossom(index, x, z, {local, shape, pole, box, night}) {
    const {petals, light, center} = flowerVarieties[index];
    const pi = Math.PI;
    local(x, .57, z, 0, 1, () => {
        for (const [i, point] of [[0, 0, .06],[-.217, -.19, -.05],[.21,-.19,0],[.21,.19,-.08],[-.217,.19,-.03]].entries()) {
            const [u, v, rise] = point;
            const h = .52 + rise;
            local(u, 0, v, i * 2.3, 1, () => {
                pole(0, h/2, 0, .021, h, '#4a8242');
                for (let j = 0; j < 4; j++) {
                    const a = j * pi/2;
                    shape('round', Math.sin(a)*.09, .096, Math.cos(a)*.09, .072, .046, .16,
                        j%2 ? '#77a540' : '#409059', -.44, a);
                }
                if (index === 0) {
                    for (const s of [-1,1]) {
                        box(s*.071, h, 0, .16, .021, .021, '#49834c', 0, 0, -s*.34);
                        shape('pot', s*.127, h-.101, 0, .086, .126, .086, petals);
                        pole(s*.127, h-.163, 0, .092, .036, light);
                        shape('round', s*.127, h-.201, 0, .035, .04, .035, center);
                    }
                    shape('round', 0, h+.05, 0, .068, .071, .068, light);
                    return;
                }
                const count = index === 1 ? 5 : 10;
                for (let j = 0; j < count; j++) {
                    const a = 2*pi*j/count;
                    shape('round', Math.sin(a)*.112, h, Math.cos(a)*.112, index === 1 ? .073 : .041, .04, .105,
                        index === 1 || j%2 ? petals : light, -.35, a);
                }
                shape('round', 0, h+.027, 0, .084, .071, .084, center, 0, 0, 0, index === 1 && night);
            });
        }
    });
}
