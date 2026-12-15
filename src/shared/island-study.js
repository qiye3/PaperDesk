(function (root, factory) {
    if (typeof module === 'object') {
        module.exports = factory(
            require('./island-farm.js'),
            require('./daily-question.js'),
            require('./corrections.js'),
            require('./tutor.js'),
        );
    } else {
        root.IslandStudy = factory(
            root.IslandFarm,
            root.PaperdeskDaily,
            root.PaperdeskCorrections,
            root.PaperdeskTutor,
        );
    }
})(globalThis, (farm, daily, corrections, tutor) => {
    const localDay = (time) => daily.localDate(new Date(time));
    function experience(question, ratio) {
        const points = [0, 2, 4, question.minutes > 20 ? 24 : 12, 32, 48][question.level] || 0;
        if (ratio <= 0) {
            return 0;
        }
        return ratio >= 0.6 ? points : points / 2;
    }
    function outcomes(state, attempt, library) {
        const groups = new Map();
        for (const [index, part] of attempt.questions.entries()) {
            const source = corrections.source(state, attempt, part);
            const original =
                library.get(source.libraryQuestionId) ||
                state.questions.find(
                    (question) =>
                        question.paperOrigins?.length && corrections.matchesQuestion(source, question),
                );
            if (!part.score || original?.deletedAt) {
                continue;
            }
            const key = original?.id || JSON.stringify([source.paperKey, source.sourceQuestionId]);
            if (!groups.has(key)) {
                groups.set(key, {key, original, score: 0, total: 0, complete: true, help: false, missed: []});
            }
            const row = groups.get(key);
            const score = attempt.questionGrades?.[part.id]?.score;
            const written = attempt.answers[index]?.trim() || attempt.attachments?.[index]?.length;
            row.help ||= tutor.stats(attempt.tutoring?.[index] || []).used > 0;
            row.total += part.score;
            if (!Number.isFinite(score)) {
                row.complete = false;
            } else if (written) {
                row.score += score;
                if (score < part.score) {
                    row.missed.push(part.id);
                }
            }
        }
        return groups;
    }
    function earnExperience(game, row, attempt) {
        const {original, score, total, complete, help} = row;
        if (
            !original ||
            !complete ||
            help ||
            !score ||
            game.paid.includes(original.id) ||
            attempt.start < game.since
        ) {
            return 0;
        }
        let points = experience(original, score / total);
        if (original.level <= 2) {
            const day = localDay(attempt.start);
            const basic = game.basic[day] || 0;
            points = Math.min(points, 8 - basic);
            game.basic[day] = basic + points;
        }
        game.paid.push(original.id);
        game.xp += points;
        return points;
    }
    // 同一道题再次计酬，要求上次订正后至少三十天再参加一次独立限时考试。
    function payable(game, key, attempt) {
        const last = game.corrected.find((entry) => entry.key === key);
        if (!last) {
            return true;
        }
        return !attempt.practice && attempt.minutes > 0 && attempt.start >= last.at + 30 * 86400000;
    }
    function earnCoins(game, row, attempt, state) {
        if (!row.missed.length || !payable(game, row.key, attempt)) {
            return;
        }
        for (const questionId of row.missed) {
            const note = corrections.get(state, attempt.id, questionId);
            if (
                note?.completed &&
                note.content.trim() &&
                !game.previousNotes.includes(note.id) &&
                Date.parse(note.updatedAt) >= Math.max(game.since, attempt.start)
            ) {
                game.corrected = game.corrected.filter((entry) => entry.key !== row.key);
                game.corrected.push({key: row.key, at: Date.parse(note.updatedAt)});
                game.coins += farm.correctionPay;
                return;
            }
        }
    }
    function startArchive(game, item, quote, now) {
        const blocked = farm.archiveBlock(game, item, now);
        if (blocked) {
            return blocked;
        }
        if (quote.date !== item.date || quote.name !== item.name || quote.fee !== farm.archiveFee ||
            quote.challengeId !== game.challenge.id) {
            return '物品或试卷有变化，请重新确认';
        }
        // 单独的考试编号绑定这份定稿，跨日批改也只结算这一件。
        const {ids, minutes} = game.challenge;
        game.challenge = {ids, minutes, id: crypto.randomUUID(), archive: item};
        game.coins -= farm.archiveFee;
        game.lastResult = null;
    }
    function grant(game, attempt, now) {
        const {challenge} = game;
        game.used.push(attempt.id);
        for (const id of challenge.ids) {
            game.completed['q:' + id] = now;
        }
        if (challenge.promotion) {
            game.level = challenge.promotion;
            game.lastResult.promoted = challenge.promotion;
        }
        if (challenge.destination === game.islands.length) {
            game.qualified = challenge.destination;
        }
        game.pass = true;
        const reward = challenge.archive || {...game.offer, date: localDay(now)};
        if (!game.collection.some(item => item.date === reward.date)) {
            game.lastResult.newItem = true;
            game.collection.push({...reward});
        }
        game.challenge = null;
    }
    // 两道原题等权，小问先按原始分值合并。限时卷不改原卷成绩。
    function evaluate(game, attempt, groups, now) {
        const challenge = game.challenge;
        if (
            !challenge ||
            attempt.training?.islandId !== challenge.id ||
            attempt.training.kind !== 'rush' ||
            attempt.practice ||
            !(attempt.minutes > 0 && attempt.minutes <= challenge.minutes) ||
            (challenge.promotion && challenge.promotion !== farm.promotionDue(game)) ||
            game.used.includes(attempt.id)
        ) {
            return;
        }
        const rows = challenge.ids.map((id) => groups.get(id));
        if (rows.some((row) => !row?.complete)) {
            game.lastResult = {id: attempt.id, pending: true, archiveName: challenge.archive?.name};
            return;
        }
        const scores = rows.map((row) => (row.help ? 0 : (row.score / row.total) * 50));
        const total = scores[0] + scores[1];
        const passed = challenge.promotion
            ? total >= farm.promotionScore.total && scores.every((score) => score >= farm.promotionScore.each)
            : total >= 60 && scores[1] >= 30;
        game.lastResult = {id: attempt.id, passed, scores};
        if (challenge.archive) {
            game.lastResult.archiveName = challenge.archive.name;
        }
        if (passed) {
            grant(game, attempt, now);
        } else if (challenge.archive) {
            // 一次费用只对应本场。再次补考必须重新确认，普通挑战不会发往期奖励。
            game.used.push(attempt.id);
            game.challenge = null;
        }
    }
    function settle(game, state, now) {
        const library = new Map(state.questions.map((question) => [question.id, question]));
        const attempts = state.attempts.filter(
            (attempt) => attempt.stage === 'done' && attempt.training?.kind !== 'calc',
        );
        const correctionsSince = new Set(
            (state.corrections || [])
                .filter((note) => Date.parse(note.updatedAt) >= game.since)
                .map((note) => note.attemptId),
        );
        for (const attempt of attempts.sort((a, b) => a.start - b.start)) {
            if (attempt.start < game.since && !correctionsSince.has(attempt.id)) {
                continue;
            }
            const groups = outcomes(state, attempt, library);
            for (const row of groups.values()) {
                earnExperience(game, row, attempt);
                earnCoins(game, row, attempt, state);
            }
            evaluate(game, attempt, groups, now);
        }
        // 旧档以已获得的等级为下限。晋级卷只放行一个关口，余量可继续升到下一关前。
        while ((game.level + 1) % 10 !== 0 && game.xp >= farm.requiredXp(game.level + 1)) {
            game.level++;
        }
    }
    const subjects = [
        null,
        /微积分|导数|极限|积分|线性代数|矩阵|线代|calculus|algebra/i,
        /概率|随机|统计|probab|stochastic/i,
    ];
    function choose(game, state, date) {
        const dailyId = daily.get(state, date)?.questionId;
        const history = daily.practiceHistory(state);
        const upcoming = game.islands.length;
        const due = farm.promotionDue(game);
        const opening = game.qualified === null && game.level >= farm.islandLevels[upcoming];
        const eligible = state.questions.filter(
            (question) =>
                !question.deletedAt &&
                question.id !== dailyId &&
                question.minutes > 0 &&
                question.level >= 3 &&
                (question.subquestions?.length
                    ? question.subquestions.every((part) => part.score > 0)
                    : question.score > 0),
        );
        const ranked = eligible
            .map((question) => {
                const previous = daily.latestPractice(question, history);
                const fresh = daily.isNew(question, previous);
                const matches =
                    opening &&
                    subjects[upcoming].test(
                        [question.folder, question.title, ...(question.tags || [])].join(' '),
                    );
                let rank = fresh ? 0 : 2;
                if (previous?.wrong) {
                    rank = 1;
                }
                if (Object.hasOwn(game.completed, 'q:' + question.id)) {
                    rank = 3;
                }
                return {question, rank, matches, random: Math.random()};
            })
            .filter(
                (row) =>
                    row.question.status !== '已掌握' &&
                    (row.rank !== 3 ||
                        daily.midnight(date) >=
                            game.completed['q:' + row.question.id] + 30 * 86400000),
            );
        const hard = ranked.filter(({question}) => question.level >= 4 || question.minutes >= 30);
        const priority = (a, b) =>
            a.rank - b.rank || Number(b.matches) - Number(a.matches) || a.random - b.random;
        // 晋级卷两题都要达到普通主问题的标准，且至少一道四级以上。
        // 题库不足时仍可经营，普通挑战不能代替晋级。
        const advanced = hard.filter((row) => row.question.level >= 4);
        const promotion = due && hard.length >= 2 && advanced.length ? due : null;
        const main = (promotion ? advanced : hard).sort(priority)[0];
        if (!main) {
            return null;
        }
        const others = (promotion ? hard : ranked).filter((row) => row.question.id !== main.question.id);
        others.sort(
            (a, b) =>
                a.rank - b.rank ||
                Math.abs(a.question.minutes - 15) - Math.abs(b.question.minutes - 15) ||
                a.random - b.random,
        );
        if (!others.length) {
            return null;
        }
        const first = others[0].question;
        const minutes = Math.max(15, Math.round((Number(main.question.minutes) + Number(first.minutes)) / 1.5));
        return {
            ids: [first.id, main.question.id],
            minutes,
            promotion,
            destination: opening && !promotion ? upcoming : null,
            id: crypto.randomUUID(),
        };
    }
    function newOffer(game, date) {
        if (game.collection.length === 0) {
            return {kind: 'duck', date, name: '提灯鸭', color: '金黄'};
        }
        const pool = ['seed', 'float'];
        if (game.level >= 9) {
            pool.push('shed');
        }
        if (game.level >= 7) {
            pool.push('hen');
        }
        const names = {seed: '穗麦', shed: '育苗房', float: '浮灯', hen: '母鸡'};
        const number = game.collection.length - 1;
        const kind = pool[number % pool.length];
        const color = ['薄荷绿', '湖蓝', '珊瑚红', '紫罗兰', '乳白', '金黄'][
            Math.floor(number / pool.length) % 6
        ];
        return {kind, date, name: color + names[kind], color};
    }
    function refresh(game, state, now) {
        game.previousNotes ??= (state.corrections || [])
            .filter((note) => note.completed && note.content.trim() && Date.parse(note.updatedAt) < game.since)
            .map((note) => note.id);
        const date = localDay(now);
        if (game.offer?.date !== date) {
            game.offer = newOffer(game, date);
        }
        settle(game, state, now);
        if (game.pass || farm.playing(game, now) || game.challenge?.archive) {
            return;
        }
        if (
            game.challenge &&
            !game.challenge.ids.every((id) =>
                state.questions.some((question) => question.id === id && !question.deletedAt),
            )
        ) {
            game.challenge = null;
            game.lastResult = null;
        }
        if (!game.challenge) {
            game.challenge = choose(game, state, date);
        } else if (farm.promotionDue(game) && !game.challenge.promotion && !game.lastResult?.pending) {
            // 普通考试可能在已有候选卷时触及关口。已交卷待评分的场次先结算。
            const next = choose(game, state, date);
            if (next?.promotion) {
                game.challenge = next;
                game.lastResult = null;
            }
        }
    }
    return {refresh, experience, choose, payable, startArchive};
});
