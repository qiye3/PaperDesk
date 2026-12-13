function deckEntry() {
    const detail = farm.deckDraft ? '继续草图' : farm.deck ? '沿栈桥去花台' : '含灯塔与栈桥 · ' + deckCost + ' 金币';
    return `<button class="garden-entry deck-entry" data-op="garden/deck">
        <svg viewBox="0 0 68 54" aria-hidden="true">
            <path fill="#79c6c9" d="M0 43 Q18 38 35 43T68 41V52H0Z"/>
            <path fill="#927a6c" d="M3 45L12 34L29 37L46 45Z"/>
            <path d="M13 41L17 13H28L31 41Z" fill="#fffbe0"/>
            <path d="M14 33L15 24H29L30 33Z" fill="#d75535"/>
            <path d="M18 14V7H27V14Z" fill="#ffcd4a"/>
            <path d="M12 8L23 1L33 8ZM13 13H32V17H13ZM19 41V35H25V41Z" fill="#39566a"/>
            <path d="M31 39H66M40 39V47M59 39V47" stroke="#95522c" stroke-width="4"/>
            <path fill="#659947" d="M34 36L39 24L51 27L59 23L65 36Z"/>
            <path d="M42 26h1M51 31h1M58 25h1" stroke="#e88890" stroke-width="9" stroke-linecap="round"/>
        </svg><span><b>灯塔花台　5 × 4</b><small>${detail}</small></span><strong>›</strong></button>`;
}

function deckPatternsHTML() {
    if (garden.nursery) {
        return nurseryPatternsHTML();
    }
    const buttons = deckPatterns.map(({name}, i) => {
        const plan = deckPattern(i);
        const active = JSON.stringify(plan) === JSON.stringify(garden.draft);
        return `<button data-op="garden/pattern/${i}" aria-pressed="${active}">${name}</button>`;
    });
    const moved = Object.values(garden.draft).filter((c) => c.from != null).length;
    const transfer = fields.some(movableDecoration) ?
        btn('garden/move', moved ? '搬家 ' + moved + ' 格' : '庭院搬家', moved ? 'positive' : '') : '';
    const base = farm.deck ? '' : '<small>含花台 ' + money(deckCost) + '</small>';
    return `<div class="deck-patterns chip">${btn('garden/flowers','花圃')}${buttons.join('')}${transfer}${base}</div>`;
}

function deckRibbon() {
    return `<div class="cart-shortcut">
        ${btn('garden/deck', gardenIcon(archId, 2) + '布置花台', 'positive')}${nurseryRibbon()}
        ${btn('book', ico('book') + '灯塔练习', readPost().length ? 'dot' : '')}
        ${flat ? '' : btn('deck/wide', '全岛')}
    </div>`;
}

function deckInspect() {
    const c = item(selected);
    if (!c) {
        return btn('garden/deck', '布置花台', 'positive') + btn('flower/open','种花');
    }
    if (c.crop || c.bloom != null) {
        return flowerPanel(selected);
    }
    if (c.b === 1) {
        return hivePanel();
    }
    if (c.b === benchId) {
        return benchPanel(c);
    }
    return line(gardenIcon(c.b, c.style ?? 0) + structures[c.b][0], '灯塔花台', btn('move', '搬迁')) +
        btn('garden/deck', '布置花台', 'positive');
}

function setGardenCamera(deck, wide = false) {
    deckFocus = deck && !wide;
    if (wide) {
        // 窄窗右侧留出竖排工具的位置。
        const compact = innerWidth <= 1170;
        center = [compact ? 4.42 : 3.43, 0.1];
        az = 0.17;
        el = 0.74;
        scale = compact ? 0.61 : 0.69;
    } else if (deck) {
        center = [10.26, -0.48];
        az = 0.18;
        el = 0.687;
        const height = innerHeight < 700 ? 10.28 : 9.38;
        scale = Math.min(1.69, Math.max(12.1, 17.15 * innerHeight / innerWidth) / height);
    } else {
        center = [0, 0];
        az = 0.23;
        el = 0.785;
        scale = 1;
    }
}

// 在同一座岛上转动相机。搬迁时保持工具和来源格，平面图才需要切换画布。
function visitDeck(deck, wide = false) {
    if ((deck || wide) && !farm.deck) {
        return;
    }
    closePanel();
    focusClear();
    setGardenCamera(deck, wide);
    if (flat) {
        paintAll();
    } else {
        lens.reframe();
        hud();
    }
}

function returnToFields(t) {
    if (!deckFocus) {
        return;
    }
    const building = t.startsWith('b') && deckTool(Number(t.slice(1)));
    const moving = t === 'move' && (deckTool(item(moveFrom)?.b) || item(moveFrom)?.b === 1);
    if (t !== 'hand' && t !== 'remove' && !building && !moving) {
        visitDeck(false);
    }
}
