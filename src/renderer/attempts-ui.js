/* 逐题复盘与批改；只展示当前题目的图片，不在输入时重绘整卷。 */
window.PaperdeskAttemptsUI = {
    create({getState, getAttemptId, mutate, render, header, recoveryHTML, esc, ic, btn, mdHTML, mathTypeset,
        fmtTime, mins, openModal, setModalCleanup, toast, readFormDraft, persistFormDraft, forgetRecoveryDraft, correctionEditors, native, tagStrip, mistakeStrip}) {
        const grading = PaperdeskGrading;
        const {mistakeIndices, completedIds, correctionSummary} = PaperdeskPapers;
        const corrections = PaperdeskCorrections;
        function itemLink(receipt) {
            return `<button class="btn small" data-page="wheatbay" data-reward="${esc(receipt.date)}">${esc(receipt.name)}　›</button>`;
        }
        function islandReceipt(attempt) {
            if (!attempt.training?.islandId) return '';
            const receipt = PaperdeskWheatbay.receipt(attempt.id);
            return receipt?.newItem ? itemLink(receipt) : '';
        }
        function rewardLine(attempt) {
            let rewards;
            try {
                rewards = PaperdeskWheatbay.examRewards(attempt);
            } catch (error) {
                console.warn('本场收获读取失败', error.message);
                return '<div class="reviewRewards">麦穗湾结算暂不可用</div>';
            }
            if (!rewards) return '';
            const {xp, coins, receipt, eligible, level} = rewards;
            const access = receipt && IslandStudy.reviewAccess(getState(), attempt, receipt);
            const link = (view, label) =>
                `<button class="rewardLink" data-page="wheatbay" data-farm-view="${view}">${esc(label)}</button>`;
            const parts = [];
            const resume = PaperdeskWheatbay.returnLabel?.(attempt.id);
            let back = resume || '';
            let destination = '';
            const progress = [];
            // 每日答题与订正分别入账，复盘只汇总本场已经结算的奖励。
            const dailyCoins = rewards.dailyReward?.amount ?? 0;
            if (xp) {
                parts.push(`<button class="rewardLink earned-xp" data-page="wheatbay" data-farm-view="level" title="查看麦穗湾等级">${ic('sprout')}+${xp} 经验</button>`);
            }
            if (coins || dailyCoins) {
                const coinIcon = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 9h6v6H9z"/></svg>';
                const breakdown = [dailyCoins && '每日一题 +' + dailyCoins, coins && '订正金币 +' + coins]
                    .filter(Boolean).join('，');
                parts.push(`<button class="rewardLink earned-coins" data-page="wheatbay" data-farm-view="wallet" title="${breakdown} · 查看钱包">${coinIcon}+${coins + dailyCoins} 金币</button>`);
            }
            if (level) progress.push('升至 Lv.' + level);
            if (rewards.unlocks?.length) {
                const names = rewards.unlocks.slice(0, 2).join('、');
                progress.push('解锁' + names + (rewards.unlocks.length > 2 ? '等' : ''));
            }
            if (progress.length) parts.push(link('level', progress.join(' · ')));
            if (receipt?.newItem) {
                parts.unshift(`<span>已获得 <b>${esc(receipt.name)}</b></span>`);
                if (!resume) {
                    back = '回岛查看';
                    destination = `data-reward="${esc(receipt.date)}"`;
                }
            } else if (receipt?.missing) {
                parts.unshift(`<span class="rewardMiss">第 ${receipt.missing} 道原题未作答，未获得${esc(receipt.name)}</span>`);
                if (!resume) {
                    const today = receipt.date === PaperdeskDaily.localDate();
                    back = today ? '返回麦穗湾' : '查看往期物品';
                    destination = `data-reward="${esc(receipt.date)}" data-farm-view="${today ? 'today' : 'archive'}"`;
                }
            } else if (!back && attempt.training?.islandId && !access) {
                back = '返回麦穗湾';
            }
            if (access) {
                if (access.pending) parts.push('<span>' + esc(access.label) + '</span>');
                else if (access.passed) {
                    if (receipt.destination) parts.push(link('map', access.label + ' · 查看海图'));
                    else if (!level) parts.push(link('level', access.label));
                } else {
                    const text = [access.label, ...(access.unmet || [])].join(' · ');
                    parts.push('<span class="rewardMiss">' + esc(text) + '</span>');
                }
            }
            if (!receipt?.newItem && eligible && !access?.pending && !grading.summary(attempt).complete &&
                attempt.questions.some((part, i) => !Number.isFinite(attempt.questionGrades?.[part.id]?.score) &&
                    (attempt.answers[i]?.trim() || attempt.attachments?.[i]?.length))) {
                parts.push('<span>未批题目评分后结算经验</span>');
            }
            if (!parts.length && !back) return '';
            const goal = resume && PaperdeskWheatbay.earningGoal?.(attempt);
            if (goal?.missing) {
                parts.push('<span>' + esc(goal.label) + '还差 ' + goal.missing + ' 枚金币</span>');
                back = '返回麦穗湾';
            }
            const action = back ? `<button class="btn small${goal?.ready ? ' on' : ''}" data-page="wheatbay" ${destination}>${esc(back)}${ic('arrowright')}</button>` : '';
            return `<div class="reviewRewards" role="group" aria-label="麦穗湾">
                <div class="rewardDetails">${parts.join('')}</div>${action}</div>`;
        }

        function navigationTools() {
            const modes = [['line', '单行'], ['expanded', '展开'], ['hidden', '收起']];
            const choices = modes.map(([mode, label]) =>
                `<button data-review-layout="${mode}" title="${label}题号">${label}</button>`);
            return `<div class="review-tools">
                <button class="btn small" data-toggle-stats aria-controls="reviewStats"></button>
                <div class="analysis-tabs" role="group" aria-label="题号导航">${choices.join('')}</div></div>`;
        }

        // 只更新展示状态，避免重建编辑器导致光标或尚未保存的内容丢失。
        function bindReviewLayout(root, attempt) {
            const stats = root.querySelector('#reviewStats');
            const toggle = root.querySelector('[data-toggle-stats]');
            const nav = root.querySelector('.review-question-nav');
            const choices = root.querySelectorAll('[data-review-layout]');
            function showStats(visible) {
                stats.hidden = !visible;
                toggle.textContent = visible ? '收起统计' : '展开统计';
                toggle.setAttribute('aria-expanded', String(visible));
            }
            function setLayout(mode) {
                nav.dataset.layout = mode;
                for (const choice of choices) {
                    choice.setAttribute('aria-pressed', String(choice.dataset.reviewLayout === mode));
                }
                if (pendingNavScroll) {
                    nav.scrollTo(pendingNavScroll);
                    pendingNavScroll = null;
                } else {
                    nav.querySelector('.active')?.scrollIntoView({block: 'nearest', inline: 'nearest'});
                }
            }
            showStats(localStorage.getItem('review.stats') !== 'hidden');
            setLayout(localStorage.getItem('review.layout') || 'line');
            nav.onclick = event => {
                const chip = event.target.closest('[data-review-question]');
                if (!chip) {
                    return;
                }
                const index = Number(chip.dataset.reviewQuestion);
                if (index === position(attempt)) {
                    return;
                }
                if (!correcting(attempt) && !saveCurrent()) {
                    return;
                }
                // 点击题号会重建导航栏。仅这次重绘沿用原位置，下一题等跳转仍自动定位。
                pendingNavScroll = {left: nav.scrollLeft, top: nav.scrollTop};
                positions.set(attempt.id, index);
                render();
            };
            toggle.onclick = () => {
                showStats(stats.hidden);
                localStorage.setItem('review.stats', stats.hidden ? 'hidden' : 'visible');
            };
            for (const choice of choices) {
                choice.onclick = () => {
                    setLayout(choice.dataset.reviewLayout);
                    localStorage.setItem('review.layout', nav.dataset.layout);
                };
            }
        }

        const outcomeIcons = {correct: 'check', partial: 'partial', incorrect: 'close', pending: 'clock'};
        const positions = new Map();
        const modes = new Map();
        let pendingNavScroll = null;
        let earningQuestion;
        let historyKind = '';
        let historyStatus = 'all';
        let correctionFilter = 'all';
        let activeForm = null;
        let draftTimer;

        function currentAttempt() {
            return getState().attempts.find(attempt => attempt.id === getAttemptId());
        }

        function position(attempt) {
            return Math.min(positions.get(attempt.id) || 0, Math.max(0, attempt.questions.length - 1));
        }

        function correcting(attempt) {
            return modes.get(attempt.id) === 'correction';
        }

        function visibleIndices(attempt) {
            if (correcting(attempt) && correctionFilter === 'mistakes') {
                return mistakeIndices(attempt);
            }
            return attempt.questions.map((_question, index) => index);
        }

        function correctionLabel(record) {
            if (record?.completed) {
                return '已订正';
            }
            return record?.content ? '订正中' : '未订正';
        }

        function correctionProgress(attempt) {
            const {done, total} = correctionSummary(attempt, completedIds(getState()));
            if (correctionFilter === 'all') {
                const completed = completedIds(getState());
                const count = attempt.questions.filter(part => completed.has(corrections.identity(attempt.id, part.id))).length;
                return `已订正 ${count}/${attempt.questions.length}`;
            }
            return `错题订正 ${done}/${total}`;
        }

        function refreshRewards() {
            const rewards = document.getElementById('reviewRewards');
            const attempt = currentAttempt();
            if (rewards && attempt) {
                rewards.innerHTML = rewardLine(attempt);
            }
        }

        function refreshCorrections() {
            const attempt = currentAttempt();
            if (!attempt || !correcting(attempt)) {
                return;
            }
            refreshRewards();
            const navigation = document.querySelector('.correction-navigation');
            if (navigation) navigation.innerHTML = nextCorrectionHTML(attempt, position(attempt));
            const progress = document.getElementById('correctionProgress');
            if (progress) {
                progress.textContent = correctionProgress(attempt);
            }
            for (const chip of document.querySelectorAll('[data-review-question]')) {
                const question = attempt.questions[Number(chip.dataset.reviewQuestion)];
                const record = corrections.get(getState(), attempt.id, question.id);
                const status = chip.querySelector('.correction-chip-status');
                status.textContent = Number.isFinite(attempt.questionGrades?.[question.id]?.score) ? correctionLabel(record) : '待评分';
                status.classList.toggle('completed', Boolean(record?.completed));
            }
        }

        function setReviewMode(id, mode) {
            modes.set(id, mode);
            if (mode === 'correction') {
                correctionFilter = 'all';
            }
        }

        function prepare(id, questionIndex, mode = 'grading') {
            earningQuestion = mode === 'earn' ? {id, index: questionIndex} : null;
            setReviewMode(id, mode === 'earn' ? 'grading' : mode);
            if (mode === 'correction' && questionIndex === undefined && historyStatus === 'pending') {
                const state = getState();
                const attempt = state.attempts.find(item => item.id === id);
                questionIndex = correctionSummary(attempt, completedIds(state)).index;
            }
            if (questionIndex !== undefined) {
                positions.set(id, questionIndex);
            } else if (!positions.has(id)) {
                const attempt = getState().attempts.find(item => item.id === id);
                const pending = attempt.questions.findIndex(question => !Number.isFinite(attempt.questionGrades?.[question.id]?.score));
                positions.set(id, Math.max(0, pending));
            }
        }

        function bindCorrectionResize(root) {
            const handle = root.querySelector('.correction-resize');
            if (!handle) {
                return;
            }
            const grid = handle.parentElement;
            let ratio = getState().settings.correctionRatio || 50;
            let drag = null;
            function apply(value) {
                ratio = Math.round(Math.max(25, Math.min(75, value)));
                grid.style.setProperty('--review-left', ratio + 'fr');
                grid.style.setProperty('--review-right', (100 - ratio) + 'fr');
                handle.setAttribute('aria-valuenow', String(ratio));
            }
            function persist() {
                mutate(next => { next.settings.correctionRatio = ratio; }, {quiet: true});
            }
            apply(ratio);
            handle.onpointerdown = event => {
                if (event.button !== 0) {
                    return;
                }
                event.preventDefault();
                drag = {x: event.clientX, ratio, width: grid.clientWidth};
                handle.setPointerCapture(event.pointerId);
            };
            handle.onpointermove = event => {
                if (drag) {
                    apply(drag.ratio + (event.clientX - drag.x) / drag.width * 100);
                }
            };
            handle.onpointerup = handle.onpointercancel = () => {
                if (drag) {
                    drag = null;
                    persist();
                }
            };
            handle.onkeydown = event => {
                if (['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) {
                    event.preventDefault();
                    apply(event.key === 'Home' ? 50 : ratio + (event.key === 'ArrowLeft' ? -2 : 2));
                    persist();
                }
            };
            handle.ondblclick = () => {
                apply(50);
                persist();
            };
        }

        function bindCorrection(root, attempt) {
            correctionEditors.mount(root);
            bindCorrectionResize(root);
            root.onclick = event => {
                const image = event.target.closest('[data-review-image]');
                if (image) {
                    openImage(attempt, position(attempt), Number(image.dataset.reviewImage));
                    return;
                }
                const action = event.target.closest('[data-review-action]')?.dataset.reviewAction;
                if (action === 'gradeNext') {
                    if (!correctionEditors.flushAll()) return;
                    prepare(attempt.id, Number(event.target.closest('[data-index]').dataset.index), 'earn');
                    render();
                    return;
                }
                if (action === 'earnNext') {
                    if (correctionEditors.flushAll()) PaperdeskWheatbay.continueEarning(currentAttempt());
                    return;
                }
                if (action === 'nextCorrection') {
                    if (!correctionEditors.flushAll()) {
                        return;
                    }
                    const indices = visibleIndices(attempt);
                    const current = indices.indexOf(position(attempt));
                    const remaining = indices.slice(current + 1).concat(indices.slice(0, current));
                    const next = remaining.find(index => {
                        const question = attempt.questions[index];
                        return Number.isFinite(attempt.questionGrades?.[question.id]?.score)
                            && !corrections.get(getState(), attempt.id, question.id)?.completed;
                    });
                    if (next === undefined) {
                        toast('没有其他未完成订正的题目');
                    } else {
                        positions.set(attempt.id, next);
                        render();
                    }
                } else if (action === 'report') {
                    openModal('整卷批改', `<div class="doc">${mdHTML(attempt.report)}</div>`, null, '', true);
                    document.getElementById('modalCancel').textContent = '关闭';
                }
            };
        }

        function gradeText(attempt) {
            const result = grading.summary(attempt);
            if (result.legacyOnly) {
                return `原总分 ${result.score} / ${result.total}`;
            }
            if (!result.gradedCount) return '待评分';
            return `${result.complete ? '总分' : '当前得分'} ${result.score} / ${result.total}`;
        }

        function pendingReviews() {
            const state = getState();
            const completedCorrectionIds = completedIds(state);
            const queues = {grading: [], correction: []};
            const attempts = state.attempts.filter(attempt => !attempt.practice).sort((left, right) => right.start - left.start);
            for (const attempt of attempts) {
                const result = grading.summary(attempt);
                // 旧版整卷总分仍视为已批改，不因缺少逐题评分重复加入待办。
                if (result.count && !result.complete) {
                    const index = attempt.questions.findIndex(question => !Number.isFinite(attempt.questionGrades?.[question.id]?.score));
                    queues.grading.push({
                        attempt,
                        index,
                        done: result.gradedCount,
                        total: result.count,
                    });
                }
                const row = correctionSummary(attempt, completedCorrectionIds);
                if (row.status === 'pending') {
                    queues.correction.push(row);
                }
            }
            return queues;
        }

        function pendingCardHTML(records, mode, label) {
            const rows = records.map(({attempt, index, done, total}) => {
                const action = `resumeReview:${mode}:${index}:${attempt.id}`;
                return `<button class="home-review-row" data-a="${esc(action)}" title="${esc(attempt.title)}">
                    <span class="home-review-paper"><strong>${esc(attempt.title)}</strong><small>${esc(attempt.date)} · 已${label} ${done}/${total} 题</small></span>
                    <span class="home-review-open">${label}${ic('chev')}</span></button>`;
            });
            const more = rows.length > 4 ? `<details class="home-review-more"><summary><span>查看全部 ${rows.length} 份</span><span>收起</span>${ic('chev')}</summary>${rows.slice(4).join('')}</details>` : '';
            return `<section class="home-review-section" data-pending-review="${mode}" aria-labelledby="home-review-${mode}">
                <div class="sectiontitle" id="home-review-${mode}">待${label}<span class="home-review-count" aria-label="${records.length} 份试卷">${records.length}</span></div>
                <div class="panel home-review-card">${rows.length ? rows.slice(0, 4).join('') + more : `<div class="home-review-empty">暂无待${label}试卷</div>`}</div></section>`;
        }

        function pendingHTML() {
            const queues = pendingReviews();
            return `<div class="grid2 home-review">${pendingCardHTML(queues.grading, 'grading', '批改')}${pendingCardHTML(queues.correction, 'correction', '订正')}</div>`;
        }

        function historyHTML() {
            const categories = {'': '全部', practice: '自由练习', calc: '计算速练', rush: '限时抢分', mock: '模拟考试'};
            const filters = Object.entries(categories).map(([kind, label]) =>
                `<button class="btn small ${historyKind === kind ? 'on' : ''}" data-training-filter="${kind}">${label}</button>`).join('');
            const state = getState();
            const completed = completedIds(state);
            const attempts = state.attempts.filter(attempt => {
                const kind = attempt.training?.kind || (attempt.practice ? 'practice' : 'mock');
                return !historyKind || kind === historyKind;
            }).sort((left, right) => right.start - left.start).map(attempt => correctionSummary(attempt, completed));
            const counts = {all: attempts.length, pending: 0, done: 0};
            for (const row of attempts) {
                if (row.status) {
                    counts[row.status]++;
                }
            }
            const statuses = {all: '全部状态', pending: '待订正', done: '已订正'};
            const controls = Object.entries(statuses).map(([key, label]) =>
                `<button class="btn small ${historyStatus === key ? 'on' : ''}" aria-pressed="${historyStatus === key}" data-history-status="${key}">${label} ${counts[key]}</button>`).join('');
            const records = attempts.filter(row => historyStatus === 'all' || row.status === historyStatus).map(({attempt, done, total, status}) => {
                const result = grading.summary(attempt);
                const label = result.legacyOnly ? '原总分' : result.complete ? '已评分' : result.gradedCount ? `已批 ${result.gradedCount}/${result.count} · 当前得分` : '待批改';
                const score = result.complete || result.gradedCount ? `<span class="paper-card-score">${result.score} / ${result.total}</span>` : '';
                const progress = status ? `<span>${statuses[status]} · ${done}/${total} 题</span>` : '';
                return `<div class="paperrow history-row"><div class="papericon">${ic(attempt.practice ? 'book' : 'paper')}</div>
                    <div class="papertext"><strong>${esc(attempt.title)}</strong><p>${esc(attempt.date)} · ${result.count} 题 · ${fmtTime(attempt.elapsed)}</p>
                        <div class="paper-card-state">${islandReceipt(attempt)}${progress}${PaperdeskAI.badge(attempt, esc)}</div></div>
                    <div class="paper-card-progress paper-progress ${result.complete ? 'graded' : 'submitted'}"><span>${label}</span>${score}</div>
                    <div class="actions">${btn('查看与批改', 'history', 'viewHistory:' + attempt.id, 'small')}${btn('订正', 'edit', 'correctAttempt:' + attempt.id, 'small')}${btn('导出', 'download', 'exportAttempt:' + attempt.id, 'small')}</div></div>`;
            }).join('');
            const empty = state.attempts.length ? '没有符合筛选条件的记录' : '还没有作答记录';
            return header('历史记录', '', btn('导出全部数据', 'download', 'backup')) + `<div class="contentpage">${recoveryHTML()}
                <div class="actions training-filters">${filters}<div class="actions history-status" role="group" aria-label="订正状态">${controls}</div></div>
                ${records || `<div class="panel empty">${ic('history')}<div>${empty}</div>${state.attempts.length ? '' : btn('前往试卷', 'paper', 'goPapers', 'primary')}</div>`}</div>`;
        }


        function attachmentsHTML(attempt, index) {
            return (attempt.attachments?.[index] || []).map((file, attachmentIndex) => {
                const download = btn('下载原件', 'download', `downloadAttachment:${attempt.id}:${index}:${attachmentIndex}`, 'small');
                if (!file.data.startsWith('data:image/')) {
                    return `<div class="attach">${ic('paper')}<span>${esc(file.name)}</span>${download}</div>`;
                }
                return `<figure class="review-image">
                    <button class="review-image-open" data-review-image="${attachmentIndex}" aria-label="放大 ${esc(file.name)}">
                        <img src="${esc(file.data)}" alt="${esc(file.name)}" loading="lazy" style="transform:rotate(${Number(file.rotation) || 0}deg)">
                    </button><figcaption><button class="btn small" data-review-image="${attachmentIndex}">${ic('expand')}放大查看</button><span>${esc(file.name)}</span>${download}</figcaption></figure>`;
            }).join('');
        }

        function reviewCode(attempt, index) {
            const question = attempt.questions[index];
            const answer = attempt.answers[index];
            if (question.type !== '代码题' || !answer?.trim()) {
                return null;
            }
            const stored = attempt.codeAnswers?.[index];
            let language = stored?.language;
            let source = stored?.sources?.[language];
            if (!source || PaperdeskCoding.markdown(stored) !== answer) {
                // 旧记录可能只剩 Markdown。只有整份答案是一个代码块时才切换显示范围。
                const blocks = marked.lexer(answer).filter(item => item.type !== 'space');
                if (blocks.length !== 1 || blocks[0].type !== 'code') {
                    return null;
                }
                language = PaperdeskCode.language(blocks[0].lang || question.coding?.language);
                source = blocks[0].text;
            }
            const section = language === 'python' && PaperdeskCoding.pythonAnswerSection(question.coding?.starter?.python);
            let body = null;
            if (section) {
                // Markdown 解析会移除围栏前的一个换行。
                body = section.extract(source) ?? section.extract(source + '\n');
            }
            return {language, source, body};
        }

        function codeControls(code) {
            if (!code) {
                return '';
            }
            const scope = code.body == null ? '' : '<button class="btn small" data-review-scope>完整代码</button>';
            return `<span class="review-code-tools">${scope}
                <button class="btn small" data-review-wrap aria-label="自动折行" aria-pressed="false" title="开启自动折行">${ic('wrapText')}</button>
            </span>`;
        }

        function bindReviewCode(root, attempt) {
            const tools = root.querySelector('.review-code-tools');
            if (!tools) {
                return;
            }
            const answer = root.querySelector('.review-electronic-answer');
            const scope = tools.querySelector('[data-review-scope]');
            const wrap = tools.querySelector('[data-review-wrap]');
            let full = false;
            tools.onclick = event => {
                // 只更新代码块，保留原始答案的展开状态、右侧批改草稿和订正光标。
                event.preventDefault();
                if (scope?.contains(event.target)) {
                    const code = reviewCode(attempt, position(attempt));
                    full = !full;
                    scope.textContent = full ? '只看作答' : '完整代码';
                    answer.innerHTML = PaperdeskCode.renderReview(full ? code.source : code.body, code.language);
                } else if (wrap.contains(event.target)) {
                    const enabled = answer.classList.toggle('wrap-code');
                    wrap.setAttribute('aria-pressed', String(enabled));
                    wrap.title = enabled ? '关闭自动折行' : '开启自动折行';
                }
            };
        }

        function questionHTML(attempt, index, code) {
            const question = PaperdeskSolutions.question(getState(), attempt, attempt.questions[index]);
            const answer = attempt.answers[index];
            const rendered = code ? PaperdeskCode.renderReview(code.body ?? code.source, code.language) : mdHTML(answer || '', {breaks: true});
            const attachments = attempt.attachments?.[index] || [];
            const isCorrection = correcting(attempt);
            const grade = attempt.questionGrades?.[question.id];
            const feedback = grade ? `<details class="review-document" open><summary>本题批改 · ${grading.outcomeLabels[grading.outcome(grade.score, question.score)]} · ${grade.score ?? '待批'} / ${question.score} 分</summary><div class="doc">${mdHTML(grade.comment)}</div></details>` : '<div class="smallmuted">本题尚未批改</div>';
            return `<section data-tutor-index="${index}" class="review-answer-pane" aria-label="题目与原始答案">
                <div class="review-question-heading"><h2>${esc(question.number || String(index + 1))}. ${esc(question.title)}</h2>
                    ${btn('加入题库', 'plus', `collectQuestion:${attempt.id}:${index}`, 'small')}</div>
                ${tagStrip(attempt, question)}
                ${mistakeStrip(attempt, question)}
                ${native?.openZhiyan ? '<div class="zy-links">' + PaperdeskZhiyan.strip(
                    {zhiyanPages: PaperdeskZhiyanReview.linksFor(getState(), attempt, question)}, esc) + '</div>' : ''}
                <details class="review-document" open><summary>题目 <span class="smallmuted">${question.score} 分 · ${mins(attempt.times[index] || 0)}</span></summary>
                    <div class="doc">${mdHTML(question.stem)}${(question.options || []).map((option, number) => `<div class="daily-option"><span>${String.fromCharCode(65 + number)}.</span><div>${mdHTML(option)}</div></div>`).join('')}</div></details>
                <details class="review-document review-original-answer" open><summary>原始答案${codeControls(code)}</summary>
                ${answer ? `<div class="doc review-electronic-answer">${rendered}</div>` : ''}
                ${attachmentsHTML(attempt, index)}
                ${!answer && !attachments.length ? '<div class="smallmuted">本题未提交答案</div>' : ''}
                </details>
                ${isCorrection ? feedback : ''}
                ${question.solution || question.explain || question.rubric ? `<details class="review-document" ${isCorrection ? 'open' : ''}><summary>参考答案与评分标准</summary><div class="doc">${mdHTML(question.solution || '')}${mdHTML(question.explain || '')}${mdHTML(question.rubric || '')}</div></details>` : ''}
                ${attempt.drafts?.[index] ? `<details class="review-document"><summary>作答草稿</summary><div class="doc">${mdHTML(attempt.drafts[index], {breaks: true})}</div></details>` : ''}
            </section>`;
        }

        function nextCorrectionHTML(attempt, index) {
            const goal = PaperdeskWheatbay.earningGoal?.(attempt);
            if (goal) {
                const target = goal.next;
                if (goal.ready || !target || target.id === attempt.id && target.index === index) return '';
                return `<button class="btn primary" data-review-action="earnNext">${target.grading ? '评分下一题' : '继续订正'}</button>`;
            }
            const remaining = visibleIndices(attempt).filter(i => i !== index);
            const pending = i => !corrections.get(getState(), attempt.id, attempt.questions[i].id)?.completed;
            const scored = i => Number.isFinite(attempt.questionGrades?.[attempt.questions[i].id]?.score);
            if (remaining.some(i => scored(i) && pending(i))) {
                return '<button class="btn" data-review-action="nextCorrection">继续订正</button>';
            }
            const next = attempt.questions.findIndex((part, i) => !scored(i) && pending(i) &&
                (attempt.answers[i]?.trim() || attempt.attachments?.[i]?.length));
            return next < 0 ? '' : `<button class="btn" data-review-action="gradeNext" data-index="${next}">评分下一题</button>`;
        }
        function correctionHTML(attempt, index, code) {
            const question = attempt.questions[index];
            const record = corrections.get(getState(), attempt.id, question.id);
            const graded = Number.isFinite(attempt.questionGrades?.[question.id]?.score);
            if (!graded && !record) {
                return `<aside class="review-correction-pane"><div class="empty"><button class="btn" data-review-action="gradeNext" data-index="${index}">评分后订正</button></div></aside>`;
            }
            return `<aside class="review-correction-pane" aria-label="我的订正">
                ${correctionEditors.html(record || corrections.source(getState(), attempt, question), code)}
                <div class="correction-navigation">${nextCorrectionHTML(attempt, index)}</div>
            </aside>`;
        }

        function earningGrade(attempt, index) {
            return earningQuestion?.id === attempt.id && earningQuestion.index === index;
        }
        function gradingHTML(attempt, index) {
            const question = attempt.questions[index];
            const grade = attempt.questionGrades?.[question.id];
            const key = `grading:${attempt.id}:${question.id}`;
            const draft = readFormDraft(key);
            const score = draft?.fields['#questionScore']?.value ?? grade?.score ?? '';
            const comment = draft?.fields['#questionFeedback']?.value ?? grade?.comment ?? '';
            const preview = Boolean(comment && !draft);
            const result = grading.outcome(score === '' ? null : Number(score), question.score);
            const judgments = ['correct', 'partial', 'incorrect'].map(value => {
                const label = grading.outcomeLabels[value];
                const title = value === 'partial' ? '半对：先填一半分数，可继续调整' : label;
                return `<button class="review-outcome ${value}" data-review-outcome="${value}" aria-pressed="${result === value}" aria-label="${label}" title="${title}">${ic(outcomeIcons[value])}</button>`;
            }).join('');
            return `<aside class="review-grade-pane" aria-label="本题批改"><h3 class="question-grade-heading">本题批改
                ${native?.gradeQuestion && attempt.stage === 'done' && !getState().active
                    ? `<button class="btn small" data-grade-question ${attempt.aiGrading?.status === 'queued' ? 'disabled' : ''}>${attempt.aiGrading?.status === 'queued' ? '整卷批改中' : 'AI 批改'}</button>` : ''}</h3>
                <div class="review-outcomes" role="group" aria-label="本题判定">${judgments}</div>
                <label class="field"><span>得分 / ${question.score}</span><input id="questionScore" type="number" min="0" max="${question.score}" step="0.01" value="${esc(score)}" placeholder="待批"></label>
                <div class="review-feedback-heading"><label for="questionFeedback">批改意见</label><button class="btn small" data-review-action="feedbackMode">${preview ? '编辑' : '预览'}</button></div>
                <textarea id="questionFeedback" class="review-feedback ${preview ? 'hidden' : ''}" placeholder="批改意见、扣分原因…">${esc(comment)}</textarea>
                <div class="doc review-feedback-preview ${preview ? '' : 'hidden'}">${mdHTML(comment)}</div>
                <div class="review-save-status smallmuted" role="status">${draft ? '有未保存的批改草稿' : grade ? '已保存' : ''}</div>
                <div class="review-grade-actions"><button class="btn" data-review-action="save">保存本题</button>
                    <button class="btn primary" data-review-action="next">${earningGrade(attempt, index) ? '保存并订正' : index + 1 < attempt.questions.length ? '保存并下一题' : '保存并完成'}</button></div>
                ${grade ? '<button class="btn small" data-review-action="clear">清除本题评分</button>' : ''}
            </aside>`;
        }

        function pageHTML() {
            const attempt = currentAttempt();
            if (!attempt) {
                return historyHTML();
            }
            if (!modes.has(attempt.id)) {
                if (attempt.dailyDate && PaperdeskWheatbay.returnLabel?.(attempt.id)) {
                    PaperdeskWheatbay.examRewards(attempt);
                }
                const goal = PaperdeskWheatbay.earningGoal?.(attempt);
                if (goal?.next?.id === attempt.id) {
                    prepare(attempt.id, goal.next.index, goal.next.grading ? 'earn' : 'correction');
                }
            }
            const result = grading.summary(attempt);
            const indices = visibleIndices(attempt);
            let index = position(attempt);
            if (!indices.includes(index)) {
                index = indices[0];
                if (index !== undefined) {
                    positions.set(attempt.id, index);
                }
            }
            const isCorrection = correcting(attempt);
            const actions = btn('返回记录', 'arrowleft', 'backHistory') + btn('导入批改', 'upload', 'importReport:' + attempt.id)
                + (native && !attempt.practice ? btn('导入题解包', 'book', 'importSolution:' + attempt.id) : '')
                + btn('导出作答', 'download', 'exportAttempt:' + attempt.id);
            const retry = attempt.training?.kind === 'calc' ? btn('再来一轮', 'play', 'trainingStart:calc', 'small') : '';
            const chips = indices.map(number => {
                const question = attempt.questions[number];
                const grade = attempt.questionGrades?.[question.id];
                const scored = Number.isFinite(grade?.score);
                const result = grading.outcome(grade?.score, question.score);
                const label = grading.outcomeLabels[result] + (scored ? ` · ${grade.score}/${question.score} 分` : '');
                const record = corrections.get(getState(), attempt.id, question.id);
                return `<button class="review-question-chip ${number === index ? 'active' : ''} ${result}" data-review-question="${number}" aria-pressed="${number === index}" aria-label="第 ${esc(question.number || String(number + 1))} 题，${label}" title="${label}">
                    <span>${esc(question.number || String(number + 1))}</span><small>${ic(outcomeIcons[result])}${scored ? grade.score + '/' + question.score : ''}</small>${isCorrection ? `<span class="correction-chip-status ${record?.completed ? 'completed' : ''}">${scored ? correctionLabel(record) : '待评分'}</span>` : ''}</button>`;
            }).join('');
            const modeControls = `<div class="review-modes" role="group" aria-label="复盘模式">
                <button class="btn small ${isCorrection ? '' : 'on'}" data-review-mode="grading" aria-pressed="${!isCorrection}">批改</button>
                <button class="btn small ${isCorrection ? 'on' : ''}" data-review-mode="correction" aria-pressed="${isCorrection}">订正</button></div>`;
            const correctionControls = isCorrection ? `<span id="correctionProgress">${correctionProgress(attempt)}</span>
                <select class="select" data-correction-filter aria-label="订正题目筛选"><option value="mistakes" ${correctionFilter === 'mistakes' ? 'selected' : ''}>错题与半对题</option><option value="all" ${correctionFilter === 'all' ? 'selected' : ''}>全部题目</option></select>` : '';
            let body = '<div class="empty">没有作答题目</div>';
            if (index !== undefined && attempt.questions.length) {
                const code = reviewCode(attempt, index);
                const divider = isCorrection ? '<div class="correction-resize" role="separator" tabindex="0" aria-label="调整对照与订正宽度" aria-orientation="vertical" aria-valuemin="25" aria-valuemax="75" title="拖动调整宽度；方向键微调；双击均分"></div>' : '';
                body = `<div class="review-grid ${isCorrection ? 'correcting' : ''}">${questionHTML(attempt, index, code)}${divider}${isCorrection ? correctionHTML(attempt, index, code) : gradingHTML(attempt, index)}</div>`;
            } else if (isCorrection) {
                body = '<div class="empty">当前没有错题或半对题，可切换为全部题目</div>';
            }
            const badge = PaperdeskAI.badge(attempt, esc, true);
            const summary = PaperdeskTrainingUI.summary(attempt, result, fmtTime, esc);
            const elapsed = attempt.training ? '' : ' · ' + fmtTime(attempt.elapsed);
            const subtitle = summary + elapsed + ' · ' + esc(attempt.date);
            return header('作答复盘', subtitle, retry + actions) + `<section class="attempt-review">${recoveryHTML()}${badge}
                <div class="review-summary">
                    <div id="reviewStats"><strong id="reviewTotal">${gradeText(attempt)}</strong><span id="reviewProgress">${result.gradedCount}/${result.count} 题已批</span>
                    <div class="review-outcome-counts" aria-label="判定统计">${['correct', 'partial', 'incorrect'].map(value => `<span class="review-outcome-count ${value}" data-review-count="${value}" aria-label="${grading.outcomeLabels[value]} ${result.outcomes[value]} 题" title="${grading.outcomeLabels[value]}">${ic(outcomeIcons[value])}${result.outcomes[value]}</span>`).join('')}</div>
                    <div id="reviewRewards" aria-live="polite">${rewardLine(attempt)}</div>
                    ${result.legacy && !result.legacyOnly ? `<span class="smallmuted">原录入总分 ${result.legacy.score}/${result.legacy.total}</span>` : ''}
                    ${!attempt.practice ? '<button class="btn small on" data-diagnosis>考后诊断</button>' : ''}
                    ${native?.openZhiyan && !getState().active && attempt.stage === 'done' && attempt.training?.kind !== 'calc'
                        ? '<button class="btn small" data-zy-review>知识点复盘</button>' : ''}
                    ${attempt.report ? '<button class="btn small" data-review-action="report">整卷批改</button>' : ''}
                    ${attempt.events.length ? `<details class="review-events"><summary>考试事件 ${attempt.events.length}</summary><div>${attempt.events.map(event => `<p>${esc(PaperdeskTime.dateTime(event.time))} ${esc(event.type)}</p>`).join('')}</div></details>` : ''}
                    </div>
                    <div class="review-controls">
                        ${modeControls}${correctionControls}
                        ${navigationTools()}
                    </div>
                </div>
                <nav class="review-question-nav" aria-label="逐题查看与批改">${chips}</nav>
                ${body}
            </section>`;
        }

        function flushDraft(detach = false) {
            clearTimeout(draftTimer);
            const form = activeForm;
            if (form?.dirty) {
                const fields = {'#questionScore': {value: form.score}, '#questionFeedback': {value: form.comment}};
                const signature = JSON.stringify(fields);
                if (signature !== form.persisted && persistFormDraft(form.key, {fields, editors: {}})) {
                    form.persisted = signature;
                }
            }
            if (detach) {
                activeForm = null;
            }
        }

        function saveCurrent(clear = false) {
            const form = activeForm;
            if (!form || (!form.dirty && !clear)) {
                return true;
            }
            try {
                if (!clear && form.root.querySelector('#questionScore').validity.badInput) {
                    throw Error('请输入有效分数');
                }
                const accepted = mutate(next => {
                    const attempt = next.attempts.find(item => item.id === form.attemptId);
                    if (clear) {
                        grading.clearQuestionGrade(attempt, form.questionId);
                    } else {
                        const score = form.score.trim() === '' ? null : Number(form.score);
                        const prior = form.suggestion || attempt.questionGrades?.[form.questionId];
                        grading.setQuestionGrade(attempt, form.questionId, score, form.comment, prior);
                    }
                }, {draftKey: form.key});
                if (!accepted) {
                    flushDraft();
                    form.root.querySelector('.review-save-status').textContent = '保存失败，批改内容已保留，可重试';
                    return false;
                }
                clearTimeout(draftTimer);
                form.dirty = false;
                forgetRecoveryDraft(form.key);
                return true;
            } catch (error) {
                toast(error.message);
                return false;
            }
        }

        function bind() {
            for (const button of document.querySelectorAll('[data-history-status]')) {
                button.onclick = () => {
                    historyStatus = button.dataset.historyStatus;
                    render();
                };
            }
            for (const button of document.querySelectorAll('[data-training-filter]')) {
                button.onclick = () => {
                    historyKind = button.dataset.trainingFilter;
                    render();
                };
            }
            const attempt = currentAttempt();
            if (!attempt) {
                return;
            }
            const root = document.querySelector('.attempt-review');
            bindReviewLayout(root, attempt);
            bindReviewCode(root, attempt);
            const review = root.querySelector('[data-zy-review]');
            if (review) {
                review.onclick = () => {
                    if (!saveCurrent() || (correcting(attempt) && !correctionEditors.flushAll())) {
                        return;
                    }
                    const report = PaperdeskZhiyanReview.analyze(getState(), currentAttempt());
                    if (!report) {
                        return;
                    }
                    PaperdeskZhiyan.review(report, {esc, openModal, native, toast, jump(index) {
                        positions.set(attempt.id, index);
                        render();
                    }});
                };
            }
            const diagnosis = root.querySelector('[data-diagnosis]');
            if (diagnosis) {
                diagnosis.onclick = () => {
                    openModal('考后诊断', PaperdeskDiagnosisUI(currentAttempt(), esc, mdHTML, getState(), mathTypeset), null, '', true);
                    document.getElementById('modalCancel').textContent = '关闭';
                };
            }
            root.addEventListener('click', event => {
                const mode = event.target.closest('[data-review-mode]')?.dataset.reviewMode;
                if (mode && modes.get(attempt.id) !== mode && saveCurrent()) {
                    setReviewMode(attempt.id, mode);
                    render();
                }
            });
            const filter = root.querySelector('[data-correction-filter]');
            if (filter) {
                filter.onchange = () => {
                    correctionFilter = filter.value;
                    render();
                };
            }
            if (correcting(attempt)) {
                bindCorrection(root, attempt);
                return;
            }
            if (!attempt.questions.length) {
                return;
            }
            const index = position(attempt);
            const question = attempt.questions[index];
            const key = `grading:${attempt.id}:${question.id}`;
            activeForm = {
                root, key, attemptId: attempt.id, questionId: question.id,
                score: root.querySelector('#questionScore').value,
                comment: root.querySelector('#questionFeedback').value,
                dirty: Boolean(readFormDraft(key)),
            };
            function updateOutcome() {
                const score = activeForm.score.trim() === '' ? null : Number(activeForm.score);
                const result = grading.outcome(score, question.score);
                for (const button of root.querySelectorAll('[data-review-outcome]')) {
                    button.setAttribute('aria-pressed', String(button.dataset.reviewOutcome === result));
                }
            }
            function changed() {
                activeForm.score = root.querySelector('#questionScore').value;
                activeForm.comment = root.querySelector('#questionFeedback').value;
                activeForm.dirty = true;
                updateOutcome();
                root.querySelector('.review-save-status').textContent = '未保存';
                clearTimeout(draftTimer);
                draftTimer = setTimeout(flushDraft, 400);
            }
            const ai = root.querySelector('[data-grade-question]');
            if (ai) ai.onclick = () => {
                const form = activeForm;
                const {model, effort} = PaperdeskAI.preferences(getState());
                const replace = form.dirty || attempt.questionGrades?.[question.id];
                let busy = false;
                const description = `<p>${esc(model)} · ${esc(effort)}</p>
                    <p>本轮仅提交第 ${index + 1} 题、参考答案、评分标准、正式作答和本题附件给 Codex，消耗登录额度。沿用批改专用会话，不发送草稿。</p>
                    <p>${replace ? '新建议将替换框内的得分和意见，' : '得分和意见将填入右侧，'}可编辑后保存。</p>
                    <div class="smallmuted" role="status" id="questionGradeStatus"></div>`;
                openModal('AI 批改本题', description, async () => {
                    const submit = document.getElementById('modalOK');
                    const status = document.getElementById('questionGradeStatus');
                    busy = true;
                    submit.disabled = true;
                    submit.textContent = '批改中…';
                    status.textContent = '正在核对本题作答，可随时取消。';
                    try {
                        const result = await native.gradeQuestion({attemptId: attempt.id, questionId: question.id, index});
                        if (!submit.isConnected || form !== activeForm || !root.isConnected) return;
                        root.querySelector('#questionScore').value = result.score ?? '';
                        const feedback = root.querySelector('#questionFeedback');
                        feedback.value = result.comment;
                        feedback.classList.remove('hidden');
                        root.querySelector('.review-feedback-preview').classList.add('hidden');
                        root.querySelector('[data-review-action="feedbackMode"]').textContent = '预览';
                        changed();
                        form.suggestion = result;
                        flushDraft();
                        root.querySelector('.review-save-status').textContent = result.score == null
                            ? 'AI 未能确定分数，请人工核对' : 'AI 批改建议 · 待保存';
                    } catch (error) {
                        if (!submit.isConnected) return;
                        status.textContent = error.message.split('Error: ').pop();
                        submit.disabled = false;
                        submit.textContent = '重试';
                        return false;
                    } finally {
                        busy = false;
                    }
                }, '开始批改');
                setModalCleanup(() => {
                    if (busy) native.cancelQuestionGrade();
                });
            };
            root.querySelector('#questionScore').oninput = changed;
            PaperdeskEditor.bindFormulaInput(root.querySelector('#questionFeedback'), changed, getState().settings.snippets, PaperdeskEditor.inMath, {mathShortcut: true});
            root.onclick = event => {
                const outcome = event.target.closest('[data-review-outcome]')?.dataset.reviewOutcome;
                if (outcome) {
                    let score = 0;
                    if (outcome === 'correct') {
                        score = question.score;
                    } else if (outcome === 'partial') {
                        score = Math.round(question.score * 50) / 100;
                    }
                    root.querySelector('#questionScore').value = String(score);
                    changed();
                    return;
                }
                const image = event.target.closest('[data-review-image]');
                if (image) {
                    openImage(attempt, index, Number(image.dataset.reviewImage));
                    return;
                }
                const action = event.target.closest('[data-review-action]')?.dataset.reviewAction;
                if (action === 'save' || action === 'next' || action === 'clear') {
                    const earn = action === 'next' && earningGrade(attempt, index);
                    if (earn && !activeForm.score.trim()) {
                        root.querySelector('#questionScore').focus();
                        return toast('请先选择判定或填写分数');
                    }
                    if (saveCurrent(action === 'clear')) {
                        if (earn) {
                            prepare(attempt.id, index, 'correction');
                        } else if (action === 'next' && index + 1 < attempt.questions.length) {
                            positions.set(attempt.id, index + 1);
                        }
                        render();
                    }
                } else if (action === 'feedbackMode') {
                    const textarea = root.querySelector('#questionFeedback');
                    const preview = root.querySelector('.review-feedback-preview');
                    const editing = textarea.classList.contains('hidden');
                    textarea.classList.toggle('hidden', !editing);
                    preview.classList.toggle('hidden', editing);
                    event.target.closest('button').textContent = editing ? '预览' : '编辑';
                    if (editing) {
                        textarea.focus();
                    } else {
                        preview.innerHTML = mdHTML(textarea.value);
                        mathTypeset(preview);
                    }
                } else if (action === 'report') {
                    openModal('整卷批改', `<div class="doc">${mdHTML(attempt.report)}</div>`, null, '', true);
                    document.getElementById('modalCancel').textContent = '关闭';
                }
            };
            root.onkeydown = event => {
                if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && !event.isComposing) {
                    event.preventDefault();
                    root.querySelector('[data-review-action="next"]').click();
                }
            };
        }

        function openImage(attempt, questionIndex, attachmentIndex) {
            const files = attempt.attachments[questionIndex];
            const images = files.map((file, index) => ({file, index})).filter(item => item.file.data.startsWith('data:image/'));
            let selected = images.findIndex(item => item.index === attachmentIndex);
            let scale = 1;
            let rotation = 0;
            let fitting = true;
            openModal('答案图片', `<div class="answer-viewer-toolbar">
                <button class="btn small" data-image-action="previous" aria-label="上一张图片" title="上一张">${ic('arrowleft')}</button><span id="answerImageCount"></span><button class="btn small" data-image-action="next" aria-label="下一张图片" title="下一张">${ic('arrowright')}</button>
                <span class="answer-viewer-name"></span><button class="btn small" data-image-action="out" aria-label="缩小图片">−</button><span id="answerImageZoom"></span>
                <button class="btn small" data-image-action="in" aria-label="放大图片">＋</button><button class="btn small" data-image-action="fit">适应窗口</button><button class="btn small" data-image-action="rotate">旋转</button></div>
                <div class="answer-viewer-viewport"><div class="answer-viewer-stage"><div class="answer-viewer-canvas"><img draggable="false" alt=""></div></div></div>`, null, '', true);
            const modal = document.querySelector('.modal');
            modal.classList.add('answer-viewer-modal');
            document.getElementById('modalCancel').textContent = '关闭';
            const viewport = modal.querySelector('.answer-viewer-viewport');
            const canvas = modal.querySelector('.answer-viewer-canvas');
            const image = canvas.querySelector('img');
            function resize() {
                if (!image.naturalWidth) {
                    return;
                }
                const sideways = Math.abs(rotation % 180) === 90;
                const width = sideways ? image.naturalHeight : image.naturalWidth;
                const height = sideways ? image.naturalWidth : image.naturalHeight;
                if (fitting) {
                    scale = Math.min(1, (viewport.clientWidth - 48) / width, (viewport.clientHeight - 48) / height);
                }
                canvas.style.width = width * scale + 'px';
                canvas.style.height = height * scale + 'px';
                image.style.width = image.naturalWidth * scale + 'px';
                image.style.height = image.naturalHeight * scale + 'px';
                image.style.transform = `translate(-50%, -50%) rotate(${rotation}deg)`;
                modal.querySelector('#answerImageZoom').textContent = Math.round(scale * 100) + '%';
            }
            function show() {
                const {file} = images[selected];
                fitting = true;
                rotation = Number(file.rotation) || 0;
                image.onload = resize;
                image.alt = file.name;
                image.src = file.data;
                modal.querySelector('.answer-viewer-name').textContent = file.name;
                modal.querySelector('#answerImageCount').textContent = `${selected + 1} / ${images.length}`;
                modal.querySelector('[data-image-action="previous"]').disabled = selected === 0;
                modal.querySelector('[data-image-action="next"]').disabled = selected === images.length - 1;
                viewport.scrollTo(0, 0);
                if (image.complete) {
                    resize();
                }
            }
            function navigate(offset) {
                const target = selected + offset;
                if (target >= 0 && target < images.length) {
                    selected = target;
                    show();
                }
            }
            modal.querySelector('.answer-viewer-toolbar').onclick = event => {
                const action = event.target.closest('[data-image-action]')?.dataset.imageAction;
                if (action === 'previous' || action === 'next') {
                    navigate(action === 'previous' ? -1 : 1);
                    return;
                }
                if (action === 'in' || action === 'out') {
                    fitting = false;
                    scale = Math.max(0.05, Math.min(8, scale * (action === 'in' ? 1.25 : 0.8)));
                } else if (action === 'fit') {
                    fitting = true;
                } else if (action === 'rotate') {
                    rotation = (rotation + 90) % 360;
                }
                resize();
            };
            modal.addEventListener('keydown', event => {
                if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                    event.preventDefault();
                    event.stopPropagation();
                    navigate(event.key === 'ArrowLeft' ? -1 : 1);
                }
            });
            viewport.onpointerdown = event => {
                if (event.button !== 0) {
                    return;
                }
                event.preventDefault();
                viewport.setPointerCapture(event.pointerId);
                const start = {x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop};
                viewport.onpointermove = move => viewport.scrollTo(start.left + start.x - move.clientX, start.top + start.y - move.clientY);
                viewport.onpointerup = viewport.onpointercancel = () => {
                    viewport.onpointermove = null;
                };
            };
            window.addEventListener('resize', resize);
            setModalCleanup(() => window.removeEventListener('resize', resize));
            show();
        }

        window.addEventListener('beforeunload', () => flushDraft());
        function acceptImported(draftKeys) {
            if (activeForm && draftKeys.includes(activeForm.key)) {
                clearTimeout(draftTimer);
                activeForm.dirty = false;
            }
        }

        return {pageHTML, pendingHTML, bind, prepare, flushDraft, acceptImported, refreshCorrections, refreshRewards};
    },
};
