/* 历史作答按独立作答项评分；空分数表示待批，零分表示已批。 */
(function (root, factory) {
    const diagnosis = typeof module === 'object' && module.exports ? require('./diagnosis.js') : root.PaperdeskDiagnosis;
    const learning = typeof module === 'object' && module.exports ? require('./learning.js') : root.PaperdeskLearning;
    const api = factory(diagnosis, learning);
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PaperdeskGrading = api;
    }
})(globalThis, (diagnosis, learning) => {
    const outcomeLabels = {correct: '对', partial: '半对', incorrect: '错', pending: '待批'};

    function outcome(score, maximum) {
        if (!Number.isFinite(score) || score < 0 || score > maximum) {
            return 'pending';
        }
        if (score === maximum) {
            return 'correct';
        }
        return score === 0 ? 'incorrect' : 'partial';
    }

    function summary(attempt) {
        const count = attempt.questions.length;
        const total = attempt.questions.reduce((sum, question) => sum + question.score, 0);
        const legacy = attempt.legacyGrade || (attempt.questionGrades === undefined ? attempt.grade : null);
        let score = 0;
        let gradedCount = 0;
        const outcomes = {correct: 0, partial: 0, incorrect: 0, pending: 0};
        for (const question of attempt.questions) {
            const grade = attempt.questionGrades?.[question.id];
            outcomes[outcome(grade?.score, question.score)]++;
            if (Number.isFinite(grade?.score)) {
                score += grade.score;
                gradedCount++;
            }
        }
        const complete = count > 0 && gradedCount === count;
        const legacyOnly = attempt.questionGrades === undefined && Number.isFinite(legacy?.score);
        return {
            score: legacyOnly ? legacy.score : Math.round(score * 100) / 100,
            total,
            count,
            gradedCount,
            outcomes,
            complete: complete || legacyOnly,
            legacy,
            legacyOnly,
        };
    }

    function validateQuestionGrade(question, grade) {
        if (!grade || (grade.score !== null && (!Number.isFinite(grade.score) || grade.score < 0 || grade.score > question.score))) {
            throw Error('本题分数须在 0 到 ' + question.score + ' 之间');
        }
        if (typeof grade.comment !== 'string') {
            throw Error('批改意见须为 Markdown 文本');
        }
    }

    function validate(attempt) {
        if (attempt.questionGrades === undefined) {
            return;
        }
        if (!attempt.questionGrades || typeof attempt.questionGrades !== 'object' || Array.isArray(attempt.questionGrades)) {
            throw Error('逐题评分结构无效');
        }
        for (const [id, grade] of Object.entries(attempt.questionGrades)) {
            const question = attempt.questions.find(item => item.id === id);
            if (!question) {
                throw Error('逐题评分引用了不存在的题目');
            }
            validateQuestionGrade(question, grade);
            if (grade.learning) {
                learning.forAnswer(grade.learning, attempt, attempt.questions.indexOf(question), grade.score);
            }
        }
        const result = summary(attempt);
        if (attempt.grade && (!result.complete || attempt.grade.score !== result.score || attempt.grade.total !== result.total)) {
            throw Error('总分与逐题评分不一致');
        }
    }

    function initializeGrades(attempt) {
        if (attempt.questionGrades === undefined) {
            // 旧版总分无法反推逐题得分，单独保留，不能平均分配到各题。
            if (attempt.grade) {
                attempt.legacyGrade = {...attempt.grade};
            }
            attempt.questionGrades = {};
        }
    }

    function updateTotal(attempt) {
        const result = summary(attempt);
        if (result.complete) {
            attempt.grade = {score: result.score, total: result.total, gradedAt: new Date().toISOString()};
        } else {
            delete attempt.grade;
        }
    }

    // 只归档被替换的诊断，统计入口仅读取 questionGrades 中的当前版本。
    function archiveLearning(attempt, questionId) {
        const previous = attempt.questionGrades[questionId];
        if (!previous?.learning) {
            return;
        }
        attempt.learningHistory ??= [];
        attempt.learningHistory.push({
            questionId, score: previous.score, gradedAt: previous.gradedAt,
            replacedAt: new Date().toISOString(), learning: previous.learning,
        });
    }

    function setQuestionGrade(attempt, questionId, score, comment, source) {
        const question = attempt.questions.find(item => item.id === questionId);
        if (!question) {
            throw Error('找不到要批改的题目');
        }
        const grade = {score, comment, gradedAt: new Date().toISOString()};
        validateQuestionGrade(question, grade);
        initializeGrades(attempt);
        // 只修改评语时沿用原有证据。改分后不能把旧的诊断计入新成绩。
        if (source?.score === score) {
            for (const key of ['diagnosis', 'learning', 'learningIssue']) {
                if (source[key]) grade[key] = source[key];
            }
        }
        if (grade.learning !== attempt.questionGrades[questionId]?.learning) {
            archiveLearning(attempt, questionId);
        }
        attempt.questionGrades = {...attempt.questionGrades, [questionId]: grade};
        updateTotal(attempt);
    }

    function clearQuestionGrade(attempt, questionId) {
        initializeGrades(attempt);
        archiveLearning(attempt, questionId);
        delete attempt.questionGrades[questionId];
        updateTotal(attempt);
    }

    function importReview(attempt, data) {
        if (data?.kind !== 'grading' || data.schema_version !== 1 || data.attempt_id !== attempt.id || !Array.isArray(data.grades) || !data.grades.length) {
            throw Error('批改文件须为本次作答的 grading JSON，包含 attempt_id 和 grades');
        }
        if (data.report !== undefined && typeof data.report !== 'string') {
            throw Error('整卷批改须为 Markdown 文本');
        }
        const seen = new Set();
        const updates = data.grades.map(row => {
            const question = attempt.questions.find(item => (item.sourceQuestionId || item.id) === row.question_id && (item.partId || '') === (row.part_id || ''));
            if (!question || seen.has(question.id)) {
                throw Error('批改题号不存在或重复：' + row.question_id + ' ' + (row.part_id || ''));
            }
            seen.add(question.id);
            const grade = {score: row.score, comment: row.comment ?? ''};
            validateQuestionGrade(question, grade);
            if (row.cause !== undefined || row.evidence !== undefined || row.advice !== undefined) {
                if (!diagnosis.causes.includes(row.cause) || typeof row.evidence !== 'string' || !row.evidence.trim()
                    || (row.advice !== undefined && typeof row.advice !== 'string')) {
                    throw Error('请提供有效的失分分类和具体扣分依据');
                }
                grade.diagnosis = diagnosis.fromGrade(attempt, attempt.questions.indexOf(question), row);
            }
            if (row.learning !== undefined) {
                grade.learning = learning.forAnswer(row.learning, attempt, attempt.questions.indexOf(question), row.score);
            }
            return {questionId: question.id, ...grade};
        });
        for (const update of updates) {
            setQuestionGrade(attempt, update.questionId, update.score, update.comment);
            if (update.learning) {
                attempt.questionGrades[update.questionId].learning = update.learning;
            }
            if (update.diagnosis) {
                attempt.questionGrades[update.questionId].diagnosis = update.diagnosis;
            }
        }
        if (data.report !== undefined) {
            attempt.report = data.report;
        }
        return updates.map(update => update.questionId);
    }

    return {summary, outcome, outcomeLabels, validate, validateQuestionGrade, setQuestionGrade, clearQuestionGrade, importReview};
});
