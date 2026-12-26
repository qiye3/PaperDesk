const {z} = require('zod');

const id = z.string().min(1).max(160);
const text = z.string().max(2_000_000);
const version = z.string().min(1).describe('最近一次读取结果中的 version；冲突时重新读取后重试');
const page = {offset: z.number().int().min(0).default(0), limit: z.number().int().min(1).max(100).default(30)};
const range = {
    days: z.number().int().min(0).max(36500).default(0).describe('北京日期，含今天，0 为全部'),
    folder: z.string().min(1).max(300).optional(), ...page,
};
const historyFilters = {
    ...range, question_id: id.optional(), attempt_id: id.optional(), topic: id.optional(),
    query: z.string().max(500).default(''),
    status: z.enum(['all', 'pending', 'completed']).default('all').describe('订正状态'),
};
const mastery = z.enum(['未练习', '未掌握', '部分掌握', '已掌握', '值得重做']);
const questionType = z.enum(['解答题', '单选题', '多选题', '填空题', '综合题', '代码题', 'written', 'single', 'multiple', 'fill', 'composite', 'code']);
const coding = z.object({
    category: z.enum(['algorithm', 'implementation', 'data', 'sql']).optional(),
    language: z.enum(['python', 'cpp', 'sql']).optional(),
    starter: z.object({python: text.optional(), cpp: text.optional(), sql: text.optional()}).strict().optional(),
    samples: z.array(z.object({input: text, output: text}).strict()).max(100).optional(),
    sqlSetup: text.optional(),
}).strict();
const questionFields = {
    zhiyanPages: z.array(z.object({id: z.string().regex(/^[A-Za-z0-9_-]{1,160}$/), title: z.string().trim().min(1)}).strict()).max(50).optional(),
    title: text.optional(), stem: text.optional(), solution: text.optional(), explain: text.optional(),
    rubric: text.optional(), note: text.optional(), folder: z.string().min(1).max(300).optional(),
    type: questionType.optional(), score: z.number().min(0).max(100000).optional(),
    minutes: z.number().min(1).max(1440).optional(), level: z.number().int().min(1).max(5).optional(),
    tags: z.array(z.string().max(120)).max(100).optional(), options: z.array(text).max(100).optional(),
    fav: z.boolean().optional(), status: mastery.optional(), source: text.optional(),
    coding: coding.optional(),
    subquestions: z.array(z.object({
        id, title: text.optional(), stem: text, score: z.number().min(0),
        type: questionType.optional(), options: z.array(text).optional(),
        solution: text.optional(), explain: text.optional(), rubric: text.optional(),
        coding: coding.optional(),
    }).strict()).max(100).optional(),
};
const questionPatch = z.object(questionFields).strict().refine(value => Object.keys(value).length > 0, '至少提供一个修改字段');
const {causes} = require('../shared/diagnosis.js');
const learning = require('../shared/learning.js');
const grade = z.object({
    learning: z.fromJSONSchema(learning.schema).optional().describe('结构化诊断 v1，步骤引用从 1 开始。' + learning.prompt),
    cause: z.enum(causes).optional().describe('失分题的主要原因，满分和未评分题省略'),
    evidence: text.optional().describe('指出具体错误或缺失步骤'),
    advice: text.optional().describe('下一次如何避免'),
    question_id: id, part_id: id.optional(), score: z.number().min(0).nullable(), comment: text.optional(),
}).strict();
const grading = z.object({
    schema_version: z.literal(1), kind: z.literal('grading'), attempt_id: id,
    grades: z.array(grade).min(1).max(1000), report: text.optional(),
}).strict();
const solution = z.object({
    schema_version: z.literal(2), kind: z.literal('solution'), paper_id: id,
    solutions: z.array(z.object({
        question_id: id, part_id: id.optional(), solution: text.optional(), explain: text.optional(), rubric: text.optional(),
    }).strict()).min(1).max(1000),
}).strict();
const historicalAttempt = z.object({
    id: id.optional().describe('外部作答的稳定编号；同号不会覆盖，省略则生成新编号'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('实际作答日期 YYYY-MM-DD'),
    title: text.optional(), start: z.number().nonnegative().optional(), elapsed: z.number().nonnegative().optional(),
    paperId: id.nullable().optional(), sourcePaperId: z.string().optional(), practice: z.boolean().optional(),
    questions: z.array(z.record(z.string(), z.unknown())).min(1).max(1000).optional().describe('可直接传入导出作答中的完整独立题目快照；与 question_ids 二选一'),
    answers: z.array(text).min(1).max(1000).optional().describe('按独立题目/小问顺序排列的 Markdown 答案；代码也可由 codeAnswers 自动生成'),
    modes: z.array(z.enum(['electronic', 'paper', 'mixed'])).optional(),
    times: z.array(z.number().nonnegative()).optional(),
    attachments: z.array(z.array(z.record(z.string(), z.unknown()))).optional().describe('按题排列；附件提供 name 和 data URI 或本地绝对 path'),
    questionGrades: z.record(z.string(), z.unknown()).optional(),
    codeAnswers: z.array(z.unknown()).optional(),
    corrections: z.array(z.record(z.string(), z.unknown())).optional(),
    report: text.optional(),
}).passthrough();

function tool(name, description, fields = {}, {write = false, destructive = false, hidden = false} = {}) {
    return {name, description, schema: z.object(fields).strict(), write, destructive, hidden};
}

const tools = [
    tool('workspace_status', '查看工作区概况、当前考试状态和 version；不返回进行中的答案。'),
    tool('search_questions', '搜索题库，支持目录、关键词、难度、题型、掌握状态和分页；结果不含图片字节。', {
        ...page, query: z.string().default(''), folder: z.string().default('all'),
        level: z.enum(['all', '1', '2', '3', '4', '5']).default('all'),
        type: z.string().default('all'), status: z.string().default('all'),
        sort: z.enum(['default', 'title', 'level', 'recent']).default('default'), trashed: z.boolean().default(false),
    }),
    tool('get_question', '读取题干、参考答案、题解、笔记、来源和历史摘要；内嵌图片转为可读取的资源 URI。', {question_id: id}),
    tool('question_history', '读取题库题目对应的考试与练习历史，含准确作答项索引和逐题成绩。', {question_id: id, ...page}),
    tool('create_question', '新建题库题目；支持综合题、Markdown 和公式。', {question: z.object({...questionFields, stem: text.min(1)}).strict(), expected_version: version}, {write: true}),
    tool('update_question', '局部更新题目并保留原版本，不修改历史考试快照。', {question_id: id, patch: questionPatch, expected_version: version}, {write: true}),
    tool('batch_update_questions', '批量移动题目、修改标签、掌握状态、难度或收藏。整批校验后一次保存。', {
        question_ids: z.array(id).min(1).max(1000), expected_version: version,
        patch: z.object({folder: z.string().min(1).optional(), tags: z.array(z.string()).optional(), status: mastery.optional(), level: z.number().int().min(1).max(5).optional(), fav: z.boolean().optional()}).strict().refine(value => Object.keys(value).length > 0),
    }, {write: true}),
    tool('trash_questions', '将题目移到回收站，保留历史作答，可恢复。', {question_ids: z.array(id).min(1).max(1000), expected_version: version}, {write: true, destructive: true}),
    tool('restore_questions', '从回收站恢复题目。', {question_ids: z.array(id).min(1).max(1000), expected_version: version}, {write: true}),
    tool('question_versions', '查看题目的历史版本。', {question_id: id, ...page}),
    tool('restore_question_version', '恢复指定版本，并将当前题目保留为历史版本。', {question_id: id, version_index: z.number().int().min(0), expected_version: version}, {write: true}),
    tool('list_folders', '列出知识目录和题目数量。'),
    tool('create_folder', '按完整路径新建知识目录，自动补齐父目录。', {path: z.string().min(1).max(300), expected_version: version}, {write: true}),
    tool('move_folder', '移动或重命名知识目录，联动子目录、题目、筛选和录题草稿。', {from: z.string().min(1), to: z.string().min(1), expected_version: version}, {write: true}),
    tool('delete_folder', '删除目录结构，目录中题目移至待整理，保留作答历史。', {path: z.string().min(1), expected_version: version}, {write: true, destructive: true}),
    tool('list_topics', '列出试卷专题树和试卷数量。'),
    tool('create_topic', '新建试卷专题或子专题。', {name: z.string().min(1).max(120), parent_id: id.nullable().default(null), expected_version: version}, {write: true}),
    tool('update_topic', '修改专题名称或移动到另一个父专题。', {topic_id: id, name: z.string().min(1).max(120).optional(), parent_id: id.nullable().optional(), expected_version: version}, {write: true}),
    tool('delete_topic', '删除专题及子专题，将其中试卷移至未分类。', {topic_id: id, expected_version: version}, {write: true, destructive: true}),
    tool('list_papers', '搜索试卷，组合筛选未做、待批改、已评分、封存和入库状态。', {
        ...page, query: z.string().default(''), topic: z.string().default('all'),
        work: z.enum(['all', 'new', 'done', 'active']).default('all'),
        progress: z.enum(['all', 'unsubmitted', 'upload', 'submitted', 'graded']).default('all'),
        seal: z.enum(['all', 'sealed', 'open']).default('all'),
        collection: z.enum(['all', 'none', 'partial', 'complete']).default('all'),
        sort: z.enum(['default', 'title', 'recent', 'score']).default('default'),
    }),
    tool('get_paper', '读取试卷元数据与历次作答。封存卷题干保持隐藏，考后内容从 get_attempt 读取。', {paper_id: id}),
    tool('create_paper', '按 question_ids 的给定顺序组卷；question_order 可设置每次开考随机，不立即开始考试。', {
        title: z.string().min(1).max(300), question_ids: z.array(id).min(1).max(1000),
        minutes: z.number().int().min(1).max(1440), sealed: z.boolean().default(true),
        strict: z.boolean().default(true), topic_id: id.nullable().default(null), expected_version: version,
        question_order: z.enum(['fixed', 'random']).default('fixed'),
    }, {write: true}),
    tool('update_paper', '修改试卷名称、专题、时长、题序、封存或纪律设置，不改变已有作答。', {
        paper_id: id, expected_version: version,
        patch: z.object({title: z.string().min(1).optional(), topicId: id.nullable().optional(), minutes: z.number().int().min(1).max(1440).optional(), questionOrder: z.enum(['fixed', 'random']).optional(), sealed: z.boolean().optional(), strict: z.boolean().optional()}).strict().refine(value => Object.keys(value).length > 0),
    }, {write: true}),
    tool('delete_paper', '删除试卷，保留题库与历史作答。', {paper_id: id, expected_version: version}, {write: true, destructive: true}),
    tool('collect_paper', '收录整卷或剩余题目，保留题解和考试历史来源，按现有规则去重。', {paper_id: id, expected_version: version}, {write: true}),
    tool('collect_attempt_question', '将历史作答中的一道题或独立小问加入题库，并关联原考试历史。', {attempt_id: id, question_index: z.number().int().min(0), expected_version: version}, {write: true}),
    tool('get_learning_profile', '按知识点列出掌握度和薄弱项，返回能力画像、同难度双周趋势与考试行为。repeat 仅用于能力评分。', {
        ...range, repeat: z.enum(['first', 'again', 'all']).default('first'),
    }),
    tool('get_exam_analysis', '查看归档作答的得失分、错因、用时、超时、跳题和空白题。时间单位为秒。', {attempt_id: id, ...page}),
    tool('search_mistakes', '按错因名称或 ID、知识点标签、订正状态和最少错题次数查找错题。', {
        ...historyFilters, cause: id.optional(), min_occurrences: z.number().int().positive().default(1),
    }),
    tool('list_corrections', '查询订正历史和待订正的已评分题，包含做对的题。include_content 可读取订正正文。', {
        ...historyFilters, include_content: z.boolean().default(false),
    }),
    tool('list_attempts', '列出已归档作答，支持试卷、关键词、评分状态与练习筛选。', {
        ...page, paper_id: id.optional(), query: z.string().default(''),
        progress: z.enum(['all', 'graded', 'pending']).default('all'), practice: z.boolean().optional(),
    }),
    tool('get_attempt', '分页读取已归档作答、题干、正式答案、图片资源和逐题批改；question_index 可精确读取一题。', {
        attempt_id: id, ...page, question_index: z.number().int().min(0).optional(),
        include_drafts: z.boolean().default(false), include_events: z.boolean().default(false),
    }),
    tool('import_attempt', '追加历史作答 JSON，关联已有题目或试卷；保留答案、图片/PDF、代码、评分和订正。同号报错且不覆盖，不启动考试。', {
        attempt: historicalAttempt, paper_id: id.optional(),
        question_ids: z.array(id).min(1).max(1000).optional().describe('现有题目编号，按作答顺序；指定 paper_id 时从该试卷取题，否则从题库取题。综合题自动展开小问'),
        expected_version: version,
    }, {write: true}),
    tool('read_attachment', '读取归档作答的原始附件；图片以 MCP image 返回，PDF 以资源返回。', {attempt_id: id, question_index: z.number().int().min(0), attachment_index: z.number().int().min(0)}),
    tool('read_image', '读取 get_question/get_attempt 等结果中返回的 paperdesk://image/ 资源。', {uri: z.string().min(1)}),
    tool('import_grading', '按原题号与小问号导入逐题得分及意见。每道失分题请填写 cause、evidence、advice，满分或未评分时省略。自动汇总总分，失败时整批不应用。', {grading, expected_version: version}, {write: true}),
    tool('import_solution', '将标准答案、推导和评分标准关联到指定历史作答，不覆盖原始答案。', {attempt_id: id, solution, expected_version: version}, {write: true}),
    tool('import_package', '导入本地试卷、题库、题解、批改或历史作答文件。支持 ZIP/JSON，题库与试卷也支持 Markdown；历史作答使用 kind=submission。', {
        path: z.string().min(1), kind: z.enum(['exam', 'question_bank', 'solution', 'grading', 'submission']),
        attempt_id: id.optional(), paper_id: id.optional(), question_ids: z.array(id).min(1).max(1000).optional(),
        topic_id: id.nullable().optional(), sealed: z.boolean().default(true), expected_version: version,
    }, {write: true}),
    tool('export_package', '导出题库 ZIP、未封存试卷 ZIP、完整作答 ZIP 或完整备份；返回本地文件路径。', {
        kind: z.enum(['question_bank', 'exam', 'submission', 'backup']),
        id: id.optional(), question_ids: z.array(id).optional(), path: z.string().optional(),
    }),
    tool('get_settings', '读取应用设置、自定义公式缩写和内置缩写数量。'),
    tool('update_settings', '修改外观、默认考试规则或自定义公式缩写；缩写与内置规则合并使用。', {
        expected_version: version,
        patch: z.object({dark: z.boolean().optional(), strict: z.boolean().optional(), uploadMinutes: z.number().int().min(1).max(30).optional(), snippets: z.record(z.string(), text).optional()}).strict().refine(value => Object.keys(value).length > 0),
    }, {write: true}),
    tool('set_exam_paused', '暂停或继续指定的当前考试，保持原答案和计时规则，不提供作答内容。', {attempt_id: id, paused: z.boolean()}, {write: true}),
    tool('read_resource', '内部资源读取入口。', {uri: z.string().min(1)}, {hidden: true}),
];

module.exports = {tools, z};
