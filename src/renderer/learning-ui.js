window.PaperdeskLearningUI = (() => {
    const {stages, outcomes, methods, causes, abilities, usage, confidence} = PaperdeskLearning.dictionary;

    function html(grade, esc) {
        const data = grade?.learning;
        if (grade?.learningIssue) {
            return '<p>本题成绩已保存，诊断未计入能力统计。</p><p>' + esc(grade.learningIssue) + '</p>';
        }
        if (!data?.steps?.length) return '';
        const primary = data.errors.find(error => error.role === 'primary');
        const steps = data.steps.map((step, index) => {
            const main = primary?.step === index + 1;
            return `<li class="${main ? 'key-step' : ''}">
                <b>${stages[step.stage]}</b><small>${main ? '主要失分点' : outcomes[step.status]}</small>
                <div>${esc(step.evidence)}</div>
            </li>`;
        });
        const evidence = data.abilities.map(item => {
            const rating = item.rating === null ? '未观测' : item.rating + ' / 4';
            return `<p><b>${abilities[item.id]}　${rating}</b>
                <small>步骤 ${item.steps.join('、')} · 难度 L${item.difficulty} · ${confidence[item.confidence]}置信度</small></p>`;
        });
        const techniques = data.methods.map(item => methods[item.id] + '（' + usage[item.status] + '）');
        return `<section class="learning-dialog">
            <strong>${primary ? causes[primary.code] : '解题过程'}</strong>
            <ol>${steps.join('')}</ol>
            ${data.check ? '<div class="learning-check"><b>自检</b>' + esc(data.check) + '</div>' : ''}
            <details><summary>能力与方法依据</summary>${evidence.join('')}
            <div>${techniques.join('　')}</div></details>
        </section>`;
    }
    return {html};
})();
