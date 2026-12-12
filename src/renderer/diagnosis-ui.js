/* 只在打开复盘弹窗时生成统计，不为每次输入重新计算整卷。 */
window.PaperdeskDiagnosisUI = function (attempt, esc, mdHTML, state) {
    const overrides = PaperdeskMistakes.overrides(state);
    const {rows, phases, groups} = PaperdeskDiagnosis.analyze(attempt, id =>
        overrides.get(PaperdeskMistakes.identity(attempt.id, id)));
    const number = value => Math.round(value * 100) / 100;
    function time(seconds) {
        if (!Number.isFinite(seconds)) {
            return '—';
        }
        if (seconds > 0 && seconds < 1) {
            return '不足 1 秒';
        }
        const value = Math.round(seconds);
        return value < 60 ? value + ' 秒' : Math.floor(value / 60) + '分' + value % 60 + '秒';
    }
    const label = index => esc(attempt.questions[index].number || index + 1);
    const legacy = !attempt.behavior?.rows;
    const visited = rows.filter(row => row.visit);
    const longest = visited.reduce((best, row) => !best || row.visit.seconds > best.visit.seconds ? row : best, null);
    const over = rows.filter(row => row.over);
    const pending = rows.filter(row => row.loss === null).length;
    const maximum = Math.max(1, longest?.visit.seconds || 0);
    const totalLoss = groups.reduce((sum, group) => sum + group.loss, 0);
    const metrics = [
        ['累计用时', time(attempt.elapsed || null)],
        [legacy ? '有计时的题目' : '已查看题目', visited.length + ' / ' + rows.length],
        ['回访次数', legacy ? '未记录' : visited.reduce((sum, row) => sum + row.visit.returns, 0)],
        ['超过建议用时', visited.some(row => attempt.questions[row.index].minutes > 0) ? over.length + ' 题' : '—'],
    ];
    function phaseRow(phase, title) {
        const speed = phase.seconds >= 10 ? number(phase.answers * 60 / phase.seconds) : null;
        const accuracy = phase.graded ? Math.round(100 * phase.correct / phase.graded) + '%（' + phase.correct + '/' + phase.graded + '）' : '—';
        return `<tr><th>${title}</th><td>${time(phase.seconds)}</td><td>${phase.answers}</td>
            <td>${speed === null ? '—' : speed}</td><td>${accuracy}</td></tr>`;
    }
    function lossGroup(group, index) {
        const items = group.items.map(item => `<div class="diagnosis-item">
            <b>第 ${label(item.index)} 题 · 失 ${number(item.loss)} 分</b>
            ${item.evidence ? esc(item.evidence) : '暂无归因依据'}
            ${item.advice ? '<p>' + esc(item.advice) + '</p>' : ''}
        </div>`).join('');
        return `<details ${index === 0 ? 'open' : ''}><summary>${esc(group.cause)} · ${group.items.length} 题
            <b>${number(group.loss)} 分</b></summary>${items}</details>`;
    }
    function questionRow({visit, status, index, over}) {
        const question = attempt.questions[index];
        const target = question.minutes > 0 ? time(question.minutes * 60) : '—';
        const width = visit ? Math.round(100 * visit.seconds / maximum) : 0;
        return `<tr><th title="${esc(question.title)}">${label(index)}</th><td>${time(visit?.firstStay)}</td>
            <td class="${over ? 'diagnosis-over' : ''}">${time(visit?.seconds)}
            <div class="diagnosis-line"><i style="width:${width}%"></i></div></td>
            <td>${target}</td><td>${esc(visit?.returns ?? '—')}</td>
            <td>${time(visit?.skipAfter)}</td><td>${status}</td></tr>`;
    }
    return `<section class="diagnosis">
        <div class="diagnosis-metrics">${metrics.map(([name, value]) => `<div>${name}<strong>${esc(value)}</strong></div>`).join('')}</div>
        ${longest ? `<p>第 ${label(longest.index)} 题停留最久，用了 ${time(longest.visit.seconds)}。${longest.over ? '下次到建议用时时，可以先标记，再决定是否继续。' : ''}</p>` : ''}
        ${attempt.historicalAnalysis?.report ? '<h3>历史补分析</h3><div class="doc">' + mdHTML(attempt.historicalAnalysis.report) + '</div>' : ''}
        ${attempt.aiGrading && attempt.report ? '<h3>AI 初评建议</h3><div class="doc">' + mdHTML(attempt.report) + '</div>' : ''}
        <h3>失分原因 <small>已评分题目共失 ${number(totalLoss)} 分${pending ? ' · ' + pending + ' 题待批' : ''}</small></h3>
        ${groups.map(lossGroup).join('') || '<p>' + (pending ? '评分完成后会显示失分统计。' : '已评分题目均为满分。') + '</p>'}
        ${legacy ? '<p class="smallmuted">旧卷仅保留已有的前台计时。首次停留、回访、跳题时间及末段节奏未记录。</p>' : `<h3>临近交卷的节奏</h3>
        <table><thead><tr><th>阶段</th><th>实际用时</th><th>新答题数</th><th>题 / 分钟</th><th>全对率</th></tr></thead>
        <tbody>${phaseRow(phases[0], '前 80%')}${phaseRow(phases[1], '最后 20%')}</tbody></table>
        <p class="smallmuted">按整卷限时划分，不足 10 秒不折算速度。按首次输入时间统计交卷时有答案的纯电子题，全对率只算已评分题。</p>`}
        <h3>逐题用时</h3>
        <div class="diagnosis-scroll"><table><thead><tr><th>题号</th><th>首次停留</th><th>累计停留</th><th>建议</th><th>回访</th><th>首次空答切走</th><th>提交状态</th></tr></thead>
        <tbody>${rows.map(questionRow).join('')}</tbody></table></div>
        ${legacy ? '' : '<p class="smallmuted">停留指该题处于选中状态的时间，包含离开窗口的时间，扣除暂停和补交。空答切走只统计电子题，不代表放弃。未录入表示未记录到电子答案。</p>'}
    </section>`;
};
