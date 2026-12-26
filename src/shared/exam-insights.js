// 单场内各题的时间权重一致。能力评分、题目得分和主要错因分开统计。
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(
            require('./learning-dictionary.js'),
            require('./diagnosis.js'),
            require('./mistakes.js'),
        );
    } else {
        root.PaperdeskExamInsights = factory(
            root.PaperdeskLearningDictionary,
            root.PaperdeskDiagnosis,
            root.PaperdeskMistakes,
        );
    }
})(globalThis, (dictionary, diagnosis, mistakes) => {
    const families = {
        M: '建模与分类',
        D: '推理与推导',
        K: '知识与概念',
        V: '检验与收尾',
        R: '审题与理解',
        C: '计算执行',
        S: '解题策略',
        T: '时间分配',
        P: '编程实现',
    };
    function ability(row, id) {
        return row.learning?.abilities.find((item) => item.id === id && item.rating !== null);
    }
    function observations(rows, id) {
        return rows.filter((row) => ability(row, id));
    }
    function measure(rows, id) {
        let sum = 0;
        let total = 0;
        let n = 0;
        for (const row of rows) {
            const item = ability(row, id);
            if (!item) continue;
            const weight = [0, 0.4, 0.7, 1][item.importance] * { high: 1, medium: 0.7, low: 0.3 }[item.confidence];
            sum += item.rating * weight;
            total += weight;
            n++;
        }
        const score = n >= 5 ? Number(((25 * sum) / total).toFixed(1)) : null;
        return { id, name: dictionary.abilities[id], n, score };
    }
    function enrich(row, attempt, manual) {
        const index = row.index;
        const q = attempt.questions[index];
        const g = attempt.questionGrades?.[q.id] || {};
        const learning = g.learningIssue ? null : g.learning;
        const primary = learning?.errors?.find((error) => error.role === 'primary');
        const entry = manual(q.id);
        const blank =
            !attempt.answers[index]?.trim() &&
            !attempt.attachments[index]?.length &&
            attempt.modes[index] === 'electronic';
        let family = families[primary?.code[0]] || (!learning && g.diagnosis?.cause) || '待确认';
        if (blank) family = '未作答';
        if (entry) family = entry.cause;
        const cause = entry?.cause || (!blank && dictionary.causes[primary?.code]) || family;
        return {
            ...row,
            q,
            g,
            learning,
            number: q.number || index + 1,
            name: (q.title || '未命名题目').replace(/（原书[^）]+）$/, ''),
            family,
            cause,
            entry,
            step: learning?.steps?.[primary?.step - 1],
            blank,
        };
    }
    function loss(rows) {
        return Math.round(100 * rows.reduce((sum, row) => sum + (row.loss || 0), 0)) / 100;
    }
    function collect(attempt, state) {
        const overrides = mistakes.overrides(state);
        const manual = (id) => overrides.get(mistakes.identity(attempt.id, id));
        const result = diagnosis.analyze(attempt, manual);
        const rows = result.rows.map((row) => enrich(row, attempt, manual));
        const missed = rows.filter((row) => row.loss > 0);
        const groups = Array.from(
            Map.groupBy(missed, (row) => row.family),
            ([name, items]) => ({ name, items, loss: loss(items) }),
        );
        groups.sort((a, b) => b.loss - a.loss || b.items.length - a.items.length);
        const scores = Object.keys(dictionary.abilities).map((id) => measure(rows, id));
        return { rows, groups, scores, phases: result.phases };
    }
    return { collect, ability, observations, measure, loss };
});
