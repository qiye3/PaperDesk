/* 练习和复盘共用记录，只有交卷前的辅助参与掌握情况判断。 */
(function (root) {
    const hints = ['思路', '方法', '关键步骤', '完整解析'];
    const actions = {first: '带我做第一步', check: '检查我的过程', knowledge: '相关知识点', ask: '自由提问', solution: '查看参考答案'};

    function allowed(attempt) {
        return attempt?.practice === true && attempt.stage === 'exam' && !Number.isFinite(attempt.pausedAt)
            && !attempt.strict && !Number.isFinite(attempt.deadline)
            && (!attempt.training || attempt.training.kind === 'variant');
    }

    function stats(rows) {
        const used = rows.filter(row => !row.review);
        const highest = Math.max(0, ...used.map(row => row.level || 0));
        const checks = used.filter(row => row.kind === 'check').length;
        const count = used.filter(row => row.kind === 'hint' || row.kind === 'first').length;
        return {highest, checks, count, used: used.length};
    }

    function summary(attempt, index) {
        const rows = attempt.tutoring?.[index] || [];
        const {highest, checks, count, used} = stats(rows);
        const question = attempt.questions[index];
        const grade = attempt.questionGrades?.[question.id]?.score;
        if (!used && !attempt.tutorTracked) return '';
        let label = used ? '借助辅导' : '未使用辅导';
        if (highest === 4) label = '查看过解析，待独立验证';
        else if (Number.isFinite(grade) && grade === question.score && grade > 0) {
            label = [used ? '辅助完成' : '独立完成', '基本掌握', '方法需要巩固', '依赖关键步骤'][highest];
        }
        return label + ' · 提示 ' + count + ' 次 · 最高 ' + highest + ' 级 · 过程检查 ' + checks + ' 次';
    }

    const api = {hints, actions, allowed, summary, stats};
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PaperdeskTutor = api;
})(globalThis);
