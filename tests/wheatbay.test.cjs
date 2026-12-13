const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const {letters} = require('../src/renderer/wheatbay-host.js');
const {localDate} = require('../src/shared/daily-question.js');

test('交卷奖励按北京日期和训练类型去重，不计旧记录、空卷、草稿或待补交', () => {
    const since = Date.parse('2026-12-12T09:00:00+08:00');
    const example = {
        start: since + 1000, finishTime: new Date(since + 3000).toISOString(),
        stage: 'done', training: {kind: 'calc'}, answers: ['1'],
    };
    const attempts = [
        example, {...example}, {...example, training: {kind: 'rush'}},
        {...example, training: null, paperId: 'p', answers: [''], attachments: [['file']]},
        {...example, training: null, answers: [' '], drafts: ['1']},
        {...example, training: null, stage: 'upload'},
        {...example, training: null, start: since - 1},
        {...example, training: null, finishTime: '2026-12-12T16:01:00Z'},
    ];
    assert.deepEqual(letters(attempts, since, localDate), [
        '2026-12-12/calc', '2026-12-12/rush', '2026-12-12/mock', '2026-12-13/practice',
    ]);
});

function simulation(now = Date.now()) {
    const context = vm.createContext({
        structuredClone,
        Date: class extends Date {
            static now() {
                return now;
            }
        },
        window: {addEventListener() {}, parent: {postMessage() {}}},
        hud() {}, paintAll() {}, openPanel() {}, notify() {},
    });
    const run = code => vm.runInContext(code, context);
    for (const file of ['farm.js', 'irrigation.js', 'canal-plan.js', 'beds.js', 'workshop.js', 'coop.js', 'freight.js', 'cart.js', 'packing.js', 'granary.js', 'bakery.js', 'shore.js', 'nursery.js', 'skiff.js', 'ride.js', 'pickup.js', 'sowing.js', 'aftercrop.js', 'garden.js', 'terrace.js', 'terrace-move.js', 'flights.js', 'island-clock.js', 'post.js']) {
        run(fs.readFileSync(path.join(__dirname, '../extensions/wheatbay', file), 'utf8'));
    }
    return {run, wait(minutes) {now += minutes * 60000;}};
}

test('真实时间只推进已浇水的田块，堆肥和轮作独立结算', () => {
    const {run, wait} = simulation();
    run("gather(82); gather(83); tool = 's0'; fieldAction(82); fieldAction(83); water(82)");
    run("tool = 'compost'; fieldAction(82)");
    wait(4);
    assert.equal(run('finished(item(82))'), false);
    wait(0.25);
    assert.equal(run('finished(item(82))'), true);
    wait(1440);
    assert.equal(run('finished(item(83))'), false);
    assert.equal(run('gather(82); farm.stock[0]'), 3);
    assert.equal(run('gather(82)'), false);
});

test('留货保护整单，限时抢分奖励只能在交付成功时消耗一次', () => {
    const {run} = simulation();
    run("farm.mail.push('2026-12-12/rush'); collectPost(farm.mail[0]); collectPost(farm.mail[0])");
    assert.equal(run('takeOrder(1)'), false);
    assert.equal(run('farm.express'), 1);
    assert.equal(run('farm.pinned = 1; farm.stock[1] = 7; surplus(1)'), 3);
    assert.equal(run('takeOrder(1); farm.coins'), 108 + 66);
    assert.equal(run('farm.express'), 0);
    assert.equal(run('farm.pinned'), null);
});

test('模拟考试建材抵扣一次，满级后可折现', () => {
    const {run} = simulation();
    run("farm.mail.push('2026-12-12/mock'); collectPost(farm.mail[0]); farm.stock[0] = 2; trade('project')");
    assert.equal(run('farm.coins'), 108 - 45);
    assert.equal(run('farm.timber'), 0);
    assert.equal(run('canUse(148)'), true);
    run("farm.level = projects.length; farm.mail.push('2026-12-13/mock'); collectPost(farm.mail[1])");
    assert.equal(run('farm.coins'), 108 - 45 + 40);
});

test('相邻重叠蜂箱按田格产蜜，施肥增花，余量留到下一茬', () => {
    const {run} = simulation();
    run('farm.cells[123] = {b: 1}; farm.cells[104].rich = true');
    assert.equal(run('flowersInReach(122).length'), 8);
    assert.equal(run('[88, 89, 104, 105].forEach(gather); farm.nectar'), 4);
    assert.equal(run('farm.stock[7]'), 0);
    assert.equal(run('farm.stock[3]'), 5);
    assert.equal(run('gather(120); gather(121); farm.stock[7]'), 1);
    assert.equal(run('farm.nectar'), 1);
    assert.equal(run('gather(93); farm.nectar'), 2);
    assert.equal(run('delete farm.cells[123]; gather(109); farm.nectar'), 2);
});

test('两张工作台依次接单，离线完成后一次取货，不重复产出', () => {
    const {run, wait} = simulation();
    run('farm.stock[1] = 20');
    for (let index = 0; index < 6; index++) {
        assert.equal(run('enqueue(0, farmNow())'), true);
    }
    assert.equal(run("farm.jobs.map(job => job.bench).join('')"), '010101');
    assert.equal(run('enqueue(0, farmNow())'), false);
    assert.equal(run('farm.stock[1]'), 8);
    wait(8);
    assert.equal(run('productionState(farmNow())'), 'ready/ready/active/active/queued/queued');
    assert.equal(run('cancelPending(2, farmNow())'), false);
    assert.equal(run('collectReady(farmNow()); farm.stock[8]'), 2);
    wait(24 * 60);
    assert.equal(run('collectReady(farmNow()); farm.stock[8]'), 6);
    assert.equal(run('collectReady(farmNow())'), false);
});

test('撤单只退还排队时扣掉的原料，同一工作台后面的批次提前', () => {
    const {run} = simulation();
    run('farm.stock[1] = 12; farm.stock[8] = 1; farm.level = 2');
    run('enqueue(0, farmNow()); enqueue(0, farmNow()); enqueue(1, farmNow())');
    assert.equal(run('(farm.jobs[2].done - farmNow()) / MIN'), 34);
    run('farm.stock[2] = 8; enqueue(2, farmNow()); enqueue(2, farmNow()); enqueue(2, farmNow())');
    assert.equal(run('cancelPending(2, farmNow())'), true);
    assert.equal(run('farm.stock[8]'), 1);
    assert.equal(run('farm.stock[1]'), 8);
    assert.equal(run('farm.stock[6]'), 1);
    assert.equal(run('(farm.jobs.at(-1).done - farmNow()) / MIN'), 20);
    assert.equal(run('farm.jobs.at(-1).bench'), 0);
    assert.equal(run('cancelPending(0, farmNow())'), false);
});

test('面包可从小麦连续加工，中间面粉不重复入库，保留烘焙坊门槛', () => {
    const {run, wait} = simulation();
    run('farm.stock[1] = 4');
    assert.equal(run('enqueue(1, farmNow())'), false);
    assert.equal(run('farm.level = 2; enqueue(1, farmNow())'), true);
    assert.equal(run('farm.stock[1] + farm.stock[6]'), 0);
    wait(33);
    assert.equal(run('collectReady(farmNow())'), false);
    wait(1);
    assert.equal(run('collectReady(farmNow()); farm.stock[9]'), 1);
    assert.equal(run('farm.stock[8]'), 0);
});

test('旧存档的在制品保持原定时间，跨日按实际队列出题', () => {
    const {run, wait} = simulation();
    run('farm.jobs = [{i: 0, done: farmNow() + 3 * MIN}, {i: 2, done: farmNow() + 9 * MIN}]');
    run('restoreWorkshop()');
    assert.equal(run('workshopQuestions(farmNow())[2][1]'), 15);
    assert.equal(run('enqueue(0, farmNow()); (farm.jobs[2].done - farmNow()) / MIN'), 11);
    wait(3);
    assert.equal(run('collectReady(farmNow()); farm.stock[8]'), 1);
});

test('港口与村民留货相加，跨日自动释放港口份额，不接受昨日发船请求', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 23, 59).getTime());
    run('farm.stock[1] = 10; farm.stock[0] = 5; farm.pinned = 1; farm.hold = {day: today(farmNow()), tier: 0}');
    assert.equal(run('surplus(1)'), 3);
    wait(2);
    assert.equal(run('surplus(1)'), 6);
    assert.equal(run('sendCargo(20261212, 0, false, farmNow())'), false);
    assert.equal(run('farm.stock[1] + farm.stock[0]'), 15);
    assert.equal(run('Object.keys(farm.shipments).length'), 0);
});

test('港口工坊按船货缺口排产，不重复计算在制品、待取及仓库存货', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 9).getTime());
    run('currentLoad(farmNow()); manifestTab = 1; farm.stock[1] = 12; farm.stock[6] = 2');
    assert.equal(run('prepareCargo(8, farmNow())'), true);
    assert.equal(run('prepareCargo(8, farmNow())'), true);
    assert.equal(run('prepareCargo(8, farmNow())'), false);
    assert.equal(run('cargoItem(8, 2, farmNow()).working'), 2);
    wait(8);
    assert.equal(run('cargoItem(8, 2, farmNow()).ready'), 2);
    assert.equal(run('prepareCargo(8, farmNow())'), false);
    assert.equal(run('sendCargo(20261212, 1, false, farmNow())'), false);
    run('collectReady(farmNow())');
    assert.equal(run('prepareCargo(8, farmNow())'), false);
    assert.equal(run('farm.stock[1]'), 8);
    assert.equal(run('sendCargo(20261212, 1, false, farmNow())'), true);
    assert.equal(run('farm.stock[8] + farm.stock[6]'), 0);
});

test('一日一船，顺风车仅在选中且成功发船时消耗，回信记录与快照算式一致', () => {
    const {run} = simulation(new Date(2026, 11, 12, 9).getTime());
    run('farm.express = 2; farm.stock[1] = 12; farm.stock[0] = 4; const order = currentLoad(farmNow())');
    assert.equal(run('sendCargo(20261212, 2, true, farmNow())'), false);
    assert.equal(run('farm.express'), 2);
    const price = run('cargoPrice(order, true)');
    assert.equal(run('freightQuestions(farmNow())[1][1] + freightQuestions(farmNow())[2][1]'), price);
    assert.equal(run('sendCargo(20261212, 0, true, farmNow())'), true);
    assert.equal(run('sendCargo(20261212, 0, true, farmNow())'), false);
    assert.equal(run('farm.express'), 1);
    assert.equal(run('farm.coins'), 108 + price);
    assert.equal(run('shipment(farmNow()).coins'), price);
});

test('航线按日历连续轮换，跨月和夏令时不跳港', () => {
    const {run} = simulation();
    assert.equal(run('new Set(Array.from({length:6}, (_, day) => routeFor(new Date(2026, 2, 6 + day, 12)).name)).size'), 6);
    assert.equal(run('routeFor(new Date(2026, 11, 31)).name !== routeFor(new Date(2027, 0, 1)).name'), true);
});

test('跨午夜生成的货单题只按开题时的市价结算', () => {
    const {run, wait} = simulation(new Date(2026, 11, 13, 23, 59).getTime());
    run('const started = farmNow(); const initial = freightQuestions(started)');
    wait(2);
    assert.notEqual(run('price(0, started)'), run('price(0)'));
    assert.equal(run('JSON.stringify(freightQuestions(started)) === JSON.stringify(initial)'), true);
});

test('旧存档的半小时鸡舍保持原到点时间，收蛋不重复，普通喂食不需要放养坪', () => {
    const {run, wait} = simulation();
    run('farm.coop = farmNow() - 29 * MIN');
    assert.equal(run('collectNest(farmNow())'), false);
    wait(1);
    assert.equal(run('collectNest(farmNow())'), true);
    assert.equal(run('collectNest(farmNow())'), false);
    assert.equal(run('feedFlock(1, farmNow())'), false);
    assert.equal(run('feedFlock(0, farmNow())'), true);
    assert.equal(run('feedFlock(0, farmNow())'), false);
    assert.equal(run('farm.stock[1]'), 2);
    wait(30);
    run('collectNest(farmNow())');
    assert.equal(run('farm.stock[6]'), 5);
    assert.equal(run('farm.fert'), 2);
});

test('放养坪只能建一块，树荫按周围八格判定，不叠加，迁场保留当前一餐', () => {
    const {run, wait} = simulation();
    assert.equal(run("farm.coop = 0; tool = 'b9'; fieldAction(141)"), true);
    assert.equal(run('fieldAction(140)'), false);
    assert.equal(run('farm.coins'), 60);
    assert.equal(run("tool = 'b2'; fieldAction(140)"), true);
    assert.equal(run('rationPlan(1).eggs'), 4);
    assert.equal(run('rationPlan(0).eggs'), 2);
    assert.equal(run('feedFlock(1, farmNow())'), true);
    assert.equal(run('farm.stock[0] + farm.stock[1]'), 2);
    assert.equal(run("tool = 'move'; moveFrom = 141; fieldAction(130)"), true);
    assert.equal(run('rationPlan(1).eggs'), 3);
    assert.equal(run('nest(farmNow()).eggs'), 4);
    wait(119);
    assert.equal(run('collectNest(farmNow())'), false);
    wait(1);
    assert.equal(run('collectNest(farmNow())'), true);
    assert.equal(run('farm.stock[6]'), 5);
    assert.equal(run('farm.fert'), 3);
    assert.equal(run('feedFlock(1, farmNow())'), false);
    assert.equal(run('farm.stock[1]'), 2);
});

test('南瓜夜粮跨日离线，移除放养坪也保留产出，鸡舍速算按原餐和开题日定价', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 23, 5).getTime());
    run("farm.coop = 0; tool = 'b9'; fieldAction(141)");
    assert.equal(run('feedFlock(2, farmNow())'), false);
    assert.equal(run('farm.stock[1]'), 3);
    assert.equal(run('farm.stock[4] = 1; feedFlock(2, farmNow())'), true);
    assert.equal(run('farm.stock[4]'), 0);
    assert.equal(run('farm.stock[1]'), 1);
    run("tool = 'remove'; fieldAction(141); const started = farmNow(); farm = JSON.parse(JSON.stringify(farm))");
    wait(479);
    assert.equal(run('collectNest(farmNow())'), false);
    assert.equal(run("coopQuestions(started).map(q => q[1]).join(',')"), '47,51,3');
    wait(24 * 60);
    assert.equal(run('collectNest(farmNow())'), true);
    assert.equal(run('collectNest(farmNow())'), false);
    assert.equal(run('farm.stock[6]'), 8);
    assert.equal(run('farm.fert'), 4);
    assert.equal(run('rationPlan(2).locked'), true);
});

test('引水图纸按田格选路，跨路加桥，开工前不改库存，整条路线可撤销', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 9).getTime());
    run("[88, 104, 120].forEach(gather); tool = 's0'; [88, 104, 120].forEach(fieldAction)");
    run('const initial = JSON.stringify(farm); canalSteps.push(canalRoute(120, plannedCanals()).digs)');
    assert.equal(run("canalSteps.flat().join(',')"), '87,103,119');
    const quote = run('irrigationQuote(plannedCanals())');
    assert.equal(quote.cost, 36);
    assert.equal(quote.bridges, 3);
    assert.equal(quote.gained.length, 6);
    assert.equal(quote.thirsty.length, 3);
    assert.equal(run("irrigationQuestions(farmNow()).map(q => q[1]).join(',')"), '36,69,18');
    assert.equal(run('initial === JSON.stringify(farm)'), true);
    assert.equal(run('layCanals(plannedCanals())'), true);
    assert.equal(run('farm.coins'), 69);
    assert.equal(run('layCanals(plannedCanals())'), false);
    assert.equal(run('item(119).bridge && item(120).at === farmNow()'), true);
    wait(4.25);
    assert.equal(run('finished(item(120))'), true);
    assert.equal(run('farm = JSON.parse(undo.pop()); initial === JSON.stringify(farm)'), true);
});

test('断渠保留已开始生长的作物，清桥恢复小路，重新通水只按缺口收费', () => {
    const {run, wait} = simulation();
    run("gather(120); tool = 's0'; fieldAction(120); layCanals(new Set([87, 103, 119, 135]))");
    assert.equal(run('wet(120)'), true);
    assert.equal(run('disconnectedBranches(103)'), 2);
    assert.equal(run('disconnectedBranches(135)'), 0);
    assert.equal(run("canalCoverage(119, waterNetwork()).join(',')"), '120,118');
    run("tool = 'remove'; fieldAction(103)");
    assert.equal(run('item(103).b'), 3);
    assert.equal(run('wet(120)'), false);
    assert.equal(run('waterNetwork().supplied.has(135)'), false);
    wait(5);
    assert.equal(run('gather(120)'), true);
    assert.equal(run("tool = 's1'; fieldAction(120); item(120).at"), null);
    assert.equal(run("canalRoute(135, new Set()).digs.join(',')"), '103');
    run('const budget = farm.coins; layCanals(new Set([103]))');
    assert.equal(run('budget - farm.coins'), 12);
    assert.equal(run('item(120).at'), run('farmNow()'));
});

test('引水拒绝覆盖作物、斜连、未开垦和超支，温室移位后水网重新接通', () => {
    const {run} = simulation();
    run('farm.cells = {82: {b: 8}, 84: {crop: true, id: 0, at: null, time: MIN}}; farm.coins = 7');
    run('const state = JSON.stringify(farm)');
    assert.equal(run('layCanals(new Set([83]))'), false);
    assert.equal(run('state === JSON.stringify(farm)'), true);
    run('farm.coins = 108');
    for (const plan of ['[83, 84]', '[99]', '[148]', '[]']) {
        assert.equal(run('layCanals(new Set(' + plan + '))'), false);
    }
    assert.equal(run('farm.coins'), 108);
    assert.equal(run('layCanals(new Set([83]))'), true);
    assert.equal(run('item(84).at'), run('farmNow()'));
    assert.equal(run('wet(100)'), false);
    run("tool = 'move'; moveFrom = 82; fieldAction(114)");
    assert.equal(run('wet(84)'), false);
    run("tool = 'move'; moveFrom = 114; fieldAction(82)");
    assert.equal(run('wet(84)'), true);
});

test('引水路径按成本选路并复用草稿，多条支渠覆盖同一格只计一次', () => {
    const {run} = simulation();
    run('farm.cells = {82: {b: 0}, 84: {b: 3}, 86: {b: 8}, 85: {b: 3}}');
    assert.equal(run("canalRoute(84, new Set()).digs.join(',')"), '83,84');
    assert.equal(run("canalRoute(100, new Set([83, 84])).digs.join(',')"), '100');
    run('const quote = irrigationQuote(new Set([83, 84, 100, 99]))');
    assert.equal(run('quote.cost'), 36);
    assert.equal(run('new Set(quote.gained).size === quote.gained.length'), true);
    assert.equal(run('quote.gained.includes(99) || quote.gained.includes(85)'), false);
});

test('分田按相连的同种作物选择，不能占用其他田畦或未开垦地', () => {
    const {run} = simulation();
    run('const beds = emptyBeds(); beds[0].plots = [83, 99, 115]');
    assert.equal(run('sameField(82, beds, 1).length'), 3);
    assert.equal(run('sameField(82, beds, 0).length'), 9);
    assert.equal(run('beds[1].plots = [83]; saveBeds(beds, 1, true)'), false);
    assert.equal(run('beds[1].plots = [148]; saveBeds(beds, 1, true)'), false);
    assert.equal(run('farm.coins'), 108);
    assert.equal(run('undo.length'), 0);
});

test('分田收麦后轮种胡萝卜，五分钟速练可赶上收成，离线不自动扣费或循环采收', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 23, 59).getTime());
    run('farm.beds = emptyBeds(); const beds = emptyBeds(); beds[0].plots = sameField(82, beds, 0)');
    run('const plan = bedQuote(beds[0], farmNow(), true); const initial = JSON.stringify(farm)');
    assert.equal(run('plan.harvest.length'), 9);
    assert.equal(run('plan.cost'), 9);
    assert.equal(run('saveBeds(beds, 0, true, plan)'), true);
    assert.equal(run('farm.coins'), 99);
    assert.equal(run('farm.stock[1]'), 12);
    assert.equal(run('harvestWindow(beds[0], farmNow(), 4)'), 0);
    assert.equal(run('harvestWindow(beds[0], farmNow(), 5)'), 9);
    assert.equal(run('item(82).time / MIN'), 4.25);
    assert.equal(run('saveBeds(beds, 0, true, plan)'), false);
    wait(24 * 60);
    run('farm = JSON.parse(JSON.stringify(farm))');
    assert.equal(run('farm.coins'), 99);
    assert.equal(run('farm.stock[0]'), 1);
    assert.equal(run('bedQuote(beds[0], farmNow(), true).cost'), 27);
    assert.equal(run('farm = JSON.parse(undo.pop()); initial === JSON.stringify(farm)'), true);
});

test('分田保留番茄后两茬和在田作物，设施不被覆盖，堆肥和花蜜正常入账', () => {
    const {run, wait} = simulation();
    run('const beds = emptyBeds(); beds[0].plots = [88, 117, 132, 122, 125]; farm.nectar = 4');
    run('item(88).rich = true; const apple = item(125).at; const tomato = item(117).at');
    run('const initial = bedQuote(beds[0], farmNow(), false)');
    assert.equal(run('saveBeds(beds, 0, false, initial)'), true);
    assert.equal(run('farm.stock[7]'), 1);
    assert.equal(run('farm.stock[3]'), 2);
    assert.equal(run('item(88).at'), null);
    assert.equal(run('item(117).at === tomato && item(125).at === apple'), true);
    assert.equal(run('item(132).b === 0 && item(122).b === 1'), true);
    wait(16);
    for (const round of [1, 2]) {
        const cost = run('bedQuote(beds[0], farmNow(), false).cost');
        assert.equal(cost, 0);
        assert.equal(run('saveBeds(beds, 0, false, bedQuote(beds[0], farmNow(), false))'), true);
        assert.equal(run('item(117).round'), round);
        assert.equal(run('item(117).at'), run('farmNow()'));
        wait(30);
    }
    assert.equal(run('bedQuote(beds[0], farmNow(), false).cost'), 1);
    assert.equal(run('farm.stock[2]'), 2);
});

test('分田按每格历史轮作，报价跨过成熟时刻或钱不够时整批不动', () => {
    const {run, wait} = simulation();
    run('const beds = emptyBeds(); beds[0].plots = [85, 130, 131]; farm.history[131] = 0');
    run('const offer = bedQuote(beds[0], farmNow(), false)');
    assert.equal(run("offer.seeds.map(s => s.id).join(',')"), '0,1');
    wait(1);
    assert.equal(run('saveBeds(beds, 0, false, offer)'), false);
    run('farm.coins = 2; const initial = JSON.stringify(farm)');
    assert.equal(run('saveBeds(beds, 0, false, bedQuote(beds[0], farmNow(), false))'), false);
    assert.equal(run('JSON.stringify(farm) === initial'), true);
    assert.equal(run('saveBeds(beds, 0, false)'), true);
    assert.equal(run('farm.coins'), 2);
    assert.equal(run('farm.beds[0].plots.length'), 3);
    assert.equal(run('item(130)'), undefined);
    assert.equal(run('saveBeds(beds, 0, true, bedQuote(beds[0], farmNow(), true), true)'), true);
    assert.equal(run('farm.coins'), 2);
    assert.equal(run('farm.stock[0]'), 2);
    assert.equal(run('item(85)'), undefined);
});

test('小车按田旗收货，叠加堆肥和跨田花蜜，保留晚收田并可整车撤销', () => {
    const {run, wait} = simulation();
    run('farm.beds = emptyBeds(); farm.beds[0].plots = [82, 83, 84]; farm.beds[2].plots = [88, 89, 104]');
    run('farm.nectar = 4; item(88).rich = true; farm.coop = 0; farm.cells[124] = {b: 9}');
    run('feedFlock(2, farmNow())'); // 缺南瓜，不产生收成
    assert.equal(run('farm.coop'), 0);
    run('farm.stock[4] = 1; feedFlock(2, farmNow()); farm.stock[1] = 4; enqueue(0, farmNow())');
    wait(60 * 13);
    run('farm = JSON.parse(JSON.stringify(farm)); const original = JSON.stringify(farm)');
    run('const rows = cartSources(farmNow()); const pick = new Set(rows.map(row => row.key)); pick.delete("bed0")');
    run('const plan = cartPlan(rows, pick); const before = farm.stock.slice()');
    assert.equal(run('plan.amounts[6]'), 7);
    assert.equal(run('plan.amounts[3]'), 7);
    assert.equal(run('plan.amounts[8]'), 1);
    assert.equal(run('plan.compost'), 2);
    assert.equal(run('plan.amounts[7]'), 2);
    assert.equal(run('plan.nectar'), 2);
    assert.equal(run('plan.amounts[13]'), 2);
    assert.equal(run('original === JSON.stringify(farm)'), true);
    assert.equal(run('unloadCart(plan, farmNow())'), true);
    assert.equal(run('plan.amounts.every((q, i) => farm.stock[i] === before[i] + q)'), true);
    assert.equal(run('farm.fert'), 4);
    assert.equal(run('farm.nectar'), 2);
    assert.equal(run('farm.coins'), 108);
    assert.equal(run('finished(item(82)) && item(117).round === 1 && item(117).at === farmNow()'), true);
    assert.equal(run('farm.jobs.length || farm.coop'), 0);
    assert.equal(run('unloadCart(plan, farmNow())'), false);
    assert.equal(run('farm.fieldBook.length'), 2);
    assert.equal(run('undo.length'), 1);
    assert.equal(run('undo.pop() === original'), true);
});

test('小车只拿已完工的一批，下一批到点或田里新成熟时不按旧清单结算', () => {
    const {run, wait} = simulation();
    run('farm.beds = emptyBeds(); farm.stock[1] = 8; for (let i = 0; i < 3; i++) enqueue(0, farmNow())');
    run('const take = key => cartPlan(cartSources(farmNow()), new Set([key]))');
    run("const field = take('field'); const original = JSON.stringify(farm)");
    wait(1);
    assert.equal(run('unloadCart(field, farmNow())'), false);
    assert.equal(run('unloadCart(take("none"), farmNow())'), false);
    assert.equal(run('original === JSON.stringify(farm)'), true);
    assert.equal(run('undo.length'), 0);
    wait(7);
    assert.equal(run("unloadCart(take('mill'), farmNow())"), true);
    assert.equal(run('farm.stock[8]'), 2);
    assert.equal(run('farm.jobs.length'), 1);
    assert.equal(run('farm.jobs[0].done - farmNow()'), 480000);
    assert.equal(run('nest(farmNow()).ready'), true);
    assert.equal(run('finished(item(82))'), true);
});

test('小车用本地日期预估留货，跨日换港与速算快照不改库存或消耗顺风车', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 23, 59).getTime());
    run('farm.beds = emptyBeds(); farm.pinned = 1; farm.express = 1; farm.hold = {day: today(farmNow()), tier: 1}');
    run('const plan = cartPlan(cartSources(farmNow()), new Set(["field", "coop"])); const original = JSON.stringify(farm)');
    run('const offers = cartOffers(plan, farmNow()); const village = offers.find(x => x.name === sheets[1][0])');
    assert.equal(run('village.stored'), false);
    assert.equal(run('village.missing.length'), 0);
    assert.equal(run('village.coins === orderValue(sheets[1][1])'), true);
    assert.equal(run('offers.find(x => x.tier === 1).missing.join()'), '8,2');
    run('const cartPractice = plan.goods.filter(([id]) => id === 5 || id === 1); const q = cartQuestions(farmNow())');
    const sale = run('cartValue(cartPractice, farmNow())');
    assert.equal(run('q[2][1]'), Math.abs(sale - 55));
    wait(2);
    assert.notEqual(run('cartValue(cartPractice, farmNow())'), sale);
    assert.equal(run('q[2][1]'), Math.abs(sale - 55));
    assert.equal(run('cartOffers(plan, farmNow()).find(x => x.tier != null).held'), false);
    assert.equal(run('original === JSON.stringify(farm)'), true);
});

test('庭院三格花廊整体放置，跨界、未开垦和设施都不覆盖，预览不改农场', () => {
    const {run} = simulation();
    run("const stroke = (n, turn) => drawStroke({}, [n], 'walk', 2, turn)");
    run('const original = JSON.stringify(farm)');
    for (const n of [82, 124, 131, 141, 150]) {
        assert.equal(run('Object.keys(stroke(' + n + ', 0)).length'), 0);
    }
    run('const draft = stroke(140, 0); garden = {draft, compare: false}');
    assert.equal(run('gardenCell(139).b'), 6);
    assert.equal(run('gardenCell(140).b'), 11);
    assert.equal(run('gardenCell(141).b'), 12);
    assert.equal(run('gardenQuote(draft, false).due'), 58);
    assert.equal(run('garden.compare = true; gardenCell(139).b'), 3);
    assert.equal(run('gardenCell(140)'), undefined);
    assert.equal(run('JSON.stringify(farm) === original'), true);
    assert.equal(run('stroke(140, 2)[139].b'), 12);
    assert.equal(run('Object.keys(stroke(140, 1)).length'), 0);
    assert.equal(run('undo.length'), 0);
});

test('庭院建材箱只有选用时才抵扣，超预算不部分开工，撤销返还草图和建材', () => {
    const {run} = simulation();
    run("const plan = drawStroke({}, [140], 'walk', 2, 0); storeGarden(plan); farm.coins = 17");
    run('farm = JSON.parse(JSON.stringify(farm)); farm.timber = 1; const start = JSON.stringify(farm)');
    assert.equal(run('gardenQuote(restoreGarden().draft, true).due'), 18);
    assert.equal(run('buildGarden(plan, true)'), false);
    assert.equal(run('JSON.stringify(farm) === start'), true);
    run('farm.coins = 18');
    assert.equal(run('buildGarden(plan, false)'), false);
    run('delete farm.gardenDraft');
    assert.equal(run('buildGarden(plan, true)'), true);
    assert.equal(run('farm.coins + farm.timber'), 0);
    assert.equal(run('farm.gardenDraft'), undefined);
    assert.equal(run('buildGarden(plan, true)'), false);
    assert.equal(run('undo.length'), 1);
    run('farm = JSON.parse(undo.pop())');
    assert.equal(run('farm.coins'), 18);
    assert.equal(run('farm.timber'), 1);
    assert.equal(run('item(139).b'), 3);
    assert.equal(run('restoreGarden().draft[140].b'), 11);
    run('farm.coins = 58; buildGarden(plan, false)');
    assert.equal(run('farm.timber'), 1);
    assert.equal(run('farm.coins'), 0);
});

test('庭院恢复跳过新占用的格子，建成后才开始结果，原地换色和转向不收二次费用', () => {
    const {run, wait} = simulation();
    run('const trees = drawStroke({}, [123, 124], 2, 1, 3); storeGarden(trees)');
    run("tool = 's1'; fieldAction(124)");
    assert.equal(run('restoreGarden().blocked'), 1);
    assert.equal(run('buildGarden(trees, false)'), false);
    wait(200);
    assert.equal(run('buildGarden(restoreGarden().draft, false)'), true);
    assert.equal(run('item(123).at === farmNow() && !finished(item(123))'), true);
    assert.equal(run('item(124).id'), 1);
    wait(180);
    assert.equal(run('finished(item(123))'), true);
    assert.equal(run('buildGarden(drawStroke({}, [140], 12, 2, 0), false)'), true);
    run('const balance = farm.coins; const edit = drawStroke({}, [140], 12, 1, 1)');
    assert.equal(run('gardenQuote(edit, false).due'), 0);
    assert.equal(run('buildGarden(edit, false)'), true);
    assert.equal(run('item(140).turn === 1 && item(140).style === 1 && balance === farm.coins'), true);
    assert.equal(run('Object.keys(drawStroke({}, [140], 3, 1, 1)).length'), 0);
    assert.equal(run('Object.keys(drawStroke(edit, [140], "erase", 0, 0)).length'), 0);
    assert.equal(run('buildGarden({131: {b: 7, turn: 9, style: 0}}, false)'), false);
    assert.equal(run('buildGarden({131: {b: 0, turn: 0, style: 0}}, false)'), false);
});

test('庭院灯串只接最近的横竖灯，高建筑挡线，草图与原貌分开计算', () => {
    const {run} = simulation();
    run('farm.cells = {135:{b:6},139:{b:6},141:{b:6},107:{b:6}}');
    assert.equal(run('gardenWires().length'), 3);
    run('garden = {draft:drawStroke({}, [137], 7, 1, 0), compare:false}');
    assert.equal(run('gardenWires().length'), 2);
    assert.equal(run('garden.compare=true; gardenWires().length'), 3);
    run('garden = null; farm.cells[137] = {b:6}');
    assert.equal(run('gardenWires().length'), 4);
    assert.equal(run('gardenWires().some(x => x.span > 2)'), false);
    run('farm.cells = {130:{b:6},131:{b:6},137:{b:6}}');
    assert.equal(run('gardenWires().length'), 0);
});

test('书架只根据已送达来信取色，拆信不清书架，不重复获得建材', () => {
    const {run} = simulation();
    run('farm.mail = ["2026-12-12/mock", "2026-12-12/rush"]; const initial = shelfColors().join()');
    run('collectPost(farm.mail[0]); collectPost(farm.mail[0])');
    assert.equal(run('farm.timber'), 1);
    assert.equal(run('shelfColors().join() === initial'), true);
    assert.equal(run('shelfColors().length'), 2);
});

test('配货合单先留鸡粮和面粉，交卷补足后最高价一单搭顺风车，全程只交付一次', () => {
    const {run} = simulation(new Date(2026, 11, 12, 18).getTime());
    run('farm.stock.splice(0, 4, 5, 9, 0, 6); farm.pinned = 1; farm.hold = {day: 20261212, tier: 0}');
    run('const now = farmNow(); const draft = {...packingDraft(now), keys: ["v0","v1","v2","d0","feed","flour"]}');
    run('farm.waybill = draft; const before = JSON.stringify(farm); const q = packingQuote(draft, now)');
    assert.equal(run('q.gaps.join()'), '1,1');
    assert.equal(run('dispatchPacking(draft, q, now)'), false);
    assert.equal(run('JSON.stringify(farm)'), run('before'));
    assert.equal(run('packingQuestions(q).map((row) => row[1]).join()'), '1,29,109');
    run('farm.mail.push("2026-12-12/practice", "2026-12-12/rush"); farm.mail.forEach((s) => collectPost(s, false))');
    run('const loaded = packingDraft(now); const offer = packingQuote(loaded, now); remember()');
    assert.equal(run('offer.stops.map((stop) => stop.bonus).join()'), '0,0,29,0');
    assert.equal(run('dispatchPacking(loaded, q, now)'), false);
    assert.equal(run('dispatchPacking(loaded, offer, now)'), true);
    assert.equal(run('farm.coins === 317 && farm.deliveries === 3 && farm.fert === 5 && farm.express === 0'), true);
    assert.equal(run('farm.stock[1] === 4 && farm.stock[0] === 1 && farm.stock[6] === 0 && farm.stock[3] === 4'), true);
    assert.equal(run('!farm.waybill && !farm.hold && farm.pinned == null && !undo.length'), true);
    assert.equal(run('shipment(now).coins === 42 && !shipment(now).express && visitedPorts().size === 1'), true);
    assert.equal(run('dispatchPacking(loaded, offer, now)'), false);
    assert.equal(run('farm.coins'), 317);
});

test('配货推荐比较直售差额，保护未选委托、码头留货与扩地原料，叠加多张顺风车', () => {
    const {run} = simulation(new Date(2026, 11, 12, 14).getTime());
    run('const now = farmNow(); farm.stock[0] = 6; farm.stock[1] = 6; farm.pinned = 1');
    run('const plan = (...keys) => ({...packingDraft(now), keys}); const quote = (...keys) => packingQuote(plan(...keys), now)');
    assert.equal(run('quote("d0").gaps.join()'), '1,1');
    assert.equal(run('quote("v1","build0").gaps.join()'), '1,1');
    assert.equal(run('quote("v0","build0").ready'), true);
    run('farm.hold = {day: 20261212, tier: 0}; farm.stock[8] = 4; farm.stock[6] = 4');
    assert.equal(run('quote("v1").gaps.join()'), '1,1');
    assert.equal(run('packingQuote({day: 20261212, tier: 1, keys: ["d1"]}, now).ready'), false);
    run('farm.hold = null; farm.pinned = null; farm.stock[8] = 0; farm.stock[1] = 9');
    assert.equal(run('suggestPacking(plan("flour", "feed"), now).keys.join()'), 'feed,flour,v0,v1');
    run('farm.express = 2; farm.stock[8] = 2; const best = suggestPacking(plan("feed"), now)');
    assert.equal(run('best.keys.join()'), 'feed,v0,v1,d1');
    run('const offer = packingQuote(best, now); const original = farm.coins');
    assert.equal(run('dispatchPacking(best, offer, now)'), true);
    assert.equal(run('farm.coins === original + offer.coins && !farm.express && shipment(now).express'), true);
    assert.equal(run('farm.stock[1] === 5 && !farm.stock[8] && farm.stock[6] === 1'), true);
});

test('配货不接受重复勾选、重复发船、换单、过期报价或库存变动，午夜保留村民单和自用选择', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 23, 59).getTime());
    run('farm.stock.fill(10); const draft = {...packingDraft(farmNow()), keys: ["v1", "d0", "feed"]}');
    run('const q = packingQuote(draft, farmNow()); farm.waybill = draft');
    assert.equal(run('q.ready'), true);
    for (const keys of [['v1', 'v1'], ['d0', 'd1'], ['v0', 'v7'], []]) {
        assert.equal(run('packingQuote({...draft, keys:' + JSON.stringify(keys) + '}, farmNow()).ready'), false);
    }
    const unchanged = () => {
        const before = run('JSON.stringify(farm)');
        assert.equal(run('dispatchPacking(draft, q, farmNow())'), false);
        assert.equal(run('JSON.stringify(farm)'), before);
    };
    run('const snapshot = JSON.stringify(farm); farm.stock[1]--');
    unchanged();
    run('farm = JSON.parse(snapshot); farm.orders[1] = 7');
    unchanged();
    run('farm = JSON.parse(snapshot); sendCargo(draft.day, 0, false, farmNow())');
    unchanged();
    run('farm = JSON.parse(snapshot); farm.express = 1');
    unchanged();
    run('farm = JSON.parse(snapshot)');
    wait(2);
    unchanged();
    assert.equal(run('packingDraft(farmNow()).keys.join()'), 'v1,feed');
    run('takeOrder(1)');
    assert.equal(run('packingDraft(farmNow()).keys.join()'), 'feed');
});

test('按单收货先算留粮，分批取货，不连收同田的其他作物或额外成品', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 10).getTime());
    run('farm.beds = emptyBeds(); farm.beds[0].plots = [82,83,84]; farm.orders = [1,5,7]');
    run('farm.stock[1] = 8; farm.stock[2] = 4; farm.stock[6] = 1; farm.coop = farmNow() - 20 * MIN');
    run('enqueue(0, farmNow()); enqueue(2, farmNow()); enqueue(0, farmNow())');
    run('const draft = {...packingDraft(farmNow()), keys: ["v1","v5","v7","flour"]}; farm.waybill = draft');
    run('const refresh = () => packingQuote(draft, farmNow()); const plan = () => pickupPlan(refresh(), farmNow())');
    run('const take = () => runPickup(draft,refresh(),plan(),"take",farmNow()); const original = JSON.stringify(farm)');
    assert.equal(run('plan().finish - farmNow()'), 12 * 60000);
    assert.equal(run('plan().stops.filter(row => row.id === 1).length'), 2);
    assert.equal(run('pickupTraining(plan(), farmNow(), 5)'), null);
    assert.equal(run('pickupTraining(plan(), farmNow(), 8).enough'), false);
    assert.equal(run('pickupTraining(plan(), farmNow(), 15).enough'), true);
    assert.equal(run('original === JSON.stringify(farm)'), true);
    assert.equal(run('take()'), true);
    assert.equal(run('farm.stock[1] === 6 && farm.stock[13] === 2 && farm.stock[8] === 0'), true);
    assert.equal(run('fields.filter(n => item(n)?.id === 1).length'), 7);
    assert.equal(run('take()'), false);
    assert.equal(run('farm = JSON.parse(undo.pop()); JSON.stringify(farm) === original'), true);
    wait(18);
    assert.equal(run('take()'), true);
    assert.equal(run('farm.jobs.length === 1 && farm.jobs[0].i === 0 && farm.jobs[0].done <= farmNow()'), true);
    assert.equal(run('farm.stock[8] === 1 && farm.stock[10] === 1 && farm.stock[6] === 3 && !farm.coop'), true);
    assert.equal(run('farm.deliveries === 0 && farm.coins === 108 && refresh().ready'), true);
    assert.equal(run('dispatchPacking(draft,refresh(),farmNow())'), true);
    assert.equal(run('farm.stock[1] === 2 && farm.stock[13] === 1 && farm.stock[6] === 1'), true);
});

test('按单收货只浇需要的田块，保留番茄留根、堆肥增产、蜂蜜和放养副产物', () => {
    // 本场景需在同一天内连续经营四小时，跨日失效另有用例。
    const {run, wait} = simulation(new Date(2026, 11, 12, 9).getTime());
    run('farm.beds = emptyBeds(); farm.orders = [0,2,3]; farm.stock.fill(0); farm.cells = {122:{b:1}}');
    run('const plant = (n,id,rich) => farm.cells[n]={crop:true,id,rich,at:null,time:minutes[id]*MIN}');
    run('plant(82,2,true); plant(83,2,false); plant(84,2,false); plant(85,1,false); plant(88,3,true)');
    run('plant(101,0,true); plant(102,0,false); farm.nectar = 4; farm.coop = {done:farmNow(),eggs:6,compost:2}');
    run('const d = {...packingDraft(farmNow()), keys: ["v0","v2","v3"]}; const quote = () => packingQuote(d,farmNow())');
    run('const route = () => pickupPlan(quote(),farmNow()); const act = op => runPickup(d,quote(),route(),op,farmNow())');
    assert.equal(run('route().dry.length'), 5);
    assert.equal(run('route().finish'), null);
    assert.equal(run('act("water")'), true);
    assert.equal(run('item(84).at == null && item(85).at == null && route().dry.length === 0'), true);
    assert.equal(run('route().finish - farmNow()'), 120 * 60000);
    wait(240);
    assert.equal(run('pickupLoad(route()).goods.join()'), '0,3,2,3,3,2,6,6,7,1');
    assert.equal(run('pickupLoad(route()).compost'), 2);
    assert.equal(run('act("take")'), true);
    assert.equal(run('farm.stock[7] === 1 && farm.nectar === 0 && farm.fert === 4 && quote().ready'), true);
    assert.equal(run('item(82).round === 1 && item(83).round === 1 && !item(84).round'), true);
});

test('按单收货不重复计算下一茬，跨日港单和刚成熟的货都须重新确认', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 23, 55).getTime());
    run('farm.beds = emptyBeds(); farm.cells = {}; farm.stock.fill(0); farm.orders = [7,5,3]');
    run('farm.cells[82]={id:1,crop:true,at:farmNow(),time:6*MIN}; farm.cells[83]={id:0,crop:true,at:farmNow(),time:MIN}');
    run('farm.cells[84]={id:2,crop:true,at:farmNow(),time:MIN}; farm.cells[125]={b:2,at:farmNow()-180*MIN}');
    run('const d = {...packingDraft(farmNow()), keys:["v3","d0","v7"]}; const q = packingQuote(d,farmNow())');
    run('const view = pickupPlan(q, farmNow()); const old = JSON.stringify(farm)');
    assert.equal(run('view.late'), true);
    assert.equal(run('view.missing.join()'), '0,2,1,2,2,2,10,1');
    assert.equal(run('pickupTraining(view,farmNow(),5)'), null);
    wait(2);
    assert.equal(run('runPickup(d,q,view,"take",farmNow())'), false);
    run('const fresh = pickupPlan(q,farmNow())');
    wait(3);
    assert.equal(run('runPickup(d,q,fresh,"take",farmNow())'), false);
    assert.equal(run('old === JSON.stringify(farm) && !undo.length'), true);
});

test('按单收货能单挑成熟作物，其他格子和已出炉的货留在原地', () => {
    const {run} = simulation();
    run('farm.beds = emptyBeds(); farm.orders = [1,2,5]; farm.jobs = [{i:0,done:farmNow()}]');
    run('const draft = {...packingDraft(farmNow()),keys:["v1","v2","v5"]}');
    run('const quote = packingQuote(draft,farmNow()); const plan = pickupPlan(quote,farmNow())');
    assert.equal(run('pickupLoad(plan, 1).goods.join()'), '1,1');
    assert.equal(run('runPickup(draft, quote, plan, "take", farmNow(), 9)'), false);
    assert.equal(run('runPickup(draft, quote, plan, "take", farmNow(), 1)'), true);
    assert.equal(run('farm.stock[1]===4 && farm.stock[3]===0 && farm.jobs.length===1 && nest(farmNow()).ready'), true);
    assert.equal(run('runPickup(draft, quote, plan, "take", farmNow(), 1)'), false);
    assert.equal(run('undo.length'), 1);
});

test('训练出发仅带回岛位置，不改当前进度或记录任何题目信息', () => {
    const {run} = simulation();
    run('const out = []; window.parent.postMessage = message => out.push(message); const old = JSON.stringify(farm)');
    run('goStudy("rush","pickup")');
    assert.equal(run('out.map(message=>message.wheatbay).join()'), 'save,rush');
    assert.equal(run('JSON.stringify(JSON.parse(out[0].save).visit)'), '{"place":"pickup","kind":"rush"}');
    assert.equal(run('JSON.stringify(farm)'), run('old'));
    assert.equal(run('out[1].save'), undefined);
    run('const activeBed = 2; goStudy("calc","bed")');
    assert.equal(run('JSON.parse(out[2].save).visit.bed'), 2);
});

function sowingExample(time = new Date(2026, 11, 12, 10).getTime()) {
    const world = simulation(time);
    const {run} = world;
    run('farm.beds = emptyBeds(); farm.cells = {}; farm.stock.fill(0); farm.stock[6] = 1');
    run('const d = {...packingDraft(farmNow()), keys:["v0","v1","v2","d0","feed"]}; farm.waybill = d');
    run('const quote = () => packingQuote(d, farmNow()); const plan = () => pickupPlan(quote(), farmNow())');
    run('const opts = saved => sowingChoices(plan(), saved); const trial = o => sowingPlan(plan(), o, farmNow())');
    run('const plant = (o, batch) => commitSowing(d, quote(), plan(), o, batch, farmNow())');
    return world;
}

test('按单补种合计留粮和码头需求，兼顾轮作、温室与花蜜，收齐后仍由玩家送出', () => {
    const {run, wait} = sowingExample();
    run('farm.cells[99] = {b:8}; farm.cells[122] = {b:1}; farm.history[82] = 1');
    run('const plain = opts(); const rich = opts({enrich:true}); const original = JSON.stringify(farm)');
    assert.equal(run('seedNeeds(plan()).join()'), '0,4,1,8,3,2');
    assert.equal(run('trial(plain).cost'), 44);
    run('const preview = trial(rich)');
    assert.equal(run('preview.seeds.length === 12 && preview.cost === 33 && preview.feed.length === 2'), true);
    assert.equal(run('preview.seeds[0].n === 82 && preview.seeds[0].rotate && preview.seeds[0].auto'), true);
    assert.equal(run('preview.seeds[0].time'), 76.5 * 60000);
    assert.equal(run('trial(opts({anchor:120,ids:[3]})).seeds.every(seed=>seed.nectar)'), true);
    assert.equal(run('original === JSON.stringify(farm) && !undo.length'), true);
    wait(1);
    assert.equal(run('plant(rich,preview)'), true);
    assert.equal(run('item(82).at'), run('farmNow()'));
    assert.equal(run('farm.coins === 75 && !farm.fert && !plan().dry.length && !plan().missing.length'), true);
    assert.equal(run('plant(rich,preview)'), false);
    assert.equal(run('farm = JSON.parse(undo.pop()); JSON.stringify(farm) === original'), true);
    run('plant(rich, preview)');
    wait(5);
    assert.equal(run('runPickup(d,quote(),plan(),"take",farmNow())'), true);
    assert.equal(run('farm.stock[0] === 4 && farm.stock[1] === 0 && !farm.deliveries'), true);
    wait(72);
    assert.equal(run('runPickup(d,quote(),plan(),"take",farmNow())'), true);
    assert.equal(run('quote().ready && !shipment(farmNow())'), true);
    assert.equal(run('dispatchPacking(d,quote(),farmNow())'), true);
    assert.equal(run('farm.stock[1] === 1 && farm.deliveries === 3'), true);
});

test('按单补种优先照料已有幼苗，待浇水的同茬只计一次，不用题库也能开工', () => {
    const {run} = sowingExample();
    run('d.keys = ["v1"]; farm.cells[82] = {id:1,crop:true,at:null,time:25*MIN}');
    run('farm.cells[83] = {id:1,crop:true,at:farmNow()-MIN,time:25*MIN}');
    run('farm.cells[84] = {id:0,crop:true,at:null,time:5*MIN}; farm.coins = 0');
    run('const options = opts({enrich:true}); const batch = trial(options)');
    assert.equal(run('batch.feed.length === 2 && !batch.seeds.length && batch.waterPlots.join()==="82"'), true);
    assert.equal(run('sowingFinish(plan(),batch,1,farmNow()) - farmNow()'), 25 * 60000);
    assert.equal(run('plant(options,batch)'), true);
    assert.equal(run('!farm.fert && !farm.coins && item(82).rich && item(83).rich && item(84).at===null'), true);
    assert.equal(run('plan().finish - farmNow()'), 25 * 60000);
    assert.equal(run('farm.mail.length + farm.claimed.length'), 0);
});

test('按单补种保护草图、建筑与田旗，允许借空地，缺钱时只种预览中的一批', () => {
    const {run} = sowingExample();
    run('d.keys = ["v1"]; fields.filter(canUse).forEach(n=>farm.cells[n]={b:3})');
    run('delete farm.cells[82]; delete farm.cells[83]; delete farm.cells[84]; farm.beds[2].plots=[83,84]');
    run('farm.gardenDraft={82:{b:11,style:1}}; farm.coins=4; const old=JSON.stringify(farm)');
    assert.equal(run('opts({anchor:83}).anchor'), null);
    assert.equal(run('trial(opts()).seeds.length'), 0);
    assert.equal(run('plant(opts(),trial(opts()))'), false);
    assert.equal(run('old === JSON.stringify(farm)'), true);
    run('const options = opts({borrow:true,anchor:84}); const batch = trial(options)');
    assert.equal(run('batch.seeds.length===1 && batch.seeds[0].n===84 && batch.cost===3 && batch.missing.join()==="1,3"'), true);
    assert.equal(run('plant(options,batch)'), true);
    assert.equal(run('!item(82) && !item(83) && item(84).id===1 && item(85).b===3 && farm.coins===1'), true);
    assert.equal(run('farm.beds[2].plots.join()==="83,84" && !canUse(148)'), true);
    assert.equal(run('plan().missing.join()'), '1,3');
});

test('按单补种不接受旧的施肥时机、被占用的地块、超预算或过期码头货单', () => {
    const {run, wait} = sowingExample(new Date(2026, 11, 12, 23, 56).getTime());
    run('farm.cells[82] = {id:3,crop:true,at:farmNow(),time:MIN}; const options = opts({enrich:true})');
    run('const batch = trial(options); const q = quote(); const p = plan(); const old = JSON.stringify(farm)');
    const reject = () => {
        const before = run('JSON.stringify(farm)');
        assert.equal(run('commitSowing(d,q,p,options,batch,farmNow())'), false);
        assert.equal(run('JSON.stringify(farm)'), before);
        assert.equal(run('undo.length'), 0);
    };
    run('farm.cells[batch.seeds[0].n] = {b:1}');
    reject();
    run('farm=JSON.parse(old); farm.coins=1');
    reject();
    run('farm=JSON.parse(old)');
    wait(1);
    reject();
    assert.equal(run('trial(options).feed.some(row=>row.n===82)'), false);
    wait(3);
    assert.equal(run('plant(options,trial(options))'), false);
    assert.equal(run('old === JSON.stringify(farm)'), true);
});

test('再种一茬只记本次腾空的地块，避开田旗、草图、果树和还会结果的番茄', () => {
    const {run, wait} = simulation();
    run('farm.beds = emptyBeds(); farm.beds[1].plots = [83]; farm.gardenDraft = {84:{b:4,style:0,turn:0}}');
    wait(15);
    run('[82,83,84,117,125].forEach(gather); rememberHarvest([82,83,84,117,125,82,144])');
    assert.equal(run('stubble.join()'), '82');
    assert.equal(run('item(117).round === 1 && item(125).b === 2'), true);
    run('gather(98); rememberHarvest([98,82]); const preview = nextSowing(stubble,0)');
    assert.equal(run('preview.cost===2 && preview.rotating===2 && preview.duration===4.25*MIN'), true);
    assert.equal(run('farm.coins===108 && !item(82) && !item(98)'), true);
    run('const original = JSON.stringify(farm); const row=sowAgain(preview,farmNow())');
    assert.equal(run('row.plots.join()'), '82,98');
    assert.equal(run('farm.coins===106 && item(82).at===farmNow() && item(98).at===farmNow()'), true);
    assert.equal(run('sowAgain(preview,farmNow())'), null);
    assert.equal(run('undo.length'), 1);
    assert.equal(run('farm=JSON.parse(undo.pop()); JSON.stringify(farm)===original'), true);
});

test('再种一茬确认前钱不够、地块被占或温室搬迁，均不扣款、不改位置', () => {
    const {run} = simulation();
    run('farm.beds=emptyBeds(); gather(82); gather(83); const q = nextSowing([82,83],5); farm.coins=31');
    for (const setup of ['','farm.coins=32; farm.cells[82]={b:4}','delete farm.cells[82]; farm.cells[98]={b:8}']) {
        run(setup);
        const original=run('JSON.stringify(farm)');
        assert.equal(run('sowAgain(q,farmNow())'), null);
        assert.equal(run('JSON.stringify(farm)'), original);
        assert.equal(run('undo.length'), 0);
    }
    assert.equal(run('nextSowing([82],42)'), null);
    assert.equal(run('sowAgain(nextSowing([],1),farmNow())'), null);
    assert.equal(run('nextSowing([82,83],5).duration'), 480 * 0.85 * 0.75 * 60000);
});

test('田边练习按设备时间分批收取，真实交卷只带回信件，成熟前后都不替玩家采收', () => {
    const {run, wait} = simulation(new Date(2026,11,12,23,57).getTime());
    run('farm.beds=emptyBeds(); desk={calcMinutes:5,rushMinutes:15}; gather(82); gather(84)');
    run('farm.cells[98]={b:8}; const q=nextSowing([82,84],0); sowAgain(q,farmNow())');
    run('const check=()=>rowProgress(farm.nextCrop,farmNow()); const output=[]; window.parent.postMessage=m=>output.push(m)');
    assert.equal(run('check().kind'), 'calc');
    run('goStudy("calc","row"); farm=JSON.parse(output[0].save); const visit=farm.visit; delete farm.visit');
    assert.equal(run('JSON.stringify(visit)'), '{"place":"row","kind":"calc"}');
    assert.equal(run('output[1].wheatbay'), 'calc');
    wait(3.2);
    run('farm.mail.push("2026-12-13/calc"); returnToFarm(visit); collectPost("2026-12-13/calc",false)');
    assert.equal(run('check().ready.join()'), '82');
    assert.equal(run('farm.stock[0]===1 && farm.fert===4 && farm.nextCrop.kind==="calc"'), true);
    run('gather(82); save(); tool="s0"; fieldAction(82); water(82)');
    wait(24 * 60);
    assert.equal(run('check().ready.join()'), '84');
    run('gather(84); save()');
    assert.equal(run('!farm.nextCrop && finished(item(82)) && farm.stock[0]===3'), true);
});

test('田边练习只在时间合适时出现，不练习也能离线收成', () => {
    const {run, wait} = simulation();
    run('farm.beds=emptyBeds(); desk={calcMinutes:5,rushMinutes:15}; gather(88)');
    run('const check=()=>rowProgress(farm.nextCrop,farmNow()); sowAgain(nextSowing([88],1),farmNow())');
    assert.equal(run('check().kind'), 'rush');
    run('desk.rushMinutes=10');
    assert.equal(run('check().kind'), undefined);
    wait(22);
    run('gather(88); sowAgain(nextSowing([88],5),farmNow())');
    assert.equal(run('check().kind'), undefined);
    wait(480);
    assert.equal(run('check().ready.join()'), '88');
    assert.equal(run('gather(88); !farm.mail.length && farm.stock[5]===1'), true);
});

test('灯塔花台独立报价，选用建材箱只抵一次，撤销后恢复空台图纸和院子', () => {
    const {run} = simulation();
    run('storeGarden(drawStroke({}, [130], 5, 2, 0)); farm.timber = 1; const original = JSON.stringify(farm)');
    assert.equal(run('deckPatterns.map((_, i) => gardenQuote(deckPattern(i), false, true).due).join()'), '106,176,225,88');
    assert.equal(run('buildGarden(deckPattern(1), true, true)'), false);
    assert.equal(run('JSON.stringify(farm) === original && !undo.length'), true);
    run('storeGarden({}, true); farm = JSON.parse(JSON.stringify(farm))');
    assert.equal(run('buildGarden(restoreGarden(true).draft, true, true)'), true);
    assert.equal(run('farm.coins === 60 && !farm.timber && !!farm.deck && !farm.deckDraft'), true);
    assert.equal(run('gardenQuote(deckPattern(0), false, true).due'), 18);
    assert.equal(run('buildGarden({}, false, true)'), false);
    run('farm = JSON.parse(undo.pop())');
    assert.equal(run('!farm.deck && farm.coins === 108 && farm.timber === 1 && farm.gardenDraft[130].b === 5'), true);
    assert.equal(run('JSON.stringify(farm.deckDraft)'), '{}');
});

test('花台二十格与田地分开，不可播种或引水，花廊不跨边，长椅可单独搬回田边', () => {
    const {run} = simulation();
    assert.equal(run('deckTiles.length === 20 && deckTiles.every(n => !canUse(n) && deckHit(...coords(n)) === n)'), true);
    assert.equal(run('deckHit(deckX + 5, deckZ)'), -1);
    assert.equal(run("tool = 'b5'; fieldAction(256)"), false);
    run('buildGarden({}, false, true); const original = JSON.stringify(farm)');
    assert.equal(run("['s0', 'water', 'b0', 'b2', 'b9', 'b10'].some(t => {tool = t; return fieldAction(256)})"), false);
    assert.equal(run("moveFrom = 125; tool = 'move'; fieldAction(256)"), false);
    assert.equal(run("const walk = n => drawStroke({}, [n], 'walk', 1, 0, true); Object.keys(walk(260)).length"), 0);
    assert.equal(run('Object.keys(walk(257)).length'), 3);
    assert.equal(run('gardenQuote(walk(257), false)'), null);
    assert.equal(run('JSON.stringify(farm) === original'), true);
    assert.equal(run('buildGarden(deckPattern(0), false, true)'), true);
    assert.equal(run("moveFrom = 290; tool = 'move'; fieldAction(140) && !item(290) && item(140).b === benchId"), true);
    assert.equal(run("moveFrom = 140; tool = 'move'; fieldAction(290) && !item(140) && item(290).b === benchId"), true);
    assert.equal(run('farm.coins'), 2);
});

test('庭院搬家保留选留物件、原有主路、占用的花台和另一张草图，撤销时整组复原', () => {
    const {run} = simulation();
    run("farm.coins = 200; buildGarden(drawStroke({}, [140], 'walk', 2, 0), false)");
    run('farm.cells[123] = {b:5}; storeGarden(drawStroke({}, [123], 4, 1, 1))');
    run('const original = JSON.stringify(farm); const plan = deckTransfer(89, [139])');
    assert.equal(run('Object.values(plan).map(c => c.from).join()'), '140,141');
    assert.equal(run('garden = {deck:true, draft:plan}; !gardenCell(140) && gardenCell(308).b === benchId'), true);
    assert.equal(run('garden.compare = true; gardenCell(140).b === archId && !gardenCell(308)'), true);
    assert.equal(run('garden = null; JSON.stringify(farm) === original'), true);
    run('storeGarden(plan, true); farm = JSON.parse(JSON.stringify(farm))');
    assert.equal(run('buildGarden(restoreGarden(true).draft, false, true)'), true);
    assert.equal(run('farm.coins'), 200 - 58 - 88);
    assert.equal(run('!item(140) && !item(141) && item(308).style === 2 && item(307).b === archId'), true);
    assert.equal(run('item(123).b === 5 && farm.gardenDraft[123].b === 4 && item(139).b === 6 && item(138).b === 3'), true);
    assert.equal(run('Object.keys(deckTransfer(88)).length'), 0);
    run('farm = JSON.parse(undo.pop())');
    assert.equal(run('!farm.deck && !item(307) && item(140).b === archId && restoreGarden(true).draft[308].from === 141'), true);
    assert.equal(run('farm.coins'), 142);
});

test('花台搬迁按来源去重，重涂不再次收钱，来源被改建或拆除后不能沿用旧图', () => {
    const {run} = simulation();
    run("farm.coins = 300; buildGarden(drawStroke({}, [140], 'walk', 1, 0), false)");
    run('const plan = deckTransfer(transferOrigin()); const bench = +Object.keys(plan).find(n => plan[n].from === 141)');
    assert.equal(run('gardenQuote({...plan, 256:plan[bench]}, false, true)'), null);
    run('const turned = drawStroke(plan, [bench], benchId, 2, 1, true); storeGarden(turned, true)');
    assert.equal(run('gardenQuote(turned, false, true).due'), 88);
    assert.equal(run('turned[bench].from === 141 && turned[bench].turn === 1'), true);
    run('farm.cells[141].at++; delete farm.cells[139]; const original = JSON.stringify(farm)');
    assert.equal(run('buildGarden(turned, false, true)'), false);
    assert.equal(run('JSON.stringify(farm) === original'), true);
    assert.equal(run('restoreGarden(true).blocked'), 2);
    assert.equal(run('Object.values(restoreGarden(true).draft)[0].from'), 140);
});

test('再次打开花台搬家记得选区、留下的灯和已调整的椅子，保护手画的新花丛', () => {
    const {run} = simulation();
    run("buildGarden(drawStroke({}, [140], 'walk', 1, 0), false)");
    run('const moved = deckTransfer(89, [139]); const changed = drawStroke(moved, [308], benchId, 2, 1, true)');
    run('const sketch = drawStroke(changed, [256], 5, 0, 0, true); storeGarden(sketch, true)');
    run('const {origin, skipped, fixed, revised} = transferSelection(restoreGarden(true).draft)');
    assert.equal(run('origin'), 89);
    assert.equal(run('skipped.join()'), '139');
    assert.equal(run('fixed[256].b'), 5);
    assert.equal(run('JSON.stringify({...fixed, ...deckTransfer(origin, skipped, fixed, revised)})'), run('JSON.stringify(sketch)'));
    assert.equal(run('deckTransfer(origin, [], {308:fixed[256]})[308]'), undefined);
    assert.equal(run('Object.keys(transferSelection(deckPattern(0)).fixed).length'), 0);
});

test('车站留票跨日保留，单独送货、发船和合单都只消耗取出的票，新信不改变原先的留票', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 23, 55).getTime());
    run('farm.stock.fill(20); farm.mail.push("2026-12-12/rush"); collectPost(farm.mail[0], false)');
    assert.equal(run('adjustTickets(1)'), true);
    assert.equal(run('adjustTickets(1) || adjustTickets(-2) || adjustTickets(0.5)'), false);
    run('farm = JSON.parse(JSON.stringify(farm))');
    wait(10);
    assert.equal(run('availableTickets()'), 0);
    run('const t = farmNow(); const saved = JSON.stringify(farm)');
    assert.equal(run('sendCargo(today(t), 0, true, t) || takeOrder(1, true)'), false);
    assert.equal(run('JSON.stringify(farm) === saved'), true);
    assert.equal(run('orderValue(sheets[1][1])'), 44);
    assert.equal(run('takeOrder(1); farm.coins'), 152);
    assert.equal(run('heldTickets() === 1 && farm.express === 1 && !farm.lastRide'), true);
    run('const draft = {...packingDraft(t), keys: ["v2","d0"]}; const q = packingQuote(draft, t)');
    assert.equal(run('q.stops.every(r => !r.bonus)'), true);
    run('farm.mail.push("2026-12-13/rush"); collectPost(farm.mail[1], false); collectPost(farm.mail[1], false)');
    assert.equal(run('availableTickets() === 1 && heldTickets() === 1'), true);
    assert.equal(run('dispatchPacking(draft, q, t)'), false);
    assert.equal(run('dispatchPacking(draft, packingQuote(draft, t), t)'), true);
    assert.equal(run('farm.lastRide.routes.length === 1 && farm.express === 1 && !availableTickets()'), true);
    assert.equal(run('adjustTickets(-1) && takeOrder(0)'), true);
    assert.equal(run('farm.lastRide.routes[0].bonus'), 19);
    assert.equal(run('farm.express === 0 && !farm.ticketHold && !adjustTickets(-1)'), true);
});

test('顺风车回执只记录真实加价，用两张留一张，留票后旧报价不能直接发货', () => {
    const {run} = simulation(new Date(2026, 11, 12, 19).getTime());
    run('farm.stock.fill(10); farm.express = 3; const t = farmNow()');
    run('const draft = {day:today(t), keys:["v0","v1","v2","d1"], tier:1}; const old = packingQuote(draft,t)');
    run('adjustTickets(1); const before = JSON.stringify(farm); const q = packingQuote(draft,t)');
    assert.equal(run('dispatchPacking(draft, old, t)'), false);
    assert.equal(run('JSON.stringify(farm) === before'), true);
    assert.equal(run('q.stops.map(row=>row.bonus).join()'), '0,0,29,48');
    assert.equal(run('dispatchPacking(draft, q, t)'), true);
    assert.equal(run('farm.lastRide.routes.map(row=>row.bonus).join()'), '29,48');
    assert.equal(run('shipment(t).bonus === 48 && farm.lastRide.at === t && farm.coins === 108 + q.coins'), true);
    assert.equal(run('dispatchPacking(draft, q, t)'), false);
    assert.equal(run('farm.express === 1 && heldTickets() === 1'), true);
    assert.equal(run('takeOrder(0); farm.lastRide.routes.length'), 2);
});

test('车站取货沿用配货桌的自用选择，练习按现实完工时间推荐，不能抢占其他已选单', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 18).getTime());
    run('farm.beds = emptyBeds(); farm.waybill = {...packingDraft(farmNow()), keys:["feed"]}');
    run('for (const n of [85,86,101,102]) item(n).at = farmNow()');
    run('const before = JSON.stringify(farm); const trips = () => stationTrips(farmNow()).offers');
    run('const stop = key => trips().find(row => row.key === key)');
    assert.equal(run('stop("v1").collect.draft.keys.join()'), 'feed,v1');
    assert.equal(run('stop("v0").collect.at - farmNow()'), 5 * 60000);
    assert.equal(run('onReturnTrip(trips(),farmNow(),4)'), undefined);
    assert.equal(run('onReturnTrip(trips(),farmNow(),5).key'), 'd0');
    wait(6);
    assert.equal(run('onReturnTrip(trips(),farmNow(),15)'), undefined);
    assert.equal(run('JSON.stringify(farm) === before'), true);
    run('farm.waybill.keys.push("v0")');
    assert.equal(run('stop("v1").collect'), undefined);
    assert.equal(run('stop("v0").collect.draft.keys.sort().join()'), 'feed,v0');
    run('farm.waybill.keys.pop(); farm.hold = {day:today(farmNow()), tier:1}');
    assert.equal(run('stop("d0").collect'), undefined);
});

test('车站不推荐会错过换港的练习，速算采用开题时报价，未归档的速算不发车票', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 23, 57).getTime());
    run('farm.beds = emptyBeds(); for (const n of [85,86,101,102]) item(n).at = farmNow() - 3*MIN');
    run('const list = stationTrips(farmNow()).offers');
    assert.equal(run('onReturnTrip(list,farmNow(),2).key'), 'd0');
    assert.equal(run('onReturnTrip(list,farmNow(),15).key'), 'v0');
    run('farm.stock[8] = 2; farm.stock[6] = 2; farm.stock[3] = 2');
    run('const quiz = rideQuestions(farmNow()); const original = JSON.stringify(farm)');
    wait(5);
    assert.equal(run('quiz.map(task=>task[1]).join()'), '143,19,106');
    assert.equal(run('JSON.stringify(farm) === original && !farm.express'), true);
});

test('谷仓分麦按两台磨坊实际开工时间预排，收蛋再喂，离线取货只取现货一次', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 9, 30).getTime());
    assert.equal(run('const t = farmNow(); const starter = grainPlan(grainChoice(t), t); starter.wheat'), 3);
    assert.equal(run('starter.collect'), 2);
    assert.equal(run('farm.stock[1] = 12; const draft = grainPlan({bags:3, meal:0}, t); farm.jobs.length'), 0);
    assert.equal(run('draft.milling.map(job => (job.done - t) / MIN).join()'), '8,8,16');
    wait(0.5);
    assert.equal(run('startGrain(draft, farmNow())'), true);
    assert.equal(run('startGrain(draft, farmNow())'), false);
    assert.equal(run('[farm.jobs.length, farm.stock[1], farm.stock[6], farm.stock[8]].join()'), '3,5,3,0');
    assert.equal(run('grainPlan({bags:0, meal:0}, farmNow())'), null);
    assert.equal(run('grainPlan({bags:4, meal:-1}, farmNow())'), null);
    assert.equal(run('grainPlan({bags:-1, meal:-1}, farmNow())'), null);
    assert.equal(run('const first = grainOutput(farmNow()); grainLesson(first, farmNow(), 5, false)'), null);
    assert.equal(run('grainLesson(first, farmNow(), 15, false).flour'), 2);
    assert.equal(run('grainLesson(first, farmNow(), 30, false).eggs'), 2);
    wait(7.99);
    assert.equal(run('grainOutput(farmNow()).ready'), 0);
    wait(0.01);
    assert.equal(run('const ready = grainOutput(farmNow()); takeGrain(ready, farmNow())'), true);
    assert.equal(run('takeGrain(ready, farmNow())'), false);
    assert.equal(run('[farm.stock[8], farm.jobs.length, farm.coop.eggs].join()'), '2,1,2');
    run('farm.stock[2] = 2; enqueue(2, farmNow())');
    wait(1440);
    assert.equal(run('takeGrain(grainOutput(farmNow()), farmNow())'), true);
    assert.equal(run('[farm.stock[8], farm.stock[6], farm.coop, farm.jobs[0].i, farm.stock[10]].join()'), '3,5,0,2,0');
});

test('分麦按配货与建造留货，缺麦只收够用的田块，旧计划不能多扣', () => {
    const {run} = simulation();
    run("const t = farmNow(); farm.beds = emptyBeds(); farm.pinned = 1; farm.waybill = {day: today(t), keys:['v1', 'build0', 'feed']}");
    assert.equal(run('grainDemand(t).reserve[1]'), 8);
    assert.equal(run('const draft = grainPlan({bags:1, meal:-1}, t); draft.short[0].join()'), '1,7');
    assert.equal(run('startGrain(draft, t)'), false);
    assert.equal(run('const target = grainHarvest(draft,t); target.plots.length'), 7);
    run('farm.cells[82].rich = true');
    assert.equal(run('gatherGrain(draft, target, t)'), false);
    assert.equal(run('const rich = grainHarvest(draft,t); rich.plots.length'), 6);
    assert.equal(run('gatherGrain(draft, rich, t)'), true);
    assert.equal(run('gatherGrain(draft, rich, t)'), false);
    assert.equal(run('farm.stock[1]'), 10);
    run("const plan = grainPlan(draft, t); farm.waybill.keys.push('flour')");
    assert.equal(run('startGrain(plan, t)'), false);
    assert.equal(run('farm.stock[1]'), 10);
    assert.equal(run('farm.waybill.keys.pop(); startGrain(plan, t)'), true);
    assert.equal(run('farm.stock[1]'), 8);
});

test('谷仓放养计入果树和堆肥，保护配货原料，跨日不推荐赶船练习', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 23, 55).getTime());
    run('const t = farmNow(); const request = {bags: 1, meal: 1}');
    assert.equal(run('grainPlan(request, t)'), null);
    run("farm.cells[124] = {b: pastureId}; farm.pinned = 0; farm.hold = {day:today(t),tier:0}");
    assert.equal(run('grainPlan(request, t).short.some(([id]) => id === 0)'), true);
    run('farm.stock[0] = 10; farm.stock[1] = 12');
    assert.equal(run('const plan = grainPlan(request, t); plan.late'), true);
    assert.equal(run('plan.feeding.eggs'), 4);
    assert.equal(run('startGrain(plan, t)'), true);
    assert.equal(run('grainLesson(grainOutput(t), t, 15, true)'), null);
    assert.equal(run('grainLesson(grainOutput(t), t, 15, false).flour'), 1);
    wait(8);
    run('const old = grainOutput(farmNow())');
    wait(112);
    assert.equal(run('takeGrain(old, farmNow())'), false);
    assert.equal(run('takeGrain(grainOutput(farmNow()), farmNow())'), true);
    assert.equal(run('[farm.stock[6],farm.fert,farm.stock[0]].join()'), '7,3,9');
});

test('谷仓为未排产的面包备料，已在磨坊和鸡舍中的产量不再重复分麦', () => {
    const {run} = simulation();
    run("const t = farmNow(); farm.level = 2; farm.orders = [8,5,0]; farm.pinned = 8; farm.stock[1] = 12");
    assert.equal(run('grainChoice(t).bags'), 2);
    run("farm.waybill = {day:today(t), keys:['v5','v0']}; enqueue(0,t)");
    assert.equal(run('grainDemand(t).flour'), 2);
    assert.equal(run('grainDemand(t).eggs'), 1);
    assert.equal(run('startGrain(grainPlan(grainChoice(t),t),t)'), true);
    assert.equal(run('grainDemand(t).eggs + grainDemand(t).flour'), 0);
    run('farm.jobs = []; farm.stock[8] = 2; enqueue(1,t)');
    assert.equal(run('grainDemand(t).flour'), 1);
    assert.equal(run('grainDemand(t).eggs'), 0);
});

test('烘焙坊可在现粉、混合、原麦和合磨间取舍，同一批配货不重复留原料', () => {
    const {run} = simulation();
    run('const t = farmNow(); farm.stock[1] = 4; farm.stock[6] = 3; farm.stock[8] = 2');
    assert.equal(run('bakingPlans(1, t).length'), 0);
    run("farm.level = 2; farm.orders = [8, 5, 0]; farm.pinned = 8; farm.waybill = {day:today(t), keys:['v5']}");
    assert.equal(run('const plans = bakingPlans(1, t); plans.map(p => p.duration).join()'), '18,26,34,26');
    assert.equal(run('plans.map(p => p.ok).join()'), 'false,true,true,true');
    assert.equal(run('preferBaking(plans).method'), 1);
    assert.equal(run('JSON.stringify(plans[0].short)'), '[[8,1]]');
    assert.equal(run('plans[1].need'), 1);
    assert.equal(run('plans[1].margin'), run('price(9) - price(8) - 2 * price(1) - price(6)'));
    assert.equal(run('startBaking(plans[0],t)'), false);
    assert.equal(run('farm.pinned = 0; startBaking(plans[1],t)'), false);
    assert.equal(run('farm.jobs.length + farm.stock[1]'), 4);
    assert.equal(run('farm.pinned = 8; startBaking(plans[1], t+25)'), true);
    assert.equal(run('startBaking(plans[1], t+25)'), false);
    assert.equal(run('[farm.stock[1], farm.stock[6], farm.stock[8], farm.jobs[0].done-t-25].join()'), '2,2,1,1560000');
    assert.equal(run('grainDemand(t).baking || bakingPlans(1,t)[0].need'), 0);
    assert.equal(run('grainDemand(t).flour + grainDemand(t).eggs'), 0);
    assert.equal(run('bakingPlans(4,t).map(p => p.duration).join()'), '40,48');
});

test('双窗合磨按时让出帮手，普通排队和撤单不提前出粉，离线只取一份面包', () => {
    const {run, wait} = simulation(new Date(2026,11,12,23,55,11).getTime());
    run('const t = farmNow(); farm.level = 2; farm.stock[1] = 24; farm.stock[6] = 3; farm.cells = {}; farm.coop = 0');
    assert.equal(run('startBaking(bakingPlans(1,t)[3],t)'), true);
    assert.equal(run('bakingPlans(1,t)[3].blocked'), true);
    assert.equal(run('[freeSlots(t), farm.jobs.length, farm.stock[1], farm.stock[6]].join()'), '4,1,20,2');
    assert.equal(run('bakingStage(farm.jobs[0],t)'), 'together');
    assert.equal(run('grainPlan({bags:5, meal:-1},t)'), null);
    assert.equal(run('nextFarmTick(t + 8 * MIN - 250) - t'), 480000);
    assert.equal(run('workshopQuestions(t)[2][1]'), 42);
    assert.equal(run('startGrain(grainPlan({bags:4,meal:-1},t),t)'), true);
    assert.equal(run('enqueue(0,t)'), false);
    assert.equal(run('cancelPending(0,t)'), false);
    assert.equal(run('cancelPending(1,t)'), true);
    assert.equal(run('[farm.jobs[1].bench,(farm.jobs[1].start-t)/MIN, farm.stock[1]].join()'), '1,8,14');
    run('farm = JSON.parse(JSON.stringify(farm)); restoreWorkshop()');
    wait(8);
    assert.equal(run('bakingStage(farm.jobs[0],farmNow())'), 'oven');
    assert.equal(run('freeSlots(farmNow())'), 2);
    assert.equal(run('grainOutput(farmNow()).ready + farm.stock[8]'), 0);
    assert.equal(run('takeBaking(bakedGoods(),farmNow())'), false);
    wait(1440);
    assert.equal(run('const ready=bakedGoods(); takeBaking(ready, farmNow())'), true);
    assert.equal(run('takeBaking(ready,farmNow())'), false);
    assert.equal(run('[farm.stock[9],farm.stock[8],farm.jobs.length].join()'), '1,0,3');
    assert.equal(run('collectReady(farmNow(),false); farm.stock[9] + farm.stock[8]'), 4);
});

test('烘焙排产遇到换港或窗口被占用重新报价，练习沿用设置且不改变完工时间', () => {
    const {run, wait} = simulation(new Date(2026,11,14,23,33,1).getTime());
    run("const t = farmNow(); farm.level = 2; farm.stock[1] = 8; farm.stock[4] = 1; farm.stock[6] = 3");
    run("farm.waybill = {day:today(t), keys:['d2'], tier:2}; desk = {rushMinutes:15, calcMinutes:5}");
    assert.equal(run('const original=bakingPlans(1,t); original[2].late && !original[3].late'), true);
    assert.equal(run('startBaking(original[3],t+MIN)'), false);
    assert.equal(run('enqueue(0,t); startBaking(original[3],t)'), false);
    assert.equal(run('bakingPlans(1,t)[3].ok'), false);
    assert.equal(run('startBaking(bakingPlans(4,t)[1],t)'), true);
    assert.equal(run('const pie=bakedGoods()[0]; bakingLesson(pie,t,kitchenDemand(t)).left'), 33);
    assert.equal(run('bakingLesson(pie,t+14*MIN,kitchenDemand(t)).kind'), 'calc');
    assert.equal(run('bakingLesson(pie,t+24*MIN,kitchenDemand(t))'), null);
    assert.equal(run('const preview=bakingPlans(1,t)[2]; preview.ok'), true);
    wait(28);
    assert.equal(run('startBaking(preview,farmNow())'), false);
    assert.equal(run('pie.done - t'), 48 * 60000);
    assert.equal(run('takeBaking([pie],farmNow())'), false);
    wait(20);
    assert.equal(run('takeBaking([pie],farmNow()); [farm.stock[12], farm.stock[4], farm.stock[8]].join()'), '1,0,0');
});

test('烘焙按缺口收齐麦子和鸡蛋，产量变化不误收，备料不自动开炉', () => {
    const {run} = simulation();
    run('const now=farmNow(); farm.beds=emptyBeds(); farm.level = 2; farm.stock[1] = 2; farm.stock[6] = 0');
    run('const order=bakingPlans(1,now)[3]; const basket=bakingSupplies(order,now)');
    assert.equal(run('basket.load.stops.length'), 3);
    run('item(basket.load.stops.find(s => s.id === 1).plot).rich = true');
    assert.equal(run('bringIngredients(order,basket,now)'), false);
    assert.equal(run('const fresh=bakingSupplies(order,now); fresh.load.stops.length'), 2);
    assert.equal(run('bringIngredients(order,fresh,now)'), true);
    assert.equal(run('bringIngredients(order,fresh,now)'), false);
    assert.equal(run('[farm.stock[1],farm.stock[6],farm.jobs.length,stubble.length].join()'), '4,2,0,1');
    assert.equal(run('startBaking(order,now)'), false);
    assert.equal(run('startBaking(bakingPlans(1,now)[3],now)'), true);
});

test('烘焙按单取粉只拿所需的两袋，南瓜到点后再取，一次不多收', () => {
    const {run, wait} = simulation();
    run('const now=farmNow(); farm.beds=emptyBeds(); farm.level=2; farm.stock[1]=8; farm.stock[4]=0; farm.stock[6]=3');
    run('startGrain(grainPlan({bags:3,meal:-1},now),now)');
    wait(16);
    assert.equal(run('const loaf=bakingPlans(1,farmNow())[0]; bringIngredients(loaf,bakingSupplies(loaf,farmNow()),farmNow())'), true);
    assert.equal(run('[farm.stock[8],farm.jobs.length,grainOutput(farmNow()).ready].join()'), '2,1,1');
    run('const pie=bakingPlans(4,farmNow())[0]; const before=bakingSupplies(pie,farmNow())');
    assert.equal(run('before.next.id'), 4);
    wait(18);
    assert.equal(run('bringIngredients(pie,before,farmNow())'), false);
    assert.equal(run('bringIngredients(pie,bakingSupplies(pie,farmNow()),farmNow())'), true);
    assert.equal(run('[farm.stock[4],farm.stock[8],farm.jobs.length].join()'), '1,2,1');
});

test('南岸首日开垦捎一根胡萝卜，麦菜各半按真实时钟分批收，保留交卷前的种植图', () => {
    const {run, wait} = simulation(new Date(2026,11,12,9,30).getTime());
    run('farm.beds=emptyBeds(); desk={calcMinutes:5,rushMinutes:15}; const mix=shorePattern("mix",0)');
    run('const quote=()=>shorePlan(mix,false,farmNow()); const plan=quote()');
    assert.equal(run('shorePlots.join()'), '148,149,150,151,152,153,154,155');
    assert.equal(run('[plan.base,plan.cost,plan.left,plan.materials.load.goods].join()'), '85,16,7,0,1');
    assert.equal(run("settleShore(plan,'plant',farmNow())"), false);
    assert.equal(run("settleShore(plan,'bring',farmNow())"), true);
    assert.equal(run("settleShore(plan,'bring',farmNow())"), false);
    assert.equal(run('farm.stock[0]===2 && farm.stock[1]===3 && farm.level===0 && farm.coins===108'), true);
    run('farm.shoreDraft={picks:mix}; const build=quote()');
    assert.equal(run("settleShore(build,'plant',farmNow())"), true);
    assert.equal(run("settleShore(build,'plant',farmNow())"), false);
    assert.equal(run('farm.level===1 && !farm.shoreDraft && farm.coins===7 && farm.stock[1]+farm.stock[0]===0'), true);
    assert.equal(run("shorePlots.every(n=>canUse(n) && item(n).at===farmNow())"), true);
    run('const crops=()=>shoreCrops(farmNow()); const lesson=()=>shoreLesson(crops(),farmNow())');
    assert.equal(run('lesson().kind + lesson().count'), 'calc4');
    run('farm.mail.push("2026-12-12/calc"); collectPost(farm.mail[0],false)');
    assert.equal(run('suggestStudy("calc",farmNow())'), false);
    assert.equal(run('crops().ripe.length + farm.stock[0]'), 0);
    wait(5);
    assert.equal(run('const batch1=crops(); batch1.ripe.join()'), '148,149,150,151');
    assert.equal(run('tendShore(batch1,"take",farmNow())'), true);
    assert.equal(run('tendShore(batch1,"take",farmNow())'), false);
    assert.equal(run('farm.stock[0]===4 && farm.stock[1]===0 && lesson().kind==="rush" && lesson().wait===5'), true);
    wait(24*60);
    run('farm = JSON.parse(JSON.stringify(farm))');
    assert.equal(run('crops().ripe.length'),4);
    assert.equal(run('tendShore(crops(),"take",farmNow()); farm.stock[1]'),4);
});

test('南岸不重复扣配货工程，不挪用磨坊与鸡舍余粮，卖出和建材箱均需明确选择', () => {
    const {run} = simulation(new Date(2026,11,12,9,30).getTime());
    run('const t=farmNow(); farm.beds=emptyBeds(); farm.stock[0]=2; farm.stock[1]=8; farm.pinned=1');
    run('farm.waybill={day:today(t),keys:["v1","build0","feed"]}; farm.stock[6]=0');
    run('const wheat=shorePattern("fill",1); const plan=()=>shorePlan(wheat,false,t)');
    assert.equal(run('plan().materials.missing.length'),0);
    assert.equal(run('plan().left'),-1);
    assert.equal(run('plan().sale'),null);
    assert.equal(run('shoreBudget(wheat,23).filter(shoreSeed).length'),7);
    assert.equal(run('farm.stock[1]++; const sale=plan(); sale.sale.id'),1);
    run('farm.waybill.keys.push("flour")');
    assert.equal(run('settleShore(sale,"sell",t)'),false);
    assert.equal(run('farm.waybill.keys.pop(); settleShore(sale,"sell",t)'),true);
    assert.equal(run('farm.coins===108+price(1) && farm.stock[1]===8'),true);
    assert.equal(run('settleShore(sale,"sell",t)'),false);
    run('farm.timber=1; farm.coins=69; const box=shorePlan(wheat,true,t)');
    assert.equal(run('box.ok && !plan().ok && box.useBox'),true);
    assert.equal(run('settleShore(box,"plant",t)'),true);
    assert.equal(run('farm.coins===0 && farm.stock[1]===5 && !farm.timber && farm.level===1'),true);
    run('farm=JSON.parse(undo.pop()); farm.coins=110');
    assert.equal(run('settleShore(plan(),"plant",t) && farm.timber===1 && farm.coins===1'),true);
});

test('南岸保留田旗和建筑，换日、原料、温室或成熟时间变化不静默改动图纸', () => {
    const {run,wait} = simulation(new Date(2026,11,12,23,58).getTime());
    run('farm.beds=emptyBeds(); farm.level=1; farm.beds[0].plots=[149]; farm.cells[150]={b:5}; farm.gardenDraft={151:{b:7}}');
    run('const plan=()=>shorePlan(shorePattern("fill",0),false,farmNow()); const first=plan()');
    assert.equal(run("first.seeds.map(row=>row.n).join()"),"148,152,153,154,155");
    assert.equal(run('shorePlan(Array(8).fill(2),false,farmNow())'),null);
    assert.equal(run('shorePlan(Array(9).fill(null),false,farmNow())'),null);
    assert.equal(run('shorePlan([1.2,...Array(7).fill(null)],false,farmNow())'),null);
    wait(3);
    assert.equal(run('settleShore(first,"plant",farmNow())'),false);
    run('const later=plan(); farm.cells[132]={b:8}');
    assert.equal(run('settleShore(later,"plant",farmNow())'),false);
    assert.equal(run('farm.coins===108 && !item(148) && undo.length===0'),true);
    run('farm.history[148]=1; settleShore(plan(),"plant",farmNow())');
    assert.equal(run('item(148).time'),5*60000*.85*.75);
    wait(4);
    run('const firstHarvest=shoreCrops(farmNow())');
    assert.equal(run('firstHarvest.ripe.join()'),'148');
    wait(2);
    assert.equal(run('tendShore(firstHarvest,"take",farmNow())'),false);
    assert.equal(run('tendShore(shoreCrops(farmNow()),"take",farmNow(),148)'),true);
    assert.equal(run('farm.stock[0]===2 && !item(149) && item(150).b===5 && !item(151) && finished(item(152))'),true);
});

test('南岸番茄保留后两茬，花蜜和施肥按田格结算，已有田旗单独管理', () => {
    const {run, wait} = simulation();
    run('farm.beds=emptyBeds(); farm.level=1; farm.nectar=4; farm.cells[132]={b:1}');
    run('const plan=shorePlan([2,5,1,...Array(5).fill(null)],false,farmNow()); settleShore(plan,"plant",farmNow())');
    run('farm.beds[2].plots=[150]; item(149).rich=true; const crops=()=>shoreCrops(farmNow())');
    wait(480);
    assert.equal(run('crops().ripe.join()'),'148,149');
    run('tendShore(crops(),"take",farmNow())');
    assert.equal(run('farm.stock[2]===1 && farm.stock[5]===2 && farm.stock[7]===1 && farm.nectar===0'),true);
    assert.equal(run('crops().dry.join()'),'148');
    assert.equal(run('tendShore(crops(),"water",farmNow())'),true);
    wait(30);
    assert.equal(run('tendShore(crops(),"take",farmNow()) && item(148).round===2 && finished(item(150))'),true);
});

test('南岸选卷只暂存草图与画笔，既不自动开垦也不发送田外内容', () => {
    const {run} = simulation();
    run('farm.beds=emptyBeds(); const output=[]; window.parent.postMessage=m=>output.push(m)');
    run('const shore={picks:shorePattern("flowers",1),brush:4,box:false}; goStudy("mock","shore")');
    assert.equal(run('JSON.stringify(JSON.parse(output[0].save).visit)'),
        '{"place":"shore","kind":"mock","picks":[5,3,3,5,5,3,3,5],"brush":4,"box":false}');
    assert.equal(run('output[1].wheatbay'), 'mock');
    assert.equal(run('farm.level===0 && !farm.timber && !item(148)'),true);
    run('farm.mail.push("2026-12-12/mock")');
    assert.equal(run('suggestStudy("mock",farmNow())'),false);
});

test('南岸留料赶集保护工程和旧订单，批卖后仍能开垦，建成只释放这份工程原料', () => {
    const {run} = simulation();
    run("const t=farmNow(); farm.beds=emptyBeds(); farm.stock[0]=3; farm.stock[1]=12; farm.pinned=1");
    run("farm.waybill={day:today(t),keys:['feed','v1']}; holdShore(t); holdShore(t)");
    assert.equal(run("farm.waybill.keys.join()"), 'v1,feed,build0');
    assert.equal(run('surplus(0)'),1);
    assert.equal(run('surplus(1)'),4);
    run("trade('all/1'); trade('all/0')");
    assert.equal(run('farm.stock[0]===2 && farm.stock[1]===8'),true);
    assert.equal(run('settleShore(shorePlan(shoreDraft(),false,t),"plant",t)'),true);
    assert.equal(run('farm.stock[1]===5 && !surplus(1) && farm.waybill.keys.join()==="v1,feed"'),true);
    run('holdShore(t)');
    assert.equal(run('farm.waybill.keys.join()'),'v1,feed');
});

test('阿栗的麦船按九份余粮比较四条路线，保留开荒用麦，完工不自动卖货', () => {
    const {run, wait} = simulation(new Date(2026,11,12,9,30).getTime());
    run('farm.beds=emptyBeds(); const t=farmNow(); const ripe=skiffHarvest(t)');
    assert.equal(run('skiffQuote({},t).ok'),false);
    assert.equal(run('ripe.amount'),9);
    assert.equal(run('collectSkiffWheat(ripe,t)'),true);
    assert.equal(run('collectSkiffWheat(ripe,t)'),false);
    run('const quote=skiffQuote({mode:3},t)');
    assert.equal(run('quote.routes.map(r=>r.total).join()'),'54,74,76,96');
    assert.equal(run('quote.routes.map(r=>r.cash).join()'),'54,6,48,0');
    assert.equal(run('quote.amount===9 && quote.reserve===3 && farm.coins===108 && farm.stock[1]===12'),true);
    assert.equal(run('sendSkiff(quote,t)'),true);
    assert.equal(run('sendSkiff(quote,t)'),false);
    assert.equal(run('farm.stock[1]===3 && farm.stock[6]===3 && farm.jobs.length===4 && farm.coop.skiff'),true);
    assert.equal(run('skiffLoad(t).cash'),0);
    wait(8);
    assert.equal(run('const load=()=>skiffLoad(farmNow()); const first=load(); first.cash'),34);
    wait(8);
    assert.equal(run('unloadSkiff(first,true,farmNow())'),false);
    run('farm=JSON.parse(JSON.stringify(farm)); const second=load()');
    assert.equal(run('farm.coins===108 && second.cash===68 && !farm.stock[8]'),true);
    assert.equal(run('unloadSkiff(second,true,farmNow())'),true);
    assert.equal(run('unloadSkiff(second,true,farmNow())'),false);
    wait(24*60);
    assert.equal(run('farm.coins===176 && load().eggs===2 && farm.stock[6]===3'),true);
    assert.equal(run('unloadSkiff(load(),true,farmNow())'),true);
    assert.equal(run('farm.coins===204 && farm.stock[6]===3 && !skiffBusy()'),true);
});

test('麦船高价日卖麦比磨面更值钱，送村单和用车票分别确认，过期报价不扣货', () => {
    const {run,wait}=simulation(new Date(2026,11,14,23,55).getTime());
    run('farm.stock[1]=12; farm.express=2; farm.ticketHold=1; const q=()=>skiffQuote({mode:3,order:true,ticket:true},farmNow()); const old=q()');
    wait(6);
    assert.equal(run('sendSkiff(old,farmNow())'),false);
    assert.equal(run('skiffQuote({},farmNow()).routes.map(r=>r.total).join()'),'81,77,100,96');
    assert.equal(run('skiffQuote({order:true},farmNow()).picked.cash'),89);
    assert.equal(run('const order=q(); order.picked.cash===66 && order.picked.later===62 && order.send===4'),true);
    run('adjustTickets(1)');
    assert.equal(run('sendSkiff(order,farmNow())'),false);
    assert.equal(run('farm.coins===108 && farm.stock[1]===12 && !farm.jobs.length && farm.express===2 && !q().ticket'),true);
    run('adjustTickets(-1); const calls=[]; window.parent.postMessage=x=>calls.push(x)');
    assert.equal(run('sendSkiff(q(),farmNow())'),true);
    assert.equal(run('calls.length'),1);
    assert.equal(run('farm.coins===174 && farm.express===1 && heldTickets()===1 && farm.deliveries===1 && farm.fert===3'),true);
    assert.equal(run('farm.stock[1]===3 && farm.jobs.length===2 && farm.lastRide.routes[0].bonus===22'),true);
    assert.equal(run('sendSkiff(order,farmNow())'),false);
});

test('麦船不卖工程、配货桌和烘焙原料，留货改变后重算到港价', () => {
    const {run,wait}=simulation();
    run('const t=farmNow(); farm.stock[1]=17; farm.waybill={day:today(t),keys:["build0","feed","v1"]}; const s=skiffQuote({hold:true,mode:3},t)');
    assert.equal(run('s.reserve===8 && s.free===9 && !s.offer && !s.clear'),true);
    assert.equal(run('skiffQuote({order:true},t).ok'),false);
    run("farm.waybill.keys.push('flour')");
    assert.equal(run('sendSkiff(s,t)'),false);
    run("farm.waybill.keys.pop(); farm.level=2; farm.stock[1]=14; farm.orders=[1,5,8]; farm.waybill.keys.push('v8'); farm.coop=0");
    assert.equal(run('const plan=skiffQuote({mode:3},t); plan.amount===9 && plan.picked.kept.join()==="8,2"'),true);
    assert.equal(run('sendSkiff(plan,t)'),true);
    wait(30);
    run('const load=()=>skiffLoad(farmNow()); const prior=load(); farm.waybill.keys.push("v5")');
    assert.equal(run('unloadSkiff(prior,true,farmNow())'),false);
    assert.equal(run('load().kept.join()'), '8,3,6,2');
    assert.equal(run('unloadSkiff(load(),true,farmNow())'),true);
    assert.equal(run('farm.stock[8]===3 && farm.stock[6]===3 && farm.stock[1]===5 && farm.coins===125'),true);
});

test('麦船与工坊共用队列，取消排队、谷仓收蛋和小车取货后均不能重复出售', () => {
    const {run,wait}=simulation();
    run('const t=farmNow(); farm.stock[1]=20; farm.beds=emptyBeds(); enqueue(0,t); const offer=skiffQuote({mode:3,amount:9},t)');
    assert.equal(run('sendSkiff(offer,t)'),true);
    assert.equal(run('farm.jobs.filter(j=>j.skiff).length===4 && farm.stock[1]===9'),true);
    assert.equal(run('cancelPending(4,t) && farm.stock[1]===11'),true);
    wait(8);
    assert.equal(run('const load=()=>skiffLoad(farmNow()); load().ready'),1);
    assert.equal(run('unloadSkiff(load(),false,farmNow())'),true);
    assert.equal(run('farm.stock[8]===1 && grainOutput(farmNow()).ready===1 && farm.coins===108'),true);
    wait(30);
    run("const old=load(); collectNest(farmNow(),false); const cart=cartPlan(cartSources(farmNow()),new Set(['mill'])); unloadCart(cart,farmNow())");
    assert.equal(run('unloadSkiff(old,true,farmNow())'),false);
    assert.equal(run('!skiffBusy() && farm.stock[8]===4 && farm.stock[6]===5 && farm.coins===108'),true);
});

test('麦船前往限时抢分只带回分麦选择，拆信后须另选用票', () => {
    const {run}=simulation();
    run('farm.stock[1]=12; const calls=[]; window.parent.postMessage=x=>calls.push(x)');
    run('const granary={choice:{bags:0,meal:-1},running:false,skiff:{order:true,mode:3,amount:9}}; goStudy("rush","grain")');
    assert.equal(run('const visit=JSON.parse(calls[0].save).visit; visit.place==="grain" && visit.skiff.order && visit.kind==="rush"'),true);
    run("farm.mail.push('2026-12-12/rush'); collectPost(farm.mail[0],false)");
    assert.equal(run('farm.express===1 && !skiffQuote(visit.skiff,farmNow()).ticket && farm.coins===108 && farm.stock[1]===12'),true);
});

test('麦船成交才有船旗，面粉入仓不算售出，换篷不动库存，四种旗均可保留', () => {
    const {run,wait}=simulation();
    run('const t=farmNow(); farm.stock[1]=17; const next=()=>skiffQuote({order:true,mode:3},farmNow())');
    assert.equal(run('dressSkiff(1)'),false);
    assert.equal(run('next(); !farm.skiffFlags'),true);
    assert.equal(run('sendSkiff(next(),t)'),true);
    assert.equal(run('farm.skiffFlags.join()'),'3,0');
    wait(8);
    assert.equal(run('const load=()=>skiffLoad(farmNow()); unloadSkiff(load(),false,farmNow())'),true);
    assert.equal(run('dressSkiff(1)'),false);
    wait(24);
    assert.equal(run('unloadSkiff(load(),true,farmNow())'),true);
    assert.equal(run('farm.skiffFlags.join()'),'3,0,1,2');
    run('const before=JSON.stringify([farm.coins,farm.stock]); dressSkiff(1); farm=JSON.parse(JSON.stringify(farm))');
    assert.equal(run('skiffStripe()===skiffCloth[1].stripe && before===JSON.stringify([farm.coins,farm.stock])'),true);
    run('stitchFlag(1); dressSkiff(1)');
    assert.equal(run('farm.skiffFlags.length===4 && skiffStripe()===skiffCloth[0].stripe'),true);
});

test('灯塔花圃把花种和工程分开计价，离线后可留种，二十格花箱不接入农田水网', () => {
    const {run,wait} = simulation(new Date(2026,11,12,20,10).getTime());
    run('farm.beds=emptyBeds(); const t=farmNow(); const plan=nurseryPattern(0,{}); const before=JSON.stringify(farm)');
    assert.equal(run('gardenQuote(plan,false,true).due'),104);
    assert.equal(run('flowerForecast(plan).plants.join()'),'288,289');
    assert.equal(run('flowerForecast(plan).next.join()'),'0');
    assert.equal(run('flowerCost(plan)'),16);
    assert.equal(run('gardenQuote(plan,false)'),null);
    assert.equal(run('!isFlower(288) && JSON.stringify(farm)===before'),true);
    assert.equal(run('buildGarden(plan,false,true)'),true);
    assert.equal(run('farm.deck && farm.coins===4 && !canUse(288) && item(288).at===t && due(item(289))===t+120*MIN'),true);
    assert.equal(run('gardenQuote({288:potSpec("p5",1)},false,true)'),null);
    assert.equal(run('deckCompost(288,t)'),true);
    assert.equal(run('deckCompost(288,t)'),false);
    assert.equal(run('farm.fert===1 && !gather(288)'),true);
    wait(119);
    assert.equal(run('gather(288)'),false);
    wait(24*60);
    run('farm=JSON.parse(JSON.stringify(farm))');
    assert.equal(run('deckCompost(289,farmNow())'),false);
    assert.equal(run('gather(288) && !gather(288) && gather(289)'),true);
    assert.equal(run('farm.stock[3]===3 && !farm.nectar && farm.blossoms.join()==="0" && !item(288)'),true);
    run('farm.timber=1; const repeat=nurseryPattern(-1,{})');
    assert.equal(run('gardenQuote(repeat,true,true).due'),16);
    assert.equal(run('buildGarden(repeat,true,true)'),false);
    assert.equal(run('farm.timber===1 && !farm.deckDraft'),true);
    assert.equal(run('buildGarden({288:potSpec("f0",1)},false,true)'),true);
    assert.equal(run('item(288).bloom===0 && !item(288).crop && !gather(288) && farm.coins===4'),true);
});

test('灯塔花箱只在横竖相邻两盆齐开后留花种，先收早花也能继续种植', () => {
    const {run,wait} = simulation();
    run('farm.deck=true; farm.coins=200; const v=potSpec("p3",2); const s=potSpec("p5",1); farm.cells[256]={b:5,turn:0,style:2,at:54678}');
    run('const bush=JSON.stringify(item(256)); buildGarden({256:v,257:s,274:v},false,true)');
    wait(120);
    assert.equal(run('gather(256) && JSON.stringify(item(256))===bush && !farm.blossoms'),true);
    assert.equal(run('gather(274) && !farm.blossoms'),true);
    assert.equal(run('buildGarden({256:v},false,true)'),true);
    wait(360);
    assert.equal(run('gather(257) && farm.blossoms.join()==="1"'),true);
    assert.equal(run('gather(256) && farm.stock[3]===3 && farm.stock[5]===1'),true);
    assert.equal(run('!canDecorate(258,potSpec("f0",2),true) && canDecorate(258,potSpec("f1",2),true)'),true);
});

test('灯塔蜂箱只覆盖花台，跨日合酿不重复，小车批收后撤销能恢复齐开的花和原花蜜', () => {
    const {run,wait}=simulation();
    run('farm.beds=emptyBeds(); farm.coins=300; farm.timber=1; const draft=nurseryPattern(1,{}); const info=flowerForecast(draft)');
    assert.equal(run('info.plants.length===5 && info.nectar===5 && info.next.length===3'),true);
    assert.equal(run('gardenQuote(draft,true,true).due'),202);
    assert.equal(run('buildGarden(draft,true,true) && !farm.timber && farm.coins===98'),true);
    assert.equal(run('flowersInReach(274).length===5 && flowersInReach(122).every(n=>!onDeck(n))'),true);
    wait(480);
    assert.equal(run('beeRoutes().some(bee=>bee.x>8 && bee.endX>8)'),true);
    run('farm.nectar=4; const load=()=>cartPlan(cartSources(farmNow()),new Set(["flowers"])); const batch=load()');
    assert.equal(run('batch.drops===5 && batch.amounts[7]===1 && batch.amounts[3]===2 && batch.amounts[5]===3'),true);
    assert.equal(run('unloadCart(batch,farmNow()) && !unloadCart(batch,farmNow())'),true);
    assert.equal(run('farm.stock[7]===1 && farm.nectar===4 && farm.blossoms.slice().sort().join()==="0,1,2"'),true);
    run('farm=JSON.parse(undo.pop())');
    assert.equal(run('!farm.blossoms && farm.stock[7]===0 && farm.nectar===4 && load().drops===5'),true);
});

test('花圃收成进入真实配货计划，单收和花台留种同步，搬迁、施工和清理均不覆盖花苗', () => {
    const {run,wait}=simulation();
    run('farm.beds=emptyBeds(); farm.deck=true; farm.cells={}; const v=potSpec("p3",1); buildGarden({256:v,257:v},false,true)');
    assert.equal(run('!canDecorate(256,{b:4,style:1,turn:0},true) && !canDecorate(259,{b:5,plant:4,style:1,turn:0},true)'),true);
    assert.equal(run('tool="remove"; !fieldAction(256)'),true);
    assert.equal(run('tool="move"; moveFrom=256; !fieldAction(258) && !fieldAction(82)'),true);
    run('const draft={day:today(farmNow()),keys:["v2"]}; const bill=()=>packingQuote(draft,farmNow()); const pickup=()=>pickupPlan(bill(),farmNow())');
    assert.equal(run('pickup().finish===farmNow()+120*MIN && pickup().stops.every(s=>s.name==="灯塔花圃")'),true);
    wait(120);
    run('draft.day=today(farmNow()); const current=bill(),route=pickup()');
    assert.equal(run('runPickup(draft,current,route,"take",farmNow()) && !runPickup(draft,current,route,"take",farmNow())'),true);
    assert.equal(run('bill().ready && farm.stock[3]===2 && farm.blossoms.join()==="0"'),true);
    assert.equal(run('dispatchPacking(draft,bill(),farmNow()) && !farm.stock[3]'),true);
});

test('灯塔花圃的草图和练习回程只保存种植安排和位置，建材箱不能抵种子钱', () => {
    const {run}=simulation();
    run('farm.deck=true;farm.timber=1;const draft=drawStroke({},[256,257,258],"p5",2,0,true);storeGarden(draft,true)');
    assert.equal(run('gardenQuote(restoreGarden(true).draft,true,true).discount'),0);
    assert.equal(run('!buildGarden(draft,true,true) && farm.coins===108 && farm.timber===1'),true);
    run('const out=[]; window.parent.postMessage=m=>out.push(m); selected=256; goStudy("calc","flower")');
    assert.equal(run('JSON.stringify(JSON.parse(out[0].save).visit)'), '{"place":"flower","kind":"calc","plot":256}');
    assert.equal(run('out[1].wheatbay==="calc" && !item(256)'),true);
});

test('农时唤醒按最近的发芽、成熟、工位、鸡舍和整分安排，未浇水不计时', () => {
    const {run, wait} = simulation(new Date(2026, 11, 12, 23, 59, 11).getTime());
    run('const t=farmNow(); farm.cells={}; farm.coop=0');
    assert.equal(run('countdownTick(t, t+450500)-t'),30500);
    assert.equal(run('countdownTick(t, t+60000)-t'),1000);
    assert.equal(run('countdownTick(t, t+44990)-t'),990);
    assert.equal(run('countdownTick(t, t)'),Infinity);
    assert.equal(run('nextFarmTick(t) - t'), 49000);
    run('farm.cells[82] = {crop:true,id:0,time:5*MIN,at:null}');
    assert.equal(run('nextFarmTick(t) - t'), 49000);
    assert.equal(run('water(82,t); nextFarmTick(t) - t'), 37500);
    assert.equal(run('farm.cells[88] = {b:2,at:t-180*MIN+22000}; nextFarmTick(t)-t'), 22000);
    assert.equal(run('farm.coop = t - 30*MIN + 10000; nextFarmTick(t)-t'), 10000);
    assert.equal(run('farm.jobs=[{start:t+420, done:t+3000}]; nextFarmTick(t)-t'), 420);
    assert.equal(run('nextFarmTick(t+420)-t'), 3000);
    assert.equal(run('nextFarmTick(t+10000)-t'), 22000);
    assert.equal(run('nextFarmTick(t+37500)-t'), 49000);
    wait(8 * 60);
    assert.equal(run('nextFarmTick(farmNow())-farmNow()'), 49000);
    assert.equal(run('finished(item(82)) && finished(item(88)) && nest(farmNow()).ready'), true);
});

test('岛景空闲和遮挡时停帧，一次更新只补一帧，观景和减少动态效果各自生效', () => {
    const {run} = simulation();
    run(`let time = 0, index = 0, draws = 0;
        const performance = {now:()=>time};
        const document = {hidden:false,hasFocus:()=>true};
        const work = new Map();
        const requestAnimationFrame = fn=>{work.set(++index,fn); return index};
        const cancelAnimationFrame = id=>work.delete(id);
        function setTimeout() { throw Error('动画应直接等待屏幕刷新') }
        function step(){const [i,fn]=work.entries().next().value; work.delete(i); fn()}
        const frames = islandFrames(()=>draws++,false);
        activeUntil=stillAfter;
        frames.start()`);
    assert.equal(run('draws'),1);
    assert.equal(run('frames.invalidate(); frames.sync(); work.size'),1);
    assert.equal(run('time=16; step(); time=33; step(); draws'),3);
    assert.equal(run('work.size'),1);
    assert.equal(run('time=stillAfter; step(); work.size'),0);
    assert.equal(run('frames.invalidate();frames.invalidate();work.size'),1);
    assert.equal(run('step();draws'),4);
    assert.equal(run('work.size'),0);
    assert.equal(run('quiet=true;frames.sync();step();work.size'),1);
    assert.equal(run('sceneCovered=true;frames.sync();work.size'),0);
    assert.equal(run('sceneCovered=false;frames.sync();work.size'),1);
    assert.equal(run('document.hidden=true;frames.sync();frames.invalidate();work.size'),0);
    assert.equal(run('document.hidden=false;frames.sync();step();draws'),6);
    assert.equal(run('frames.dispose();frames.invalidate();work.size'),0);
    assert.equal(run('const still = islandFrames(()=>draws++,true);still.start();work.size'),0);
    assert.equal(run('still.invalidate();step();draws'),8);
    assert.equal(run('work.size'),0);
});

test('蜂群只飞向开花的田块，夜萤跟随花丛、庭院草图和练习书架', () => {
    const {run} = simulation();
    assert.equal(run('beeRoutes().length'),3);
    assert.equal(run('farm.cells={122:{b:1},121:{crop:true,id:3,time:120*MIN,at:null}}; beeRoutes().length'),0);
    assert.equal(run('fireflySpots().length'),0);
    run('item(121).at=farmNow()-75*MIN; farm.cells[120]={b:5}');
    assert.equal(run('beeRoutes().length'),1);
    assert.equal(run('fireflySpots().length'),4);
    run("farm.deck=true; farm.cells[256]={b:benchId,style:1}; farm.mail=['2026-12-11/calc','2026-12-12/rush']");
    assert.equal(run('fireflySpots().filter(s=>s.color).map(s=>s.color).join()'), '#47649a,#cc5e39');
    assert.equal(run('farm.claimed=farm.mail.slice();fireflySpots().length'),6);
    assert.equal(run('garden={draft:{257:{b:5}},deck:true};fireflySpots().length'),8);
    assert.equal(run('garden.compare=true;fireflySpots().length'),6);
    assert.equal(run('garden=null;fields.forEach(n=>farm.cells[n]={b:5});fireflySpots().length'),36);
    assert.equal(run('farm.stock[7] + farm.nectar'),0);
});

test('群岛未开始经营且焦点还在宿主时正常播放，遮挡和窗口失焦时停帧', () => {
    const {run} = simulation();
    run(`
        const document = {hidden: false, hasFocus: () => false};
        const performance = {now: () => 100000};
        const pending = new Set();
        function requestAnimationFrame(draw) {
            pending.add(draw);
            return draw;
        }
        function cancelAnimationFrame(draw) {
            pending.delete(draw);
        }
        let foreground = true;
        const frames = islandFrames(() => {}, false, () => foreground);
        frames.start();
    `);
    assert.equal(run('pending.size'), 1);
    assert.equal(run('foreground = false; frames.sync(); pending.size'), 0);
    assert.equal(run('foreground = true; sceneCovered = true; frames.sync(); pending.size'), 0);
    assert.equal(run('sceneCovered = false; frames.sync(); pending.size'), 1);
    assert.equal(run('frames.dispose(); pending.size'), 0);
});
