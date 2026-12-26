/* 历史筛选和推荐均在本机计算。只在点击开始时抽题。 */
window.PaperdeskAnalyticsUI = function ({openModal, mdHTML, getState, esc, opts, btn, render, header, start, beginExam, review}) {
    const skills = PaperdeskMasteryUI({esc, beginExam, start, review});
    let tab = 'overview';
    const model = PaperdeskAnalytics;
    const profileOptions = {active:'A03', repeat:'first', matrix:false, period:false};
    let days = 30;
    let folder = '';
    let metric = 'score';
    let plan;
    const labels = {
        score: '限时得分率', basic: '基础题正确率', calculation: '计算准确率',
        efficiency: '每分钟得分', blank: '空白题比例', over: '超时题比例',
    };
    const rounded = value => Math.round(value * 100) / 100;
    function value(key, [n, d]) {
        if (!d) {
            return '—';
        }
        return key === 'efficiency' ? rounded(n / d) + ' 分' : Math.round(1000 * n / d) / 10 + '%';
    }

    function recommendation() {
        const date = PaperdeskDaily.localDate();
        const state = getState();
        const done = state.attempts.find(a => a.training?.recommendedDate === date);
        if (done) {
            return `<section class="panel daily-plan"><div><h3>今日推荐已完成</h3><p>${esc(done.title)}</p></div>
                ${btn('查看复盘', 'history', 'viewHistory:' + esc(done.id))}</section>`;
        }
        const key = 'paperdesk-recommendation-v2';
        if (plan?.recommendedDate !== date) {
            try {
                const stored = JSON.parse(localStorage.getItem(key));
                plan = stored?.recommendedDate === date ? stored : null;
            } catch {
                plan = null;
            }
            if (!plan) {
                plan = model.recommend(state, date);
                try {
                    localStorage.setItem(key, JSON.stringify(plan));
                } catch {
                    // 存储不可用时，本次打开期间仍可使用推荐。
                }
            }
        }
        const title = plan.kind === 'calc' ? '计算速练' : (plan.level || '') + '限时抢分';
        const consent = plan.kind === 'rush' && window.paperdesk?.gradingModels
            ? '<label class="daily-consent" title="提交题目、参考答案、正式作答和附件、计时与回访摘要至 Codex，消耗登录额度"><input type="checkbox" id="recommendAI">交卷后自动批改</label>' : '';
        return `<section class="panel daily-plan"><div><h3>今日推荐 · ${esc(plan.minutes)} 分钟${esc(title)}</h3>
            <p>${esc(plan.reason)}${esc(plan.goal)}</p></div><div>${consent}${btn('开始训练', 'play', 'recommendedStart', 'primary')}</div></section>`;
    }

    function launch() {
        if (!plan || plan.recommendedDate !== PaperdeskDaily.localDate()) {
            render();
            return;
        }
        const autoGrade = Boolean(document.getElementById('recommendAI')?.checked);
        start(plan.kind, {...plan, autoGrade});
    }

    function trend(sessions) {
        const points = sessions.filter(row => row.metrics[metric][1]).reverse();
        if (!points.length) return '<div class="analysis-empty">暂无可计算此指标的场次</div>';
        const amounts = points.map(row => {
            const [n, d] = row.metrics[metric];
            return n / d;
        });
        const efficiency = metric === 'efficiency';
        const max = efficiency ? Math.ceil(Math.max(1, ...amounts)) : 1;
        const coords = amounts.map((amount, i) => ({
            x: (i + 0.5) * 100 / points.length,
            y: 100 - Math.min(100, amount * 100 / max),
        }));
        const line = coords.map(({x, y}) => x + ',' + y).join(' ');
        const path = points.length < 2 ? '' : `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id="trendShade" x2="0" y2="1" gradientUnits="objectBoundingBox">
                <stop stop-color="currentColor" stop-opacity=".19"/><stop offset="1" stop-color="currentColor" stop-opacity=".015"/>
            </linearGradient></defs>
            <polygon fill="url(#trendShade)" points="${coords[0].x},100 ${line} ${coords.at(-1).x},100"/>
            <polyline points="${line}" fill="none" stroke="currentColor" stroke-width="2.4" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
        </svg>`;
        const ticks = [4,3,2,1,0].map(i => `<span style="top:${100 - i * 25}%">${efficiency ? rounded(max * i / 4) : i * 25 + '%'}</span>`).join('');
        const buttons = points.map((row, i) => {
            const amount = value(metric, row.metrics[metric]);
            const label = esc(row.date + ' · ' + row.attempt.title + ' · ' + amount);
            return `<button class="plot-point" data-a="viewHistory:${esc(row.attempt.id)}" aria-label="${label}"
                data-caption="${label}" style="--y:${coords[i].y}%">
                <i></i><small>${esc(row.date.slice(5).replace('-', '/'))}</small></button>`;
        }).join('');
        return `<div class="plot"><div class="plot-scale">${ticks}</div>
            <div class="plot-scroll"><div class="plot-data" style="min-width:${points.length * 48}px">
            ${path}${buttons}</div></div></div>`;
    }

    function sessionRow(row) {
        const {attempt, complete, score, total, duration, graded, count} = row;
        const grade = complete ? `<strong>${rounded(score)}</strong> / ${rounded(total)}` : `已批 ${graded} / ${count} 题`;
        const kind = {calc: '计算速练', rush: '限时抢分', variant: '变式练习'}[attempt.training?.kind] || '考试';
        const id = esc(attempt.id);
        return `<div class="session-row">
            <button data-a="viewHistory:${id}" class="session-title" title="${esc(attempt.title)}">
                <span>${esc(kind)}</span><strong>${esc(attempt.title)}</strong></button>
            <time>${esc(row.date || '—')}</time>
            <span>${duration > 0 ? rounded(duration / 60) + ' 分钟' : '—'}</span>
            <span>${grade}</span>
            <button class="session-link" data-a="diagnoseHistory:${id}">考后诊断 ›</button></div>`;
    }

    function page() {
        const state = getState();
        const all = tab === 'overview' ? model.history(state) : [...state.attempts, {questions: state.questions}];
        const paths = new Set();
        for (const attempt of all) {
            for (const question of attempt.questions) {
                const parts = (question.folder || '').split('/').filter(Boolean);
                for (let i = 1; i <= parts.length; i++) {
                    paths.add(parts.slice(0, i).join('/'));
                }
            }
        }
        if (!paths.has(folder)) {
            folder = '';
        }
        const repeat = tab === 'profile'
            ? `<select id="profileRepeat" class="select" aria-label="重复作答">${opts([['first', '首次作答'], ['all', '含重复作答'], ['again', '仅重复作答']], profileOptions.repeat)}</select>`
            : '';
        const filters = `<select id="analysisDays" class="select" aria-label="时间范围">${opts([[7, '最近 7 天'], [30, '最近 30 天'], [0, '全部时间']], days)}</select>
            ${repeat}<select id="analysisFolder" class="select" aria-label="知识目录">${opts([['', '全部目录'], ...[...paths].sort().map(p => [p, p])], folder)}</select>`;
        const tabs = `<div class="analysis-tabs" aria-label="分析视图">${[['overview','训练概览'],['knowledge','知识掌握'],['profile','能力画像'],['behavior','考试行为']]
            .map(([key, label]) => `<button data-analysis-tab="${key}" aria-pressed="${tab === key}">${label}</button>`).join('')}</div>`;
        if (tab === 'profile') {
            return header('训练分析', '能力画像', filters)
                + `<div class="contentpage analysis-page">${tabs}<div id="portrait"></div></div>`;
        }
        if (tab !== 'overview') {
            const rows = PaperdeskMastery.records(state, days, folder);
            const body = tab === 'knowledge' ? skills.knowledge(state, rows, folder) : skills.profile(rows);
            return header('训练分析', rows.length + ' 次作答 · 含自由练习', filters)
                + `<div class="contentpage analysis-page">${tabs}${body}</div>`;
        }
        const {metrics, sessions, losses} = model.summarize(model.history(state, days), folder, state);
        const cards = Object.entries(labels).map(([key, label]) => {
            const [n, d] = metrics[key];
            const sample = key === 'score' ? d / 100 + ' 场完整评分'
                : key === 'efficiency' ? rounded(d) + ' 分钟' : rounded(n) + ' / ' + rounded(d) + ' 题';
            return `<button data-metric="${key}" aria-pressed="${metric === key}">${label}
                <strong>${value(key, metrics[key])}</strong><small>${d ? sample : '暂无样本'}</small></button>`;
        }).join('');
        const totalLoss = losses.reduce((sum, [, loss]) => sum + loss, 0);
        const reasons = losses.map(([cause, loss]) => `<div class="loss-line">
            <span title="${esc(cause)}">${esc(cause)}</span><b>${rounded(loss)} 分</b>
            <div><i style="width:${100 * loss / totalLoss}%"></i></div></div>`).join('');
        const count = sessions.filter(row => row.metrics[metric][1]).length;
        return header('训练分析', sessions.length + ' 场考试与训练 · 不含自由练习', filters) + `
            <div class="contentpage analysis-page">
                ${tabs}
                <button class="btn small statistics-jump">查看训练统计 ↓</button>
                <div id="studyReport"></div>
                <div class="analysis-heading training-heading"><h3>训练统计</h3><span>按顶部时间与目录筛选</span></div>
                <div class="metric-grid" aria-label="选择趋势指标">${cards}</div>
                <div class="analysis-charts">
                    <section class="panel"><div class="analysis-heading"><h3>${labels[metric]}趋势</h3><span>${count} 场</span></div>
                        ${trend(sessions)}
                        <div class="plot-caption">${count ? '点击数据点查看该场复盘' : '可切换上方指标或调整筛选范围'}</div>
                    </section>
                    <section class="panel"><div class="analysis-heading"><h3>失分分布</h3><span>合计 ${rounded(totalLoss)} 分</span></div>
                        <div class="loss-list">${reasons || '<div class="analysis-empty">暂无已记录的失分</div>'}</div>
                    </section>
                </div>
                <section class="panel analysis-records">
                    <div class="analysis-heading"><h3>场次记录</h3><span>${folder ? '按目录显示得分 · 诊断包含整卷' : '最近场次在前'}</span></div>
                    <div class="session-row session-header"><span>训练内容</span><span>日期</span><span>用时</span><span>得分</span><span></span></div>
                    ${sessions.map(sessionRow).join('') || '<div class="analysis-empty">当前范围内暂无考试记录</div>'}
                </section>

                <details class="metric-help"><summary>指标怎么算？</summary>
                    限时得分率和每分钟得分只统计有计时、所选范围内已完整评分的试卷与限时抢分。得分率按场次等权平均，每分钟得分按各场百分制得分之和除以实际分钟数，筛选部分题目时只用有完整逐题计时的场次。<br>
                    基础题为难度 1–2 级，不含计算速练。计算准确率只看计算速练。正确率按已批题中的满分题计算。<br>
                    空白题排除无法确认的纸笔作答。超时题为累计用时超过建议时间的题，仅统计两项时间都有记录的题。旧卷使用前台累计时间。</details>
            </div>`;
    }

    function updateStudyReport() {
        if (!document.getElementById('studyReport')) return;
        PaperdeskStudyReport({
            state: getState(), esc, mdHTML, openModal, review,
            showProfile(id) {
                Object.assign(profileOptions, {active: id, repeat: 'first', period: false, matrix: false});
                days = 0;
                folder = '';
                tab = 'profile';
                render();
            },
        });
    }
    window.paperdesk?.onStudyReport?.(updateStudyReport);

    function bind() {
        if (tab === 'overview') {
            updateStudyReport();
            document.querySelector('.statistics-jump').onclick = () => document.querySelector('.training-heading').scrollIntoView({block: 'start'});
        }
        document.getElementById('analysisDays').onchange = event => {
            days = Number(event.target.value);
            render();
        };
        document.getElementById('analysisFolder').onchange = event => {
            folder = event.target.value;
            render();
        };
        document.querySelectorAll('[data-analysis-tab]').forEach(button => {
            button.onclick = () => {
                tab = button.dataset.analysisTab;
                render();
            };
        });
        if (tab === 'profile') PaperdeskAbilityProfile({state: getState(), openModal, mdHTML, esc, profileOptions});
        if (tab === 'knowledge') skills.bind(render);
        const plot = document.querySelector('.plot-scroll');
        if (plot) {
            plot.scrollLeft = plot.scrollWidth;
            const caption = document.querySelector('.plot-caption');
            const original = caption.textContent;
            const show = event => {
                caption.textContent = event.target.closest('[data-caption]')?.dataset.caption || original;
            };
            plot.onpointerover = plot.onfocusin = show;
            plot.onpointerleave = plot.onfocusout = () => { caption.textContent = original; };
        }
        for (const button of document.querySelectorAll('[data-metric]')) {
            button.onclick = () => {
                metric = button.dataset.metric;
                render();
            };
        }
    }

    return {page, bind, recommendation, launch, clear: skills.clear};
};
