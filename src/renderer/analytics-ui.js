/* 历史筛选和推荐均在本机计算。只在点击开始时抽题。 */
window.PaperdeskAnalyticsUI = function ({getState, esc, opts, btn, render, header, start}) {
    const model = PaperdeskAnalytics;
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
        const key = 'paperdesk-recommendation-v1';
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
        const title = plan.kind === 'calc' ? '计算速练' : (plan.level || '') + '限时抢分 · ' + plan.pressure;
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
        const points = sessions.map(row => {
            const pair = row.metrics[metric];
            return {row, pair, amount: pair[0] / pair[1]};
        }).filter(item => item.pair[1]).reverse();
        if (!points.length) {
            return '<p class="smallmuted">当前范围内还没有可计算此指标的场次。</p>';
        }
        const max = metric === 'efficiency' ? Math.max(1, ...points.map(p => p.amount)) : 1;
        return `<div class="trend-bars">${points.map(({row, pair, amount}) =>
            `<button data-a="viewHistory:${esc(row.attempt.id)}" title="${esc(row.attempt.title)} · ${value(metric, pair)}">
                <span>${value(metric, pair)}</span><i style="height:${Math.max(2, Math.min(100, amount * 100 / max))}px"></i>
                <small>${esc(row.date.slice(5))}</small></button>`).join('')}</div>`;
    }

    function page() {
        const state = getState();
        const all = model.history(state);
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
        const filters = `<select id="analysisDays" class="select" aria-label="时间范围">${opts([[7, '最近 7 天'], [30, '最近 30 天'], [0, '全部时间']], days)}</select>
            <select id="analysisFolder" class="select" aria-label="知识目录">${opts([['', '全部目录'], ...[...paths].sort().map(p => [p, p])], folder)}</select>`;
        const {metrics, sessions, losses} = model.summarize(model.history(state, days), folder);
        const cards = Object.entries(labels).map(([key, label]) => {
            const [n, d] = metrics[key];
            const sample = key === 'score' ? d / 100 + ' 场完整评分'
                : rounded(n) + ' / ' + rounded(d) + (key === 'efficiency' ? ' 分钟' : ' 题');
            return `<button data-metric="${key}" aria-pressed="${metric === key}">${label}
                <strong>${value(key, metrics[key])}</strong><small>${d ? sample : '暂无样本'}</small></button>`;
        }).join('');
        const review = sessions.map(row => {
            const grade = row.complete ? rounded(row.score) + ' / ' + rounded(row.total) + ' 分' : '已批 ' + row.graded + ' / ' + row.count + ' 题';
            return `<div class="paperrow"><div class="papertext"><strong>${esc(row.attempt.title)}</strong>
                <p>${esc(row.date)} · ${row.duration > 0 ? rounded(row.duration / 60) + ' 分钟' : '时长未记录'} · ${grade}</p></div>
                ${btn('考后诊断', 'history', 'diagnoseHistory:' + esc(row.attempt.id), 'small')}</div>`;
        }).join('');
        const largest = losses[0]?.[1] || 1;
        const reasons = losses.map(([cause, loss]) => `<div class="loss-line"><span>${esc(cause)}</span>
            <i style="width:${100 * loss / largest}%"></i><b>${rounded(loss)} 分</b></div>`).join('');
        return header('训练分析', sessions.length + ' 场考试与训练 · 不含自由练习', filters) + `
            <div class="contentpage analysis-page">
                <div class="metric-grid">${cards}</div>
                <section class="panel"><h3>${labels[metric]}趋势</h3>${trend(sessions)}
                    <p class="smallmuted">选择上方指标切换趋势，点击柱形查看该场复盘。按考试先后排列。</p></section>
                <details class="metric-help"><summary>指标怎么算？</summary>
                    限时得分率和每分钟得分只统计有计时、所选范围内已完整评分的试卷与限时抢分。得分率按场次等权平均，每分钟得分按各场百分制得分之和除以实际分钟数，筛选部分题目时只用有完整逐题计时的场次。<br>
                    基础题为难度 1–2 级，不含计算速练。计算准确率只看计算速练。正确率按已批题中的满分题计算。<br>
                    空白题排除无法确认的纸笔作答。超时题为累计用时超过建议时间的题，仅统计两项时间都有记录的题。旧卷使用前台累计时间。</details>
                <div class="sectiontitle">失分分布</div><section class="panel">${reasons || '暂无已确认的失分'}</section>
                <div class="sectiontitle">场次记录${folder ? ' · 分数按目录筛选，诊断展示整卷' : ''}</div>
                ${review || '<p class="smallmuted">当前范围内暂无考试记录。</p>'}
            </div>`;
    }

    function bind() {
        document.getElementById('analysisDays').onchange = event => {
            days = Number(event.target.value);
            render();
        };
        document.getElementById('analysisFolder').onchange = event => {
            folder = event.target.value;
            render();
        };
        for (const button of document.querySelectorAll('[data-metric]')) {
            button.onclick = () => {
                metric = button.dataset.metric;
                render();
            };
        }
    }

    return {page, bind, recommendation, launch};
};
