/* 订正独立于考试快照保存；题库按来源关联同一份内容，删除作答也不删除笔记。 */
(function (root, factory) {
    const api = factory(typeof module === 'object' && module.exports ? require('./solutions.js') : root.PaperdeskSolutions);
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PaperdeskCorrections = api;
    }
})(globalThis, solutions => {
    function identity(attemptId, questionId) {
        return 'correction:' + JSON.stringify([attemptId, questionId]);
    }

    function source(state, attempt, question) {
        const parentId = question.sourceQuestionId || question.id;
        const paper = state.papers.find(item => item.id === attempt.paperId);
        const localPaper = paper ? !paper.imported : !attempt.sourcePaperId || attempt.sourcePaperId === attempt.paperId;
        const fromLibrary = attempt.practice || localPaper;
        const libraryQuestion = fromLibrary && state.questions.find(item => item.id === parentId);
        return {
            id: identity(attempt.id, question.id),
            attemptId: attempt.id,
            questionId: question.id,
            sourceQuestionId: parentId,
            libraryQuestionId: libraryQuestion?.id || '',
            partId: question.partId || '',
            paperKey: attempt.sourcePaperId || attempt.paperId || '',
            title: attempt.title,
            date: attempt.date || '',
            number: question.number || String(attempt.questions.indexOf(question) + 1),
        };
    }

    function get(state, attemptId, questionId) {
        return (state.corrections || []).find(record => record.id === identity(attemptId, questionId));
    }

    function save(state, metadata, content, completed, updatedAt = new Date().toISOString()) {
        state.corrections ??= [];
        let record = state.corrections.find(item => item.id === metadata.id);
        if (!record) {
            record = {...metadata};
            state.corrections.push(record);
        }
        Object.assign(record, {content, completed, updatedAt});
        return record;
    }

    function matchesQuestion(record, question) {
        const partIds = new Set((question.subquestions || []).map(part => part.id));
        if (record.libraryQuestionId === question.id) {
            return !question.subquestions?.length || !record.partId || partIds.has(record.partId);
        }
        return (question.paperOrigins || []).some(origin => {
            const sameQuestion = origin.paperKey === record.paperKey && origin.questionId === record.sourceQuestionId;
            const samePart = (origin.partId || '') === record.partId || (!origin.partId && partIds.has(record.partId));
            return sameQuestion && samePart;
        });
    }

    function forQuestion(state, question) {
        return (state.corrections || []).filter(record => {
            if (!record.content && !record.completed && !record.manual) {
                return false;
            }
            return matchesQuestion(record, question);
        }).sort((left, right) => right.date.localeCompare(left.date) || left.number.localeCompare(right.number, undefined, {numeric: true}));
    }

    function forAttempt(state, attemptId) {
        return (state.corrections || []).filter(record => record.attemptId === attemptId);
    }

    function withAttempt(state, attempt) {
        return {...solutions.archived(state, attempt), corrections: forAttempt(state, attempt.id)};
    }

    function noteMarkdown(state, question) {
        const blocks = forQuestion(state, question).map(record => {
            const title = record.manual
                ? `${record.title} · ${record.date}`
                : `考试订正 · ${record.title} · ${record.date} · 第 ${record.number} 题`;
            return `## ${title}\n\n${record.completed ? '已完成订正' : '订正中'}\n\n${record.content}`;
        });
        return [question.note || '', ...blocks].filter(Boolean).join('\n\n');
    }

    function exportQuestion(state, question) {
        return {...question, note: noteMarkdown(state, question)};
    }

    function validate(state) {
        if (state.corrections === undefined) {
            return;
        }
        if (!Array.isArray(state.corrections)) {
            throw Error('订正记录须为数组');
        }
        const ids = new Set();
        const fields = ['attemptId', 'questionId', 'sourceQuestionId', 'libraryQuestionId', 'partId', 'paperKey', 'title', 'date', 'number', 'content', 'updatedAt'];
        for (const record of state.corrections) {
            if (!record || fields.some(field => typeof record[field] !== 'string') || typeof record.completed !== 'boolean') {
                throw Error('订正记录结构不完整');
            }
            if (record.id !== identity(record.attemptId, record.questionId) || ids.has(record.id)) {
                throw Error('订正记录编号无效或重复');
            }
            ids.add(record.id);
        }
    }

    return {identity, source, get, save, matchesQuestion, forQuestion, forAttempt, withAttempt, noteMarkdown, exportQuestion, validate};
});
