let activeBed = 0;
let bedDraft = null;
let bedUndo = [];
let pickRegion = true;
let waterAfter = true;
let bedEstimate = null;

function pennant(index) {
    const color = bedFlags[index].color;
    return `<svg aria-hidden="true" width="27" height="29" viewBox="0 0 30 32">
        <path d="M5 4V30" stroke="#886039" stroke-width="3"/>
        <path d="M6 5Q13 2 19 6Q23 9 29 7L24 13L28 20Q23 22 17 18Q13 15 6 18Z" fill="${color}"/>
        <path d="M11 11L14 8L17 11L14 14Z" fill="#fff3bd"/>
        <circle cx="5" cy="4" r="2.5" fill="#f5bb50"/>
    </svg>`;
}

function bedEntry() {
    const beds = farm.beds.filter((bed) => bed.plots.length).length;
    const label = beds ? '已划 ' + beds + ' 块田 · 管理轮作' : '划一块田，安排下一茬';
    return `<button class="bed-entry" data-op="bedMap">${pennant(farm.lastBed ?? 0)}
        <span><b>分田轮作</b><small>${label}</small></span><strong>›</strong></button>`;
}

function bedTileTitle(n, owner, network) {
    const label = owner === -1 ? '' : bedFlags[owner].name + ' · ';
    return cellName(n) + ' · ' + label + tileLabel(n, network);
}

function bedTile(n, network) {
    const c = item(n);
    const owner = bedAt(n, bedDraft);
    const own = owner === activeBed;
    const unavailable = !own && (!bedSoil(n) || owner !== -1);
    const color = owner === -1 ? 'transparent' : bedFlags[owner].color;
    let symbol = '';
    if (c?.crop) {
        symbol = ico(c.id);
    } else if (canalAt(n)) {
        symbol = canalSymbol(n, network, c.bridge);
    } else if (c) {
        symbol = buildingMarks[c.b];
    }
    const title = bedTileTitle(n, owner, network);
    const waterMark = bedSoil(n) && wet(n, network) ? '<i class="water-drop"></i>' : '';
    const mark = owner < 0 ? '' : '<i class="field-dot"></i>';
    return `<button class="bed-tile ${finished(c) ? 'ripe' : ''}" aria-label="${title}" title="${title}"
        data-op="bed/plot/${n}" aria-pressed="${own}" ${unavailable ? 'disabled' : ''}
        style="--flag:${color};grid-column:${(n % 16) - 1};grid-row:${(n >> 4) - 4}">
        ${symbol}${waterMark}${mark}<small>${cellName(n)}</small></button>`;
}

function cropPicker(key, selectedId) {
    const label = key === 'first' ? '主种' : '轮换';
    const options = minutes.map((_, i) => {
        const selected = selectedId === i ? 'selected' : '';
        return `<option value="${i}" ${selected}>${cropNames[i]}</option>`;
    });
    return `<label class="crop-picker">${label}${ico(selectedId)}
        <select aria-label="${label}" data-crop="${key}">${options.join('')}</select></label>`;
}

function bedSummary(quote, now) {
    if (!quote.schedule.length) {
        return '选空地或作物划田，蓝点表示自动供水';
    }
    const counts = minutes.map((_, id) => quote.seeds.filter((seed) => seed.id === id).length);
    const harvest = quote.harvest.length ? ['采收 ' + quote.harvest.length + ' 格'] : [];
    const sow = counts.map((count, id) => count ? '种' + cropNames[id] + ' × ' + count : '').filter(Boolean);
    const times = quote.schedule.map((crop) => crop.at).filter(Number.isFinite);
    const earliest = times.length ? harvestTime(Math.min(...times), now) : '';
    const notes = [...harvest, ...sow];
    if (earliest) {
        notes.push(earliest + ' 起可收');
    }
    if (!waterAfter && quote.dry.length) {
        notes.push(quote.dry.length + ' 格待浇水');
    }
    return bedFlags[activeBed].name + '　' + notes.join('　');
}

function bedActions(quote) {
    const moneyShort = quote.cost - farm.coins;
    let label = '浇水';
    if (quote.seeds.length) {
        label = quote.harvest.length ? '收获并补种' : '播种';
    } else if (quote.harvest.length) {
        label = '收获';
    }
    const price = quote.cost ? money(quote.cost) : '';
    const work = bedWork(quote, waterAfter);
    const apply = moneyShort > 0 ? '差 ' + money(moneyShort) : label + ' ' + price;
    const same = JSON.stringify(bedDraft) === JSON.stringify(farm.beds);
    return `<div class="bed-actions">
        ${btn('bed/undo', '↶ 退一步', '', !bedUndo.length)}
        ${btn('bed/clear', '清空划分', '', !bedDraft[activeBed].plots.length)}
        ${same ? btn('bed/view', '查看田畦', '', !bedDraft[activeBed].plots.length) : btn('bed/save', '只存计划')}
        ${quote.harvest.length && quote.seeds.length ? btn('bed/harvest', '只收获') : ''}
        ${work ? btn('bed/work', apply, 'positive', moneyShort > 0) : btn('bed/close', '返回')}
    </div>`;
}

function drawBedMap() {
    const now = farmNow();
    const dialog = $('#bed-map');
    const bed = bedDraft[activeBed];
    const network = waterNetwork();
    bedEstimate = bedQuote(bed, now, waterAfter);
    const tabs = bedFlags.map(({name}, index) => {
        const label = pennant(index) + name + '<small>' + bedDraft[index].plots.length + '</small>';
        return btn('bed/select/' + index, label, index === activeBed ? 'chosen' : '');
    });
    const oldFocus = document.activeElement?.dataset;
    dialog.innerHTML = `<div class="bed-header">
            <strong>分田轮作</strong>${money(farm.coins)}
            <button data-op="bed/close" aria-label="放弃修改">×</button>
        </div>
        <div class="bed-tabs">${tabs.join('')}</div>
        <div class="bed-grid">${fields.map((n) => bedTile(n, network)).join('')}</div>
        <div class="bed-tools">
            <div class="paint-mode">
                ${btn('bed/region', '连片', pickRegion ? 'chosen' : '')}
                ${btn('bed/single', '单格', pickRegion ? '' : 'chosen')}
            </div>
            ${cropPicker('first', bed.first)}<span>⇄</span>${cropPicker('second', bed.second)}
            <label class="bed-water"><input type="checkbox" data-water ${waterAfter ? 'checked' : ''}>顺手浇水</label>
        </div>
        <div class="bed-summary">${bedSummary(bedEstimate, now)}</div>
        ${bedActions(bedEstimate)}`;
    if (oldFocus?.op) {
        dialog.querySelector(`[data-op="${oldFocus.op}"]`)?.focus({preventScroll: true});
    } else if (oldFocus?.crop) {
        dialog.querySelector(`[data-crop="${oldFocus.crop}"]`)?.focus({preventScroll: true});
    } else if (oldFocus?.water != null) {
        dialog.querySelector('[data-water]').focus({preventScroll: true});
    }
}

// 图纸开着时，作物照常生长。收成变化后先让玩家看新报价，再决定要不要买种子。
function refreshBedMap(now) {
    const dialog = $('#bed-map');
    if (!dialog.open) {
        return;
    }
    dialog.querySelectorAll('.bed-tile').forEach((tile, index) => {
        const n = fields[index];
        if (!item(n)?.crop) {
            return;
        }
        const title = bedTileTitle(n, bedAt(n, bedDraft));
        if (tile.title !== title) {
            tile.title = title;
            tile.setAttribute('aria-label', title);
            tile.classList.toggle('ripe', finished(item(n)));
        }
    });
    const quote = bedQuote(bedDraft[activeBed], now, waterAfter);
    const summary = dialog.querySelector('.bed-summary');
    const actions = dialog.querySelector('.bed-actions');
    const stale = quote.harvest.length !== bedEstimate.harvest.length;
    if (stale && !actions.querySelector('[data-op="bed/refresh"]')) {
        actions.querySelector('[data-op="bed/harvest"]')?.remove();
        actions.lastElementChild.outerHTML = btn('bed/refresh', '更新报价', 'positive');
    }
    const label = stale ? '当前可收 ' + quote.harvest.length + ' 格' : bedSummary(quote, now);
    if (summary.textContent !== label) {
        summary.textContent = label;
    }
}

function rememberBeds() {
    bedUndo.push({beds: structuredClone(bedDraft), index: activeBed});
    if (bedUndo.length > 32) {
        bedUndo.shift();
    }
}

function openBedMap(index) {
    closePanel();
    activeBed = index;
    bedDraft = structuredClone(farm.beds);
    bedUndo = [];
    const dialog = $('#bed-map');
    dialog.oncancel = (event) => {
        event.preventDefault();
        closeBedMap();
    };
    dialog.onchange = (event) => {
        const key = event.target.dataset.crop;
        if (key) {
            rememberBeds();
            bedDraft[activeBed][key] = Number(event.target.value);
        } else {
            waterAfter = event.target.checked;
        }
        drawBedMap();
    };
    drawBedMap();
    dialog.showModal();
}

function closeBedMap() {
    const dialog = $('#bed-map');
    dialog.close();
    dialog.replaceChildren();
    bedUndo = [];
    bedDraft = bedEstimate = null;
}

function toggleBedPlot(n) {
    const bed = bedDraft[activeBed];
    const owner = bedAt(n, bedDraft);
    if (owner !== activeBed && (owner !== -1 || !bedSoil(n))) {
        return;
    }
    rememberBeds();
    const plots = pickRegion && bedSoil(n) ? sameField(n, bedDraft, activeBed) : [n];
    const selection = new Set(bed.plots);
    for (const plot of plots) {
        if (owner === activeBed) {
            selection.delete(plot);
        } else {
            selection.add(plot);
        }
    }
    bed.plots = [...selection].sort((a, b) => a - b);
}

function bedAction(op) {
    const [, action, arg] = op.split('/');
    if (action === 'close') {
        closeBedMap();
        return;
    }
    if (action === 'refresh') {
        drawBedMap();
        return;
    }
    if (action === 'view') {
        closeBedMap();
        visitFlag(activeBed);
        return;
    }
    if (['work', 'harvest', 'save'].includes(action)) {
        const quote = action === 'save' ? null : bedEstimate;
        if (!saveBeds(bedDraft, activeBed, waterAfter, quote, action === 'harvest')) {
            drawBedMap();
            $('#bed-map .bed-summary').prepend('收成已更新　');
            return;
        }
        closeBedMap();
        select('hand');
        paintAll();
        if (farm.beds[activeBed].plots.some(bedSoil)) {
            openPanel('bed');
        }
        return;
    }
    if (action === 'select') {
        activeBed = Number(arg);
    } else if (action === 'plot') {
        toggleBedPlot(Number(arg));
    } else if (action === 'clear') {
        rememberBeds();
        bedDraft[activeBed].plots = [];
    } else if (action === 'undo') {
        const step = bedUndo.pop();
        if (step) {
            activeBed = step.index;
            bedDraft = step.beds;
        }
    } else if (action === 'region' || action === 'single') {
        pickRegion = action === 'region';
    }
    drawBedMap();
}
