/* 到期列表从历史成绩派生。只保存用户的自评进度，不复制题干和作答。 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./mistakes.js'), require('./daily-question.js'), require('./corrections.js'));
    } else {
        root.PaperdeskReview = factory(root.PaperdeskMistakes, root.PaperdeskDaily, root.PaperdeskCorrections);
    }
})(globalThis, (mistakes, daily, corrections) => {
    const intervals = [1, 3, 7, 14, 30];
    const limit = 5;

    function addDays(date, days) {
        const next = new Date(date + 'T12:00:00');
        next.setDate(next.getDate() + days);
        return daily.localDate(next);
    }

    function sourceKey(source) {
        if (source.libraryQuestionId) {
            return JSON.stringify(['library', source.libraryQuestionId, source.partId]);
        }
        return JSON.stringify(['paper', source.paperKey || source.attemptId, source.sourceQuestionId, source.partId]);
    }

    function queue(state, date = daily.localDate(), records = mistakes.entries(state)) {
        const progress = state.settings?.reviewProgress || {};
        const done = Object.values(progress).filter(item => item.date === date).length;
        const groups = new Map();
        const mastered = new Map();
        for (const attempt of state.attempts) {
            for (const question of attempt.questions) {
                if (attempt.questionGrades?.[question.id]?.score === question.score && question.score > 0) {
                    const key = sourceKey(corrections.source(state, attempt, question));
                    mastered.set(key, Math.max(mastered.get(key) || 0, attempt.start || Date.parse(attempt.date) || 0));
                }
            }
        }
        for (const record of records) {
            const {question, attempt} = record;
            if (!question || question.deletedAt || !record.date) {
                continue;
            }
            const key = sourceKey(record);
            const at = attempt?.start || Date.parse(record.createdAt) || Date.parse(record.date);
            const grade = attempt?.questionGrades?.[question.id];
            if (mastered.get(key) > at || (grade && grade.score === question.score)) {
                continue;
            }
            const group = groups.get(key);
            const repeats = (group?.repeats || 0) + 1;
            if (group && group.at >= at) {
                group.repeats = repeats;
            } else {
                groups.set(key, {record, at, repeats, partial: grade?.score > 0});
            }
        }

        const due = [];
        const upcoming = [];
        for (const item of groups.values()) {
            const {record, repeats, partial} = item;
            const saved = progress[record.id];
            const stage = saved?.stage ?? (partial && repeats === 1 ? 1 : 0);
            if (stage >= intervals.length) {
                continue;
            }
            const when = addDays(saved?.date || record.date, intervals[stage]);
            const target = when <= date ? due : upcoming;
            target.push({...item, stage, when});
        }
        const priority = item => (item.record.question.level <= 2 ? 2 : 0) + Math.min(item.repeats, 3) + Number(!item.partial);
        due.sort((a, b) => priority(b) - priority(a) || a.when.localeCompare(b.when));
        upcoming.sort((a, b) => a.when.localeCompare(b.when));
        return {items: due.slice(0, Math.max(0, limit - done)), done, next: due.length ? addDays(date, 1) : upcoming[0]?.when};
    }

    function rate(state, id, remembered, date = daily.localDate()) {
        const item = queue(state, date).items.find(candidate => candidate.record.id === id);
        if (!item) {
            throw Error('今日复习安排已更新，请重新打开');
        }
        state.settings.reviewProgress ??= {};
        const stage = remembered ? item.stage + 1 : 0;
        state.settings.reviewProgress[id] = {stage, date};
        return stage < intervals.length ? addDays(date, intervals[stage]) : null;
    }

    return {queue, rate, limit};
});
