const mastery = require('../shared/mastery.js');
const model = require('../shared/profile-model.js');
const dictionary = require('../shared/learning-dictionary.js');
const insights = require('../shared/exam-insights.js');
const diagnosis = require('../shared/diagnosis.js');
const mistakes = require('../shared/mistakes.js');
const corrections = require('../shared/corrections.js');
const tags = require('../shared/tags.js');
const time = require('../shared/beijing-time.js');

const inFolder = (path, folder) => !folder || path === folder || path?.startsWith(folder + '/');
const rounded = value => Number(value.toFixed(1));

function profile(state, args) {
    const now = new Date();
    const today = time.date(now);
    const rows = mastery.records(state, args.days, args.folder, now);
    const {match, ...behavior} = mastery.profile(rows);
    const {data, age, obs, score, pair} = model(state, today);
    const selected = data.filter(row => inFolder(row.folder, args.folder)
        && (!args.days || age(row) < args.days)
        && (args.repeat === 'all' || row.repeat === (args.repeat === 'again')));
    const abilities = Object.entries(dictionary.abilities).map(([id, name]) => {
        const group = obs(selected, id);
        const trend = pair(group);
        return {id, name, n: group.length, score: group.length >= 5 ? rounded(score(group)) : null,
            trend: trend && {before: rounded(trend.before), after: rounded(trend.after), levels: trend.levels}};
    });
    const topics = mastery.topics(state, rows, args.folder, false).map(({rows, fresh, ...item}) =>
        ({...item, attempts: rows.length, fresh: fresh.length}));
    return {today, abilities, behavior, comparison: {count: match.count, free: match.free, timed: match.timed},
        summary: mastery.summarize(rows), topics};
}

function exam(state, attempt) {
    const result = insights.collect(attempt, state);
    const rows = result.rows.map(({index, number, name, q, g, cause, status, over, loss, visit, blank}) => {
        const timing = diagnosis.timing(attempt, index);
        const seconds = visit?.seconds ?? null;
        return {index, number, name, question_id: q.id, status, blank, seconds, timing,
            skipped: timing ? Number.isFinite(timing.skipAfter) : null,
            budget_seconds: q.minutes > 0 ? q.minutes * 60 : null,
            overtime: seconds == null || !(q.minutes > 0) ? null : over,
            score: g.score ?? null, total: q.score, loss, cause: loss > 0 ? cause : null};
    });
    const losses = result.groups.map(({name, items, loss}) => ({name, count: items.length, loss}));
    return {rows, losses, abilities: result.scores, phases: attempt.minutes > 0 ? result.phases : null};
}

function filters(state, args) {
    const today = time.date();
    const from = args.days ? time.addDays(today, 1 - args.days) : '';
    const library = new Map(state.questions.map(q => [q.id, q]));
    const target = library.get(args.question_id);
    const terms = args.query.toLowerCase().split(/\s+/).filter(Boolean);
    return (record, question) => {
        if (args.days && (!record.date || record.date < from || record.date > today)) return;
        if (args.attempt_id && args.attempt_id !== record.attemptId) return;
        if (args.question_id && args.question_id !== record.questionId &&
            !(target && corrections.matchesQuestion(record, target)) && args.question_id !== record.libraryQuestionId) return;
        if (args.status !== 'all' && Boolean(record.completed) !== (args.status === 'completed')) return;
        const q = question || library.get(record.libraryQuestionId);
        if (!inFolder(q?.folder, args.folder)) return;
        const topics = q ? tags.questionTags(q) : [];
        if (args.topic && !topics.includes(args.topic)) return;
        const name = q?.title || record.questionTitle || '';
        if (terms.length) {
            const text = [name, record.title, record.note, record.content, ...topics].join(' ').toLowerCase();
            if (!terms.every(term => text.includes(term))) return;
        }
        return {attempt_id: record.attemptId, question_id: record.questionId, library_question_id: record.libraryQuestionId,
            number: record.number, date: record.date, title: record.title, name, topics, completed: Boolean(record.completed)};
    };
}

function search(state, args) {
    const select = filters(state, args);
    const names = new Map(mistakes.categories(state).map(c => [c.id, c.name]));
    const overrides = mistakes.overrides(state);
    const entries = mistakes.entries(state);
    // 同一小题按不同场次计数，筛选未订正时仍能看到之前已订正的出错次数。
    const origin = r => JSON.stringify([r.libraryQuestionId ? '' : r.paperKey,
        r.libraryQuestionId || r.sourceQuestionId, r.partId || '']);
    const counts = new Map();
    for (const entry of entries) {
        const key = origin(entry);
        if (!counts.has(key)) counts.set(key, new Set());
        counts.get(key).add(entry.attemptId);
    }
    const result = [];
    for (const entry of entries) {
        const occurrences = counts.get(origin(entry)).size;
        if (occurrences < args.min_occurrences) continue;
        const categories = entry.categoryIds.map(id => names.get(id));
        const cause = overrides.get(entry.id)?.cause || entry.attempt?.questionGrades?.[entry.questionId]?.diagnosis?.cause
            || categories[0] || '待确认';
        if (args.cause && ![cause, ...entry.categoryIds, ...categories].includes(args.cause)) continue;
        const item = select(entry, entry.question);
        if (item) result.push({...item, occurrences, cause, categories, note: entry.note, kind: entry.kind});
    }
    return result;
}

function correctionHistory(state, args) {
    const select = filters(state, args);
    const saved = new Map((state.corrections || []).map(record => [record.id, record]));
    const result = [];
    function add(record, question) {
        const item = select(record, question);
        if (item) result.push({...item, id: record.id, manual: Boolean(record.manual),
            updated_at: record.updatedAt || null, content: record.content || ''});
    }
    for (const attempt of state.attempts) {
        for (const q of attempt.questions) {
            const id = corrections.identity(attempt.id, q.id);
            const record = saved.get(id);
            if (record || Number.isFinite(attempt.questionGrades?.[q.id]?.score)) {
                add(record || corrections.source(state, attempt, q), q);
                saved.delete(id);
            }
        }
    }
    // 阅读笔记和已删除作答留下的订正仍可查询。
    for (const record of saved.values()) add(record);
    return result.sort((a, b) => b.date.localeCompare(a.date) || (b.updated_at || '').localeCompare(a.updated_at || ''));
}

module.exports = {profile, exam, search, correctionHistory};
