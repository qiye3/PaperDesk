// 只有图纸记录待建的格子。时钟、产出、仓库和水网始终读取已建成的农场。
const archId = 11;
const benchId = 12;
const gardenTools = [3, 4, 5, 6, archId, benchId, 7, 2];
const gardenColors = [
    {name: '蜜橙', wood: '#ba723d', trim: '#fff1ce', flower: '#ff993e', roof: '#c54e2d', stone: '#edce91'},
    {name: '海盐', wood: '#53848a', trim: '#fffaee', flower: '#a584de', roof: '#36747d', stone: '#c6d5ce'},
    {name: '蔷薇', wood: '#9d5252', trim: '#ffe4cd', flower: '#f26a91', roof: '#b44357', stone: '#eec6ac'},
];
let garden = null;

function gardenCell(n) {
    if (garden && !garden.compare && Object.hasOwn(garden.draft, n)) {
        return garden.draft[n];
    }
    if (garden?.deck && !garden.compare && !onDeck(n) &&
        Object.values(garden.draft).some((spec) => spec.from === n)) {
        return undefined;
    }
    return item(n);
}

function gardenPlacement(n, brush, style, turn) {
    const pot = potSpec(brush, style);
    if (pot) {
        return {[n]: pot};
    }
    const plan = {};
    const put = (plot, b) => {
        const rotate = [4, archId, benchId, 7].includes(b);
        plan[plot] = {b, style: b === 2 ? 0 : style, turn: rotate ? turn : 0};
    };
    if (brush === 'walk') {
        const offset = [1, -16, -1, 16][turn];
        put(n - offset, 6);
        put(n, archId);
        put(n + offset, benchId);
    } else if (brush === 'erase') {
        plan[n] = null;
    } else {
        put(n, brush);
    }
    return plan;
}

function sameDecoration(a, b) {
    return a?.b === b?.b && a?.style === b?.style && (a?.turn || 0) === (b?.turn || 0) &&
        a?.plant === b?.plant && a?.bloom === b?.bloom;
}

function canDecorate(n, spec, deck = false) {
    const valid = deck ? onDeck(n) && (deckTool(spec?.b) || spec?.b === 1) : canUse(n) && gardenTools.includes(spec?.b);
    if (!valid || !gardenColors[spec.style] ||
        !Number.isInteger(spec.style) || !Number.isInteger(spec.turn) || spec.turn < 0 || spec.turn > 3) {
        return false;
    }
    const cell = item(n);
    if (cell?.crop || spec.crop) {
        return false;
    }
    if (floralSpec(spec)) {
        return deck && validFlowerSpec(n, spec);
    }
    if (spec.from != null) {
        const source = item(spec.from);
        return deck && !cell && movableDecoration(spec.from) && source.b === spec.b &&
            spec.version === decorationVersion(source);
    }
    // 免费的园艺可改铺，买过的灯、拱门、长椅和木屋只允许原地翻新。
    return !cell || [3, 4, 5].includes(cell.b) || (cell.b === spec.b && cell.b !== 2);
}

function validStamp(placement, draft, deck = Boolean(garden?.deck)) {
    return Object.entries(placement).every(([key, spec]) =>
        spec === null ? Object.hasOwn(draft, key) : canDecorate(Number(key), spec, deck),
    );
}

function drawStroke(draft, plots, brush, style, turn, deck = Boolean(garden?.deck)) {
    const result = {...draft};
    const stroke = brush === 'walk' ? plots.slice(0, 1) : plots;
    for (const n of stroke) {
        const placement = gardenPlacement(n, brush, style, turn);
        if (!validStamp(placement, draft, deck)) {
            continue;
        }
        for (const [key, spec] of Object.entries(placement)) {
            if (!spec || sameDecoration(item(key), spec)) {
                delete result[key];
            } else if (draft[key]?.from != null && draft[key].b === spec.b && !floralSpec(spec)) {
                result[key] = {...draft[key], ...spec};
            } else {
                result[key] = spec;
            }
        }
    }
    return result;
}

function gardenQuote(draft, useBox, deck = false) {
    const entries = Object.entries(draft);
    const moved = new Set();
    let price = deck && !farm.deck ? deckCost : 0;
    for (const [key, spec] of entries) {
        const n = Number(key);
        if (String(n) !== key || !canDecorate(n, spec, deck)) {
            return null;
        }
        if (spec.from != null) {
            if (moved.has(spec.from)) {
                return null;
            }
            moved.add(spec.from);
        } else if (item(n)?.b !== spec.b) {
            price += structures[spec.b][1];
        }
    }
    const discount = useBox && price >= 40 && farm.timber > 0 ? 40 : 0;
    price += flowerCost(draft);
    return {price, discount, due: price - discount, count: entries.length};
}

function storeGarden(draft, deck = false) {
    const key = deck ? 'deckDraft' : 'gardenDraft';
    if (Object.keys(draft).length || (deck && !farm.deck)) {
        farm[key] = structuredClone(draft);
    } else {
        delete farm[key];
    }
    save();
}

function restoreGarden(deck = false) {
    const saved = Object.entries((deck ? farm.deckDraft : farm.gardenDraft) || {});
    const draft = {};
    const moved = new Set();
    let blocked = 0;
    for (const [key, spec] of saved) {
        const n = Number(key);
        if (String(n) !== key || !canDecorate(n, spec, deck) || moved.has(spec.from)) {
            blocked++;
        } else if (!sameDecoration(item(n), spec)) {
            if (spec.from != null) {
                moved.add(spec.from);
            }
            draft[n] = spec;
        }
    }
    return {draft, blocked};
}

function buildGarden(draft, useBox, deck = false) {
    const quote = gardenQuote(draft, useBox, deck);
    const platform = deck && !farm.deck;
    if (!quote || (!quote.count && !platform) || quote.due > farm.coins || (useBox && !quote.discount)) {
        return false;
    }
    // 撤销建成后仍能打开刚才那张草图继续调整。
    const sketch = deck ? 'deckDraft' : 'gardenDraft';
    farm[sketch] = structuredClone(draft);
    remember();
    if (platform) {
        farm.deck = true;
    }
    const now = farmNow();
    for (const [key, spec] of Object.entries(draft)) {
        const {b, style, turn} = spec;
        const old = item(spec.from ?? key);
        const at = old?.b === b ? old.at : now;
        if (spec.from != null) {
            delete farm.cells[spec.from];
        }
        if (spec.plant != null) {
            farm.cells[key] = makeFlower(spec, old, now);
        } else {
            farm.cells[key] = {b, style, turn, at};
            if (spec.bloom != null) {
                farm.cells[key].bloom = spec.bloom;
            }
        }
    }
    farm.coins -= quote.due;
    if (quote.discount) {
        farm.timber--;
    }
    delete farm[sketch];
    const expense = quote.due ? ' · 花费 ' + quote.due + ' 枚金币' : '';
    const action = platform ? '灯塔花台落成' : (deck ? '花台布置 ' : '庭院布置 ') + quote.count + ' 格';
    track(action + expense + (quote.discount ? ' · 建材箱 −1' : ''));
    save();
    return true;
}

// 每盏灯只看东、南两个方向，遇到下一盏灯或高建筑停下，避免跨过屋顶和重复连线。
function gardenWires() {
    const pairs = [];
    for (const n of deckVisible() ? fields.concat(deckTiles) : fields) {
        if (gardenCell(n)?.b !== 6) {
            continue;
        }
        for (const step of [1, 16]) {
            for (let span = 1; span <= 5; span++) {
                const k = n + step * span;
                if (onDeck(n) ? !onDeck(k) : !canUse(k)) {
                    break;
                }
                const b = gardenCell(k)?.b;
                if (b === 6) {
                    if (span > 1) {
                        pairs.push({n, k, span});
                    }
                    break;
                }
                if ([2, 7, 8, archId].includes(b)) {
                    break;
                }
            }
        }
    }
    return pairs;
}

// 书架仅按已收到的练习来信绘制，拆信后书依旧留在这里。
function shelfColors() {
    const colors = {practice: '#418578', calc: '#cc5e39', rush: '#47649a', mock: '#af6993'};
    return farm.mail.slice(-6).map((stamp) => colors[stamp.split('/')[1]]).filter(Boolean);
}
