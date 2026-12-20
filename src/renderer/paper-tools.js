/* 试卷专题、作答状态与题库收录关系；不依赖界面或存储。 */
(function (root, factory) {
    const protocol = typeof module === 'object' && module.exports ? require('./protocol.js') : root.PaperdeskProtocol;
    const api = factory(protocol);
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PaperdeskPapers = api;
    }
})(globalThis, protocol => {
    const grading = typeof module === 'object' && module.exports ? require('../shared/grading.js') : globalThis.PaperdeskGrading;
    const corrections = typeof module === 'object' && module.exports ? require('../shared/corrections.js') : globalThis.PaperdeskCorrections;
    const tags = typeof module === 'object' && module.exports ? require('../shared/tags.js') : globalThis.PaperdeskTags;
    const progressLabels = {new: '未做', active: '作答中', upload: '补交中', submitted: '待批改', graded: '已评分'};
    const paperKey = paper => paper.sourcePaperId || paper.id;
    const signature = question => JSON.stringify([
        String(question.stem || '').trim(), question.options || [], (question.subquestions || []).map(signature),
    ]);
    const originKey = origin => JSON.stringify([origin.paperKey, origin.questionId, origin.partId || '']);
    const hasGrade = attempt => Boolean(attempt && grading.summary(attempt).complete);
    const attemptTime = attempt => attempt.start || Date.parse(attempt.finishTime || attempt.date) || 0;

    function assignTopic(state, paper) {
        if (Object.hasOwn(paper, 'topicId')) {
            return;
        }
        let topic = null;
        if (/^prob_\d+.*training$/.test(paper.sourcePaperId || '')) {
            topic = {id: 'topic-probability', name: '概率论专题训练', parentId: null};
        } else if (/^qr_/.test(paper.sourcePaperId || '')) {
            topic = {id: 'topic-qr-weekly', name: 'QR 综合周测', parentId: null};
        }
        if (topic && !state.paperTopics.some(item => item.id === topic.id)) {
            state.paperTopics.push(topic);
        }
        paper.topicId = topic?.id || null;
    }

    function initialize(state) {
        state.paperTopics ??= [];
        for (const paper of state.papers) {
            assignTopic(state, paper);
        }
    }

    function topicPath(topics, id) {
        const names = [];
        let topic = topics.find(item => item.id === id);
        while (topic) {
            names.unshift(topic.name);
            topic = topics.find(item => item.id === topic.parentId);
        }
        return names.join(' / ');
    }

    function containsTopic(topics, parentId, id) {
        let current = id;
        while (current) {
            if (current === parentId) {
                return true;
            }
            current = topics.find(topic => topic.id === current)?.parentId;
        }
        return false;
    }

    function validateTopicName(topics, name, parentId, currentId = null) {
        const trimmed = name.trim();
        if (!trimmed || trimmed.includes('/')) {
            throw Error('请输入不含 / 的专题名称');
        }
        if (topics.some(topic => topic.id !== currentId && topic.parentId === parentId && topic.name === trimmed)) {
            throw Error('同一目录下已有这个专题');
        }
        return trimmed;
    }

    function moveTopic(state, id, parentId, beforeId = null) {
        const topic = state.paperTopics.find(item => item.id === id);
        if (parentId && containsTopic(state.paperTopics, id, parentId)) {
            throw Error('不能移入自身或子专题');
        }
        validateTopicName(state.paperTopics, topic.name, parentId, id);
        topic.parentId = parentId;
        if (beforeId && beforeId !== id) {
            state.paperTopics.splice(state.paperTopics.indexOf(topic), 1);
            state.paperTopics.splice(state.paperTopics.findIndex(item => item.id === beforeId), 0, topic);
        }
    }

    function removeTopic(state, id) {
        const removed = new Set(state.paperTopics.filter(topic => containsTopic(state.paperTopics, id, topic.id)).map(topic => topic.id));
        state.paperTopics = state.paperTopics.filter(topic => !removed.has(topic.id));
        for (const paper of state.papers) {
            if (removed.has(paper.topicId)) {
                paper.topicId = null;
            }
        }
    }

    function indexQuestion(index, question) {
        index.roots.set(signature(question), question);
        index.ids.add(question.id);
        for (const part of protocol.expand([question])) {
            index.parts.set(signature(part), question);
        }
        for (const value of question.paperOrigins || []) {
            index.origins.set(originKey(value), question);
        }
    }

    function libraryIndex(questions) {
        const index = {roots: new Map(), parts: new Map(), ids: new Set(), origins: new Map()};
        for (const question of questions) {
            indexQuestion(index, question);
        }
        return index;
    }

    function origin(paper, question, partId = '') {
        return {paperKey: paperKey(paper), questionId: question.id, partId};
    }

    function collectionStatus(paper, index) {
        let collected = 0;
        let partial = false;
        const questions = paper.questions || [];
        for (const question of questions) {
            if (index.roots.has(signature(question)) || index.origins.has(originKey(origin(paper, question))) || (!paper.imported && index.ids.has(question.id))) {
                collected++;
                continue;
            }
            if (question.subquestions?.length) {
                const parts = protocol.expand([question]);
                const count = parts.filter(part => index.parts.has(signature(part)) || index.origins.has(originKey(origin(paper, question, part.partId)))).length;
                if (count === parts.length) {
                    collected++;
                } else if (count) {
                    partial = true;
                }
            }
        }
        let status = 'none';
        if (questions.length && collected === questions.length) {
            status = 'all';
        } else if (collected || partial) {
            status = 'partial';
        }
        return {collected, total: questions.length, status, partial};
    }

    function matchesAttempt(paper, attempt) {
        return attempt.paperId === paper.id || Boolean(paper.sourcePaperId && attempt.sourcePaperId === paper.sourcePaperId);
    }

    function questionHistory(state, question) {
        const origins = question.paperOrigins || [];
        const partIds = new Set((question.subquestions || []).map(part => part.id));
        const records = [];
        for (const attempt of state.attempts) {
            const paperKeys = new Set([attempt.paperId, attempt.sourcePaperId].filter(Boolean));
            const indices = [];
            attempt.questions.forEach((snapshot, index) => {
                const parentId = snapshot.sourceQuestionId || snapshot.id;
                const partId = snapshot.partId || '';
                const localMatch = parentId === question.id;
                const sourceMatch = origins.some(value => {
                    if (!paperKeys.has(value.paperKey) || value.questionId !== parentId) {
                        return false;
                    }
                    // 整道综合题关联其保留的小问，部分收录不能带入其他小问。
                    return (value.partId || '') === partId || (!value.partId && partIds.has(partId));
                });
                if (localMatch || sourceMatch) {
                    indices.push(index);
                }
            });
            if (indices.length) {
                records.push({attempt, indices});
            }
        }
        return records.sort((left, right) => attemptTime(right.attempt) - attemptTime(left.attempt));
    }

    function mistakeIndices(attempt) {
        return attempt.questions.map((question, index) => ({question, index})).filter(({question}) => {
            const result = grading.outcome(attempt.questionGrades?.[question.id]?.score, question.score);
            return result === 'incorrect' || result === 'partial';
        }).map(({index}) => index);
    }

    function completedIds(state) {
        return new Set((state.corrections || []).filter(record => record.completed).map(record => record.id));
    }

    function correctionSummary(attempt, completed) {
        const mistakes = mistakeIndices(attempt);
        const remaining = mistakes.filter(index => !completed.has(corrections.identity(attempt.id, attempt.questions[index].id)));
        const status = remaining.length ? 'pending' : mistakes.length ? 'done' : '';
        return {attempt, status, index: remaining[0], done: mistakes.length - remaining.length, total: mistakes.length};
    }

    function createIndex(state) {
        const completed = completedIds(state);
        const library = libraryIndex(state.questions);
        const records = new Map();
        for (const attempt of state.attempts) {
            for (const key of new Set([attempt.paperId, attempt.sourcePaperId].filter(Boolean))) {
                if (!records.has(key)) {
                    records.set(key, []);
                }
                records.get(key).push(attempt);
            }
        }
        const summaries = new Map();
        for (const paper of state.papers) {
            const attempts = [...new Set([...(records.get(paper.id) || []), ...(records.get(paper.sourcePaperId) || [])])]
                .sort((left, right) => attemptTime(right) - attemptTime(left));
            const latest = attempts[0];
            // 同一试卷可能有多次作答，最近一次满分也不能遮住早先的待订正题。
            let pendingCorrection;
            for (const attempt of attempts) {
                const row = correctionSummary(attempt, completed);
                if (row.status === 'pending') {
                    pendingCorrection = row;
                    break;
                }
            }
            const active = state.active && matchesAttempt(paper, state.active) ? state.active : null;
            let progress = 'new';
            if (active) {
                progress = active.stage === 'upload' ? 'upload' : 'active';
            } else if (latest) {
                progress = hasGrade(latest) ? 'graded' : 'submitted';
            }
            // 封存后仅允许收录与已交卷快照相同的题目，避免提前泄露改卷后的内容。
            const completedSignatures = new Set((latest?.questions || []).map(signature));
            const canCollect = !paper.sealed || Boolean(latest && protocol.expand(paper.questions || []).every(question => completedSignatures.has(signature(question))));
            summaries.set(paper.id, {
                paper, attempts, latest, pendingCorrection, active, progress, count: attempts.length,
                points: (paper.questions || []).reduce((total, question) => total + Number(question.score || 0), 0),
                topic: topicPath(state.paperTopics, paper.topicId),
                collection: collectionStatus(paper, library), canCollect,
            });
        }
        return {summaries, library};
    }

    function filter(summaries, topics, conditions) {
        const terms = (conditions.query || '').normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
        const rows = [...summaries.values()].filter(summary => {
            const paper = summary.paper;
            if (conditions.topic === 'none' && paper.topicId) {
                return false;
            }
            if (!['all', 'none'].includes(conditions.topic) && !containsTopic(topics, conditions.topic, paper.topicId)) {
                return false;
            }
            if (conditions.work === 'new' && (summary.count || summary.active)) {
                return false;
            }
            if (conditions.work === 'done' && !summary.count) {
                return false;
            }
            if (conditions.work === 'active' && !summary.active) {
                return false;
            }
            if (conditions.progress === 'unsubmitted' && !['new', 'active'].includes(summary.progress)) {
                return false;
            }
            if (conditions.progress === 'correction' && !summary.pendingCorrection) {
                return false;
            }
            if (!['all', 'unsubmitted', 'correction'].includes(conditions.progress) && summary.progress !== conditions.progress) {
                return false;
            }
            if (conditions.seal !== 'all' && Boolean(paper.sealed) !== (conditions.seal === 'sealed')) {
                return false;
            }
            const collection = conditions.collection === 'complete' ? 'all' : conditions.collection;
            if (conditions.collection !== 'all' && summary.collection.status !== collection) {
                return false;
            }
            const text = [paper.title, paper.sourcePaperId, summary.topic].join(' ').normalize('NFKC').toLocaleLowerCase();
            return terms.every(term => text.includes(term));
        });
        if (conditions.sort === 'title') {
            rows.sort((left, right) => left.paper.title.localeCompare(right.paper.title, 'zh', {numeric: true}));
        } else if (conditions.sort === 'recent') {
            rows.sort((left, right) => attemptTime(right.active || right.latest || {}) - attemptTime(left.active || left.latest || {}));
        } else if (conditions.sort === 'score') {
            const latestScore = summary => hasGrade(summary.latest) ? grading.summary(summary.latest).score : -1;
            rows.sort((left, right) => latestScore(right) - latestScore(left));
        }
        return rows;
    }

    function addOrigin(question, value) {
        question.paperOrigins ??= [];
        if (!question.paperOrigins.some(existing => originKey(existing) === originKey(value))) {
            question.paperOrigins.push(value);
        }
    }

    function collectAttemptQuestion(state, attempt, position, normalize, uid) {
        const question = attempt.questions[position];
        const key = attempt.sourcePaperId || attempt.paperId;
        const value = key ? {paperKey: key, questionId: question.sourceQuestionId || question.id, partId: question.partId || ''} : null;
        const index = libraryIndex(state.questions);
        const existing = index.parts.get(signature(question)) || index.roots.get(signature(question)) || (value && index.origins.get(originKey(value)));
        if (existing) {
            if (value) {
                addOrigin(existing, value);
            }
            tags.inherit(state, existing);
            return false;
        }
        const item = normalize({...question, id: uid('Q'), folder: '待整理'});
        if (value) {
            addOrigin(item, value);
        }
        state.questions.push(item);
        tags.inherit(state, item);
        if (!state.folders.includes('待整理')) {
            state.folders.push('待整理');
        }
        return true;
    }

    function collectPaper(state, paperId, normalize, uid) {
        const paper = state.papers.find(item => item.id === paperId);
        const {summaries, library: index} = createIndex(state);
        const summary = summaries.get(paperId);
        if (!summary.canCollect) {
            throw Error('请先完成作答或解除封存后收录');
        }
        let added = 0;
        for (const original of paper.questions || []) {
            // 去重收录仍记录来源，让同题在不同试卷中的作答均可追溯。
            for (const snapshot of protocol.expand([original])) {
                const value = origin(paper, original, snapshot.partId || '');
                const existing = index.parts.get(signature(snapshot)) || index.origins.get(originKey(value));
                if (existing) {
                    addOrigin(existing, value);
                    tags.inherit(state, existing);
                }
            }
            const itemStatus = collectionStatus({...paper, questions: [original]}, index);
            if (itemStatus.status === 'all') {
                continue;
            }
            const question = structuredClone(original);
            if (question.subquestions?.length && itemStatus.status === 'partial') {
                const expanded = protocol.expand([question]);
                question.subquestions = question.subquestions.filter(part => {
                    const snapshot = expanded.find(item => item.partId === part.id);
                    return !index.parts.has(signature(snapshot)) && !index.origins.has(originKey(origin(paper, question, part.id)));
                });
                question.score = question.subquestions.reduce((total, part) => total + part.score, 0);
            }
            for (const part of [question, ...(question.subquestions || [])]) {
                const snapshot = summary.latest?.questions.find(item => (item.sourceQuestionId || item.id) === original.id && (item.partId || '') === (part === question ? '' : part.id));
                for (const field of ['solution', 'explain', 'rubric']) {
                    if (snapshot?.[field]) {
                        part[field] = snapshot[field];
                    }
                }
            }
            const item = normalize({...question, id: uid('Q'), folder: '待整理'});
            if (!original.subquestions?.length || question.subquestions.length === original.subquestions.length) {
                addOrigin(item, origin(paper, original));
            }
            for (const part of question.subquestions || []) {
                addOrigin(item, origin(paper, original, part.id));
            }
            state.questions.push(item);
            tags.inherit(state, item);
            indexQuestion(index, item);
            added++;
        }
        if (added && !state.folders.includes('待整理')) {
            state.folders.push('待整理');
        }
        return added;
    }

    function setGrade(state, attemptId, score) {
        const attempt = state.attempts.find(item => item.id === attemptId);
        const total = attempt.questions.reduce((sum, question) => sum + Number(question.score || 0), 0);
        if (!Number.isFinite(score) || score < 0 || score > total) {
            throw Error('分数须在 0 到 ' + total + ' 之间');
        }
        attempt.grade = {score, total, gradedAt: new Date().toISOString()};
    }

    return {mistakeIndices, completedIds, correctionSummary, initialize, assignTopic, topicPath, containsTopic, validateTopicName, moveTopic, removeTopic, signature, paperKey, questionHistory, createIndex, filter, collectPaper, collectAttemptQuestion, setGrade, hasGrade, progressLabels};
});
