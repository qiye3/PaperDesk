// 搬迁区与花台同宽同高，保留院子里各件物品的相对位置。保留岛上原有的石板主路。
function movableDecoration(n) {
    const c = item(n);
    return canUse(n) && deckTool(c?.b) && (c.b !== 3 || c.style != null) && !farm.gardenDraft?.[n];
}

function decorationVersion(c) {
    return [c.b, c.style, c.turn, c.at].join('/');
}

function deckTransfer(origin, skipped = [], fixed = {}, revised = {}) {
    const draft = {};
    if (!Number.isInteger(origin) || origin % 16 < 2 || origin % 16 > 9 || ![5, 6].includes(origin >> 4)) {
        return draft;
    }
    for (const n of deckTiles) {
        const from = origin + n - deckStart;
        if (item(n) || fixed[n] || !movableDecoration(from) || skipped.includes(from)) {
            continue;
        }
        const c = item(from);
        draft[n] = revised[from] ?? {
            b: c.b, style: c.style ?? 0, turn: c.turn ?? 0, from, version: decorationVersion(c),
        };
    }
    return draft;
}

function transferOrigin(fixed = {}) {
    let origin = 82;
    let score = 0;
    for (const n of fields) {
        const draft = deckTransfer(n, [], fixed);
        const value = Object.values(draft).reduce((sum, {b}) => sum + 1 + structures[b][1] / 1000, 0);
        if (value > score) {
            origin = n;
            score = value;
        }
    }
    return origin;
}

// 从现有草图还原上次的框选和留在岛上的物件。改过方向、颜色的家具跟着一起走。
function transferSelection(draft) {
    const revised = {};
    const fixed = {};
    let origin;
    const preset = deckPatterns.some((_, i) => JSON.stringify(deckPattern(i)) === JSON.stringify(draft));
    for (const [key, spec] of Object.entries(draft)) {
        if (spec.from != null) {
            origin = spec.from + deckStart - Number(key);
            revised[spec.from] = spec;
        } else if (!preset) {
            fixed[key] = spec;
        }
    }
    const skipped = origin == null ? [] : Object.values(deckTransfer(origin, [], fixed))
        .map(({from}) => from).filter((from) => !revised[from]);
    return {origin: origin ?? transferOrigin(fixed), skipped, fixed, revised};
}

function moveSymbol(c) {
    if (c?.crop) {
        return ico(c.id);
    }
    if (gardenTools.includes(c?.b)) {
        return gardenIcon(c.b, c.style ?? 0);
    }
    return c ? buildingMarks[c.b] : '';
}

function showTransfer() {
    const dialog = $('#deck-transfer');
    const {origin, skipped, fixed, revised} = garden.transfer;
    const draft = deckTransfer(origin, skipped, fixed, revised);
    const count = Object.keys(draft).length;
    const plots = fields.map((n) => {
        const col = (n % 16) - (origin % 16);
        const row = (n >> 4) - (origin >> 4);
        const inside = col >= 0 && col < deckWidth && row >= 0 && row < deckDepth;
        const dest = deckStart + n - origin;
        const moving = inside && draft[dest]?.from === n;
        const blocked = inside && (item(dest) || fixed[dest] || !movableDecoration(n));
        const style = `grid-column:${n % 16 - 1};grid-row:${(n >> 4) - 4}`;
        const title = cellName(n) + (moving ? ' → ' + cellName(dest) : inside ? ' · 留在田里' : ' · 移到这里');
        return `<button class="${inside ? 'inside' : ''}" data-op="garden/choose/${n}" style="${style}"
            title="${title}" aria-label="${title}" aria-pressed="${moving}" ${blocked ? 'disabled' : ''}>
            ${moveSymbol(item(n))}</button>`;
    }).join('');
    const landing = deckTiles.map((n) => {
        const incoming = draft[n];
        const from = n - deckStart + origin;
        const c = incoming || fixed[n] || item(n);
        const title = cellName(n) + (c ? ' · ' + structures[c.b][0] : '');
        return `<button data-op="garden/choose/${from}" aria-pressed="${Boolean(incoming)}"
            aria-label="${title}" title="${title}" ${(c && !incoming) || (!incoming && !skipped.includes(from)) ? 'disabled' : ''}>
            ${moveSymbol(c)}</button>`;
    }).join('');
    const focus = document.activeElement?.dataset.op;
    dialog.innerHTML = `<header><strong>庭院搬家</strong>${btn('garden/dismiss', '×')}</header>
        <div class="transfer-boards">
            <section><b>田地　${cellName(origin)} – ${cellName(origin + 52)}</b>
                <div class="transfer-field">${plots}</div></section>
            <section><b>灯塔花台</b><div class="transfer-deck">${landing}</div></section>
        </div>
        <div class="transfer-foot">
            <div>${[-1, 1, -16, 16].map((step, i) =>
                btn('garden/shift/' + step, ['←','→','↑','↓'][i], '',
                    (i === 0 && origin % 16 === 2) || (i === 1 && origin % 16 === 9) ||
                    (i === 2 && origin < 96) || (i === 3 && origin > 95)),
            ).join('')}</div>
            <span>搬迁免费　·　腾出 ${count} 格</span>${btn('garden/transfer', '预览搬迁', 'positive', !count)}
        </div>`;
    if (!dialog.open) {
        dialog.showModal();
    } else if (focus?.startsWith('garden/')) {
        dialog.querySelector(`[data-op="${focus}"]`)?.focus({preventScroll: true});
    }
}

function transferAction(action, value) {
    const dialog = $('#deck-transfer');
    const n = Number(value);
    if (action === 'move') {
        garden.transfer = transferSelection(garden.draft);
    } else if (!dialog.open) {
        return;
    } else if (action === 'dismiss' || action === 'transfer') {
        const {origin, skipped, fixed, revised} = garden.transfer;
        const next = deckTransfer(origin, skipped, fixed, revised);
        dialog.close();
        delete garden.transfer;
        const combined = {...fixed, ...next};
        if (action === 'transfer' && Object.keys(next).length &&
            JSON.stringify(combined) !== JSON.stringify(garden.draft)) {
            replaceSketch(combined);
        }
        return;
    } else if (action === 'shift') {
        garden.transfer.origin += n;
    } else if (action === 'choose') {
        const {origin, skipped} = garden.transfer;
        const dest = n - origin + deckStart;
        if (!onDeck(dest) || (n >> 4) < (origin >> 4)) {
            const x = Math.max(2, Math.min(9, n % 16 - 2));
            const y = (n >> 4) >= 8 && farm.level ? 6 : 5;
            garden.transfer.origin = 16 * y + x;
        } else if (movableDecoration(n) && !item(dest) && !garden.transfer.fixed[dest]) {
            garden.transfer.skipped = skipped.includes(n) ? skipped.filter((k) => k !== n) : [...skipped, n];
        }
    }
    showTransfer();
}
