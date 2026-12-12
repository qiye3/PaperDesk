/* 每日题目按本地日期固定；只从题库选题，作答与评分沿用原有记录。 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./corrections.js'), require('./grading.js'));
    } else {
        root.PaperdeskDaily = factory(root.PaperdeskCorrections, root.PaperdeskGrading);
    }
})(globalThis, (corrections, grading) => {
    const defaults = {folder: 'all', level: 'all', mode: 'mixed', showQuestion: true};
    const config = state => ({...defaults, ...state.settings?.dailyQuestion});
    const get = (state, date) => (state.dailyQuestions || []).find(record => record.date === date);

    function localDate(now = new Date()) {
        return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
    }

    function attemptFor(state, record) {
        if (!record?.attemptId) {
            return null;
        }
        if (state.active?.id === record.attemptId) {
            return state.active;
        }
        return state.attempts.find(attempt => attempt.id === record.attemptId) || null;
    }

    function practiceHistory(state) {
        const history = new Map();
        function remember(key, at, wrong) {
            const previous = history.get(key);
            if (!previous || at > previous.at) {
                history.set(key, {at, wrong});
            } else if (at === previous.at) {
                previous.wrong ||= wrong;
            }
        }
        for (const attempt of state.attempts) {
            const at = attempt.start || Date.parse(attempt.finishTime || attempt.date);
            for (const question of attempt.questions) {
                const source = corrections.source(state, attempt, question);
                const outcome = grading.outcome(attempt.questionGrades?.[question.id]?.score, question.score);
                const wrong = outcome === 'incorrect' || outcome === 'partial';
                if (source.libraryQuestionId) {
                    remember('library:' + source.libraryQuestionId, at, wrong);
                }
                remember(JSON.stringify([source.paperKey, source.sourceQuestionId, source.partId]), at, wrong);
            }
        }
        return history;
    }

    function latestPractice(question, history) {
        const records = [history.get('library:' + question.id)];
        for (const origin of question.paperOrigins || []) {
            records.push(history.get(JSON.stringify([origin.paperKey, origin.questionId, origin.partId || ''])));
            for (const part of question.subquestions || []) {
                records.push(history.get(JSON.stringify([origin.paperKey, origin.questionId, part.id])));
            }
        }
        const practiced = records.filter(Boolean).sort((left, right) => right.at - left.at);
        if (!practiced.length) {
            return null;
        }
        return {at: practiced[0].at, wrong: practiced.some(record => record.at === practiced[0].at && record.wrong)};
    }

    function candidates(state, date, excludedId) {
        const settings = config(state);
        const history = practiceHistory(state);
        const recentStart = new Date(date + 'T00:00:00');
        recentStart.setDate(recentStart.getDate() - 7);
        const recentIds = new Set((state.dailyQuestions || []).filter(record => record.date >= localDate(recentStart) && record.date <= date).map(record => record.questionId));
        const pool = [];
        for (const question of state.questions) {
            const inFolder = settings.folder === 'all' || question.folder === settings.folder || question.folder.startsWith(settings.folder + '/');
            if (question.deletedAt || question.id === excludedId || question.status === '已掌握' || !inFolder
                || settings.level !== 'all' && String(question.level) !== settings.level) {
                continue;
            }
            const previous = latestPractice(question, history);
            const review = previous?.wrong || ['未掌握', '部分掌握', '值得重做'].includes(question.status);
            if (settings.mode === 'new' && previous || settings.mode === 'review' && !review) {
                continue;
            }
            pool.push({question, previous, review, recent: recentIds.has(question.id) || Boolean(previous && previous.at >= recentStart.getTime())});
        }
        return pool;
    }

    function choose(state, date, replace = false, random = Math.random) {
        const existing = get(state, date);
        if (existing && (!replace || existing.attemptId)) {
            return existing;
        }
        const pool = candidates(state, date, replace ? existing?.questionId : null);
        const fresh = pool.filter(candidate => !candidate.recent);
        const available = fresh.length ? fresh : pool;
        const startedDays = (state.dailyQuestions || []).filter(record => record.date < date && record.attemptId).length;
        const reviewTurn = startedDays % 3 === 2;
        const rank = candidate => {
            if (reviewTurn && candidate.review) {
                return 0;
            }
            if (!candidate.previous) {
                return 1;
            }
            return candidate.review ? 2 : 3;
        };
        const bestRank = Math.min(...available.map(rank));
        const preferred = available.filter(candidate => rank(candidate) === bestRank);
        if (!preferred.length) {
            return null;
        }
        const {question} = preferred[Math.floor(random() * preferred.length)];
        const record = {
            date,
            questionId: question.id,
            title: question.title,
            folder: question.folder,
            level: question.level,
            minutes: question.minutes,
            attemptId: '',
        };
        state.dailyQuestions ??= [];
        state.dailyQuestions = state.dailyQuestions.filter(item => item.date !== date);
        state.dailyQuestions.push(record);
        return record;
    }

    function validate(state) {
        const settings = config(state);
        if (typeof settings.folder !== 'string' || !['all', '1', '2', '3', '4', '5'].includes(settings.level)
            || !['mixed', 'new', 'review'].includes(settings.mode) || typeof settings.showQuestion !== 'boolean') {
            throw Error('每日一题设置无效');
        }
        if (state.dailyQuestions === undefined) {
            return;
        }
        if (!Array.isArray(state.dailyQuestions)) {
            throw Error('每日一题记录须为数组');
        }
        const dates = new Set();
        for (const record of state.dailyQuestions) {
            if (!record || !/^\d{4}-\d{2}-\d{2}$/.test(record.date) || dates.has(record.date)
                || ['questionId', 'title', 'folder', 'attemptId'].some(field => typeof record[field] !== 'string')
                || !record.questionId || !Number.isFinite(record.level) || !Number.isFinite(record.minutes)) {
                throw Error('每日一题记录无效或日期重复');
            }
            dates.add(record.date);
        }
    }

    return {localDate, config, get, attemptFor, practiceHistory, latestPractice, candidates, choose, validate};
});
