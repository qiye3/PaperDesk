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
    // 首次结算冻结本轮原题。删除的未完成目标由新题补位，历史完成记录永久保留。
    function prepareRound(game, state) {
        const active = new Set(state.questions.filter(q => !q.deletedAt).map(q => q.id));
        if (!game.round?.length) {
            game.round = [...active];
            game.legacyXp ??= game.xp;
            game.reviewed ??= [];
        }
        const reviewed = new Set(game.reviewed);
        const paid = new Set(game.paid);
        const keep = game.round.filter(id => active.has(id) || (reviewed.has(id) && paid.has(id)));
        const ids = new Set(keep);
        if (ids.size < game.round.length) {
            for (const id of active) {
                ids.add(id);
                if (ids.size === game.round.length) break;
            }
            game.round = [...ids];
        }
        game.roundSize = ids.size;
        game.xp = game.round.filter(id => paid.has(id)).length * xpPerOriginal;
        game.reviewCount = game.round.filter(id => reviewed.has(id)).length;
        return {ids, paid, reviewed};
    }
    const xpPerOriginal = 10;
    function independentAnswer(row) {
        return row.complete && !row.help && row.answered.length > 0;
    }
    function earnExperience(game, row, attempt, state, round) {
        const id = row.original?.id;
        if (!round.ids.has(id) || !row.answered.length) return 0;
        if (!round.reviewed.has(id) && row.answered.some(part => {
            const note = corrections.get(state, attempt.id, part);
            return note?.completed && note.content.trim();
        })) {
            round.reviewed.add(id);
            game.reviewed.push(id);
            game.reviewCount++;
        }
        if (!independentAnswer(row) || round.paid.has(id)) {
            return 0;
        }
        round.paid.add(id);
        game.paid.push(id);
        game.xp += xpPerOriginal;
        return xpPerOriginal;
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
    function roundTarget(state, game) {
        const library = new Map(state.questions.map(q => [q.id, q]));
        const reviewed = new Set(game.reviewed);
        const missing = new Set(game.round.filter(id => !reviewed.has(id)));
        let grading;
        for (const attempt of state.attempts) {
            if (attempt.stage !== 'done' || attempt.training?.kind === 'calc') continue;
            for (const row of outcomes(state, attempt, library).values()) {
                if (!missing.has(row.original?.id)) continue;
                if (row.answered.length) {
                    const index = attempt.questions.findIndex(q => row.answered.includes(q.id));
                    return {id: attempt.id, index, mode: 'correction'};
                }
                if (row.pending && !grading) grading = {id: attempt.id, index: row.pending[0], mode: 'grading'};
            }
        }
        return grading || {question: game.round.find(id => !game.paid.includes(id))};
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
        if (game.challenge.rule) {
            game.receipts ??= {};
            game.receipts[attempt.id] = {ids, promotion, destination, rule: game.challenge.rule,
                challengeId: game.challenge.id, awaiting: true};
            return;
        }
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
            if (challenge.promotion === 100) {
                game.finalPassed = true;
                if (game.reviewCount < game.roundSize) return;
            }
            game.level = challenge.promotion;
            game.lastResult.promoted = challenge.promotion;
        }
        if (challenge.destination === game.islands.length) {
            game.qualified = challenge.destination;
        }
    }
    // 只有晋级和开岛卷需要判分。各原题等权，小问先按原始分值合并。
    function accessResult(challenge, groups) {
        if (!challenge.promotion && !challenge.destination) {
            return null;
        }
        const target = challenge.promotion
            ? 'Lv.' + challenge.promotion + ' 晋级'
            : farm.names[challenge.destination] + '开岛';
        const rows = challenge.ids.map(id => groups.get(id));
        if (rows.some(row => !row || (!row.complete && (!challenge.rule || row.pending)))) {
            return {pending: true, label: target + '待评分'};
        }
        if (challenge.rule) {
            const {total, mains} = challenge.rule;
            const rates = rows.map(row => row.help ? 0 : row.score / row.total);
            const score = 100 * rates.reduce((sum, rate) => sum + rate, 0) / rates.length;
            const unmet = [];
            if (score + 1e-9 < total) unmet.push('总分 ' + Math.floor(score * 100) / 100 + '，需 ' + total);
            rates.forEach((rate, index) => {
                const minimum = challenge.promotion ? 50 : index >= rates.length - mains ? 60 : 0;
                if (rate * 100 + 1e-9 < minimum) unmet.push('第 ' + (index + 1) + ' 题需达到 ' + minimum + '%');
            });
            const passed = !unmet.length;
            return {passed, label: target + (passed ? '达标' : '未达标'), unmet, total: Math.floor(score * 100 + 1e-7) / 100};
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
            game.challenge = challenge.rule ? game.savedDaily || null : null;
            delete game.savedDaily;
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
        if (result) {
            game.accessResults ??= {};
            const key = challenge.promotion ? 'promotion' : challenge.destination;
            game.accessResults[key] = {id: attempt.id, promotion: challenge.promotion, ...result};
        }
        if (result?.passed) {
            grantAccess(game, challenge);
        }
    }
    function advance(game) {
        if (!game.roundSize) return;
        if (game.finalPassed && game.reviewCount === game.roundSize && game.xp >= game.roundSize * xpPerOriginal) game.level = 100;
        while (game.level < 100 && (game.level + 1) % 10 !== 0 &&
            game.xp >= farm.requiredXp(game.level + 1, game.roundSize)) {
            game.level++;
        }
    }
    function earnDaily(game, attempt, pending) {
        const {dailyDate, start} = attempt;
        const record = pending.get(dailyDate);
        if (!record || record.attemptId !== attempt.id || start < game.since) return;

        // 按北京开题日区分补做，跨夜提交仍按开题时的奖励结算。
        const opened = localDay(start);
        if (dailyDate > opened) return;
        const part = attempt.questions.find((item, index) =>
            (item.sourceQuestionId || item.id) === record.questionId &&
            (attempt.answers[index]?.trim() || attempt.attachments?.[index]?.length));
        if (!part) return;

        const makeup = dailyDate < opened;
        const amount = makeup ? farm.makeupPay : farm.dailyPay;
        // 订正按 questionId 去重，每日奖励使用单独的作答定位字段。
        game.ledger.push({
            dailyDate, dailyPartId: part.id, attemptId: attempt.id, makeup, amount,
            at: Date.parse(attempt.finishTime) || start,
        });
        game.coins += amount;
        pending.delete(dailyDate);
    }
    function settle(game, state) {
        prepareCorrections(game, state);
        const round = prepareRound(game, state);
        const sources = new Map(Object.entries(game.xpSources || {}));
        const historical = new Map();
        const library = new Map(state.questions.map((question) => [question.id, question]));
        const attempts = state.attempts.filter(
            (attempt) => attempt.stage === 'done' && attempt.training?.kind !== 'calc',
        );
        const pendingDaily = new Map((state.dailyQuestions || []).map(record => [record.date, record]));
        for (const entry of game.ledger) {
            if (entry.dailyDate) pendingDaily.delete(entry.dailyDate);
        }
        for (const attempt of attempts.sort((a, b) => a.start - b.start)) {
            if (attempt.dailyDate) earnDaily(game, attempt, pendingDaily);
            const groups = outcomes(state, attempt, library);
            const level = game.level;
            let xp = 0;
            for (const row of groups.values()) {
                xp += earnExperience(game, row, attempt, state, round);
                earnCoins(game, row, attempt, state);
                // 旧档只有领过经验的原题编号。先匹配启用后的首场有效作答，再用启用前的历史补缺。
                const id = row.original?.id;
                if (round.ids.has(id) && round.paid.has(id) && !sources.has(id) && independentAnswer(row)) {
                    if (attempt.start >= game.since) {
                        sources.set(id, attempt.id);
                    } else if (!historical.has(id)) {
                        historical.set(id, attempt.id);
                    }
                }
            }
            evaluate(game, attempt, groups);
            if (xp || game.level !== level) {
                advance(game);
                if (attempt.start < game.since || (game.examRewards?.[attempt.id]?.xp && !game.roundReady)) continue;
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
        for (const [id, attemptId] of historical) {
            if (!sources.has(id)) {
                sources.set(id, attemptId);
            }
        }
        game.xpSources = Object.fromEntries(sources);
        game.roundReady = true;
        advance(game);
    }
    function examRewards(game, attempt) {
        const record = game.examRewards?.[attempt.id];
        // 复盘展示本轮已计入总经验的原题贡献，旧流水只记录当次增量。
        const paid = new Set(game.paid);
        const credited = (game.round || []).filter(id =>
            paid.has(id) && game.xpSources?.[id] === attempt.id);
        const xp = credited.length * xpPerOriginal;
        const coins = game.ledger.reduce((sum, entry) =>
            entry.attemptId === attempt.id && entry.amount > 0 && entry.questionId ? sum + entry.amount : sum, 0);
        const milestones = [...farm.milestones];
        for (let island = 1; island < farm.names.length; island++) {
            milestones.push([farm.islandLevels[island], farm.names[island] + '开岛挑战']);
        }
        const unlocks = milestones
            .sort((a, b) => a[0] - b[0])
            .filter(([rank]) => record?.from < rank && rank <= record.level)
            .map(([, name]) => name);
        const dailyReward = attempt.dailyDate && game.ledger.find(entry =>
            entry.dailyDate === attempt.dailyDate && entry.attemptId === attempt.id);
        return {xp, level: record?.level, unlocks, coins, dailyReward, receipt: game.receipts?.[attempt.id]};
    }
    const subjects = [
        null,
        /微积分|导数|极限|积分|线性代数|矩阵|线代|calculus|algebra/i,
        /概率|随机|统计|probab|stochastic/i,
        /最优化|优化|数值分析|数值计算|optimi[sz]ation|numerical/i,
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
    const specs = {
        promotion: {count: 4, minutes: 60, hard: 2, mains: 0, total: 75},
        1: {count: 5, minutes: 90, hard: 3, mains: 1, total: 75},
        2: {count: 6, minutes: 120, hard: 4, mains: 2, total: 80},
        3: {count: 7, minutes: 150, hard: 5, mains: 3, total: 85},
    };
    function qualification(game, state, kind, date) {
        const rule = specs[kind];
        const promotion = kind === 'promotion' ? farm.promotionDue(game) : null;
        const destination = promotion ? null : Number(kind);
        if (!rule || (!promotion && !(destination === game.islands.length &&
            game.level >= farm.islandLevels[destination] && game.qualified === null))) return null;
        const {count, minutes, hard, mains} = rule;
        const today = daily.get(state, date)?.questionId;
        const pool = state.questions.filter(q => !q.deletedAt && q.id !== today &&
            q.level >= 3 && q.minutes > 0 && (q.subquestions?.length ? q.subquestions.every(p => p.score > 0) : q.score > 0));
        const short = mains - pool.filter(q => q.level >= 5).length;
        if (short > 0) return {gap: '还缺 ' + short + ' 道 L5 题'};
        const missing = hard - pool.filter(q => q.level >= 4).length;
        if (missing > 0) return {gap: '还缺 ' + missing + ' 道 L4 以上题'};
        if (pool.length < count) return {gap: '还缺 ' + (count - pool.length) + ' 道 L3 以上题'};
        const paid = new Set(game.paid);
        // 同题量、难度组合和时长只留最优候选，倒序保证每题只选一次。
        const slots = Array.from({length: count + 1}, () => new Map());
        slots[0].set(0, {list: [], time: 0, high: 0, top: 0, rank: 0});
        for (const q of pool) {
            const theme = destination && subjects[destination].test([q.folder, q.title, ...(q.tags || [])].join(' '));
            const weight = (game.completed['q:' + q.id] ? 0 : paid.has(q.id) ? 2 : 4) + (theme ? 1 : 0) + Math.random();
            for (let n = count; n > 0; n--) {
                for (const prev of slots[n - 1].values()) {
                    const time = prev.time + Math.ceil(q.minutes);
                    if (time > minutes * 1.25) continue;
                    const high = Math.min(hard, prev.high + Number(q.level >= 4));
                    const top = Math.min(mains, prev.top + Number(q.level >= 5));
                    if (high + count - n < hard || top + count - n < mains) continue;
                    const key = time * 100 + high * 10 + top;
                    const rank = prev.rank + weight;
                    if (slots[n].get(key)?.rank >= rank) continue;
                    slots[n].set(key, {list: [...prev.list, q], time, high, top, rank});
                }
            }
        }
        const best = [...slots[count].values()].filter(row => row.time >= minutes).sort((a,b) => b.rank - a.rank)[0];
        if (!best) return {gap: '缺少可组合为 ' + minutes + '–' + Math.floor(minutes * 1.25) + ' 分钟的题目'};
        const ids = best.list.sort((a,b) => a.level - b.level).map(q => q.id);
        return {ids, minutes, promotion, destination, date, rule, id: crypto.randomUUID()};
    }
    function choose(game, state, date, previousIds = []) {
        const avoid = new Set(previousIds);
        const recent = daily.midnight(date) - 30 * 86400000;
        const history = daily.practiceHistory(state);
        const eligible = eligibleQuestions(state, date);
        const ranked = eligible.map((question) => {
            const previous = daily.latestPractice(question, history);
            const fresh = daily.isNew(question, previous);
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
            return {question, rank, last, random: Math.random()};
        });
        const hard = ranked.filter(({question}) => isHard(question));
        const priority = (a, b) =>
            a.rank - b.rank || a.last - b.last || a.random - b.random;
        const main = hard.sort(priority)[0];
        if (!main) {
            return null;
        }
        const others = ranked.filter((row) => row.question.id !== main.question.id);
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
            promotion: null, destination: null,
            id: crypto.randomUUID(),
        };
    }
    function newOffer(game, date) {
        const history = [...game.collection, ...(game.recentOffers || []), ...(game.offer ? [game.offer] : [])];
        const dated = new Map(history.map(item => [item.date, item]));
        const used = [...dated.values()].sort((left, right) => left.date.localeCompare(right.date));
        game.recentOffers = used.slice(-14).map(({kind, name, date}) => ({kind, name, date}));
        return {...farm.localOffer(game.level, used), date};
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
        // 保留当天预览。跨日、交卷、取得资格或题目移除后才重选。
        const dailyId = daily.get(state, date)?.questionId;
        if (!test || test.date !== date || test.ids.includes(dailyId) ||
            test.promotion || test.destination || test.rule ||
            !test.ids.every(id => state.questions.some(question =>
                question.id === id && !question.deletedAt && question.status !== '已掌握'))
        ) {
            game.challenge = choose(game, state, date, previous?.ids);
        }
    }
    return {
        refresh, settle, examRewards, qualification, choose, challengeGap, specs, payable, startArchive, awardItem, matchesChallenge,
        submission, reviewAccess, correctionReward, correctionTarget, roundTarget,
    };
});
