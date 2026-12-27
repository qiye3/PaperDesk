// 生产和升级都先取当前报价，再由宿主一次扣料。已开工的批次保留原来的数量和到期时间。
(function (root, factory) {
    if (typeof module === 'object') {
        module.exports = factory(require('./island-items.js'));
    } else {
        root.IslandProduction = factory(root.IslandItems);
    }
})(globalThis, items => {
    function missing(game, cost) {
        const result = {};
        for (const [type, count] of Object.entries(cost)) {
            const deficit = count - (game.stock[type] || 0);
            if (deficit > 0) result[type] = deficit;
        }
        return result;
    }
    function afford(game, cost) {
        return Object.keys(missing(game, cost)).length === 0;
    }
    function spend(game, cost) {
        for (const [type, count] of Object.entries(cost)) game.stock[type] -= count;
    }
    function multiply(cost, units) {
        return Object.fromEntries(Object.entries(cost).map(([type, count]) => [type, count * units]));
    }
    function station(cell) {
        if (cell.reward && cell.type === 'coop') return 'hen';
        return cell.type;
    }
    function recipes(cell) {
        return items.processes[station(cell)];
    }
    function capacity(cell) {
        return cell.upgraded ? 2 : 1;
    }
    function batch(cell) {
        if (!cell.due || cell.crop) return null;
        // 4.17 的风车和鸡舍只有到期时间，没有批次记录。
        return cell.batch || {type: cell.type === 'mill' ? 'flour' : 'egg', count: 1};
    }
    function quote(game, cell, output, units = 1) {
        const options = recipes(cell);
        if (!options || !Number.isInteger(units) || units < 1 || units > capacity(cell)) return null;
        const type = output ?? Object.keys(options)[0];
        if (!Object.hasOwn(options, type)) return null;
        const recipe = options[type];
        if (recipe.level > game.level || recipe.island >= game.islands.length) return null;
        const cost = multiply(recipe.cost, units);
        return {
            type, cost, units, missing: missing(game, cost),
            count: recipe.count * units,
            price: (recipe.price || 0) * units,
            minutes: recipe.minutes,
        };
    }
    function upgradeRule(cell) {
        if (cell.reward || cell.upgraded) return null;
        return items.upgrades[cell.type] || null;
    }
    function upgrade(game, cell) {
        const rule = upgradeRule(cell);
        if (!rule || cell.due || cell.batch) return '请先收取成品或检查设施等级';
        if (rule.island && game.islands.length <= rule.island) return '请先开通对应岛屿';
        if (!afford(game, rule.cost)) return '升级材料不足';
        spend(game, rule.cost);
        cell.upgraded = true;
    }
    function run(game, cell, request, now) {
        if (cell.due) {
            if (now < cell.due) return '生产尚未完成';
            const result = batch(cell);
            game.stock[result.type] += result.count;
            delete cell.due;
            delete cell.at;
            delete cell.batch;
            // 果树一次只留一批果实，重新结果从采摘时开始计时。
            if (cell.type === 'citrus') return run(game, cell, {}, now);
            return;
        }
        const order = quote(game, cell, request.output, request.units);
        if (!order) return '请重新选择配方和份数';
        if (Object.keys(order.missing).length) return '原料不足';
        if (order.price && request.cost !== order.price) return '请核对生产费用';
        if (game.coins < order.price) return '金币不足';
        game.coins -= order.price;
        spend(game, order.cost);
        cell.at = now;
        cell.due = now + order.minutes * 60000;
        cell.batch = {type: order.type, count: order.count};
        if (cell.upgraded) cell.units = order.units;
    }
    return {afford, missing, spend, multiply, station, recipes, capacity, batch, quote, upgradeRule, upgrade, run};
});
