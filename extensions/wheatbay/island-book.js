// 由同一份物品定义推导各册、岛上实例和库存。款式认定稿日期，实物认原位置或收回记录。
function islandContents(state, getLayout) {
    const {entries} = IslandItems.directory;
    const records = new Map();
    const variants = new Map();
    for (const item of state.collection) {
        if (!variants.has(item.kind)) variants.set(item.kind, []);
        variants.get(item.kind).push(item);
    }
    function add(definition, item) {
        const key = item ? 'edition.' + item.date : definition.id;
        const name = item?.name || definition.name;
        const entry = {...definition, key, name, item, stored: [], places: [], stock: 0};
        if (item) {
            entry.stock = IslandItems.isSeed(item.kind) ? 0 : IslandFarm.inStock(item);
        } else if (entry.origin === 'stock') {
            entry.stock = state.stock[entry.kind] || 0;
        } else if (entry.origin === 'terrain') {
            entry.stock = state.tileStock[entry.kind] || 0;
        }
        records.set(key, entry);
    }
    for (const definition of Object.values(entries)) {
        const editions = definition.origin === 'daily' && variants.get(definition.kind);
        if (editions) editions.forEach(item => add(definition, item));
        else add(definition);
    }
    const identity = cell => (cell.reward ? 'edition.' + cell.reward : (cell.crop ? 'crop.' : 'base.') + cell.type);
    for (const record of state.storage) {
        records.get(identity(record.object))?.stored.push(record);
    }
    for (const [island, land] of state.islands.entries()) {
        for (const [index, cell] of Object.entries(land.cells)) {
            records.get(identity(cell))?.places.push({island, index: Number(index), cell});
        }
        for (const [slot, date] of (land.lights || []).entries()) {
            records.get('edition.' + date)?.places.push({island, slot});
        }
        for (const [index, type] of Object.entries(land.ground)) {
            records.get('terrain.' + type)?.places.push({island, index: Number(index)});
        }
        const layout = getLayout(land, island);
        for (const piece of layout.stored || []) {
            records.get('port.' + piece.kind).stored.push({island, piece});
        }
        for (const [number, piece] of layout.pieces.entries()) {
            const hidden = portConflict(land, piece, island,layout);
            records.get('port.' + piece.kind).places.push({island, number, piece, hidden});
        }
    }
    return records;
}

function islandIllustration(entry, paint = 0) {
    if (entry.origin === 'terrain') return '<i class="sample ' + entry.kind + '"></i>';
    if (entry.origin === 'stock' || entry.origin === 'crop') return cropIcon(entry.kind);
    return scene.thumbnail(entry, paint);
}

function recipeLock(type) {
    return farm.lock(game, type)?.label || '';
}

function islandCost(entry) {
    const {origin, kind, stock, stored, item} = entry;
    if (origin === 'port') {
        const {price, zone} = PortLayout.catalog[kind];
        const zones = {
            land: game.current === 3 ? '海床' : '陆地',
            ridge: '外围',
            pier: '海岸',
            bridge: '河塘',
            sea: '近海',
        };
        const count = stored.filter(record => record.island === game.current).length;
        return count ? '本岛库存 ' + count : zones[zone] + ' · ' + price + ' 金币';
    }
    if (origin === 'terrain')
        return kind === 'grass' ? '收回地形' : '库存 ' + stock + ' · ' + items.terrain[kind][3] + ' 金币';
    if (origin === 'stock') return '库存 ' + stock;
    if (origin === 'crop' && recipeLock(kind)) return recipeLock(kind);
    if (origin === 'crop') return items.duration(items.minutes[kind]) + ' · ' + farm.seedPrices[kind] + ' 金币';
    if (origin === 'daily') {
        if (!item) return '每日收藏 · 未获得';
        if (items.isSeed(kind)) return farm.seedLabel(game, items.placement[kind], item.date);
        if (stock + stored.length) return (items.onSea(kind) ? '海上' : '收藏') + ' · 库存 ' + (stock + stored.length);
        return '已收藏 · 在岛上';
    }
    if (stored.length) return '已收回 ×' + stored.length;
    if (!Object.hasOwn(farm.costs, kind)) return '初始安放';
    const price = farm.costs[kind];
    return recipeLock(kind) || picnicCost(items.buildingMaterials(kind)) + (price ? ' · ' + price + ' 金币' : '');
}

// 四册共用同一索引。切换章节不会更改仓库数量、经营计时或每日图鉴的获取记录。
const islandBook = (() => {
    const page = document.getElementById('islandBook');
    let records;
    let chosen = 'crop.wheat';
    let history = [];
    const section = row => row.volume + ' · ' + row.chapter + ' · ' + row.group;
    function link(row, text, style = '') {
        return (
            '<button class="' +
            style +
            '" data-book="' +
            esc(row.key) +
            '" aria-pressed="' +
            (chosen === row.key) +
            '">' +
            text +
            '</button>'
        );
    }
    function chapters(current) {
        let html = '';
        const rows = [...records.values()];
        for (const [title, chapters] of Object.entries(items.directory.volumes)) {
            html += '<h3>' + title + '</h3>';
            for (const name of Object.keys(chapters)) {
                const matches = rows.filter(row => row.chapter === name);
                const target = matches[0];
                const count = matches.length;
                html += link(target, name + '<small>' + count + '</small>', current.chapter === name ? 'current' : '');
            }
        }
        return html;
    }
    function chapter(current) {
        let html = '<h2>' + current.chapter + '</h2>';
        const groups = items.directory.volumes[current.volume][current.chapter];
        for (const group of Object.keys(groups)) {
            const rows = [...records.values()].filter(row => row.chapter === current.chapter && row.group === group);
            html += '<div class="bookCards">';
            for (const row of rows) {
                const unowned = row.origin === 'daily' && !row.item;
                html += link(
                    row,
                    '<em>' +
                        group +
                        '</em>' +
                        islandIllustration(row) +
                        '<b>' +
                        esc(row.name) +
                        '</b><small>' +
                        islandCost(row) +
                        '</small>',
                    unowned ? 'unknown' : '',
                );
            }
            html += '</div>';
        }
        return html;
    }
    function action(entry) {
        const {kind, origin, item, stock, stored, places} = entry;
        const attr = 'data-type="' + kind + '"';
        const jump = (op, name, data = attr) => button(op, name, 'trayPay', data);
        if (origin === 'terrain') return jump('terrainOpen', '去铺设');
        if (origin === 'port') {
            const island = districtOf(kind);
            if (island !== null && island !== game.current) {
                return jump('bookGate', '查看' + farm.names[island], 'data-index="' + island + '"');
            }
            const {price, move} = PortLayout.catalog[kind];
            const available = stored.some(record => record.island === game.current);
            const label = available ? '用库存 · 移位 ' + move + ' 金币' : '添购 ' + price + ' 金币';
            return jump('bookPort', label);
        }
        if (origin === 'stock') {
            const source = jump('source', materialAction(kind));
            return source + (stock ? button('materials', '查看库存', 'minor', attr) : '');
        }
        if (origin === 'crop') {
            const lock = farm.lock(game, kind);
            return lock ? jump('bookGate', lock.label) : jump('plan', '选地播种');
        }
        if (origin === 'daily') {
            if (!item || items.isSeed(kind)) {
                return jump('bookHistory', '查看每日图鉴', item ? 'data-reward="' + item.date + '"' : '');
            }
            return jump('collection', '在仓库查看', 'data-reward="' + item.date + '"');
        }
        if (stored.length) return jump('collection', '安放库存', 'data-reward="base-' + kind + (stored[0].object.upgraded ? '.2' : '') + '"');
        if (Object.hasOwn(farm.costs, kind)) {
            const action = Object.hasOwn(items.animals, kind) ? '选地饲养' : '选址建造';
            return jump('plan', recipeLock(kind) ? '预先规划' : action);
        }
        const placed = places.find(row => row.island === game.current);
        if (placed) return jump('locate', '在岛上查看', 'data-index="' + placed.index + '"');
        return '';
    }
    function connections(entry) {
        const groups = new Map();
        for (const {id, label} of entry.links) {
            let title = '相关条目';
            if (entry.origin === 'stock') {
                title = label === '来源' || label.startsWith('原料') ? '从哪里获得' : '可以用来做什么';
            }
            if (!groups.has(title)) {
                groups.set(title, new Set());
            }
            for (const match of records.values()) {
                if (match.id === id) {
                    const caption = label === '来源' ? '' : '<small>' + label + '</small>';
                    groups.get(title).add(link(match, caption + esc(match.name) + '　›'));
                }
            }
        }
        return [...groups].map(([title, links]) =>
            '<h4>' + title + '</h4><div class="bookLinks">' + [...links].join('') + '</div>').join('');
    }
    function details(entry) {
        const text = entry.item ? items.describe(entry.item) : entry;
        const locations = game.islands
            .map((_, index) => {
                const count = entry.places.filter(point => point.island === index && !point.hidden).length;
                return count ? farm.names[index] + ' ×' + count : '';
            })
            .filter(Boolean);
        const statuses = [islandCost(entry), ...locations];
        if (entry.origin === 'port' && districtOf(entry.kind) !== null) {
            statuses.unshift(farm.names[districtOf(entry.kind)] + '专属');
        }
        if (entry.item) {
            statuses.push(entry.item.date);
            if (entry.item.date === game.picnic?.gift) {
                statuses.push('小禾 ×1');
            }
        }
        const info = connections(entry);
        return (
            '<small>' +
            section(entry) +
            '</small><div class="bookArt">' +
            islandIllustration(entry) +
            '</div>' +
            '<h2>' +
            esc(entry.name) +
            '</h2><p>' +
            esc(text.what) +
            '<br>' +
            esc(text.use) +
            '</p>' +
            '<strong>' +
            esc(statuses.join('　·　')) +
            '</strong><div class="bookAction">' + action(entry) + '</div>' +
            info
        );
    }
    function display() {
        const row = records.get(chosen) || records.get('crop.wheat');
        chosen = row.key;
        const navTop = page.firstElementChild?.scrollTop || 0;
        page.innerHTML =
            '<nav>' +
            chapters(row) +
            '</nav><section>' +
            chapter(row) +
            '</section>' +
            '<article>' +
            (history.length ? '<button data-prev>‹ 上一条</button>' : '') +
            details(row) +
            '</article>';
        page.firstElementChild.scrollTop = navTop;
        page.querySelector('nav .current').scrollIntoView({block: 'nearest'});
        page.querySelector('.bookCards [aria-pressed=true]').scrollIntoView({block: 'nearest'});
    }
    page.onclick = event => {
        const target = event.target.closest('button');
        if (!target || target.dataset.op) return;
        if (target.hasAttribute('data-prev')) {
            chosen = history.pop();
        } else if (target.dataset.book !== chosen) {
            history.push(chosen);
            chosen = target.dataset.book;
            if (history.length > 50) history.shift();
        }
        display();
    };
    function open(key) {
        records = islandContents(game, portStudio.layout);
        if (key && records.has(key)) {
            chosen = key;
            history = [];
        }
        display();
    }
    return {open};
})();
