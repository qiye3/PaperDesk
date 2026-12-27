// 目录仅选择工具。选格、计费、原位复用仍在岛上完成。
const islandCatalog = (() => {
    const dialog = document.getElementById('catalog');
    const page = dialog.querySelector('section');
    const tabs = dialog.querySelector('[role=group]');
    const query = dialog.querySelector('input');
    const art = new Map();
    let mode;
    let group;
    let rows;
    const last = {sow: 'open', build: 'open'};
    const history = new Map();
    function remember() {
        if (!rows) return;
        history.set(mode + '.' + group, {keyword: query.value, top: page.scrollTop});
    }
    const thumb = new IntersectionObserver(entries => {
        for (const {isIntersecting, target} of entries) {
            if (!isIntersecting || !target.isConnected || !dialog.open) continue;
            const row = art.get(target.dataset.image);
            if (row) target.innerHTML = scene.thumbnail(row);
            thumb.unobserve(target);
        }
    }, {root: page, rootMargin: '40px'});

    function illustration(kind, origin = 'base', item, upgraded = false) {
        const key = item ? 'edition.' + item.date : origin + '.' + kind + (upgraded ? '.2' : '');
        art.set(key, {key, kind, origin, item, upgraded});
        return '<span class="catalogImage" data-image="' + esc(key) + '"></span>';
    }
    function card(name, picture, info, detail, op, attributes = '', price) {
        const coin = price ? money(price) : '';
        const copy = '<span class="catalogCopy"><b>' + esc(name) + '</b><small>' + esc(info) +
            '</small><strong>' + esc(detail) + '</strong></span>';
        return button(op, picture + copy + coin, 'catalogCard', attributes);
    }
    function seed(type, item) {
        const lock = farm.lock(game, type);
        const variety = items.seasonalCrops[scene?.season];
        const name = item?.name || (variety?.type === type ? variety.name : items.crops[type][0]);
        const price = farm.seedLabel(game, type, item?.date);
        const count = item ? 2 : items.yields[type] || 1;
        const duration = items.duration(items.minutes[item ? 'seed' : type]);
        const detail = lock?.label || items.stock[type] + ' ×' + count + ' · 库存 ' + game.stock[type];
        const image = item ? illustration(item.kind, 'daily', item) : '<span class="catalogImage">' + cropIcon(type) + '</span>';
        const attr = 'data-type="' + type + '"' + (item ? ' data-reward="' + esc(item.date) + '"' : '');
        return card(name, image, duration + ' · ' + price, detail, lock ? 'catalogGate' : 'plan', attr);
    }
    function build(type) {
        const {cost, lock, price, missing} = farm.buildingQuote(game, type);
        const name = items.objects[type][0];
        const lack = picnicCost(missing);
        const use = {
            path: '连续铺路', fence: '连续围栏', lamp: '夜间照明', mill: '磨面',
            glass: '邻格加速', beacon: '夜间照明', seat: '庭院摆设', swing: '庭院摆设', pavilion: '庭院摆设',
        };
        const products = Object.keys(items.processes[type] || {}).filter(output =>
            IslandProduction.quote(game, {type}, output)).map(output => items.stock[output]).join('、');
        const purpose = use[type] || (products ? '产出' + products : '');
        const detail = lock ? lock.label + ' · 预先规划' : lack ? '缺' + lack : purpose;
        const label = type === 'mill' && detail !== '磨面' ? '风车 · 磨面' : name;
        return card(label, illustration(type), picnicCost(cost), detail, 'plan', 'data-type="' + type + '"', price);
    }
    function oven() {
        const rule = IslandPicnic.oven;
        const ready = game.picnic.batch?.due <= Date.now();
        const label = game.picnic.batch ? ready ? '可收取' : '烘焙中' : '选择配方';
        return card('小屋烤炉', illustration('oven', 'port'), game.picnic.oven ? '纸帆港 · 小屋' : picnicCost(rule.cost),
            game.picnic.oven ? label : game.level < rule.level ? 'Lv.' + rule.level + ' 解锁' : '加建在小屋旁',
            'catalogOven', '', game.picnic.oven ? 0 : rule.price);
    }
    function add(rows, group, section, name, render) {
        rows.push({group, section, name, render});
    }
    function seedRows() {
        const rows = [];
        for (const [type, [name]] of Object.entries(items.crops)) {
            const locked = farm.lock(game, type);
            const group = items.directory.entries['crop.' + type].group;
            add(rows, locked ? 'later' : 'open', group, name + items.stock[type] + (items.seasonalCrops.find(v=>v.type===type)?.name || ''), () => seed(type));
        }
        for (const item of game.collection.slice().reverse()) {
            if (!items.isSeed(item.kind)) continue;
            const type = items.placement[item.kind];
            add(rows, 'limited', '', item.name + item.date + items.stock[type], () => seed(type, item));
        }
        return rows;
    }
    function buildingRows() {
        const rows = [];
        add(rows, 'open', '岛屿布置', '岛屿景观', () =>
            card('岛屿景观', illustration('cottage', 'port'), '房屋、花木、岸景', '预览与布置', 'catalogScenery'));
        add(rows, 'open', '岛屿布置', '地形 水 花地 松林 草地', () =>
            card('地形', '<span class="catalogImage"><i class="sample water"></i></span>',
                '水面、树林、花地', '试铺后结算', 'terrainOpen'));
        const rank = type => farm.islandLevels[items.islandGates[type]] || items.objects[type][3];
        for (const type of Object.keys(farm.costs).sort((a, b) => rank(a) - rank(b))) {
            const lock = farm.lock(game, type);
            const production = IslandProduction.recipes({type}) || type === 'glass';
            const animal = Object.hasOwn(items.animals, type);
            const group = animal ? 'animals' : lock ? 'later' : production ? 'production' : 'open';
            const section = animal ? (lock ? '待解锁' : items.directory.entries['base.' + type].group) : group === 'open' ? '庭院' : '';
            const products = Object.keys(items.processes[type] || {}).map(id => items.stock[id]);
            const terms = [items.objects[type][0], items.objects[type][2], ...products].join(' ');
            add(rows, group, section, terms, () => build(type));
        }
        const locked = game.level < IslandPicnic.oven.level && !game.picnic.oven;
        const products = Object.keys(items.processes.oven).map(id => items.stock[id]).join(' ');
        rows.unshift({group: locked ? 'later' : 'production', section: '', name: '小屋烤炉 ' + products, render: oven});
        for (const [island, land] of game.islands.entries()) {
            for (const plan of land.plans || []) {
                const name = items.objects[plan.type][0];
                const [x, z] = farmPoint(plan.index);
                const east = x > 3 ? '东' : x < -3 ? '西' : '';
                const south = z > 3 ? '南' : z < -3 ? '北' : '';
                const position = (east || south ? east + south + '侧' : '岛中央') + (plan.hidden ? ' · 已隐藏' : '');
                add(rows, 'plans', farm.names[island], name, () =>
                    card(name, illustration(plan.type), position, projects.progress(plan, island),
                        'catalogProject', 'data-id="' + esc(plan.id) + '" data-index="' + island + '"'));
            }
        }
        const stock = new Map();
        for (const row of game.storage) {
            const {type, upgraded, reward} = row.object;
            if (reward) continue;
            const key = type + (upgraded ? '.2' : '');
            if (!stock.has(key)) stock.set(key, []);
            stock.get(key).push(row);
        }
        for (const list of stock.values()) {
            const {type, upgraded} = list[0].object;
            const name = items.objects[type][0] + (upgraded ? ' Ⅱ' : '');
            const price = farm.moveCost(type);
            const detail = (list.some(row => farm.canReturn(game, row)) ? '原位免费 · ' : '') + '移位 ' + price + ' 金币';
            add(rows, 'owned', '可安放', name, () => card(name, illustration(type, 'base', null, upgraded), '库存 ' + list.length, detail,
                'stored', 'data-id="' + esc(list[0].id) + '"'));
        }
        for (const item of game.collection.slice().reverse()) {
            if (items.isSeed(item.kind)) continue;
            const stored = game.storage.filter(row => row.object.reward === item.date);
            const fresh = farm.inStock(item);
            if (!stored.length && !fresh) continue;
            const original = stored.some(row => farm.canReturn(game, row)) ? '原位免费 · ' : '';
            const detail = fresh ? '免费安放' : original + '移位 ' + farm.moveCost(items.placement[item.kind]) + ' 金币';
            const op = items.onSea(item.kind) ? 'catalogLight' : stored.length ? 'stored' : 'plan';
            const attr = 'data-reward="' + esc(item.date) + '" data-type="' + items.placement[item.kind] +
                '" data-id="' + esc(stored[0]?.id || '') + '"';
            add(rows, 'owned', '每日收藏', item.name + item.date,
                () => card(item.name, illustration(item.kind, 'daily', item), '库存 ' + (fresh + stored.length),
                    items.onSea(item.kind) ? farm.seaLabel(game, item) : detail, op, attr));
        }
        return rows;
    }

    function display() {
        thumb.disconnect();
        art.clear();
        const keyword = query.value.trim().toLowerCase();
        const sections = new Map();
        for (const row of rows) {
            if (row.group !== group || !row.name.toLowerCase().includes(keyword)) continue;
            if (!sections.has(row.section)) sections.set(row.section, []);
            sections.get(row.section).push(row.render());
        }
        const html = [];
        for (const [name, list] of sections) {
            if (name) html.push('<h3>' + esc(name) + '</h3>');
            html.push('<div class="catalogGrid">' + list.join('') + '</div>');
        }
        page.innerHTML = html.join('') || '<p>没有匹配的物品</p>';
        page.scrollTop = 0;
        for (const image of page.querySelectorAll('[data-image]')) thumb.observe(image);
    }
    function select(next, resume = false) {
        group = next;
        last[mode] = group;
        for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab.dataset.group === group));
        const prior = resume && history.get(mode + '.' + group);
        query.hidden = rows.filter(row => row.group === group).length <= 8;
        query.placeholder = group === 'production' ? '搜索设施或产物' : '搜索名称';
        query.value = query.hidden ? '' : prior?.keyword || '';
        display();
        page.scrollTop = prior?.top || 0;
    }
    function open(next, preferred, resume = false) {
        mode = next;
        const planting = mode === 'sow';
        rows = planting ? seedRows() : buildingRows();
        const labels = planting ? {open: '普通作物', limited: '限定种子', later: '待解锁'} :
            {open: '庭院', production: '生产设施', animals: '动物', owned: '库存安放', plans: '建设计划', later: '待解锁'};
        const groups = Object.keys(labels).filter(key => rows.some(row => row.group === key));
        tabs.innerHTML = groups.map(key => {
            const count = key === 'plans' ? ' ' + rows.filter(row => row.group === key).length : '';
            return button('catalogTab', labels[key] + count, '', 'data-group="' + key + '"');
        }).join('');
        tabs.hidden = groups.length === 1;
        dialog.querySelector('h2').textContent = planting ? '种植' : '建造与布置';
        dialog.querySelector('.catalogBalance').innerHTML = money(game.coins);
        dialog.showModal();
        select(groups.includes(preferred) ? preferred : groups.includes(last[mode]) ? last[mode] : 'open', resume);
        syncVisibility();
    }
    function handle(target) {
        const {op, type, id, index, group, reward} = target.dataset;
        if (op === 'catalogTab') {
            remember();
            return select(group, true);
        }
        dialog.close();
        if (op === 'catalogGate') return projects.gateOpen(farm.lock(game, type));
        if (op === 'catalogProject') return projects.travel(Number(index), () => {
            projects.show(id);
            render();
        });
        if (op === 'catalogOven') return projects.travel(0, () => openPicnic('oven'));
        if (op === 'catalogLight') return send('light', {reward});
        if (op === 'catalogScenery') {
            folded = true;
            portStudio.start();
        }
    }
    query.oninput = display;
    dialog.onclose = () => {
        if (dialog.open) return;
        remember();
        thumb.disconnect();
        art.clear();
        rows = null;
        page.replaceChildren();
        syncVisibility();
    };
    dialog.onclick = event => {
        if (event.target === dialog) {
            const box = dialog.getBoundingClientRect();
            if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
                dialog.close();
            }
        }
    };
    return {open, handle, dialog, remember};
})();
