const learningQueries = require('./learning-queries.cjs');
const solutions = require('../shared/solutions.js');
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {tools} = require('./catalog.cjs');
const protocol = require('../renderer/protocol.js');
const questions = require('../shared/question-model.js');
const papers = require('../renderer/paper-tools.js');
const library = require('../renderer/library-tools.js');
const grading = require('../shared/grading.js');
const corrections = require('../shared/corrections.js');
const tags = require('../shared/tags.js');
const submission = require('../shared/submission.js');
const drafts = require('../shared/form-drafts.js');
const sections = require('../shared/sections.js');
const timing = require('../shared/exam-timing.js');
const snippets = require('../renderer/editor-tools.js');
const defaultSnippets = require('../renderer/latex-suite-snippets.js');
const archive = require('../main/archive.cjs');
const {encodeBackup, pruneBackups} = require('../main/backup.cjs');
const {importAttempt} = require('../main/import-attempt.cjs');
const folderOrder = require('../shared/folder-order.js');

function fail(code, message) {
    const error = new Error(message);
    error.code = code;
    throw error;
}

const uid = prefix => prefix + '-' + randomUUID();
const timestamp = () => new Date().toISOString();
const {date} = require('../shared/beijing-time.js');
const binaryPattern = () => /data:(image\/(?:png|jpeg|gif|webp)|application\/pdf);base64,([A-Za-z0-9+/=]+)/g;

function find(items, id, label) {
    const item = items.find(value => value.id === id);
    if (!item) {
        fail('NOT_FOUND', label + '不存在：' + id);
    }
    return item;
}

function paginate(items, {offset = 0, limit = 30}) {
    return {total: items.length, offset, limit, items: items.slice(offset, offset + limit)};
}

function studyAccess(state) {
    if (state.active && !state.active.practice) {
        fail('EXAM_IN_PROGRESS', '正式考试未结束，MCP 暂不读取学习内容或答案');
    }
}

function assetRecord(record, kind, id) {
    const assets = [];
    function visit(value) {
        if (typeof value === 'string') {
            return value.replace(binaryPattern(), (_source, mimeType, data) => {
                const uri = `paperdesk://image/${kind}/${encodeURIComponent(id)}/${assets.length}`;
                assets.push({uri, mimeType, data});
                return uri;
            });
        }
        if (Array.isArray(value)) {
            return value.map(visit);
        }
        if (value && typeof value === 'object') {
            return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, visit(item)]));
        }
        return value;
    }
    return {record: visit(record), assets};
}

function questionSummary(question) {
    const {id, title, folder, type, level, tags, score, minutes, fav, status, updatedAt} = question;
    return {id, title, folder, type, level, tags, score, minutes, fav, status, updatedAt, zhiyanPages: question.zhiyanPages};
}

function attemptSummary(attempt) {
    const result = grading.summary(attempt);
    return {
        id: attempt.id, title: attempt.title, paperId: attempt.paperId, sourcePaperId: attempt.sourcePaperId,
        date: attempt.date, start: attempt.start, practice: Boolean(attempt.practice), elapsed: attempt.elapsed,
        question_count: attempt.questions.length, progress: result.complete ? 'graded' : 'pending',
        score: result.score, total: result.total, graded_count: result.gradedCount,
    };
}

function folderPath(value) {
    const parts = value.trim().split('/').map(part => part.trim());
    if (parts.some(part => !part || part === '.' || part === '..' || /[\x00-\x1f]/.test(part))) {
        fail('INVALID_ARGUMENT', '目录路径含空名称或无效名称');
    }
    return parts.join('/');
}

function addFolder(state, value) {
    const parts = folderPath(value).split('/');
    for (let index = 1; index <= parts.length; index++) {
        const parent = parts.slice(0, index).join('/');
        if (!state.folders.includes(parent)) {
            state.folders.push(parent);
        }
    }
}

function validateQuestion(raw) {
    const normalized = questions.normalize(protocol.validateQuestion(raw), uid);
    if (['单选题', '多选题'].includes(normalized.type) && normalized.options.length < 2) {
        fail('INVALID_ARGUMENT', '选择题至少需要两个选项');
    }
    for (const part of normalized.subquestions) {
        if (['单选题', '多选题'].includes(part.type) && part.options.length < 2) {
            fail('INVALID_ARGUMENT', '选择题小问至少需要两个选项');
        }
    }
    return normalized;
}

function updateQuestion(state, question, patch) {
    const changed = validateQuestion({...question, ...patch});
    changed.id = question.id;
    changed.folder = folderPath(changed.folder);
    state.questionVersions ??= {};
    library.snapshot(state.questionVersions, question);
    if (Object.hasOwn(patch, 'tags')) {
        tags.set(state, {kind: 'library', id: question.id}, changed.tags);
        changed.tags = question.tags;
        if (!Object.hasOwn(patch, 'subquestions')) {
            changed.subquestions = question.subquestions;
        }
    }
    Object.assign(question, changed, {updatedAt: timestamp()});
    addFolder(state, question.folder);
    if (Object.hasOwn(patch, 'note')) {
        delete state.formDrafts?.['note:' + question.id];
    }
    return questionSummary(question);
}

function importGrading(state, manifest) {
    const attempt = find(state.attempts, manifest.attempt_id, '作答');
    const ids = grading.importReview(attempt, manifest);
    for (const id of ids) {
        delete state.formDrafts?.[`grading:${attempt.id}:${id}`];
    }
    return {attempt_id: attempt.id, imported: ids.length, grading: grading.summary(attempt)};
}

function importSolution(state, attemptId, manifest) {
    const attempt = find(state.attempts, attemptId, '作答');
    const validated = protocol.readSolution([{name: 'solution.json', text: JSON.stringify(manifest)}]);
    if (validated.paper_id !== (attempt.sourcePaperId || attempt.paperId)) {
        fail('IDENTITY_MISMATCH', '题解包与所选作答的试卷编号不匹配');
    }
    const updates = validated.solutions.map(row => {
        const question = attempt.questions.find(item => (item.sourceQuestionId || item.id) === row.question_id && (item.partId || '') === (row.part_id || ''));
        if (!question) {
            fail('IDENTITY_MISMATCH', '题解题号或小问不存在：' + row.question_id);
        }
        return {question, row};
    });
    for (const {question, row} of updates) {
        for (const field of ['solution', 'explain', 'rubric']) {
            if (row[field] !== undefined) {
                question[field] = row[field];
            }
        }
    }
    return {attempt_id: attempt.id, imported: updates.length};
}

function packageEntries(filename, kind) {
    const file = path.resolve(filename);
    if (!path.isAbsolute(filename) || fs.statSync(file).size > 112 * 1024 * 1024) {
        fail('INVALID_FILE', '需要绝对路径，文件大小上限 112 MB');
    }
    const bytes = fs.readFileSync(file);
    if (/\.zip$/i.test(file)) {
        return [...archive.readZip(bytes)].map(([name, data]) => ({
            name,
            text: /\.(?:md|markdown|json|ya?ml|txt)$/i.test(name) ? data.toString('utf8') : null,
            data: /\.(?:png|jpe?g|gif|webp)$/i.test(name) ? `data:image/${/\.jpe?g$/i.test(name) ? 'jpeg' : name.split('.').pop().toLowerCase()};base64,${data.toString('base64')}` : null,
        }));
    }
    let content = bytes.toString('utf8').replace(/^\uFEFF/, '');
    if (/\.(?:md|markdown|txt)$/i.test(file)) {
        const question = protocol.parseMD(content);
        content = JSON.stringify(kind === 'exam' ? {title: path.basename(file), questions: [question]} : {kind: 'question_bank', questions: [question]});
    } else if (!/\.json$/i.test(file)) {
        fail('INVALID_FILE', '支持 ZIP、JSON 和 Markdown 文件');
    }
    const manifestNames = {exam: 'paper.json', question_bank: 'bank.json', solution: 'solution.json', grading: 'grading.json'};
    return [{name: manifestNames[kind], text: content}];
}

function importPackage(state, args) {
    if (args.kind === 'submission') {
        return importAttempt(state, args);
    }
    const entries = packageEntries(args.path, args.kind);
    if (args.kind === 'grading') {
        const entry = entries.find(item => item.name === 'grading.json');
        if (!entry?.text) {
            fail('INVALID_FILE', '缺少 grading.json');
        }
        const manifest = JSON.parse(entry.text);
        if (args.attempt_id && args.attempt_id !== manifest.attempt_id) {
            fail('IDENTITY_MISMATCH', '批改文件与指定的作答编号不匹配');
        }
        return importGrading(state, manifest);
    }
    if (args.kind === 'solution') {
        if (!args.attempt_id) {
            fail('INVALID_ARGUMENT', '导入题解须指定 attempt_id');
        }
        return importSolution(state, args.attempt_id, protocol.readSolution(entries));
    }
    if (args.kind === 'exam') {
        const manifest = protocol.readExam(entries);
        if (manifest.paper_id && state.papers.some(paper => paper.sourcePaperId === manifest.paper_id)) {
            fail('DUPLICATE', '相同 paper_id 的试卷已存在');
        }
        const items = manifest.questions.map(validateQuestion);
        const paper = {
            id: uid('P'), sourcePaperId: manifest.paper_id || '', title: String(manifest.title || '导入试卷'),
            desc: '外部导入', questions: items, ids: items.map(item => item.id), imported: true,
            minutes: Number(manifest.minutes || 120), sealed: args.sealed, strict: manifest.strict ?? state.settings.strict,
            sectionTiming: manifest.section_timing || manifest.sectionTiming || [], created: date(),
            questionOrder: manifest.question_order || 'fixed',
        };
        sections.plan(items, paper.sectionTiming, paper.minutes);
        if (args.topic_id !== undefined) {
            if (args.topic_id) {
                find(state.paperTopics, args.topic_id, '专题');
            }
            paper.topicId = args.topic_id;
        } else {
            papers.assignTopic(state, paper);
        }
        state.papers.unshift(paper);
        return {paper_id: paper.id, source_paper_id: paper.sourcePaperId, imported: items.length};
    }
    const items = protocol.readBank(entries).map(validateQuestion);
    const signatures = new Set(state.questions.map(papers.signature));
    const ids = new Set(state.questions.map(item => item.id));
    const imported = [];
    for (const item of items) {
        const signature = papers.signature(item);
        if (signatures.has(signature)) {
            continue;
        }
        if (ids.has(item.id)) {
            item.id = uid('Q');
        }
        item.createdAt = item.updatedAt = timestamp();
        state.questions.push(item);
        addFolder(state, item.folder);
        imported.push(item.id);
        ids.add(item.id);
        signatures.add(signature);
    }
    return {imported: imported.length, duplicates: items.length - imported.length, question_ids: imported};
}


function exportPackage(state, args, directory) {
    studyAccess(state);
    let bytes;
    if (args.kind === 'backup') {
        if (state.active) {
            fail('EXAM_IN_PROGRESS', '请先完成作答后备份');
        }
        bytes = encodeBackup(state);
    } else if (args.kind === 'question_bank') {
        const items = args.question_ids ? args.question_ids.map(id => find(state.questions, id, '题目')) : state.questions;
        bytes = archive.writeZip(archive.bankEntries(items.map(question => corrections.exportQuestion(state, question))));
    } else if (args.kind === 'exam') {
        const paper = find(state.papers, args.id, '试卷');
        if (paper.sealed) {
            fail('SEALED', '封存试卷不能导出');
        }
        bytes = archive.writeZip(archive.paperEntries(paper));
    } else {
        const attempt = corrections.withAttempt(state, find(state.attempts, args.id, '作答'));
        bytes = archive.writeZip(archive.submissionEntries(attempt, submission.markdown(attempt)));
    }
    const destination = args.kind === 'backup' ? 'backups' : 'exports';
    const basename = String(args.id || 'workspace').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);
    const filename = args.path || path.join(directory, destination, `${args.kind}-${basename}-${randomUUID().slice(0, 8)}.zip`);
    if (!path.isAbsolute(filename)) {
        fail('INVALID_ARGUMENT', '导出路径必须是绝对路径');
    }
    fs.mkdirSync(path.dirname(filename), {recursive: true});
    // 显式导出不覆盖已有文件，也不在普通 MCP 修改前生成备份。
    fs.writeFileSync(filename, bytes, {flag: 'wx', mode: 0o600});
    if (args.kind === 'backup' && !args.path) {
        pruneBackups(path.dirname(filename));
    }
    return {path: filename, bytes: bytes.length, kind: args.kind};
}

function folderChange(state, from, to, deleted = false) {
    const matches = value => value === from || value?.startsWith(from + '/');
    const remap = value => matches(value) ? (deleted ? to : to + value.slice(from.length)) : value;
    if (!state.folders.includes(from) && !state.folders.some(value => matches(value))) {
        fail('NOT_FOUND', '目录不存在：' + from);
    }
    if (!deleted && (to === from || to.startsWith(from + '/'))) {
        fail('INVALID_ARGUMENT', '不能将目录移入自身或子目录');
    }
    if (!deleted && state.folders.some(value => !matches(value) && value === to)) {
        fail('DUPLICATE', '目标目录已存在');
    }
    state.folders = [...new Set(state.folders.filter(value => !deleted || !matches(value)).map(remap))];
    folderOrder.remap(state, from, to, deleted);
    addFolder(state, to);
    for (const question of state.questions) {
        question.folder = remap(question.folder);
    }
    for (const filter of state.settings.savedFilters || []) {
        filter.folder = remap(filter.folder);
    }
    if (state.settings.lastQuestionFolder) {
        state.settings.lastQuestionFolder = remap(state.settings.lastQuestionFolder);
    }
    if (state.settings.dailyQuestion) {
        state.settings.dailyQuestion.folder = remap(state.settings.dailyQuestion.folder);
    }
    state.formDrafts = drafts.remapFolders(state.formDrafts || {}, {from, to, deleted});
    return {folder_change: {from, to, deleted}};
}

function buildHandlers(directory) {
    return {
        workspace_status: state => ({
            counts: Object.fromEntries(['questions', 'papers', 'attempts', 'folders'].map(key => [key, state[key].length])),
            active: state.active ? {id: state.active.id, title: state.active.title, stage: state.active.stage, practice: Boolean(state.active.practice), paused: timing.isPaused(state.active)} : null,
        }),
        search_questions: (state, args) => {
            studyAccess(state);
            let items = args.trashed ? (state.trash || []).map(item => ({...item, deletedAt: undefined})) : state.questions;
            if (args.query && state.corrections?.length) {
                items = items.map(question => corrections.exportQuestion(state, question));
            }
            return paginate(library.filter(items, args, state.attempts).map(questionSummary), args);
        },
        get_question: (state, args) => {
            studyAccess(state);
            const question = find(state.questions, args.question_id, '题目');
            const {record, assets} = assetRecord({...question, corrections: corrections.forQuestion(state, question)}, 'questions', question.id);
            return {question: record, images: assets.map(({uri, mimeType}) => ({uri, mimeType}))};
        },
        question_history: (state, args) => {
            studyAccess(state);
            const question = find(state.questions, args.question_id, '题目');
            const records = papers.questionHistory(state, question).map(({attempt, indices}) => ({
                ...attemptSummary(attempt), question_indices: indices,
                grades: indices.map(index => ({index, question_id: attempt.questions[index].id, score: attempt.questionGrades?.[attempt.questions[index].id]?.score ?? null, maximum: attempt.questions[index].score})),
            }));
            return paginate(records, args);
        },
        create_question: (state, args) => {
            const question = validateQuestion(args.question);
            question.folder = folderPath(question.folder);
            question.createdAt = question.updatedAt = timestamp();
            state.questions.push(question);
            addFolder(state, question.folder);
            return {question: questionSummary(question)};
        },
        update_question: (state, args) => ({question: updateQuestion(state, find(state.questions, args.question_id, '题目'), args.patch)}),
        batch_update_questions: (state, args) => ({questions: [...new Set(args.question_ids)].map(id => updateQuestion(state, find(state.questions, id, '题目'), args.patch))}),
        trash_questions: (state, args) => {
            const items = [...new Set(args.question_ids)].map(id => find(state.questions, id, '题目'));
            const ids = new Set(items.map(item => item.id));
            state.trash ??= [];
            state.trash.push(...items.map(item => ({...item, deletedAt: timestamp()})));
            state.questions = state.questions.filter(item => !ids.has(item.id));
            return {trashed: items.length};
        },
        restore_questions: (state, args) => {
            const items = [...new Set(args.question_ids)].map(id => find(state.trash || [], id, '回收站题目'));
            for (const item of items) {
                if (state.questions.some(question => question.id === item.id)) {
                    fail('DUPLICATE', '题库中已有相同 ID：' + item.id);
                }
                delete item.deletedAt;
                state.questions.push(item);
                addFolder(state, item.folder);
            }
            const ids = new Set(items.map(item => item.id));
            state.trash = state.trash.filter(item => !ids.has(item.id));
            return {restored: items.length};
        },
        question_versions: (state, args) => {
            studyAccess(state);
            find(state.questions, args.question_id, '题目');
            return paginate((state.questionVersions?.[args.question_id] || []).map((item, index) => ({index, time: item.time, title: item.question.title})).reverse(), args);
        },
        restore_question_version: (state, args) => {
            const question = find(state.questions, args.question_id, '题目');
            const version = state.questionVersions?.[args.question_id]?.[args.version_index];
            if (!version) {
                fail('NOT_FOUND', '题目版本不存在');
            }
            const snapshot = structuredClone(version.question);
            return {question: updateQuestion(state, question, snapshot)};
        },
        list_folders: state => ({folders: state.folders.map(name => ({path: name, count: state.questions.filter(item => item.folder === name || item.folder.startsWith(name + '/')).length}))}),
        create_folder: (state, args) => {
            addFolder(state, args.path);
            return {path: folderPath(args.path)};
        },
        move_folder: (state, args) => folderChange(state, folderPath(args.from), folderPath(args.to)),
        delete_folder: (state, args) => folderChange(state, folderPath(args.path), '待整理', true),
        list_topics: state => ({topics: (state.paperTopics || []).map(topic => ({...topic, path: papers.topicPath(state.paperTopics, topic.id), count: state.papers.filter(paper => papers.containsTopic(state.paperTopics, topic.id, paper.topicId)).length}))}),
        create_topic: (state, args) => {
            if (args.parent_id) {
                find(state.paperTopics, args.parent_id, '父专题');
            }
            const topic = {id: uid('T'), name: papers.validateTopicName(state.paperTopics, args.name, args.parent_id), parentId: args.parent_id};
            state.paperTopics.push(topic);
            return {topic};
        },
        update_topic: (state, args) => {
            const topic = find(state.paperTopics, args.topic_id, '专题');
            if (args.parent_id) {
                find(state.paperTopics, args.parent_id, '父专题');
            }
            const parentId = args.parent_id === undefined ? topic.parentId : args.parent_id;
            const name = args.name === undefined ? topic.name : args.name;
            topic.name = papers.validateTopicName(state.paperTopics, name, parentId, topic.id);
            papers.moveTopic(state, topic.id, parentId);
            return {topic};
        },
        delete_topic: (state, args) => {
            find(state.paperTopics, args.topic_id, '专题');
            papers.removeTopic(state, args.topic_id);
            return {deleted: args.topic_id};
        },
        list_papers: (state, args) => {
            const topics = state.paperTopics || [];
            const index = papers.createIndex({...state, paperTopics: topics});
            return paginate(papers.filter(index.summaries, topics, args).map(summary => ({
                id: summary.paper.id, sourcePaperId: summary.paper.sourcePaperId, title: summary.paper.title,
                minutes: summary.paper.minutes, sealed: summary.paper.sealed, topic: summary.topic,
                progress: summary.progress, collection: summary.collection, latest: summary.latest ? attemptSummary(summary.latest) : null,
            })), args);
        },
        get_paper: (state, args) => {
            studyAccess(state);
            const paper = find(state.papers, args.paper_id, '试卷');
            const portable = assetRecord(solutions.paper(state, paper), 'papers', paper.id).record;
            const {questions: content, ids, ...metadata} = portable;
            const result = {paper: {...metadata, question_count: content.length, questions_hidden: Boolean(paper.sealed)}};
            if (!paper.sealed) {
                result.paper.questions = content;
            }
            result.attempts = state.attempts.filter(attempt => attempt.paperId === paper.id || (paper.sourcePaperId && attempt.sourcePaperId === paper.sourcePaperId)).map(attemptSummary);
            return result;
        },
        create_paper: (state, args) => {
            if (args.topic_id) {
                find(state.paperTopics, args.topic_id, '专题');
            }
            if (new Set(args.question_ids).size !== args.question_ids.length) {
                fail('INVALID_ARGUMENT', '组卷不能重复选择同一题目');
            }
            const items = args.question_ids.map(id => structuredClone(find(state.questions, id, '题目')));
            const paper = {id: uid('P'), title: args.title, questions: items, ids: items.map(item => item.id), minutes: args.minutes, sealed: args.sealed, strict: args.strict, topicId: args.topic_id, questionOrder: args.question_order, imported: false, created: date()};
            state.papers.unshift(paper);
            return {paper_id: paper.id};
        },
        update_paper: (state, args) => {
            const paper = find(state.papers, args.paper_id, '试卷');
            if (args.patch.topicId) {
                find(state.paperTopics, args.patch.topicId, '专题');
            }
            Object.assign(paper, args.patch);
            sections.plan(paper.questions, paper.sectionTiming || [], paper.minutes);
            return {paper_id: paper.id};
        },
        delete_paper: (state, args) => {
            find(state.papers, args.paper_id, '试卷');
            state.papers = state.papers.filter(item => item.id !== args.paper_id);
            return {deleted: args.paper_id};
        },
        collect_paper: (state, args) => ({added: papers.collectPaper(state, args.paper_id, item => questions.normalize(item, uid), uid)}),
        collect_attempt_question: (state, args) => {
            const attempt = find(state.attempts, args.attempt_id, '作答');
            if (!attempt.questions[args.question_index]) {
                fail('NOT_FOUND', '作答项索引不存在');
            }
            return {added: papers.collectAttemptQuestion(state, attempt, args.question_index, item => questions.normalize(item, uid), uid)};
        },
        get_learning_profile: (state, args) => {
            studyAccess(state);
            const {topics, ...summary} = learningQueries.profile(state, args);
            return {...summary, ...paginate(topics, args)};
        },
        get_exam_analysis: (state, args) => {
            studyAccess(state);
            const attempt = find(state.attempts, args.attempt_id, '归档作答');
            const {rows, ...summary} = learningQueries.exam(state, attempt);
            return {attempt: attemptSummary(attempt), ...summary, ...paginate(rows, args)};
        },
        search_mistakes: (state, args) => {
            studyAccess(state);
            return paginate(learningQueries.search(state, args), args);
        },
        list_corrections: (state, args) => {
            studyAccess(state);
            const result = paginate(learningQueries.correctionHistory(state, args), args);
            for (const item of result.items) {
                if (args.include_content) item.content = item.content.replace(binaryPattern(), '[附件]');
                else delete item.content;
            }
            return result;
        },
        list_attempts: (state, args) => {
            studyAccess(state);
            const terms = args.query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
            const items = state.attempts.filter(attempt => {
                if (args.paper_id && args.paper_id !== attempt.paperId && args.paper_id !== attempt.sourcePaperId) {
                    return false;
                }
                if (args.practice !== undefined && Boolean(attempt.practice) !== args.practice) {
                    return false;
                }
                const complete = grading.summary(attempt).complete;
                return (args.progress === 'all' || complete === (args.progress === 'graded')) && terms.every(term => (attempt.title + ' ' + attempt.id).toLocaleLowerCase().includes(term));
            }).sort((left, right) => (right.start || 0) - (left.start || 0));
            return paginate(items.map(attemptSummary), args);
        },
        get_attempt: (state, args) => {
            studyAccess(state);
            const attempt = find(state.attempts, args.attempt_id, '归档作答');
            const items = attempt.questions.map((question, index) => ({
                index, question, answer: attempt.answers[index], mode: attempt.modes[index], seconds: attempt.times[index],
                grade: attempt.questionGrades?.[question.id] || null,
                ...(args.include_drafts ? {draft: attempt.drafts?.[index] || ''} : {}),
                attachments: (attempt.attachments?.[index] || []).map((file, attachmentIndex) => ({name: file.name, rotation: file.rotation || 0, uri: `paperdesk://attachments/${encodeURIComponent(attempt.id)}/${index}/${attachmentIndex}`})),
            }));
            if (args.question_index !== undefined && !items[args.question_index]) {
                fail('NOT_FOUND', '作答项索引不存在');
            }
            const slice = args.question_index === undefined ? paginate(items, args) : {total: items.length, items: [items[args.question_index]]};
            // 图片索引始终基于完整作答，分页和单题读取使用同一组 URI。
            const portable = assetRecord(corrections.withAttempt(state, attempt), 'attempts', attempt.id);
            const cleaned = slice.items.map(item => ({
                ...item, question: portable.record.questions[item.index], answer: portable.record.answers[item.index],
                grade: portable.record.questionGrades?.[item.question.id] || null,
                correction: portable.record.corrections.find(record => record.questionId === item.question.id) || null,
                ...(args.include_drafts ? {draft: portable.record.drafts?.[item.index] || ''} : {}),
            }));
            return {attempt: attemptSummary(attempt), report: portable.record.report || '', ...slice, items: cleaned, ...(args.include_events ? {events: attempt.events} : {})};
        },
        read_attachment: (state, args) => {
            studyAccess(state);
            const attempt = find(state.attempts, args.attempt_id, '归档作答');
            const attachment = attempt.attachments?.[args.question_index]?.[args.attachment_index];
            if (!attachment) {
                fail('NOT_FOUND', '附件不存在');
            }
            const match = attachment.data.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);
            if (!match) {
                fail('INVALID_ASSET', '附件格式无效');
            }
            return {kind: 'asset', mimeType: match[1], data: match[2], name: attachment.name, rotation: attachment.rotation || 0, uri: `paperdesk://attachments/${encodeURIComponent(attempt.id)}/${args.question_index}/${args.attachment_index}`};
        },
        read_image: (state, args) => {
            studyAccess(state);
            const match = args.uri.match(/^paperdesk:\/\/image\/(questions|papers|attempts)\/([^/]+)\/(\d+)$/);
            if (!match) {
                fail('INVALID_RESOURCE', '图片资源 URI 无效');
            }
            const [collection, id, index] = [match[1], decodeURIComponent(match[2]), Number(match[3])];
            let record = find(state[collection], id, '资源');
            if (collection === 'questions') {
                record = {...record, corrections: corrections.forQuestion(state, record)};
            } else if (collection === 'attempts') {
                record = corrections.withAttempt(state, record);
            }
            if (collection === 'papers' && record.sealed) {
                fail('SEALED', '封存试卷的图片尚未开放');
            }
            if (collection === 'papers') {
                record = solutions.paper(state, record);
            }
            const asset = assetRecord(record, collection, id).assets[index];
            if (!asset) {
                fail('NOT_FOUND', '图片不存在，请重新读取所属内容');
            }
            return {kind: 'asset', ...asset};
        },
        import_grading: (state, args) => importGrading(state, args.grading),
        import_attempt: importAttempt,
        import_solution: (state, args) => importSolution(state, args.attempt_id, args.solution),
        import_package: importPackage,
        export_package: (state, args) => exportPackage(state, args, directory),
        get_settings: state => ({settings: state.settings, builtin_snippet_count: defaultSnippets.length}),
        update_settings: (state, args) => {
            if (args.patch.snippets) {
                for (const trigger of Object.keys(args.patch.snippets)) {
                    if (!snippets.isValidTrigger(trigger)) {
                        fail('INVALID_ARGUMENT', '缩写触发词无效：' + trigger);
                    }
                }
            }
            Object.assign(state.settings, args.patch);
            return {settings: state.settings};
        },
    };
}

function createWorkspaceApi({service, directory, prepareWrite = async () => {}, onChanged = () => {}, setPaused, readOnly = false}) {
    const definitions = new Map(tools.map(tool => [tool.name, tool]));
    const handlers = buildHandlers(directory);
    let pendingWrites = Promise.resolve();

    async function perform(name, args, definition) {
        service.tick();
        if (!service.get()) {
            fail('NOT_READY', '工作区正在初始化，请稍后重试');
        }
        if (definition.write && readOnly) {
            fail('READ_ONLY', '当前 MCP 连接为只读模式');
        }
        if (name === 'read_resource') {
            return readResource(args.uri);
        }
        if (name === 'set_exam_paused') {
            if (!setPaused) {
                fail('UNAVAILABLE', '当前连接不支持考试暂停');
            }
            if (service.get().active?.id !== args.attempt_id || service.get().active.stage !== 'exam') {
                fail('NOT_FOUND', '指定作答已不在作答阶段');
            }
            if (args.paused && !timing.isPaused(service.get().active)) {
                await prepareWrite({exam: true});
            }
            await setPaused(args.attempt_id, args.paused);
            return {version: service.getVersion(), ...handlers.workspace_status(service.get())};
        }
        let result;
        if (definition.write) {
            await prepareWrite();
            result = service.commitExternal(next => {
                papers.initialize(next);
                return handlers[name](next, args);
            }, args.expected_version);
            onChanged({state: service.get(), folderChange: result?.folder_change});
        } else {
            result = handlers[name](service.get(), args);
        }
        return {version: service.getVersion(), ...result};
    }

    async function execute(name, input = {}) {
        const definition = definitions.get(name);
        if (!definition) {
            fail('UNKNOWN_TOOL', '未知操作：' + name);
        }
        const parsed = definition.schema.safeParse(input);
        if (!parsed.success) {
            fail('INVALID_ARGUMENT', parsed.error.issues.map(issue => issue.path.join('.') + ': ' + issue.message).join('; '));
        }
        if (!definition.write) {
            return perform(name, parsed.data, definition);
        }
        const result = pendingWrites.then(() => perform(name, parsed.data, definition));
        pendingWrites = result.catch(() => {});
        return result;
    }

    async function readResource(uri) {
        if (uri === 'paperdesk://workspace') {
            return execute('workspace_status');
        }
        if (uri === 'paperdesk://protocol') {
            return {text: fs.readFileSync(path.join(__dirname, '../../FILE_PROTOCOL.md'), 'utf8'), mimeType: 'text/markdown'};
        }
        let match = uri.match(/^paperdesk:\/\/(questions|papers|attempts)\/([^/]+)$/);
        if (match) {
            const operations = {questions: ['get_question', 'question_id'], papers: ['get_paper', 'paper_id'], attempts: ['get_attempt', 'attempt_id']};
            const [name, field] = operations[match[1]];
            return execute(name, {[field]: decodeURIComponent(match[2])});
        }
        match = uri.match(/^paperdesk:\/\/attachments\/([^/]+)\/(\d+)\/(\d+)$/);
        if (match) {
            return execute('read_attachment', {attempt_id: decodeURIComponent(match[1]), question_index: Number(match[2]), attachment_index: Number(match[3])});
        }
        return execute('read_image', {uri});
    }

    return {execute};
}

module.exports = {createWorkspaceApi, fail};
