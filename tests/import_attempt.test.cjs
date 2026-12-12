const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {Client} = require('@modelcontextprotocol/sdk/client/index.js');
const {InMemoryTransport} = require('@modelcontextprotocol/sdk/inMemory.js');
const {openStore} = require('../src/main/storage.cjs');
const {createExamService} = require('../src/main/exam.cjs');
const {createWorkspaceApi} = require('../src/mcp/workspace-api.cjs');
const {createMcpServer} = require('../src/mcp/server.cjs');
const {normalize} = require('../src/shared/question-model.js');
const protocol = require('../src/renderer/protocol.js');
const grading = require('../src/shared/grading.js');
const corrections = require('../src/shared/corrections.js');
const coding = require('../src/shared/coding.js');
const submission = require('../src/shared/submission.js');
const archive = require('../src/main/archive.cjs');
const {encodeBackup, decodeBackup} = require('../src/main/backup.cjs');

const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/8mQAAAAASUVORK5CYII=';

function seed() {
    const library = normalize({id: 'library-q', title: '题库题', stem: '求期望。', score: 10});
    const code = normalize({id: 'code-q', title: '代码题', stem: '输出结果。', type: 'code'});
    const composite = normalize({id: 'joint', title: '综合题', stem: '共享题干。', score: 10, subquestions: [
        {id: 'a', stem: '第一问', score: 4}, {id: 'b', stem: '第二问', score: 6},
    ]});
    const paper = {id: 'P1', sourcePaperId: 'source-paper', title: '历史专题卷', imported: true, minutes: 60, sealed: true, topicId: null, questions: [composite]};
    const collected = normalize({id: 'collected', stem: '已收录第一问', paperOrigins: [{paperKey: 'source-paper', questionId: 'joint', partId: 'a'}]});
    const attempt = {id: 'existing', title: '已有作答', paperId: 'P1', sourcePaperId: paper.sourcePaperId, questions: protocol.expand(paper.questions),
        answers: ['已有答案 A', '已有答案 B'], modes: ['electronic', 'electronic'], times: [3, 4], attachments: [[], []], events: [],
        date: '2026-12-04', start: Date.parse('2026-12-04T12:00:00Z'), stage: 'done', elapsed: 7};
    return {questions: [library, code, collected], papers: [paper], paperTopics: [], attempts: [attempt], folders: ['待整理'], settings: {}, active: null};
}

function fixture(t) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-import-attempt-'));
    const filename = path.join(directory, 'exam.sqlite');
    const store = openStore(filename);
    store.save(seed());
    const service = createExamService(store);
    const changes = [];
    const api = createWorkspaceApi({service, directory, onChanged: change => changes.push(change)});
    t.after(() => {
        store.close();
        fs.rmSync(directory, {recursive: true, force: true});
    });
    return {directory, store, service, api, changes};
}

async function write(api, name, args) {
    const status = await api.execute('workspace_status');
    return api.execute(name, {...args, expected_version: status.version});
}

test('直接导入题库历史：附件、零分和订正可读取，题库与已有作答保持原样', async t => {
    const {directory, service, api, changes} = fixture(t);
    const before = structuredClone(service.get());
    const picture = path.join(directory, 'answer.png');
    fs.writeFileSync(picture, Buffer.from(image.split(',')[1], 'base64'));
    const result = await write(api, 'import_attempt', {question_ids: ['library-q'], attempt: {
        id: 'history-library', date: '2025-08-02', elapsed: 120, answers: ['历史作答'],
        questionGrades: {'library-q': {score: 0, comment: '条件遗漏'}},
        attachments: [[{name: '答题图.png', path: picture}]],
        corrections: [{questionId: 'library-q', content: '已经订正', completed: true}],
    }});
    assert.equal(result.imported, 1);
    assert.equal(result.grading.score, 0);
    assert.equal(result.grading.complete, true);
    assert.equal(result.attachments, 1);
    assert.equal(service.get().active, null);
    assert.deepEqual(service.get().questions, before.questions);
    assert.deepEqual(service.get().papers, before.papers);
    assert.deepEqual(service.get().attempts[0], before.attempts[0]);
    assert.equal(changes.length, 1);
    const history = await api.execute('question_history', {question_id: 'library-q'});
    assert.equal(history.items[0].id, result.attempt_id);
    const imported = await api.execute('get_attempt', {attempt_id: result.attempt_id});
    assert.equal(imported.items[0].answer, '历史作答');
    assert.equal(imported.items[0].mode, 'mixed');
    assert.equal(imported.items[0].correction.completed, true);
    const attachment = await api.execute('read_attachment', {attempt_id: result.attempt_id, question_index: 0, attachment_index: 0});
    assert.equal(attachment.data, image.split(',')[1]);
    assert(!fs.existsSync(path.join(directory, 'backups')));
});

test('仅提供代码源文件可生成答案，并按逐题用时推算总用时', async t => {
    const {api, service} = fixture(t);
    const answer = coding.initial(service.get().questions[1]);
    answer.language = 'cpp';
    answer.sources.cpp = '#include <iostream>\nint main(){std::cout << "history";}\n';
    const result = await write(api, 'import_attempt', {question_ids: ['code-q'], attempt: {
        id: 'code-only', date: '2025-01-02', codeAnswers: [answer], times: [75],
    }});
    const imported = service.get().attempts.at(-1);
    assert.equal(imported.title, '代码题');
    assert.equal(imported.practice, true);
    assert.equal(imported.elapsed, 75);
    assert.equal(imported.answers[0], coding.markdown(answer));
    assert.deepEqual(imported.codeAnswers, [answer]);
    assert.equal(result.attempt_id, imported.id);
    assert.equal(service.get().active, null);
});

test('关联试卷自动展开综合题，评分汇总且收录题能找到历史', async t => {
    const {api, service} = fixture(t);
    const result = await write(api, 'import_attempt', {paper_id: 'source-paper', attempt: {
        id: 'history-paper', date: '2025-07-01', answers: ['第一问作答', '第二问作答'],
        questionGrades: {'joint--a': {score: 2, comment: '半对'}, 'joint--b': {score: 6, comment: '正确'}},
    }});
    const attempt = service.get().attempts.at(-1);
    assert.equal(result.paper_id, 'P1');
    assert.equal(attempt.sourcePaperId, 'source-paper');
    assert.equal(attempt.practice, false);
    assert.equal(attempt.grade.score, 8);
    assert.deepEqual(attempt.questions.map(question => [question.sourceQuestionId, question.partId]), [['joint', 'a'], ['joint', 'b']]);
    const history = await api.execute('question_history', {question_id: 'collected'});
    assert(history.items.some(item => item.id === 'history-paper'));
});

test('已有作答包往返恢复题干/答案/订正图片、PDF、代码原文及各语言草稿', async t => {
    const {directory, api, service, store} = fixture(t);
    const state = service.get();
    const snapshots = protocol.expand(state.questions.slice(0, 2));
    snapshots[0].stem += '\n\n![题图](' + image + ')';
    const answer = coding.initial(snapshots[1]);
    answer.sources.python = 'image = "' + image + '"\nprint("![literal](not-a-file)")\n';
    answer.sources.cpp = '#include <iostream>\nint main(){std::cout << 1;}';
    const attempt = {id: 'roundtrip', title: '历史代码与图片', practice: true, date: '2025-06-01', start: Date.parse('2025-06-01T12:00:00Z'), elapsed: 20,
        stage: 'done', questions: snapshots, answers: ['![答案](' + image + ')', coding.markdown(answer)],
        codeAnswers: [null, answer], modes: ['mixed', 'electronic'], times: [10, 10], events: [],
        attachments: [[{name: '答案.pdf', data: 'data:application/pdf;base64,JVBERg==', rotation: 90}], []]};
    grading.setQuestionGrade(attempt, snapshots[0].id, 3, '批改意见');
    const correction = {...corrections.source(state, attempt, snapshots[0]), content: '![订正](' + image + ')', completed: true, updatedAt: '2025-06-01T12:00:20Z'};
    const portable = {...attempt, corrections: [correction]};
    const filename = path.join(directory, 'submission.zip');
    fs.writeFileSync(filename, archive.writeZip(archive.submissionEntries(portable, submission.markdown(portable))));
    await write(api, 'import_package', {kind: 'submission', path: filename});
    const imported = service.get().attempts.at(-1);
    assert.deepEqual(imported.answers, attempt.answers);
    assert.deepEqual(imported.codeAnswers, attempt.codeAnswers);
    assert.equal(imported.questions[0].stem, snapshots[0].stem);
    assert.equal(imported.attachments[0][0].data, attempt.attachments[0][0].data);
    assert.equal(imported.attachments[0][0].rotation, 90);
    assert.equal(corrections.forAttempt(service.get(), imported.id)[0].content, correction.content);
    const restored = decodeBackup(encodeBackup(store.load()));
    assert.deepEqual(restored.attempts.at(-1).codeAnswers, attempt.codeAnswers);
    const exported = await api.execute('export_package', {kind: 'submission', id: imported.id});
    assert(archive.readZip(fs.readFileSync(exported.path)).has('submission.json'));
});

test('JSON 相对图片和附件只从所在目录读取，禁止越界与缺失资源', async t => {
    const {directory, api, service} = fixture(t);
    fs.writeFileSync(path.join(directory, 'assets/picture.png'), Buffer.from(image.split(',')[1], 'base64'));
    const filename = path.join(directory, 'submission.json');
    const raw = {id: 'json-file', date: '2025-05-01', questions: [normalize({id: 'snapshot', stem: '![图](assets/picture.png)'})],
        answers: ['![答案](assets/picture.png)'], attachments: [[{name: '图片.png', path: 'assets/picture.png'}]]};
    fs.writeFileSync(filename, JSON.stringify(raw));
    await write(api, 'import_package', {kind: 'submission', path: filename});
    assert(service.get().attempts.at(-1).answers[0].includes(image));
    const before = structuredClone(service.get());
    raw.id = 'escape';
    raw.answers = ['![越界](../picture.png)'];
    fs.writeFileSync(filename, JSON.stringify(raw));
    await assert.rejects(write(api, 'import_package', {kind: 'submission', path: filename}), /路径/);
    assert.deepEqual(service.get(), before);
    raw.answers = ['![缺失](assets/missing.png)'];
    fs.writeFileSync(filename, JSON.stringify(raw));
    await assert.rejects(write(api, 'import_package', {kind: 'submission', path: filename}), /ENOENT/);
    assert.deepEqual(service.get(), before);
});

test('重复编号、错题号、越界评分、错误试卷和未完成作答均拒绝且不部分保存', async t => {
    const {api, service} = fixture(t);
    const before = structuredClone(service.get());
    const cases = [
        {attempt: {id: 'existing', date: '2025-01-01', answers: ['覆盖']}, question_ids: ['library-q']},
        {attempt: {id: 'missing', date: '2025-01-01', answers: ['x']}, question_ids: ['missing']},
        {attempt: {id: 'score', date: '2025-01-01', answers: ['x'], questionGrades: {'library-q': {score: 11, comment: ''}}}, question_ids: ['library-q']},
        {attempt: {id: 'wrong-paper', date: '2025-01-01', sourcePaperId: 'another', answers: ['x', 'y']}, paper_id: 'P1'},
        {attempt: {id: 'wrong-id-type', date: '2025-01-01', sourcePaperId: 3, answers: ['x']}, question_ids: ['library-q']},
        {attempt: {id: 'active', date: '2025-01-01', stage: 'exam', answers: ['x']}, question_ids: ['library-q']},
        {attempt: {id: 'date', date: '2025-02-30', answers: ['x']}, question_ids: ['library-q']},
        {attempt: {id: 'length', date: '2025-01-01', answers: ['x']}, paper_id: 'P1'},
    ];
    for (const args of cases) {
        await assert.rejects(write(api, 'import_attempt', args));
        assert.deepEqual(service.get(), before);
    }
});

test('保存失败回滚新作答和订正，旧版本及考试期间拒绝导入', async t => {
    const {api, service, store} = fixture(t);
    store.save(seed());
    const before = structuredClone(service.get());
    const originalSave = store.save;
    store.save = () => { throw Error('模拟磁盘失败'); };
    const args = {question_ids: ['library-q'], attempt: {id: 'failed', date: '2025-01-01', answers: ['答案'], corrections: [
        {questionId: 'library-q', content: '订正', completed: false},
    ]}};
    await assert.rejects(write(api, 'import_attempt', args), /模拟磁盘失败/);
    assert.deepEqual(service.get(), before);
    store.save = originalSave;
    const previousVersion = (await api.execute('workspace_status')).version;
    await write(api, 'create_folder', {path: '新目录'});
    await assert.rejects(api.execute('import_attempt', {...args, expected_version: previousVersion}), /VERSION_CONFLICT/);
    const incoming = structuredClone(service.get());
    incoming.active = {...incoming.attempts[0], id: 'active', stage: 'exam', minutes: 60};
    service.commit(incoming);
    await assert.rejects(write(api, 'import_attempt', args), /进行中的作答/);
    assert.equal(service.get().attempts.length, 1);
});

test('官方 MCP 客户端能发现并调用历史导入，只读连接不暴露导入工具', async t => {
    const {api} = fixture(t);
    const server = createMcpServer({client: api});
    const client = new Client({name: 'historical-import-test', version: '1'});
    const [reader, writer] = InMemoryTransport.createLinkedPair();
    await server.connect(writer);
    await client.connect(reader);
    try {
        assert((await client.listTools()).tools.some(tool => tool.name === 'paperdesk_import_attempt'));
        const status = await client.callTool({name: 'paperdesk_workspace_status', arguments: {}});
        const result = await client.callTool({name: 'paperdesk_import_attempt', arguments: {
            expected_version: status.structuredContent.version, question_ids: ['library-q'],
            attempt: {id: 'official', date: '2025-01-01', answers: ['官方客户端历史答案']},
        }});
        assert.equal(result.isError, undefined);
        assert.equal(result.structuredContent.attempt_id, 'official');
    } finally {
        await client.close();
        await server.close();
    }
    const readonly = createMcpServer({client: api, readOnly: true});
    const readonlyClient = new Client({name: 'readonly-import-test', version: '1'});
    const [readonlyReader, readonlyWriter] = InMemoryTransport.createLinkedPair();
    await readonly.connect(readonlyWriter);
    await readonlyClient.connect(readonlyReader);
    assert(!(await readonlyClient.listTools()).tools.some(tool => tool.name === 'paperdesk_import_attempt'));
    await readonlyClient.close();
    await readonly.close();
});
