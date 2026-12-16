/* 农场页关闭后，宿主仅保留本机开关和独立存档。 */
(function (root) {
    const enabledKey = 'paperdesk.wheatbay.enabledSince';
    // v1 保留原始存档，不把售货收入导入订正金币。
    const foldedKey = 'paperdesk.wheatbay.foldedDay';
    const saveKey = 'paperdesk.wheatbay.islands.v2';

    function enabled() {
        return Number(localStorage.getItem(enabledKey)) > 0;
    }

    function settingsHTML() {
        return `<div class="panel"><h3>可选扩展</h3>
            <label class="pilltoggle"><input type="checkbox" id="wheatbayToggle" ${enabled() ? 'checked' : ''}>麦穗湾农场</label>
            <p class="smallmuted">答题得经验，订正得金币。麦穗湾限时卷两题都作答，交卷就能获得物品。</p>
            <p class="smallmuted">启用后每天首次打开时，自动使用群岛物品模型设计一件物品，消耗 Codex 额度。只发送造型要求和近期款式。</p>
            ${enabled() ? '<button class="btn small" data-page="wheatbay">进入农场</button>' : ''}
        </div>`;
    }

    function toggle(checked) {
        if (checked) {
            localStorage.setItem(enabledKey, String(Date.now()));
        } else {
            localStorage.removeItem(enabledKey);
        }
    }

    function pageHTML() {
        return '<iframe id="wheatbay" title="麦穗湾农场" sandbox="allow-scripts" src="vendor/wheatbay.html" style="flex:1;width:100%;min-height:0;border:0"></iframe>';
    }

    function studyKind(attempt) {
        const kind = attempt.training?.kind;
        if (kind === 'rush' || kind === 'calc') {
            return kind;
        }
        if (kind === 'mock' || (attempt.paperId && !attempt.practice)) {
            return 'mock';
        }
        return 'practice';
    }

    // 每种训练每天一封信。日期和类别足够去重，题目、答案、附件和分数均留在主界面。
    function letters(attempts, since, localDate) {
        const stamps = new Set();
        for (const attempt of attempts) {
            if (attempt.stage !== 'done' || !(attempt.start >= since) || !attempt.finishTime) {
                continue;
            }
            const answered = attempt.answers.some(
                (answer, index) => answer.trim() || attempt.attachments?.[index]?.length,
            );
            if (answered) {
                const date = localDate(new Date(attempt.finishTime));
                stamps.add(date + '/' + studyKind(attempt));
            }
        }
        return [...stamps];
    }

    function ledgerRows(game, state) {
        return game.ledger.map(entry => {
            const {amount, at, label, island} = entry;
            if (label) {
                return {amount, at, label, island};
            }
            const question = state.questions.find(item => item.id === entry.key);
            const attempt = state.attempts.find(item => item.id === entry.attemptId);
            const part = attempt?.questions.find(item => item.id === entry.questionId);
            const title = part?.title || question?.title || '已评分的作答';
            return {amount, at, label: '订正 · ' + title};
        }).reverse();
    }
    function presentation(game, state) {
        const {offer, challenge} = game;
        const titles = challenge?.ids.map(
            (id) => state.questions.find((question) => question.id === id)?.title,
        );
        return {
            wheatbay: 'islands',
            islands: game.islands,
            level: game.level,
            xp: game.xp,
            coins: game.coins,
            ledger: ledgerRows(game, state),
            current: game.current,
            qualified: game.qualified,
            storage: game.storage,
            tileStock: game.tileStock,
            stock: game.stock,
            collection: game.collection,
            pass: game.pass,
            rounds: game.rounds ?? Number(game.pass),
            until: game.until,
            lastResult: game.lastResult,
            offer,
            challenge: challenge && {
                id: challenge.id, titles, minutes: challenge.minutes,
                destination: challenge.destination, promotion: challenge.promotion,
            },
            claimed: game.collection.some((item) => item.date === offer.date),
            autoGrade: Boolean(state.settings.training?.rush?.autoGrade),
        };
    }

    function connect({getState, busy, toast, launch, openQuestion, review}) {
        let generating = false;
        let focusReward = '';
        let checkedExam = '';
        let receipts = {};
        let foreground = document.hasFocus();
        const draftKey = 'paperdesk.wheatbay.plan';
        function save(game) {
            localStorage.setItem(saveKey, JSON.stringify(game));
            receipts = game.receipts || {};
        }
        root.PaperdeskWheatbay.receipt = id => enabled() && receipts[id];
        root.PaperdeskWheatbay.correctionReward = (metadata, settleNow = false) => {
            if (!enabled() || getState().active || !metadata.attemptId) {
                return '';
            }
            const game = JSON.parse(localStorage.getItem(saveKey));
            if (!game) {
                return '';
            }
            IslandFarm.migrate(game);
            const before = game.coins;
            const label = IslandStudy.correctionReward(game, getState(), metadata, settleNow);
            if (game.coins > before) {
                save(game);
                toast('订正 +' + (game.coins - before) + ' 金币　余额 ' + game.coins);
            }
            return label;
        };
        root.PaperdeskWheatbay.focusReward = date => {
            focusReward = date;
        };
        root.PaperdeskWheatbay.refresh = () => dispatch({action: 'refresh', background: true}, getState());

        // 交卷后首屏就展示入库结果。按考试编号去重，普通页面渲染不重扫题库或读写存档。
        async function collect(attempt) {
            const game = JSON.parse(localStorage.getItem(saveKey));
            receipts = game?.receipts || {};
            if (!game || receipts[attempt.id] || !IslandStudy.matchesChallenge(game, attempt)) {
                return;
            }
            IslandStudy.awardItem(game, attempt);
            if (game.receipts?.[attempt.id]) {
                save(game);
                return;
            }
            // 升级前的普通挑战未锁款。跨日只读取开考日的原定稿。
            const date = PaperdeskDaily.localDate(new Date(attempt.start));
            const [item] = await root.paperdesk.islandAlbum([date]);
            if (!item || getState().active || !enabled()) {
                return;
            }
            const latest = JSON.parse(localStorage.getItem(saveKey));
            IslandStudy.awardItem(latest, attempt, item);
            if (latest.receipts?.[attempt.id]) {
                save(latest);
                if (latest.receipts[attempt.id].newItem) {
                    toast(item.name + ' 已入库');
                }
                if (!busy()) {
                    root.PaperdeskWheatbay.refresh();
                }
            }
        }
        function send(game, message = '', details = {}) {
            const frame = document.getElementById('wheatbay');
            if (!frame || busy() || !enabled() || getState().active) {
                return;
            }
            const draft = JSON.parse(sessionStorage.getItem(draftKey));
            if (draft) {
                sessionStorage.removeItem(draftKey);
            }
            frame.contentWindow.postMessage(
                {
                    ...presentation(game, getState()),
                    message,
                    ...details,
                    generating,
                    focusReward,
                    draft,
                    foreground,
                    folded: localStorage.getItem(foldedKey) === PaperdeskDaily.localDate(),
                },
                '*',
            );
            focusReward = '';
        }
        root.paperdesk?.onWindowFocus((focused) => {
            foreground = focused;
            document.getElementById('wheatbay')?.contentWindow.postMessage(
                {wheatbay: 'focus', foreground},
                '*',
            );
        });
        let requestedDay = '';
        async function prepare() {
            if (!enabled() || getState().active) {
                return;
            }
            const attempt = getState().attempts.findLast(entry => entry.training?.islandId && entry.stage === 'done');
            if (attempt && attempt.id !== checkedExam) {
                checkedExam = attempt.id;
                collect(attempt).catch(error => {
                    checkedExam = '';
                    toast('物品入库失败，' + error.message);
                });
            }
            if (!root.paperdesk?.designIslandItem || generating) {
                return;
            }
            const date = PaperdeskDaily.localDate();
            if (requestedDay === date) {
                return;
            }
            requestedDay = date;
            const stored = JSON.parse(localStorage.getItem(saveKey)) || IslandFarm.create(Date.now());
            IslandFarm.migrate(stored);
            save(stored);
            generating = true;
            try {
                const used = stored.collection.map(({kind, name, motif, color, date}) => ({
                    kind,
                    name,
                    motif,
                    color,
                    date,
                }));
                const result = await root.paperdesk.designIslandItem({level: stored.level, used});
                if (result.date === PaperdeskDaily.localDate()) {
                    const latest = JSON.parse(localStorage.getItem(saveKey));
                    latest.offer = result;
                    save(latest);
                }
            } catch (error) {
                if (getState().active) {
                    requestedDay = '';
                } else {
                    console.warn('无法准备群岛物品', error.message);
                }
            } finally {
                generating = false;
                if (!busy() && enabled() && !getState().active) {
                    root.PaperdeskWheatbay.refresh();
                }
            }
        }
        root.PaperdeskWheatbay.prepare = prepare;
        setInterval(prepare, 60000);

        async function showAlbum(game, {dates, request}) {
            const frame = document.getElementById('wheatbay');
            const entries = new Map();
            let failed = false;
            try {
                for (const item of await root.paperdesk.islandAlbum(dates)) {
                    entries.set(item.date, item);
                }
            } catch {
                failed = true;
            }
            // 旧版只保存了已获物品。缺失的日期用本地收藏补齐，不改变所有权。
            for (const item of [...game.collection, game.offer]) {
                if (item?.name && !entries.has(item.date) && (!dates || dates.includes(item.date))) {
                    entries.set(item.date, item);
                }
            }
            if (frame?.isConnected && !busy() && enabled() && !getState().active) {
                frame.contentWindow.postMessage({
                    wheatbay: 'album', request, failed, entries: [...entries.values()],
                }, '*');
            }
        }
        async function startArchive(quote) {
            const frame = document.getElementById('wheatbay');
            const current = () => frame?.isConnected && frame === document.getElementById('wheatbay') &&
                enabled() && !busy() && !getState().active;
            const report = error => {
                if (current()) {
                    frame.contentWindow.postMessage({wheatbay: 'archiveError', error}, '*');
                }
            };
            try {
                const [item] = await root.paperdesk.islandAlbum([quote.date]);
                if (!current()) {
                    return;
                }
                if (generating) {
                    return report('今日物品准备中，请稍后再试');
                }
                const previous = localStorage.getItem(saveKey);
                const game = JSON.parse(previous);
                const error = IslandStudy.startArchive(game, item, quote, Date.now());
                if (error) {
                    return report(error);
                }
                const questions = game.challenge.ids.map(id =>
                    getState().questions.find(question => question.id === id && !question.deletedAt),
                );
                if (!questions.every(Boolean)) {
                    return report('题库已更新，请重新打开农场');
                }
                sessionStorage.removeItem(draftKey);
                save(game);
                try {
                    launch(questions, game.challenge, Boolean(quote.autoGrade));
                } finally {
                    // 桌面端同步确认开考。保存考试失败时归还原余额和原试卷。
                    if (getState().active?.training?.islandId !== game.challenge.id) {
                        localStorage.setItem(saveKey, previous);
                        report('未能开考，金币已退回');
                    }
                }
            } catch {
                report('无法开启往期挑战，请重新打开图鉴');
            }
        }
        function dispatch(data, state) {
            if (data.action === 'foldToday') {
                if (data.folded) {
                    localStorage.setItem(foldedKey, PaperdeskDaily.localDate());
                } else {
                    localStorage.removeItem(foldedKey);
                }
                return;
            }
            const now = Date.now();
            const game = JSON.parse(localStorage.getItem(saveKey)) || IslandFarm.create(now);
            IslandFarm.migrate(game);
            const action = data.action;
            if (action === 'ready' || action === 'refresh') {
                prepare();
                if (generating && !game.pass && !IslandFarm.playing(game, now)) {
                    game.offer ??= {date: PaperdeskDaily.localDate()};
                    send(game);
                    return;
                }
                const {xp, coins, level} = game;
                IslandStudy.refresh(game, state, now);
                save(game);
                const rewards = [];
                if (game.xp > xp) {
                    rewards.push('答题经验 +' + (game.xp - xp));
                }
                if (game.level > level) {
                    rewards.push('升至 Lv.' + game.level);
                }
                if (game.coins > coins) {
                    rewards.push('金币 +' + (game.coins - coins));
                }
                send(game, rewards.join('　'), {background: Boolean(data.background)});
                return;
            }
            if (action === 'album') {
                return showAlbum(game, data);
            }
            if (action === 'startArchive') {
                return startArchive(data);
            }
            if (action === 'correct') {
                const target = IslandStudy.correctionTarget(state, game);
                if (target) {
                    if (data.draft) {
                        sessionStorage.setItem(draftKey, JSON.stringify(data.draft));
                    }
                    review(target.id, target.index, 'correction');
                } else {
                    toast('暂无可赚金币的已评分作答');
                }
                return;
            }
            if (action === 'review' && game.lastResult) {
                const attempt = state.attempts.find(entry => entry.id === game.lastResult.id);
                if (!attempt) {
                    toast('找不到这场考试');
                    return;
                }
                const index = attempt.questions.findIndex(part => !Number.isFinite(attempt.questionGrades?.[part.id]?.score));
                if (data.draft) {
                    sessionStorage.setItem(draftKey, JSON.stringify(data.draft));
                }
                review(attempt.id, Math.max(0, index), 'grading');
                return;
            }
            if (action === 'original' && game.challenge?.ids[data.index]) {
                openQuestion(game.challenge.ids[data.index]);
                return;
            }
            if (
                action === 'start' &&
                game.challenge &&
                !game.challenge.archive &&
                !(game.pass && game.collection.some(item => item.date === game.offer.date)) &&
                !IslandFarm.playing(game, now) &&
                !generating
            ) {
                const questions = game.challenge.ids.map((id) =>
                    state.questions.find((question) => question.id === id && !question.deletedAt),
                );
                if (questions.every(Boolean)) {
                    sessionStorage.removeItem(draftKey);
                    if (data.draft) {
                        sessionStorage.setItem(draftKey, JSON.stringify(data.draft));
                    }
                    if (data.date !== game.offer.date || game.offer.date !== PaperdeskDaily.localDate()) {
                        dispatch({action: 'refresh'}, state);
                        return;
                    }
                    // 重考沿用两道题，但使用新的考试标识，避免昨天的作答领取今天的物品。
                    const previous = localStorage.getItem(saveKey);
                    game.challenge = {...game.challenge, id: crypto.randomUUID(), reward: game.offer};
                    game.lastResult = null;
                    save(game);
                    try {
                        launch(questions, game.challenge, Boolean(data.autoGrade));
                    } finally {
                        if (getState().active?.training?.islandId !== game.challenge.id) {
                            localStorage.setItem(saveKey, previous);
                        }
                    }
                    return;
                }
                IslandStudy.refresh(game, state, now);
                save(game);
                send(game, '题库已更新，请核对题目');
                return;
            }
            const before = game.coins;
            const message = IslandFarm.act(game, data, now);
            if (!message) {
                if (action === 'enter' && data.draft) {
                    sessionStorage.setItem(draftKey, JSON.stringify(data.draft));
                }
                if (action === 'leave') {
                    IslandStudy.refresh(game, state, now);
                }
                save(game);
            }
            // 一次性落地动作不写入存档，重新进入岛屿或切换昼夜时不会重复播放。
            const placed = !message && ['place', 'move', 'restore'].includes(action) ? data.index : undefined;
            const copy = action === 'copy' ? {date: data.reward, error: message} : undefined;
            let feedback = message;
            if (!feedback && game.coins < before && action !== 'copy') {
                feedback = game.ledger.at(-1).label + '　−' + (before - game.coins) + ' 金币';
            }
            send(game, feedback, {placed, copy});
        }
        window.addEventListener('message', (event) => {
            const frame = document.getElementById('wheatbay');
            if (
                !frame ||
                event.source !== frame.contentWindow ||
                event.data?.wheatbay !== 'request' ||
                busy() ||
                !enabled() ||
                getState().active
            ) {
                return;
            }
            try {
                dispatch(event.data, getState());
            } catch (error) {
                toast('农场操作失败，' + error.message);
            }
        });
    }

    if (typeof module === 'object') {
        module.exports = {letters};
    } else {
        root.PaperdeskWheatbay = {enabled, toggle, settingsHTML, pageHTML, connect};
    }
})(globalThis);
