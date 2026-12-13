const benches = ['南窗', '北窗'];
const slotsPerBench = 3;

// 4.11.1 的两批作业都是立即开工。保留已经扣除的原料及原完工时间。
function restoreWorkshop() {
    farm.jobs.forEach((job, index) => {
        if (job.bench === undefined) {
            job.bench = index;
            job.start = job.done - crafts[job.i][3] * MIN;
            job.cost = crafts[job.i][2];
        }
    });
}

function jobsAt(bench, queue = farm.jobs) {
    return queue.filter((job) => job.bench === bench);
}

// 双窗合磨只产生一份点心。另一扇窗临时占一格，磨完就能接下一批。
function benchState(bench, now, queue = farm.jobs) {
    const jobs = jobsAt(bench, queue);
    const help = queue.find((job) => job.bench !== bench && job.assistUntil > now);
    const start = Math.max(now, jobs.at(-1)?.done ?? now, help?.assistUntil ?? now);
    const free = slotsPerBench - jobs.length - Number(Boolean(help));
    return {jobs, help, start, free};
}

function freeSlots(now) {
    return benches.reduce((total, _, bench) => total + benchState(bench, now).free, 0);
}

function ovenAt(job) {
    return job.done - crafts[job.i][3] * MIN;
}

function nextOpening(now, queue = farm.jobs) {
    let earliest = null;
    for (const bench of benches.keys()) {
        const {start, free} = benchState(bench, now, queue);
        if (free <= 0) {
            continue;
        }
        if (!earliest || start < earliest.start) {
            earliest = {bench, start};
        }
    }
    return earliest;
}

// 面粉不足时可以直接用小麦。磨出的中间产物只用于这一批，不再发到仓库。
function productionPlan(recipe, availableFlour = farm.stock[8]) {
    const [name, product, ingredients, minutes] = crafts[recipe];
    const flour = ingredients.find(([id]) => id === 8)?.[1] ?? 0;
    const milling = Math.max(0, flour - availableFlour);
    const cost = [];
    for (const [id, quantity] of ingredients) {
        const used = id === 8 ? quantity - milling : quantity;
        if (used > 0) {
            cost.push([id, used]);
        }
    }
    if (milling) {
        const [, , [[wheat, perBag]]] = crafts[0];
        cost.push([wheat, perBag * milling]);
    }
    const millingMinutes = milling * crafts[0][3];
    return {
        name,
        product,
        cost,
        millingMinutes,
        duration: minutes + millingMinutes,
        locked: flour > 0 && farm.level < 2,
    };
}

function enqueue(recipe, now) {
    const opening = nextOpening(now);
    const plan = productionPlan(recipe);
    if (!opening || plan.locked || !have(plan.cost)) {
        return false;
    }
    pay(plan.cost);
    farm.jobs.push({
        ...opening,
        i: recipe,
        cost: plan.cost,
        done: opening.start + plan.duration * MIN,
    });
    return true;
}

function cancelPending(index, now) {
    const job = farm.jobs[index];
    if (!job || job.start <= now) {
        return false;
    }
    // 后续批次仍在同一工作台。只缩短它们的等待，不跳过实际加工时间。
    const duration = job.done - job.start;
    for (const later of jobsAt(job.bench)) {
        if (later.start >= job.done) {
            later.start -= duration;
            later.done -= duration;
        }
    }
    for (const [id, quantity] of job.cost) {
        farm.stock[id] += quantity;
    }
    farm.jobs.splice(index, 1);
    return true;
}

function collectReady(now, announce = true) {
    const before = farm.stock.slice();
    const ready = farm.jobs.filter((job) => job.done <= now);
    if (!ready.length) {
        return false;
    }
    for (const job of ready) {
        farm.stock[crafts[job.i][1]]++;
    }
    farm.jobs = farm.jobs.filter((job) => job.done > now);
    if (announce) {
        const summary = gainLabel(before);
        track('工坊取货 · ' + summary);
        notify(summary);
    }
    return true;
}

function productionState(now) {
    return farm.jobs
        .map((job) => {
            if (job.done <= now) {
                return 'ready';
            }
            if (job.start > now) {
                return 'queued';
            }
            return now < ovenAt(job) ? 'mill' : 'active';
        })
        .join('/');
}

function timeOfDay(at, now) {
    return (today(now) === today(at) ? '' : '明天 ') + clockText(at);
}

function jobSlot(job, now) {
    if (!job) {
        return '<span class="slot empty" aria-label="空位"></span>';
    }
    const [, product] = crafts[job.i];
    const label = ico(product) + '<b>' + cropNames[product] + '</b>';
    if (job.done <= now) {
        return `<span class="slot ready">${label}<small>待取</small></span>`;
    }
    const finish = timeOfDay(job.done, now);
    if (job.start > now) {
        return `<button class="slot queued" data-op="cancelJob/${farm.jobs.indexOf(job)}"
            title="${timeOfDay(job.start, now)} 开始 · 点击撤单并退还原料">
            ${label}<small>${finish} 完工</small><em>撤单</em></button>`;
    }
    return `<span class="slot active" title="${finish} 完工">${label}<small>${live(job.done)}</small></span>`;
}

function schedulePanel(now) {
    const ready = farm.jobs.filter((job) => job.done <= now).length;
    const rows = benches.map((name, bench) => {
        const {jobs, help, free} = benchState(bench, now);
        const slots = jobs.map((job) => jobSlot(job, now));
        if (help) {
            const position = jobs.filter((job) => job.done <= now).length;
            slots.splice(position, 0, `<span class="slot active">${ico(8)}<b>合磨</b><small>${live(help.assistUntil)}</small></span>`);
        }
        slots.push(...Array.from({length: free}, () => jobSlot(null, now)));
        return `<div class="bench"><strong>${name}</strong>${slots.join('')}</div>`;
    });
    const collect = ready ? btn('collectReady', '取货 × ' + ready, 'positive') : '';
    return `<section class="workshop">
        <div class="workshop-title"><b>风车工坊</b>${btn('workshopQuiz', '算算这批货')}${collect}</div>
        ${rows.join('')}
    </section>`;
}

function recipeRow(recipe, opening, now) {
    const plan = productionPlan(recipe);
    const headline = ico(plan.product) + plan.name + ' · ' + plan.duration + ' 分';
    if (plan.locked) {
        return line(headline, inv(crafts[recipe][2], true), btn('farm', '建烘焙坊'));
    }
    let action = '已排满';
    if (opening) {
        const finish = timeOfDay(opening.start + plan.duration * MIN, now);
        const label = opening.start === now ? '开工' : '排队';
        action = `${label}<small data-recipe-minutes="${plan.duration}">${finish} 完工</small>`;
    }
    const milling = plan.millingMinutes ? '先磨粉 · ' : '';
    const details = milling + inv(plan.cost, true) + recipeCost(plan.product, plan.cost);
    return line(headline, details, btn('job/' + recipe, action, 'make-job', !opening || !have(plan.cost)));
}

// 速算快照冻结出题时的当日价格与等待分钟，避免倒计时过程中答案改变。
function workshopQuestions(now) {
    const recent = farm.jobs.at(-1);
    const recipe = recent?.i ?? 0;
    const [name, product, ingredients, length] = crafts[recipe];
    const cost = recent?.cost ?? ingredients;
    const extra = recent?.assistUntil ? crafts[0][3] : 0;
    const duration = recent ? Math.round((recent.done - recent.start) / MIN) + extra : length;
    const quantity = 2 + Math.floor(Math.random() * 4);
    const raw = cost.reduce((sum, [id, amount]) => sum + price(id) * amount, 0);
    const formula = cost.map(([id, amount]) => amount + ' × ' + price(id)).join(' + ');
    const items = cost.map(([id, amount]) => `${cropNames[id]} ${amount} 份，每份 ${price(id)} 枚`);
    const sell = price(product);
    const waits = benches.map((_, bench) => {
        const {start} = benchState(bench, now);
        return Math.ceil((start - now) / MIN);
    });
    return [
        [
            `做一批${name}要用${items.join('，')}。直接卖原料能得多少枚？`,
            raw,
            formula,
            {title: '原料估价', product, unit: '枚'},
        ],
        [
            `每批成品卖 ${sell} 枚，原料值 ${raw} 枚。加工 ${quantity} 批，和直接卖原料相差多少枚？`,
            Math.abs(sell - raw) * quantity,
            `|${sell} − ${raw}| × ${quantity}`,
            {title: '这批货的差价', product, unit: '枚'},
        ],
        [
            `南窗还忙 ${waits[0]} 分钟，北窗还忙 ${waits[1]} 分钟。取货不计时。用一扇窗再做一批${name}要 ${duration} 分钟，最早几分钟后能拿到？`,
            Math.min(...waits) + duration,
            `min(${waits[0]}, ${waits[1]}) + ${duration}`,
            {title: '赶上交货', product, unit: '分钟'},
        ],
    ];
}
