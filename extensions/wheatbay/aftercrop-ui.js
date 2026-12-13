function fieldRibbon(now) {
    const progress = rowProgress(farm.nextCrop, now);
    if (progress) {
        const {plots, harvestAt, ready, kind} = progress;
        const {id, kind: previousKind} = farm.nextCrop;
        const letter = previousKind && readPost().findLast((stamp) => stamp.endsWith('/' + previousKind));
        const summary = ico(id) + cropNames[id] + ' × ' + plots.length;
        let action = '';
        if (letter) {
            action = btn('row/mail/' + letter, ico('orders') + '拆信');
        } else if (kind) {
            const duration = kind === 'calc' ? desk.calcMinutes : desk.rushMinutes;
            const grade = kind === 'rush' && desk.autoGrade ? ' · AI 批改' : '';
            const title = parcels[kind][1] + ' · ' + duration + ' 分钟' + grade;
            action = btn('row/study/' + kind, title, 'positive');
        }
        const status = ready.length ? btn('row/take', '采收 ' + ready.length + ' 格', 'positive') :
            '<span>' + harvestTime(Math.ceil(harvestAt / 1000) * 1000, now) + ' 可收齐</span>';
        return `<div class="cart-shortcut row-watch"><b>${summary}</b>${status}${action}
            <button data-op="row/hide" aria-label="收起">×</button></div>`;
    }
    stubble = freeStubble(stubble);
    const extra = stubble.length && farm.coins > 0 ?
        btn('row/open', ico('seed') + '再种一茬', 'sow-next') : '';
    const grain = stubble.some((n) => farm.history[n] === 1) && farm.stock[1]
        ? btn('grain/open', grainSack() + '分麦子') : '';
    return cartButton(now, extra + grain);
}

function packTime(ms) {
    const seconds = Math.ceil(ms / 1000);
    if (seconds < 3600) {
        return Math.floor(seconds / 60) + '分' + (seconds % 60 ? seconds % 60 + '秒' : '');
    }
    const rest = Math.ceil(seconds % 3600 / 60);
    return Math.floor(seconds / 3600) + '时' + (rest ? rest + '分' : '');
}

function seedEnvelope(id, on, place = 'row') {
    return `<button data-op="${place}/seed/${id}" style="--seed:${colors[id]}" aria-pressed="${on}">
        <span>${ico(id)}</span><b>${cropNames[id]}</b>${money(seedPrice[id])}</button>`;
}

function markTray() {
    const selected = plantingTray?.quote.spots || [];
    if (flat) {
        document.querySelectorAll('#plan [data-plot]').forEach((tile) => {
            const n = Number(tile.dataset.plot);
            tile.classList.toggle('replant', selected.includes(n));
            tile.classList.toggle('fallow', !!plantingTray && stubble.includes(n) && !selected.includes(n));
        });
    } else {
        lens?.markSoil(selected, plantingTray ? stubble : []);
    }
}

function drawTray() {
    const tray = $('#next-crop');
    if (!plantingTray) {
        return;
    }
    const {quote} = plantingTray;
    const {id, spots, cost, duration, rotating, nectar} = quote;
    const count = spots.length;
    const left = farm.coins - cost;
    const note = [rotating && '轮作 ' + rotating + ' 格', nectar && '花蜜 +' + nectar,
        id === 2 && '可收三茬'].filter(Boolean).join(' · ');
    const end = count ? (id === 2 ? '首茬约 ' : '约 ') + packTime(duration) + ' 成熟' : '选一块空地';
    const affordable = Math.floor(farm.coins / seedPrice[id]);
    const submit = left >= 0 ? btn('row/plant', '种下并浇水 ' + money(cost), 'positive', !count) :
        affordable ? btn('row/fit', '选可种的 ' + affordable + ' 格', 'fit-row') : btn('row/plant', '差 ' + money(-left), '', true);
    const old = document.activeElement?.dataset.op;
    tray.innerHTML = `<div class="seed-packets">${minutes.map((_, i) => seedEnvelope(i, id === i)).join('')}</div>
        <div class="tray-confirm">
            <div class="tray-count">${btn('row/less', '−', '', !count)}
                <b>${count} 格</b>${btn('row/more', '＋', '', count === stubble.length)}</div>
            <span><b>${end}</b>${count && note ? '<small>' + note + '</small>' : ''}</span>
            ${submit}
        </div>
        <button data-op="row/back" aria-label="收起种子袋">×</button>`;
    tray.hidden = false;
    markTray();
    if (old?.startsWith('row/')) {
        tray.querySelector(`[data-op="${old}"]`)?.focus({preventScroll: true});
    }
}

function hideTray() {
    if (plantingTray) {
        plantingTray = null;
        $('#next-crop').hidden = true;
        $('#next-crop').replaceChildren();
        markTray();
    }
}

function toggleStubble(n) {
    if (!plantingTray || !stubble.includes(n)) {
        return;
    }
    const {spots, id} = plantingTray.quote;
    const changed = spots.includes(n) ? spots.filter((k) => k !== n) : [...spots, n];
    plantingTray.quote = nextSowing(changed, id);
    drawTray();
}

function rowAction(op) {
    const [, action, key] = op.split('/');
    const now = farmNow();
    if (action === 'open') {
        closePanel();
        $('#toast').hidden = true;
        stubble = freeStubble(stubble);
        if (stubble.length) {
            const id = stubble.every((n) => farm.history[n] === 0) && farm.coins >= 3 * stubble.length ? 1 : 0;
            plantingTray = {quote: nextSowing(stubble, id)};
            drawTray();
        }
        return;
    }
    if (plantingTray) {
        const {quote} = plantingTray;
        if (action === 'back') {
            hideTray();
        } else if (action === 'plant') {
            const row = sowAgain(quote, now);
            hideTray();
            if (row) {
                lastSowing = {before: undo.at(-1), plots: stubble};
                stubble = freeStubble(stubble);
                paintAll(true);
                lens.scatter?.(row.plots, 'water');
            } else {
                hud();
            }
        } else if (action === 'fit') {
            const limit = Math.floor(farm.coins / seedPrice[quote.id]);
            plantingTray.quote = nextSowing(quote.spots.slice(0, limit), quote.id);
            drawTray();
        } else if (action === 'seed') {
            plantingTray.quote = nextSowing(quote.spots, Number(key));
            drawTray();
        } else if (action === 'less' || action === 'more') {
            toggleStubble(action === 'less' ? quote.spots.at(-1) : stubble.find((n) => !quote.spots.includes(n)));
        }
        return;
    }
    const progress = rowProgress(farm.nextCrop, now);
    if (!progress) {
        return;
    }
    if (action === 'study' && progress.kind === key) {
        goStudy(key, 'row');
    } else if (action === 'take' && progress.ready.length) {
        batch(progress.ready);
    } else if (action === 'hide') {
        delete farm.nextCrop;
        save();
        hud();
    } else if (action === 'mail') {
        const stamp = op.slice('row/mail/'.length);
        if (stamp.endsWith('/' + farm.nextCrop.kind) && readPost().includes(stamp)) {
            collectPost(stamp, false);
            notify(rewardLabel(farm.nextCrop.kind));
        }
    }
}
