const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const {once} = require('node:events');
const {Client} = require('@modelcontextprotocol/sdk/client/index.js');
const {StdioClientTransport} = require('@modelcontextprotocol/sdk/client/stdio.js');
const {startPool} = require('../src/mcp/pool.cjs');

test('共享服务隔离相同请求 ID，单个连接退出后其他连接保持可用，最后空闲退出', {timeout: 8000}, async t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-test-'));
    const socketPath = path.join(dir, 'test.sock');
    const client = {execute: async (name, args) => ({name, id: args.question_id})};
    const pool = await startPool(socketPath, {idleMs: 300, client});
    const clients = [1, 2].map(i => new Client({name: 'test' + i, version: '1'}));
    t.after(async () => {
        await Promise.all(clients.map(c => c.close()));
        if (pool.listening) {
            pool.close();
        }
        fs.rmSync(dir, {recursive: true, force: true});
    });
    const probe = net.connect(socketPath);
    probe.end();
    await once(probe, 'close');
    await Promise.all(clients.map(c => c.connect(new StdioClientTransport({
        command: process.execPath, args: ['-e', 'const s=require("net").connect(process.argv[1]); process.stdin.pipe(s).pipe(process.stdout)', socketPath],
    }))));
    const results = await Promise.all(clients.map((c, i) => c.callTool({
        name: 'paperdesk_get_question', arguments: {question_id: 'q' + i},
    })));
    assert.deepEqual(results.map(r => r.structuredContent.id), ['q0', 'q1']);
    await clients[0].close();
    await new Promise(resolve => setTimeout(resolve, 400));
    assert.ok((await clients[1].listTools()).tools.length > 0);
    const closed = once(pool, 'close');
    await clients[1].close();
    await closed;
    assert.equal(fs.existsSync(socketPath), false);
});
