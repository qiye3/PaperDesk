function bedLandscape(index, plots, now) {
    const flag = bedFlags[index];
    const night = light(now) === 'night';
    const skyColor = night ? '#384d67' : light(now) === 'gold' ? '#ffcf96' : '#bae1db';
    const crops = plots.map(item).filter((c) => c?.crop);
    const rows = [0, 1].map((row) => {
        if (!crops.length) {
            return '';
        }
        return Array.from({length: 7}, (_, column) => {
            const c = crops[(row * 7 + column) % crops.length];
            const scale = 0.66 + growth(c) * 0.28;
            const x = 80 + column * 39 - row * 17;
            const y = 75 + row * 24;
            return `<g transform="translate(${x} ${y - 30 * scale}) scale(${scale})">${ico(c.id)}</g>`;
        }).join('');
    });
    return `<svg class="bed-art" aria-hidden="true" viewBox="0 0 360 108">
        <rect width="360" height="108" fill="${skyColor}"/>
        <circle cx="260" cy="31" r="19" fill="#fff0bc"/>
        <path d="M0 45Q54 0 150 42T360 39V86H0" fill="${night ? '#426269' : '#83b497'}"/>
        <path d="M0 49Q145 62 238 43T360 44V108H0" fill="${night ? '#56704d' : '#94ba56'}"/>
        <path d="M80 57H360V108H31Z" fill="#b47c50"/>
        <path d="M61 76H360M38 101H360" stroke="#8b5f40" stroke-width="6"/>
        <path d="M30 18V88" stroke="#885934" stroke-width="5"/>
        <path d="M33 19Q44 13 60 20Q69 24 84 19L74 32L83 45Q70 50 58 44Q46 38 33 43Z" fill="${flag.color}"/>
        <path d="M43 30L50 23L57 30L50 37Z" fill="#ffe69a"/>
        <circle cx="30" cy="16" r="5" fill="#ffbe56"/>
        <path d="M9 80h1M16 91h1M44 67h1M23 73h1M56 55h1" stroke="#fff0c2" stroke-width="6" stroke-linecap="round"/>
        ${rows.join('')}
    </svg>`;
}

function bedDispatches(bed, now) {
    const ids = new Set([bed.first, bed.second, ...bed.plots.filter((n) => item(n)?.crop).map((n) => item(n).id)]);
    const needs = [];
    if (farm.pinned != null) {
        const [name, goods] = sheets[farm.pinned];
        needs.push({name, goods, link: 'orders'});
    }
    if (farm.hold?.day === today(now)) {
        const route = routeFor(now);
        needs.push({name: route.name, goods: route.loads[farm.hold.tier], link: 'dock'});
    }
    return needs.map(({name, goods, link}) => {
        if (!goods.some(([id]) => ids.has(id))) {
            return '';
        }
        const ready = have(goods);
        return line(name, inv(goods, true), btn(link, ready ? '去交货' : '看货单', ready ? 'positive' : ''));
    }).join('');
}

// 只显示按本地时钟估计的成熟数量，交卷不改变作物的时间或收益。
function bedTraining(bed, kind, now) {
    const calc = kind === 'calc';
    const duration = calc ? desk.calcMinutes : desk.rushMinutes;
    const count = harvestWindow(bed, now, duration);
    const caption = count ? '预计成熟 ' + count + ' 格' : duration + ' 分钟';
    const heading = parcels[kind][1] + (count ? ' · ' + duration + ' 分钟' : '');
    const grading = !calc && desk.autoGrade ? ' · AI 批改' : '';
    return btn('desk/' + kind, `<b>${heading}</b><small>${caption}${grading}</small>`, count ? 'match' : '');
}

function visitBed(now) {
    const bed = farm.beds[activeBed];
    const plots = bed.plots.filter(bedSoil);
    const crops = plots.map(item).filter(Boolean);
    const ripe = crops.filter((c) => due(c) <= now).length;
    const dry = crops.filter((c) => c.at == null).length;
    const empty = plots.length - crops.length;
    const next = Math.min(...crops.map(due).filter((at) => at > now));
    const headline = [ripe && ripe + ' 格可收', dry && dry + ' 格待浇', empty && empty + ' 格空地']
        .filter(Boolean).join(' · ');
    const arrival = next < Infinity ? harvestTime(next, now) + ' 起可收 · ' + live(next) : '';
    const rotation = bed.first === bed.second ? cropNames[bed.first] : cropNames[bed.first] + ' ⇄ ' + cropNames[bed.second];
    const edit = btn('bedEdit', ripe || empty ? '去收种' : '改种植计划', ripe || empty ? 'positive' : '');
    const options = ['calc', 'rush'].filter((kind) => suggestStudy(kind, now));
    const training = next === Infinity || !options.length ? '' : `<div class="bed-practice">
        ${options.map((kind) => bedTraining(bed, kind, now)).join('')}</div>`;
    const pending = readPost().filter((stamp) => /\/(calc|rush)$/.test(stamp)).at(-1);
    const parcel = pending ? line(parcels[pending.split('/')[1]][0], rewardLabel(pending.split('/')[1]),
        btn('claim/' + pending, '拆开', 'positive')) : '';
    return `<section class="bed-visit">
        ${bedLandscape(activeBed, plots, now)}
        <div class="bed-condition">
            <div><b>${headline || rotation}</b><small>${arrival || rotation}</small></div>${edit}
        </div>
        ${parcel}${bedDispatches(bed, now)}
        ${dry ? line('待浇水', dry + ' 格', btn('bedWater', '浇这块田')) : ''}
        ${training}
    </section>`;
}

function visitFlag(index) {
    activeBed = index;
    openPanel('bed');
}

function waterBed() {
    const bed = farm.beds[activeBed];
    const dry = bed.plots.filter((n) => item(n)?.crop && item(n).at == null);
    if (!dry.length) {
        return;
    }
    remember();
    dry.forEach((n) => water(n));
    save();
    paintAll();
    openPanel('bed');
}
