// 邮包按归档日和训练类型去重。既不改写作答，也不快进农场时钟。
const parcels = {
    calc: ['磨坊的回礼', '计算速练', '堆肥 × 2'],
    rush: ['赶集的顺风车', '限时抢分', '下笔村民委托加价 50%，也可用于发船'],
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
        openPanel(['coop', 'bed', 'orders', 'dock', 'build'].includes(ledger) ? ledger : 'book');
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
        postHTML() +
        '<h3>PaperDesk</h3>' +
        line('计算速练', desk.calcMinutes + ' 分钟 · ' + parcels.calc[2], btn('desk/calc', '开始速练')) +
        line('限时抢分', rush + '<br>' + parcels.rush[2], btn('desk/rush', '开始挑战')) +
        line('模拟考试', rewardLabel('mock'), btn('desk/mock', '选择试卷')) +
        line('题库练习', parcels.practice[2], btn('desk/practice', '打开新题')) +
        '<details><summary>邮包从哪里来</summary><p>启用后，在 PaperDesk 任何入口完成练习并提交正式作答，每类每天会收到一封信。每日一题也算题库练习。信可以留着以后拆。</p></details>'
    );
}

function projectCost(project) {
    return project[1] - (farm.timber ? 40 : 0);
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
    init();
}
window.addEventListener('message', welcome);
sendToDesk('ready');
