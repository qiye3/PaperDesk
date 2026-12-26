// 离岛订正或评分时临时保留草图。确认时，宿主按当前岛屿、库存和地价重新结算。
const terrainEditor = (() => {
    let brush = 'water';
    let changes = {};
    let history = [];
    let redo = [];
    let pending = false;

    function start(draft) {
        screen = 'terrain';
        selected = destination = null;
        brush = draft?.brush || 'water';
        changes = draft?.changes || {};
        history = draft?.history || [];
        redo = draft?.redo || [];
        pending = false;
        if (cameraState.scale === 1) {
            cameraState.scale = homeScale;
        }
    }
    function draft() {
        return {terrain: true, island: game.current, brush, changes, history, redo};
    }
    function preview() {
        if (screen !== 'terrain' || !Object.keys(changes).length) {
            return here();
        }
        const {ground} = farm.terrainQuote(game, changes);
        return {...here(), ground};
    }
    function sync() {
        pending = false;
        const committed = Object.keys(changes).length > 0;
        // 新到库存不清空试铺。实际已落地的格子从草图里移除。
        for (const key of Object.keys(changes)) {
            if ((here().ground[key] || 'grass') === changes[key]) {
                delete changes[key];
            }
        }
        if (committed && !Object.keys(changes).length) {
            history = [];
            redo = [];
            if (!game.message) notify('地形已更新');
        }
    }
    function paintCell(index) {
        const original = here().ground[index] || 'grass';
        const current = changes[index] || original;
        if (brush === current && current === original) return;
        const next = current === brush || brush === original ? undefined : brush;
        history.push({index, previous: changes[index], next});
        redo = [];
        setTile(index, next);
    }
    function setTile(index, type) {
        if (!type) {
            delete changes[index];
        } else {
            changes[index] = type;
        }
    }
    function tileButton([type, [name, what, use, price]]) {
        const stock = game.tileStock[type] || 0;
        const detail = price ? `<small>库存 ${stock} · ${price} 金币</small>` : '<small>收回地块</small>';
        return button('brush', `<i class="sample ${type}"></i><span>${name}${detail}</span>`, '',
            `data-type="${type}" aria-pressed="${type === brush}" title="${what}${use}"`);
    }
    function card() {
        const count = Object.keys(changes).length;
        const [name, , , price] = items.terrain[brush];
        const palette = Object.entries(items.terrain).map(tileButton).join('');
        const {cost, needed} = farm.terrainQuote(game, changes);
        const undo = button('undoGround', '撤销', 'trayLink', history.length ? '' : 'disabled');
        const repeat = button('redoGround', '重做', 'trayLink', redo.length ? '' : 'disabled');
        const close = button('home', count ? '取消试铺' : '完成', 'trayLink');
        let summary = '';
        let action = '';
        if (count) {
            summary = '试铺 ' + count + ' 格' + (needed ? ' · 补买 ' + needed + ' 块' : '');
            action = game.coins < cost
                ? button('correct', '差 ' + (cost - game.coins) + ' 枚 · ' + earningLabel(), 'trayPay')
                : button('applyGround', '确认铺设' + (cost ? '' : ' · 免费'), 'trayPay');
            if (cost) summary += money(cost);
        } else if (price) {
            summary = button('buyTile', '存入仓库 · ' + name + ' ×1' + money(price), 'stockUp',
                game.coins < price ? 'disabled' : '');
        }
        return '<div class="tiles">' + palette + '</div><div class="tileActions">' +
            undo + repeat + '<span role="status">' + summary + '</span>' + action + close + '</div>';
    }
    function handle(op, type) {
        switch (op) {
            case 'brush':
                brush = type;
                break;
            case 'undoGround': {
                const step = history.pop();
                setTile(step.index, step.previous);
                redo.push(step);
                break;
            }
            case 'redoGround': {
                const step = redo.pop();
                setTile(step.index, step.next);
                history.push(step);
                break;
            }
            case 'buyTile':
                pending = true;
                return send('buyTile', {type: brush});
            case 'applyGround': {
                pending = true;
                const {cost} = farm.terrainQuote(game, changes);
                return send('terrain', {island: game.current, cost, changes});
            }
        }
        render();
    }
    function confirmExit(target) {
        if (!Object.keys(changes).length) return false;
        const dialog = element('discardGround');
        element('keepGround').onclick = () => dialog.close();
        element('discardNow').onclick = () => {
            dialog.close();
            changes = {};
            history = [];
            redo = [];
            screen = 'home';
            handleButton(target);
        };
        dialog.showModal();
        return true;
    }
    return {start, draft, preview, sync, paintCell, card, handle, confirmExit, busy: () => pending};
})();
