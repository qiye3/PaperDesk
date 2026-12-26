// 岛上日期和天色取自北京时间。成熟时间始终比较绝对时间戳。
function islandTimeAt(now) {
    const date = PaperdeskTime.parts(now);
    const {hour, minute} = date;
    let phase = 'day';
    if (hour < 6 || hour >= 19) {
        phase = 'night';
    } else if (hour < 7) {
        phase = 'dawn';
    } else if (hour >= 17) {
        phase = 'dusk';
    }
    return {
        phase,
        hour: hour + minute / 60,
        clock: String(hour).padStart(2, '0') + ':' + String(minute).padStart(2, '0'),
        date: (date.month + 1) + '月' + date.day + '日',
        weekday: '周' + '日一二三四五六'[date.weekday],
        day: date.date,
        month: date.month,
    };
}

// 只在作物进入下一生长阶段或鸡蛋可领取时更新岛面，后台恢复后直接跳到当前进度。
function islandGrowth(cells, now) {
    let next = Infinity;
    const stages = [];
    for (const cell of Object.values(cells)) {
        if (!cell.due) {
            continue;
        }
        if (cell.due <= now) {
            stages.push(8);
            continue;
        }
        if (!cell.crop) {
            stages.push(0);
            next = Math.min(next, cell.due);
            continue;
        }
        const step = (cell.due - cell.at) / 8;
        const stage = Math.max(0, Math.floor((now - cell.at) / step));
        stages.push(stage);
        next = Math.min(next, Math.ceil(cell.at + (stage + 1) * step));
    }
    return {stages, next};
}

// 农时由本地时间决定。下一帧画不画，和下一格幼苗何时长高，分别计时。
const stillAfter = 45000;
let activeUntil = 0;
let sceneCovered = false;
let farmTimer = null;
let wallDue = Infinity;

function nextFarmTick(now) {
    let next = (Math.floor(now / MIN) + 1) * MIN;
    function consider(at) {
        if (at > now && at < next) {
            next = Math.ceil(at);
        }
    }
    for (const cell of Object.values(farm.cells)) {
        if (cell.crop && cell.at != null && cell.time > 0 && due(cell) > now) {
            const stage = Math.max(0, Math.floor((now - cell.at) / cell.time * 8));
            consider(cell.at + cell.time * (stage + 1) / 8);
        } else if (cell.b === 2) {
            consider(due(cell));
        }
    }
    for (const job of farm.jobs) {
        consider(job.start);
        if (bakingRecipes.includes(job.i)) {
            consider(ovenAt(job));
        }
        consider(job.done);
    }
    consider(nest(now)?.done);
    return next;
}

// 多数生产倒计时只显示到分钟，最后一分钟才进入秒数。
function countdownTick(now, at) {
    const left = at - now;
    if (!(left > 0)) {
        return Infinity;
    }
    const unit = left > MIN ? MIN : 1000;
    return at - (Math.ceil(left / unit) - 1) * unit;
}

function armWall() {
    clearTimeout(farmTimer);
    wallDue = Infinity;
    if (document.hidden) {
        return;
    }
    const now = farmNow();
    const tick = nextFarmTick(now);
    const clock = drill || drag || granary?.dragging || $('#bed-map').open;
    const lesson = granary && !granary.dragging && $('#granary').open ? granary.nextLesson : Infinity;
    wallDue = Math.min(tick, lesson, drill?.deadline ?? Infinity, clock ? now + 1000 : Infinity);
    if (ledger) {
        for (const label of document.querySelectorAll('#side [data-due]')) {
            wallDue = Math.min(wallDue, countdownTick(now, Number(label.dataset.due)));
        }
    }
    farmTimer = setTimeout(checkWall, Math.max(10, wallDue - now));
}

function checkWall() {
    refreshWall();
    armWall();
}

// 全岛重建后保留最后一次操作时间。农时更新只能补画一帧，不能让空闲动画重新常驻。
function farmInMotion() {
    return document.hasFocus() && (quiet || performance.now() < activeUntil);
}

// 只统计连续交互时的慢帧。静置省电、恢复窗口或偶发停顿都不应触发降档。
function islandLoad() {
    let pressure = 0;
    let light = false;
    return (ms, active) => {
        if (!active || ms > 95) {
            pressure = 0;
            light = false;
            return false;
        }
        pressure = Math.max(0, Math.min(90, pressure + (ms > 22 ? 4 : -1)));
        if (pressure >= 24) light = true;
        if (!pressure) light = false;
        return light;
    };
}

function islandFrames(draw, reduced, inMotion = farmInMotion, pace = null) {
    let raf = null;
    let dirty = false;
    let closed = false;
    let last = performance.now();
    let due = last;

    function moving() {
        return !reduced && !sceneCovered && inMotion();
    }
    function cancel() {
        if (raf !== null) {
            cancelAnimationFrame(raf);
            raf = null;
        }
    }
    function request() {
        if (raf === null && !closed && !document.hidden) {
            raf = requestAnimationFrame(frame);
        }
    }
    function frame() {
        raf = null;
        if (closed || document.hidden || (!dirty && !moving())) {
            return;
        }
        const now = performance.now();
        if (pace && !reduced) {
            const interval = pace(now);
            // 请求的重绘优先。以目标时刻累计，避免 60 Hz 下的微小抖动把 30 帧降到 20 帧。
            if (!dirty && now + 2 < due && now - last < interval * .75) {
                request();
                return;
            }
            due = !dirty && Math.abs(now - due) < interval * .45 ? due + interval : now + interval;
        }
        dirty = false;
        draw(Math.min(0.08, (now - last) / 1000));
        last = now;
        if (moving()) {
            // 直接跟随屏幕刷新，动画速度由实际帧间隔决定。
            request();
        }
    }
    function invalidate() {
        dirty = true;
        request();
    }
    function sync() {
        if (document.hidden || (!dirty && !moving())) {
            cancel();
        } else {
            request();
        }
    }
    return {
        start() {
            cancel();
            dirty = true;
            frame();
        },
        invalidate,
        sync,
        dispose() {
            closed = true;
            cancel();
        },
    };
}

function watchFarm() {
    const life = new AbortController();
    const options = {signal: life.signal, passive: true, capture: true};
    function interact() {
        const asleep = performance.now() >= activeUntil;
        activeUntil = performance.now() + stillAfter;
        if (asleep) {
            lens?.syncFrames?.();
        }
        if (farmNow() >= wallDue) {
            checkWall();
        }
    }
    function resume() {
        if (!document.hidden && document.hasFocus()) {
            activeUntil = performance.now() + stillAfter;
        }
        checkWall();
        lens?.syncFrames?.();
    }
    function syncPanels() {
        const covered = !$('#side').hidden || Boolean($('dialog[open]'));
        if (covered !== sceneCovered) {
            sceneCovered = covered;
            lens?.syncFrames?.();
        }
        armWall();
    }
    const overlays = new MutationObserver(syncPanels);
    for (const node of document.querySelectorAll('dialog, #side')) {
        overlays.observe(node, {attributeFilter: ['hidden', 'open']});
    }
    for (const key of ['pointermove', 'pointerdown', 'pointerup', 'wheel', 'keydown', 'click']) {
        document.addEventListener(key, interact, options);
    }
    document.addEventListener('visibilitychange', resume, options);
    window.addEventListener('pageshow', resume, options);
    window.addEventListener('focus', resume, {signal: life.signal});
    window.addEventListener('blur', () => lens?.syncFrames?.(), {signal: life.signal});
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change', () => {
        if (!flat) {
            paintAll();
        }
    }, {signal: life.signal});
    window.addEventListener('pagehide', (event) => {
        if (!event.persisted) {
            life.abort();
            overlays.disconnect();
            clearTimeout(farmTimer);
            lens?.dispose();
        }
    }, {signal: life.signal});
    resume();
}
