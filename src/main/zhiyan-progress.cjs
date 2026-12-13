const mastery = require('../shared/mastery.js');

function lastOutcome(rows) {
    if (!rows.length) {
        return '未练习';
    }
    // 综合题按最近一场的全部小题判断，重练时仍取整题。
    const latest = rows.filter(row => row.a === rows[0].a);
    if (latest.some(row => row.scored && !row.correct)) {
        return '上次未满分';
    }
    if (latest.some(row => !row.scored)) {
        return '待评分';
    }
    return latest.some(row => row.help.used) ? '辅助满分' : '上次满分';
}

function progress(state, questions) {
    // 历史快照未必有关联。按当前题库 ID 追溯，不用标题猜测。
    const history = new Map(questions.map(question => [question.id, []]));
    const records = mastery.records(state, 0, '').filter(row => {
        const rows = history.get(row.q.sourceQuestionId || row.q.id);
        if (!rows || row.calc) {
            return false;
        }
        rows.push(row);
        return true;
    });
    const {status, reason, accuracy} = mastery.summarize(records);
    const items = questions.map(({id, title, folder, type}) => ({
        id, title, folder, type, outcome: lastOutcome(history.get(id))
    }));
    const tried = items.filter(item => item.outcome !== '未练习').length;
    return {
        questions: items,
        mastery: {status, reason, accuracy, tried, last: records[0]?.date},
        busy: Boolean(state.active)
    };
}

module.exports = {progress};
