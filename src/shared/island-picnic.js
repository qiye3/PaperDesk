// 一座小屋、一处野餐位。每次操作携带上次看到的版本，避免连点或旧弹窗重复消费。
(function (root, factory) {
    if (typeof module === 'object') {
        module.exports = factory(require('./island-items.js'), require('./island-production.js'));
    } else {
        root.IslandPicnic = factory(root.IslandItems, root.IslandProduction);
    }
})(globalThis, (items, production) => {
    const meals = {
        carrot: {name: '胡萝卜', cost: {carrot: 2}, line: '咔嚓！你种的胡萝卜好脆。', style: '红格布'},
        biscuit: {name: '麦饼', cost: {biscuit: 1}, line: '我从中间掰开，咱俩一人一半。', style: '麦穗格布'},
        bread: {name: '面包', cost: {bread: 1}, line: '面包还暖着呢，闻闻看！', style: '面包篮'},
        cheese: {name: '橘子奶酪', level: 11, cost: {cheese: 1, orange: 1}, line: '橘子酸酸甜甜，配奶酪刚好！', style: '水果盘'},
        jam: {name: '果酱面包', level: 16, cost: {jam: 1, bread: 1}, line: '这罐果酱里还有小橘瓣呢。', style: '橘子酱罐'},
        omelet: {name: '烘蛋', island: 2, cost: {omelet: 1}, line: '边上烤得脆脆的，我最喜欢这块！', style: '烘蛋盘'},
        berryplate: {name: '蜂蜜草莓', level: 4, cost: {strawberry: 1, honey: 1}, line: '草莓蘸一点蜂蜜，酸酸甜甜的！', style: '蜂蜜草莓盘'},
        roast: {name: '烤时蔬', level: 5, cost: {roast: 1}, line: '我留了一块烤得焦黄的土豆给你。', style: '烤时蔬盘'},
        breakfast: {name: '禽蛋早餐', cost: {bread: 1, egg: 1}, line: '我把小桌子也搬来了。', style: '小木桌'},
    };
    const recipes = items.processes.oven;
    const {afford, spend} = production;
    const oven = {cost: {wheat: 4}, price: 12, level: 5, hours: 2};
    function initial() {
        return {version: 0, styles: [], spot: null, oven: false, gift: null, batch: null};
    }
    function bake(game, request, now) {
        const kitchen = game.picnic;
        if (request.task === 'install') {
            if (kitchen.oven || game.level < oven.level || game.coins < oven.price || !afford(game, oven.cost)) {
                return '请核对烤炉等级、材料和金币';
            }
            game.coins -= oven.price;
            spend(game, oven.cost);
            kitchen.oven = true;
            return;
        }
        if (request.task === 'upgrade') {
            if (!kitchen.oven) return '请先加建烤炉';
            const facility = {type: 'oven', upgraded: kitchen.upgraded, batch: kitchen.batch};
            const error = production.upgrade(game, facility);
            if (!error) kitchen.upgraded = true;
            return error;
        }
        if (request.task === 'collect') {
            const batch = kitchen.batch;
            if (!batch || now < batch.due) {
                return '烘焙还未完成';
            }
            game.stock[batch.type] += batch.count ?? recipes[batch.type].count;
            kitchen.batch = null;
            return;
        }
        const cell = {type: 'oven', upgraded: kitchen.upgraded};
        const order = production.quote(game, cell, request.type, request.units);
        if (!kitchen.oven || kitchen.batch || !request.type || !order || !afford(game, order.cost)) {
            return '请核对烤炉和原料';
        }
        spend(game, order.cost);
        if (kitchen.upgraded) kitchen.units = order.units;
        kitchen.batch = {type: order.type, count: order.count, due: now + order.minutes * 60000};
    }

    // 和居民散步共用同一扇门，不能跨过池塘、树木和未开放区域。
    function paths(game, farm) {
        const {cells, ground} = farm.current(game);
        const {side} = farm;
        const house = farm.positions.find(index => cells[index]?.type === 'house');
        function exits(index) {
            const neighbors = [index + side, index - 1, index + 1, index - side];
            return neighbors.filter(next => {
                const wrap = Math.abs(next - index) === 1 && Math.floor(next / side) !== Math.floor(index / side);
                const open = !cells[next] || ['path', 'picnic'].includes(cells[next].type);
                const dry = !ground[next] || ['sand', 'gravel'].includes(ground[next]);
                return !wrap && farm.available(game, next) && open && dry;
            });
        }
        const doors = exits(house);
        const door = doors.find(index => exits(index).length) ?? doors[0];
        const queue = door === undefined ? [] : [door];
        const seen = new Set(queue);
        for (const index of queue) {
            for (const next of exits(index)) {
                if (!seen.has(next)) {
                    seen.add(next);
                    queue.push(next);
                }
            }
        }
        return queue.filter(index => !ground[index] && (!cells[index] || cells[index].type === 'picnic'));
    }
    function giftCount(game, item, farm) {
        const stored = game.storage.filter(record => record.object.reward === item.date);
        return stored.length + farm.inStock(item);
    }
    function exchange(game, date, farm) {
        const picnic = game.picnic;
        const next = game.collection.find(item => item.date === date);
        if (date !== null && (!next || farm.isSeed(next.kind) || !giftCount(game, next, farm) || date === picnic.gift)) {
            return '请选择仓库里可安放的藏品';
        }
        const previous = game.collection.find(item => item.date === picnic.gift);
        // 从岛上收回的实物必须带着原岛和原位归还，避免送礼重置搬迁费用。
        if (picnic.stored) {
            game.storage.push(picnic.stored);
            delete picnic.stored;
        } else if (previous) {
            previous.stock = farm.inStock(previous) + 1;
        }
        if (next && farm.inStock(next)) {
            next.stock = farm.inStock(next) - 1;
        } else if (next) {
            const index = game.storage.findIndex(record => record.object.reward === date);
            [picnic.stored] = game.storage.splice(index, 1);
        }
        picnic.gift = date;
    }
    function moveCost(picnic, index) {
        const origin = picnic.spot ?? picnic.lastSpot;
        return Number.isInteger(origin) && origin !== index ? 4 : 0;
    }
    function setSpot(game, farm, index) {
        const {cells} = farm.current(game);
        const picnic = game.picnic;
        if (picnic.spot !== null) {
            picnic.lastSpot = picnic.spot;
            delete cells[picnic.spot];
        }
        picnic.spot = index;
        if (index !== null) {
            cells[index] = {type: 'picnic'};
        }
    }
    function picnicAction(game, request, farm) {
        const picnic = game.picnic;
        const {task, index, type} = request;
        if (task === 'pin') {
            if (!picnic.hasPin) {
                if (!game.stock.wheat) {
                    return '还缺一份小麦';
                }
                game.stock.wheat--;
                picnic.hasPin = true;
            }
            picnic.wheatPin = !picnic.wheatPin;
            return;
        }
        if (task === 'return' || task === 'store') {
            exchange(game, null, farm);
            if (task === 'store') {
                setSpot(game, farm, null);
            }
            picnic.serving = null;
            return;
        }
        if (task === 'style' && picnic.styles.includes(type)) {
            picnic.style = type;
            return;
        }
        if (!paths(game, farm).includes(index)) {
            return '小禾走不到这里，换一块相通的草地吧';
        }
        const fee = moveCost(picnic, index);
        if (game.coins < fee) {
            return '野餐布移位需要 ' + fee + ' 金币';
        }
        if (task === 'meal' && Object.hasOwn(meals, type)) {
            const meal = meals[type];
            if (meal.level > game.level || meal.island >= game.islands.length) return '尚未解锁这份野餐';
            if (!afford(game, meal.cost)) {
                return '食材不足';
            }
            spend(game, meal.cost);
            if (!picnic.styles.includes(type)) {
                picnic.styles.push(type);
            }
            picnic.style = type;
        } else if (task === 'give' && request.reward) {
            const error = exchange(game, request.reward, farm);
            if (error) {
                return error;
            }
        } else if (task !== 'move' || !picnic.styles.length) {
            return '请先准备一份礼物';
        }
        if (!picnic.styles.length) {
            picnic.styles.push('carrot');
            picnic.style = 'carrot';
        }
        game.coins -= fee;
        setSpot(game, farm, index);
        if (task !== 'move') {
            picnic.serving = task === 'give' ? 'gift' : type;
        }
    }
    function act(game, request, now, farm) {
        if (game.current !== 0 || request.version !== game.picnic.version) {
            return '小屋状态已更新，请重新选择';
        }
        const kitchen = ['install', 'bake', 'collect', 'upgrade'].includes(request.task);
        const error = kitchen ? bake(game, request, now) : picnicAction(game, request, farm);
        if (!error) {
            game.picnic.version++;
        }
        return error;
    }
    return {act, initial, moveCost, paths, meals, recipes, oven, afford, giftCount};
});
