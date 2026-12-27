/* 模型和强度是全局偏好，是否将本场正式作答发给 Codex 由考前决定。 */
window.PaperdeskAI = (() => {
    const bridge = window.paperdesk;
    const enabled = Boolean(bridge?.gradingModels);
    let models;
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

    const {purposes, preferences, update} = PaperdeskCodexSettings;

    const symbols = {grading: 'edit', generation: 'grid', review: 'check', tutor: 'book', island: 'sprout'};
    const strengths = {low: '低', medium: '中', high: '高', xhigh: '很高', max: '最大', ultra: '超高'};

    function settings(state, opts, ic) {
        if (!enabled) return '';
        models = bridge.gradingModels();
        const directories = [['auto', '自动（优先 ~/.codex-e）'], ['.codex-e', '~/.codex-e'], ['.codex', '~/.codex']];
        const rows = Object.entries(purposes).map(([purpose, label]) => {
            const {model, effort} = preferences(state, purpose);
            const choices = [...new Set([model, ...Object.keys(models)])];
            const levels = [...new Set([...(models[model] || []), effort])];
            const suffix = purpose === 'grading' ? '' : purpose;
            return `<div class="codex-purpose" data-purpose="${purpose}">
                <strong>${ic(symbols[purpose])}${label}</strong>
                <div class="ai-choice"><select id="codexModel${suffix}" aria-label="${label}模型">${opts(choices.map(name => [name, name]), model)}</select>${ic('down')}</div>
                <div class="ai-choice"><select id="codexEffort${suffix}" aria-label="${label}思考强度">${opts(levels.map(level => [level, strengths[level] || level]), effort)}</select>${ic('down')}</div>
            </div>`;
        }).join('');
        return `<section class="panel ai-settings">
            <div class="ai-heading"><h3>AI 模型设置</h3><span>仅对新任务生效</span></div>
            <label class="ai-saving"><strong>Codex 配置目录</strong>
                <span class="ai-choice"><select id="codexDirectory">${opts(directories, state.settings.codexDirectory || 'auto')}</select>${ic('down')}</span></label>
            <div class="codex-purpose ai-columns"><span>用途</span><span>Codex 模型</span><span>思考强度</span></div>
            ${rows}
            <label class="ai-saving"><span><strong>辅导省额模式</strong>
                <small>只发送最近 3 轮对话，重复检查优先复用上次结果</small></span>
                <input type="checkbox" role="switch" id="tutorEconomy" ${state.settings.tutorEconomy ? 'checked' : ''}></label>
            <label class="ai-saving"><span><strong>自动生成考后诊断</strong>
                <small>批改完成后，用批改模型分析本卷作答、附件、能力评分和答题节奏，生成训练计划。关闭后可在考后诊断里手动生成。</small></span>
                <input type="checkbox" role="switch" id="autoExamReport" ${state.settings.autoExamReport !== false ? 'checked' : ''}></label>
            <details class="ai-notes"><summary>${ic('chev')}额度与数据说明</summary>
                <p>省额模式保留本地完整对话。较早的追问可能需要补充背景。点击「重新提问」仍会调用 Codex。</p>
                <p>每组变式分别请求出题与验题。实际额度消耗随模型、思考强度和任务内容变化。</p>
                <p>单题和整卷批改共用本工作区的 Codex 批改会话。勾选自动批改后，交卷及补交完成时发送题目、参考答案和正式作答，不含草稿。批改中退出应用，重启后会重新请求。</p>
            </details></section>`;
    }

    function bindSettings(mutate, render) {
        if (!enabled) return;
        const directory = document.getElementById('codexDirectory');
        directory.onchange = () => {
            mutate(state => {
                state.settings.codexDirectory = directory.value;
            });
            render();
        };
        const automatic = document.getElementById('autoExamReport');
        automatic.onchange = () => {
            if (!mutate(state => { state.settings.autoExamReport = automatic.checked; })) automatic.checked = !automatic.checked;
        };
        const saving = document.getElementById('tutorEconomy');
        saving.onchange = () => {
            if (!mutate(state => { state.settings.tutorEconomy = saving.checked; })) saving.checked = !saving.checked;
        };
        for (const row of document.querySelectorAll('.codex-purpose[data-purpose]')) {
            const [model, effort] = row.querySelectorAll('select');
            row.onchange = () => {
                const levels = models[model.value] || [effort.value];
                const fallback = levels.includes('medium') ? 'medium' : levels[0];
                const config = {model: model.value, effort: levels.includes(effort.value) ? effort.value : fallback};
                mutate(state => update(state, row.dataset.purpose, config));
                render();
            };
        }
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
        if (detail && job.status === 'done') {
            return job.message ? `<div class="ai-job">${esc(job.message)}</div>` : '';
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
