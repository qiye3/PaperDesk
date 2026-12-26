// 只测购买力。通过考试、达到等级以及备齐建材的时间单独考虑。
const farm = require('../src/shared/island-farm.js');
const {oven} = require('../src/shared/island-picnic.js');

function development(supply) {
    const game = farm.create(0);
    const materials = {plank: 0, brick: 0};
    let coins = 0;
    for (const [index, prices] of farm.landPrices.entries()) {
        if (index) game.islands.push(farm.newIsland());
        game.current = index;
        coins += prices[0];
        for (const {id} of farm.parcels.toSorted((a, b) => a.tier - b.tier)) {
            const useStock = supply && farm.current(game).owned.length > 0;
            const quote = farm.parcelQuote(game, id, useStock);
            coins += quote.price;
            for (const [key, amount] of Object.entries(quote.cost)) materials[key] += amount;
            farm.current(game).owned.push(id);
        }
    }
    return {coins, ...materials};
}

function budget(corrections) {
    const plant = 2 * (farm.seedPrices.carrot + farm.seedPrices.wheat);
    const net = farm.dailyPay + corrections * farm.correctionPay - plant;
    const days = price => Math.ceil(price / net);
    return {
        corrections, net, week: net * 7, month: net * 30, quarter: net * 90,
        firstPlotWithOven: days(oven.price + farm.landPrices[0][1]),
        openingFees: days(farm.landPrices.reduce((sum, [fee]) => sum + fee, 0)),
        allLand: days(development(false).coins),
        withMaterials: days(development(true).coins),
    };
}

if (require.main === module) {
    console.table([0, 1, 2, 3, 5, 8].map(budget));
    console.table({standard: development(false), supplied: development(true)});
    const levels = farm.islandLevels.slice(1);
    console.table([60, 600, 1500].map(size => ({
        size, ...Object.fromEntries(levels.map(level => ['Lv.' + level, farm.requiredXp(level, size) / 10])),
    })));
}
module.exports = {development, budget};
