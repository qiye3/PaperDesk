let drill = null;
function practice() {
    const day = today(farmNow());
    if (drill) {
        const [question, , , context] = drill.questions[drill.step];
        const seconds = Math.max(0, Math.ceil((drill.deadline - farmNow()) / 1000));
        const subject = context ? ico(context.product) + context.title : ico('seed') + '田间速算';
        return `<div class="quiz-card">
            <div class="quiz-top"><strong>${subject}</strong>
            <div>${drill.step + 1} / 3 <span class="quiz-time"><b id="remaining">${seconds}</b> 秒</span></div></div>
            <h3>${question}</h3>
            <div id="answer">
                <label><input name="num" type="number" aria-label="答案" required autocomplete="off">
                ${context?.unit ?? ''}</label>${btn('answer', '提交', 'positive')}
            </div></div>`;
    }
    return (
        postHTML() +
        `<h3>田间速算</h3>${line('45 秒 · 三道题', farm.quiz[day] ? '今天已领过堆肥' : '全对可得一份堆肥', btn('begin', '开练', 'positive'))}` +
        studyHTML()
    );
}
function orderProblem() {
    const order = farm.pinned ?? farm.orders[0];
    const [title, goods] = sheets[order];
    const direct = goods.reduce((total, [id, qty]) => total + price(id) * qty, 0);
    const components = goods.map(([id, qty]) => `${qty} × ${price(id)}`);
    const labels = goods.map(([id, qty]) => `${cropNames[id]} ${qty} 份，每份 ${price(id)}`);
    const offer = orderValue(goods);
    return [
        `「${title}」出价 ${offer}。直售${labels.join('，')}。接单与直售相差多少金币？`,
        Math.abs(offer - direct),
        `|${offer} − (${components.join(' + ')})|`,
    ];
}

function beeProblem() {
    const plots = flowersInReach(selected).length;
    const harvest = plots || 1 + Math.floor(Math.random() * 8);
    const inventory = farm.nectar;
    const label = plots ? '这座蜂箱周围的' : '假设在蜂箱旁种了';
    return [
        `已存 ${inventory} 份花蜜。${label} ${harvest} 格花，每格产一份。每 ${nectarPerJar} 份酿一罐，一共能装满几罐？`,
        Math.floor((inventory + harvest) / nectarPerJar),
        `⌊(${inventory} + ${harvest}) ÷ ${nectarPerJar}⌋`,
    ];
}

function fieldQuestions() {
    const chosen = item(selected);
    const crop = chosen?.crop ? chosen.id : today(farmNow()) % minutes.length;
    const quantity = 4 + Math.floor(Math.random() * 8);
    const seed = seedPrice[crop];
    const sale = price(crop);
    const extra = Math.min(farm.fert, quantity);
    const harvest = quantity + extra;
    const name = cropNames[crop];
    return [
        [
            `${name}种子每格 ${seed} 枚。播种 ${quantity} 格，共花多少金币？`,
            seed * quantity,
            `${seed} × ${quantity}`,
        ],
        [
            `${quantity} 格${name}每格收一份，另有 ${extra} 格各增收一份。每份卖 ${sale} 枚，销售额是多少？`,
            harvest * sale,
            `(${quantity} + ${extra}) × ${sale}`,
        ],
        chosen?.b === 1 ? beeProblem() : orderProblem(),
    ];
}

const quizModes = {
    ride: {
        title: '比价速算', questions: rideQuestions, retry: 'rideQuiz', back: 'ride', label: '回到车站',
    },
    packing: {
        title: '配货速算', questions: () => packingPractice, retry: 'packingQuiz', back: 'pack/open', label: '回配货桌',
    },
    cart: {
        title: '小车速算', questions: cartQuestions, retry: 'cartQuiz', back: 'cart/resume', label: '回到小车',
    },
    field: {title: '田间速算', questions: fieldQuestions, retry: 'begin', back: 'orders', label: '看看委托'},
    workshop: {
        title: '工坊速算',
        questions: workshopQuestions,
        retry: 'workshopQuiz',
        back: 'gear',
        label: '回到工坊',
    },
    canal: {
        title: '引水速算',
        questions: irrigationQuestions,
        retry: 'canalQuiz',
        back: 'resumeCanals',
        label: '回到图纸',
    },
    coop: {
        title: '鸡舍速算',
        questions: coopQuestions,
        retry: 'coopQuiz',
        back: 'coopPanel',
        label: '回到鸡舍',
    },
    freight: {
        title: '码头速算',
        questions: freightQuestions,
        retry: 'freightQuiz',
        back: 'dock',
        label: '回到码头',
    },
};

function startQuiz(kind) {
    const now = farmNow();
    if (drill && now >= drill.deadline) {
        endQuiz();
    }
    $('#toast').hidden = true;
    if (!drill) {
        drill = {
            step: 0,
            responses: [],
            kind,
            deadline: now + 45000,
            questions: quizModes[kind].questions(now),
        };
    }
    openPanel('book');
    armWall();
    $('#answer input').focus();
}

function endQuiz() {
    const day = today(farmNow());
    const correct = drill.questions.filter(([, answer], index) => drill.responses[index] === answer).length;
    const earned = correct === drill.questions.length && !farm.quiz[day];
    if (earned) {
        farm.fert++;
        farm.quiz[day] = true;
        undo = [];
        track(quizModes[drill.kind].title + ' · 堆肥 +1');
        save();
        hud();
    }
    const review = drill.questions
        .map(([question, answer, formula], index) => {
            const response = drill.responses[index];
            const feedback = response === undefined ? '未作答' : '你的答案 ' + response;
            const note = response === answer ? '✓' : `<span class="low">${feedback}</span>`;
            return line(formula + ' = ' + answer, question, note);
        })
        .join('');
    const mode = quizModes[drill.kind];
    drill = null;
    if (ledger === 'book' || ledger === 'canalQuiz') {
        const score = correct + ' / 3' + (earned ? '　堆肥 +1' : '');
        $('#list').innerHTML =
            '<h2>' +
            score +
            '</h2>' +
            review +
            btn(mode.retry, '再来一次') +
            ' ' +
            btn(mode.back, mode.label) +
            (farm.fert && ledger === 'book' ? btn('compost', '去施肥', 'positive') : '');
    }
}

// 在隔离页面中由按键和按钮直接判题，无需浏览器表单提交权限。
function submitAnswer() {
    const input = $('#answer input');
    if (!drill || !input?.reportValidity()) {
        return;
    }
    if (farmNow() >= drill.deadline) {
        endQuiz();
        return;
    }
    drill.responses.push(input.valueAsNumber);
    drill.step++;
    if (drill.step === drill.questions.length) {
        endQuiz();
        return;
    }
    openPanel('book');
    $('#answer input').focus();
}
function useAt(n) {
    if (onDeck(n) && farm.deck) {
        if (tool === 'hand') {
            selected = n;
            openPanel('cell');
        } else if (allowed(n)) {
            batch([n]);
        }
        return;
    }
    if (!fields.includes(n)) {
        return;
    }
    if (!canUse(n)) {
        handleAction('shore/open');
        return;
    }
    if (tool === 'hand' && !finished(item(n))) {
        selected = n;
        openPanel(item(n)?.b === pastureId ? 'coop' : 'cell');
        return;
    }
    batch([n]);
}
function batch(nodes) {
    const action = tool;
    const moving = tool === 'move';
    const settingYard = tool === 'b' + pastureId || (moving && item(moveFrom)?.b === pastureId);
    const nectarBefore = farm.nectar;
    const discovered = farm.blossoms?.length ?? 0;
    const before = farm.stock.slice(),
        amount = farm.coins;
    remember();
    const changed = [];
    for (const n of new Set(nodes)) {
        if (fieldAction(n)) {
            changed.push(n);
            // 一次搬迁只取第一个有效落点，防止拖过的后续地块触发采收。
            if (settingYard || moving) {
                break;
            }
        }
    }
    if (!changed.length) {
        undo.pop();
        return;
    }
    let msg = gainLabel(before);
    if (nectarBefore !== farm.nectar) {
        msg += `　花蜜 ${farm.nectar}/${nectarPerJar}`;
    }
    const names = farm.blossoms?.slice(discovered).map((id) => flowerVarieties[id].name);
    if (names?.length) {
        msg += '　新花 · ' + names.join('、');
    }
    if (msg) {
        notify(msg);
        track(msg);
    } else if (farm.coins !== amount) {
        notify((farm.coins > amount ? '+' : '') + (farm.coins - amount) + ' 金币');
    }
    selected = -1;
    if (settingYard) {
        tool = 'hand';
    }
    if (action === 'hand') {
        rememberHarvest(changed);
    }
    save();
    paintAll(['hand', 'water', 'compost'].includes(action) || action.startsWith('s'));
    if (action === 'hand' || action === 'water') {
        lens.scatter?.(changed, action);
    }
    if (settingYard) {
        openPanel('coop');
    }
}
function select(t) {
    returnToFields(t);
    tool = t;
    closePanel();
    focusClear();
    hud();
}
function focusClear() {
    $('#hover').hidden = true;
}
function handleAction(op) {
    if (!op) {
        return;
    }
    if (op.startsWith('row/')) {
        rowAction(op);
        return;
    }
    hideTray();
    if ($('#packing').open || op === 'pack/open') {
        packingAction(op);
        return;
    }
    if ($('#granary').open || op === 'grain/open' || op === 'skiff/open') {
        grainAction(op);
        return;
    }
    if ($('#bakery').open || op.startsWith('bake/open')) {
        bakeryAction(op);
        return;
    }
    if ($('#shore').open || op === 'shore/open') {
        shoreAction(op);
        return;
    }
    if (garden || op.startsWith('garden/')) {
        gardenAction(op);
        return;
    }
    if (['canals', 'resumeCanals', 'stopCanals', 'backCanal', 'digCanal'].includes(op) || op.startsWith('channel/')) {
        planIrrigation(op);
        return;
    }
    if (op.startsWith('flower/')) {
        flowerAction(op.slice(7));
        return;
    }
    if (op.startsWith('cart/')) {
        cartAction(op);
        return;
    }
    if (op === 'bedMap' || op === 'bedEdit') {
        openBedMap(op === 'bedMap' ? farm.lastBed ?? 0 : activeBed);
        return;
    }
    if (op.startsWith('bed/')) {
        bedAction(op);
        return;
    }
    if (op === 'bedWater') {
        waterBed();
        return;
    }
    if (op.startsWith('visitBed/')) {
        visitFlag(Number(op.split('/')[1]));
        return;
    }
    if (op === 'answer') {
        submitAnswer();
        return;
    }
    if (op === 'close') {
        closePanel();
        return;
    }
    if (op === 'deck/switch' || op === 'deck/wide') {
        if (tool !== 'move') {
            tool = 'hand';
        }
        visitDeck(!deckFocus, op === 'deck/wide');
        return;
    }
    if (op === 'plan') {
        switchPlan();
        return;
    }
    if (op.startsWith('desk/')) {
        goStudy(op.slice(5));
        return;
    }
    if (op.startsWith('ticket/')) {
        chooseTicket(op);
        return;
    }
    if (op.startsWith('ride-stop/') || op.startsWith('ride-pick/')) {
        chooseRideStop(op);
        return;
    }
    if (op.startsWith('claim/')) {
        collectPost(op.slice(6));
        return;
    }
    if (['book', 'seed', 'build', 'farm', 'market', 'gear', 'orders', 'info', 'ride', 'coopPanel'].includes(op)) {
        openPanel(op === 'coopPanel' ? 'coop' : op);
        return;
    }
    if (op === 'study') {
        openPanel('book');
        return;
    }
    if (op.startsWith('dock/')) {
        dockAction(op);
        return;
    }
    if (op === 'dock') {
        if (ledger !== 'book') {
            manifestDay = 0;
        }
        openPanel('dock');
        return;
    }
    for (const [kind, mode] of Object.entries(quizModes)) {
        if (mode.retry === op) {
            startQuiz(kind);
            return;
        }
    }
    if (op === 'undo') {
        if (undo.length) {
            const before = undo.pop();
            const held = heldTickets();
            farm = JSON.parse(before);
            if (held) {
                farm.ticketHold = held;
            } else {
                delete farm.ticketHold;
            }
            stubble = before === lastSowing?.before ? freeStubble(lastSowing.plots) : [];
            select('hand');
            save();
            paintAll();
        }
        return;
    }
    if (op === 'sowOrder') {
        openShopOrder();
        return;
    }
    if (op === 'sowall') {
        closePanel();
        confirmPlanting();
        return;
    }
    if (op === 'waterall' || op === 'harvestall') {
        const prev = tool;
        closePanel();
        tool = op === 'waterall' ? 'water' : 'hand';
        batch(producingPlots().filter((n) => allowed(n) && (tool !== 'hand' || finished(item(n)))));
        tool = prev;
        hud();
        return;
    }
    if (op === 'moveYard') {
        moveFrom = pasture();
        if (moveFrom != null) {
            select('move');
        }
        return;
    }
    if (op === 'move') {
        moveFrom = selected;
        select('move');
        return;
    }
    if (['one', 'onewater', 'addfert'].includes(op)) {
        const n = selected;
        select(op === 'one' ? 'hand' : op === 'onewater' ? 'water' : 'compost');
        batch([n]);
        select('hand');
        return;
    }
    if (op === 'photo') {
        lens.snap();
        return;
    }
    if (op === 'full') {
        quiet = !quiet;
        document.body.classList.toggle('quiet', quiet);
        closePanel();
        return;
    }
    if (op === 'zoomout' || op === 'zoomin') {
        lens.zoom(op === 'zoomin' ? 1.18 : 0.84);
        return;
    }
    if (op === 'fit') {
        lens.reset();
        return;
    }
    if (['hand', 'water', 'remove', 'compost'].includes(op) || /^[sb]\d+$/.test(op)) {
        select(op);
        return;
    }
    trade(op);
}
document.onclick = (e) => {
    const b = e.target.closest('button[data-op]');
    if (b) {
        handleAction(b.dataset.op);
    }
};
document.onkeydown = (e) => {
    if (plantingTray && e.key === 'Escape') {
        hideTray();
        return;
    }
    if (garden) {
        gardenKey(e);
        return;
    }
    if (e.key === 'Enter' && !e.isComposing && e.target.matches('#answer input')) {
        e.preventDefault();
        submitAnswer();
        return;
    }
    if ($('#bed-map').open) {
        if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
            e.preventDefault();
            bedAction('bed/undo');
        }
        return;
    }
    if ($('#waterworks').open) {
        if (ledger !== 'canalQuiz' && (e.metaKey || e.ctrlKey) && e.key === 'z') {
            e.preventDefault();
            planIrrigation('backCanal');
        }
        return;
    }
    if ($('#planting').open || $('#cart').open || $('#packing').open || $('#granary').open || $('#bakery').open || $('#shore').open) {
        return;
    }
    if (e.key === 'Escape') {
        if (quiet) {
            handleAction('full');
        } else if (ledger) {
            closePanel();
        } else {
            select('hand');
        }
    }
    if (e.target.tagName === 'INPUT') {
        return;
    }
    if (!drill && (e.metaKey || e.ctrlKey) && e.key === 'z') {
        e.preventDefault();
        handleAction('undo');
    }
};
function villageState(now) {
    return [today(now), light(now), productionState(now), nest(now)?.ready].join('-');
}
function stateKey() {
    return [
        villageState(farmNow()),
        ...Object.values(farm.cells).map((c) =>
            c.crop ? Math.floor(growth(c) * 8) : c.b === 2 && finished(c) ? 1 : 0,
        ),
    ].join('-');
}
let previous = '';
let landscapePending = false;
let village = '';
function paintAll(cropsOnly = false) {
    if (deckFocus && !deckVisible()) {
        setGardenCamera(false);
    }
    sky = light(farmNow());
    previous = stateKey();
    // 配货、分麦、烘焙或照看南岸时只更新仓库、收货图和农时。等回到岛上，再一次性绘制最新的田地。
    armWall();
    const deferred = landscapePending;
    landscapePending = Boolean(lens && ($('#packing').open || $('#granary').open || $('#bakery').open || $('#shore').open));
    if (landscapePending) {
        hud();
        return;
    }
    const state = villageState(farmNow());
    if (cropsOnly && !deferred && state === village && !garden && lens?.redrawCrops) {
        lens.redrawCrops();
    } else {
        // 先让新场景引用已编译的材质程序，再释放旧场景，避免重复编译。
        const previousLens = lens;
        lens = flat ? drawPlan($('#land')) : model($('#land'));
        previousLens?.dispose(true);
        village = state;
        if (plantingTray) {
            markTray();
        }
    }
    hud();
}
function refreshWall() {
    const t = farmNow();
    if (document.hidden) {
        return;
    }
    refreshBedMap(t);
    if (drill && t >= drill.deadline) {
        endQuiz();
    }
    if ($('#remaining') && drill) {
        $('#remaining').textContent = Math.ceil((drill.deadline - t) / 1000);
    }
    const changed = !drag && previous !== stateKey();
    if (granary && $('#granary').open && (changed || t >= granary.nextLesson || farm.last !== Math.floor(t / MIN))) {
        refreshGranary(t);
    }
    if (bakery && $('#bakery').open) {
        refreshBakery(t);
    }
    if (shore && $('#shore').open && !shore.stroke) {
        refreshShore(t);
    }
    if (changed) {
        const relightBench = ledger === 'cell' && item(selected)?.b === benchId && sky !== light(t);
        paintAll(true);
        if ($('#cart').open) {
            checkCart(t);
        }
        refreshPacking(t);
        const readyAtMarket = ledger === 'market' &&
            $('#list [data-op="skiff/open"]')?.dataset.ready !== String(skiffReady(t));
        const deckVisit = ledger === 'cell' && onDeck(selected) && (isFlower(selected) || item(selected)?.b === 1);
        if (deckVisit || readyAtMarket || relightBench || ['gear', 'coop', 'dock', 'bed', 'ride', 'farm', 'build'].includes(ledger)) {
            const scroll = $('#side').scrollTop;
            openPanel(ledger);
            $('#side').scrollTop = scroll;
        }
    }
    if (
        (['market', 'gear', 'coop', 'orders', 'dock', 'ride', 'seed'].includes(ledger) || (ledger === 'book' && !drill)) &&
        $('#list')?.dataset.day !== String(today(t))
    ) {
        openPanel(ledger);
    }
    if (farm.last !== Math.floor(t / MIN)) {
        if (pickup && $('#packing').open && packing.day === today(t)) {
            if (pickup.sowing) {
                refreshSowingClock(t);
            }
            const study = $('#pickup-study');
            if (study) {
                const lessons = pickupLessons(pickup.plan, t);
                if (study.innerHTML !== lessons && !study.contains(document.activeElement)) {
                    study.innerHTML = lessons;
                }
            }
        }
        if (ledger === 'dock') {
            const scroll = $('#side').scrollTop;
            const expanded = $('#list details')?.open;
            openPanel('dock');
            const stamps = $('#list details');
            if (expanded && stamps) {
                stamps.open = true;
            }
            $('#side').scrollTop = scroll;
        }
        if (!changed && ledger === 'cell' && onDeck(selected) && isFlower(selected)) {
            const scroll = $('#side').scrollTop;
            openPanel('cell');
            $('#side').scrollTop = scroll;
        }
        if (ledger === 'bed') {
            const scroll = $('#side').scrollTop;
            openPanel('bed');
            $('#side').scrollTop = scroll;
        }
        if (ledger === 'coop') {
            document.querySelectorAll('[data-feed-minutes]').forEach((label) => {
                label.textContent = timeOfDay(t + Number(label.dataset.feedMinutes) * MIN, t) + ' 收蛋';
            });
        }
        if (ledger === 'gear') {
            const opening = nextOpening(t);
            if (opening && opening.start === t) {
                document.querySelectorAll('[data-recipe-minutes]').forEach((label) => {
                    label.textContent = timeOfDay(t + Number(label.dataset.recipeMinutes) * MIN, t) + ' 完工';
                });
            }
        }
        farm.last = Math.floor(t / MIN);
        hud();
    }
    if (!ledger) {
        return;
    }
    document.querySelectorAll('[data-due]').forEach((n) => {
        if (+n.dataset.due <= t && n.textContent !== '已完成') {
            openPanel(ledger);
            hud();
        } else {
            n.textContent = timeText(+n.dataset.due - t);
        }
    });
}
function init() {
    const testContext = document.createElement('canvas').getContext('webgl2');
    supports3D = Boolean(testContext);
    testContext?.getExtension('WEBGL_lose_context')?.loseContext();
    flat = !supports3D;
    save();
    paintAll();
    $('#waterworks').oncancel = (event) => {
        event.preventDefault();
        planIrrigation(ledger === 'canalQuiz' ? 'resumeCanals' : 'stopCanals');
    };
    watchFarm();
}
