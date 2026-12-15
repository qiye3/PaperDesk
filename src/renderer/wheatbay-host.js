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
            current: game.current,
            qualified: game.qualified,
            storage: game.storage,
            tileStock: game.tileStock,
            stock: game.stock,
            collection: game.collection,
            pass: game.pass,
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

    function correctionTarget(state, game) {
        for (const attempt of state.attempts.slice().reverse()) {
            if (attempt.stage !== 'done' || attempt.training?.kind === 'calc') {
                continue;
            }
            const index = attempt.questions.findIndex((question, index) => {
                const score = attempt.questionGrades?.[question.id]?.score;
                if (
                    !Number.isFinite(score) ||
                    score >= question.score ||
                    !(attempt.answers[index]?.trim() || attempt.attachments?.[index]?.length)
                ) {
                    return false;
                }
                const source = PaperdeskCorrections.source(state, attempt, question);
                const id =
                    source.libraryQuestionId ||
                    state.questions.find(
                        (question) =>
                            question.paperOrigins?.length &&
                            PaperdeskCorrections.matchesQuestion(source, question),
                    )?.id ||
                    JSON.stringify([source.paperKey, source.sourceQuestionId]);
                const note = PaperdeskCorrections.get(state, attempt.id, question.id);
                return (
                    IslandStudy.payable(game, id, attempt) &&
                    !game.previousNotes?.includes(source.id) &&
                    !(note?.completed && note.content.trim())
                );
            });
            if (index >= 0) {
                return {id: attempt.id, index};
            }
        }
    }

    function connect({getState, busy, toast, launch, openQuestion, review}) {
        let generating = false;
        let foreground = document.hasFocus();
        const draftKey = 'paperdesk.wheatbay.plan';
        function save(game) {
            localStorage.setItem(saveKey, JSON.stringify(game));
        }
        function send(game, message = '', details = {}) {
            const frame = document.getElementById('wheatbay');
            if (!frame || busy() || !enabled() || getState().active) {
                return;
            }
            let draft = null;
            if (IslandFarm.playing(game, Date.now()) && sessionStorage.getItem(draftKey)) {
                draft = JSON.parse(sessionStorage.getItem(draftKey));
                sessionStorage.removeItem(draftKey);
            }
            frame.contentWindow.postMessage(
                {
                    ...presentation(game, getState()),
                    message,
                    ...details,
                    generating,
                    draft,
                    foreground,
                    folded: localStorage.getItem(foldedKey) === PaperdeskDaily.localDate(),
                },
                '*',
            );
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
            if (!enabled() || !root.paperdesk?.designIslandItem || getState().active || generating) {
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
                    dispatch({action: 'refresh'}, getState());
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
                    rewards.push('订正金币 +' + (game.coins - coins));
                }
                send(game, rewards.join('　'));
                return;
            }
            if (action === 'album') {
                return showAlbum(game, data);
            }
            if (action === 'startArchive') {
                return startArchive(data);
            }
            if (action === 'correct') {
                const target = correctionTarget(state, game);
                if (target) {
                    review(target.id, target.index, 'correction');
                } else {
                    toast('暂无待订正的失分题');
                }
                return;
            }
            if (action === 'review' && game.lastResult) {
                review(game.lastResult.id, 0, 'grading');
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
                !game.pass &&
                !game.lastResult?.pending &&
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
                    launch(questions, game.challenge, Boolean(data.autoGrade));
                    return;
                }
                IslandStudy.refresh(game, state, now);
                save(game);
                send(game, '题库已更新，请核对题目');
                return;
            }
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
            send(game, message, {placed, copy});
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
