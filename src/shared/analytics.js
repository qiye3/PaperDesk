// 从原始场次按需汇总。未评分、未计时和无法判断是否空白的题目不补零。
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./daily-question.js'), require('./mistakes.js'));
    } else {
        root.PaperdeskAnalytics = factory(root.PaperdeskDaily, root.PaperdeskMistakes);
    }
})(globalThis, (daily, mistakes) => {
    function dateOf(attempt) {
        if (attempt.date) {
            return attempt.date;
        }
        if (attempt.start > 0) {
            return daily.localDate(new Date(attempt.start));
        }
        return attempt.finishTime?.slice(0, 10) || '';
    }

    function history(state, days = 0, now = new Date()) {
        const since = new Date(now);
        since.setDate(since.getDate() - days + 1);
        const from = days ? daily.localDate(since) : '';
        const to = daily.localDate(now);
        return state.attempts.filter(a => !a.practice && a.stage === 'done' &&
            (!days || (dateOf(a) >= from && dateOf(a) <= to)))
            .sort((a, b) => dateOf(b).localeCompare(dateOf(a)) || (b.start || 0) - (a.start || 0));
    }

    function summarize(attempts, folder = '', state = {}) {
        const overrides = mistakes.overrides(state);
        const metrics = {
            score: [0, 0], basic: [0, 0], calculation: [0, 0],
            efficiency: [0, 0], blank: [0, 0], over: [0, 0],
        };
        const sessions = [];
        const losses = new Map();
        let calculationErrors = 0;
        for (const attempt of attempts) {
            const before = Object.fromEntries(Object.entries(metrics).map(([key, pair]) => [key, pair.slice()]));
            const calc = attempt.training?.kind === 'calc';
            const timed = attempt.minutes > 0 || attempt.elapsed > 0;
            let count = 0, graded = 0, score = 0, total = 0, seconds = 0, timedCount = 0;
            for (const [index, question] of attempt.questions.entries()) {
                if (folder && question.folder !== folder && !question.folder?.startsWith(folder + '/')) {
                    continue;
                }
                count++;
                const grade = attempt.questionGrades?.[question.id];
                const duration = attempt.behavior?.rows?.[index]?.seconds ?? attempt.times?.[index];
                if (duration > 0) {
                    seconds += duration;
                    timedCount++;
                    if (question.minutes > 0) {
                        metrics.over[1]++;
                        metrics.over[0] += Number(duration > question.minutes * 60);
                    }
                }
                const electronic = attempt.modes?.[index] === 'electronic';
                const submitted = attempt.answers?.[index]?.trim() || attempt.attachments?.[index]?.length;
                if (submitted || electronic) {
                    metrics.blank[1]++;
                    metrics.blank[0] += Number(!submitted);
                }
                total += question.score;
                if (!Number.isFinite(grade?.score)) {
                    continue;
                }
                graded++;
                score += grade.score;
                const full = Number(grade.score === question.score);
                if (calc) {
                    metrics.calculation[1]++;
                    metrics.calculation[0] += full;
                } else if (question.level > 0 && question.level <= 2) {
                    metrics.basic[1]++;
                    metrics.basic[0] += full;
                }
                if (grade.score < question.score) {
                    const manual = overrides.get(mistakes.identity(attempt.id, question.id));
                    const cause = manual?.cause || grade.diagnosis?.cause || '待确认';
                    losses.set(cause, (losses.get(cause) || 0) + question.score - grade.score);
                    calculationErrors += Number(cause === '计算错误');
                }
            }
            if (!count) {
                continue;
            }
            const whole = count === attempt.questions.length;
            const legacy = whole && !attempt.questionGrades && Number.isFinite(attempt.grade?.score);
            if (legacy) {
                score = attempt.grade.score;
                total = attempt.grade.total ?? total;
            }
            const complete = (legacy || count === graded) && total > 0;
            const duration = whole ? attempt.elapsed : timedCount === count ? seconds : null;
            if (complete && timed && !calc) {
                // 统一成百分制，避免高分值的短卷主导长期表现。
                const percentage = score * 100 / total;
                metrics.score[0] += percentage;
                metrics.score[1] += 100;
                if (duration > 0) {
                    metrics.efficiency[0] += percentage;
                    metrics.efficiency[1] += duration / 60;
                }
            }
            const delta = Object.fromEntries(Object.entries(metrics).map(([key, pair]) =>
                [key, pair.map((value, i) => value - before[key][i])]));
            sessions.push({metrics: delta, attempt, date: dateOf(attempt), count, graded, score, total, complete, duration});
        }
        return {metrics, sessions, calculationErrors, losses: [...losses].sort((a, b) => b[1] - a[1])};
    }

    function recommend(state, date) {
        const recent = history(state).slice(0, 5);
        const {metrics, calculationErrors} = summarize(recent, '', state);
        const {basic, calculation, blank, over, score} = metrics;
        const plan = {recommendedDate: date, kind: 'rush', minutes: 15, pressure: '标准', level: '', strategy: '优先未做'};
        const practiced = daily.practiceHistory({...state, papers: state.papers || []});
        const dailyId = daily.get(state, date)?.questionId;
        const available = state.questions.filter(q => !q.deletedAt && q.minutes > 0 && q.id !== dailyId
            && daily.isNew(q, daily.latestPractice(q, practiced)));
        const hasBasic = available.some(q => q.level > 0 && q.level <= 2 && q.minutes <= 15);
        const prefix = '最近 ' + recent.length + ' 场，';
        if (!available.length || calculationErrors >= 3 || (calculation[1] >= 5 && calculation[0] < calculation[1] * 0.8)) {
            plan.kind = 'calc';
            plan.minutes = 5;
            plan.reason = !available.length ? '暂无其他新题，换一组新生成的计算题。' : calculationErrors >= 3
                ? prefix + calculationErrors + ' 题因计算失分。'
                : prefix + '速练答对 ' + calculation[0] + ' / ' + calculation[1] + ' 题。';
            plan.goal = '先稳住准确率，提交前核对符号和数量级。';
        } else if (blank[1] >= 4 && blank[0] >= blank[1] * 0.25) {
            plan.minutes = 10;
            plan.pressure = '宽松';
            plan.reason = prefix + blank[1] + ' 题中有 ' + blank[0] + ' 题空白。';
            plan.goal = '先完成有把握的题，每道题都留下一步有效作答。';
        } else if (hasBasic && basic[1] >= 3 && basic[0] < basic[1] * 0.8) {
            plan.level = '基础';
            plan.reason = prefix + '基础题全对 ' + basic[0] + ' / ' + basic[1] + ' 题。';
            plan.goal = '先拿稳基础分，最后留两分钟检查。';
        } else if (over[1] >= 3 && over[0] >= over[1] * 0.25) {
            plan.pressure = '紧张';
            plan.reason = prefix + over[0] + ' 题超过建议用时。';
            plan.goal = '这场题量偏多，卡住时先标记，优先拿能拿的分。';
        } else if (score[1] && score[0] >= score[1] * 0.8) {
            plan.strategy = '优先新题';
            plan.pressure = '紧张';
            if (available.some(q => q.level >= 3 && q.level < 4 && q.minutes <= 20)) {
                plan.level = '进阶';
            }
            plan.reason = prefix + '限时得分率 ' + Math.round(100 * score[0] / score[1]) + '%。';
            plan.goal = '优先挑战陌生题，练习快速找到第一步。';
        } else {
            plan.reason = '用一场短测练习分配时间。';
            plan.goal = '先完成会做的题，再回头处理卡住的题。';
        }
        return plan;
    }

    return {history, summarize, recommend};
});
