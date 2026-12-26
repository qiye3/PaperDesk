// 本页只展示报告。模型给出的文字一律按纯文本处理，题目与分数从当前工作区读取。
window.PaperdeskStudyReport = function ({ state, esc, mdHTML, openModal, review, showProfile }) {
    const root = document.getElementById('studyReport');
    if (!root) return;
    const native = window.paperdesk;
    const status = native?.studyReport?.();
    if (!status) return;
    const { phase, report } = status;
    if (phase !== 'ready') {
        const message = {
            empty: '有了逐题能力评分，这里就会显示你的训练建议。',
            failed: '这次没能更新学习诊断，考试成绩已保留。',
            running: '正在结合最近的作答更新诊断…',
            waiting: '正在检查批改记录…',
            paused: '考试结束后继续分析。',
        };
        root.innerHTML =
            '<div class="report-status">' +
            message[phase] +
            (phase === 'failed' ? ' <button class="btn small">重试</button>' : '') +
            '</div>';
        if (phase === 'failed') root.querySelector('button').onclick = () => native.retryStudyReport();
        return;
    }
    const exams = new Map(state.attempts.map((a) => [a.id, a]));
    const lookup = (ref) => {
        const a = exams.get(ref.attempt),
            q = a?.questions[ref.index];
        return { a, q, g: a?.questionGrades?.[q?.id] };
    };
    const tasks = report.tasks.filter((t) => lookup(t).q);
    let selected = 0;
    const labels = ['相对优势', '常见难点', '优先训练'];
    const pct = (g) => Math.round((100 * g.passed) / g.total);
    const findings = report.highlights
        .map(
            (g, i) =>
                `<button data-finding="${i}"><span>${g.total < 5 ? '样本较少' : labels[i]}</span><strong>${esc(g.label)} <small>${g.level ? 'L' + g.level : '全部难度'}</small></strong><div><b>${g.total >= 5 ? pct(g) + '%' : '—'}</b>　${g.passed} / ${g.total} 题达标 ›</div></button>`,
        )
        .join('');
    const chart = PaperdeskAbilityProfile({
        state,
        esc,
        preview: true,
        profileOptions: { active: report.highlights[2]?.id || 'A03' },
    });
    root.innerHTML = `<div id="diagnosticHome"><section class="panel hero35"><div class="story"><div class="eyebrow">个人学习诊断 <span>全部已批试卷 · 首次作答</span></div>
 <h2>${esc(report.headline)}</h2><p>${esc(report.summary)}</p><div class="findings">${findings}</div></div>
 <div class="rad35">${chart}<button class="jump" data-full>查看完整能力画像 ›</button></div></section>
 ${
     tasks.length
         ? `<div class="heading35"><h3>下一步练什么</h3><button data-rule>推荐依据 ›</button></div>
 <section class="panel work35"><div class="queue">${tasks.map((t, i) => `<button data-priority="${i}"><i>0${i + 1}</i><div><strong>${esc(t.title)}</strong><p>${esc(t.reason)}</p></div><span>›</span></button>`).join('')}</div><div id="case35"></div></section>`
         : ''
 }
 <div class="foot35">单题能力评分达到 3 / 4 算达标。少于 5 题不显示达标率。时间和目录筛选仅影响下方训练统计。</div></div>`;
    function choose(i) {
        selected = i;
        const t = tasks[i],
            { q, a } = lookup(t);
        root.querySelectorAll('[data-priority]').forEach((b, j) => b.setAttribute('aria-pressed', i === j));
        root.querySelector('#case35').innerHTML =
            `<div class="eyebrow">从这道题开始 <span>${esc(a.title)} · 第 ${t.index + 1} 题</span></div>
 <h3>${esc(q.title)}</h3><p>${esc(t.feedback)}</p><div class="train35"><b>重做要点</b>${esc(t.exercise)}</div>
 <div class="action35"><button class="btn primary" data-solve>试做这道题</button><button class="btn" data-proof>查看 ${t.group.total} 题依据</button><button data-original>原作答与批改 ›</button></div>`;
    }
    if (tasks.length) choose(0);
    function popup(title, body) {
        openModal(title, '<section class="profile-popup">' + body + '</section>', null);
        document.getElementById('modalCancel').textContent = '关闭';
    }
    function evidence(group) {
        const items = group.refs.map((ref) => {
            const { a, q, g } = lookup(ref);
            const ability = g?.learning?.abilities.find((x) => x.id === group.id);
            if (!ability) return '';
            return `<details class="proof35"><summary><b>${ability.rating} / 4</b>${esc(q.title)}<small>${esc(a.title)}</small></summary>${ability.steps.map((n) => '<p>' + esc(g.learning.steps[n - 1].evidence) + '</p>').join('')}</details>`;
        });
        popup(
            PaperdeskLearningDictionary.abilities[group.id] + (group.level ? ' · L' + group.level : ''),
            `<p>${group.sessions} 场考试与训练，${group.passed} / ${group.total} 题达标。</p>${items.join('')}`,
        );
    }
    root.onclick = (event) => {
        const d = event.target.closest('button,[data-axis]')?.dataset;
        if (!d) return;
        const t = tasks[selected];
        if (d.priority !== undefined) choose(+d.priority);
        if (d.full !== undefined || d.axis) showProfile(d.axis || report.highlights[2]?.id || 'A03');
        if (d.finding !== undefined) evidence(report.highlights[+d.finding]);
        if (d.proof !== undefined) evidence(t.group);
        if (d.rule !== undefined)
            popup(
                '推荐依据',
                '<p>从已批完的考试和限时训练中按原题与小问去重，只看首次作答。空答和没有评分依据的能力不算零分。</p><p>每次批改完成后，AI 会结合各难度的表现、最近试卷的错因和历史作答证据，选出适合重做的题。试卷难度和题型不同，不能直接据此判断进退。</p>',
            );
        if (d.original !== undefined) review(t.attempt, t.index);
        if (d.solve !== undefined) {
            const { q } = lookup(t);
            const key = 'study-try:' + t.attempt + ':' + t.index;
            popup(
                q.title,
                `<div class="doc">${mdHTML(q.stem || '')}${(q.options || []).map((o) => mdHTML(o)).join('')}</div><textarea rows="7" id="draft35" placeholder="写下你的思路…"></textarea><p class="smallmuted">试做不计分，草稿只在当前窗口保留。</p><details class="proof35"><summary>查看提示</summary><p>${esc(t.exercise)}</p></details><details class="proof35"><summary>对照完成标准</summary><p>${esc(t.check)}</p></details>`,
            );
            const draft = document.getElementById('draft35');
            draft.value = sessionStorage.getItem(key) || '';
            draft.oninput = () => sessionStorage.setItem(key, draft.value);
        }
    };
};
