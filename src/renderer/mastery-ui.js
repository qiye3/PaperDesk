window.PaperdeskMasteryUI = function ({esc, beginExam, start, review}) {
    const model = PaperdeskMastery;
    const percent = n => n == null ? '—' : Math.round(n * 1000) / 10 + '%';
    const time = n => n == null ? '—' : n < 60 ? Math.round(n) + ' 秒' : Math.round(n / 6) / 10 + ' 分钟';
    let groups = [];
    let byFolder = false;
    let search = '';
    let limit = 30;

    function action(group, i) {
        if (group.fresh.length) return `<button class="btn small" data-fresh="${i}">练新题</button>`;
        if (group.rows.some(r => r.calc) && PaperdeskTraining.topics.includes(group.name)) {
            return `<button class="btn small" data-calc="${i}">速练 5 分钟</button>`;
        }
        return '<small>暂无新题</small>';
    }

    function list() {
        const matched = groups.map((group, i) => ({group, i})).filter(({group}) =>
            group.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
        const rows = matched.slice(0, limit).map(({group: g, i}) => {
            const color = g.status === '熟练' ? 'good' : g.status === '需要巩固' ? 'weak' : g.status === '基本掌握' ? 'normal' : '';
            return `<div class="skill-row">
                <button class="skill-name" data-expand-topic="${i}" aria-expanded="false" title="${esc(g.name)}"><b>›</b><span>${esc(g.name)}</span></button>
                <span>${g.rows.length}</span><span title="独立作答 ${g.solo} 题">${percent(g.accuracy)}</span>
                <span>${time(g.time)}</span><span><span class="skill-status ${color}">${g.status}</span><small class="skill-reason">${g.reason}</small></span>
                <span>${action(g, i)}</span></div><div class="skill-detail" id="topic-${i}" hidden></div>`;
        }).join('');
        return `<div class="skill-row skill-head"><span>${byFolder ? '知识目录' : '知识点'}</span><span>作答</span>
            <span>独立正确率</span><span>平均用时</span><span>掌握情况</span><span>训练</span></div>
            ${rows || '<div class="analysis-empty">没有匹配的记录，试试其他目录或标签</div>'}
            ${matched.length > limit ? '<button class="btn small skill-more" data-more-topics>查看更多</button>' : ''}`;
    }

    function detail(g) {
        const samples = g.rows.map((r, j) => {
            const mode = r.a.practice ? '自由练习' : r.timed ? '限时' : '历史记录';
            const level = r.help.highest ? '提示 ' + r.help.highest + ' 级' : r.help.used ? '使用辅导' : r.independent ? '独立' : '辅助未知';
            return `<button class="skill-attempt" data-record="${j}">
                <span>${esc(r.date || '—')}</span><strong>${esc(r.q.title || r.a.title)}</strong>
                <span>${mode}</span><span>${level}</span><span>${r.scored ? r.score + ' / ' + r.q.score : '待评分'}</span>
                <span>${time(r.seconds)}</span><span>›</span></button>`;
        }).join('');
        return `<div>独立作答 ${g.solo} 题 · 使用辅助 ${g.assisted} 题 · 掌握判断样本 ${g.sample} 题
            ${g.sample ? ' · 独立满分占比 ' + percent(g.rate) : ''}</div>
            ${samples || '<p>所选时段内暂无作答。</p>'}`;
    }

    function knowledge(state, rows, folder) {
        groups = model.topics(state, rows, folder, byFolder);
        const weak = groups.filter(g => g.status === '需要巩固').length;
        const graded = groups.filter(g => g.sample >= 3).length;
        return `<section class="panel skills">
            <div class="skill-tools"><div class="analysis-tabs">
                <button data-group="tag" aria-pressed="${!byFolder}">按标签</button>
                <button data-group="folder" aria-pressed="${byFolder}">按目录</button></div>
                <input id="topicFilter" type="search" placeholder="搜索知识点或目录" aria-label="搜索知识点或目录" value="${esc(search)}"></div>
            <p class="skill-note">${groups.length} 项中有 ${graded} 项样本充足，${weak} 项需要巩固。点击名称查看逐题记录。</p>
            <div id="skillList">${list()}</div></section>
            <details class="metric-help"><summary>如何判断掌握情况？</summary>
            独立正确率按独立作答中获满分的比例计算。平均用时仅统计有计时的题目，多标签题分别计入对应知识点。<br>
            掌握情况取筛选期内最近 10 道不同题干的已批题，同题取最近一次辅助状态明确的记录。接受过辅助的作答也计入分母。
            少于 3 题显示样本不足。独立满分占比达到 65% 为基本掌握，达到 85% 且独立做对过难度 3 级及以上的题才标为熟练。<br>
            计时考试按独立作答统计。早期未记录辅助情况的自由练习只展示成绩与用时。考后辅导不改变判断。每次从对应题库随机选一道未练过的题，保留今日题目。</details>`;
    }

    function radar(axes) {
        function xy(i, radius) {
            const angle = i * Math.PI / 3;
            return [190 + Math.sin(angle) * radius, 148 - Math.cos(angle) * radius];
        }
        const ring = radius => axes.map((_, i) => xy(i, radius).join(',')).join(' ');
        const vertices = axes.map(({rate, count}, i) => count >= 3 ? xy(i, rate * 106) : null);
        const grid = [26.5,53,79.5,106].map(r => `<polygon points="${ring(r)}"/>`).join('');
        const spokes = axes.map(({name}, i) => {
            const [x,y] = xy(i,106);
            const [tx,ty] = xy(i,136);
            return `<line x1="190" y1="148" x2="${x}" y2="${y}"/><text x="${tx}" y="${ty + 5}">${name}</text>`;
        }).join('');
        const area = vertices.every(Boolean) ? `<polygon class="radar-fill" points="${vertices.join(' ')}"/>` : '';
        const dots = vertices.map((point,i) => point ? `<line class="radar-value" x1="190" y1="148" x2="${point[0]}" y2="${point[1]}"/>
            <circle cx="${point[0]}" cy="${point[1]}" r="4"><title>${axes[i].name} ${percent(axes[i].rate)}</title></circle>` : '').join('');
        return `<svg class="skill-radar" viewBox="0 0 380 300" role="img" aria-label="六维训练表现，样本不足的维度留空">${grid}${spokes}${area}${dots}</svg>`;
    }

    function profile(rows) {
        const p = model.profile(rows);
        const m = p.match;
        const notes = [
            '基础题独立正确率 · 概念失分 ' + p.concept + ' 题',
            '速练正确率 · 用时中位数 ' + time(p.speed),
            '练习独立满分率 · 辅助使用率 ' + percent(p.helped),
            '电子动笔率 · 首次输入中位数 ' + time(p.delay),
            '限时题按时率 · 超时率 ' + percent(p.overtime),
            '匹配题限时正确率 · 自由练习 ' + percent(m.free),
        ];
        const stats = p.axes.map(({name, count, rate}, i) => `<div class="skill-axis">
            <strong>${name}</strong><span>${notes[i]}<small>${count} ${i === 5 ? '个匹配样本' : '题'}</small></span>
            <b>${count < 3 ? '样本不足' : percent(rate)}</b></div>`).join('');
        const compare = m.pairs.map(g => `<div class="compare-row">
            <strong>${esc(g.name)} · ${esc(g.type)} · L${esc(g.level)}</strong>
            <span>${percent(g.freeRate)}（${g.free.size} 题）</span><span>${percent(g.timedRate)}（${g.timed.size} 题）</span></div>`).join('');
        const diff = Math.round((m.timed - m.free) * 1000) / 10;
        const gap = diff === 0 ? '两种模式正确率相同' : '限时正确率' + (diff > 0 ? '高 ' : '低 ') + Math.abs(diff) + ' 个百分点';
        return `<section class="panel skill-profile"><div>${radar(p.axes)}
            <div class="skill-note">至少 3 个样本显示一个维度，缺失项留空</div></div><div>${stats}</div></section>
            <section class="panel skill-compare"><div class="analysis-heading"><h3>自由练习与限时表现</h3>
                <span>${m.count >= 3 ? gap : '可比样本不足'}</span></div>
                ${compare ? `<div class="compare-row"><span>匹配范围</span><span>自由练习</span><span>限时训练</span></div>${compare}`
                    : '<p class="skill-note">同一知识点、题型和难度下，两种模式都需要有独立评分记录。</p>'}
            </section>
            <section class="panel skill-compare"><div class="analysis-heading"><h3>限时作答节奏</h3></div>
                <div class="compare-row"><span>首次输入中位数</span><span>空答跳过率</span><span>首次空答跳过后的回访率</span></div>
                <div class="compare-row"><strong>${time(p.delay)}</strong><strong>${percent(p.skipped)}</strong>
                <strong>${percent(p.returned)}（${p.firstSkips} 题）</strong></div></section>
            <details class="metric-help"><summary>样本和指标说明</summary>
            基础题为难度 1–2 级，概念失分统计所有独立非速练题中标为知识理解的失分。自由练习仅统计辅助状态明确的已评分题。<br>
            动笔率为有首次输入记录的题数占已访问电子题的比例。首次输入按首次选题到第一次正式输入的间隔计算，包含跳走后回访前的时间。回访只统计第一次离题时空答的题。按时率要求同时有实际用时和建议用时。行为指标不含速练。<br>
            比较按排序后的首个标签（无标签用目录）、题型和难度分组，排除速练、使用辅助和缺少独立评分的作答。每种模式同题只取最近一次独立成绩，各组按两侧较少的题数加权。差异仅反映作答表现。</details>`;
    }

    function bind(render) {
        const container = document.getElementById('skillList');
        if (!container) return;
        document.querySelectorAll('[data-group]').forEach(button => {
            button.onclick = () => {
                byFolder = button.dataset.group === 'folder';
                search = '';
                limit = 30;
                render();
            };
        });
        document.getElementById('topicFilter').oninput = event => {
            search = event.target.value;
            limit = 30;
            container.innerHTML = list();
        };
        container.onclick = event => {
            const button = event.target.closest('button');
            if (!button) return;
            const {expandTopic, fresh, calc, record, moreTopics} = button.dataset;
            if (expandTopic !== undefined) {
                const panel = document.getElementById('topic-' + expandTopic);
                panel.hidden = !panel.hidden;
                panel.dataset.groupIndex = expandTopic;
                panel.innerHTML = panel.hidden ? '' : detail(groups[expandTopic]);
                button.setAttribute('aria-expanded', String(!panel.hidden));
            } else if (fresh !== undefined) {
                const {name, fresh: pool} = groups[fresh];
                beginExam([pool[Math.floor(Math.random() * pool.length)]], '专项练习 · ' + name, 0, true, false, null);
            } else if (calc !== undefined) {
                start('calc', {minutes: 5, topic: groups[calc].name});
            } else if (record !== undefined) {
                const row = groups[button.parentElement.dataset.groupIndex].rows[record];
                review(row.a.id, row.index);
            } else if (moreTopics !== undefined) {
                limit += 30;
                container.innerHTML = list();
            }
        };
    }

    return {knowledge, profile, bind, clear: () => { groups = []; }};
};
