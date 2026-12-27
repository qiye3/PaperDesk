/* 麦穗湾使用一个独立沙盒。切换页面时暂停，禁用或进入考试时销毁。 */
(function (root) {
    const enabledKey = 'paperdesk.wheatbay.enabledSince';
    // v1 保留原始存档，不把售货收入导入订正金币。
    const foldedKey = 'paperdesk.wheatbay.foldedDay';
    const portKey = 'paperdesk.wheatbay.port.v1';
    const layoutKey = island => island === 0 ? portKey : portKey + '.' + island;
    function readPort(island, land) {
        // 首次结算前仍读取旧版单独保存的景观，包括主动清空的岛。
        if (land.scenery) {
            return land.scenery;
        }
        const saved = localStorage.getItem(layoutKey(island));
        if (!saved) {
            return null;
        }
        try {
            const layout = JSON.parse(saved);
            return root.PortLayout?.valid(layout) ? layout : null;
        } catch {
            return null;
        }
    }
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
        return '<div id="wheatbaySlot" style="flex:1;display:flex;min-height:0;min-width:0"></div>';
    }

    // 只在同一文档的两个已连接节点之间迁移。moveBefore 保留 iframe 的浏览上下文和 GPU 缓冲。
    function islandPane(getState, open) {
        let frame;
        let ready = false;
        let idle = null;
        const activeStyle = 'flex:1;width:100%;min-height:0;min-width:0;border:0';
        const canPark = () => typeof document.body?.moveBefore === 'function';
        function discard() {
            if (idle !== null) root.cancelIdleCallback(idle);
            idle = null;
            frame?.remove();
            frame = null;
            ready = false;
        }
        function create(parent) {
            ready = false;
            frame = document.createElement('iframe');
            frame.title = '麦穗湾农场';
            frame.sandbox = 'allow-scripts';
            frame.src = 'vendor/wheatbay.html';
            parent.append(frame);
        }
        function park() {
            const bounds = (
                frame.id === 'wheatbay' ? frame : document.querySelector('#app .main')
            )?.getBoundingClientRect();
            const width = bounds?.width || innerWidth;
            const height = bounds?.height || innerHeight;
            frame.id = 'wheatbayRest';
            frame.inert = true;
            frame.style.cssText =
                'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;border:0;width:' +
                width +
                'px;height:' +
                height +
                'px';
            if (frame.parentNode !== document.body) document.body.moveBefore(frame, null);
        }
        function detach(exam) {
            if (exam || !enabled() || getState().active) return discard();
            if (!frame?.isConnected || frame.id !== 'wheatbay') return;
            if (!canPark()) return discard();
            frame.contentWindow.postMessage({wheatbay: 'suspend'}, '*');
            park();
        }
        // 首页已完成资格判断时即可读取本地模型，等渲染器空闲再画存档。
        function prime() {
            if (!canPark() || !enabled() || getState().active || document.hidden || frame?.isConnected) return;
            create(document.body);
            park();
        }
        function attach() {
            const slot = document.getElementById('wheatbaySlot');
            if (!enabled() || getState().active) return discard();
            if (slot) {
                if (idle !== null) root.cancelIdleCallback(idle);
                idle = null;
                if (!frame?.isConnected || !canPark()) {
                    discard();
                    create(slot);
                } else {
                    slot.moveBefore(frame, null);
                }
                frame.id = 'wheatbay';
                frame.inert = false;
                frame.style.cssText = activeStyle;
                if (ready) open();
                return;
            }
            if (frame?.isConnected && !ready && frame.id === 'wheatbayRest') park();
            if (idle !== null || frame?.isConnected || !canPark() || !root.requestIdleCallback || document.hidden) return;
            idle = root.requestIdleCallback(
                () => {
                    idle = null;
                    prime();
                },
                {timeout: 600},
            );
        }
        function prepared(event) {
            if (
                !frame ||
                event.source !== frame.contentWindow ||
                event.data?.wheatbay !== 'request' ||
                event.data.action !== 'ready'
            )
                return false;
            ready = true;
            if (frame.id === 'wheatbay') return false;
            if (enabled() && !getState().active) {
                // 仅在副本上迁移。题库、试卷与结算留在宿主，草稿等正式进入时再读取。
                try {
                    const saved = JSON.parse(localStorage.getItem(saveKey)) || IslandFarm.create(Date.now());
                    IslandFarm.migrate(saved);
                    const {current, islands, collection, offer, level, xp, roundSize, coins, stock, picnic} = saved;
                    frame.contentWindow.postMessage(
                        {
                            wheatbay: 'prepareScene',
                            current,
                            islands,
                            collection,
                            offer,
                            level,
                            xp,
                            roundSize,
                            coins,
                            stock,
                            storage: saved.storage || [],
                            tileStock: saved.tileStock || {},
                            picnic,
                            folded: localStorage.getItem(foldedKey) === PaperdeskDaily.localDate(),
                            generating: !offer?.name,
                            gap: '',
                            portLayouts: islands.map((land, index) => readPort(index, land)),
                        },
                        '*',
                    );
                } catch {
                    // 不写入回退档。正式打开时沿用宿主原有的错误提示。
                    return true;
                }
            }
            return true;
        }
        return {attach, detach, prepared, prime};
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
        const attempts = new Map(state.attempts.map(attempt => [attempt.id, attempt]));
        const titles = new Map(state.questions.map(question => [question.id, question.title]));
        return game.ledger.map((entry, index) => {
            const {amount, at, label, island} = entry;
            if (label) {
                return {amount, at, label, island};
            }
            const attempt = attempts.get(entry.attemptId);
            const part = attempt?.questions.find(item => item.id === (entry.dailyPartId || entry.questionId));
            const link = part && attempt.stage === 'done' ? index : undefined;
            if (entry.dailyDate) {
                const kind = entry.makeup ? '每日一题补做' : '每日一题';
                const title = part?.title || attempt?.title || entry.dailyDate;
                return {amount, at, label: kind + ' · ' + title, link};
            }
            const title = part?.title || titles.get(entry.key) || '已评分的作答';
            return {amount, at, label: '订正 · ' + title, link};
        }).reverse().sort((a, b) => b.at - a.at);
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
            roundSize: game.roundSize, reviewCount: game.reviewCount, finalPassed: game.finalPassed,
            specs: IslandStudy.specs,
            accessResults: game.accessResults,
            coins: game.coins,
            ledgerSize: game.ledger.length,
            current: game.current,
            qualified: game.qualified,
            storage: game.storage,
            tileStock: game.tileStock,
            stock: game.stock,
            picnic: game.picnic,
            collection: game.collection,
            freeSeeds: game.freeSeeds,
            lastResult: game.lastResult,
            offer,
            challenge: challenge && {
                id: challenge.id, titles, minutes: challenge.minutes,
                destination: challenge.destination, promotion: challenge.promotion,
            },
            gap: challenge ? '' : IslandStudy.challengeGap(state, PaperdeskDaily.localDate()),
            claimed: game.collection.some((item) => item.date === offer.date),
            autoGrade: Boolean(state.settings.training?.rush?.autoGrade),
        };
    }

    function connect({getState, busy, toast, launch, startDaily, openQuestion, openLibrary, review, refreshReceipt}) {
        let generating = false;
        let focusReward = '';
        let focusView = '';
        let earning = '';
        let lastReview;
        let checkedExam = '';
        let receipts = {};
        let foreground = document.hasFocus();
        const draftKey = 'paperdesk.wheatbay.plan';
        // 经营草稿跟随当前窗口和岛屿。复盘跳转只指定要打开的窗口，不消耗经营草稿。
        const workKey = island => draftKey + '.island.' + island;
        const planKey = island => draftKey + '.construction.' + island;
        let dailyAvailable = false;
        function canStartDaily(state, game) {
            if (!startDaily) return false;
            const date = PaperdeskDaily.localDate();
            const record = PaperdeskDaily.get(state, date);
            if (record?.attemptId || game.ledger.some(row => row.dailyDate === date)) return false;
            if (record) return state.questions.some(q => q.id === record.questionId && !q.deletedAt);
            return PaperdeskDaily.candidates(state, date).length > 0;
        }
        // 只将仍在查看的建设计划跨重启恢复。领款去向和未确认选地仍按窗口隔离。
        function lastPlan(game) {
            const plans = IslandFarm.current(game).plans;
            if (!plans?.length) return;
            const saved = JSON.parse(localStorage.getItem(planKey(game.current)));
            if (saved && plans.some(plan => plan.id === saved.project)) return saved;
        }
        function expense(game, draft) {
            if (!game || game.current !== draft?.island) return;
            if (Number.isInteger(draft.moving)) {
                const cell = IslandFarm.current(game).cells[draft.moving];
                if (cell?.type === draft.type && cell.reward === draft.reward) {
                    return {price: IslandFarm.moveCost(cell.type), label: '移动'};
                }
                return;
            }
            if (draft.terrain) {
                const quote = IslandFarm.terrainQuote(game, draft.changes);
                if (!quote.error) return {price: quote.cost, label: '铺设'};
                return;
            }
            if (draft.id && Number.isInteger(draft.index)) {
                const placement = IslandFarm.placementFor(game, draft.id, draft.index);
                if (placement) return {price: placement.price, label: '安放'};
                return;
            }
            if (draft.project) {
                const plan = IslandFarm.current(game).plans?.find(row => row.id === draft.project);
                if (!plan) return;
                const quote = IslandFarm.projectStatus(game, plan);
                const name = IslandItems.objects[plan.type][0];
                return {price: quote.price, label: '建' + name, ready: !quote.occupied && !quote.lock &&
                    !Object.keys(quote.missing).length};
            }
            if (draft.parcel !== undefined && IslandFarm.parcels[draft.parcel]) {
                return {price: IslandFarm.parcelQuote(game, draft.parcel, draft.supplyLand).price, label: '扩地'};
            }
            if (draft.indices?.length && IslandFarm.seedPrices[draft.type]) {
                const price = IslandFarm.sowCost(game, draft.type, draft.reward, draft.indices.length);
                return {price, label: '播种'};
            }
            if (draft.type && !draft.reward && !draft.id && IslandFarm.costs[draft.type]) {
                return {price: IslandFarm.costs[draft.type], label: '建' + IslandItems.objects[draft.type][0]};
            }
            if (draft.oven) return {price: IslandPicnic.oven.price, label: '建烤炉'};
            if (draft.facility !== undefined) {
                const cell = IslandFarm.current(game).cells[draft.facility];
                const quote = cell && IslandProduction.quote(game, cell, draft.output, draft.units);
                if (quote?.price) return {price: quote.price, label: '开采'};
            }
        }
        root.PaperdeskWheatbay.returnLabel = id => {
            const draft = JSON.parse(sessionStorage.getItem(draftKey));
            if (draft?.attemptId !== id) return '';
            const goal = expense(JSON.parse(localStorage.getItem(saveKey)), draft);
            if (!goal) return '返回麦穗湾';
            return goal.ready === false ? '回岛查看计划' : '回岛继续' + goal.label;
        };
        root.PaperdeskWheatbay.earningGoal = attempt => {
            const draft = JSON.parse(sessionStorage.getItem(draftKey));
            if (draft?.attemptId !== attempt.id || !enabled()) return;
            const game = JSON.parse(localStorage.getItem(saveKey));
            const goal = expense(game, draft);
            if (!goal) return;
            const missing = goal.price - game.coins;
            if (missing <= 0) return {ready: true};
            const state = getState();
            const next = IslandStudy.correctionTarget({...state, attempts: [attempt]}, game) ||
                IslandStudy.correctionTarget(state, game);
            return {missing, next, label: goal.label};
        };
        root.PaperdeskWheatbay.continueEarning = attempt => {
            const next = root.PaperdeskWheatbay.earningGoal(attempt)?.next;
            if (!next) return;
            const draft = JSON.parse(sessionStorage.getItem(draftKey));
            sessionStorage.setItem(draftKey, JSON.stringify({...draft, attemptId: next.id}));
            review(next.id, next.index, next.grading ? 'earn' : 'correction');
        };
        function save(game) {
            lastReview = undefined;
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
            return document.getElementById('reviewRewards') && label.startsWith('已到账') ? '' : label;
        };
        // 切题和展开详情不重算整份存档。每日一题交卷时即可结算。
        root.PaperdeskWheatbay.examRewards = attempt => {
            const state = getState();
            if (!enabled() || state.active || attempt.stage !== 'done' || attempt.training?.kind === 'calc') return;
            const scores = attempt.questions.map(part => attempt.questionGrades?.[part.id]?.score);
            const grades = JSON.stringify(scores);
            if (lastReview?.attempt === attempt && lastReview.grades === grades) return lastReview.result;
            const saved = localStorage.getItem(saveKey);
            if (!saved && !attempt.dailyDate) return;
            const game = saved ? JSON.parse(saved) : IslandFarm.create(Number(localStorage.getItem(enabledKey)));
            IslandFarm.migrate(game);
            // 旧版跨日试卷可能正在读取原定稿，先保留挑战，等物品归档后再结算。
            const loadingItem = IslandStudy.matchesChallenge(game, attempt) && !game.receipts?.[attempt.id] &&
                !game.challenge.rule && !game.challenge.reward && !game.challenge.archive &&
                game.offer?.date !== PaperdeskDaily.localDate(new Date(attempt.start));
            if (!loadingItem && attempt.start >= game.since && (attempt.dailyDate || scores.some(Number.isFinite))) {
                IslandStudy.settle(game, state);
                if (JSON.stringify(game) !== saved) save(game);
            }
            const result = IslandStudy.examRewards(game, attempt);
            result.eligible = attempt.start >= game.since;
            lastReview = {attempt, grades, result};
            return result;
        };
        root.PaperdeskWheatbay.pendingItem = id => {
            const game = JSON.parse(localStorage.getItem(saveKey));
            if (!id || game?.challenge?.id !== id || game.challenge.rule) return;
            const item = game.challenge.archive || game.challenge.reward || game.offer;
            if (item && !game.collection.some(entry => entry.date === item.date)) return item.name;
        };
        root.PaperdeskWheatbay.focusReward = (date, view = '') => {
            focusView = view;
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
                refreshReceipt?.(attempt.id);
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
            // 在侧栏进入后即可使用键盘移动，不必先点一下画布。
            if (details.initial && !document.activeElement?.matches('input, textarea, select, [contenteditable]')) {
                frame.focus?.({preventScroll: true});
            }
            const intent = JSON.parse(sessionStorage.getItem(draftKey));
            const work = details.initial && JSON.parse(sessionStorage.getItem(workKey(game.current)));
            const draft = intent?.attemptId ? intent : work || intent || (details.initial && lastPlan(game));
            if (intent) sessionStorage.removeItem(draftKey);
            frame.contentWindow.postMessage(
                {
                    ...presentation(game, getState()),
                    portLayouts: game.islands.map((land, index) => readPort(index, land)),
                    message,
                    ...details,
                    generating,
                    focusReward, focusView, earning, dailyAvailable,
                    draft,
                    foreground,
                    folded: localStorage.getItem(foldedKey) === PaperdeskDaily.localDate(),
                },
                '*',
            );
            focusReward = focusView = '';
        }
        // 进入沙箱页时 Chromium 可能只把焦点交给 iframe 标签，第一次点地图前按键仍由宿主收到。
        function forwardCameraKey(event) {
            if (!['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)) return;
            const frame = document.getElementById('wheatbay');
            if (!frame || busy() || !enabled() || getState().active) return;
            const down = event.type === 'keydown';
            if (down && (event.defaultPrevented || event.metaKey || event.altKey || event.ctrlKey ||
                event.isComposing || (event.target !== frame && event.target !== document.body))) return;
            if (down) event.preventDefault();
            if (!event.repeat) frame.contentWindow.postMessage({wheatbay: 'cameraKey', down, code: event.code}, '*');
        }
        document.addEventListener?.('keydown', forwardCameraKey);
        document.addEventListener?.('keyup', forwardCameraKey);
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
        // 往期定稿读取期间可能返回图鉴或重新选款。仅最近一次仍打开的请求能开考。
        let archiveRequest;
        async function startArchive(quote) {
            archiveRequest = quote;
            const frame = document.getElementById('wheatbay');
            const current = () => archiveRequest === quote && frame?.isConnected && frame === document.getElementById('wheatbay') &&
                enabled() && !busy() && !getState().active;
            const report = error => {
                if (current()) {
                    frame.contentWindow.postMessage({wheatbay: 'archiveError', request: quote.request, error}, '*');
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
            } finally {
                if (archiveRequest === quote) archiveRequest = null;
            }
        }
        function dispatch(data, state) {
            if (data.action === 'savePort') {
                const frame = document.getElementById('wheatbay');
                const game = JSON.parse(localStorage.getItem(saveKey));
                const {island, layout} = data;
                let result = {error: '景观未保存，请重新进入当前岛屿'};
                if (Number.isInteger(island) && island === game?.current &&
                    game.islands[island] && root.PortLayout.valid(layout)) {
                    const land = game.islands[island];
                    const original = readPort(island, land) || root.PortLayout.initial(island, land);
                    result = root.PortLayout.settle(game, original, data, Date.now());
                    if (!result.error) {
                        try {
                            save(game);
                        } catch (error) {
                            result = {error: '景观未保存，' + error.message};
                        }
                    }
                }
                frame.contentWindow.postMessage({wheatbay: 'portSaved', ...result}, '*');
                return;
            }
            if (data.action === 'rememberWork') {
                if (!Number.isInteger(data.island) || data.island < 0 || data.island >= IslandFarm.names.length) return;
                const key = workKey(data.island);
                if (data.draft) sessionStorage.setItem(key, JSON.stringify(data.draft));
                else sessionStorage.removeItem(key);
                const saved = planKey(data.island);
                if (data.draft?.project) {
                    const {island, project, camera} = data.draft;
                    localStorage.setItem(saved, JSON.stringify({island, project, camera}));
                } else if (!data.draft?.returnProject) {
                    localStorage.removeItem(saved);
                }
                return;
            }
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
            if (action === 'picnicSeen') {
                if (game.picnic.version === data.version && game.picnic.serving) {
                    game.picnic.serving = null;
                    save(game);
                }
                return;
            }
            if (action === 'ready' || action === 'refresh') {
                prepare();
                const {xp, coins, level} = game;
                IslandStudy.refresh(game, state, now);
                const target = IslandStudy.correctionTarget(state, game);
                dailyAvailable = canStartDaily(state, game);
                earning = target ? (target.grading ? 'grade' : 'correct') : 'challenge';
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
                send(game, rewards.join('　'), {initial: action === 'ready', background: Boolean(data.background)});
                return;
            }
            if (action === 'roundNext') {
                const target = IslandStudy.roundTarget(state, game);
                if (target.id) return review(target.id, target.index, target.mode);
                if (target.question) return openQuestion(target.question);
                return toast('本轮没有待订正题');
            }
            if (action === 'access') {
                if (game.accessResults?.[data.kind]?.pending) return dispatch({action: 'refresh'}, state);
                const paper = IslandStudy.qualification(game, state, data.kind, PaperdeskDaily.localDate());
                if (!paper) return dispatch({action: 'refresh'}, state);
                if (paper.gap) {
                    document.getElementById('wheatbay').contentWindow.postMessage({wheatbay: 'accessGap', gap: paper.gap}, '*');
                    return;
                }
                const previous = localStorage.getItem(saveKey);
                game.savedDaily = game.challenge;
                game.challenge = paper;
                save(game);
                try {
                    const library = new Map(state.questions.map(q => [q.id, q]));
                    launch(paper.ids.map(id => library.get(id)), paper, Boolean(data.autoGrade));
                } finally {
                    if (getState().active?.training?.islandId !== paper.id) localStorage.setItem(saveKey, previous);
                }
                return;
            }
            if (action === 'library') {
                if (data.draft) sessionStorage.setItem(draftKey, JSON.stringify(data.draft));
                return openLibrary(Boolean(data.add));
            }
            if (action === 'ledger') {
                const frame = document.getElementById('wheatbay');
                frame.contentWindow.postMessage({
                    wheatbay: 'ledger', request: data.request, entries: ledgerRows(game, state),
                }, '*');
                return;
            }
            if (action === 'ledgerReview') {
                const entry = Number.isInteger(data.index) && game.ledger[data.index];
                if (!entry || entry.at !== data.at || !entry.attemptId || entry.amount <= 0) return;
                const attempt = state.attempts.find(item => item.id === entry.attemptId && item.stage === 'done');
                const index = attempt?.questions.findIndex(part => part.id === (entry.dailyPartId || entry.questionId));
                if (!attempt || index < 0) return toast('找不到这次作答');
                if (data.draft) sessionStorage.setItem(draftKey, JSON.stringify(data.draft));
                return review(attempt.id, index, entry.dailyDate ? 'grading' : 'correction');
            }
            if (action === 'album') {
                return showAlbum(game, data);
            }
            if (action === 'cancelArchive') {
                if (archiveRequest?.request === data.request) archiveRequest = null;
                return;
            }
            if (action === 'startArchive') {
                return startArchive(data);
            }
            if (action === 'daily') {
                if (!data.draft || !canStartDaily(state, game) || data.date !== PaperdeskDaily.localDate()) {
                    return dispatch({action: 'refresh', background: true}, state);
                }
                startDaily(data.date);
                const active = getState().active;
                if (active?.dailyDate === data.date) {
                    sessionStorage.setItem(draftKey, JSON.stringify({...data.draft, attemptId: active.id}));
                }
                return;
            }
            if (action === 'correct') {
                const target = IslandStudy.correctionTarget(state, game);
                if (target) {
                    if (data.draft) {
                        sessionStorage.setItem(draftKey, JSON.stringify({...data.draft, attemptId: target.id}));
                    }
                    review(target.id, target.index, target.grading ? 'earn' : 'correction');
                } else {
                    dispatch({action: 'refresh', background: true}, state);
                }
                return;
            }
            if (action === 'review' && game.lastResult) {
                const result = game.accessResults?.[data.kind] || game.lastResult;
                const attempt = state.attempts.find(entry => entry.id === result.id);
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
            if (action === 'start') {
                if (generating) {
                    send(game, '今日物品准备中，请稍后再试');
                    return;
                }
                if (!game.challenge || game.challenge.archive || data.challengeId !== game.challenge.id ||
                    data.date !== game.offer.date || game.offer.date !== PaperdeskDaily.localDate()) {
                    dispatch({action: 'refresh'}, state);
                    return;
                }
                const questions = game.challenge.ids.map((id) =>
                    state.questions.find((question) => question.id === id && !question.deletedAt),
                );
                if (questions.every(Boolean)) {
                    if (data.draft) sessionStorage.setItem(draftKey, JSON.stringify(data.draft));
                    else sessionStorage.removeItem(draftKey);
                    // 开考时锁定款式和考试编号，跨日也按这份卷结算。
                    const previous = localStorage.getItem(saveKey);
                    game.challenge = {...game.challenge, id: crypto.randomUUID(), reward: game.offer};
                    game.lastResult = null;
                    save(game);
                    try {
                        launch(questions, game.challenge, Boolean(data.autoGrade));
                        const active = getState().active;
                        if (active?.training?.islandId === game.challenge.id && data.draft) {
                            sessionStorage.setItem(draftKey, JSON.stringify({...data.draft, attemptId: active.id}));
                        }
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
            const land = game.islands[game.current];
            if (action === 'move' && land.cells[data.from]?.type === 'house' && !readPort(game.current, land)) {
                // 搬家前固定原生景观，避免屋旁花木自动跟着搬迁。
                land.scenery = root.PortLayout.initial(game.current, land);
            }
            const message = IslandFarm.act(game, data, now);
            if (!message) {
                if (['sow', 'buildLine', 'terrain', 'place', 'restore', 'move', 'unlock'].includes(action) ||
                    (action === 'project' && ['build', 'cancel'].includes(data.task))) {
                    sessionStorage.removeItem(workKey(game.current));
                }
                save(game);
            }
            // 一次性落地动作不写入存档，重新进入岛屿或切换昼夜时不会重复播放。
            const built = action === 'project' && data.task === 'build';
            const placed = !message && (built || ['place', 'move', 'restore'].includes(action)) ? data.index : undefined;
            const projectResult = action === 'project' ? {
                id: data.task === 'save' && !message ? IslandFarm.current(game).plans.at(-1).id : data.id,
                task: data.task, error: message,
            } : undefined;
            const copy = action === 'copy' ? {date: data.reward, error: message} : undefined;
            let feedback = message;
            if (!message && (action === 'light' || action === 'takeLight' || action === 'copy' && data.place)) {
                const count = IslandFarm.current(game).lights.filter(date => date === data.reward).length;
                feedback = (action === 'takeLight' ? '已收回一件' : '已放到海上') + ' · 本岛同款 ' + count + ' 件';
                if (game.coins < before) {
                    feedback += '　−' + (before - game.coins) + ' 金币';
                }
            }
            if (!feedback && game.coins < before && action !== 'copy') {
                feedback = game.ledger.at(-1).label + '　−' + (before - game.coins) + ' 金币';
            }
            const sowing = ['sow', 'buildLine'].includes(action) ? {error: message} : undefined;
            if (!message && action === 'buildLine') {
                feedback = '已铺设 ' + data.indices.length + ' 格' + (data.type === 'path' ? '石板路' : '木栅栏');
            }
            if (!message && action === 'upgrade') {
                feedback = IslandItems.objects[data.type][0] + ' · 已' + IslandItems.upgrades[data.type].name;
            }
            const produced = ['produce', 'upgrade'].includes(action) ? data.index : undefined;
            const harvested = action === 'harvestCrops' && !message;
            const picnicResult = action === 'picnic' ? {task: data.task, error: message} : undefined;
            send(game, feedback, {placed, copy, sowing, produced, harvested, picnicResult, projectResult});
        }
        const pane = islandPane(getState, () => {
            if (busy() || !enabled() || getState().active) return;
            try {
                dispatch({action: 'ready'}, getState());
            } catch (error) {
                toast('农场操作失败，' + error.message);
            }
        });
        root.PaperdeskWheatbay.detach = pane.detach;
        root.PaperdeskWheatbay.attach = pane.attach;
        pane.prime();
        document.addEventListener?.('visibilitychange', () => {
            if (!document.hidden && !getState().active && !document.getElementById('wheatbaySlot')) pane.attach();
        });
        window.addEventListener('message', (event) => {
            if (pane.prepared(event)) return;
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
