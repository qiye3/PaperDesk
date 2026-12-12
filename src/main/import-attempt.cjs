/* 历史作答只追加归档快照；直接 JSON 和已有作答包共用校验及来源关联。 */
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const archive = require('./archive.cjs');
const protocol = require('../renderer/protocol.js');
const questions = require('../shared/question-model.js');
const grading = require('../shared/grading.js');
const corrections = require('../shared/corrections.js');
const coding = require('../shared/coding.js');

function fail(message, code = 'INVALID_ATTEMPT') {
    const error = new Error(message);
    error.code = code;
    throw error;
}

function attachmentMime(filename) {
    const extension = path.extname(filename).toLowerCase();
    const mime = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.pdf': 'application/pdf'}[extension];
    if (!mime) {
        fail('附件仅支持 PNG、JPEG、GIF、WebP 和 PDF');
    }
    return mime;
}

function fileResolver(base, files) {
    const cache = new Map();
    let total = 0;
    return filename => {
        if (cache.has(filename)) {
            return cache.get(filename);
        }
        let bytes;
        if (files) {
            if (!archive.validName(filename) || !files.has(filename)) {
                fail('作答包缺少附件或图片：' + filename);
            }
            bytes = files.get(filename);
        } else {
            let resolved = filename;
            if (base) {
                if (!archive.validName(filename)) {
                    fail('JSON 附件路径须在文件所在目录内');
                }
                const root = fs.realpathSync(base);
                resolved = fs.realpathSync(path.join(root, filename));
                if (!resolved.startsWith(root + path.sep)) {
                    fail('JSON 附件路径越出文件所在目录');
                }
            } else if (!path.isAbsolute(filename)) {
                fail('直接导入的附件 path 须为绝对路径');
            }
            if (fs.statSync(resolved).size > 10 * 1024 * 1024) {
                fail('单个附件或图片上限 10 MB');
            }
            bytes = fs.readFileSync(resolved);
        }
        total += bytes.length;
        if (bytes.length > 10 * 1024 * 1024 || total > 80 * 1024 * 1024) {
            fail('作答附件超出大小限制');
        }
        const data = 'data:' + attachmentMime(filename) + ';base64,' + bytes.toString('base64');
        cache.set(filename, data);
        return data;
    };
}

function hydrateMarkdown(text, read) {
    let fence = null;
    return text.split('\n').map(line => {
        const marker = line.match(/^\s*(`{3,}|~{3,})/);
        if (marker) {
            if (!fence) {
                fence = marker[1];
            } else if (marker[1][0] === fence[0] && marker[1].length >= fence.length) {
                fence = null;
            }
            return line;
        }
        if (fence) {
            return line;
        }
        return line.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (original, alt, uri) => {
            return uri.startsWith('data:image/') ? original : `![${alt}](${read(uri)})`;
        });
    }).join('\n');
}

function hydrate(value, read, files, field = '') {
    if (typeof value === 'string') {
        if (['path', 'name', 'id'].includes(field)) {
            return value;
        }
        let text = value;
        // 现有导出器会将所有内嵌图片 URI 换为 assets 文件名，代码字符串也须原样恢复。
        if (files) {
            text = text.replace(/assets\/[a-f0-9]{64}\.(?:png|jpg|gif|webp)/g, filename => files.has(filename) ? read(filename) : filename);
        }
        return ['stem', 'solution', 'explain', 'note', 'rubric', 'answers', 'drafts', 'comment', 'report', 'content'].includes(field)
            ? hydrateMarkdown(text, read) : text;
    }
    if (Array.isArray(value)) {
        return value.map(item => hydrate(item, read, files, field));
    }
    if (value && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, hydrate(item, read, files, key)]));
    }
    return value;
}

function readFile(filename) {
    if (!path.isAbsolute(filename) || fs.statSync(filename).size > 112 * 1024 * 1024) {
        fail('作答文件须为绝对路径，大小上限 112 MB');
    }
    const bytes = fs.readFileSync(filename);
    let files;
    let raw;
    if (/\.zip$/i.test(filename)) {
        files = archive.readZip(bytes);
        if (!files.has('submission.json')) {
            fail('作答 ZIP 缺少 submission.json');
        }
        raw = JSON.parse(files.get('submission.json').toString('utf8').replace(/^\uFEFF/, ''));
    } else if (/\.json$/i.test(filename)) {
        raw = JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, ''));
    } else {
        fail('历史作答支持 ZIP 和 JSON 文件');
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        fail('作答文件须包含 JSON 对象');
    }
    const read = fileResolver(path.dirname(filename), files);
    return {raw: hydrate(raw, read, files), read};
}

function resolvePaper(state, raw, reference) {
    const exact = reference && state.papers.find(paper => paper.id === reference);
    const candidates = exact ? [exact] : state.papers.filter(paper => reference
        ? paper.id === reference || paper.sourcePaperId === reference
        : paper.id === raw.paperId || Boolean(raw.sourcePaperId && paper.sourcePaperId === raw.sourcePaperId));
    if (candidates.length > 1) {
        fail('试卷关联不唯一，请指定本地 paper_id');
    }
    const paper = candidates[0];
    if (reference && !paper) {
        fail('指定的试卷不存在', 'NOT_FOUND');
    }
    if (paper && raw.sourcePaperId && raw.sourcePaperId !== (paper.sourcePaperId || paper.id)) {
        fail('作答的 sourcePaperId 与目标试卷不匹配', 'IDENTITY_MISMATCH');
    }
    return paper;
}

function snapshots(state, raw, paper, questionIds) {
    if (raw.questions && questionIds) {
        fail('questions 和 question_ids 请选择一种');
    }
    let items;
    const paperQuestions = paper && (paper.questions || paper.ids.map(id => {
        const question = state.questions.find(item => item.id === id);
        if (!question) {
            fail('试卷关联题目已不存在：' + id, 'NOT_FOUND');
        }
        return question;
    }));
    if (raw.questions) {
        if (!Array.isArray(raw.questions) || !raw.questions.length) {
            fail('questions 须为非空数组');
        }
        items = raw.questions.map((question, index) => {
            if (typeof question?.id !== 'string' || !question.id || question.subquestions?.length
                || question.sourceQuestionId !== undefined && typeof question.sourceQuestionId !== 'string'
                || question.partId !== undefined && typeof question.partId !== 'string') {
                fail('作答快照须有稳定 id，综合题请使用展开后的独立小问');
            }
            const normalized = questions.normalize(protocol.validateQuestion(question), () => 'unused');
            return {
                ...normalized,
                id: question.id,
                sourceQuestionId: question.sourceQuestionId || question.id,
                partId: question.partId || '',
                number: String(question.number || index + 1),
            };
        });
    } else {
        let selected;
        if (questionIds) {
            if (!questionIds.length || new Set(questionIds).size !== questionIds.length) {
                fail('question_ids 不能为空或重复');
            }
            const available = paper ? paperQuestions : state.questions;
            selected = questionIds.map(id => {
                const question = available.find(item => item.id === id);
                if (!question) {
                    fail('找不到关联题目：' + id, 'NOT_FOUND');
                }
                return question;
            });
        } else if (paper) {
            selected = paperQuestions;
        } else {
            fail('请提供 paper_id、question_ids 或完整 questions 快照');
        }
        items = protocol.expand(structuredClone(selected));
    }
    if (!items.length || items.length > 1000 || new Set(items.map(item => item.id)).size !== items.length) {
        fail('作答项数量无效或题号重复');
    }
    if (paper) {
        const identities = new Set(protocol.expand(paperQuestions).map(question => JSON.stringify([question.sourceQuestionId, question.partId || ''])));
        if (items.some(question => !identities.has(JSON.stringify([question.sourceQuestionId, question.partId || ''])))) {
            fail('作答题号或小问不属于目标试卷', 'IDENTITY_MISMATCH');
        }
    }
    return items;
}

function aligned(value, count, field, fallback, validate) {
    const result = value === undefined ? Array.from({length: count}, fallback) : structuredClone(value);
    if (!Array.isArray(result) || result.length !== count || result.some(item => !validate(item))) {
        fail(field + ' 须按作答项顺序提供，长度和内容必须有效');
    }
    return result;
}

function timeline(raw) {
    const date = raw.date;
    const day = new Date(date + 'T00:00:00Z');
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) {
        fail('date 须为有效的 YYYY-MM-DD 日期');
    }
    const start = raw.start ?? Date.parse(date + 'T12:00:00Z');
    const elapsed = raw.elapsed ?? 0;
    if (!Number.isFinite(start) || start < 0 || !Number.isFinite(elapsed) || elapsed < 0 || elapsed > 31536000) {
        fail('start 或 elapsed 无效；elapsed 的单位为秒');
    }
    const finishTime = raw.finishTime || new Date(start + elapsed * 1000).toISOString();
    if (!Number.isFinite(Date.parse(finishTime)) || Date.parse(finishTime) < start) {
        fail('finishTime 须为不早于开始时间的有效日期时间');
    }
    return {date, start, elapsed, finishTime};
}

function importAttachments(value, count, read) {
    return aligned(value, count, 'attachments', () => [], Array.isArray).map(files => files.map(file => {
        if (!file || typeof file.name !== 'string' || !file.name) {
            fail('附件须有 name');
        }
        const data = file.path ? read(file.path) : file.data;
        if (typeof data !== 'string' || !/^data:(?:image\/(?:png|jpeg|gif|webp)|application\/pdf);base64,[A-Za-z0-9+/]+={0,2}$/.test(data)
            || Buffer.byteLength(data.split(',')[1], 'base64') > 10 * 1024 * 1024) {
            fail('附件 data 无效或超过 10 MB');
        }
        return {name: file.name, data, time: file.time || '', rotation: Number(file.rotation) || 0};
    }));
}

function applyGrades(attempt) {
    grading.validate(attempt);
    if (attempt.questionGrades !== undefined) {
        const summary = grading.summary(attempt);
        if (summary.complete) {
            attempt.grade = {score: summary.score, total: summary.total, gradedAt: attempt.grade?.gradedAt || attempt.finishTime};
        } else {
            delete attempt.grade;
        }
    }
    for (const grade of [attempt.grade, attempt.legacyGrade].filter(Boolean)) {
        if (!Number.isFinite(grade.score) || !Number.isFinite(grade.total) || grade.score < 0 || grade.total < grade.score) {
            fail('历史总分结构无效');
        }
    }
}

function importCorrections(state, attempt, records) {
    if (records === undefined) {
        return 0;
    }
    if (!Array.isArray(records)) {
        fail('corrections 须为数组');
    }
    const seen = new Set();
    for (const record of records) {
        const question = record && attempt.questions.find(item => item.id === record.questionId);
        if (!question || seen.has(question.id) || record.attemptId && record.attemptId !== attempt.id
            || typeof record.content !== 'string' || typeof record.completed !== 'boolean') {
            fail('订正题号、作答编号或内容无效');
        }
        const metadata = corrections.source(state, attempt, question);
        if ((state.corrections || []).some(item => item.id === metadata.id)) {
            fail('订正记录编号已存在，不会覆盖', 'DUPLICATE');
        }
        corrections.save(state, metadata, record.content, record.completed, record.updatedAt || attempt.finishTime);
        seen.add(question.id);
    }
    return records.length;
}

function importAttempt(state, args) {
    const directRead = fileResolver();
    const loaded = args.path ? readFile(args.path) : {raw: hydrate(structuredClone(args.attempt), directRead), read: directRead};
    const raw = loaded.raw;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.stage !== undefined && raw.stage !== 'done') {
        fail('只能导入已完成的历史作答');
    }
    if (raw.kind !== undefined && raw.kind !== 'submission' || raw.schema_version !== undefined && ![1, 2].includes(raw.schema_version)) {
        fail('文件不是受支持的历史作答包');
    }
    const id = raw.id || 'A-' + randomUUID();
    if (typeof id !== 'string' || !id || id.length > 160) {
        fail('作答 id 须为 1–160 个字符');
    }
    if (state.attempts.some(item => item.id === id)) {
        fail('作答编号已存在，不会覆盖：' + id, 'DUPLICATE');
    }
    if (['paperId', 'sourcePaperId'].some(field => raw[field] != null && typeof raw[field] !== 'string')) {
        fail('paperId 和 sourcePaperId 须为字符串');
    }
    const paper = resolvePaper(state, raw, args.paper_id);
    const items = snapshots(state, raw, paper, args.question_ids);
    const count = items.length;
    const times = aligned(raw.times, count, 'times', () => 0, item => Number.isFinite(item) && item >= 0);
    if (raw.answers === undefined && raw.codeAnswers === undefined) {
        fail('请提供 answers，未作答项使用空字符串');
    }
    const defaultTitle = paper?.title || (count === 1 ? items[0].title : '导入练习');
    const attempt = {
        ...raw, ...timeline({...raw, elapsed: raw.elapsed ?? times.reduce((total, seconds) => total + seconds, 0)}), id,
        title: raw.title || defaultTitle,
        paperId: paper?.id || raw.paperId || '',
        sourcePaperId: paper?.sourcePaperId || raw.sourcePaperId || paper?.id || raw.paperId || '',
        practice: raw.practice ?? !(paper || raw.paperId || raw.sourcePaperId),
        stage: 'done', questions: items,
        answers: aligned(raw.answers, count, 'answers', () => '', item => typeof item === 'string'),
        drafts: aligned(raw.drafts, count, 'drafts', () => '', item => typeof item === 'string'),
        modes: aligned(raw.modes, count, 'modes', () => 'electronic', item => ['electronic', 'paper', 'mixed'].includes(item)),
        times,
        attachments: importAttachments(raw.attachments, count, loaded.read),
        events: raw.events || [], report: raw.report || '',
    };
    if (!Array.isArray(attempt.events) || attempt.events.some(event => typeof event?.type !== 'string' || typeof event.time !== 'string')
        || typeof attempt.title !== 'string' || typeof attempt.report !== 'string' || typeof attempt.practice !== 'boolean') {
        fail('作答标题、报告、模式或事件结构无效');
    }
    delete attempt.aiGrading;
    applyGrades(attempt);
    if (attempt.codeAnswers !== undefined) {
        coding.validateState({...state, attempts: [attempt], active: null});
        attempt.codeAnswers.forEach((answer, index) => {
            if (answer && raw.answers === undefined) {
                attempt.answers[index] = coding.markdown(answer);
            }
            if (answer && attempt.answers[index] && attempt.answers[index] !== coding.markdown(answer)) {
                fail('代码源文件与 answers 中的代码答案不一致');
            }
        });
    }
    if (raw.modes === undefined) {
        attempt.modes = attempt.attachments.map((files, index) => {
            if (!files.length) {
                return 'electronic';
            }
            return attempt.answers[index].trim() ? 'mixed' : 'paper';
        });
    }
    const correctionCount = importCorrections(state, attempt, raw.corrections);
    delete attempt.corrections;
    delete attempt.kind;
    delete attempt.schema_version;
    state.attempts.push(attempt);
    return {attempt_id: id, paper_id: attempt.paperId, imported: count,
        attachments: attempt.attachments.reduce((total, files) => total + files.length, 0),
        corrections: correctionCount, grading: grading.summary(attempt)};
}

module.exports = {importAttempt};
