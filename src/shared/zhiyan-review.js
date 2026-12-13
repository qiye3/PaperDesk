(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./mastery.js'), require('./corrections.js'));
    } else {
        root.PaperdeskZhiyanReview = factory(root.PaperdeskMastery, root.PaperdeskCorrections);
    }
})(globalThis, (mastery, corrections) => {
    function linksFor(state, attempt, question) {
        // 复用订正的题源规则，避免外部试卷与本地题目 ID 碰撞。
        const {libraryQuestionId} = corrections.source(state, attempt, question);
        if (!libraryQuestionId) {
            return [];
        }
        return state.questions.find(item => item.id === libraryQuestionId).zhiyanPages || [];
    }

    function singleTopics(groups) {
        const topics = [];
        for (const {page, rows} of groups.values()) {
            const errors = rows.filter(row => !row.correct);
            if (!errors.length) {
                continue;
            }
            const {accuracy} = mastery.summarize(rows);
            const concepts = errors.filter(row => row.cause === '知识理解').length;
            topics.push({page, count: rows.length, errors, accuracy, concepts});
        }
        return topics.sort((left, right) => right.concepts - left.concepts || right.errors.length - left.errors.length);
    }

    function analyze(state, attempt) {
        if (state.active || attempt.stage !== 'done' || attempt.training?.kind === 'calc') {
            return null;
        }
        const groups = new Map();
        const shared = [];
        let missed = 0;
        let unlinked = 0;
        const rows = mastery.records({...state, attempts: [attempt]}, 0, '');
        for (const row of rows) {
            if (!row.scored) {
                continue;
            }
            const pages = linksFor(state, attempt, row.q);
            if (!row.correct) {
                missed++;
            }
            // 多页题按题展示一次，不计入任何单页的正确率。
            if (pages.length === 1) {
                const page = pages[0];
                if (!groups.has(page.id)) {
                    groups.set(page.id, {page, rows: []});
                }
                groups.get(page.id).rows.push(row);
            } else if (!row.correct && pages.length) {
                shared.push({pages, row});
            } else if (!row.correct) {
                unlinked++;
            }
        }
        return {topics: singleTopics(groups), shared, missed, unlinked};
    }

    return {analyze, linksFor};
});
