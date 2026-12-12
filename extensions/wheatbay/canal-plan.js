let canalSteps = [];
const plannedCanals = () => new Set(canalSteps.flat());

function wellMark() {
    return `<svg aria-hidden="true" width="64" height="54" viewBox="0 0 64 54">
        <ellipse cx="32" cy="48" rx="30" ry="5" fill="#d6d7ac"/>
        <path d="M14 14V41M50 14V41M12 24H54" stroke="#925f37" stroke-width="5"/>
        <path d="M29 23V35" stroke="#59432c" stroke-width="2"/>
        <path d="M9 33H55V44Q32 56 9 44Z" fill="#b58b61"/>
        <path d="M16 41V46M31 43V49M47 41V46" stroke="#f6dba9" stroke-width="2"/>
        <ellipse cx="32" cy="34" rx="23" ry="6" fill="#60afbe" stroke="#e6c38a" stroke-width="4"/>
        <path d="M3 17L16 3H47L61 17Z" fill="#c95735"/>
        <path d="M16 17L25 3M30 17L32 3M47 17L41 3" stroke="#f39953" stroke-width="3"/>
        <path d="M3 17H61" stroke="#974628" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
}

function canalSymbol(n, network, bridge) {
    const flowing = network.supplied.has(n);
    const water = flowing ? '#3facc1' : '#a88d66';
    const bank = flowing ? '#286574' : '#706048';
    const links = beside(n).filter((k) => network.channels.has(k) || isPump(k));
    const lines = links.map((k) => {
        const x = k === n + 1 ? 60 : k === n - 1 ? 0 : 30;
        const y = k === n + 16 ? 60 : k === n - 16 ? 0 : 30;
        return `M30 30L${x} ${y}`;
    }).join('') || 'M30 30L30 31';
    const turn = links.includes(n + 16) || links.includes(n - 16) ? 0 : 90;
    const crossing = bridge ? `<g transform="rotate(${turn} 30 30)">
        <rect x="8" y="19" width="44" height="22" rx="3" fill="#99603a"/>
        <path d="M11 22H49M11 38H49" stroke="#5c4534" stroke-width="2"/>
        <path d="M14 21V39M22 21V39M30 21V39M38 21V39M46 21V39" stroke-width="6" stroke="#f4bd73"/>
    </g>` : '';
    return `<svg viewBox="0 0 60 60" class="channel-symbol" aria-hidden="true">
        <g stroke-linecap="round" fill="none">
            <path d="${lines}" stroke="${bank}" stroke-width="19"/>
            <path d="${lines}" stroke="${water}" stroke-width="14"/>
            <path d="${lines}" stroke="#e7fbff" stroke-dasharray="4 12" stroke-width="2" opacity=".85"/>
        </g>${crossing}
    </svg>`;
}

function irrigationEntry() {
    return `<button class="spring-entry" data-op="canals">${wellMark()}
        <span><b>农舍引水</b><small>铺水渠 · 搭木桥</small></span><strong>›</strong></button>`;
}

function canalTile(n, draft, quote) {
    const {after, gained, thirsty} = quote;
    const classes = ['irrigation-tile'];
    const cell = item(n);
    let symbol = '';
    let label = tileLabel(n, after);
    if (after.channels.has(n)) {
        const bridge = draft.has(n) ? cell?.b === 3 : cell.bridge;
        symbol = canalSymbol(n, after, bridge);
        label = (bridge ? '木桥' : '水渠') + (after.supplied.has(n) ? ' · 通水' : ' · 断流');
        classes.push(draft.has(n) ? 'traced' : after.supplied.has(n) ? 'filled' : 'stranded');
    } else if (cell?.crop) {
        symbol = ico(cell.id);
    } else if (cell?.b === 3) {
        classes.push('road');
    } else if (cell) {
        symbol = buildingMarks[cell.b];
    }
    if (isPump(n)) {
        classes.push('pump');
    }
    if (gained.includes(n)) {
        classes.push('gained');
        label += ' · 新增供水';
    } else if (canUse(n) && (directWater(n) || after.watered.has(n)) && (!cell || cell.crop)) {
        classes.push('irrigated');
        label += ' · 已有供水';
    }
    const drop = thirsty.includes(n) ? '<em>浇</em>' : '';
    const title = cellName(n) + ' · ' + label;
    return `<button data-op="channel/${n}" title="${title}" aria-label="${title}" class="${classes.join(' ')}"
        style="grid-column:${(n % 16) - 1}; grid-row:${(n >> 4) - 4}" ${canUse(n) ? '' : 'disabled'}>
        ${symbol}${drop}<small>${cellName(n)}</small></button>`;
}

function renderCanals(message = '') {
    const dialog = $('#waterworks');
    const draft = plannedCanals();
    const quote = irrigationQuote(draft);
    const {cost, bridges, gained, thirsty} = quote;
    const balance = farm.coins - cost;
    const build = balance < 0 ? '差 ' + money(-balance) : '开工 ' + money(cost);
    const info = draft.size
        ? `新渠 ${draft.size} 格　木桥 ${bridges} 座 · 新增供水 ${gained.length} 格　立即浇灌 ${thirsty.length} 格`
        : '点空地或小路铺渠，也可以直接点要浇的作物';
    const canQuiz = draft.size && !drill;
    const focus = document.activeElement?.dataset.op;
    dialog.innerHTML = `<div class="water-heading">${wellMark()}
        <div><b>农舍引水</b><small>水渠每格 ${canalCost} 金币 · 过路搭桥另加 ${bridgeCost} 金币</small></div>
        ${money(farm.coins)}<button data-op="stopCanals" aria-label="取消规划">×</button>
        </div>
        <div class="water-board">
            <div class="water-grid">${fields.map((n) => canalTile(n, draft, quote)).join('')}</div>
            <div class="water-key"><span>水源</span><span>新渠</span><span>新增供水</span><span>原有供水</span></div>
        </div>
        <div class="water-info" role="status">${message || info}</div>
        <div class="water-actions">
            ${btn('backCanal', '↶ 退一步', '', !draft.size)}
            ${canQuiz ? btn('canalQuiz', '算算造价') : ''}
            ${btn('stopCanals', '取消')}
            ${btn('digCanal', build, 'positive', !draft.size || balance < 0)}
        </div>`;
    if (focus && dialog.open) {
        dialog.querySelector(`[data-op="${focus}"]`)?.focus({preventScroll: true});
    }
}

function showCanalQuiz() {
    ledger = 'canalQuiz';
    $('#waterworks').innerHTML = `<header><strong>引水速算</strong>
        ${btn('resumeCanals', '×')}</header><div id="list">${practice()}</div>`;
}

function showCanals() {
    if (drill?.kind === 'canal') {
        drill = null;
    }
    closePanel();
    renderCanals();
    const dialog = $('#waterworks');
    if (!dialog.open) {
        dialog.showModal();
    }
}

function closeCanals() {
    $('#waterworks').close();
    $('#waterworks').replaceChildren();
    canalSteps = [];
}

function planIrrigation(op) {
    if (op === 'canals') {
        canalSteps = [];
        showCanals();
    } else if (op === 'resumeCanals') {
        showCanals();
    } else if (op === 'stopCanals') {
        closeCanals();
    } else if (op === 'backCanal') {
        canalSteps.pop();
        renderCanals();
    } else if (op === 'digCanal') {
        if (!layCanals(plannedCanals())) {
            renderCanals('请重新选择可用的路线');
            return;
        }
        closeCanals();
        select('hand');
        paintAll();
    } else if (op.startsWith('channel/')) {
        const target = Number(op.split('/')[1]);
        const route = canalRoute(target, plannedCanals());
        if (route.digs) {
            canalSteps.push(route.digs);
        }
        renderCanals(route.error);
    }
}
