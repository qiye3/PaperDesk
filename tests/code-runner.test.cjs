const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Coding = require('../src/shared/coding.js');
const {createCodeRunner} = require('../src/main/code-runner.cjs');

function fixture() {
    const question = {type: '代码题', coding: Coding.normalize()};
    const state = {settings: {codeRunner: {timeoutSeconds: 1}}, active: {
        id: 'A', index: 0, stage: 'exam', practice: true, questions: [question], codeAnswers: [Coding.initial(question)],
    }};
    const runner = createCodeRunner(() => state);
    return {state, runner, answer: state.active.codeAnswers[0]};
}

test('Python、C++、SQL 样例输出正确，编译错误保留诊断', async () => {
    const {runner, answer} = fixture();
    answer.stdin = '2 3\n';
    answer.sources.python = 'a, b = map(int, input().split())\nprint(a + b)';
    let result = await runner.run({attemptId: 'A', index: 0});
    assert.equal(result.status, 'success', result.stderr);
    assert.equal(result.stdout, '5\n');
    assert.equal(result.stderr, '');
    answer.language = 'cpp';
    answer.sources.cpp = '#include <iostream>\nint main(){int a,b; std::cin>>a>>b; std::cout<<a+b;}';
    result = await runner.run({attemptId: 'A', index: 0});
    assert.equal(result.status, 'success', result.stderr);
    assert.equal(result.stdout, '5');
    answer.sources.cpp = 'int main( {';
    result = await runner.run({attemptId: 'A', index: 0});
    assert.equal(result.phase, 'compile');
    assert.equal(result.status, 'error');
    assert(result.stderr.includes('error:'));
    answer.language = 'sql';
    answer.stdin = 'CREATE TABLE nums(x INTEGER); INSERT INTO nums VALUES(2),(3);';
    answer.sources.sql = 'SELECT SUM(x) FROM nums;';
    result = await runner.run({attemptId: 'A', index: 0});
    assert.equal(result.status, 'success', result.stderr);
    assert.equal(result.stdout, '5\n');
});

test('超时、输出上限和主动停止终止进程，暂停时拒绝运行', async () => {
    const {runner, state, answer} = fixture();
    answer.sources.python = 'while True: pass';
    let result = await runner.run({attemptId: 'A', index: 0});
    assert.equal(result.status, 'timeout');
    answer.sources.python = 'print("x" * 100000)';
    result = await runner.run({attemptId: 'A', index: 0});
    assert.equal(result.status, 'output_limit');
    assert(Buffer.byteLength(result.stdout) <= 65536);
    answer.sources.python = 'import time\ntime.sleep(30)';
    const pending = runner.run({attemptId: 'A', index: 0});
    setTimeout(() => runner.cancel(), 100);
    assert.equal((await pending).status, 'cancelled');
    state.active.pausedAt = 1;
    await assert.rejects(runner.run({attemptId: 'A', index: 0}), /作答界面/);
});

test('代码运行不能读取其他目录中的文件、写出工作目录或联网', async () => {
    const {runner, answer} = fixture();
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-code-private-'));
    const filename = path.join(directory, 'private.txt');
    fs.writeFileSync(filename, 'private sentinel');
    try {
        answer.sources.python = `open(${JSON.stringify(filename)}).read()`;
        let result = await runner.run({attemptId: 'A', index: 0});
        assert.equal(result.status, 'error');
        assert(!result.stdout.includes('private sentinel'));
        answer.sources.python = `open(${JSON.stringify(path.join(directory, 'written.txt'))}, 'w').write('x')`;
        result = await runner.run({attemptId: 'A', index: 0});
        assert.equal(result.status, 'error');
        assert(!fs.existsSync(path.join(directory, 'written.txt')));
        answer.sources.python = 'import socket\nsocket.create_connection(("127.0.0.1", 9))';
        result = await runner.run({attemptId: 'A', index: 0});
        assert.equal(result.status, 'error');
        assert.match(result.stderr, /Operation not permitted|PermissionError/);
    } finally {
        fs.rmSync(directory, {recursive: true, force: true});
    }
});
