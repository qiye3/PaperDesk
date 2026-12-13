function nurseryLabel(brush) {
    const special = potSpec(brush, 1);
    if (special?.plant) {
        return cropNames[special.plant];
    }
    return special ? flowerVarieties[special.bloom].name : '';
}

function nurseryPatternsHTML() {
    const choices = nurseryPatterns.map(({name}, index) => btn('garden/layout/' + index, name)).join('');
    const repeat = deckTiles.some((n) => flowerSeed(farm.history[n])) ? btn('garden/repeat','照上茬') : '';
    return `<div class="deck-patterns chip">${btn('garden/furniture','‹ 布置')}${choices}${repeat}
        ${btn('garden/pattern/3','空白')}${farm.deck ? '' : '<small>花台 ' + money(deckCost) + '</small>'}</div>`;
}

function flowerBrush(brush, index) {
    const special = potSpec(brush, 1);
    const plant = special?.plant;
    const rare = flowerVarieties[index];
    const label = rare?.name || nurseryLabel(brush) || gardenName(brush);
    const locked = rare && !farm.blossoms?.includes(index);
    const pair = rare ? rare.pair.map((id) => cropNames[id]).join(' ＋ ') : '';
    const hint = locked ? pair + ' · 相邻两盆都开花后采收' :
        rare ? '装饰花 · 常开' : plant ? cropNames[plant] + ' · ' + minutes[plant]/60 + ' 小时' :
        brush === 'erase' ? '撤回这一格草图' : structures[brush][2];
    const cost = plant ? seedPrice[plant] : gardenCost(brush);
    const badge = locked ? '待育' : cost || '';
    const icon = flowerBrushIcon(brush) || gardenIcon(brush, garden.style);
    return `<button data-op="garden/brush/${brush}" title="${hint}" aria-label="${label} · ${hint}"
        aria-pressed="${garden.brush === brush}" ${locked ? 'disabled' : ''}>
        ${icon}<span>${label}</span>${badge ? '<small>' + badge + '</small>' : ''}</button>`;
}

function nurseryTools() {
    const unlocked = flowerVarieties.map((_, i) => flowerBrush('f' + i, i)).join('');
    return flowerBrush('p3') + flowerBrush('p5') + flowerBrush(1) + unlocked + flowerBrush('erase');
}

function nurseryHint(draft) {
    const {plants, nectar, next} = flowerForecast(draft);
    const icon = next.map((i) => bloomIcon(i)).join('');
    const range = nectar ? ' · 花蜜 ' + nectar : '';
    const cross = next.length ? '<span title="相邻两盆都开花后采收">齐开可育 ' + icon + '</span>' : '';
    const brush = garden.brush;
    const plant = potSpec(brush, 1)?.plant;
    const info = plant ? minutes[plant]/60 + ' 小时' : brush === 1 ? '覆盖周围两格' : gardenName(brush);
    const caption = plants.length ? '播种 ' + plants.length + ' 盆' + range : info;
    return `<b class="nursery-hint">${caption}${cross}</b>`;
}

function nurseryAction(action, value) {
    if (action === 'flowers' || action === 'furniture') {
        garden.nursery = action === 'flowers';
        garden.brush = garden.nursery ? 'p3' : 'walk';
        if (garden.nursery && !farm.deck && !farm.deckDraft && !garden.past.length &&
            JSON.stringify(garden.draft) === JSON.stringify(deckPattern(0))) {
            replaceSketch(nurseryPattern(0, garden.draft));
        } else {
            gardenHud();
        }
    } else if (action === 'layout' || action === 'repeat') {
        const next = nurseryPattern(Number(value), garden.draft);
        if (JSON.stringify(next) !== JSON.stringify(garden.draft)) {
            replaceSketch(next);
        }
    }
}

function flowerHarvest(now) {
    return deckTiles.filter((n) => isFlower(n) && due(item(n)) <= now);
}

function nurseryRibbon() {
    const count = flowerHarvest(farmNow()).length;
    const take = count ? btn('flower/take', '采花 ' + count + ' 盆', 'positive') : '';
    return take + btn('flower/open', ico(3) + '花圃');
}

function flowerPairs(n, now) {
    const c = item(n);
    const seen = new Set();
    const rows = [];
    for (const k of flowerNeighbors(n).filter(isFlower).sort((a, b) => due(item(a)) - due(item(b)))) {
        const mate = item(k);
        const index = blossomIndex(c.id, mate.id);
        if (seen.has(index) || farm.blossoms?.includes(index)) {
            continue;
        }
        seen.add(index);
        const at = Math.max(due(c), due(mate));
        const timing = at <= now ? '采收可留种' : timeOfDay(at, now) + ' 齐开可留种';
        rows.push(`<div class="nursery-pair">${bloomIcon(index)}<b>${flowerVarieties[index].name}</b>
            <span>${cellName(k)} · ${timing}</span>${ico(mate.id)}</div>`);
    }
    return rows.join('');
}

let flowerTraining;
function flowerLesson(n, now) {
    const c = item(n);
    const letter = readPost().findLast((key) => flowerTraining ? key.endsWith('/' + flowerTraining) : key.endsWith('/calc'));
    if (letter) {
        const kind = letter.split('/')[1];
        return btn('claim/' + letter, '拆信 · ' + (kind === 'calc' ? rewardLabel(kind) : '车票 × 1'), 'positive');
    }
    if (due(c) <= now) {
        return '';
    }
    const soon = due(c) <= now + desk.rushMinutes * MIN;
    if (!soon && !c.rich && !farm.fert && suggestStudy('calc', now) && due(c) > now + desk.calcMinutes * MIN) {
        return btn('flower/calc', '计算速练 ' + desk.calcMinutes + ' 分 · 堆肥 +2', 'flower-study');
    }
    if (soon && due(c) - now >= MIN && suggestStudy('rush', now)) {
        const grade = desk.autoGrade ? ' · AI 批改' : '';
        return btn('flower/rush', '限时抢分 ' + desk.rushMinutes + ' 分' + grade + ' · 预计开花', 'flower-study');
    }
    return '';
}

function flowerPanel(n) {
    const c = item(n);
    const now = farmNow();
    const art = flowerIllustration(n, now);
    const edit = btn('flower/open', '回花圃');
    if (!c.crop) {
        return art + line(flowerVarieties[c.bloom].name, '常开', edit);
    }
    const ready = due(c) <= now;
    const label = ready ? '已开花' : timeOfDay(due(c), now) + ' 开花 · ' + live(due(c));
    const {amount, nectar} = cropYield(n);
    const honey = nectar ? ' · 花蜜 +1' : '';
    const harvest = '收成 ' + amount + ' 份' + honey + '　' + money(price(c.id, now) * amount);
    const compost = !c.rich && farm.fert ? btn('flower/compost', '施肥 +1') : '';
    const action = ready ? btn('flower/one', '采花', 'positive') : compost;
    const crop = line(ico(c.id) + cropNames[c.id] + '　' + label, harvest, action);
    const actions = `<div class="nursery-actions">${flowerLesson(n, now)}${edit}</div>`;
    return art + crop + flowerPairs(n, now) + actions;
}

function flowerAction(action) {
    const now = farmNow();
    if (action === 'open') {
        openGarden(true, true);
        return;
    }
    if (!farm.deck) {
        return;
    }
    if (action === 'take' || action === 'one') {
        const plots = flowerHarvest(now).filter((n) => action === 'take' || selected === n);
        if (plots.length) {
            closePanel();
            tool = 'hand';
            batch(plots);
        }
    } else if (onDeck(selected) && isFlower(selected)) {
        if (action === 'compost' && deckCompost(selected, now)) {
            paintAll(true);
            openPanel('cell');
        } else if (action === 'rush' || action === 'calc') {
            goStudy(action, 'flower');
        }
    }
}
