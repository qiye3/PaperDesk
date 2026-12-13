// 东岸在原岛以外，独立编号，沿用田垄每行 16 格的步长，留出和两岸隔开的空列。
const deckStart = 256;
const deckWidth = 5;
const deckDepth = 4;
const deckCost = 88;
const beaconId = 214;
const deckTiles = Array.from({length: deckWidth * deckDepth}, (_, i) =>
    deckStart + Math.floor(i / deckWidth) * 16 + i % deckWidth,
);
const onDeck = (n) => deckTiles.includes(n);
const deckVisible = () => Boolean(farm.deck || garden?.deck);
const deckX = 8;
const deckZ = -2;
const deckTool = (b) => gardenTools.includes(b) && b !== 2;
let deckFocus = false;

function deckHit(x, z) {
    const i = Math.floor(x - deckX);
    const j = Math.floor(z - deckZ);
    return i >= 0 && j >= 0 && i < deckWidth && j < deckDepth ? deckStart + j * 16 + i : -1;
}

function gardenPlot(n) {
    return garden?.deck ? onDeck(n) : canUse(n);
}

function deckActionAllowed(n) {
    if (!farm.deck || !onDeck(n)) {
        return false;
    }
    if (tool === 'hand') {
        return true;
    }
    if (tool === 'remove') {
        return !!item(n) && !item(n).crop;
    }
    if (tool === 'move') {
        return !item(n) && !item(moveFrom)?.crop && (deckTool(item(moveFrom)?.b) || item(moveFrom)?.b === 1);
    }
    const id = Number(tool.slice(1));
    return tool.startsWith('b') && !item(n) && deckTool(id) && structures[id][1] <= farm.coins;
}

// 每行对应图纸上的五块木地板。已有物件保持原位，空白处留给玩家。
const deckPatterns = [
    {name: '观潮座', style: 1, rows: ['ppppf', 'f.p.r', 'frbrf', 'r...r']},
    {name: '蔷薇廊', style: 2, rows: ['prppf', 'l.p.l', 'f.a.f', 'rb.br']},
    {name: '海风小屋', style: 0, rows: ['ppppf', 'h.prf', 'flp.l', 'r.brf']},
    {name: '空白', style: 1, rows: []},
];

function deckPattern(index) {
    const pattern = deckPatterns[index];
    if (!pattern) {
        return null;
    }
    const keys = {f: 5, r: 4, p: 3, a: archId, l: 6, b: benchId, h: 7};
    const plan = {};
    for (const n of deckTiles) {
        const code = pattern.rows[(n - deckStart) >> 4]?.[n % 16];
        if (keys[code] && !item(n)) {
            plan[n] = {b: keys[code], style: pattern.style, turn: 0};
        }
    }
    return plan;
}
