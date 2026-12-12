/* 模型和强度是全局偏好，是否将本场正式作答发给 Codex 由考前决定。 */
window.PaperdeskAI = (() => {
    const bridge = window.paperdesk;
    const enabled = Boolean(bridge?.gradingModels);
    const models = enabled ? bridge.gradingModels() : {};
    const labels = {queued: '等待 AI 批改', done: 'AI 已批改', partial: 'AI 批改 · 待复核', failed: 'AI 批改失败'};
    let running = enabled ? bridge.runningGrading() : null;
    bridge?.onGradingProgress?.(id => {
        running = id;
        for (const element of document.querySelectorAll('[data-grading-job]')) {
            if (element.dataset.gradingJob === id) {
                element.textContent = 'AI 批改中';
            }
        }
    });

    function preferences(state) {
        const selected = state.settings.codexModel;
        const model = typeof selected === 'string' && /^gpt-[\w.-]+$/.test(selected) ? selected : 'gpt-6.1-sol';
        const known = ['low', 'medium', 'high', 'xhigh', 'max', 'ultra'];
        const effort = known.includes(state.settings.codexEffort) ? state.settings.codexEffort : 'medium';
        return {model, effort};
    }

    function settings(state, opts) {
        if (!enabled) {
            return '';
        }
        const {model, effort} = preferences(state);
        const choices = [...new Set([model, ...Object.keys(models)])];
        const levels = [...new Set([...(models[model] || []), effort])];
        return `<section class="panel"><h3>AI 自动批改与变式练习</h3>
            <label class="field">Codex 模型<select id="codexModel">${opts(choices.map(name => [name, name]), model)}</select></label>
            <label class="field">思考强度<select id="codexEffort">${opts(levels.map(level => [level, level]), effort)}</select></label>
            <p>模拟考试在开考前勾选，限时抢分在训练设置中开启。完成交卷及附件补交后，题目、参考答案和正式作答会发送给 Codex，使用本机登录额度。草稿不参与批改。</p>
            <p>批改期间可以离开复盘页。退出应用会中断任务，重新打开后将重新请求批改。</p>
        </section>`;
    }

    function bindSettings(mutate, render) {
        if (!enabled) {
            return;
        }
        const model = document.getElementById('codexModel');
        const effort = document.getElementById('codexEffort');
        function save() {
            mutate(state => {
                state.settings.codexModel = model.value;
                const levels = models[model.value] || [effort.value];
                state.settings.codexEffort = levels.includes(effort.value) ? effort.value : levels[0];
            });
            render();
        }
        model.onchange = save;
        effort.onchange = save;
    }

    function consent(state, checked = false) {
        if (!enabled) {
            return '';
        }
        const {model, effort} = preferences(state);
        return `<section class="ai-consent">
            <label class="pilltoggle"><input id="autoGrade" type="checkbox" ${checked ? 'checked' : ''}>交卷后自动批改</label>
            <span class="smallmuted">${model} · ${effort}。归档后发送本卷题目、参考答案、正式答案、附件及逐题计时与回访摘要至 Codex，消耗登录额度。</span></section>`;
    }

    function badge(attempt, esc, detail = false) {
        const job = attempt.aiGrading;
        if (!job || !Object.hasOwn(labels, job.status)) {
            return '';
        }
        const active = job.status === 'queued' && job.id === running;
        const label = active ? 'AI 批改中' : labels[job.status];
        const retry = detail && job.status === 'failed' && enabled
            ? '<button class="btn small" data-a="retryGrading">重新批改</button>' : '';
        return `<div class="ai-job"><strong data-grading-job="${esc(job.id)}">${label}</strong>
            ${detail ? esc(job.model) + ' · ' + esc(job.effort) : ''}
            ${detail && job.message ? esc(job.message) : ''}${retry}</div>`;
    }

    function retry(state, id, openModal, mutate, render) {
        const {model, effort} = preferences(state);
        openModal('重新批改', `<p>使用 ${model} · ${effort} 重新发送本卷、正式作答及附件、逐题计时与回访摘要。保留人工评分及批改草稿。</p>`, () => {
            const saved = mutate(next => {
                const attempt = next.attempts.find(item => item.id === id);
                if (attempt?.aiGrading?.status !== 'failed') {
                    throw Error('当前任务不可重试');
                }
                attempt.aiGrading = {id: crypto.randomUUID(), status: 'queued', model, effort};
            });
            if (saved) {
                render();
            }
            return saved;
        }, '重新批改');
    }

    return {settings, bindSettings, consent, preferences, badge, retry};
})();
