const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const {DatabaseSync} = require('node:sqlite');
const {Client} = require('@modelcontextprotocol/sdk/client/index.js');
const {StdioClientTransport} = require('@modelcontextprotocol/sdk/client/stdio.js');
const {InMemoryTransport} = require('@modelcontextprotocol/sdk/inMemory.js');
const {openStore} = require('../src/main/storage.cjs');
const {createExamService} = require('../src/main/exam.cjs');
const {normalize} = require('../src/shared/question-model.js');
const protocol = require('../src/renderer/protocol.js');
const {createWorkspaceApi} = require('../src/mcp/workspace-api.cjs');
const {startBridge, createBridgeClient} = require('../src/mcp/bridge.cjs');
const {createMcpServer} = require('../src/mcp/server.cjs');
const archive = require('../src/main/archive.cjs');
const corrections = require('../src/shared/corrections.js');

const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/8mQAAAAASUVORK5CYII=';

function seed() {
    const question = normalize({id: 'q1', title: '概率题', stem: '求概率。![图](' + image + ')', score: 10, folder: '数学/概率'}, () => 'unused');
    const paper = {id: 'P1', sourcePaperId: 'source1', title: '专题卷', questions: [question], ids: ['q1'], minutes: 60, sealed: true, strict: true, topicId: 'T1'};
    const attempt = {
        id: 'A1', paperId: paper.id, sourcePaperId: paper.sourcePaperId, title: paper.title,
        questions: protocol.expand(paper.questions), answers: ['正式答案'], drafts: ['草稿'],
        modes: ['mixed'], times: [20], attachments: [[{name: '答案.png', data: image, rotation: 90}]],
        events: [], date: '2026-12-01', start: 1, stage: 'done', elapsed: 20, report: '',
    };
    return {questions: [question], papers: [paper], attempts: [attempt], folders: ['数学', '数学/概率'],
        paperTopics: [{id: 'T1', name: '概率专题', parentId: null}],
        settings: {dark: false, strict: true, uploadMinutes: 5}, active: null, formDrafts: {}};
}

function fixture(t) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-mcp-test-'));
    const file = path.join(directory, 'exam.sqlite');
    const store = openStore(file);
    store.save(seed());
    const service = createExamService(store, () => 1000);
    const changes = [];
    const api = createWorkspaceApi({service, directory, onChanged: change => changes.push(change), setPaused: (id, paused) => service.setPaused(id, paused)});
    t.after(() => {
        store.close();
        fs.rmSync(directory, {recursive: true, force: true});
    });
    return {api, service, changes, directory, file, store};
}

async function write(api, name, args) {
    const status = await api.execute('workspace_status');
    return api.execute(name, {...args, expected_version: status.version});
}

test('MCP 读取和导出关联订正，订正图片 URI 可独立读取', async t => {
    const {api, service} = fixture(t);
    const state = structuredClone(service.get());
    const attempt = state.attempts[0];
    corrections.save(state, corrections.source(state, attempt, attempt.questions[0]), '订正关键词\n\n![图](' + image + ')', true);
    assert.equal(service.commit(state).accepted, true);
    const question = await api.execute('get_question', {question_id: 'q1'});
    assert.equal(question.question.corrections.length, 1);
    const correctionImage = question.question.corrections[0].content.match(/paperdesk:\/\/image\/[^)]+/)[0];
    assert.equal((await api.execute('read_image', {uri: correctionImage})).data, image.split(',')[1]);
    const record = await api.execute('get_attempt', {attempt_id: 'A1', question_index: 0});
    assert.equal(record.items[0].correction.completed, true);
    const attemptImage = record.items[0].correction.content.match(/paperdesk:\/\/image\/[^)]+/)[0];
    assert.equal((await api.execute('read_image', {uri: attemptImage})).data, image.split(',')[1]);
    assert.equal((await api.execute('search_questions', {query: '订正关键词'})).total, 1);
    const exported = await api.execute('export_package', {kind: 'submission', id: 'A1'});
    const files = archive.readZip(fs.readFileSync(exported.path));
    assert.equal(JSON.parse(files.get('submission.json')).corrections.length, 1);
    assert.match(files.get('submission.md').toString(), /订正关键词/);
    const bank = await api.execute('export_package', {kind: 'question_bank', question_ids: ['q1']});
    const manifest = JSON.parse(archive.readZip(fs.readFileSync(bank.path)).get('bank.json'));
    assert.match(manifest.questions[0].note, /订正关键词/);
});

test('MCP reads paginate and expose stable image resources without duplicating binary content', async t => {
    const {api} = fixture(t);
    const result = await api.execute('search_questions', {query: '概率', limit: 1});
    assert.equal(result.total, 1);
    const question = await api.execute('get_question', {question_id: 'q1'});
    assert(!JSON.stringify(question).includes('base64'));
    const asset = await api.execute('read_image', {uri: question.images[0].uri});
    assert.equal(asset.mimeType, 'image/png');
    assert.equal('data:' + asset.mimeType + ';base64,' + asset.data, image);
    const paper = await api.execute('get_paper', {paper_id: 'P1'});
    assert.equal(paper.paper.questions_hidden, true);
    assert.equal(paper.paper.questions, undefined);
    const attempt = await api.execute('get_attempt', {attempt_id: 'A1', question_index: 0});
    assert.equal(attempt.items[0].answer, '正式答案');
    assert.equal(attempt.items[0].draft, undefined);
    assert(!JSON.stringify(attempt).includes('base64'));
    const attachment = await api.execute('read_resource', {uri: attempt.items[0].attachments[0].uri});
    assert.equal(attachment.rotation, 90);
    assert.equal(attachment.data, image.split(',')[1]);
});

test('MCP version checks reject stale clients and desktop snapshots; failed saves stay atomic', async t => {
    const {api, service, file} = fixture(t);
    const initial = structuredClone(service.get());
    const before = await api.execute('workspace_status');
    await write(api, 'update_question', {question_id: 'q1', patch: {title: '新标题'}});
    await assert.rejects(api.execute('update_question', {question_id: 'q1', patch: {title: '过时修改'}, expected_version: before.version}), /VERSION_CONFLICT/);
    assert.equal(service.commit(initial).accepted, false);
    assert.equal(service.get().questions[0].title, '新标题');
    const control = new DatabaseSync(file);
    control.exec("CREATE TRIGGER mcp_fail BEFORE UPDATE ON entities WHEN NEW.kind='questions' BEGIN SELECT RAISE(ABORT, '模拟磁盘失败'); END;");
    const saved = structuredClone(service.get());
    await assert.rejects(write(api, 'update_question', {question_id: 'q1', patch: {title: '失败修改'}}), /模拟磁盘失败/);
    assert.deepEqual(service.get(), saved);
    control.close();
});

test('grading and solutions match IDs, clear corresponding drafts and preserve raw answers', async t => {
    const {api, service} = fixture(t);
    service.replaceFormDrafts({'grading:A1:q1': {fields: {}, editors: {}}, other: {fields: {}, editors: {}}});
    const original = structuredClone(service.get().attempts[0]);
    await write(api, 'import_grading', {grading: {schema_version: 1, kind: 'grading', attempt_id: 'A1', grades: [{question_id: 'q1', score: 0, comment: '零分也算已批。', cause: '计算错误', evidence: '末步符号写反', advice: '检查符号'}]}});
    assert.deepEqual(service.get().attempts[0].questionGrades.q1.diagnosis,
        {cause: '计算错误', evidence: '末步符号写反', advice: '检查符号'});
    assert.equal(service.get().attempts[0].grade.score, 0);
    assert.equal(service.get().formDrafts['grading:A1:q1'], undefined);
    assert(service.get().formDrafts.other);
    const saved = structuredClone(service.get());
    await assert.rejects(write(api, 'import_grading', {grading: {schema_version: 1, kind: 'grading', attempt_id: 'A1', grades: [{question_id: 'q1', score: 11}]}}), /分数/);
    assert.deepEqual(service.get(), saved);
    await write(api, 'import_solution', {attempt_id: 'A1', solution: {schema_version: 2, kind: 'solution', paper_id: 'source1', solutions: [{question_id: 'q1', solution: '$1/2$', explain: '推导', rubric: '共10分'}]}});
    const result = service.get().attempts[0];
    assert.deepEqual(result.answers, original.answers);
    assert.deepEqual(result.attachments, original.attachments);
    assert.equal(result.questions[0].solution, '$1/2$');
});

test('question editing, folder remapping, topic cycles, trash and versions preserve related data', async t => {
    const {api, service} = fixture(t);
    const configured = structuredClone(service.get());
    configured.settings.dailyQuestion = {folder: '数学/概率', level: 'all', mode: 'mixed'};
    configured.folderOrder = ['数学', '数学/概率'];
    service.commit(configured);
    service.replaceFormDrafts({new: {fields: {'#newFolder': {value: '数学/概率'}}, editors: {}}});
    await write(api, 'move_folder', {from: '数学', to: '学习/数学'});
    assert.equal(service.get().questions[0].folder, '学习/数学/概率');
    assert.equal(service.get().settings.dailyQuestion.folder, '学习/数学/概率');
    assert.deepEqual(service.get().folderOrder, ['学习/数学', '学习/数学/概率']);
    assert.equal(service.get().formDrafts.new.fields['#newFolder'].value, '学习/数学/概率');
    await assert.rejects(write(api, 'move_folder', {from: '学习', to: '学习/数学/循环'}), /自身或子目录/);
    const topic = await write(api, 'create_topic', {name: '子专题', parent_id: 'T1'});
    await assert.rejects(write(api, 'update_topic', {topic_id: 'T1', parent_id: topic.topic.id}), /自身或子/);
    await write(api, 'update_question', {question_id: 'q1', patch: {stem: '新的题干'}});
    const versions = await api.execute('question_versions', {question_id: 'q1'});
    assert.equal(versions.total, 1);
    await write(api, 'restore_question_version', {question_id: 'q1', version_index: 0});
    assert(service.get().questions[0].stem.includes('求概率'));
    await write(api, 'trash_questions', {question_ids: ['q1']});
    assert.equal((await api.execute('search_questions', {trashed: true})).total, 1);
    await write(api, 'restore_questions', {question_ids: ['q1']});
    assert.equal(service.get().questions.length, 1);
    assert.equal(service.get().attempts.length, 1);
});

test('package imports and exports use the existing protocols and keep collected history', async t => {
    const {api, service, directory} = fixture(t);
    await write(api, 'collect_paper', {paper_id: 'P1'});
    const collected = service.get().questions[0];
    const history = await api.execute('question_history', {question_id: collected.id});
    assert.equal(history.items[0].id, 'A1');
    const bank = path.join(directory, 'bank.zip');
    fs.writeFileSync(bank, archive.writeZip(archive.bankEntries([normalize({id: 'new', title: '新题', stem: '新题干', folder: '新增目录', score: 5}, () => 'unused')])));
    const imported = await write(api, 'import_package', {path: bank, kind: 'question_bank'});
    assert.equal(imported.imported, 1);
    const exported = await api.execute('export_package', {kind: 'submission', id: 'A1'});
    const entries = archive.readZip(fs.readFileSync(exported.path));
    assert(entries.has('submission.json'));
    assert([...entries.keys()].some(name => name.startsWith('attachments/')));
    await assert.rejects(api.execute('export_package', {kind: 'submission', id: 'A1', path: exported.path}), /EEXIST/);
});

const learningTools = ['get_learning_profile', 'get_exam_analysis', 'search_mistakes', 'list_corrections'];

test('learning queries distinguish missing scores, repeated mistakes and completed notes', async t => {
    const {api, service, changes} = fixture(t);
    const pending = await api.execute('get_exam_analysis', {attempt_id: 'A1'});
    assert.equal(pending.items[0].loss, null);
    assert.equal(pending.items[0].seconds, 20);
    assert.equal(pending.items[0].skipped, null);
    assert.equal((await api.execute('list_corrections')).total, 0);
    const state = structuredClone(service.get());
    const a = state.attempts[0];
    a.questions[0].tags = ['概率'];
    a.questionGrades = {q1: {score: 0, comment: '', diagnosis: {cause: '计算错误', evidence: '符号', advice: ''}}};
    const b = {...structuredClone(a), id: 'A2'};
    const c = {...structuredClone(a), id: 'A3', questionGrades: {q1: {score: 10, comment: ''}}};
    state.attempts.push(b, c);
    corrections.save(state, corrections.source(state, a, a.questions[0]), '订正正文 ' + image, true);
    require('../src/shared/mistakes.js').save(state, {kind:'attempt', attemptId:b.id, questionId:'q1'}, ['cause-avoidance'], '跳过');
    assert.equal(service.commit(state).accepted, true);
    const before = structuredClone(service.get());
    const profile = await api.execute('get_learning_profile', {folder:'数学'});
    assert.equal(profile.items[0].name, '概率');
    assert.equal(profile.items[0].sample, 1);
    assert.ok(profile.abilities.every(x => x.score === null && x.trend === null));
    const exam = await api.execute('get_exam_analysis', {attempt_id: b.id});
    assert.equal(exam.losses[0].name, '畏难跳过');
    assert.equal(exam.items[0].loss, 10);
    const mistakes = await api.execute('search_mistakes', {min_occurrences:2, topic:'概率', status:'pending'});
    assert.equal(mistakes.total, 1);
    assert.equal(mistakes.items[0].cause, '畏难跳过');
    assert.equal((await api.execute('search_mistakes', {cause:'推导计算'})).total, 1);
    const notes = await api.execute('list_corrections', {question_id:'q1', status:'pending', limit:1});
    assert.equal(notes.total, 2);
    assert.equal(notes.items.length, 1);
    assert.equal(notes.items[0].content, undefined);
    const done = await api.execute('list_corrections', {query:'正文', include_content:true});
    assert.equal(done.items[0].content, '订正正文 [附件]');
    assert.doesNotMatch(JSON.stringify([profile, exam, mistakes, notes, done]), /base64|正式答案|草稿/);
    assert.equal(profile.version, done.version);
    assert.deepEqual(service.get(), before);
    assert.equal(changes.length, 0);
});

test('ability trend matches equal difficulty windows and keeps the sample threshold', () => {
    const queries = require('../src/mcp/learning-queries.cjs');
    const time = require('../src/shared/beijing-time.js');
    const id = Object.keys(require('../src/shared/learning-dictionary.js').abilities)[0];
    const state = seed();
    const today = time.date();
    state.attempts = Array.from({length:10}, (_, i) => {
        const a = seed().attempts[0];
        a.date = time.addDays(today, i < 5 ? -14 : 0);
        a.id = 'A' + i;
        a.questions[0].sourceQuestionId = a.questions[0].id = "q" + i;
        const ability = {id, importance:3, confidence:'high', difficulty:2, rating:i < 5 ? 1 : 3};
        a.questionGrades = {['q' + i]: {score:5, learning:{abilities:[ability]}}};
        return a;
    });
    const get = days => queries.profile(state, {days, repeat:'first'}).abilities[0];
    assert.deepEqual(get(28).trend, {before:25, after:75, levels:'L2'});
    assert.equal(get(14).trend, null);
    assert.equal(get(14).score, 75);
});

test('formal exams block learning access and workspace mutation; pause only affects the active attempt', async t => {
    const {api, service} = fixture(t);
    const incoming = structuredClone(service.get());
    incoming.active = {...incoming.attempts[0], id: 'ACTIVE', stage: 'exam', minutes: 60};
    service.commit(incoming);
    await assert.rejects(api.execute('get_question', {question_id: 'q1'}), /正式考试/);
    await assert.rejects(api.execute('get_attempt', {attempt_id: 'A1'}), /正式考试/);
    await assert.rejects(write(api, 'create_folder', {path: '新目录'}), /进行中的作答/);
    await assert.rejects(api.execute('set_exam_paused', {attempt_id: 'A1', paused: true}), /作答阶段/);
    const paused = await api.execute('set_exam_paused', {attempt_id: 'ACTIVE', paused: true});
    assert.equal(paused.active.paused, true);
    for (const name of learningTools) {
        await assert.rejects(api.execute(name, name === 'get_exam_analysis' ? {attempt_id:'A1'} : {}), /正式考试/);
    }
    assert.equal(paused.active.answers, undefined);
    await api.execute('set_exam_paused', {attempt_id: 'ACTIVE', paused: false});
    assert.equal(service.get().active.pausedAt, null);
});

test('official MCP client supports tool discovery, images, resources, prompts and read-only mode', async t => {
    const {api} = fixture(t);
    const server = createMcpServer({client: api});
    const client = new Client({name: 'paperdesk-test', version: '1'});
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    try {
        const listed = await client.listTools();
        assert(listed.tools.length >= 30);
        const status = await client.callTool({name: 'paperdesk_workspace_status', arguments: {}});
        assert.equal(status.structuredContent.counts.questions, 1);
        const attachment = await client.callTool({name: 'paperdesk_read_attachment', arguments: {attempt_id: 'A1', question_index: 0, attachment_index: 0}});
        assert.equal(attachment.content[1].type, 'image');
        const resources = await client.listResources();
        assert(resources.resources.some(resource => resource.uri === 'paperdesk://protocol'));
        const resource = await client.readResource({uri: 'paperdesk://attempts/A1'});
        assert(JSON.parse(resource.contents[0].text).items.length);
        assert.equal((await client.listPrompts()).prompts.length, 2);
        assert((await client.getPrompt({name: 'grade_attempt', arguments: {attempt_id: 'A1'}})).messages[0].content.text.includes('import_grading'));
        const invalid = await client.callTool({name: 'paperdesk_update_question', arguments: {question_id: 'q1', patch: {title: '无版本'}}});
        assert.equal(invalid.isError, true);
    } finally {
        await client.close();
        await server.close();
    }
    const readonly = createMcpServer({client: api, readOnly: true});
    const readonlyClient = new Client({name: 'readonly-test', version: '1'});
    const [reader, writer] = InMemoryTransport.createLinkedPair();
    await readonly.connect(writer);
    await readonlyClient.connect(reader);
    const names = (await readonlyClient.listTools()).tools.map(tool => tool.name);
    for (const name of learningTools) assert(names.includes('paperdesk_' + name));
    assert(!names.includes('paperdesk_update_question'));
    assert(!names.includes('paperdesk_export_package'));
    await readonlyClient.close();
    await readonly.close();
});

test('stdio and private socket round trip preserve protocol framing and reject missing authentication', async t => {
    const {api, directory} = fixture(t);
    const bridge = await startBridge({directory, api});
    const info = JSON.parse(fs.readFileSync(bridge.infoPath, 'utf8'));
    assert.equal(fs.statSync(bridge.infoPath).mode & 0o777, 0o600);
    const forbidden = await new Promise((resolve, reject) => {
        const request = http.request({socketPath: info.socketPath, method: 'POST', path: '/rpc'}, response => {
            response.resume();
            resolve(response.statusCode);
        });
        request.on('error', reject);
        request.end('{}');
    });
    assert.equal(forbidden, 403);
    const client = new Client({name: 'stdio-test', version: '1'});
    const transport = new StdioClientTransport({command: process.execPath, args: [path.resolve(__dirname, '../src/mcp/server.cjs'), '--workspace', directory, '--no-autostart'], stderr: 'pipe'});
    try {
        await client.connect(transport);
        const result = await client.callTool({name: 'paperdesk_workspace_status', arguments: {}});
        assert.equal(result.structuredContent.counts.attempts, 1);
        const changed = await client.callTool({name: 'paperdesk_create_folder', arguments: {path: 'MCP目录', expected_version: result.structuredContent.version}});
        assert.equal(changed.isError, undefined);
        assert.equal(changed.structuredContent.path, 'MCP目录');
    } finally {
        await client.close();
        bridge.close();
    }
    assert.equal(fs.existsSync(bridge.infoPath), false);
    await assert.rejects(createBridgeClient({directory, autostart: false}).execute('workspace_status'), /未运行/);
});

test('explicit backups retain only the latest three; ordinary edits do not generate backups', async t => {
    const {api, directory} = fixture(t);
    await write(api, 'create_folder', {path: '无备份目录'});
    assert.equal(fs.existsSync(path.join(directory, 'backups')), false);
    const backupDirectory = path.join(directory, 'backups');
    fs.mkdirSync(backupDirectory);
    for (let index = 0; index < 4; index++) {
        const file = path.join(backupDirectory, 'old-' + index + '.sqlite');
        fs.writeFileSync(file, '旧备份');
        fs.utimesSync(file, index + 1, index + 1);
    }
    const result = await api.execute('export_package', {kind: 'backup'});
    assert(fs.existsSync(result.path));
    assert.equal(fs.readdirSync(backupDirectory).length, 3);
    assert.equal(fs.existsSync(path.join(backupDirectory, 'old-0.sqlite')), false);
});

test('MCP paper creation keeps provided selection order and supports per-attempt shuffle settings', async t => {
    const {api, service} = fixture(t);
    const created = await write(api, 'create_question', {question: {title: '第二题', stem: '新题'}});
    const ids = [created.question.id, 'q1'];
    const result = await write(api, 'create_paper', {title: '随机练习', question_ids: ids, minutes: 30, question_order: 'random'});
    const paper = service.get().papers.find(item => item.id === result.paper_id);
    assert.deepEqual(paper.ids, ids);
    assert.equal(paper.questionOrder, 'random');
    await write(api, 'update_paper', {paper_id: result.paper_id, patch: {questionOrder: 'fixed'}});
    assert.equal(service.get().papers.find(item => item.id === result.paper_id).questionOrder, 'fixed');
    assert.deepEqual(service.get().papers.find(item => item.id === result.paper_id).ids, ids);
});

test('知研按永久页面 ID 反查题目，修改关联保留历史，正式考试不返回题目', async t => {
    const {api, service} = fixture(t);
    const {related} = require('../src/main/zhiyan.cjs');
    const page = {id: 'article_1', title: '条件概率'};
    await write(api, 'update_question', {question_id: 'q1', patch: {zhiyanPages: [page, page]}});
    const state = service.get();
    assert.deepEqual(state.questions[0].zhiyanPages, [page]);
    assert.equal(state.questionVersions.q1.at(-1).question.zhiyanPages, undefined);
    const rows = related(state, page.id).questions;
    assert.equal(rows[0].id, 'q1');
    assert.deepEqual(Object.keys(rows[0]).sort(), ['folder','id','outcome','title','type']);
    assert.equal(related({...state, active: {stage: 'exam', paused: true}}, page.id).questions, undefined);
    assert.equal(related({...state, active: {stage: 'upload'}}, page.id).questions, undefined);
    await write(api, 'update_question', {question_id: 'q1', patch: {title: '新标题'}});
    assert.equal(related(service.get(), page.id).questions[0].title, '新标题');
    await write(api, 'update_question', {question_id: 'q1', patch: {zhiyanPages: []}});
    assert.equal(related(service.get(), page.id).questions.length, 0);
});
