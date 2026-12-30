const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Coding = require('../src/shared/coding.js');
const Protocol = require('../src/renderer/protocol.js');
const {normalize} = require('../src/shared/question-model.js');
const {openStore} = require('../src/main/storage.cjs');
const {createExamService} = require('../src/main/exam.cjs');
const {encodeBackup, decodeBackup} = require('../src/main/backup.cjs');
const Submission = require('../src/shared/submission.js');
const {bankEntries, readZip, writeZip} = require('../src/main/archive.cjs');
const {tools} = require('../src/mcp/catalog.cjs');

function question() {
    return normalize(Protocol.validateQuestion({
        id: 'code-q', type: 'code', title: '两数相加', stem: '输入两个整数，输出它们的和。',
        coding: {language: 'python', starter: {python: 'a, b = map(int, input().split())\nprint(a + b)\n'}, samples: [{input: '2 3\n', output: '5\n'}]},
    }));
}

test('代码题配置经题包导出导入保留，原文和代码围栏不会破坏答案', () => {
    const original = question();
    assert.equal(original.type, '代码题');
    const files = readZip(writeZip(bankEntries([original])));
    const entries = [...files].map(([name, data]) => ({name, text: data.toString('utf8')}));
    assert.deepEqual(normalize(Protocol.readBank(entries)[0]).coding, original.coding);
    const answer = Coding.initial(original);
    answer.sources.python = 'print("xx $x$ ``` \\frac{1}{2}")\n';
    const markdown = Coding.markdown(answer);
    assert(markdown.startsWith('````python\n'));
    assert(markdown.includes(answer.sources.python));
    assert.throws(() => normalize({...original, coding: {language: 'shell'}}), /代码题/);
});

test('MCP 录题接受代码题配置和代码小问', () => {
    const schema = tools.find(tool => tool.name === 'create_question').schema;
    const original = question();
    const parsed = schema.parse({question: {type: 'code', stem: original.stem, coding: original.coding}, expected_version: 'current'});
    assert.deepEqual(parsed.question.coding, original.coding);
    const composite = schema.parse({question: {type: 'composite', stem: '综合代码题', subquestions: [
        {id: 'part1', type: 'code', stem: original.stem, score: 10, coding: original.coding},
    ]}, expected_version: 'current'});
    assert.deepEqual(composite.question.subquestions[0].coding, original.coding);
});

test('代码、语言、样例输入随暂停重启和提交保存，普通题答案保持原样', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-code-state-'));
    const filename = path.join(directory, 'exam.sqlite');
    let store = openStore(filename);
    let now = 1000;
    try {
        const questions = [question(), normalize({id: 'written', stem: '普通题目'})];
        let service = createExamService(store, () => now);
        const workspace = {questions, papers: [], attempts: [], folders: ['待整理'], settings: {}, active: {
            id: 'CODE-A', title: '代码练习', stage: 'exam', practice: true, date: '2026-12-05', questions: Protocol.expand(questions),
        }};
        service.commit(workspace);
        const active = structuredClone(service.get().active);
        active.codeAnswers[0].language = 'cpp';
        active.codeAnswers[0].sources.cpp = '#include <iostream>\nint main(){std::cout << 5;}';
        active.codeAnswers[0].stdin = '2 3\n';
        active.answers = [Coding.markdown(active.codeAnswers[0]), '普通题原答案'];
        assert(service.commitActive({...active, revision: 1}).accepted);
        service.setPaused(active.id, true);
        now = 9000;
        store.close();
        store = openStore(filename);
        service = createExamService(store, () => now);
        assert.deepEqual(service.get().active.codeAnswers, active.codeAnswers);
        service.setPaused(active.id, false);
        service.transition(active.id, 'exam');
        const restored = decodeBackup(encodeBackup(service.get()));
        const attempt = restored.attempts[0];
        assert.deepEqual(attempt.codeAnswers, active.codeAnswers);
        assert.equal(attempt.answers[1], '普通题原答案');
        assert(Submission.markdown(attempt).includes('```cpp'));
        const broken = structuredClone(restored);
        broken.attempts[0].codeAnswers[0].language = 'bash';
        assert.throws(() => store.save(broken), /代码作答/);
    } finally {
        store.close();
        fs.rmSync(directory, {recursive: true, force: true});
    }
});

test('手写区保留装饰器、多行签名和多个待实现的函数或类，行号与完整代码一致', () => {
    const prefix = 'import math\n\ndef display(value):\n    print(value)\n\n';
    const body = [
        '@custom', 'def part_one(', '    value,', '):', '    # TODO 1', '    pass', '',
        'class Solution:', '    def solve(self):', '        # TODO 2', '        raise NotImplementedError',
    ].join('\n');
    const suffix = '\n\n# 自测\ntry:\n    check_solution(Solution)\nexcept NotImplementedError:\n    pass\n';
    const template = prefix + body + suffix;
    const section = Coding.pythonAnswerSection(template);
    assert.equal(section.lineOffset, 5);
    assert.equal(section.extract(template), body);
    const answer = 'def helper():\n    return 42\n\nclass Solution:\n    def solve(self):\n        return helper()';
    assert.equal(section.assemble(answer), prefix + answer + suffix);
    assert.equal(section.extract(prefix + answer + suffix), answer);
    assert.equal(section.extract(section.assemble('')), '');
});

test('没有明确手写区或改动过测试框架时保留全文，普通代码不折叠', () => {
    const template = 'import math\n\ndef solve():\n    # TODO\n    pass\n\nresult = check_solution(solve)\n';
    const section = Coding.pythonAnswerSection(template);
    assert.equal(section.extract(template.replace('math', 'json')), null);
    assert.equal(section.extract(template + 'print(result)'), null);
    assert.equal(Coding.pythonAnswerSection(template.replace('# TODO', '# 说明')), null);
    assert.equal(Coding.pythonAnswerSection(template.replace('check_solution', 'main')), null);
    assert.equal(Coding.pythonAnswerSection(Coding.starters.python), null);
});
