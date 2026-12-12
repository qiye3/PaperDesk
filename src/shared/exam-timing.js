/* 暂停保留真实开考时间，只顺延截止时间并扣除暂停时长。 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PaperdeskTiming = api;
    }
})(globalThis, () => {
    function isPaused(attempt) {
        return Number.isFinite(attempt?.pausedAt);
    }

    function effectiveNow(attempt, now) {
        return isPaused(attempt) ? attempt.pausedAt : now;
    }

    function elapsed(attempt, now) {
        return Math.max(0, (effectiveNow(attempt, now) - attempt.start - (attempt.pausedMilliseconds || 0)) / 1000);
    }

    function remaining(attempt, now) {
        const deadline = Number.isFinite(attempt.sectionDeadline) ? attempt.sectionDeadline : attempt.deadline;
        return Math.max(0, (deadline - effectiveNow(attempt, now)) / 1000);
    }

    function setPaused(attempt, paused, now) {
        if (isPaused(attempt) === paused) {
            return false;
        }
        if (paused) {
            attempt.pausedAt = now;
            attempt.elapsed = elapsed(attempt, now);
        } else {
            const duration = Math.max(0, now - attempt.pausedAt);
            attempt.pausedMilliseconds = (attempt.pausedMilliseconds || 0) + duration;
            if (Number.isFinite(attempt.deadline)) {
                attempt.deadline += duration;
            }
            if (Number.isFinite(attempt.sectionDeadline)) {
                attempt.sectionDeadline += duration;
                attempt.sectionPausedMilliseconds = (attempt.sectionPausedMilliseconds || 0) + duration;
            }
            attempt.pausedAt = null;
            attempt.elapsed = elapsed(attempt, now);
        }
        return true;
    }

    return {isPaused, effectiveNow, elapsed, remaining, setPaused};
});
