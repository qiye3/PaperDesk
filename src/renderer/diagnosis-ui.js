(() => {
    function timing(attempt, esc, rows, phases) {
        const number = (value) => Math.round(value * 100) / 100;
        function time(seconds) {
            if (!Number.isFinite(seconds)) {
                return '—';
            }
            if (seconds > 0 && seconds < 1) {
                return '不足 1 秒';
            }
            const value = Math.round(seconds);
            return value < 60 ? value + ' 秒' : Math.floor(value / 60) + '分' + (value % 60) + '秒';
        }
        const label = (index) => esc(attempt.questions[index].number || index + 1);
        const legacy = !attempt.behavior?.rows;
        const visited = rows.filter((row) => row.visit);
        const longest = visited.reduce(
            (best, row) => (!best || row.visit.seconds > best.visit.seconds ? row : best),
            null,
        );
        const over = rows.filter((row) => row.over);

        const maximum = Math.max(1, longest?.visit.seconds || 0);

        const metrics = [
            ['累计用时', time(attempt.elapsed ?? null)],
            [legacy ? '有计时的题目' : '已查看题目', visited.length + ' / ' + rows.length],
            ['回访次数', legacy ? '未记录' : visited.reduce((sum, row) => sum + row.visit.returns, 0)],
            [
                '超过建议用时',
                visited.some((row) => attempt.questions[row.index].minutes > 0) ? over.length + ' 题' : '—',
            ],
        ];
        function phaseRow(phase, title) {
            const speed = phase.seconds >= 10 ? number((phase.answers * 60) / phase.seconds) : null;
            const accuracy = phase.graded
                ? Math.round((100 * phase.correct) / phase.graded) + '%（' + phase.correct + '/' + phase.graded + '）'
                : '—';
            return `<tr><th>${title}</th><td>${time(phase.seconds)}</td><td>${phase.answers}</td>
            <td>${speed === null ? '—' : speed}</td><td>${accuracy}</td></tr>`;
        }
        function questionRow({ visit, status, index, over }) {
            const question = attempt.questions[index];
            const target = question.minutes > 0 ? time(question.minutes * 60) : '—';
            const width = visit ? Math.round((100 * visit.seconds) / maximum) : 0;
            return `<tr><th><button class="text-link" data-open="${index}">${label(index)}</button></th><td>${time(visit?.firstStay)}</td>
            <td class="${over ? 'diagnosis-over' : ''}">${time(visit?.seconds)}
            <div class="diagnosis-line"><i style="width:${width}%"></i></div></td>
            <td>${target}</td><td>${esc(visit?.returns ?? '—')}</td>
            <td>${time(visit?.skipAfter)}</td><td>${status}</td><td>${Number.isFinite(attempt.questionGrades?.[question.id]?.score) ? number(attempt.questionGrades?.[question.id].score) + ' / ' + question.score : '—'}</td></tr>`;
        }
        return `<section class="diagnosis">
        <div class="diagnosis-metrics">${metrics.map(([name, value]) => `<div>${name}<strong>${esc(value)}</strong></div>`).join('')}</div>
        ${longest ? `<p>第 <button class="text-link" data-open="${longest.index}">${label(longest.index)}</button> 题用时最长，花了 ${time(longest.visit.seconds)}${longest.loss === null ? '' : longest.loss ? '，失了 ' + number(longest.loss) + ' 分' : '，拿到了满分'}。${over.length ? '超过建议用时的 ' + over.length + ' 道题共用时 ' + time(over.reduce((n, r) => n + r.visit.seconds, 0)) + '。' : ''}</p>` : ''}
        ${
            legacy
                ? '<p class="smallmuted">旧卷仅保留已有的前台计时。首次停留、回访、跳题时间及末段节奏未记录。</p>'
                : `<h3>临近交卷的节奏</h3>
        <table><thead><tr><th>阶段</th><th>实际用时</th><th>新答题数</th><th>题 / 分钟</th><th>全对率</th></tr></thead>
        <tbody>${phaseRow(phases[0], '前 80%')}${phaseRow(phases[1], '最后 20%')}</tbody></table>
        <p class="smallmuted">按整卷限时划分，不足 10 秒不折算速度。按首次输入时间统计交卷时有答案的纯电子题，全对率只算已评分题。</p>`
        }
        <h3>逐题用时</h3>
        <div class="diagnosis-scroll"><table><thead><tr><th>题号</th><th>首次停留</th><th>累计停留</th><th>建议</th><th>回访</th><th>首次空答切走</th><th>提交状态</th><th>得分</th></tr></thead>
        <tbody>${rows.map(questionRow).join('')}</tbody></table></div>
        ${legacy ? '' : '<p class="smallmuted">停留指该题处于选中状态的时间，包含离开窗口的时间，扣除暂停和补交。空答切走只统计电子题，不代表放弃。未录入表示未记录到电子答案。</p>'}
    </section>`;
    }

    const point = (value) => Math.round(value * 100) / 100;
    const sum = PaperdeskExamInsights.loss;
    function time(sec) {
        if (!Number.isFinite(sec)) return '—';
        const s = Math.round(sec);
        const hour = Math.floor(s / 3600),
            min = Math.floor(s / 60) % 60;
        return (hour ? hour + ' 小时 ' : '') + (min ? min + ' 分 ' : '') + (s % 60 || !s ? (s % 60) + ' 秒' : '');
    }
    const arrow =
        '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m6 3 5 5-5 5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6"/></svg>';

    function makeReview(attempt, esc, mdHTML, state, mathTypeset) {
        const { rows, groups, scores, phases } = PaperdeskExamInsights.collect(attempt, state);
        const loss = sum(rows);
        const incorrect = rows.filter((r) => r.loss > 0);
        const full = rows.filter((r) => r.loss === 0);
        const pending = rows.length - incorrect.length - full.length;
        const { score, total, legacyOnly } = PaperdeskGrading.summary(attempt);
        const dict = PaperdeskLearningDictionary;

        const report = attempt.historicalAnalysis?.report || attempt.report;

        const tabs = ['失分分布', '逐题复盘', '答题节奏', '原批改报告', '整卷分析', '训练计划'];
        const deep = PaperdeskExamReport({ attempt, rows, scores, esc, time, heading: headline });
        let sectionScroll = 0;
        const expanded = {};
        let tab = 4,
            groupIndex = 0,
            filter = 'loss',
            sort = 'original',
            detail = null,
            sequence = [],
            scroll = 0;
        const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
        const label = (r) => '第 ' + esc(r.number) + ' 题';
        const mark = (r) => (r.loss === null ? '待批' : r.loss ? '失 ' + point(r.loss) + ' 分' : '满分');
        const grade = (r) => (r.loss === null ? '待批' : point(r.g.score) + ' / ' + point(r.q.score));
        const summary = (r) => r.entry?.evidence || r.step?.evidence || r.g.diagnosis?.evidence || r.g.comment || '';
        function bar(r) {
            const proportion = r.q.score && r.loss !== null ? r.g.score / r.q.score : 0;
            const tip = label(r) + '　' + esc(r.name) + '　' + grade(r);
            const num = r.index + 1;
            const step = rows.length > 24 ? 5 : rows.length > 12 ? 3 : 1;
            const tick = num === 1 || (num % step === 0 && rows.length - num >= 3) || num === rows.length;
            return `<button data-open="${r.index}" aria-label="${tip}" title="${tip}" class="mini ${r.loss === null || r.g.score === 0 ? 'pending' : ''}">
                <span><i style="height:${proportion * 100}%"></i></span><small>${tick ? esc(r.number) : ''}</small></button>`;
        }
        function headline() {
            return `<div class="exam-result"><div class="exam-score">
                <div><strong>${score}</strong> / ${total} <span>${legacyOnly ? '仅有总分' : pending ? pending + ' 题待批' : '得分率 ' + (total ? ((100 * score) / total).toFixed(1) + '%' : '—')}</span></div>
                <p>共 ${rows.length} 题　·　${time(attempt.elapsed)}</p></div>
                <div class="score-map"><div class="bar-title"><span>逐题得分率</span><span class="mini-tip">${[full.length + ' 题全对', incorrect.filter((r) => r.g.score > 0).length + ' 题部分得分', incorrect.filter((r) => r.g.score === 0).length + ' 题零分'].filter((v) => !v.startsWith('0 ')).join('　')}</span></div>
                <div class="mini-bars">${rows.map(bar).join('')}</div></div></div>`;
        }
        function groupRow(g, index) {
            return `<button class="bucket" data-group="${index}" aria-pressed="${index === groupIndex}">
                <span>${esc(g.name)}</span><span class="bucket-track"><i style="width:${(100 * g.loss) / groups[0].loss}%"></i></span>
                <span class="qty">${g.items.length} 题</span><b>${g.loss} 分</b>${arrow}</button>`;
        }
        function selected(g) {
            const ranked = g.items.slice().sort((a, b) => b.loss - a.loss || a.index - b.index);
            const matchesByLoss = ranked
                .slice(0, 3)
                .map((r) => [r, deep.example(r)?.next || r.learning?.check || r.g.diagnosis?.advice || r.cause]);
            if (g.name === '未作答') {
                return {
                    title: g.items.length === rows.length ? '这场没有留下作答' : g.items.length + ' 道题没有作答',
                    body: '空白题单独统计。可以先看题目和停留时间，再决定哪些要重新做。',
                    matches: ranked
                        .slice(0, 3)
                        .map((r) => [
                            r,
                            r.visit?.seconds
                                ? '停留了 ' + time(r.visit.seconds)
                                : r.status === '未切到'
                                  ? '未打开这道题'
                                  : '没有停留记录',
                        ]),
                };
            }
            const byCause = new Map();
            for (const r of ranked) byCause.set(r.cause, (byCause.get(r.cause) || 0) + 1);
            const [cause, count] = [...byCause].sort((a, b) => b[1] - a[1])[0];
            const top = ranked[0];
            const headline =
                count > 1 && cause !== g.name
                    ? count + ' 道题出现了同一个问题，' + cause
                    : g.name === '待确认'
                      ? '这些题还不能确定主要错因'
                      : '先看第 ' + top.number + ' 题，' + top.cause;
            return {
                title: headline,
                body: clip(
                    top.entry?.evidence ||
                        top.g.diagnosis?.advice ||
                        summary(top) ||
                        '对照作答和批改，找到最先出错的一步。',
                    90,
                ),
                matches: matchesByLoss,
            };
        }
        function spot([r, why]) {
            return `<button class="spot" data-spot="${r.index}">
                <span class="qno">${esc(r.number)}</span><span class="spot-title">${esc(r.name)}</span>
                <span class="cost">${mark(r)}</span>${arrow}<span class="why">${deep.example(r) ? esc(clip(why, 58)) : mdHTML(why.includes('$') ? why : clip(why, 58))}</span></button>`;
        }
        function overview() {
            const g = groups[groupIndex];
            if (!g)
                return (
                    headline() +
                    `<div class="no-loss"><h3>${pending ? '还有 ' + pending + ' 题待批' : '这次全部答对了'}</h3>
                <p>${pending ? '已批改的题目没有失分。' : '可以从用时最长的题开始，看看有没有更快的解法。'}</p>
                <button class="btn" data-tab="2">查看答题节奏</button></div>`
                );
            const { title, body, matches } = selected(g);
            const focus = '相关题目';
            return (
                headline() +
                `<div class="overview-duo">
                <section class="dist"><div class="block-title"><h3>失分分布</h3><span>${incorrect.length} 题 · ${loss} 分</span></div>
                    <div class="buckets">${groups.map(groupRow).join('')}</div>
                    <p class="scope-note">每道题的失分只计入一个主要错因。</p>
                </section>
                <section class="explain">
                    <div class="focus-kicker">${esc(g.name)}<span>${g.items.length} 题失 ${g.loss} 分，占总失分 ${point(Math.round((1000 * g.loss) / loss) / 10)}%</span></div>
                    <h3>${esc(title)}</h3><div class="narrative doc">${mdHTML(body)}</div>
                    <div class="block-title"><strong>${focus}</strong>
                        ${g.items.length > matches.length ? `<button class="text-link" data-related>查看全部 ${g.items.length} 题 ${arrow}</button>` : ''}</div>
                    ${matches.map(spot).join('')}
                </section></div>`
            );
        }
        function filtered() {
            let result =
                filter === 'all'
                    ? rows
                    : filter === 'loss'
                      ? incorrect
                      : filter === 'full'
                        ? full
                        : filter === 'pending'
                          ? rows.filter((r) => r.loss === null)
                          : groups[Number(filter)].items;
            const compare =
                sort === 'loss'
                    ? (a, b) => (b.loss ?? -1) - (a.loss ?? -1)
                    : sort === 'time'
                      ? (a, b) => (b.visit?.seconds ?? -1) - (a.visit?.seconds ?? -1)
                      : (a, b) => a.index - b.index;
            return result.slice().sort(compare);
        }
        function options(entries, value) {
            return entries
                .map(([k, v]) => `<option value="${k}" ${value === String(k) ? 'selected' : ''}>${esc(v)}</option>`)
                .join('');
        }
        function listing() {
            const result = filtered();
            const choices = [
                ['all', '全部题目'],
                ['loss', '全部失分题'],
                ...groups.map((g, i) => [i, g.name]),
                ['full', '满分题'],
            ];
            if (pending) choices.push(['pending', '待批题目']);
            return `<div class="list-tools"><select aria-label="筛选题目" data-filter>${options(choices, filter)}</select>
                <span>${result.length} 题　·　失 ${sum(result)} 分</span>
                <select aria-label="题目排序" data-sort>${options(
                    [
                        ['original', '按题号'],
                        ['loss', '失分从高到低'],
                        ['time', '用时从长到短'],
                    ],
                    sort,
                )}</select></div>
                <div class="review-row titles"><span>题号</span><span>题目</span><span>主要错因</span><span>用时</span><span>得分</span></div>
                ${
                    result
                        .map(
                            (r) => `<button class="review-row" data-open="${r.index}"><b>${esc(r.number)}</b>
                <span>${esc(r.name)}</span><span>${r.loss > 0 ? esc(r.cause) : '—'}</span><span>${time(r.visit?.seconds)}</span>
                <span>${grade(r)}</span>${arrow}</button>`,
                        )
                        .join('') || '<div class="no-loss">没有符合条件的题目</div>'
                }`;
        }
        function question(r) {
            const item = r.learning || {};
            const from = sequence.indexOf(r);
            const reason = r.entry?.evidence || r.step?.evidence || r.g.diagnosis?.evidence;
            const ask = deep.example(r)?.next || item.check;
            const steps =
                item.steps?.filter((s) => s.evidence && !['unobserved', 'not_applicable'].includes(s.status)) || [];
            const related = r.loss > 0 && r.family !== '待确认' && r.family !== '未作答';
            const extra = !!attempt.attachments[r.index]?.length;
            const choices = (r.q.options || [])
                .map((o, i) =>
                    typeof o === 'string' && o.trim()
                        ? `<div style="display:flex;gap:8px"><span>${String.fromCharCode(65 + i)}.</span><div>${mdHTML(o)}</div></div>`
                        : '',
                )
                .join('');
            return `<div class="question-tools"><button class="text-link" data-back>‹　返回${tabs[tab]}</button>
                <div><button class="btn" data-step="-1" ${from === 0 ? 'disabled' : ''}>上一题</button>
                <span>${from + 1} / ${sequence.length}</span><button class="btn" data-step="1" ${from + 1 === sequence.length ? 'disabled' : ''}>下一题</button></div></div>
                <section class="question-review">
                    <div class="q-title"><h3>${label(r)}　${esc(r.name)}</h3><b>${grade(r)} 分</b></div>
                    <div class="q-sub">${related ? esc(r.cause) + '　·　' : ''}用时 ${time(r.visit?.seconds)}${r.visit?.returns ? '　·　回访 ' + r.visit.returns + ' 次' : ''}</div>
                    ${deep.scoresFor(r)}<div class="doc q-stem">${mdHTML(r.q.stem || '')}${choices}</div>
                    ${ask && r.loss > 0 ? `<div class="prompt"><b>再想一步</b><div class="doc">${deep.example(r) ? esc(ask) : mdHTML(ask)}</div></div>` : ''}
                    ${reason && r.loss > 0 ? `<h4>${r.step && !r.entry ? '出错的一步 · ' + esc(dict.stages[r.step.stage] || '未分类') : '失分依据'}</h4><div class="doc">${mdHTML(reason)}</div>` : ''}
                    <details open><summary>你的作答</summary><div class="doc answer">${mdHTML(attempt.answers[r.index] || (extra ? '作答见原卷附件。' : '未记录文字作答。'))}</div></details>
                    ${
                        extra
                            ? `<details><summary>查看手写稿</summary>${attempt.attachments[r.index]
                                  .map((file, i) =>
                                      file.data.startsWith('data:image/')
                                          ? `<img style="max-width:100%;height:auto;transform:rotate(${Number(file.rotation) || 0}deg)" src="${esc(file.data)}" alt="${esc(file.name)}" loading="lazy">`
                                          : `<button class="btn small" data-a="downloadAttachment:${esc(attempt.id)}:${r.index}:${i}">下载 ${esc(file.name)}</button>`,
                                  )
                                  .join('')}</details>`
                            : ''
                    }
                    ${r.g.comment ? `<details><summary>查看批改与解法</summary><div class="doc">${mdHTML(r.g.comment)}</div></details>` : ''}
                    ${steps.length ? `<details><summary>逐步对照</summary>${steps.map((s) => `<div class="step-line"><b>${esc(dict.stages[s.stage])} · ${esc(dict.outcomes[s.status])}</b><div class="doc">${mdHTML(s.evidence)}</div></div>`).join('')}</details>` : ''}
                </section>`;
        }
        function content() {
            if (detail) return question(detail);
            const nav = `<div class="review-nav"><div class="analysis-tabs">${[4, 0, 1, 2, 5].map((i) => `<button data-tab="${i}" aria-pressed="${tab === i}">${tabs[i]}</button>`).join('')}</div>
                ${report ? `<button data-tab="3" class="text-link" aria-pressed="${tab === 3}">原批改报告 ${arrow}</button>` : ''}</div>`;
            if (tab === 4) return nav + deep.contents();
            if (tab === 5) return nav + deep.practice();
            if (tab === 3)
                return (
                    nav +
                    '<div class="report-text">' +
                    [
                        ['历史补分析', attempt.historicalAnalysis?.report],
                        ['批改报告', attempt.report],
                    ]
                        .filter(([, text]) => text)
                        .map(([heading, text]) => `<h3>${heading}</h3><div class="doc">${mdHTML(text)}</div>`)
                        .join('') +
                    '</div>'
                );
            return nav + (tab === 0 ? overview() : tab === 1 ? listing() : timing(attempt, esc, rows, phases));
        }
        function action(root, el) {
            const d = el.dataset;
            if (d.regenerate !== undefined) {
                el.disabled = true;
                window.paperdesk.retryExamReport(attempt.id).catch(() => {
                    el.disabled = false;
                });
                return;
            }
            let top = 0;
            const container = root.closest('.modalbody');
            if (d.anchor !== undefined) {
                const section = root.querySelector('[data-part="' + d.anchor + '"]');
                container.scrollTop =
                    d.anchor === '0'
                        ? 0
                        : container.scrollTop +
                          section.getBoundingClientRect().top -
                          root.querySelector('.review-nav').getBoundingClientRect().bottom -
                          8;
                return;
            }
            if (d.memo !== undefined) {
                deep.remember(el);
                return;
            }
            if (!detail) {
                const block = root.querySelector('.readable')
                    ? 'paper'
                    : root.querySelector('.lessons')
                      ? 'lesson'
                      : '';
                if (block) expanded[block] = [...root.querySelectorAll('details.extension')].map((d) => d.open);
            }
            if (d.skill !== undefined || d.axis) {
                if (d.skill || d.axis) sectionScroll = container.scrollTop;
                else top = sectionScroll;
                deep.selectSkill(d.skill ?? d.axis);
            } else if (d.lesson !== undefined) {
                tab = 5;
                deep.selectLesson(Number(d.lesson));
                expanded.lesson = [];
            } else if (d.tab !== undefined) {
                if (d.tab === '4') deep.selectSkill('');
                tab = Number(d.tab);
                detail = null;
                if (tab === 1) filter = incorrect.length ? 'loss' : 'all';
            } else if (d.group !== undefined) {
                groupIndex = Number(d.group);
                top = container.scrollTop;
            } else if (d.related !== undefined) {
                tab = 1;
                filter = String(groupIndex);
                sort = 'original';
            } else if (d.filter !== undefined) filter = el.value;
            else if (d.sort !== undefined) sort = el.value;
            else if (d.back !== undefined) {
                detail = null;
                top = scroll;
            } else if (d.open !== undefined || d.spot !== undefined) {
                scroll = container.scrollTop;
                detail = rows[Number(d.open ?? d.spot)];
                if (d.spot !== undefined) {
                    const g = groups[groupIndex];
                    sequence = [...new Set([...selected(g).matches.map(([r]) => r), ...g.items])];
                } else sequence = tab === 1 ? filtered() : rows;
            } else if (d.step !== undefined) detail = sequence[sequence.indexOf(detail) + Number(d.step)] || detail;
            else return;
            root.innerHTML = content();
            const values = expanded[root.querySelector('.readable') ? 'paper' : 'lesson'];
            root.querySelectorAll('details.extension').forEach((el, i) => (el.open = !!values?.[i]));
            container.scrollTop = top;
            mathTypeset(root);
            const next = root.querySelector(
                detail
                    ? '[data-back]'
                    : d.group !== undefined
                      ? '[data-group][aria-pressed=true]'
                      : '.review-nav [aria-pressed=true]',
            );
            next?.focus({ preventScroll: true });
            if (d.group !== undefined && window.innerWidth <= 740)
                root.querySelector('.explain').scrollIntoView({ block: 'center' });
        }
        function update(id, root) {
            if (!root || id !== attempt.id || !deep.refresh() || detail || ![4, 5].includes(tab)) return;
            const box = root.closest('.modalbody');
            const offset = box.scrollTop;
            root.innerHTML = content();
            box.scrollTop = offset;
            mathTypeset(root);
        }
        return { content, action, update, radarInteraction: deep.radarInteraction };
    }
    let active;
    window.paperdesk?.onExamReport?.((id) => active?.update(id, document.querySelector('.modal .after')));
    for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout', 'change']) {
        document.addEventListener(type, (event) => {
            if (event.target.closest('.after .radar-panel')) active.radarInteraction(event);
        });
    }
    window.PaperdeskDiagnosisUI = (...args) => {
        active = makeReview(...args);
        return '<div class="after">' + active.content() + '</div>';
    };
    document.addEventListener('input', (e) => {
        if (e.target.matches('.after [data-memo]')) active.action(e.target.closest('.after'), e.target);
    });
    document.addEventListener(
        'scroll',
        (e) => {
            const t = e.target;
            if (!t.matches?.('.modalbody') || !t.querySelector('.after .report-side')) return;
            const y = t.querySelector('.review-nav').getBoundingClientRect().bottom + 88;
            const s = [...t.querySelectorAll('[data-part]')].filter((x) => x.getBoundingClientRect().top < y).at(-1);
            const n =
                t.scrollHeight - t.scrollTop <= t.clientHeight + 3
                    ? t.querySelector('.readable [data-part]:last-of-type')?.dataset.part
                    : s?.dataset.part;
            t.querySelectorAll('.jump-item').forEach((el) => el.classList.toggle('reading', el.dataset.anchor === n));
        },
        true,
    );
    for (const type of ['click', 'change'])
        document.addEventListener(type, (event) => {
            const el = event.target.closest(type === 'click' ? '.after button,.after [data-axis]' : '.after select');
            if (el) active.action(el.closest('.after'), el);
        });
    function showScore(event) {
        const spot = event.target.closest('.after [data-spot]');
        if (spot) {
            const item = spot.closest('.after').querySelector(`.mini[data-open="${spot.dataset.spot}"]`);
            item?.classList.toggle('in-focus', ['pointerover', 'focusin'].includes(event.type));
        }
        const mini = event.target.closest('.after .mini');
        if (!mini) return;
        const copy = mini.closest('.score-map').querySelector('.mini-tip');
        copy.dataset.initial ??= copy.textContent;
        copy.textContent = ['pointerout', 'focusout'].includes(event.type)
            ? copy.dataset.initial
            : mini.getAttribute('aria-label');
    }
    for (const t of ['pointerover', 'pointerout', 'focusin', 'focusout']) document.addEventListener(t, showScore);
})();
