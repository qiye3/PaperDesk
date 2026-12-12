/* 标签是个人元数据，按题目来源同步；作答、评分和订正正文保持独立。 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PaperdeskTags = api;
    }
})(globalThis, () => {
    const unique = names => [...new Set(names.map(name => name.trim().normalize('NFKC')).filter(Boolean))];
    const sourceKey = (paperKey, questionId, partId = '') => JSON.stringify([paperKey, questionId, partId]);

    function questionTags(question) {
        return unique([...(question.tags || []), ...(question.subquestions || []).flatMap(questionTags)]);
    }

    function librarySources(question, partId = '') {
        const sources = [sourceKey('', question.id, partId)];
        for (const origin of question.paperOrigins || []) {
            if (!question.subquestions?.length || (origin.partId || '') === partId || !origin.partId && partId) {
                sources.push(sourceKey(origin.paperKey, origin.questionId, origin.partId || partId));
            }
        }
        return sources;
    }

    function references(state) {
        const result = [];
        for (const question of [...state.questions, ...(state.trash || [])]) {
            result.push({question, root: question, sources: librarySources(question)});
            for (const part of question.subquestions || []) {
                result.push({question: part, root: question, sources: librarySources(question, part.id)});
            }
        }
        for (const paper of state.papers) {
            const key = paper.imported ? paper.sourcePaperId || paper.id : '';
            for (const question of paper.questions || []) {
                result.push({question, sources: [sourceKey(key, question.id)]});
                for (const part of question.subquestions || []) {
                    result.push({question: part, sources: [sourceKey(key, question.id, part.id)]});
                }
            }
        }
        for (const attempt of state.attempts) {
            const paper = state.papers.find(item => item.id === attempt.paperId);
            const localPaper = paper ? !paper.imported : !attempt.sourcePaperId || attempt.sourcePaperId === attempt.paperId;
            const key = attempt.practice || localPaper ? '' : attempt.sourcePaperId || attempt.paperId;
            for (const question of attempt.questions) {
                result.push({question, attempt, sources: [sourceKey(key, question.sourceQuestionId || question.id, question.partId || '')]});
            }
        }
        return result;
    }

    function names(state) {
        // 封存且尚未作答的试卷不向标签栏暴露解法。
        const visible = [...state.questions, ...state.attempts.flatMap(attempt => attempt.questions)];
        return unique([...(state.tagCatalog || []), ...visible.flatMap(questionTags)]).sort((left, right) => left.localeCompare(right, 'zh'));
    }

    function validateName(name) {
        const value = name.trim().normalize('NFKC');
        if (!value || value.length > 120 || /[,，]/.test(value)) {
            throw Error('标签须为 1–120 个字符，且不含逗号');
        }
        return value;
    }

    function create(state, name) {
        const value = validateName(name);
        state.tagCatalog = unique([...(state.tagCatalog || []), value]);
        return value;
    }

    function targetQuestion(state, target) {
        if (target.kind === 'library') {
            return state.questions.find(question => question.id === target.id);
        }
        return state.attempts.find(attempt => attempt.id === target.attemptId).questions.find(question => question.id === target.questionId);
    }

    function set(state, target, tags, entries = references(state)) {
        const question = targetQuestion(state, target);
        const desired = unique(tags);
        const current = questionTags(question);
        const added = desired.filter(name => !current.includes(name));
        const removed = current.filter(name => !desired.includes(name));
        const roots = entries.filter(entry => entry.question === question || target.kind === 'library' && entry.root === question);
        const sources = new Set(roots.flatMap(entry => entry.sources));
        // 去重收录可能给同一题关联多个来源，标签沿这些来源同步。
        let previousSize;
        do {
            previousSize = sources.size;
            for (const entry of entries) {
                if (entry.sources.some(source => sources.has(source))) {
                    entry.sources.forEach(source => sources.add(source));
                }
            }
        } while (sources.size !== previousSize);
        const updatedAt = new Date().toISOString();
        for (const entry of entries) {
            if (!entry.sources.some(source => sources.has(source))) {
                continue;
            }
            entry.question.tags = unique([...unique(entry.question.tags || []).filter(name => !removed.includes(name)), ...added]);
            if (entry.root) {
                entry.root.updatedAt = updatedAt;
            }
        }
        for (const name of desired) {
            create(state, name);
        }
    }

    function batch(state, ids, tags, remove = false) {
        const entries = references(state);
        for (const id of ids) {
            const question = state.questions.find(item => item.id === id);
            const current = questionTags(question);
            const desired = remove ? current.filter(name => !tags.includes(name)) : unique([...current, ...tags]);
            set(state, {kind: 'library', id}, desired, entries);
        }
    }

    function replace(state, name, replacement) {
        const catalog = names(state);
        for (const {question} of references(state)) {
            question.tags = unique(unique(question.tags || []).flatMap(value => value === name ? replacement : [value]));
        }
        state.tagCatalog = unique(catalog.flatMap(value => value === name ? replacement : [value]));
        for (const preset of state.settings.savedFilters || []) {
            preset.tags = unique((preset.tags || []).flatMap(value => value === name ? replacement : [value]));
        }
    }

    function rename(state, name, replacement) {
        const value = validateName(replacement);
        replace(state, name, [value]);
        return value;
    }

    function matches(question, tags, mode = 'all') {
        if (!tags.length) {
            return true;
        }
        const assigned = questionTags(question);
        return mode === 'any' ? tags.some(name => assigned.includes(name)) : tags.every(name => assigned.includes(name));
    }

    function inherit(state, question) {
        const entries = references(state);
        for (const target of entries.filter(entry => entry.root === question)) {
            const related = entries.filter(entry => entry.sources.some(source => target.sources.includes(source)));
            target.question.tags = unique(related.flatMap(entry => entry.question.tags || []));
        }
    }

    function validate(state) {
        if (state.tagCatalog !== undefined && (!Array.isArray(state.tagCatalog) || state.tagCatalog.some(name => typeof name !== 'string' || validateName(name) !== name))) {
            throw Error('标签列表无效');
        }
    }

    return {questionTags, names, create, targetQuestion, set, batch, rename, remove: (state, name) => replace(state, name, []), matches, inherit, validate};
});
