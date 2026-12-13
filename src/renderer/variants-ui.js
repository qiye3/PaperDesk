/* 变式与正式题库分开保存，练习沿用已有考试和归档流程。 */
window.PaperdeskVariantsUI = {
    create({getState, visible, navigate, saveSets, collect, beginExam, render, openModal, toast, header, esc, btn, $}) {
        const bridge = window.paperdesk;
        const sets = () => getState().variantSets || [];
        let filter = null;
        let job = null;
        let failed = null;
        const related = (set, ref) => ref.attemptId
            ? set.origin.attemptId === ref.attemptId && set.origin.questionId === ref.questionId
            : set.origin.libraryId === ref.questionId;

        function entry(question, attempt) {
            if (!bridge?.generateVariants || !question) return '';
            const ref = {questionId: question.id, attemptId: attempt?.id || ''};
            const key = esc(encodeURIComponent(JSON.stringify(ref)));
            const count = sets().filter(set => related(set, ref)).length;
            return btn('生成变式', null, 'variant:new:' + key, 'small')
                + (count ? btn('关联变式 · ' + count, null, 'variant:linked:' + key, 'small') : '');
        }

        function options(values, selected) {
            return values.map(v => `<option ${v === selected ? 'selected' : ''}>${v}</option>`).join('');
        }

        function timing(minutes = 0) {
            return `<label class="field">限时（分钟，留空不限时）<input id="variantTime" type="number" min="1" max="600" value="${Number(minutes) || ''}"></label>
                ${PaperdeskAI.consent(getState())}`;
        }

        function settings() {
            const minutes = Number($('#variantTime').value);
            if (!$('#variantTime').checkValidity() || !Number.isInteger(minutes)) throw Error('限时应为 1–600 分钟');
            return {minutes, autoGrade: $('#autoGrade')?.checked ? PaperdeskAI.preferences(getState()) : null};
        }

        function configure(ref, preset = {}) {
            if (job) return toast('已有任务运行中，可在变式练习页取消');
            const state = getState();
            const pool = ref.attemptId ? state.attempts.find(a => a.id === ref.attemptId)?.questions : state.questions;
            const question = pool?.find(q => q.id === ref.questionId);
            if (!question) return toast('原题已不存在');
            const generation = PaperdeskAI.preferences(state, 'generation');
            const review = PaperdeskAI.preferences(state, 'review');
            openModal('生成变式', `<p>${esc(question.title)}</p>
                <div class="grid2">
                <label class="field">练习方向<select id="variantDirection">${options(['同类巩固','方法迁移','难度提升','自由探索'], preset.direction)}</select></label>
                <label class="field">相对难度<select id="variantDifficulty">${options(['降低','相近','提高'], preset.difficulty || '相近')}</select></label>
                <label class="field">题量<select id="variantCount">${options([1,3,5,10], preset.count || 3)}</select></label>
                <label class="field">补充要求<input id="variantExtra" maxlength="500" placeholder="例如结合量化金融场景" value="${esc(preset.extra || '')}"></label></div>
                <label class="pilltoggle"><input type="checkbox" id="variantHistory" ${preset.history === false ? '' : 'checked'}>针对历史错因</label>
                <p class="smallmuted">出题 ${generation.model} · ${generation.effort}　验题 ${review.model} · ${review.effort}<br>共两次 Codex 请求，消耗登录额度。发送原题、参考答案与补充要求。勾选后附相关错因${ref.attemptId ? '及本次该题的正式作答、附件和批注' : ''}，不含草稿。</p>
                ${timing(preset.minutes)}`, () => {
                const request = {questionId: ref.questionId, attemptId: ref.attemptId, direction: $('#variantDirection').value, difficulty: $('#variantDifficulty').value,
                    count: Number($('#variantCount').value), history: $('#variantHistory').checked,
                    extra: $('#variantExtra').value.trim(), ...settings()};
                generate(request);
            }, '生成并开始');
            $('#variantDirection').onchange = event => {
                if (event.target.value === '难度提升') $('#variantDifficulty').value = '提高';
            };
        }

        function start(set, rows, config) {
            const {minutes, autoGrade} = config;
            beginExam(rows, '变式 · ' + set.origin.title, minutes || rows.reduce((n,q) => n + q.minutes, 0),
                !minutes, false, null, false, '', {kind: 'variant', setId: set.id, origin: set.origin, autoGrade});
        }

        bridge?.onVariantReview?.(() => {
            if (!job) return;
            job.stage = '正在独立验题';
            if ($('#variantStage')) $('#variantStage').textContent = job.stage;
        });

        async function generate(request) {
            failed = filter = null;
            job = {stage: '正在生成 ' + request.count + ' 道题'};
            navigate();
            try {
                const set = await bridge.generateVariants(request);
                if (getState().active || job.cancelled) return;
                if (!saveSets([set, ...sets()])) throw Error('保存失败，请核对工作区');
                if (visible() && !filter && !$('#modalTitle') && document.hasFocus()) {
                    start(set, set.questions, request);
                } else {
                    toast('生成完成，可在变式练习中开始');
                }
            } catch (error) {
                if (!job.cancelled && !getState().active) {
                    failed = {request, message: error.message.replace(/^.*?pd:generate-variants.*?: /, '').split('Error: ').pop()};
                    toast('生成失败，可在变式练习中重试');
                }
            } finally {
                job = null;
                if (visible()) render();
            }
        }

        function pageHTML() {
            const state = getState();
            const scores = new Map();
            for (const attempt of state.attempts) {
                if (attempt.training?.kind !== 'variant') continue;
                for (const q of attempt.questions) {
                    const score = attempt.questionGrades?.[q.id]?.score;
                    const label = Number.isFinite(score) ? (score === q.score ? '已掌握 ' : '待巩固 ') + score + '/' + q.score : '待批改';
                    if (!scores.has(q.id)) scores.set(q.id, []);
                    scores.get(q.id).push(btn(label, null, 'viewHistory:' + esc(attempt.id), 'small'));
                }
            }
            const items = sets().filter(set => !filter || related(set, filter));
            const status = job ? `<section class="panel"><div class="actions"><strong id="variantStage">${job.stage}</strong>
                ${btn('取消生成', null, 'variant:cancel', 'small')}</div><p class="smallmuted">留在此页将自动开始。可以离开，另开考试或退出应用会取消生成。</p></section>`
                : failed ? `<section class="panel">${esc(failed.message)} ${btn('重试', null, 'variant:retry')}</section>` : '';
            const groups = items.map(set => {
                const id = esc(set.id);
                return `<section class="panel"><div class="actions"><strong>${esc(set.origin.title)}</strong>
                    <span class="smallmuted">${esc(set.direction)} · ${esc(set.difficulty)} · ${esc(PaperdeskTime.date(set.created))}</span>
                    ${btn('整组练习','play','variant:start:' + id,'small primary')}
                    ${btn('重新生成',null,'variant:again:' + id,'small')}
                    ${btn('删除整组',null,'variant:delete:' + id,'small')}</div>
                    ${set.questions.map(q => {
                        const key = id + ':' + esc(q.id);
                        return `<div class="variant-row"><div><strong>${esc(q.title)}</strong>
                            <div class="smallmuted">${esc(q.tags.join(' · '))} · ${q.minutes} 分钟 · ${q.score} 分</div></div>
                            <div class="actions">${(scores.get(q.id) || []).join('')}
                            ${btn('练习',null,'variant:start:' + key,'small')}
                            ${btn(q.fav ? '取消收藏' : '收藏',null,'variant:favorite:' + key,'small')}
                            ${btn('加入题库',null,'variant:collect:' + key,'small')}
                            ${btn('删除',null,'variant:delete:' + key,'small')}</div></div>`;
                    }).join('')}</section>`;
            }).join('');
            return header('变式练习', '独立保存，手动收录后进入题库', filter ? btn('全部变式',null,'variant:all') : '')
                + `<div class="contentpage variant-list">${status}${groups || (status ? '' : '<div class="empty">从题库、考后复盘或错因记录中选择一道题，点击「生成变式」。</div>')}</div>`;
        }

        function action([op, id, qid]) {
            if (getState().active) return;
            if (op === 'new') return configure(JSON.parse(decodeURIComponent(id)));
            if (op === 'all' || op === 'linked') {
                filter = id ? JSON.parse(decodeURIComponent(id)) : null;
                return navigate();
            }
            if (op === 'cancel' && job) {
                job.cancelled = true;
                return bridge.cancelVariants();
            }
            if (op === 'retry' && failed) return configure(failed.request, failed.request);
            const set = sets().find(item => item.id === id);
            if (!set) return;
            const q = set.questions.find(item => item.id === qid);
            if (qid && !q) return;
            if (op === 'again') return configure(set.origin, set);
            if (op === 'collect') return collect(set, q);
            if (op === 'start') {
                return openModal('开始变式练习', `<p>${esc(q?.title || set.origin.title)}</p>${timing()}`, () => {
                    start(set, q ? [q] : set.questions, settings());
                }, '开始练习');
            }
            function update() {
                const next = structuredClone(sets());
                const group = next.find(item => item.id === id);
                if (!group) return;
                if (op === 'favorite') {
                    group.questions.find(item => item.id === qid).fav = !q.fav;
                } else {
                    group.questions = group.questions.filter(item => qid && item.id !== qid);
                }
                if (saveSets(next.filter(item => item.questions.length))) render();
            }
            if (op === 'favorite') update();
            if (op === 'delete') openModal('删除变式', '<p>删除所选变式，保留已归档的作答和已收录的题目。</p>', update, '删除');
        }
        return {entry, pageHTML, action};
    },
};
