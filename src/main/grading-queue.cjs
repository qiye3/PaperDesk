const grading = require('../shared/grading.js');
const {causes} = require('../shared/diagnosis.js');
const codex = require('./codex-grader.cjs');

function validateResult(result, attempt) {
    const count = attempt.questions.length;
    if (typeof result.report !== 'string' || !Array.isArray(result.grades) || result.grades.length !== count) {
        throw Error('AI 返回的题目数量或报告格式有误');
    }
    const seen = new Set();
    for (const row of result.grades) {
        const question = attempt.questions[row.index];
        if (!Number.isInteger(row.index) || !question || seen.has(row.index)) {
            throw Error('AI 返回的题号重复或超出范围');
        }
        grading.validateQuestionGrade(question, row);
        seen.add(row.index);
    }
}

function applyReview(state, attempt, result) {
    let manual = 0;
    for (const row of result.grades) {
        const question = attempt.questions[row.index];
        const draftKey = 'grading:' + attempt.id + ':' + question.id;
        if (attempt.questionGrades?.[question.id] || state.formDrafts?.[draftKey]) {
            manual++;
            continue;
        }
        const missing = attempt.modes[row.index] === 'paper' && !attempt.attachments[row.index].length;
        const score = missing ? null : row.score;
        const comment = missing ? '未收到纸笔附件，请人工确认。' : row.comment;
        grading.setQuestionGrade(attempt, question.id, score, comment);
        if (Number.isFinite(score) && score < question.score) {
            const evidence = typeof row.evidence === 'string' ? row.evidence.trim() : '';
            const advice = typeof row.advice === 'string' ? row.advice.trim() : '';
            const answered = attempt.answers[row.index]?.trim() || attempt.attachments[row.index]?.length;
            const cause = answered && evidence && causes.includes(row.cause) ? row.cause : '待确认';
            attempt.questionGrades[question.id].diagnosis = {cause, evidence: answered ? evidence : '正式答案为空，原因待确认。', advice};
        }
    }
    if (!attempt.report && !manual) {
        attempt.report = result.report;
    }
    attempt.aiGrading.status = grading.summary(attempt).complete ? 'done' : 'partial';
    if (manual) {
        attempt.aiGrading.message = '已保留 ' + manual + ' 题的人工评分或草稿';
    }
}

// 队列保存在已归档作答中。运行时只取一个任务，结果等待空闲窗口再原子写回。
function createQueue({service, prepare, publish, progress, run = codex.grade}) {
    let job = null;
    let saving = false;
    let stopped = false;

    async function execute(current, attempt) {
        try {
            const result = await run(attempt, current.controller.signal);
            validateResult(result, attempt);
            current.result = result;
        } catch (error) {
            current.error = error.message || 'Codex 批改失败';
        }
    }

    async function poll() {
        if (stopped || saving) {
            return;
        }
        const state = service.get();
        if (!state || state.active) {
            return;
        }
        const pending = state.attempts.find(item => item.aiGrading?.status === 'queued');
        if (job && pending?.aiGrading.id !== job.id) {
            job.controller.abort();
            job = null;
        }
        if (!pending) {
            return;
        }
        if (!job) {
            job = {id: pending.aiGrading.id, controller: new AbortController()};
            progress(job.id);
            void execute(job, pending);
            return;
        }
        if (!job.result && !job.error) {
            return;
        }
        saving = true;
        try {
            try {
                await prepare();
            } catch {
                // 弹窗、输入法或未保存草稿占用界面时只延后写回，不重复请求模型。
                return;
            }
            if (stopped || service.get().active) {
                return;
            }
            const index = service.get().attempts.findIndex(item => item.aiGrading?.id === job.id && item.aiGrading.status === 'queued');
            if (index < 0) {
                return;
            }
            service.commitExternal(next => {
                const attempt = next.attempts[index];
                if (job.error) {
                    attempt.aiGrading.status = 'failed';
                    attempt.aiGrading.message = job.error;
                } else {
                    applyReview(next, attempt, job.result);
                }
            }, service.getVersion());
            job = null;
            publish(service.get().attempts[index]);
        } finally {
            saving = false;
        }
    }

    function stop() {
        stopped = true;
        job?.controller.abort();
    }

    return {poll, stop, running: () => job?.id};
}

module.exports = {createQueue, validateResult, applyReview};
