const solutions = require('../shared/solutions.js');
const {preferences} = require('../shared/codex-settings.js');
const {grade} = require('./codex-grader.cjs');
const {validateResult, applyReview} = require('./grading-queue.cjs');

function selected(state, request) {
    if (state.active) throw Error('请先完成当前作答');
    const attempt = state.attempts.find(item => item.id === request.attemptId);
    if (attempt?.stage !== 'done' || !Number.isInteger(request.index)
        || attempt.questions[request.index]?.id !== request.questionId) {
        throw Error('作答已变化，请重新打开复盘');
    }
    if (attempt.aiGrading?.status === 'queued') throw Error('整卷批改中，请稍后再试');
    return attempt;
}

// 单独构建一题的阅卷输入，整卷报告、其他题目、辅导记录和草稿均不发送。
function createQuestionGrader(service, run = grade) {
    let job;
    async function suggest(request) {
        if (job) throw Error('已有题目正在批改');
        const state = service.get();
        const attempt = selected(state, request);
        const i = request.index;
        const item = {
            questions: [solutions.question(state, attempt, attempt.questions[i])],
            answers: [attempt.answers[i] || ''],
            modes: [attempt.modes?.[i] || 'electronic'],
            attachments: [attempt.attachments?.[i] || []],
            aiGrading: preferences(state),
        };
        if (item.modes[0] === 'paper' && !item.attachments[0].length) {
            throw Error('本题缺少纸笔附件，请人工确认');
        }
        const controller = new AbortController();
        job = controller;
        try {
            const result = await run(item, controller.signal, {single: true});
            controller.signal.throwIfAborted();
            selected(service.get(), request);
            validateResult(result, item);
            applyReview({}, item, result);
            return item.questionGrades[request.questionId];
        } finally {
            job = null;
        }
    }
    return {suggest, cancel: () => job?.abort()};
}

module.exports = {createQuestionGrader};
