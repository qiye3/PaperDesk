// 邮包按归档日和训练类型去重。既不改写作答，也不快进农场时钟。
const parcels = {
    calc: ['磨坊的回礼', '计算速练', '堆肥 × 2'],
    rush: ['赶集的顺风车', '限时抢分', '车票 × 1 · 委托或发船加价 50%，可留票'],
    mock: ['木匠的建材箱', '模拟考试', '农场工程或庭院布置可省 40 枚金币'],
    practice: ['小满的麦袋', '题库练习', '小麦 × 2'],
};
let desk;

function sendToDesk(wheatbay, save) {
    window.parent.postMessage({wheatbay, save}, '*');
}

function readPost() {
    return farm.mail.filter((stamp) => !farm.claimed.includes(stamp));
}

function rewardLabel(kind) {
    if (kind === 'mock' && farm.level === projects.length) {
        return '建材折现 40 枚金币';
    }
    return parcels[kind][2];
}

function claimedToday(kind, now) {
    return farm.claimed.some((stamp) =>
        stamp.endsWith('/' + kind) && Number(stamp.slice(0, 10).replaceAll('-', '')) === today(now),
    );
}

function suggestStudy(kind, now) {
    return !claimedToday(kind, now) && !readPost().some((stamp) => stamp.endsWith('/' + kind));
}

function collectPost(stamp, reopen = true) {
    if (!readPost().includes(stamp)) {
        return;
    }
    const [, kind] = stamp.split('/');
    if (kind === 'calc') {
        farm.fert += 2;
    } else if (kind === 'rush') {
        farm.express++;
    } else if (kind === 'practice') {
        farm.stock[1] += 2;
    } else if (kind === 'mock') {
        if (farm.level === projects.length) {
            farm.coins += 40;
        } else {
            farm.timber++;
        }
    }
    farm.claimed.push(stamp);
    undo = [];
    track(parcels[kind][0] + ' · ' + rewardLabel(kind));
    save();
    paintAll();
    if (reopen) {
        const onBench = ledger === 'cell' && (item(selected)?.b === benchId || (onDeck(selected) && isFlower(selected)));
        const stay = onBench || ['coop', 'bed', 'orders', 'dock', 'build', 'ride'].includes(ledger);
        openPanel(stay ? ledger : 'book');
    }
}

function postHTML() {
    const pending = readPost();
    if (!pending.length) {
        return '';
    }
    return (
        '<h3>栈桥来信</h3>' +
        pending
            .map((stamp) => {
                const [day, kind] = stamp.split('/');
                const [title, source] = parcels[kind];
                return line(
                    title,
                    day.slice(5) + ' · ' + source + '<br>' + rewardLabel(kind),
                    btn('claim/' + stamp, '拆开', 'positive'),
                );
            })
            .join('')
    );
}

function studyHTML() {
    const rush = desk.rushMinutes + ' 分钟' + (desk.autoGrade ? ' · AI 批改' : '');
    return (
        '<h3>PaperDesk</h3>' +
        line('计算速练', desk.calcMinutes + ' 分钟 · ' + parcels.calc[2], btn('desk/calc', '开始速练')) +
        line('限时抢分', rush + '<br>' + parcels.rush[2], btn('desk/rush', '开始挑战')) +
        line('模拟考试', rewardLabel('mock'), btn('desk/mock', '选择试卷')) +
        line('题库练习', parcels.practice[2], btn('desk/practice', '打开新题')) +
        '<details><summary>邮包从哪里来</summary><p>启用后，在 PaperDesk 任何入口完成练习并提交正式作答，每类每天会收到一封信。每日一题也算题库练习。信可以留着以后拆。</p></details>'
    );
}

function projectCost(project, useBox = true) {
    return project[1] - (useBox && farm.timber ? 40 : 0);
}

// 只给下一次主动进岛留一个位置。考试期间宿主会卸载农场，不运行计时器，也不接收题目。
function goStudy(kind, place = ledger) {
    const visit = {place: deckFocus && place === 'book' ? 'beacon' : place, kind};
    if (place === 'grain') {
        visit.choice = granary.choice;
        if (granary.skiff) {
            visit.skiff = granary.skiff;
        }
        visit.running = granary.running;
    } else if (place === 'bakery') {
        visit.recipe = bakery.recipe;
        visit.method = bakery.method;
        visit.running = bakery.running;
    } else if (place === 'shore') {
        visit.picks = shore.picks;
        visit.brush = shore.brush;
        visit.box = shore.box;
    } else if (place === 'sowing') {
        visit.choices = pickup.sowing;
    } else if (place === 'bed') {
        visit.bed = activeBed;
    } else if (place === 'dock') {
        visit.day = manifestDay;
        visit.tier = manifestTab;
    } else if (place === 'cell' || place === 'flower') {
        visit.plot = selected;
    }
    sendToDesk('save', JSON.stringify({...farm, visit}));
    sendToDesk(kind);
}

function returnToFarm(visit) {
    if (!visit) {
        return;
    }
    const {place, kind, plot, bed, tier, day} = visit;
    if (place === 'grain') {
        openGranary(farmNow(), visit);
    } else if (place === 'bakery' && farm.level >= 2) {
        openBakery(farmNow(), visit);
    } else if (place === 'shore') {
        openShore(farmNow(), visit);
    } else if (place === 'packing' || place === 'pickup' || place === 'sowing') {
        const now = farmNow();
        const expired = farm.waybill?.day !== today(now) && farm.waybill?.keys.some((key) => key.startsWith('d'));
        openPacking(now);
        if (expired) {
            renderPacking(now, '已换今日货单');
        } else if (place === 'sowing' && seedNeeds(pickupPlan(packingEstimate, now)).length) {
            pickup = {focus: null, sowing: visit.choices || {}, training: kind};
            showSowing(now);
        } else if (place === 'pickup' && packingEstimate.stops.length) {
            pickup = {focus: null, training: kind};
            showPickup(now);
        }
    } else if (place === 'row' && farm.nextCrop) {
        farm.nextCrop.kind = kind;
        hud();
    } else if (place === 'bed' && Number.isInteger(bed) && farm.beds[bed]?.plots.some(bedSoil)) {
        visitFlag(bed);
    } else if (place === 'deck' && farm.deckDraft) {
        openGarden(true);
    } else if (place === 'beacon' && farm.deck) {
        visitDeck(true);
    } else if (place === 'flower' && farm.deck && onDeck(plot) && isFlower(plot)) {
        visitDeck(true);
        selected = plot;
        flowerTraining = kind;
        openPanel('cell');
    } else if (place === 'cell' && (fields.includes(plot) || (farm.deck && onDeck(plot))) && item(plot)?.b === benchId) {
        if (onDeck(plot)) {
            visitDeck(true);
        }
        selected = plot;
        benchTraining = kind;
        openPanel('cell');
    } else if (place === 'dock') {
        if (Number.isInteger(tier) && loadNames[tier] && day === today(farmNow())) {
            manifestDay = day;
            manifestTab = tier;
        }
        openPanel('dock');
    } else if (place === 'garden' && farm.gardenDraft) {
        openGarden();
    } else if (place === 'orders' || place === 'coop' || place === 'ride') {
        openPanel(place);
    }
}

function welcome(event) {
    if (event.source !== window.parent || event.data?.wheatbay !== 'welcome') {
        return;
    }
    window.removeEventListener('message', welcome);
    desk = event.data;
    if (desk.save) {
        try {
            farm = JSON.parse(desk.save);
        } catch {
            document.getElementById('land').textContent = '农场存档无法读取，原存档已保留。';
            return;
        }
    }
    farm.nectar ??= 0; // 4.11.0 存档首次进入时从空蜜槽开始，已有蜂蜜保留。
    farm.shipments ??= {};
    farm.beds ??= emptyBeds();
    restoreWorkshop();
    farm.mail = [...new Set([...farm.mail, ...desk.letters])];
    const visit = farm.visit;
    delete farm.visit;
    init();
    returnToFarm(visit);
}
window.addEventListener('message', welcome);
sendToDesk('ready');
