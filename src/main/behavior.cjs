// 用主进程已接收的状态变化累计选题时间。只存每题摘要，不保留输入过程。
const {elapsed} = require('../shared/exam-timing.js');

function initialize(attempt) {
    delete attempt.behavior;
    if (!attempt.practice) {
        attempt.behavior = {index: 0, entered: 0, rows: [{firstAt: 0, seconds: 0, returns: 0}]};
    }
}

function select(attempt, now, reason = 'jump') {
    const finish = reason === 'submit';
    const log = attempt.behavior;
    if (!log || log.index == null || (!finish && log.index === attempt.index)) {
        return;
    }
    const at = Math.max(log.entered, elapsed(attempt, now));
    const row = log.rows[log.index];
    const duration = at - log.entered;
    row.seconds += duration;
    row.firstStay ??= duration;
    if (reason === 'jump' && !attempt.answers[log.index].trim() && attempt.modes[log.index] === 'electronic') {
        row.skipAfter ??= row.seconds;
    }
    if (finish) {
        delete log.index;
        delete log.entered;
        return;
    }
    log.index = attempt.index;
    log.entered = at;
    const next = log.rows[log.index];
    if (next) {
        next.returns++;
    } else {
        log.rows[log.index] = {firstAt: at, seconds: 0, returns: 0};
    }
}

function update(previous, attempt, now) {
    if (!previous.behavior) {
        return;
    }
    const log = previous.behavior;
    const indices = log.index === attempt.index ? [log.index] : [log.index, attempt.index];
    const changed = indices.filter(i =>
        attempt.answers[i] !== previous.answers[i] || attempt.drafts[i] !== previous.drafts?.[i]);
    if (!changed.length && log.index === attempt.index) {
        return;
    }
    // 写盘失败时保留旧状态，避免重复累计回访。
    const rows = log.rows.slice();
    for (const index of indices) {
        if (rows[index]) {
            rows[index] = {...rows[index]};
        }
    }
    attempt.behavior = {...log, rows};
    select(attempt, now);
    const at = elapsed(attempt, now);
    for (const index of changed) {
        const row = rows[index];
        if (attempt.answers[index] !== (previous.answers[index] ?? '')) {
            if (attempt.answers[index].trim()) {
                row.firstInput ??= at;
            }
            row.lastEdit = at;
        }
        if (attempt.drafts[index]?.trim()) {
            row.drafted = true;
        }
    }
}

module.exports = {initialize, select, update};
