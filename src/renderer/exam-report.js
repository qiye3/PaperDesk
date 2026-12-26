// 报告只引用本卷序号。题名、分数、用时和能力图均从当前批改记录取值。
window.PaperdeskExamReport = function ({ attempt, rows, scores, esc, time, heading }) {
    const { ability, observations, loss } = PaperdeskExamInsights;
    const native = window.paperdesk;
    const read = () => native?.examReport?.(attempt.id) || { phase: 'incomplete' };
    let status = read();
    let skill = '',
        selectedLesson = 0;
    const saved = new Map();
    const options = { target: true, previous: false };
    const primary = scores.filter((item) => item.score !== null).sort((a, b) => a.score - b.score)[0];
    const label = (i) => String(i).padStart(2, '0');
    function link(ref, text) {
        const r = rows[ref - 1];
        if (!r) return '';
        return `<button class="inline-q" data-open="${r.index}" title="${esc(r.name)} · ${r.g.score}/${r.q.score}">${esc(text ?? '第 ' + r.number + ' 题')}</button>`;
    }
    const prose = (text) =>
        esc(text)
            .replace(/(\d+(?:\.\d+)?)秒/g, (full, n) => (Number(n) >= 60 ? time(Number(n)) : full))
            .replace(/\]\s*\[/g, ']、[')
            .replace(/\[(\d+)\]/g, (token, n) => (rows[Number(n) - 1] ? link(Number(n)) : token));
    const paragraph = (text) => (text ? `<p>${prose(text)}</p>` : '');
    const toPlan = (i, text) => `<button class="inline-q" data-lesson="${i}">${esc(text)} ›</button>`;
    function control() {
        const text = {
            off: '已关闭自动生成。可以单独分析这一场。',
            waiting: '整卷分析已排队，批改结束后开始。',
            running: '正在对照原始作答、能力评分和答题记录生成报告…',
            failed: '这次生成失败了。' + (status.report ? '仍可阅读上次的报告。' : '请检查设置中的批改模型。'),
            incomplete: '逐题批改完成后才能生成整卷分析。',
            paused: '考试结束后继续分析。',
            ready: status.model + ' · ' + new Date(status.generatedAt).toLocaleDateString('zh-CN') + ' 生成',
        };
        const action = { ready: '重新分析', failed: '重试', off: '生成整卷分析' }[status.phase];
        return `<div class="notes-line exam-control"><span>${esc(text[status.phase])}</span>
            ${action ? `<button class="inline-q" data-regenerate>${action} ›</button>` : ''}</div>`;
    }
    function radarValue(id) {
        const axis = scores.find((axis) => axis.id === id);
        const prior = status.prior?.scores.find((axis) => axis.id === id);
        if (!axis) return '点选维度查看评分依据';
        const current = axis.score === null ? '不足 5 题' : axis.score.toFixed(1) + ' 分';
        const context = options.previous
            ? '前卷 ' + (prior?.score != null ? prior.score.toFixed(1) + ' 分' : '样本不足')
            : axis.n + ' 题';
        return `<span>${axis.name}</span><strong>${current}</strong><span>·　${context}</span>`;
    }
    function radarPanel() {
        if (!scores.some((axis) => axis.n)) return '';
        const { prior } = status;
        return `<section class="score-panel radar-panel">
            <div class="radar-top">
                <strong>本卷能力</strong>
                <label><input type="checkbox" data-option="target" ${options.target ? 'checked' : ''}>目标线 (75)</label>
                ${prior ? `<label title="${esc(prior.title)}"><input type="checkbox" data-option="previous" ${options.previous ? 'checked' : ''}>对比前卷</label>` : ''}
            </div>
            ${PaperdeskRadar({ scores, prior: prior?.scores, active: primary?.id, ...options })}
            <div class="radar-reference" ${options.previous ? '' : 'hidden'}>前卷 · ${esc(prior?.title || '')}</div>
            <div class="radar-foot">
                <button class="radar-detail" data-skill="${primary?.id || 'guide'}">${radarValue(primary?.id)}</button>
                <button class="radar-guide" data-skill="guide">评分说明</button>
            </div>
        </section>`;
    }
    function radarInteraction(event) {
        const panel = event.target.closest('.radar-panel');
        if (!panel) return;
        const option = event.target.dataset.option;
        const group = event.target.closest('[data-axis]');
        const detail = panel.querySelector('.radar-detail');
        if (event.type === 'change' && option) {
            options[option] = event.target.checked;
            const layer = option === 'previous' ? 'prior' : 'target';
            panel.querySelector('.radar-' + layer).style.display = options[option] ? 'inline' : 'none';
            panel.querySelector('.legend-' + layer).hidden = !options[option];
            panel.querySelector('.radar-reference').hidden = !options.previous;
        } else if (!group) return;
        const id = ['focusin', 'pointerover'].includes(event.type) ? group.dataset.axis : primary?.id;
        detail.dataset.skill = id || 'guide';
        detail.innerHTML = radarValue(id);
    }
    function side(sections) {
        const titles = [...sections.map((item) => item.topic), '时间花在哪了', '下次怎么练'];
        return `<aside class="report-side">${radarPanel()}
            <div class="outline-box"><section class="outline"><div class="side-head"><strong>复盘目录</strong><button data-anchor="0" class="to-top">回到开头 ↑</button></div>
            ${titles.map((title, j) => `<button class="jump-item" data-anchor="${j + 1}"><small>${label(j + 1)}</small>${esc(title)}<span>${sections[j] ? sections[j].examples.length + ' 题' : '›'}</span></button>`).join('')}
            </section>
            <button class="btn practice-now" data-lesson="0">开始第一组训练 <span>›</span></button></div>
        </aside>`;
    }
    // 固定理解评分，比较建模达标与未达标两组。不同分值的题按得分率比较。
    function comparison() {
        const read = rows.filter((r) => ability(r, 'A02')?.rating === 4 && ability(r, 'A03') && r.q.score > 0);
        const [solid, lower] = [true, false].map((ok) => read.filter((r) => ability(r, 'A03').rating >= 3 === ok));
        if (Math.min(solid.length, lower.length) < 3) return '';
        const ratio = (list) =>
            (100 * list.reduce((v, r) => v + r.g.score, 0)) / list.reduce((v, r) => v + r.q.score, 0);
        return `<div class="paired">
             <div class="pair-intro"><b>同样读懂了题，最后能拿几分？</b><span>${read.length} 题 · 信息理解均为 4 / 4</span></div>
             ${[solid, lower]
                 .map(
                     (list, i) => `<div class="pair-row">
                <div>建模 ${i ? '0–2' : '3–4'} 分 <small>${list.length} 题</small></div>
                <div class="pair-track"><i style="width:${ratio(list)}%"></i></div>
                <strong>${ratio(list).toFixed(1)}%</strong>
             </div>`,
                 )
                 .join('')}
             <div class="weak-numbers"><span>建模未达标的题</span>${lower.map((r) => link(r.index + 1, r.number)).join('')}<span class="paired-total">合计失 ${loss(lower)} 分</span></div>
        </div>`;
    }
    function section(item, i) {
        const group = item.examples.map((ex) => rows[ex.ref - 1]);
        const session = status.report.plan.sessions.findIndex((s) =>
            s.exercises.some((ex) => group.includes(rows[ex.ref - 1])),
        );
        return `<section class="reasoning" data-part="${i + 1}">
            <div class="article-h"><h3><em>${label(i + 1)}</em>${prose(item.title)}</h3><span>${group.length} 题 · 失 ${loss(group)} 分</span></div>
            ${paragraph(item.why)}
            <div class="evid"><div class="evid-line thead"><span>题目</span><span>你写到了哪里</span><span>接下来该怎么想</span></div>
            ${item.examples.map(({ ref, observed, next }, j) => `<div class="evid-line"><div>${link(ref)}<small>${group[j].g.score} / ${group[j].q.score}</small></div><div>${prose(observed)}</div><div>${prose(next)}</div></div>`).join('')}</div>
            ${paragraph(item.takeaway)}
            <div class="advice">${paragraph(item.practice)}${session < 0 ? '' : toPlan(session, '练这一组')}</div>
        </section>`;
    }
    function rhythm(item, i) {
        const many = rows
            .filter((r) => r.visit?.returns > 0)
            .sort((a, b) => b.visit.returns - a.visit.returns)
            .slice(0, 5);
        return `<section class="reasoning" data-part="${i}">
            <div class="article-h"><h3><em>${label(i)}</em>${prose(item.title)}</h3></div>
            ${paragraph(item.analysis[0])}
            ${
                many.length
                    ? `<div class="revisit">
              <div class="visit-line visit-head"><span>回访较多的题</span><span>回访次数</span><span>累计停留</span><span>得分</span></div>
              ${many
                  .map(
                      (r) => `<button class="visit-line" data-open="${r.index}">
                <b>第 ${esc(r.number)} 题</b><span class="vbar"><i><em style="width:${(100 * r.visit.returns) / many[0].visit.returns}%"></em></i>${r.visit.returns}</span>
                <span>${time(r.visit.seconds)}</span><strong>${r.g.score} / ${r.q.score}</strong></button>`,
                  )
                  .join('')}
            </div>`
                    : ''
            }
            ${item.analysis.slice(1).map(paragraph).join('')}
            ${paragraph(item.action)}
            <div class="notes-line">停留时间已扣除暂停，可能包含离开窗口的时间。<button class="inline-q" data-tab="2">查看逐题记录 ›</button></div>
        </section>`;
    }
    function report() {
        if (!status.report) return heading() + control() + radarPanel();
        const { sections, overview, headline, strengths, behavior, plan } = status.report;
        const missed = rows.filter((r) => r.loss > 0);
        const last = sections.length + 2;
        return `<div class="long-report">${heading()}<div class="report-grid">
            <main class="readable">
            <section class="opener" data-part="0">
                <h2>${prose(headline)}</h2>
                ${overview.map(paragraph).join('')}
                ${comparison()}
                <details class="extension"><summary>查看 ${rows.length} 题的得分分布和分组依据</summary>
                    <p>${rows.length - missed.length} 题满分，${missed.length} 题共失 ${loss(missed)} 分。${sections.length ? '下文按重做时要练的步骤分成 ' + sections.length + ' 组，每题只计一次。切到「失分分布」可按主要错因查看。' : ''}</p>
                    ${paragraph(strengths)}</details>
            </section>
            ${sections.map(section).join('')}
            ${rhythm(behavior, last - 1)}
            <section class="reasoning" data-part="${last}"><div class="article-h"><h3><em>${label(last)}</em>下次先练哪几题</h3></div>
                ${paragraph(plan.summary)}${toPlan(0, '查看分组训练和自测题')}
            </section>${control()}
            </main>${side(sections)}</div></div>`;
    }

    function scoresFor(r) {
        if (!r.learning) return '';
        return `<div class="local-skills">${r.learning.abilities
            .filter((a) => a.rating != null)
            .sort((a, b) => a.id.localeCompare(b.id))
            .map(
                (a) =>
                    `<span>${PaperdeskLearningDictionary.abilities[a.id]} <b>${a.rating}</b>/4 <small>L${a.difficulty}</small></span>`,
            )
            .join('')}</div>`;
    }
    function skillView() {
        if (skill === 'guide')
            return `<section class="measure-note"><h3>这些分数怎么读</h3>
            <p>每道题只评有作答依据的能力，原始评分为 0 到 4 分。按重要性和置信度加权平均，再乘以 25 换算成百分制。目标线 75 对应 3 分。</p>
            <p>重要性从低到高的权重为 0.4、0.7、1。低、中、高置信度分别为 0.3、0.7、1。L1 到 L5 表示这道题对该项能力的要求，不直接加减分。</p>
            <p>不足 5 题的能力留空。前卷选用上一场有能力分的同类训练，两卷的考点和难度可能不同。</p></section>`;
        const item = status.report?.abilities.find((a) => a.id === skill);
        const m = scores.find((a) => a.id === skill);
        const list = observations(rows, skill).sort((a, b) => ability(a, skill).rating - ability(b, skill).rating);
        return `<div class="skill-deep"><h2>${m.name}　${m.score == null ? '' : m.score.toFixed(1) + ' / 100'} <span>·　${m.n} 题</span></h2>
            ${m.score == null ? '<p>本卷不足 5 题，暂不计算总分。</p>' : ''}
            ${
                item
                    ? `<h3>${prose(item.title)}</h3>${paragraph(item.insight)}
            <div class="skill-links">对照原题　${item.refs.map((n) => link(n)).join('')}</div>`
                    : ''
            }
            ${
                list.length
                    ? `<div class="skill-table"><div><span>题目</span><span>能力难度</span><span>单题能力评分</span><span>题目得分</span></div>
            ${list.map((r) => `<button data-open="${r.index}"><span>${esc(r.number)}　${esc(r.name)}</span><span>L${ability(r, skill).difficulty}</span><b>${ability(r, skill).rating} / 4</b><span>${r.g.score} / ${r.q.score}</span></button>`).join('')}</div>`
                    : ''
            }</div>`;
    }
    function contents() {
        return skill
            ? `<div class="shelf"><button class="text-link" data-skill="">‹　返回整卷分析</button>${skillView()}</div>`
            : report();
    }
    function practice() {
        if (!status.report) return control();
        const lessons = status.report.plan.sessions;
        const { title, when, aim, criteria, exercises } = lessons[selectedLesson];
        return `<div class="lessons">
            <aside><h3>训练计划</h3>${lessons.map((session, i) => `<button data-lesson="${i}" aria-pressed="${i === selectedLesson}"><span>${label(i + 1)}</span><div>${esc(session.title)}<small>${esc(session.when)}</small></div></button>`).join('')}
            <p>草稿保留到关闭本次诊断。</p></aside>
            <article><div class="lesson-title"><h2>${prose(title)}</h2><span>${esc(when)}</span></div>${paragraph(aim)}
                ${exercises
                    .map(({ ref, title, prompt, solution }, i) => {
                        const key = selectedLesson + '-' + i;
                        return `<section class="exercise">
                        <div><h3>${i + 1}. ${esc(title)}</h3>${link(ref, '查看第 ' + rows[ref - 1].number + ' 题原答 ›')}</div>
                        ${paragraph(prompt)}<textarea aria-label="${esc(title)} 的答案" placeholder="写下你的思路或算式…" data-memo="${key}" rows="2">${esc(saved.get(key) || '')}</textarea>
                        <details class="extension"><summary>核对思路和答案</summary>${paragraph(solution)}</details>
                    </section>`;
                    })
                    .join('')}
                <div class="lesson-end"><strong>练到什么程度</strong>${paragraph(criteria)}
                ${selectedLesson < lessons.length - 1 ? toPlan(selectedLesson + 1, '下一组 · ' + lessons[selectedLesson + 1].title) : '<button class="inline-q" data-tab="4">返回整卷分析 ›</button>'}</div>
            </article></div>`;
    }
    function refresh() {
        const next = read();
        if (next.generatedAt !== status.generatedAt) {
            if (saved.size) return false;
            selectedLesson = 0;
        }
        status = next;
        return true;
    }
    function example(r) {
        return status.report?.sections.flatMap((section) => section.examples).find((e) => e.ref === r.index + 1);
    }
    const remember = (el) => saved.set(el.dataset.memo, el.value);
    return {
        contents,
        practice,
        scoresFor,
        remember,
        example,
        refresh,
        radarInteraction,
        selectSkill: (id) => (skill = id),
        selectLesson: (i) => (selectedLesson = i),
    };
};
