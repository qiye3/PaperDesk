// 单配方设施在地块上直接开工。升级和多配方加工沿用同一套库存与份数预览。
const workshop = (() => {
    const dialog = document.getElementById('workshop');
    const work = IslandProduction;
    let units = 1;
    let active = null;
    let ovenUnits;

    function amountPicker(quantity, op) {
        return '<div class="batchSize">' + ['单份', '双份'].map((label, index) =>
            button(op, label, '', 'data-units="' + (index + 1) + '" aria-pressed="' +
                (quantity === index + 1) + '"')).join('') + '</div>';
    }
    function quantity(cell) {
        if (!cell.upgraded) return 1;
        return active === cell ? units : cell.units || 1;
    }
    function unitOrder(cell, output) {
        return work.quote(game, cell, output, quantity(cell));
    }
    function productName(order) {
        return items.stock[order.type] + ' ×' + order.count;
    }
    function bill(cost) {
        return Object.entries(cost).map(([type, count]) => {
            const held = game.stock[type] || 0;
            const short = held < count;
            const line = cropIcon(type) + '<b>' + items.stock[type] + '</b>' +
                '<span>库存 ' + held + ' / 需 ' + count + '</span>';
            return short ? button('source', line + '<strong>缺 ' + (count - held) + ' ›</strong>', 'billLine short',
                'data-type="' + type + '" data-count="' + count + '"') : '<div class="billLine">' + line + '</div>';
        }).join('');
    }
    function source(type, count) {
        const missing = count - (game.stock[type] || 0);
        return button('source', materialAction(type) + ' · 缺 ' + missing, 'trayPay',
            'data-type="' + type + '" data-count="' + count + '"');
    }
    function controls(cell, order, label) {
        const shortage = Object.keys(order.missing)[0];
        if (shortage) return source(shortage, order.cost[shortage]);
        if (game.coins < order.price) return button('correct', '差 ' + (order.price - game.coins) + ' 枚 · ' + earningLabel(), 'trayPay');
        const price = order.price ? money(order.price) : '';
        return button('workStart', label + price, 'trayPay', 'data-output="' + order.type + '"');
    }
    function summary(cell) {
        const names = Object.keys(work.recipes(cell)).filter(type => unitOrder(cell, type));
        const order = unitOrder(cell);
        if (names.length > 1) return names.map(id => items.stock[id]).join('、');
        return items.duration(order.minutes) + ' · ' + productName(order);
    }
    function tray(cell) {
        const options = work.recipes(cell);
        if (Object.keys(options).filter(type => unitOrder(cell, type)).length > 1) return button('workSelect', '选择配方', 'trayPay');
        const order = unitOrder(cell);
        const picker = cell.upgraded ? amountPicker(quantity(cell), 'workUnits') : '';
        const verb = {mill: '磨面', coop: '喂鸡', quarry: '采石', cowshed: '喂牛', pen: '喂羊'}[cell.type] || (Object.hasOwn(items.animals, cell.type) ? '喂养' : '开工');
        const material = picnicCost(order.cost);
        return picker + controls(cell, order, verb + (material ? ' · ' + material : ''));
    }
    function panel(title, html) {
        dialog.innerHTML = '<header><h2>' + esc(title) + '</h2>' +
            button('workClose', '×', 'trayClose', 'aria-label="关闭"') + '</header>' + html;
        if (!dialog.open) dialog.showModal();
        syncVisibility();
    }
    function choose(cell) {
        const picker = cell.upgraded ? amountPicker(quantity(cell), 'workUnits') : '';
        const cards = Object.keys(work.recipes(cell)).map(output => {
            const order = unitOrder(cell, output);
            if (!order) return '';
            const note = picnicCost(order.cost) + ' · ' + items.duration(order.minutes);
            return '<div class="recipeLine">' + cropIcon(output) + '<div><b>' + productName(order) +
                '</b><small>' + note + '</small></div>' + controls(cell, order, '开工') + '</div>';
        });
        panel(items.objects[cell.type][0], picker + '<section>' + cards.join('') + '</section>');
    }
    function improve(cell) {
        const rule = work.upgradeRule(cell);
        if (!rule) return;
        const effect = rule.boost ? '相邻八格新播作物缩短 ' + rule.boost + '% 生长时间，最短 1 小时。'
            : '双份同时完成。用料、费用和产量翻倍。';
        const art = scene.thumbnail({key: 'base.' + cell.type, kind: cell.type, origin: 'base'});
        const need = Object.keys(work.missing(game, rule.cost))[0];
        const submit = need ? source(need, rule.cost[need]) : button('workUpgrade', '确认升级', 'trayPay');
        panel(items.objects[cell.type][0] + ' · ' + rule.name,
            '<div class="workHero">' + art + '<p>' + effect + '</p></div>' + bill(rule.cost) +
            '<footer>' + button('workClose', '取消', 'minor') + submit + '</footer>');
    }
    function handle(target) {
        const {op, output} = target.dataset;
        const cell = here().cells[selected];
        if (op === 'workClose') return dialog.close();
        if (!cell) return;
        if (op === 'workSelect') return choose(cell);
        if (op === 'workImprove') return improve(cell);
        if (op === 'workUnits') {
            active = cell;
            units = Number(target.dataset.units);
            if (dialog.open) return choose(cell);
            rememberWork();
            return renderPanel();
        }
        const request = {type: cell.type, island: game.current, index: selected};
        target.disabled = true;
        dialog.close();
        if (op === 'workUpgrade') return send('upgrade', request);
        if (op === 'workStart') {
            const order = unitOrder(cell, output);
            if (order) send('produce', {...request, expectedDue: null, units: order.units, output, cost: order.price});
        }
    }
    dialog.onclose = () => syncVisibility();
    return {
        dialog, handle, summary, tray, amountPicker, bill, source, productName, quantity,
        resume(cell, count) {
            active = cell;
            units = cell.upgraded && count === 2 ? 2 : 1;
        },
        ovenUnits: () => game.picnic.upgraded ? ovenUnits || game.picnic.units || 1 : 1,
        setOvenUnits: count => { ovenUnits = count; },
    };
})();
