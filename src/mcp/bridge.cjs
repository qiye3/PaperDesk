const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const {randomBytes} = require('node:crypto');
const {spawn} = require('node:child_process');

const MAX_BYTES = 32 * 1024 * 1024;

function readBody(stream) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let bytes = 0;
        stream.on('data', chunk => {
            bytes += chunk.length;
            if (bytes > MAX_BYTES) {
                reject(new Error('MCP 消息超过 32 MB'));
                stream.destroy();
            } else {
                chunks.push(chunk);
            }
        });
        stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        stream.on('error', reject);
    });
}

async function startBridge({directory, api}) {
    const socketDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-mcp-'));
    fs.chmodSync(socketDirectory, 0o700);
    const socketPath = path.join(socketDirectory, 'bridge.sock');
    const infoPath = path.join(directory, 'mcp-bridge.json');
    const token = randomBytes(32).toString('hex');
    const server = http.createServer(async (request, response) => {
        response.setHeader('Content-Type', 'application/json; charset=utf-8');
        if (request.method !== 'POST' || request.url !== '/rpc' || request.headers.authorization !== 'Bearer ' + token) {
            response.writeHead(403).end(JSON.stringify({error: {code: 'FORBIDDEN', message: '无效的本地 MCP 请求'}}));
            return;
        }
        try {
            const payload = JSON.parse(await readBody(request));
            const result = await api.execute(payload.name, payload.arguments);
            response.end(JSON.stringify({result}));
        } catch (error) {
            const code = error.code || (error.message.startsWith('VERSION_CONFLICT:') ? 'VERSION_CONFLICT' : 'OPERATION_FAILED');
            response.end(JSON.stringify({error: {code, message: error.message}}));
        }
    });
    server.requestTimeout = 20000;
    try {
        await new Promise((resolve, reject) => {
            server.once('error', reject);
            server.listen(socketPath, resolve);
        });
    } catch (error) {
        fs.rmSync(socketDirectory, {recursive: true, force: true});
        throw error;
    }
    fs.chmodSync(socketPath, 0o600);
    const info = {version: 1, socketPath, token, pid: process.pid};
    fs.writeFileSync(infoPath, JSON.stringify(info), {mode: 0o600});
    fs.chmodSync(infoPath, 0o600);

    function close() {
        server.close();
        server.closeAllConnections();
        for (const filename of [infoPath, socketPath]) {
            if (fs.existsSync(filename)) {
                fs.unlinkSync(filename);
            }
        }
        fs.rmdirSync(socketDirectory);
    }
    return {close, infoPath};
}

function defaultDirectory() {
    if (process.platform === 'darwin') {
        return path.join(os.homedir(), 'Library/Application Support/paperdesk/workspace');
    }
    const base = process.platform === 'win32' ? process.env.APPDATA : (process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'));
    return path.join(base, 'paperdesk/workspace');
}

function sendRequest(info, name, args) {
    return new Promise((resolve, reject) => {
        const body = JSON.stringify({name, arguments: args});
        const request = http.request({
            socketPath: info.socketPath, path: '/rpc', method: 'POST',
            headers: {authorization: 'Bearer ' + info.token, 'content-type': 'application/json', 'content-length': Buffer.byteLength(body)},
        }, async response => {
            try {
                const payload = JSON.parse(await readBody(response));
                if (payload.error) {
                    const error = new Error(payload.error.message);
                    error.code = payload.error.code;
                    reject(error);
                } else {
                    resolve(payload.result);
                }
            } catch (error) {
                reject(error);
            }
        });
        request.setTimeout(20000, () => request.destroy(new Error('PaperDesk 操作响应超时，请先读取状态确认结果')));
        request.on('error', reject);
        request.end(body);
    });
}

function createBridgeClient({directory = defaultDirectory(), appPath = path.join(os.homedir(), 'Applications/Paperdesk.app'), autostart = true} = {}) {
    const infoPath = path.join(directory, 'mcp-bridge.json');
    let starting = null;

    function info() {
        return JSON.parse(fs.readFileSync(infoPath, 'utf8'));
    }

    async function startApp() {
        if (!autostart) {
            throw Error('PaperDesk 未运行，请先打开应用');
        }
        if (starting) {
            return starting;
        }
        starting = (async () => {
            const environment = {...process.env};
            delete environment.ELECTRON_RUN_AS_NODE;
            if (process.platform === 'darwin') {
                await new Promise((resolve, reject) => {
                    const child = spawn('/usr/bin/open', ['-g', '-a', appPath], {env: environment, stdio: 'ignore'});
                    child.once('error', reject);
                    child.once('exit', code => code === 0 ? resolve() : reject(new Error('PaperDesk 启动失败')));
                });
            } else {
                const child = spawn(appPath, [], {env: environment, stdio: 'ignore', detached: true});
                await new Promise((resolve, reject) => {
                    child.once('spawn', resolve);
                    child.once('error', reject);
                });
                child.unref();
            }
            const deadline = Date.now() + 15000;
            while (Date.now() < deadline) {
                try {
                    const state = await sendRequest(info(), 'workspace_status', {});
                    if (state) {
                        return;
                    }
                } catch (error) {
                    if (!['ENOENT', 'ECONNREFUSED', 'NOT_READY'].includes(error.code)) {
                        throw error;
                    }
                }
                await new Promise(resolve => setTimeout(resolve, 150));
            }
            throw Error('等待 PaperDesk 就绪超时');
        })();
        try {
            await starting;
        } finally {
            starting = null;
        }
    }

    async function execute(name, args = {}) {
        try {
            return await sendRequest(info(), name, args);
        } catch (error) {
            // 仅在尚未连接成功时重试；已发出的修改不会因超时或断线被重复执行。
            if (!['ENOENT', 'ECONNREFUSED'].includes(error.code)) {
                throw error;
            }
            await startApp();
            return sendRequest(info(), name, args);
        }
    }

    return {execute};
}

module.exports = {startBridge, createBridgeClient, defaultDirectory};
