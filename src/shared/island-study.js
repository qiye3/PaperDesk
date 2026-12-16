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
        const islandExam = Boolean(attempt.training?.islandId);
        for (const [index, part] of attempt.questions.entries()) {
            const source = corrections.source(state, attempt, part);
            const original =
                library.get(source.libraryQuestionId) ||
                state.questions.find(
                    (question) =>
                        question.paperOrigins?.length && corrections.matchesQuestion(source, question),
                );
            if (!part.score || (original?.deletedAt && !islandExam)) {
                continue;
            }
            // 岛屿试卷直接抽自题库。原题移入回收站也不改变结算和订正去重所用的编号。
            const origin = original?.id || JSON.stringify([source.paperKey, source.sourceQuestionId]);
            const key = islandExam ? source.sourceQuestionId : origin;
            if (!groups.has(key)) {
                groups.set(key, {key, original, score: 0, total: 0, complete: true, help: false, answered: []});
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
                row.answered.push(part.id);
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
    function needsCorrection(state, game, attempt, questionId) {
        const note = corrections.get(state, attempt.id, questionId);
        if (note?.completed && note.content.trim()) {
            return false;
        }
        return !game.previousNotes?.includes(note?.id);
    }
    function correctionTarget(state, game) {
        const library = new Map(state.questions.map(question => [question.id, question]));
        let fullScore;
        for (const attempt of state.attempts.slice().reverse()) {
            if (attempt.stage !== 'done' || attempt.training?.kind === 'calc') {
                continue;
            }
            const groups = outcomes(state, attempt, library);
            for (const row of groups.values()) {
                if (!payable(game, row.key, attempt)) {
                    continue;
                }
                const remaining = row.answered.filter(id => needsCorrection(state, game, attempt, id));
                const missed = attempt.questions.findIndex(part =>
                    remaining.includes(part.id) && attempt.questionGrades[part.id].score < part.score);
                if (missed >= 0) {
                    return {id: attempt.id, index: missed};
                }
                if (remaining.length && !fullScore) {
                    fullScore = {id: attempt.id, index: attempt.questions.findIndex(part => part.id === remaining[0])};
                }
            }
        }
        return fullScore;
    }
    function earnCoins(game, row, attempt, state) {
        if (!row.answered.length || !payable(game, row.key, attempt)) {
            return;
        }
        for (const questionId of row.answered) {
            const note = corrections.get(state, attempt.id, questionId);
            if (
                note?.completed &&
                note.content.trim() &&
                !game.previousNotes.includes(note.id) &&
                !game.ledger.some(entry => entry.attemptId === attempt.id && entry.questionId === questionId) &&
                Date.parse(note.updatedAt) >= Math.max(game.since, attempt.start)
            ) {
                game.corrected = game.corrected.filter((entry) => entry.key !== row.key);
                const credit = {key: row.key, at: Date.parse(note.updatedAt), attemptId: attempt.id, questionId};
                game.corrected.push(credit);
                game.ledger.push({...credit, amount: farm.correctionPay});
                game.coins += farm.correctionPay;
                return;
            }
        }
    }
    function correctionReward(game, state, metadata, settleNow) {
        const attempt = state.attempts.find(entry => entry.id === metadata.attemptId);
        if (!attempt || attempt.stage !== 'done' || attempt.training?.kind === 'calc') {
            return '';
        }
        const note = corrections.get(state, attempt.id, metadata.questionId);
        const paid = game.ledger.some(entry => {
            if (entry.attemptId) {
                return entry.attemptId === attempt.id && entry.questionId === metadata.questionId;
            }
            return entry.key === metadata.libraryQuestionId && entry.at === Date.parse(note?.updatedAt);
        });
        const receipt = '已到账 +' + farm.correctionPay + ' 金币';
        if (paid) {
            return receipt;
        }
        const library = new Map(state.questions.map(question => [question.id, question]));
        const groups = outcomes(state, attempt, library);
        const row = [...groups.values()].find(group => group.answered.includes(metadata.questionId));
        if (!row) {
            return '作答并评分后可赚订正金币';
        }
        prepareCorrections(game, state);
        if (game.previousNotes.includes(metadata.id)) {
            return '启用前的订正不重复计酬';
        }
        if (!payable(game, row.key, attempt)) {
            return '本题已计酬，满 30 天后新限时卷可再计';
        }
        if (settleNow && note?.completed && note.content.trim()) {
            const before = game.coins;
            earnCoins(game, {...row, answered: [metadata.questionId]}, attempt, state);
            if (game.coins > before) {
                return receipt;
            }
        }
        return '写下订正并标为完成 +' + farm.correctionPay + ' 金币';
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
        game.ledger.push({at: now, amount: -farm.archiveFee, label: '补开挑战 · ' + item.name});
        game.lastResult = null;
    }
    function matchesChallenge(game, attempt) {
        const challenge = game.challenge;
        return challenge && attempt.stage === 'done' && attempt.start >= game.since &&
            attempt.training?.islandId === challenge.id && attempt.training.kind === 'rush' &&
            !attempt.practice && attempt.minutes > 0 && attempt.minutes <= challenge.minutes &&
            !game.used.includes(attempt.id);
    }

    // 草稿、作答模式和标记都不能替代正式文本或附件。综合题按原题统计。
    function submission(attempt, ids) {
        const answered = new Set();
        for (const [index, part] of attempt.questions.entries()) {
            if (attempt.answers[index]?.trim() || attempt.attachments?.[index]?.length) {
                answered.add(part.sourceQuestionId || part.id);
            }
        }
        const originals = ids || [...new Set(attempt.questions.map(part => part.sourceQuestionId || part.id))];
        return originals.flatMap((id, index) => answered.has(id) ? [] : [index + 1]);
    }
    function awardItem(game, attempt, offer = game.offer) {
        if (!matchesChallenge(game, attempt) || game.receipts?.[attempt.id]) {
            return;
        }
        const {ids, archive, reward, promotion, destination} = game.challenge;
        const item = archive || reward || offer;
        if (!item?.name || (!archive && !reward && item.date !== localDay(attempt.start))) {
            return;
        }
        const missing = submission(attempt, ids);
        const {date, name} = item;
        const newItem = !missing.length && !game.collection.some(entry => entry.date === date);
        if (newItem) {
            game.collection.push({...item});
        }
        // 每次开考独立留存资格条件。下一场可以先开，上一场仍能按原条件结算。
        game.receipts ??= {};
        game.receipts[attempt.id] = {
            date, name, newItem, missing: missing[0], challengeId: game.challenge.id,
            ids, promotion, destination, archive: Boolean(archive), awaiting: true,
        };
    }
    function grantAccess(game, attempt, challenge, now) {
        game.used.push(attempt.id);
        for (const id of challenge.ids) {
            game.completed['q:' + id] = now;
        }
        if (challenge.promotion && challenge.promotion === farm.promotionDue(game)) {
            game.level = challenge.promotion;
            game.lastResult.promoted = challenge.promotion;
        }
        if (challenge.destination === game.islands.length) {
            game.qualified = challenge.destination;
        }
        // 多场分先后出来时，每张达标卷都保留一轮，不让后一张覆盖前一张。
        game.rounds = (game.rounds ?? Number(game.pass)) + 1;
        game.pass = true;
    }
    // 两道原题等权，小问先按原始分值合并。复盘和农场使用同一套达标判断。
    function accessResult(challenge, groups) {
        const rows = challenge.ids.map(id => groups.get(id));
        if (rows.some(row => !row?.complete)) {
            return {pending: true, label: '经营资格待评分'};
        }
        const scores = rows.map(row => row.help ? 0 : (row.score / row.total) * 50);
        const total = scores[0] + scores[1];
        const rule = challenge.promotion ? farm.promotionScore : {total: 60, each: 30};
        const unmet = [];
        // 临界分数向下显示，避免 29.975 被显示成已达标的 30。
        const show = value => Math.floor(value * 100) / 100;
        if (total < rule.total) {
            unmet.push('总分 ' + show(total) + '，需 ' + rule.total + ' 分');
        }
        if (challenge.promotion && scores[0] < rule.each) {
            unmet.push('第 1 题 ' + show(scores[0]) + '/50，需 ' + rule.each + ' 分');
        }
        if (scores[1] < rule.each) {
            unmet.push('主问题 ' + show(scores[1]) + '/50，需 ' + rule.each + ' 分');
        }
        let target = '经营';
        if (challenge.promotion) {
            target = 'Lv.' + challenge.promotion + ' 晋级';
        } else if (challenge.destination) {
            target = farm.names[challenge.destination] + '开岛';
        }
        const passed = unmet.length === 0;
        const label = target + (passed ? '达标' : '未达标');
        return {passed, scores, label, unmet, total: show(total)};
    }
    function reviewAccess(state, attempt, receipt) {
        if (receipt.finalAccess) {
            return receipt.finalAccess;
        }
        const groups = outcomes(state, attempt, new Map());
        return accessResult(receipt, groups);
    }
    function evaluate(game, attempt, groups, now) {
        const current = matchesChallenge(game, attempt);
        if (!current && !game.receipts?.[attempt.id]?.awaiting) {
            return;
        }
        if (current) {
            awardItem(game, attempt);
        }
        const receipt = game.receipts?.[attempt.id];
        const challenge = current ? game.challenge : receipt;
        const result = accessResult(challenge, groups);
        if (receipt) {
            receipt.awaiting = Boolean(result.pending);
            if (!result.pending && (result.passed || challenge.archive || !current)) {
                receipt.finalAccess = result;
            }
        }
        if (current || result.passed || game.lastResult?.id === attempt.id) {
            game.lastResult = {
                id: attempt.id, date: localDay(attempt.start), receipt, newItem: receipt?.newItem,
                archiveName: challenge.archive ? receipt?.name : undefined,
                ...result,
            };
        }
        if (result.passed) {
            grantAccess(game, attempt, challenge, now);
        } else if (challenge.archive && !result.pending) {
            game.used.push(attempt.id);
        }
        if (current && (result.passed || challenge.archive)) {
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
    function prepareCorrections(game, state) {
        game.previousNotes ??= (state.corrections || [])
            .filter((note) => note.completed && note.content.trim() && Date.parse(note.updatedAt) < game.since)
            .map((note) => note.id);
    }
    function refresh(game, state, now) {
        prepareCorrections(game, state);
        const date = localDay(now);
        settle(game, state, now);
        if (game.offer?.date !== date) {
            game.offer = newOffer(game, date);
        }
        if (game.challenge?.archive) {
            // 付费卷和存档分开恢复时，以交卷回执为准，避免遗失的场次永久挡住开考。
            const {archive, id} = game.challenge;
            const submitted = Object.values(game.receipts || {}).some(entry => entry.challengeId === id);
            if (!submitted && !state.attempts.some(attempt => attempt.training?.islandId === id)) {
                game.coins += farm.archiveFee;
                game.ledger.push({at: now, amount: farm.archiveFee, label: '场次缺失退款 · ' + archive.name});
            }
            game.challenge = null;
        }
        if (farm.playing(game, now)) {
            return;
        }
        if (
            game.challenge &&
            !game.challenge.ids.every((id) =>
                state.questions.some((question) => question.id === id && !question.deletedAt),
            )
        ) {
            game.challenge = null;
        }
        if (!game.challenge) {
            game.challenge = choose(game, state, date);
        } else if (!game.lastResult?.pending && !game.challenge.promotion) {
            // 普通考试可能在已有候选卷时触及关口。已交卷待评分的场次先结算。
            const opening = !game.challenge.destination && game.qualified === null &&
                game.level >= farm.islandLevels[game.islands.length];
            if (!opening && !farm.promotionDue(game)) {
                return;
            }
            const next = choose(game, state, date);
            if (next?.promotion || (next?.destination && !farm.promotionDue(game))) {
                game.challenge = next;
            }
        }
    }
    return {
        refresh, experience, choose, payable, startArchive, awardItem, matchesChallenge,
        submission, reviewAccess, correctionReward, correctionTarget,
    };
});
