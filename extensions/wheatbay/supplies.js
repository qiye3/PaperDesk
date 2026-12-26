// 只列已有库存。用途直接读取建设配料、生产配方和餐食，避免数量与确认页不一致。
const supplies = (() => {
    const root = document.getElementById('albumMaterials');
    const foods = ['bread', 'biscuit', 'cheese', 'jam', 'omelet', 'roast'];
    const building = ['log', 'plank', 'stone', 'brick'];
    let current;
    function groups() {
        const groups = new Map(['收成', '食品', '原料', '建材', '地形块'].map(name => [name, []]));
        for (const [type, amount] of Object.entries(game.stock)) {
            if (!amount || !items.stock[type]) continue;
            const group = foods.includes(type) ? '食品' : building.includes(type) ? '建材' :
                items.crops[type] || ['egg', 'milk', 'wool', 'orange', 'honey'].includes(type) ? '收成' : '原料';
            groups.get(group).push({type, amount});
        }
        for (const [type, amount] of Object.entries(game.tileStock)) {
            if (amount && items.terrain[type]) groups.get('地形块').push({type, amount});
        }
        return groups;
    }
    function picture(type) {
        return items.terrain[type] ? '<i class="sample ' + type + '"></i>' : cropIcon(type);
    }
    function nameOf(type) {
        return items.stock[type] || items.terrain[type][0];
    }
    function action(name, note, op, type, extra = '') {
        const line = '<span><b>' + esc(name) + '</b><small>' + esc(note) + '</small></span><i>›</i>';
        return button(op, line, 'supplyUse', 'data-type="' + type + '" ' + extra);
    }
    function mealActions(type) {
        const rows = [];
        for (const [id, meal] of Object.entries(IslandPicnic.meals)) {
            if (!meal.cost[type] || meal.level > game.level || meal.island >= game.islands.length) continue;
            const short = Object.keys(IslandProduction.missing(game, meal.cost))[0];
            const label = game.current ? '回纸帆港摆餐' : '送给小禾';
            const price = picnicCost(meal.cost);
            if (!short) rows.push(action(label + ' · ' + meal.name, price, 'supplyMeal', id));
            else rows.push(action(meal.name + ' · ' + materialAction(short), price, 'source', short,
                'data-count="' + meal.cost[short] + '"'));
        }
        return rows;
    }
    function uses(type) {
        if (items.terrain[type]) return [action('去铺设', '优先使用库存，确认时补差价', 'terrainOpen', type)];
        const rows = mealActions(type);
        for (const [kind, recipes] of Object.entries(items.processes)) {
            if (kind === 'hen') continue;
            const oven = kind === 'oven';
            if (oven ? game.level < IslandPicnic.oven.level : farm.lock(game, kind)) continue;
            for (const [output, recipe] of Object.entries(recipes)) {
                if (!recipe.cost[type] || recipe.level > game.level || recipe.island >= game.islands.length) continue;
                const station = materialAction(output);
                const detail = picnicCost(recipe.cost) + ' · ' + items.duration(recipe.minutes);
                rows.push(action(station + ' · ' + items.stock[output] + ' ×' + recipe.count, detail, 'source', output));
            }
        }
        for (const [kind, price] of Object.entries(farm.costs)) {
            const cost = items.buildingMaterials(kind);
            if (!cost[type] || farm.lock(game, kind)) continue;
            const note = picnicCost(cost) + (price ? ' · ' + price + ' 金币' : ' / 格');
            rows.push(action('建造' + items.objects[kind][0], note, 'plan', kind));
        }
        if (type === 'plank' || type === 'brick') {
            rows.push(action('自备建材扩地', '本岛首块之后，备齐木板和砖可付三分之一地价', 'supplyExpand', type));
        }
        return rows;
    }
    function details(type) {
        const tile = items.terrain[type];
        const text = items.directory.entries[(tile ? 'terrain.' : 'stock.') + type];
        const amount = (tile ? game.tileStock : game.stock)[type];
        const source = tile ? '' : button('source', materialAction(type) + ' ›', 'trayLink', 'data-type="' + type + '"');
        const list = uses(type);
        const more = button('supplyFocus', '查看图鉴', 'trayLink', 'data-book="' + text.id + '"');
        return '<div class="supplyHead">' + picture(type) + '<div><h2>' + nameOf(type) + '</h2>' +
            '<small>库存 ' + amount + '</small></div></div><div class="supplyLinks">' + source + more + '</div>' +
            (list.length ? list.join('') : '<p>' + esc(text.what) + '<br>' + esc(text.use) + '</p>');
    }
    function select(type) {
        current = type;
        const pane = root.querySelector('article');
        pane.innerHTML = details(type);
        pane.scrollTop = 0;
        for (const row of root.querySelectorAll('[data-stock]')) {
            row.setAttribute('aria-pressed', String(row.dataset.stock === current));
        }
    }
    function show(focus) {
        const shelf = root.querySelector('.supplyShelf');
        const top = focus ? 0 : shelf?.scrollTop || 0;
        const list = [];
        const present = [];
        for (const [group, rows] of groups()) {
            if (!rows.length) continue;
            list.push('<h3>' + group + '</h3><div class="supplyRows">');
            for (const {type, amount} of rows) {
                present.push(type);
                list.push(button('supplyFocus', picture(type) + '<b>' + nameOf(type) + '</b><strong>×' + amount +
                    '</strong>', '', 'data-stock="' + type + '"'));
            }
            list.push('</div>');
        }
        if (!present.length) {
            root.innerHTML = '<div class="supplyEmpty"><h2>还没有收成和材料</h2>' +
                button('supplyPlant', '去种植', 'trayPay') + '</div>';
            return;
        }
        root.innerHTML = '<div class="supplyShelf">' + list.join('') + '</div><article></article>';
        select(present.includes(focus) ? focus : present.includes(current) ? current : present[0]);
        root.querySelector('.supplyShelf').scrollTop = top;
        if (focus) root.querySelector('[aria-pressed=true]').scrollIntoView({block: 'nearest'});
    }
    function handle(target) {
        const {op, type, book, stock} = target.dataset;
        if (op === 'supplyFocus') {
            if (book) return dailyAlbum.open('book', book);
            select(stock);
            target.scrollIntoView({block: 'nearest'});
            return;
        }
        document.getElementById('album').close();
        if (op === 'supplyPlant') return islandCatalog.open('sow', 'open');
        if (op === 'supplyMeal') {
            return projects.travel(0, () => {
                picnicTab = 'gift';
                choosePicnic('meal', type);
            });
        }
        if (op === 'supplyExpand') {
            screen = 'expand';
            selected = null;
            scene.reset();
            render();
        }
    }
    return {show, handle};
})();
