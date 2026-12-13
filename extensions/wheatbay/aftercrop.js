// 只记住这次采收留下的空地。田旗有自己的轮作计划，留根的番茄还会再长。
let stubble = [];
let plantingTray = null;
let lastSowing = null;

function freeStubble(plots) {
    return [...new Set(plots)].filter((n) =>
        canUse(n) && !item(n) && farm.history[n] != null && bedAt(n) < 0 && !farm.gardenDraft?.[n],
    );
}

function rememberHarvest(plots) {
    stubble = freeStubble([...stubble, ...plots]);
}

function nextSowing(plots, id) {
    if (!Number.isInteger(id) || minutes[id] == null) {
        return null;
    }
    const spots = freeStubble(plots);
    const cost = spots.length * seedPrice[id];
    const times = spots.map((n) => plantingTime(n, id, farm.history[n]));
    const duration = times.reduce((longest, row) => Math.max(longest, row.time), 0);
    const rotating = times.filter((row) => row.rotate).length;
    const nectar = (id === 3 || id === 5) ? spots.filter((n) => by(n, 1)).length : 0;
    return {spots, id, cost, duration, rotating, nectar};
}

function sowAgain(quote, now) {
    if (!quote?.spots.length || farm.coins < quote.cost ||
        JSON.stringify(nextSowing(quote.spots, quote.id)) !== JSON.stringify(quote)) {
        return null;
    }
    remember();
    const network = waterNetwork();
    for (const n of quote.spots) {
        plantSeed(n, quote.id, now, network);
        water(n, now);
    }
    track('再种' + cropNames[quote.id] + ' ' + quote.spots.length + ' 格 · 金币 −' + quote.cost);
    farm.nextCrop = {plots: quote.spots, id: quote.id, at: now};
    save();
    return farm.nextCrop;
}

// 从训练返回时匹配播种的那一茬。只记坐标、品种和起种时刻，不能采走后来的新苗。
function standingRow(row) {
    if (!Array.isArray(row?.plots) || !Number.isFinite(row.at)) {
        return [];
    }
    return [...new Set(row.plots)].filter((n) => {
        const c = item(n);
        return canUse(n) && c?.crop && c.id === row.id && c.at === row.at && !c.round;
    });
}

function rowProgress(row, now) {
    const plots = standingRow(row);
    if (!plots.length) {
        return null;
    }
    const harvestAt = Math.max(...plots.map((n) => due(item(n))));
    const ready = plots.filter((n) => due(item(n)) <= now);
    const waiting = harvestAt - now;
    // 只有一轮训练能覆盖或接近等待时间时才在田边推荐，长作物可以安心留到明天。
    let kind;
    if (!ready.length && waiting >= MIN) {
        if (waiting <= desk.calcMinutes * MIN) {
            kind = 'calc';
        } else if (waiting <= desk.rushMinutes * 1.5 * MIN) {
            kind = 'rush';
        }
    }
    if (kind && !suggestStudy(kind, now)) {
        kind = undefined;
    }
    return {plots, harvestAt, ready, kind};
}
