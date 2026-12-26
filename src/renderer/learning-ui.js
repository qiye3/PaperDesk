/* 诊断从成绩快照读取。证据只按纯文本显示，不能成为可执行的页面内容。 */
window.PaperdeskLearningUI = (() => {
    const {stages, outcomes, methods, causes, abilities, confidence, usage, roles} = PaperdeskLearning.dictionary;

    function stepList(data, esc) {
        return data.steps.map((item, index) => {
            const errors = data.errors.filter(error => error.step === index + 1).map(error =>
                `<small>${roles[error.role]} · ${causes[error.code]}${error.blocks ? ' · 阻断后续' : ''} · ${confidence[error.confidence]}置信度</small>`);
            return `<div class="learning-step">
                <span>${index + 1}　${stages[item.stage]}</span>
                <span data-result="${item.status}">${outcomes[item.status]}</span>
                <div>${esc(item.evidence)}${errors.join('')}</div>
            </div>`;
        }).join('');
    }

    function abilityList(data) {
        return data.abilities.map(item => {
            const rating = item.rating === null ? '未观测' : item.rating + ' / 4';
            const title = '难度 L' + item.difficulty + ' · 考察强度 ' + item.importance + ' · 置信度' + confidence[item.confidence];
            return `<div class="learning-rating" title="${title}">
                <span>${abilities[item.id]}</span><b>${rating}</b>
                <small>步骤 ${item.steps.join('、')}</small>
            </div>`;
        }).join('');
    }

    function html(grade, esc) {
        if (grade?.learningIssue) {
            return '<div data-learning class="smallmuted">诊断待复核，暂不计入能力统计</div>';
        }
        const data = grade?.learning;
        if (!data?.steps.length) {
            return '';
        }
        const primary = data.errors.find(error => error.role === 'primary');
        const summary = primary ? causes[primary.code] : '解题过程';
        const techniques = data.methods.map(item =>
            `<span class="mistake-chip" title="步骤 ${item.step}">${methods[item.id]} · ${usage[item.status]}</span>`);
        const observed = data.abilities.filter(item => item.rating !== null).length;
        return `<section class="learning-note" data-learning>
            <details><summary><strong>${summary}</strong>
                <span>${data.steps.length} 步 · ${observed} 项能力有证据</span><em></em></summary>
                <div class="learning-steps">${stepList(data, esc)}</div>
                ${techniques.length ? '<div class="learning-methods">' + techniques.join('') + '</div>' : ''}
                ${data.abilities.length ? '<div class="learning-ratings">' + abilityList(data) + '</div>' : ''}
            </details>
            ${data.check ? '<div class="learning-check"><b>自检</b>' + esc(data.check) + '</div>' : ''}
        </section>`;
    }
    return {html};
})();
