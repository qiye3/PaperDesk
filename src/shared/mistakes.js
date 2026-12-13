/* 错因按独立作答记录；未分类错题从逐题评分派生，完成状态沿用对应订正。 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./corrections.js'), require('./grading.js'), require('./beijing-time.js'));
    } else {
        root.PaperdeskMistakes = factory(root.PaperdeskCorrections, root.PaperdeskGrading, root.PaperdeskTime);
    }
})(globalThis, (corrections, grading, time) => {
    const personal = [
        {id: 'cause-no-idea', name: '没有思路'},
        {id: 'cause-avoidance', name: '畏难跳过'},
    ];
    const inferred = new Map([
        ['知识理解', 'cause-understanding'], ['计算错误', 'cause-calculation'],
        ['审题偏差', 'cause-conditions'], ['时间分配', 'cause-timing'],
        ['步骤不完整', 'cause-incomplete'], ['解题思路', 'cause-modeling'],
    ]);
    const defaults = [
        {id: 'cause-understanding', name: '概念理解'},
        {id: 'cause-conditions', name: '条件遗漏'},
        {id: 'cause-modeling', name: '思路或建模'},
        {id: 'cause-calculation', name: '推导计算'},
        {id: 'cause-incomplete', name: '解答不完整'},
        {id: 'cause-timing', name: '时间分配'},
        ...personal,
    ];
    const identity = (attemptId, questionId) => 'mistake:' + JSON.stringify([attemptId, questionId]);
    function categories(state) {
        const list = state.mistakeCategories ?? defaults;
        if (!Array.isArray(list) || state.mistakeCategoriesV2 || list === defaults) {
            return list;
        }
        return [...list, ...personal.filter(extra => !list.some(item => item?.id === extra.id || item?.name === extra.name))];
    }

    function editableCategories(state) {
        if (!state.mistakeCategories || !state.mistakeCategoriesV2) {
            state.mistakeCategories = structuredClone(categories(state));
            state.mistakeCategoriesV2 = true;
        }
    }

    // 手动保存优先，包括主动选为未分类的记录。多选时只把失分计入首个分类。
    function overrides(state) {
        const names = new Map(categories(state).map(category => [category.id, category.name]));
        // 默认分类沿用诊断中的名称，避免一次人工确认把同类失分拆成两行。
        for (const [cause, id] of inferred) {
            if (names.get(id) === defaults.find(item => item.id === id)?.name) {
                names.set(id, cause);
            }
        }
        return new Map((state.mistakes || []).filter(item => item.kind === 'attempt')
            .map(item => [item.id, {cause: names.get(item.categoryIds[0]) || '待确认', evidence: item.note || '手动分类'}]));
    }
    const correctionId = record => corrections.identity(record.attemptId, record.questionId);

    function attemptSource(state, attempt, question) {
        return {
            ...corrections.source(state, attempt, question),
            id: identity(attempt.id, question.id),
            kind: 'attempt',
            questionTitle: question.title,
            categoryIds: [],
            note: '',
            createdAt: attempt.finishTime || new Date(attempt.start || 0).toISOString(),
        };
    }

    function entries(state) {
        const saved = new Map((state.mistakes || []).map(record => [record.id, record]));
        const completed = new Set((state.corrections || []).filter(record => record.completed).map(record => record.id));
        const questions = new Map([...state.questions, ...(state.trash || [])].map(question => [question.id, question]));
        const results = [];
        const valid = new Set(categories(state).map(item => item.id));
        for (const attempt of state.attempts) {
            attempt.questions.forEach((question, index) => {
                const id = identity(attempt.id, question.id);
                const record = saved.get(id);
                const outcome = grading.outcome(attempt.questionGrades?.[question.id]?.score, question.score);
                if (!record && outcome !== 'incorrect' && outcome !== 'partial') {
                    return;
                }
                const metadata = record || attemptSource(state, attempt, question);
                const diagnosis = attempt.questionGrades?.[question.id]?.diagnosis;
                const suggested = inferred.get(diagnosis?.cause);
                if (!record && valid.has(suggested)) {
                    metadata.categoryIds = [suggested];
                    metadata.automatic = true;
                }
                results.push({...metadata, question, attempt, index, completed: completed.has(correctionId(metadata))});
            });
        }
        for (const record of state.mistakes || []) {
            if (record.kind === 'manual') {
                results.push({...record, question: questions.get(record.libraryQuestionId), attempt: null, completed: completed.has(correctionId(record))});
            }
        }
        return results.sort((left, right) => right.date.localeCompare(left.date) || right.createdAt.localeCompare(left.createdAt));
    }

    function forQuestion(state, question, records = entries(state)) {
        return records.filter(record => corrections.matchesQuestion(record, question));
    }

    function validateSelection(state, categoryIds) {
        const existing = new Set(categories(state).map(category => category.id));
        if (categoryIds.some(id => !existing.has(id))) {
            throw Error('错因分类已变化，请重新选择');
        }
        return [...new Set(categoryIds)];
    }

    function manualSource(question, id, now) {
        return {
            id,
            kind: 'manual',
            attemptId: 'manual:' + id,
            questionId: question.id,
            sourceQuestionId: question.id,
            libraryQuestionId: question.id,
            partId: '',
            paperKey: '',
            title: '阅读订正',
            questionTitle: question.title,
            date: time.date(now),
            number: '',
            createdAt: now,
        };
    }

    function syncManualCorrection(state, record, now) {
        const taxonomy = new Map(categories(state).map(category => [category.id, category.name]));
        const label = record.note.slice(0, 30) || record.categoryIds.map(id => taxonomy.get(id)).join('、') || record.questionTitle;
        const title = '阅读订正 · ' + label;
        const correction = corrections.get(state, record.attemptId, record.questionId);
        if (correction) {
            correction.title = title;
        } else {
            corrections.save(state, {...record, id: correctionId(record), title, manual: true}, '', false, now);
        }
    }

    function save(state, target, categoryIds, note, uid, now = new Date().toISOString()) {
        const selected = validateSelection(state, categoryIds);
        editableCategories(state);
        state.mistakes ??= [];
        let record = state.mistakes.find(item => item.id === target.recordId);
        if (!record && target.kind === 'attempt') {
            const attempt = state.attempts.find(item => item.id === target.attemptId);
            const question = attempt.questions.find(item => item.id === target.questionId);
            const id = identity(attempt.id, question.id);
            record = state.mistakes.find(item => item.id === id);
            if (!record) {
                record = attemptSource(state, attempt, question);
                state.mistakes.push(record);
            }
        }
        if (!record) {
            const question = state.questions.find(item => item.id === target.questionId);
            record = manualSource(question, uid('M'), now);
            state.mistakes.push(record);
        }
        Object.assign(record, {categoryIds: selected, note: note.trim(), updatedAt: now});
        if (record.kind === 'manual') {
            syncManualCorrection(state, record, now);
        }
        return record;
    }

    function categoryName(state, value, currentId = null) {
        const name = value.trim().normalize('NFKC');
        if (!name || name.length > 120) {
            throw Error('请输入 1–120 个字符的分类名称');
        }
        if (categories(state).some(category => category.id !== currentId && category.name === name)) {
            throw Error('已有同名错因分类');
        }
        return name;
    }

    function addCategory(state, name, uid) {
        const value = categoryName(state, name);
        editableCategories(state);
        const category = {id: uid('cause'), name: value};
        state.mistakeCategories.push(category);
        return category;
    }

    function renameCategory(state, id, name) {
        const value = categoryName(state, name, id);
        editableCategories(state);
        state.mistakeCategories.find(category => category.id === id).name = value;
    }

    function removeCategory(state, id, destination = null) {
        if (destination === id || destination && !categories(state).some(category => category.id === destination)) {
            throw Error('请选择其他目标分类');
        }
        editableCategories(state);
        state.mistakeCategories = state.mistakeCategories.filter(category => category.id !== id);
        for (const record of state.mistakes || []) {
            record.categoryIds = [...new Set(record.categoryIds.flatMap(categoryId => {
                if (categoryId !== id) {
                    return [categoryId];
                }
                return destination ? [destination] : [];
            }))];
        }
    }

    function removeRecord(state, id) {
        const record = (state.mistakes || []).find(item => item.id === id);
        state.mistakes = (state.mistakes || []).filter(item => item.id !== id);
        if (record?.kind === 'manual') {
            const correction = corrections.get(state, record.attemptId, record.questionId);
            if (correction && !correction.content && !correction.completed) {
                state.corrections = state.corrections.filter(item => item.id !== correction.id);
            }
        }
    }

    function filter(records, conditions, taxonomy) {
        const names = new Map(taxonomy.map(category => [category.id, category.name]));
        const terms = (conditions.query || '').trim().normalize('NFKC').toLocaleLowerCase().split(/\s+/).filter(Boolean);
        return records.filter(record => {
            if (conditions.category === 'none' && record.categoryIds.length) {
                return false;
            }
            if (conditions.category && !['all', 'none'].includes(conditions.category) && !record.categoryIds.includes(conditions.category)) {
                return false;
            }
            if ((conditions.progress === 'pending' && record.completed) || (conditions.progress === 'completed' && !record.completed)) {
                return false;
            }
            let source = 'reading';
            if (record.attempt) {
                source = record.attempt.practice ? 'practice' : 'paper:' + record.attempt.paperId;
            }
            if (conditions.source && conditions.source !== 'all' && conditions.source !== source) {
                return false;
            }
            if ((conditions.from && record.date < conditions.from) || (conditions.to && record.date > conditions.to)) {
                return false;
            }
            const text = [record.question?.title || record.questionTitle, record.title, record.note, ...record.categoryIds.map(id => names.get(id))]
                .join(' ').normalize('NFKC').toLocaleLowerCase();
            return terms.every(term => text.includes(term));
        });
    }

    function validate(state) {
        const progress = state.settings?.reviewProgress;
        if (progress !== undefined && (!progress || typeof progress !== 'object' || Array.isArray(progress)
            || Object.values(progress).some(item => !Number.isInteger(item?.stage) || item.stage < 0 || item.stage > 5
                || typeof item.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)))) {
            throw Error('复习日期或进度无效');
        }
        const taxonomy = categories(state);
        if (!Array.isArray(taxonomy)) {
            throw Error('错因分类须为数组');
        }
        const ids = new Set();
        const names = new Set();
        for (const category of taxonomy) {
            if (!category || typeof category.id !== 'string' || !category.id || ids.has(category.id)
                || typeof category.name !== 'string' || !category.name.trim() || names.has(category.name)) {
                throw Error('错因分类编号或名称无效');
            }
            ids.add(category.id);
            names.add(category.name);
        }
        if (state.mistakes === undefined) {
            return;
        }
        if (!Array.isArray(state.mistakes)) {
            throw Error('错因记录须为数组');
        }
        const records = new Set();
        const fields = ['id', 'attemptId', 'questionId', 'sourceQuestionId', 'libraryQuestionId', 'partId', 'paperKey', 'title', 'questionTitle', 'date', 'createdAt', 'note'];
        for (const record of state.mistakes) {
            if (!record || fields.some(field => typeof record[field] !== 'string') || records.has(record.id)
                || !['attempt', 'manual'].includes(record.kind) || !Array.isArray(record.categoryIds) || record.categoryIds.some(id => !ids.has(id))) {
                throw Error('错因记录结构或分类无效');
            }
            if (record.kind === 'attempt' && record.id !== identity(record.attemptId, record.questionId)) {
                throw Error('错因记录的作答编号无效');
            }
            records.add(record.id);
        }
    }

    return {categories, overrides, identity, correctionId, entries, forQuestion, save, addCategory, renameCategory, removeCategory, removeRecord, filter, validate};
});
