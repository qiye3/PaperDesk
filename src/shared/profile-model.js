// 能力画像和 MCP 共用首次作答、衰减权重和同难度双周比较。
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./analytics.js'), require('./daily-question.js'));
    } else {
        root.PaperdeskProfileModel = factory(root.PaperdeskAnalytics, root.PaperdeskDaily);
    }
})(globalThis, (analytics, daily) => function profileModel(state, today) {
    const data = [];
    const seen = new Set();
    for (const attempt of analytics.history(state).reverse()) {
        const date =
            attempt.date ||
            (attempt.start || attempt.finishTime ? daily.localDate(attempt.start || attempt.finishTime) : '');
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
    const age = (r) => (Date.parse(today) - Date.parse(r.date)) / 86400000;

    const sum = (list, key) => list.reduce((n, r) => n + key(r), 0);
    const weight = (r) =>
        Math.pow(0.5, age(r) / 60) *
        [0, 0.4, 0.7, 1][r.a.importance] *
        { high: 1, medium: 0.7, low: 0.3 }[r.a.confidence];
    const score = (list) => (list.length ? (25 * sum(list, (r) => weight(r) * r.a.rating)) / sum(list, weight) : null);
    function obs(group, id) {
        return group
            .map((q) => ({ ...q, a: q.learning?.abilities.find((x) => x.id === id) }))
            .filter((r) => r.a?.rating != null);
    }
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
    return {data, age, score, obs, pair};
});
