/* 农场页关闭后，宿主仅保留本机开关和独立存档。 */
(function (root) {
    const enabledKey = 'paperdesk.wheatbay.enabledSince';
    // v1 保留原始存档，不把售货收入导入订正金币。
    const saveKey = 'paperdesk.wheatbay.islands.v2';

    function enabled() {
        return Number(localStorage.getItem(enabledKey)) > 0;
    }

    function settingsHTML() {
        return `<div class="panel"><h3>可选扩展</h3>
            <label class="pilltoggle"><input type="checkbox" id="wheatbayToggle" ${enabled() ? 'checked' : ''}>麦穗湾农场</label>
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
            stock: game.stock,
            collection: game.collection,
            light: game.light,
            pass: game.pass,
            until: game.until,
            lastResult: game.lastResult,
            offer,
            challenge: challenge && {titles, minutes: challenge.minutes, destination: challenge.destination},
            claimed: game.collection.some((item) => item.date === offer.date),
            autoGrade: Boolean(state.settings.training?.rush?.autoGrade),
            aiAvailable: Boolean(root.paperdesk?.designIslandItem),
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
                    !game.previousNotes.includes(source.id) &&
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
        function save(game) {
            localStorage.setItem(saveKey, JSON.stringify(game));
        }
        function send(game, message = '') {
            const frame = document.getElementById('wheatbay');
            if (!frame || busy() || !enabled() || getState().active) {
                return;
            }
            frame.contentWindow.postMessage({...presentation(game, getState()), message, generating}, '*');
        }
        async function design(game) {
            if (
                generating ||
                game.offer.requested ||
                game.collection.some((item) => item.date === game.offer.date)
            ) {
                return;
            }
            game.offer.requested = true;
            save(game);
            generating = true;
            send(game);
            let message = '';
            try {
                const used = game.collection.map(({kind, name, color}) => ({kind, name, color}));
                const result = await root.paperdesk.designIslandItem({level: game.level, used});
                const latest = JSON.parse(localStorage.getItem(saveKey));
                if (
                    latest.offer.date === game.offer.date &&
                    !latest.collection.some((item) => item.date === game.offer.date)
                ) {
                    Object.assign(latest.offer, result);
                    save(latest);
                }
            } catch {
                message = '生成未完成，保留今日的本地物品';
            } finally {
                generating = false;
                send(JSON.parse(localStorage.getItem(saveKey)), message);
            }
        }
        function dispatch(data, state) {
            const now = Date.now();
            const game = JSON.parse(localStorage.getItem(saveKey)) || IslandFarm.create(now);
            const action = data.action;
            if (action === 'ready' || action === 'refresh') {
                const {xp, coins} = game;
                IslandStudy.refresh(game, state, now);
                save(game);
                const rewards = [];
                if (game.xp > xp) {
                    rewards.push('答题经验 +' + (game.xp - xp));
                }
                if (game.coins > coins) {
                    rewards.push('订正金币 +' + (game.coins - coins));
                }
                send(game, rewards.join('　'));
                return;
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
            if (action === 'design' && !game.pass && !IslandFarm.playing(game, now)) {
                return design(game);
            }
            if (
                action === 'start' &&
                game.challenge &&
                !game.pass &&
                !IslandFarm.playing(game, now) &&
                !generating
            ) {
                const questions = game.challenge.ids.map((id) =>
                    state.questions.find((question) => question.id === id && !question.deletedAt),
                );
                if (questions.every(Boolean)) {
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
                if (action === 'leave') {
                    IslandStudy.refresh(game, state, now);
                }
                save(game);
            }
            send(game, message);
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
