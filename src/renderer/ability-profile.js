// 按完整历史判定首次作答，再应用日期和目录筛选。自由练习仍在考试行为中统计。
window.PaperdeskAbilityProfile = function ({ state, openModal, mdHTML, esc, profileOptions, preview = false }) {
    const app = document.querySelector('#portrait');
    const $ = (selector) => app.querySelector(selector);
    const today = PaperdeskDaily.localDate(new Date());
    const dateLabel = (n) => PaperdeskDaily.addDays(today, n).slice(5).replace('-', '/');
    const recentLabel = dateLabel(-13) + ' – ' + dateLabel(0);
    const earlierLabel = dateLabel(-27) + ' – ' + dateLabel(-14);
    const data = [];
    const seen = new Set();
    for (const attempt of PaperdeskAnalytics.history(state).reverse()) {
        const date =
            attempt.date ||
            (attempt.start || attempt.finishTime ? PaperdeskDaily.localDate(attempt.start || attempt.finishTime) : '');
        if (!Number.isFinite(Date.parse(date)) || date > today) continue;
        attempt.questions.forEach((q, index) => {
            const key = JSON.stringify([q.sourceQuestionId || q.id, q.partId || '']);
            const g = attempt.questionGrades?.[q.id];
            data.push({
                date,
                session: attempt.id,
                title: attempt.title,
                name: q.title,
                folder: q.folder || '',
                index,
                points: q.score,
                score: g?.score,
                comment: g?.comment,
                learning: g?.learningIssue ? null : g?.learning,
                repeat: seen.has(key),
            });
            seen.add(key);
        });
    }
    data.reverse();
    data.forEach((r, i) => (r.position = i));
    const D = PaperdeskLearningDictionary;
    const ids = Object.keys(D.abilities);
    let active = profileOptions.active,
        level = 0,
        session = '',
        reason = '',
        limit = 8,
        query = '',
        order = 'recent';
    const age = (r) => (Date.parse(today) - Date.parse(r.date)) / 86400000;

    const sum = (list, key) => list.reduce((n, r) => n + key(r), 0);
    const weight = (r) =>
        Math.pow(0.5, age(r) / 60) *
        [0, 0.4, 0.7, 1][r.a.importance] *
        { high: 1, medium: 0.7, low: 0.3 }[r.a.confidence];
    const score = (list) => (list.length ? (25 * sum(list, (r) => weight(r) * r.a.rating)) / sum(list, weight) : null);
    const display = (list) => (list.length >= 5 ? score(list).toFixed(1) : '—');
    const pct = (n, d) => (d ? Math.round((n / d) * 100) + '%' : '—');
    const share = (list) => pct(list.filter((r) => r.a.rating >= 3).length, list.length);
    const folder = document.getElementById('analysisFolder'),
        days = document.getElementById('analysisDays');
    const opt = (v, t) => '<option value="' + esc(v) + '">' + esc(t) + '</option>';
    const repeat = document.getElementById('profileRepeat');
    function obs(group, id) {
        return group
            .map((q) => ({ ...q, a: q.learning?.abilities.find((x) => x.id === id) }))
            .filter((r) => r.a?.rating != null);
    }
    let { matrix, period } = profileOptions;
    // 仅合并两期均达到样本下限的难度，用较少一期的题数作共同权重。
    function pair(g) {
        let before = 0,
            after = 0,
            n = 0,
            levels = [];
        for (let l = 1; l <= 5; l++) {
            const rows = g.filter((x) => x.a.difficulty === l);
            const a = rows.filter((x) => age(x) >= 14 && age(x) < 28),
                b = rows.filter((x) => age(x) < 14);
            const w = Math.min(a.length, b.length);
            if (w < 5) continue;
            before += w * score(a);
            after += w * score(b);
            n += w;
            levels.push('L' + l);
        }
        return n ? { before: before / n, after: after / n, levels: levels.join('、') } : null;
    }
    function radar(groups) {
        const xy = (i, r) => [190 + Math.sin((Math.PI * i) / 4) * r, 150 - Math.cos((Math.PI * i) / 4) * r];
        const ring = (r) => ids.map((_, i) => xy(i, r)).join(' ');
        const values = groups.map((g) => (period ? pair(g)?.after : g.length >= 5 ? score(g) : null));
        const old = groups.map((g) => pair(g)?.before);
        if (period && !old.some((n) => n != null))
            return '<div class="pr-empty">两期缺少同难度样本，请扩大筛选范围。</div>';
        function trace(v, prior) {
            const pts = v.map((s, i) => (s == null ? null : xy(i, 1.09 * s)));
            return (
                pts
                    .map((p, i) => {
                        const q = pts[(i + 1) % 8];
                        if (!p) return '';
                        const line = q
                            ? (!prior ? '<polygon class="veil" points="190,150 ' + p + ' ' + q + '"/>' : '') +
                              '<line class="' +
                              (prior ? 'past' : 'now') +
                              '" x1="' +
                              p[0] +
                              '" y1="' +
                              p[1] +
                              '" x2="' +
                              q[0] +
                              '" y2="' +
                              q[1] +
                              '"/>'
                            : '';
                        return line;
                    })
                    .join('') +
                pts
                    .map((p, i) =>
                        p
                            ? '<circle class="' +
                              (prior ? 'previous' : 'point') +
                              '" data-axis="' +
                              ids[i] +
                              '" cx="' +
                              p[0] +
                              '" cy="' +
                              p[1] +
                              '" r="' +
                              (prior ? 2.6 : active === ids[i] ? 5 : 3.4) +
                              '"><title>' +
                              D.abilities[ids[i]] +
                              ' ' +
                              v[i].toFixed(1) +
                              '</title></circle>'
                            : '',
                    )
                    .join('')
            );
        }
        return (
            '<svg class="skill-radar" viewBox="0 0 380 300">' +
            [27, 54, 81, 109].map((r) => '<polygon points="' + ring(r) + '"/>').join('') +
            ids
                .map((id, i) => {
                    const [x, y] = xy(i, 109),
                        [tx, ty] = xy(i, 137);
                    return (
                        '<line x1="190" y1="150" x2="' +
                        x +
                        '" y2="' +
                        y +
                        '"/><text class="' +
                        (id === active ? 'picked' : values[i] == null ? 'thin' : '') +
                        '" x="' +
                        tx +
                        '" y="' +
                        (ty + 5) +
                        '" data-axis="' +
                        id +
                        '">' +
                        D.abilities[id] +
                        '</text>'
                    );
                })
                .join('') +
            trace(values, false) +
            (period ? trace(old, true) : '') +
            '</svg><div class="pr-note">' +
            (period
                ? '<i class="linekey"></i> ' + recentLabel + '　 <i class="linekey prev"></i> ' + earlierLabel + ''
                : '表现分 · 满分 100　／　不足 5 题留空') +
            '</div>'
        );
    }
    if (preview) {
        const first = data.filter(row => !row.repeat);
        return radar(ids.map(id => obs(first, id)));
    }
    function spark(g) {
        const points = [...Map.groupBy(g, (x) => x.session).values()]
            .reverse()
            .filter((x) => x.length >= 5)
            .map(score);
        if (points.length < 2) return '—';
        const path = points.map((n, i) => [3 + (84 * i) / (points.length - 1), 24 - 0.21 * n]);
        return (
            '<svg class="mini" viewBox="0 0 90 27"><polyline points="' +
            path.join(' ') +
            '"/><circle cx="87" cy="' +
            path.at(-1)[1] +
            '" r="2.2"/></svg>'
        );
    }
    function summary(groups) {
        const labels = matrix
            ? ['能力', 'L1', 'L2', 'L3', 'L4', 'L5']
            : ['能力', '表现分', '历次表现', '同难度变化', '达标率', '题数'];
        return (
            '<div class="lines ' +
            (matrix ? 'matrix' : '') +
            '"><div class="row caption">' +
            labels.map((x) => '<span>' + x + '</span>').join('') +
            '</div>' +
            groups
                .map((g, i) => {
                    const id = ids[i],
                        p = pair(g),
                        diff = p ? p.after - p.before : null;
                    const label = '<b>' + D.abilities[id] + '</b>';
                    if (matrix)
                        return (
                            '<div class="row ' +
                            (id === active ? 'selected' : '') +
                            '"><button data-axis="' +
                            id +
                            '">' +
                            label +
                            '</button>' +
                            [1, 2, 3, 4, 5]
                                .map((l) => {
                                    const list = g.filter((r) => r.a.difficulty === l),
                                        ok = list.length >= 5;
                                    return (
                                        '<button class="shade ' +
                                        (active === id && level === l ? 'mark' : '') +
                                        '" style="--tone:' +
                                        (ok ? 5 + parseInt(share(list)) * 0.25 : 0) +
                                        '%" data-cell="' +
                                        id +
                                        '" data-l="' +
                                        l +
                                        '" title="' +
                                        list.length +
                                        ' 题" ' +
                                        (!list.length ? 'disabled' : '') +
                                        '>' +
                                        (ok ? share(list) : list.length ? list.length + ' 题' : '—') +
                                        '</button>'
                                    );
                                })
                                .join('') +
                            '</div>'
                        );
                    return (
                        '<button class="row" data-axis="' +
                        id +
                        '" aria-pressed="' +
                        (id === active) +
                        '">' +
                        label +
                        '<strong>' +
                        display(g) +
                        '</strong><span>' +
                        spark(g) +
                        '</span><span title="' +
                        (p ? p.levels + ' · ' + p.before.toFixed(1) + ' → ' + p.after.toFixed(1) : '缺少可比样本') +
                        '">' +
                        (p ? (diff > 0 ? '+' : '') + diff.toFixed(1) : '—') +
                        '</span><span>' +
                        (g.length >= 5 ? share(g) : '—') +
                        '</span><span>' +
                        g.length +
                        '</span></button>'
                    );
                })
                .join('') +
            '</div>'
        );
    }
    function dotview() {
        const dots = [0, 1, 2, 3, 4]
            .map((n) => {
                const list = filtered.filter((r) => r.a.rating === n);
                return (
                    '<div class="dg"><label>' +
                    n +
                    ' 分</label><div>' +
                    list
                        .map(
                            (r) =>
                                '<button class="dot" data-ability-question="' +
                                r.position +
                                '" title="' +
                                esc(r.name) +
                                '" aria-label="' +
                                esc(r.name) +
                                '"></button>',
                        )
                        .join('') +
                    '</div><b>' +
                    list.length +
                    ' 题</b></div>'
                );
            })
            .join('');
        popup(
            D.abilities[active] + ' · 评分分布',
            '<div class="pr-note">当前难度与场次共 ' +
                filtered.length +
                ' 题 · 点击圆点查看批改依据</div><div class="dotlist">' +
                dots +
                '</div>',
        );
    }
    let current = [],
        filtered = [];
    function render() {
        Object.assign(profileOptions, { active, matrix, period, repeat: repeat.value });
        const src = data.filter(
            (r) =>
                (repeat.value === 'all' || r.repeat === (repeat.value === 'again')) &&
                (!+days.value || age(r) < +days.value) &&
                (!folder.value || r.folder === folder.value || r.folder.startsWith(folder.value + '/')),
        );
        const watched = src.filter((r) => r.learning?.abilities.some((a) => a.rating !== null));
        const groups = ids.map((id) => obs(src, id));
        document.querySelector('.pagehead p').textContent =
            new Set(src.map((x) => x.session)).size +
            ' 场考试与训练 · ' +
            src.filter((x) => x.learning).length +
            ' / ' +
            src.length +
            ' 题已诊断 · ' +
            watched.length +
            ' 题有能力评分';
        current = groups[ids.indexOf(active)];
        app.innerHTML =
            '<section class="panel skill-profile"><div><div class="soft-top"><h3>' +
            (period ? '同难度对比' : '综合画像') +
            '</h3><button id="period" aria-pressed="' +
            period +
            '">' +
            (period ? '返回综合画像' : '对比前期') +
            '</button></div>' +
            radar(groups) +
            '</div><div><div class="soft-top"><h3>' +
            (matrix ? '各难度达标率' : '能力表现') +
            '</h3><button id="matrix">' +
            (matrix ? '返回能力列表' : '难度矩阵 ›') +
            '</button></div>' +
            summary(groups) +
            '</div></section>' +
            '<div class="pr-title"><h3>' +
            D.abilities[active] +
            '</h3><span>' +
            current.length +
            ' 题 · ' +
            new Set(current.map((r) => r.session)).size +
            ' 场</span><button id="dots">评分分布 ›</button><button id="how">评分说明 ›</button></div>' +
            '<div class="analysis-charts pr-charts"><section class="panel" id="pr-trend"></section><section class="panel" id="pr-levels"></section></div>' +
            '<section class="panel" id="pr-records"></section>';
        $('#how').onclick = help;
        draw();
    }
    function draw() {
        const range = current.filter((r) => !level || r.a.difficulty === level);
        const series = [...Map.groupBy(range, (r) => r.session).values()].reverse();
        const width = Math.max(650, series.length * 61 + 75);
        const points = series.map((list, i) => [
            52 + (series.length === 1 ? 280 : ((width - 90) * i) / (series.length - 1)),
            145 - 1.27 * score(list),
        ]);
        const lines = [0, 25, 50, 75, 100]
            .map(
                (n) =>
                    '<text x="8" y="' +
                    (149 - n * 1.27) +
                    '">' +
                    n +
                    '</text><line x1="42" x2="' +
                    (width - 20) +
                    '"  y1="' +
                    (145 - n * 1.27) +
                    '" y2="' +
                    (145 - n * 1.27) +
                    '"/>',
            )
            .join('');
        const plot = series
            .map((list, i) => {
                const [x, y] = points[i],
                    q = list[0],
                    small = list.length < 5;
                const active = session === q.session;
                return (
                    '<g data-session="' +
                    esc(q.session) +
                    '"><title>' +
                    esc(q.title) +
                    ' · ' +
                    list.length +
                    ' 题 · ' +
                    display(list) +
                    '</title>' +
                    (i && !small && series[i - 1].length >= 5
                        ? '<path d="M' + points[i - 1] + ' L' + x + ',' + y + '"/>'
                        : '') +
                    (small
                        ? '<text x="' + x + '" y="125" text-anchor="middle">' + list.length + ' 题</text>'
                        : '<circle cx="' +
                          x +
                          '" cy="' +
                          y +
                          '" r="' +
                          (active ? 7 : 4) +
                          '"/><text class="pr-score" x="' +
                          x +
                          '" y="' +
                          (y - 10) +
                          '" text-anchor="middle">' +
                          display(list) +
                          '</text>') +
                    '<text x="' +
                    x +
                    '" y="168" text-anchor="middle">' +
                    q.date.slice(5).replace('-', '/') +
                    '</text><rect x="' +
                    (x - 25) +
                    '" y="0" width="50" height="180" fill="transparent"/></g>'
                );
            })
            .join('');
        $('#pr-trend').innerHTML =
            '<div class="analysis-heading"><h3>历次表现</h3><span>' +
            (level ? 'L' + level : '全部难度') +
            ' · ' +
            series.length +
            ' 场</span></div>' +
            (series.length
                ? '<div class="pr-history"><svg style="min-width:' +
                  ((width - 75) / 61) * 48 +
                  'px" viewBox="0 0 ' +
                  width +
                  ' 178" class="pr-plot">' +
                  lines +
                  plot +
                  '</svg></div>'
                : '<div class="pr-empty">该范围暂无能力观测</div>') +
            '<div class="pr-note">' +
            (session
                ? esc(range.find((x) => x.session === session)?.title) + ' · 再点取消筛选'
                : '点击场次筛选下方记录 · 不足 5 题仅显示题数') +
            '</div>';
        if ($('.pr-history')) $('.pr-history').scrollLeft = $('.pr-history').scrollWidth;
        $('#pr-levels').innerHTML =
            '<div class="analysis-heading"><h3>难度分布</h3><button data-level="0">全部难度</button></div><div class="pr-lv pr-head"><span>难度</span><span>达标率</span><span></span><span>题数</span><span>表现分</span></div>' +
            [1, 2, 3, 4, 5]
                .map((l) => {
                    const g = current.filter((r) => r.a.difficulty === l),
                        p = g.length >= 5 ? share(g) : '—';
                    return (
                        '<button class="pr-lv" aria-pressed="' +
                        String(l === level) +
                        '" data-level="' +
                        l +
                        '" ' +
                        (!g.length ? 'disabled' : '') +
                        '><b>L' +
                        l +
                        '</b><i><u style="width:' +
                        (p === '—' ? '0' : p) +
                        '"></u></i><span>' +
                        p +
                        '</span><span>' +
                        g.length +
                        '</span><strong>' +
                        display(g) +
                        '</strong></button>'
                    );
                })
                .join('') +
            '<div class="pr-note">单题评分达到 3 / 4 即达标</div>';
        filtered = range.filter((r) => !session || r.session === session);
        const causes = {};
        for (const r of filtered) {
            const err = r.learning.errors.find((e) => e.role === 'primary' && r.a.steps.includes(e.step));
            r.cause = err ? D.causes[err.code] : '';
            if (r.cause) causes[r.cause] = (causes[r.cause] || 0) + 1;
        }
        $('#pr-records').innerHTML =
            '<div class="analysis-heading"><h3>作答依据 <span id="pr-count"></span></h3><div class="pr-controls"><input placeholder="搜索题目或场次" aria-label="搜索题目或场次"><select class="select" id="sort">' +
            opt('recent', '最近优先') +
            opt('low', '低分优先') +
            '</select></div></div><div class="pr-causes"><span>关联主因</span><button data-reason="">全部</button>' +
            Object.entries(causes)
                .sort((a, b) => b[1] - a[1])
                .map(([k, v]) => '<button data-reason="' + esc(k) + '">' + esc(k) + ' ' + v + '</button>')
                .join('') +
            '</div><div id="pr-list"></div>';
        const input = $('#pr-records input');
        input.value = query;
        input.oninput = () => {
            query = input.value;
            limit = 8;
            records();
        };
        $('#sort').value = order;
        $('#sort').onchange = (e) => {
            order = e.target.value;
            records();
        };
        records();
    }
    function records() {
        const rows = filtered.filter(
            (r) =>
                (!reason || r.cause === reason) &&
                (r.name + r.title).toLowerCase().includes(query.trim().toLowerCase()),
        );
        if (order === 'low') rows.sort((a, b) => a.a.rating - b.a.rating);
        app.querySelectorAll('[data-reason]').forEach((b) =>
            b.setAttribute('aria-pressed', b.dataset.reason === reason),
        );
        $('#pr-count').textContent = rows.length + ' 题';
        $('#pr-list').innerHTML =
            rows
                .slice(0, limit)
                .map(
                    (r) =>
                        '<button class="pr-item" data-ability-question="' +
                        r.position +
                        '"><span>' +
                        esc(r.date.slice(5)) +
                        '</span><b>' +
                        esc(r.name) +
                        '</b><span>L' +
                        r.a.difficulty +
                        '</span><span>' +
                        esc(r.cause || '—') +
                        '</span><strong>' +
                        r.a.rating +
                        ' / 4　›</strong></button>',
                )
                .join('') +
            (rows.length > limit
                ? '<button id="more">查看更多</button>'
                : rows.length
                  ? ''
                  : '<div class="pr-empty">没有匹配的作答</div>');
    }
    function popup(title, body) {
        openModal(title, '<section class="profile-popup">' + body + '</section>', null);
        document.getElementById('modalCancel').textContent = '关闭';
        const dots = document.querySelector('.profile-popup .dotlist');
        if (dots)
            dots.onclick = (e) => {
                if (e.target.matches('.dot')) app.onclick(e);
            };
    }
    function help() {
        popup(
            '评分说明',
            '<b>统计范围</b><p>按考试与训练作答计数，默认按原题与小问仅保留首次作答，可切换重复作答。不含自由练习。未观测和未补诊断的项目不计零分。</p><b>表现分与达标率</b><p>单题评分 0 至 4，按重要性（1 / 0.7 / 0.4）、置信度（1 / 0.7 / 0.3）和时间（60 天半衰期）加权，均值乘 25。达标率为评分至少 3 分的题数占比，按题等权。少于 5 题时不显示两项数值。</p><b>同难度变化</b><p>迷你折线按场次排列，仅显示样本不少于 5 题的场次。对比前期时，雷达图仅包含可比难度，右侧表现分仍按所选范围计算。比较 ' +
                recentLabel +
                ' 与 ' +
                earlierLabel +
                '。只比较两个时段都至少出现 5 题的难度，按两期较小题数加权汇总分差。范围内缺少可比数据时显示横线。不同卷知识点、题型仍有差异，分差仅供参考。</p><b>关联主因</b><p>仅当主因发生的步骤属于所选能力的评分依据时才列入。同一道题可能考察多项能力。</p>',
        );
    }
    function reset() {
        level = 0;
        session = reason = query = '';
        limit = 8;
    }
    repeat.onchange = () => {
        reset();
        render();
    };
    app.onclick = (e) => {
        const t = e.target.closest('button,[data-axis],[data-session]');
        if (!t) return;
        const d = t.dataset;
        if (t.id === 'matrix') {
            matrix = !matrix;
            render();
            return;
        }
        if (t.id === 'period') {
            period = !period;
            render();
            return;
        }
        if (t.id === 'dots') {
            dotview();
            return;
        }
        if (d.cell) {
            active = d.cell;
            reset();
            level = +d.l;
            render();
            return;
        }
        if (d.axis) {
            active = d.axis;
            reset();
            render();
        }
        if (d.level != null) {
            level = level === +d.level ? 0 : +d.level;
            session = reason = '';
            limit = 8;
            render();
        }
        if (d.session) {
            session = session === d.session ? '' : d.session;
            reason = '';
            limit = 8;
            render();
        }
        if (d.reason != null) {
            reason = d.reason;
            limit = 8;
            records();
        }
        if (t.id === 'more') {
            limit += 12;
            records();
        }
        if (d.abilityQuestion != null) {
            const r = data[+d.abilityQuestion],
                a = r.learning.abilities.find((x) => x.id === active);
            popup(
                r.name,
                '<div class="pr-note">' +
                    esc(r.title) +
                    ' · 第 ' +
                    (r.index + 1) +
                    ' 题</div><h3>' +
                    D.abilities[active] +
                    '　' +
                    a.rating +
                    ' / 4</h3><div class="pr-note">难度 L' +
                    a.difficulty +
                    '　' +
                    D.confidence[a.confidence] +
                    '置信度　·　原题得分 ' +
                    r.score +
                    ' / ' +
                    r.points +
                    '</div>' +
                    a.steps
                        .map((n) => {
                            const s = r.learning.steps[n - 1];
                            return (
                                '<h4>步骤 ' +
                                n +
                                ' · ' +
                                D.stages[s.stage] +
                                ' · ' +
                                D.outcomes[s.status] +
                                '</h4><p>' +
                                esc(s.evidence) +
                                '</p>'
                            );
                        })
                        .join('') +
                    '<h4>原批改意见</h4><div class="doc">' +
                    mdHTML(r.comment || '') +
                    '</div>' +
                    (r.learning.check ? '<h4>自检</h4><p>' + esc(r.learning.check) + '</p>' : ''),
            );
        }
    };
    render();
};
