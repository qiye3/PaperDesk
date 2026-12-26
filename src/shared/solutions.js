/* 题解只在读取时补齐，避免把当前题库内容固化到历史快照或写进考前试卷包。 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('../renderer/protocol.js'));
    } else {
        root.PaperdeskSolutions = factory(root.PaperdeskProtocol);
    }
})(globalThis, protocol => {
    const key = (paper, id, part) => JSON.stringify([paper, id, part || '']);
    const text = value => typeof value === 'string' ? value.trim() : '';

    function sameQuestion(left, right) {
        return text(left.stem) && text(left.stem) === text(right.stem)
            && JSON.stringify(left.options || []) === JSON.stringify(right.options || []);
    }

    function resolver(state, owner) {
        const byId = new Map();
        const byOrigin = new Map();
        for (const item of state.questions || []) {
            byId.set(item.id, item);
            for (const origin of item.paperOrigins || []) {
                const id = key(origin.paperKey, origin.questionId, origin.partId);
                if (!byOrigin.has(id)) byOrigin.set(id, new Set());
                byOrigin.get(id).add(item);
            }
        }
        const paperKey = owner.sourcePaperId || owner.paperId || owner.id;

        function fill(snapshot, id, part, target = snapshot) {
            if (text(target.solution) && text(target.explain)) return target;
            const candidates = new Set(byOrigin.get(key(paperKey, id, part)));
            if (part) {
                for (const item of byOrigin.get(key(paperKey, id)) || []) {
                    if (item.subquestions?.length) candidates.add(item);
                }
            }
            if (!candidates.size && byId.has(id)) candidates.add(byId.get(id));
            let match;
            for (const item of candidates) {
                // 整题收录保留小问 ID，单独收录的小问已是展开后的完整题干。
                let source = item;
                if (part && item.subquestions?.length) {
                    source = protocol.expand([item]).find(q => q.partId === part);
                } else if (part && !byOrigin.get(key(paperKey, id, part))?.has(item)) {
                    continue;
                }
                if (!source || !sameQuestion(snapshot, source)) continue;
                if (match) return target;
                match = source;
            }
            if (!match) return target;
            const result = {...target};
            for (const field of ['solution', 'explain']) {
                if (!text(target[field]) && text(match[field])) result[field] = match[field];
            }
            return result;
        }

        return question => {
            const result = owner.stage === 'done'
                ? fill(question, question.sourceQuestionId || question.id, question.partId)
                : fill(question, question.id);
            if (!question.subquestions?.length) return result;
            const expanded = protocol.expand([question]);
            return {...result, subquestions: question.subquestions.map((part, i) =>
                fill(expanded[i], question.id, part.id, part))};
        };
    }

    function question(state, attempt, snapshot) {
        if (attempt.stage !== 'done' || state.active && !state.active.practice) return snapshot;
        return resolver(state, attempt)(snapshot);
    }

    function archived(state, attempt) {
        if (attempt.stage !== 'done' || state.active && !state.active.practice) return attempt;
        return {...attempt, questions: attempt.questions.map(resolver(state, attempt))};
    }

    function paper(state, template) {
        if (!template.questions || template.sealed || state.active && !state.active.practice) return template;
        return {...template, questions: template.questions.map(resolver(state, template))};
    }

    return {archived, paper, question};
});
