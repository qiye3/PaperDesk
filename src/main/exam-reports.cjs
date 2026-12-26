const fs = require('node:fs');
const path = require('node:path');
const { atomicWrite } = require('./backup.cjs');
const { snapshots, analyze } = require('./exam-analysis.cjs');
const { collect } = require('../shared/exam-insights.js');

// 每次只分析一份卷，优先处理手动请求。工作区变化时只复用输入相同的报告。
function createExamReports({ service, directory, publish, run = analyze }) {
    const folder = path.join(directory, 'exam-reports-v1');
    const filename = (key) => path.join(folder, key + '.json');
    let version = null;
    let records = new Map();
    let job = null;
    let stopped = false;
    function load(key) {
        try {
            const saved = JSON.parse(fs.readFileSync(filename(key), 'utf8'));
            if (saved.key === key && saved.report?.plan?.sessions) return saved;
        } catch (error) {
            if (error.code !== 'ENOENT') console.warn('整卷分析缓存无法读取');
        }
        return null;
    }
    function refresh() {
        const state = service.get();
        if (stopped || !state || state.active) {
            job?.controller.abort();
            job = null;
            version = null;
            return null;
        }
        if (version !== service.getVersion()) {
            const next = new Map();
            for (const { attempt, key } of snapshots(state)) {
                const old = records.get(attempt.id);
                const record = old?.key === key ? old : { key, saved: load(key) };
                record.attempt = attempt;
                next.set(attempt.id, record);
            }
            records = next;
            version = service.getVersion();
        }
        if (
            job &&
            (records.get(job.record.attempt.id) !== job.record ||
                (!job.record.requested && state.settings?.autoExamReport === false))
        ) {
            job.controller.abort();
            job = null;
        }
        return state;
    }
    function previous(record, state) {
        const items = [...records.values()];
        for (const { attempt } of items.slice(items.indexOf(record) + 1)) {
            if (attempt.training?.kind !== record.attempt.training?.kind) continue;
            const { scores } = collect(attempt, state);
            if (scores.some((item) => item.score !== null)) return { title: attempt.title, date: attempt.date, scores };
        }
        return null;
    }
    function read(id) {
        const state = refresh();
        if (!state) return { phase: 'paused' };
        const record = records.get(id);
        if (!record) return { phase: 'incomplete' };
        let phase = state.settings?.autoExamReport === false ? 'off' : 'waiting';
        if (record.saved) phase = 'ready';
        if (record.failed) phase = 'failed';
        if (record.requested) phase = 'waiting';
        if (job?.record === record) phase = 'running';
        return { ...record.saved, phase, prior: previous(record, state) };
    }
    async function generate(state, token) {
        const { record, controller } = token;
        const { attempt, key } = record;
        try {
            const result = await run(state, attempt, controller.signal);
            // 生成时可能开启了考试，或用户对分数和主要错因作了更正。
            if (!refresh() || job !== token) return;
            const saved = { id: attempt.id, key, ...result };
            fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
            atomicWrite(filename(key), JSON.stringify(saved));
            record.saved = saved;
            record.failed = false;
        } catch (error) {
            if (job !== token || stopped) return;
            record.failed = true;
            console.warn('生成整卷分析失败', error.message);
        } finally {
            if (job === token && !stopped) {
                record.requested = false;
                job = null;
                publish(attempt.id);
            }
        }
    }
    function poll() {
        const state = refresh();
        if (!state || job || state.attempts.some((a) => a.aiGrading?.status === 'queued')) return;
        const items = [...records.values()];
        const record =
            items.find((r) => r.requested) ||
            (state.settings?.autoExamReport !== false && items.find((r) => !r.saved && !r.failed));
        if (!record) return;
        job = { record, controller: new AbortController() };
        publish(record.attempt.id);
        return generate(state, job);
    }
    function request(id) {
        if (!refresh()) return;
        const record = records.get(id);
        if (!record || job?.record === record) return;
        record.requested = true;
        record.failed = false;
        poll();
        if (job?.record !== record) publish(id);
    }
    function stop() {
        stopped = true;
        job?.controller.abort();
    }
    return { read, request, poll, stop };
}
module.exports = { createExamReports };
