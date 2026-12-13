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
function islandFrames(draw, reduced) {
    let raf = null;
    let later = null;
    let dirty = false;
    let closed = false;
    let last = performance.now();

    function moving() {
        return !reduced && !sceneCovered && document.hasFocus() &&
            (quiet || performance.now() < activeUntil);
    }
    function cancel() {
        cancelAnimationFrame(raf);
        clearTimeout(later);
        later = raf = null;
    }
    function request() {
        later = null;
        if (raf === null && !closed && !document.hidden) {
            raf = requestAnimationFrame(frame);
        }
    }
    function frame() {
        raf = null;
        if (closed || document.hidden || (!dirty && !moving())) {
            return;
        }
        dirty = false;
        const now = performance.now();
        draw(Math.min(0.08, (now - last) / 1000));
        last = now;
        if (moving()) {
            // 保持海浪和风车的原速。拖动、缩放和修改会直接请求下一帧。
            later = setTimeout(request, Math.max(0, 34 - (performance.now() - now)));
        }
    }
    function invalidate() {
        dirty = true;
        clearTimeout(later);
        request();
    }
    function sync() {
        if (document.hidden || (!dirty && !moving())) {
            cancel();
        } else if (later === null) {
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
