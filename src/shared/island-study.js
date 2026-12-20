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
                if (written) (row.pending ??= []).push(index);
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
        let fullScore, pending;
        for (const attempt of state.attempts.slice().reverse()) {
            if (attempt.stage !== 'done' || attempt.training?.kind === 'calc') {
                continue;
            }
            const groups = outcomes(state, attempt, library);
            for (const row of groups.values()) {
                if (!payable(game, row.key, attempt)) {
                    continue;
                }
                if (!pending && row.pending) {
                    const index = row.pending.find(i => needsCorrection(state, game, attempt, attempt.questions[i].id));
                    if (index !== undefined) pending = {id: attempt.id, index, grading: true};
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
        return fullScore || pending;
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
        if (game.challenge.date !== localDay(now) || quote.date !== item.date ||
            quote.name !== item.name || quote.fee !== farm.archiveFee ||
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
        const owned = game.collection.some(entry => entry.date === date);
        const newItem = !missing.length && !owned;
        if (newItem) {
            game.collection.push({...item});
        }
        // 每次开考独立留存资格条件。下一场可以先开，上一场仍能按原条件结算。
        game.receipts ??= {};
        game.receipts[attempt.id] = {
            date, name, newItem, missing: owned ? undefined : missing[0], challengeId: game.challenge.id,
            ids, promotion, destination, archive: Boolean(archive), awaiting: Boolean(promotion || destination),
        };
    }
    function grantAccess(game, challenge) {
        if (challenge.promotion && challenge.promotion === farm.promotionDue(game)) {
            game.level = challenge.promotion;
            game.lastResult.promoted = challenge.promotion;
        }
        if (challenge.destination === game.islands.length) {
            game.qualified = challenge.destination;
        }
    }
    // 只有晋级和开岛卷需要判分。两道原题等权，小问先按原始分值合并。
    function accessResult(challenge, groups) {
        if (!challenge.promotion && !challenge.destination) {
            return null;
        }
        const target = challenge.promotion
            ? 'Lv.' + challenge.promotion + ' 晋级'
            : farm.names[challenge.destination] + '开岛';
        const rows = challenge.ids.map(id => groups.get(id));
        if (rows.some(row => !row?.complete)) {
            return {pending: true, label: target + '待评分'};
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
        const passed = unmet.length === 0;
        const label = target + (passed ? '达标' : '未达标');
        return {passed, scores, label, unmet, total: show(total)};
    }
    function reviewAccess(state, attempt, receipt) {
        if (!receipt.promotion && !receipt.destination) {
            return null;
        }
        if (receipt.finalAccess) {
            return receipt.finalAccess;
        }
        const groups = outcomes(state, attempt, new Map());
        return accessResult(receipt, groups);
    }
    function evaluate(game, attempt, groups) {
        const current = matchesChallenge(game, attempt);
        if (!current && !game.receipts?.[attempt.id]?.awaiting) {
            return;
        }
        if (current) {
            awardItem(game, attempt);
        }
        const receipt = game.receipts?.[attempt.id];
        const challenge = current ? game.challenge : receipt;
        // 交卷即换题。迟到的评分只按该场回执判定资格，不占用下一张卷。
        if (current) {
            game.used.push(attempt.id);
            for (const id of challenge.ids) {
                game.completed['q:' + id] = attempt.start;
            }
            game.challenge = null;
        }
        const result = accessResult(challenge, groups);
        if (receipt) {
            receipt.awaiting = Boolean(result?.pending);
            if (result && !result.pending) {
                receipt.finalAccess = result;
            }
        }
        if (current || result?.passed || game.lastResult?.id === attempt.id) {
            game.lastResult = {
                id: attempt.id, date: localDay(attempt.start), receipt, newItem: receipt?.newItem,
                ...result,
            };
        }
        if (result?.passed) {
            grantAccess(game, challenge);
        }
    }
    function advance(game) {
        while ((game.level + 1) % 10 !== 0 && game.xp >= farm.requiredXp(game.level + 1)) {
            game.level++;
        }
    }
    function settle(game, state) {
        prepareCorrections(game, state);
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
            const level = game.level;
            let xp = 0;
            for (const row of groups.values()) {
                xp += earnExperience(game, row, attempt);
                earnCoins(game, row, attempt, state);
            }
            evaluate(game, attempt, groups);
            if (xp || game.level !== level) {
                advance(game);
                // 仅归属本次新增奖励。旧存档中已计酬的原题不推测来源。
                const rewards = game.examRewards ??= {};
                const prior = Object.hasOwn(rewards, attempt.id) ? rewards[attempt.id] : {};
                const record = {...prior, xp: (prior.xp || 0) + xp};
                if (game.level > level) {
                    record.from ??= level;
                    record.level = game.level;
                }
                Object.defineProperty(rewards, attempt.id, {value: record, enumerable: true, configurable: true});
            }
        }
        advance(game);
    }
    function examRewards(game, attempt) {
        const record = game.examRewards?.[attempt.id];
        const coins = game.ledger.reduce((sum, entry) =>
            entry.attemptId === attempt.id && entry.amount > 0 && entry.questionId ? sum + entry.amount : sum, 0);
        const unlocks = [
            [3, '路灯'], [farm.islandLevels[1], '风车湾开岛挑战'],
            [7, '鸡舍'], [farm.islandLevels[2], '潮汐岛开岛挑战'],
        ].filter(([rank]) => record?.from < rank && rank <= record.level).map(([, name]) => name);
        return {xp: record?.xp || 0, level: record?.level, unlocks, coins, receipt: game.receipts?.[attempt.id]};
    }
    const subjects = [
        null,
        /微积分|导数|极限|积分|线性代数|矩阵|线代|calculus|algebra/i,
        /概率|随机|统计|probab|stochastic/i,
    ];
    function eligibleQuestions(state, date) {
        const dailyId = daily.get(state, date)?.questionId;
        return state.questions.filter(
            (question) =>
                !question.deletedAt &&
                question.id !== dailyId &&
                question.status !== '已掌握' &&
                question.minutes > 0 &&
                question.level >= 3 &&
                (question.subquestions?.length
                    ? question.subquestions.every((part) => part.score > 0)
                    : question.score > 0),
        );
    }
    function isHard(question) {
        return question.level >= 4 || question.minutes >= 30;
    }
    function challengeGap(state, date) {
        const eligible = eligibleQuestions(state, date);
        const hard = eligible.some(isHard);
        if (eligible.length >= 2 && hard) return '';
        if (!eligible.length) return '还缺 2 道 L3 以上题，其中 1 道需 L4 以上或建议用时至少 30 分钟';
        return hard ? '还缺 1 道 L3 以上题' : '还缺 1 道 L4 以上或建议用时至少 30 分钟的 L3 题';
    }
    function promotionGap(state, date) {
        const hard = eligibleQuestions(state, date).filter(isHard);
        if (!hard.length) return '还缺两题。至少一题为四级或五级，另一题也可用建议用时不少于 30 分钟的三级题。';
        if (!hard.some(question => question.level >= 4)) return '还缺一道四级或五级题作为主问题。';
        if (hard.length < 2) return '还缺一道四级或五级题，或建议用时不少于 30 分钟的三级题。';
        return '';
    }
    function choose(game, state, date, previousIds = []) {
        const avoid = new Set(previousIds);
        const recent = daily.midnight(date) - 30 * 86400000;
        const history = daily.practiceHistory(state);
        const upcoming = game.islands.length;
        const due = farm.promotionDue(game);
        const opening = game.qualified === null && game.level >= farm.islandLevels[upcoming];
        const eligible = eligibleQuestions(state, date);
        const ranked = eligible.map((question) => {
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
            // 北京零点优先轮换未开的卷。题库不足时宁可保留没做过的题，也不立刻重出上一卷。
            const last = game.completed['q:' + question.id] || 0;
            if (last > recent) {
                rank = avoid.has(question.id) ? 5 : 4;
            } else if (avoid.has(question.id)) {
                rank = 3;
            }
            return {question, rank, last, matches, random: Math.random()};
        });
        const hard = ranked.filter(({question}) => isHard(question));
        const priority = (a, b) =>
            a.rank - b.rank || a.last - b.last || Number(b.matches) - Number(a.matches) || a.random - b.random;
        // 晋级卷两题都要达到普通主问题的标准，且至少一道四级以上。
        // 题库不足时可做普通挑战，普通挑战不能代替晋级。
        const advanced = hard.filter((row) => row.question.level >= 4);
        const promotion = due && hard.length >= 2 && advanced.length ? due : null;
        const main = (promotion ? advanced : hard).sort(priority)[0];
        if (!main) {
            return null;
        }
        const others = (promotion ? hard : ranked).filter((row) => row.question.id !== main.question.id);
        others.sort(
            (a, b) =>
                a.rank - b.rank || a.last - b.last ||
                Math.abs(a.question.minutes - 15) - Math.abs(b.question.minutes - 15) ||
                a.random - b.random,
        );
        if (!others.length) {
            return null;
        }
        const first = others[0].question;
        const minutes = Math.max(15, Math.round((Number(main.question.minutes) + Number(first.minutes)) / 1.5));
        return {
            date,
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
        const date = localDay(now);
        const previous = game.challenge;
        settle(game, state);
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
        const test = game.challenge;
        const due = farm.promotionDue(game);
        const upcoming = game.islands.length;
        const opening = game.qualified === null && game.level >= farm.islandLevels[upcoming];
        // 保留当天预览。跨日、交卷、取得资格或题目移除后才重选。
        const dailyId = daily.get(state, date)?.questionId;
        if (!test || test.date !== date || test.ids.includes(dailyId) ||
            (test.promotion && test.promotion !== due) ||
            (test.destination && (!opening || test.destination !== upcoming)) ||
            !test.ids.every(id => state.questions.some(question =>
                question.id === id && !question.deletedAt && question.status !== '已掌握'))
        ) {
            game.challenge = choose(game, state, date, previous?.ids);
        } else if (!test.promotion && (due || (opening && !test.destination))) {
            // 在普通考试获得经验后也可能到达晋级或开岛条件。
            const next = choose(game, state, date);
            if (next?.promotion || (next?.destination && !due)) {
                game.challenge = next;
            }
        }
    }
    return {
        refresh, settle, examRewards, experience, choose, challengeGap, promotionGap, payable, startArchive, awardItem, matchesChallenge,
        submission, reviewAccess, correctionReward, correctionTarget,
    };
});
