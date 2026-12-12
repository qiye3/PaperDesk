// 井口在 H6 北边的田埂上。喷灌器和温室沿用八格供水，渠水只沿正交方向流动。
const canalId = 10;
const well = 71;
const bridgeCost = 4;
const canalCost = structures[canalId][1];
const isPump = (n) => n === well || item(n)?.b === 0 || item(n)?.b === 8;
const canalAt = (n) => item(n)?.b === canalId;
const directWater = (n) => by(n, 0) || by(n, 8);
const canDig = (n) => canUse(n) && (!item(n) || item(n).b === 3);
const diggingCost = (n) => canalCost + (item(n)?.b === 3 ? bridgeCost : 0);

function beside(n) {
    return [n - 16, n + 1, n + 16, n - 1].filter((k) => k === well || canUse(k));
}

// 同一张水网同时用于造价预览、浇水和场景绘制。断开的旧渠可以重新接通。
function waterNetwork(draft = new Set(), removed = -1) {
    const sources = [well, ...fields.filter((n) => n !== removed && isPump(n))];
    const channels = new Set(fields.filter((n) => n !== removed && (canalAt(n) || draft.has(n))));
    const supplied = new Set();
    const queue = sources.slice();
    const upstream = new Map();
    for (const n of queue) {
        for (const k of beside(n)) {
            if (channels.has(k) && !supplied.has(k)) {
                supplied.add(k);
                upstream.set(k, n);
                queue.push(k);
            }
        }
    }
    const watered = new Set();
    for (const n of supplied) {
        for (const k of beside(n)) {
            if (k !== well && !channels.has(k)) {
                watered.add(k);
            }
        }
    }
    return {sources, channels, supplied, watered, upstream};
}

function canalCoverage(n, network) {
    if (!network.supplied.has(n)) {
        return [];
    }
    return beside(n).filter((k) => canUse(k) && (!item(k) || item(k).crop));
}

function disconnectedBranches(n) {
    const before = waterNetwork().supplied;
    const after = waterNetwork(new Set(), n).supplied;
    return [...before].filter((k) => k !== n && !after.has(k)).length;
}

// 以金币数为代价寻找接水路径。旧渠免开挖费，经过小路须另外搭桥。
function canalRoute(target, draft) {
    if (!canUse(target)) {
        return {error: '这里还没开垦'};
    }
    const network = waterNetwork(draft);
    const crop = item(target)?.crop;
    if (crop && (network.watered.has(target) || directWater(target))) {
        return {error: cellName(target) + ' 已有水源'};
    }
    if (!crop && !canDig(target) && !network.channels.has(target)) {
        return {error: '这格有设施，试试旁边的空地'};
    }
    if (network.supplied.has(target)) {
        return {error: cellName(target) + ' 已经接通'};
    }
    const ends = new Set(crop ? beside(target) : [target]);
    const pending = network.sources.map((n) => ({n, cost: 0, digs: []}));
    const seen = new Set();
    while (pending.length) {
        pending.sort((a, b) => a.cost - b.cost);
        const {n, cost, digs} = pending.shift();
        if (seen.has(n)) {
            continue;
        }
        seen.add(n);
        if (ends.has(n) && digs.length) {
            return {digs};
        }
        for (const k of beside(n)) {
            if (seen.has(k)) {
                continue;
            }
            if (network.channels.has(k)) {
                pending.push({n: k, cost, digs});
            } else if (canDig(k)) {
                pending.push({n: k, cost: cost + diggingCost(k), digs: [...digs, k]});
            }
        }
    }
    return {error: '沿途没有空地或小路，收获后可以再试'};
}

function irrigationQuote(draft) {
    const before = waterNetwork();
    const after = waterNetwork(draft);
    const bridges = [...draft].filter((n) => item(n)?.b === 3).length;
    const gained = [...after.watered].filter((n) =>
        (!item(n) || item(n).crop) && !before.watered.has(n) && !directWater(n),
    );
    const thirsty = gained.filter((n) => item(n)?.crop && item(n).at == null);
    const cost = draft.size * canalCost + bridges * bridgeCost;
    return {after, bridges, cost, gained, thirsty};
}

function layCanals(draft) {
    const {after, cost, thirsty} = irrigationQuote(draft);
    if (!draft.size || farm.coins < cost || [...draft].some((n) => !canDig(n) || !after.supplied.has(n))) {
        return false;
    }
    // 整条路线作为一次操作保存，撤销也会还原水渠下的小路和待浇水状态。
    remember();
    for (const n of draft) {
        farm.cells[n] = {b: canalId, bridge: item(n)?.b === 3};
    }
    farm.coins -= cost;
    syncWater();
    track('引水 ' + draft.size + ' 格 · 花费 ' + cost + ' 枚金币');
    notify('水渠接通' + (thirsty.length ? '　浇灌了 ' + thirsty.length + ' 格田' : ''));
    save();
    return true;
}

function irrigationQuestions(now) {
    const draft = plannedCanals();
    const {bridges, cost, gained} = irrigationQuote(draft);
    const crops = gained.filter((n) => item(n)?.crop);
    const id = crops.length ? item(crops[0]).id : today(now) % minutes.length;
    const income = price(id, now) - seedPrice[id];
    const balance = Math.abs(farm.coins - cost);
    const verb = farm.coins >= cost ? '建完还剩多少金币' : '开工还差多少金币';
    return [
        [
            `挖渠 ${draft.size} 格，每格 ${canalCost} 金币。另有 ${bridges} 座桥，每座加 ${bridgeCost} 金币。总造价多少？`,
            cost,
            `${draft.size} × ${canalCost} + ${bridges} × ${bridgeCost}`,
            {title: '开渠造价', product: 'build', unit: '枚'},
        ],
        [
            `现在有 ${farm.coins} 金币，图上的水渠要花 ${cost} 金币。${verb}？`,
            balance,
            `|${farm.coins} − ${cost}|`,
            {title: '工程预算', product: 'coin', unit: '枚'},
        ],
        [
            `每格${cropNames[id]}种子花 ${seedPrice[id]} 金币，首收卖 ${price(id, now)} 金币。只算首收净收入，至少收几格能付清 ${cost} 金币的工程款？`,
            Math.ceil(cost / income),
            `⌈${cost} ÷ (${price(id, now)} − ${seedPrice[id]})⌉`,
            {title: '收成抵款', product: id, unit: '格'},
        ],
    ];
}
