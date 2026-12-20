// 按当前有效成绩计算，人工改分或撤销评分后不保留旧的 AI 归因。
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PaperdeskDiagnosis = api;
    }
})(globalThis, () => {
    const causes = ['知识理解', '计算错误', '审题偏差', '时间分配', '步骤不完整', '解题思路', '未作答', '待确认'];

    // 空白只描述正式提交的状态，不能据此推测时间不够或知识缺漏。
    function fromGrade(attempt, index, row) {
        if (!Number.isFinite(row.score) || row.score >= attempt.questions[index].score) {
            return;
        }
        const mode = attempt.modes?.[index];
        const images = attempt.attachments?.[index]?.length;
        const text = mode !== 'paper' && attempt.answers?.[index]?.trim();
        const blank = mode === 'electronic' && !images && !text;
        const evidence = typeof row.evidence === 'string' ? row.evidence.trim() : '';
        const advice = typeof row.advice === 'string' ? row.advice.trim() : '';
        if (blank) {
            return {cause: '未作答', evidence: '正式电子答案为空。', advice: row.cause === '未作答' ? advice : ''};
        }
        if (!text && !images) {
            return {cause: '待确认', evidence: '缺少可核实的正式作答。', advice: ''};
        }
        const valid = evidence && causes.includes(row.cause) && !(text && row.cause === '未作答');
        return {cause: valid ? row.cause : '待确认', evidence: evidence || row.comment?.trim() || '', advice};
    }

    function timing(attempt, index) {
        const row = attempt.behavior?.rows?.[index];
        if (!row) {
            return null;
        }
        const seconds = value => Number.isFinite(value) ? Math.round(value * 10) / 10 : null;
        return {
            firstAt: seconds(row.firstAt), firstStay: seconds(row.firstStay), seconds: seconds(row.seconds),
            returns: row.returns, skipAfter: seconds(row.skipAfter),
            firstInput: seconds(row.firstInput), lastEdit: seconds(row.lastEdit),
        };
    }

    function analyze(attempt, override = () => null) {
        const elapsed = attempt.elapsed;
        const boundary = attempt.minutes * 60 * 0.8;
        const phases = [Math.min(elapsed, boundary), Math.max(0, elapsed - boundary)].map(seconds =>
            ({seconds, answers: 0, graded: 0, correct: 0}));
        const groups = new Map();
        const rows = attempt.questions.map((question, index) => {
            const recorded = attempt.times?.[index];
            const visit = attempt.behavior?.rows ? attempt.behavior.rows[index]
                : recorded > 0 ? {seconds: recorded} : null;
            const grade = attempt.questionGrades?.[question.id];
            const scored = Number.isFinite(grade?.score);
            const electronic = attempt.modes[index] === 'electronic';
            const answered = Boolean(attempt.answers[index]?.trim());
            if (electronic && answered && Number.isFinite(visit?.firstInput)) {
                const phase = phases[Number(visit.firstInput >= boundary)];
                phase.answers++;
                if (scored) {
                    phase.graded++;
                    if (grade.score === question.score) {
                        phase.correct++;
                    }
                }
            }
            const loss = scored ? question.score - grade.score : null;
            if (loss > 0) {
                const manual = override(question.id);
                const diagnosis = manual || grade.diagnosis;
                const cause = manual?.cause || (causes.includes(diagnosis?.cause) ? diagnosis.cause : '待确认');
                const group = groups.get(cause) || {cause, loss: 0, items: []};
                group.loss += loss;
                group.items.push({index, loss, evidence: diagnosis?.evidence, advice: diagnosis?.advice});
                groups.set(cause, group);
            }
            const over = question.minutes > 0 && visit?.seconds > question.minutes * 60;
            let status = '已作答';
            if (!electronic) {
                status = attempt.attachments[index]?.length ? '含附件' : '纸笔待核';
                if (attempt.modes[index] === 'mixed' && answered && !attempt.attachments[index]?.length) {
                    status = '混合作答';
                }
            } else if (!answered) {
                if (!attempt.behavior?.rows) {
                    status = '空白';
                } else if (!visit) {
                    status = '未切到';
                } else if (visit.firstInput != null) {
                    status = '已清空';
                } else {
                    status = visit.drafted ? '仅写草稿' : '未录入';
                }
            }
            return {index, visit, status, over, loss};
        });
        return {phases, rows, groups: [...groups.values()].sort((a, b) => b.loss - a.loss)};
    }

    return {causes, fromGrade, timing, analyze};
});
