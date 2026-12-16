// 离岛订正或评分时临时保留草图。确认时，宿主按当前岛屿、库存和地价重新结算。
const terrainEditor = (() => {
    let brush = 'water';
    let changes = {};
    let history = [];

    function start(draft) {
        screen = 'terrain';
        selected = destination = null;
        brush = draft?.brush || 'water';
        changes = draft?.changes || {};
        history = [];
        if (cameraState.scale === 1) {
            scene.zoom(homeScale);
        }
    }
    function draft() {
        return {terrain: true, island: game.current, brush, changes};
    }
    function preview() {
        if (screen !== 'terrain' || !Object.keys(changes).length) {
            return here();
        }
        const {ground} = farm.terrainQuote(game, changes);
        return {...here(), ground};
    }
    function sync() {
        // 新到库存不清空试铺。实际已落地的格子从草图里移除。
        for (const key of Object.keys(changes)) {
            if ((here().ground[key] || 'grass') === changes[key]) {
                delete changes[key];
            }
        }
        if (!Object.keys(changes).length) {
            history = [];
        }
    }
    function paintCell(index) {
        const original = here().ground[index] || 'grass';
        const current = changes[index] || original;
        if (brush === current) {
            return;
        }
        history.push({index, previous: changes[index]});
        if (brush === original) {
            delete changes[index];
        } else {
            changes[index] = brush;
        }
    }
    function tileButton([type, [name, , , price]]) {
        const cost = price ? money(price) : '<small>免费</small>';
        const count = price ? '<small>库存 ' + (game.tileStock[type] || 0) + '</small>' : '<small>收回地块</small>';
        return button(
            'brush',
            `<i class="sample ${type}"></i><span>${name}${count}</span>${cost}`,
            type === brush ? 'picked' : '',
            `data-type="${type}" aria-pressed="${type === brush}"`,
        );
    }
    function card() {
        const count = Object.keys(changes).length;
        const [name, what, use, price] = items.terrain[brush];
        const stock = Object.entries(items.terrain).map(tileButton).join('');
        const quote = farm.terrainQuote(game, changes);
        let action = '';
        if (!active()) {
            action = studyEntry();
        } else if (count) {
            const {cost, needed} = quote;
            const title = cost ? '补买 ' + needed + ' 块并铺设　−' + cost : '确认修改　·　免费';
            action = game.coins < cost
                ? button('correct', '还差 ' + (cost - game.coins) + ' 金币　去订正', 'primary')
                : button('applyGround', title, 'primary');
        } else if (price) {
            action = button('buyTile', '买 1 块' + name + '　−' + price, 'minor', game.coins < price ? 'disabled' : '');
        }
        const total = count ? row('试铺 ' + count + ' 格', money(quote.cost)) : '';
        const undo = button('undoGround', '撤销', 'plain', history.length ? '' : 'disabled');
        return heading('地形', '单价 · 金币') +
            '<div class="tiles">' + stock + '</div>' +
            '<p>' + what + '<br>' + use + '</p>' + total + action +
            '<div class="flex">' + undo + button('home', count ? '取消试铺' : '完成', 'plain') + '</div>';
    }
    function handle(op, type) {
        switch (op) {
            case 'brush':
                brush = type;
                break;
            case 'undoGround': {
                const {index, previous} = history.pop();
                if (previous) {
                    changes[index] = previous;
                } else {
                    delete changes[index];
                }
                break;
            }
            case 'buyTile':
                return send('buyTile', {type: brush});
            case 'applyGround': {
                const {cost} = farm.terrainQuote(game, changes);
                return send('terrain', {island: game.current, cost, changes});
            }
        }
        render();
    }
    return {start, draft, preview, sync, paintCell, card, handle};
})();
