/* 按题汇总，缺失记录不补零。练习与限时的比较使用相同知识点、题型和难度。 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./daily-question.js'), require('./tags.js'), require('./mistakes.js'), require('./tutor.js'));
    } else {
        root.PaperdeskMastery = factory(root.PaperdeskDaily, root.PaperdeskTags, root.PaperdeskMistakes, root.PaperdeskTutor);
    }
})(globalThis, (daily, tags, mistakes, tutor) => {
    const inFolder = (q, folder) => !folder || q.folder === folder || q.folder?.startsWith(folder + '/');
    function dateOf(attempt) {
        if (attempt.date) {
            return attempt.date;
        }
        const timestamp = attempt.start || attempt.finishTime;
        return timestamp ? daily.localDate(timestamp) : '';
    }
    const average = values => values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : null;
    const ratio = (rows, test) => rows.length ? rows.filter(test).length / rows.length : null;
    const median = values => {
        const sorted = values.slice().sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length ? (sorted[mid] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2 : null;
    };

    function records(state, days, folder, now = new Date()) {
        const to = daily.localDate(now);
        const from = days ? daily.addDays(to, 1 - days) : '';
        const causes = mistakes.overrides(state);
        const rows = [];
        for (const a of state.attempts) {
            const date = dateOf(a);
            if (a.stage !== 'done' || (days && (date < from || date > to))) continue;
            a.questions.forEach((q, index) => {
                if (!inFolder(q, folder)) return;
                const grade = a.questionGrades?.[q.id];
                const scored = Number.isFinite(grade?.score) && q.score > 0;
                const visit = a.behavior?.rows?.[index];
                const seconds = visit?.seconds ?? a.times?.[index];
                const help = tutor.stats(a.tutoring?.[index] || []);
                const timed = !a.practice && (a.minutes > 0 || a.elapsed > 0);
                const known = timed || a.tutorTracked || help.used > 0;
                const independent = Boolean(known && !help.used);
                const calc = a.training?.kind === 'calc';
                const names = calc ? [q.title] : tags.questionTags(q);
                const electronic = a.modes?.[index] === 'electronic';
                const cause = causes.get(mistakes.identity(a.id, q.id))?.cause || grade?.diagnosis?.cause;
                rows.push({a, q, index, date, timed, calc, help, independent, scored, names, cause,
                    correct: scored && grade.score === q.score, score: scored ? grade.score : null,
                    seconds: seconds > 0 ? seconds : null,
                    visit: electronic && Number.isFinite(visit?.firstAt) ? visit : null,
                    key: q.stem?.trim() || q.id});
            });
        }
        return rows.sort((a,b) => b.date.localeCompare(a.date) || (b.a.start || 0) - (a.a.start || 0));
    }

    function summarize(rows) {
        const solo = rows.filter(r => r.scored && r.independent);
        // 同题取最近一次已评分且辅助状态已知的结果，防止反复练同一题抬高样本量。
        const recent = new Map();
        for (const row of rows) {
            if (row.scored && (row.independent || row.help.used) && !recent.has(row.key)) recent.set(row.key, row);
            if (recent.size === 10) break;
        }
        const sample = [...recent.values()];
        const rate = ratio(sample, r => r.independent && r.correct);
        const hard = sample.some(r => r.independent && r.correct && r.q.level >= 3);
        const status = sample.length < 3 ? '样本不足' : rate >= 0.85 && hard ? '熟练'
            : rate >= 0.65 ? '基本掌握' : '需要巩固';
        const reason = sample.length < 3 ? sample.length + ' / 3 道有效样本'
            : rate >= 0.85 && !hard ? '待验证中高难度' : '近期独立满分 ' + sample.filter(r => r.independent && r.correct).length + ' / ' + sample.length;
        return {status, reason, sample: sample.length, rate, solo: solo.length, accuracy: ratio(solo, r => r.correct),
            time: average(rows.map(r => r.seconds).filter(Boolean)), assisted: rows.filter(r => r.help.used).length};
    }

    function topics(state, rows, folder, byFolder) {
        const groups = new Map();
        function group(name) {
            if (!groups.has(name)) groups.set(name, {name, rows: [], fresh: []});
            return groups.get(name);
        }
        const directory = q => q.folder || '未分类';
        for (const row of rows) {
            const names = byFolder ? [directory(row.q)] : row.names;
            for (const name of names) group(name).rows.push(row);
        }
        const history = daily.practiceHistory(state);
        const today = daily.get(state, daily.localDate())?.questionId;
        const seen = new Set(state.attempts.flatMap(a => a.questions.map(q => q.stem?.trim()).filter(Boolean)));
        for (const q of state.questions) {
            if (q.deletedAt || !inFolder(q, folder)) continue;
            const names = byFolder ? [directory(q)] : tags.questionTags(q);
            const fresh = q.id !== today && !seen.has(q.stem?.trim()) && daily.isNew(q, daily.latestPractice(q, history));
            for (const name of names) {
                const item = group(name);
                if (fresh) item.fresh.push(q);
            }
        }
        return [...groups.values()].map(item => ({...item, ...summarize(item.rows)}))
            .sort((a,b) => Number(b.sample >= 3) - Number(a.sample >= 3) || (a.rate ?? 2) - (b.rate ?? 2)
                || b.rows.length - a.rows.length || a.name.localeCompare(b.name, 'zh'));
    }

    function comparison(rows) {
        const groups = new Map();
        for (const r of rows) {
            if (!r.independent || !r.scored || r.calc || !r.q.type || !r.q.level) continue;
            const topic = r.names.slice().sort()[0];
            if (!topic && (!r.q.folder || r.q.folder === '待整理')) continue;
            const key = JSON.stringify([topic || null, topic ? null : r.q.folder, r.q.type, r.q.level]);
            if (!groups.has(key)) groups.set(key, {name: topic || r.q.folder, type: r.q.type, level: r.q.level,
                free: new Map(), timed: new Map()});
            const pool = groups.get(key)[r.timed ? 'timed' : 'free'];
            if (!pool.has(r.key)) pool.set(r.key, r.correct);
        }
        const pairs = [...groups.values()].filter(g => g.free.size && g.timed.size).map(g => ({
            ...g, freeRate: ratio([...g.free.values()], Boolean), timedRate: ratio([...g.timed.values()], Boolean),
            weight: Math.min(g.free.size, g.timed.size),
        }));
        const count = pairs.reduce((n, g) => n + g.weight, 0);
        const weighted = key => count ? pairs.reduce((n, g) => n + g[key] * g.weight, 0) / count : null;
        return {pairs, count, free: weighted('freeRate'), timed: weighted('timedRate')};
    }

    function profile(rows) {
        const solo = rows.filter(r => r.independent && r.scored);
        const basic = solo.filter(r => !r.calc && r.q.level > 0 && r.q.level <= 2);
        const calc = solo.filter(r => r.calc);
        const practice = rows.filter(r => r.a.practice && (r.independent || r.help.used) && r.scored);
        const visits = rows.filter(r => r.timed && !r.calc && r.visit);
        const skipped = visits.filter(r => Number.isFinite(r.visit.skipAfter));
        const firstSkips = skipped.filter(r => r.visit.skipAfter === r.visit.firstStay);
        const delays = visits.filter(r => Number.isFinite(r.visit.firstInput)).map(r => r.visit.firstInput - r.visit.firstAt);
        const timed = rows.filter(r => r.timed && !r.calc && r.seconds && r.q.minutes > 0);
        const match = comparison(rows);
        const axis = (name, sample, test) => ({name, count: sample.length, rate: ratio(sample, test)});
        return {
            axes: [
                axis('基础知识', basic, r => r.correct),
                axis('计算能力', calc, r => r.correct),
                axis('独立思考', practice, r => r.independent && r.correct),
                axis('动手执行', visits, r => Number.isFinite(r.visit.firstInput)),
                axis('时间管理', timed, r => r.seconds <= r.q.minutes * 60),
                {name: '限时表现', count: match.count, rate: match.timed},
            ],
            match, delay: median(delays), skipped: ratio(visits, r => Number.isFinite(r.visit.skipAfter)),
            returned: ratio(firstSkips, r => r.visit.returns > 0), firstSkips: firstSkips.length,
            concept: solo.filter(r => !r.calc && !r.correct && r.cause === '知识理解').length,
            speed: median(calc.map(r => r.seconds).filter(Boolean)),
            helped: ratio(practice, r => r.help.used), overtime: ratio(timed, r => r.seconds > r.q.minutes * 60),
        };
    }
    return {records, summarize, topics, comparison, profile};
});
