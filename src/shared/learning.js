/* 同一套字段约束供桌面阅卷、导入和历史补分析使用。步骤序号从 1 开始。 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./learning-dictionary.js'));
    } else {
        root.PaperdeskLearning = factory(root.PaperdeskLearningDictionary);
    }
})(globalThis, dictionary => {
    const {abilities, stages, outcomes, methods, causes, confidence, usage, roles} = dictionary;
    const object = properties => ({type: 'object', additionalProperties: false, required: Object.keys(properties), properties});
    const choice = labels => ({type: 'string', enum: Object.keys(labels)});
    const list = items => ({type: 'array', items});
    const text = {type: 'string'};
    const step = {type: 'integer'};
    const levels = {type: 'integer', enum: [1, 2, 3]};
    const schema = object({
        version: {type: 'integer', enum: [dictionary.version]},
        steps: list(object({stage: choice(stages), status: choice(outcomes), evidence: text})),
        abilities: list(object({
            id: choice(abilities), difficulty: {type: 'integer', enum: [1, 2, 3, 4, 5]},
            importance: levels, rating: {type: ['integer', 'null'], enum: [0, 1, 2, 3, 4, null]},
            confidence: choice(confidence), steps: list(step),
        })),
        errors: list(object({
            code: choice(causes), role: choice(roles), step, blocks: {type: 'boolean'}, confidence: choice(confidence),
        })),
        methods: list(object({id: choice(methods), step, status: choice(usage)})),
        check: text,
    });

    function requireValid(condition, message) {
        if (!condition) {
            const error = Error('学习诊断：' + message);
            error.name = 'LearningValidationError';
            throw error;
        }
    }

    // 浏览器端不依赖额外的校验库，仅处理上面声明的字段类型。
    function validateShape(spec, value, field) {
        if (spec.enum) {
            requireValid(spec.enum.includes(value), field + ' 编号或等级无效');
        } else if (spec.type === 'object') {
            requireValid(value && typeof value === 'object' && !Array.isArray(value), field + ' 应为对象');
            requireValid(Object.keys(value).length === spec.required.length, field + ' 字段数量错误');
            for (const key of spec.required) {
                validateShape(spec.properties[key], value[key], field + '.' + key);
            }
        } else if (spec.type === 'array') {
            requireValid(Array.isArray(value) && value.length <= 32, field + ' 数量无效');
            value.forEach((entry, index) => validateShape(spec.items, entry, field + '[' + index + ']'));
        } else if (spec.type === 'integer') {
            requireValid(Number.isInteger(value), field + ' 序号无效');
        } else {
            requireValid(typeof value === spec.type, field + ' 类型无效');
            if (spec.type === 'string') {
                requireValid(value.length <= 500, field + ' 过长');
            }
        }
    }

    const missing = new Set(['blocked', 'unobserved', 'not_applicable']);
    function validate(data, question, score, blank = false) {
        validateShape(schema, data, 'learning');
        requireValid(Number.isFinite(score), '待评分时不保存诊断');
        const {steps, errors} = data;
        requireValid(steps.length, '至少记录一个解题步骤或缺测原因');
        if (blank) {
            requireValid(steps.every(item => missing.has(item.status)) && !errors.length, '空答不能推断表现或错因');
        }
        const resolve = number => {
            requireValid(number >= 1 && number <= steps.length, '步骤引用越界');
            return steps[number - 1];
        };
        for (const item of steps) {
            requireValid(item.evidence.trim(), '须说明作答证据或缺测原因');
        }
        const seen = new Set();
        for (const ability of data.abilities) {
            requireValid(!seen.has(ability.id), '同题能力重复');
            seen.add(ability.id);
            const related = ability.steps.map(resolve);
            requireValid(related.length && new Set(ability.steps).size === related.length, '须引用不重复的步骤');
            const observed = related.some(item => !missing.has(item.status));
            requireValid(observed === (ability.rating !== null), '未观测须留空，有证据须评分');
        }
        requireValid(score < question.score || !errors.length, '满分不登记失分原因');
        const primary = errors.filter(error => error.role === 'primary');
        requireValid(!errors.length || primary.length === 1, '有错因时须有且仅有一个主因');
        for (const error of errors) {
            const source = resolve(error.step);
            requireValid(!error.code.startsWith('T'), '考试行为留待本人确认');
            if (error.role === 'consequence') {
                requireValid(error.step > primary[0].step, '连带错误须晚于主因');
            } else {
                requireValid(['partial', 'incomplete', 'incorrect'].includes(source.status), '独立错误须关联失误步骤');
            }
        }
        for (const method of data.methods) {
            const source = resolve(method.step);
            requireValid(!missing.has(source.status) || method.status === 'unknown', '未观测不能判定方法表现');
        }
        return data;
    }

    function forAnswer(data, attempt, index, score) {
        const empty = attempt.modes?.[index] === 'electronic' && !attempt.answers?.[index]?.trim()
            && !attempt.attachments?.[index]?.length;
        return validate(data, attempt.questions[index], score, empty);
    }

    // 导出时按原始场次、题目与小问定位。重复读取同一份成绩不会产生新记录。
    function records(attempt) {
        const observations = [];
        attempt.questions.forEach((question, index) => {
            const grade = attempt.questionGrades?.[question.id];
            const analysis = grade?.learning;
            if (!analysis) {
                return;
            }
            const help = (attempt.tutoring?.[index] || []).filter(event => !event.review);
            const tracked = attempt.tutorTracked || help.length > 0;
            for (const ability of analysis.abilities) {
                observations.push({
                    attemptId: attempt.id, questionId: question.id, sourceId: question.sourceQuestionId || question.id,
                    partId: question.partId || '', date: attempt.date, version: analysis.version,
                    practice: Boolean(attempt.practice), training: attempt.training?.kind || null,
                    assisted: tracked ? help.length > 0 : null, observed: ability.rating !== null, ...ability,
                });
            }
        });
        return observations;
    }

    const prompt = [
        'learning 版本 1。未评分填 null。每道已评分题包括满分题都分析正式作答，不能从参考解法反推本人行为。',
        JSON.stringify(dictionary),
        'templates 为建议路径，可选等价方法。只写结果时只记结论，不能推断方法或步骤。未展示的方法填 unknown；只有明确遗漏必需环节时才用 omitted。',
        '先按题目和可选解法确定能力需求，难度1至5、重要性1附带2重要3核心。按实际路径写关键步骤，每步 evidence 为原答短证据或缺测原因。',
        '能力每项最多一次，steps 引用从1开始的步骤序号。只评有直接证据的目标。rating 0明确失败、1尝试、2部分、3局部瑕疵、4完整。仅关联阻断、未观测或不适用步骤时必须 null。',
        '错误与方法用 step 引用步骤。满分或无法确认原因时 errors 为空。独立错误对应错误、部分或未完成步骤，有错误时恰好一个 primary，连带错误必须在主因之后。禁止使用 T 类推测行为。方法未展示填 unknown，其他正确解法不算遗漏。',
        '空答不得推测，steps 可仅列未观测，其他数组留空。check 只写一句针对卡点的自检问题，无需则空。聚焦关键步骤，短题可只列一步。每个数组最多32项，单字段不超过500字。',
    ].join('\n');
    return {dictionary, validate, forAnswer, records, schema, prompt};
});
