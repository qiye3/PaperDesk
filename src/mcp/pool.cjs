// 共享 SDK 与工具定义。每个 socket 仍独立协商协议、管理请求 ID 和取消信号。
const fs = require('node:fs');
const net = require('node:net');
const {spawn} = require('node:child_process');

async function startPool(socketPath, {idleMs = 30000, client} = {}) {
    const {StdioServerTransport} = require('@modelcontextprotocol/sdk/server/stdio.js');
    const {createMcpServer} = require('./server.cjs');
    const {createBridgeClient} = require('./bridge.cjs');
    const bridge = client || createBridgeClient();
    const sessions = new Set();
    let idleTimer;

    function scheduleExit() {
        clearTimeout(idleTimer);
        if (!sessions.size && listener.listening) {
            idleTimer = setTimeout(() => listener.close(), idleMs);
        }
    }

    const listener = net.createServer(socket => {
        clearTimeout(idleTimer);
        sessions.add(socket);
        let server;
        socket.on('error', () => socket.destroy());
        socket.on('close', () => {
            sessions.delete(socket);
            server?.close().catch(() => {});
            scheduleExit();
        });
        // 启动探测不发送任何数据，避免为它构造整套工具。
        socket.once('readable', () => {
            if (!socket.readableLength || socket.destroyed) {
                return;
            }
            server = createMcpServer({client: bridge});
            server.connect(new StdioServerTransport(socket, socket)).catch(() => socket.destroy());
        });
    });

    await new Promise((resolve, reject) => {
        listener.once('error', reject);
        listener.listen(socketPath, () => {
            listener.off('error', reject);
            resolve();
        });
    });
    scheduleExit();
    return listener;
}

// 启动器持有文件锁直到子进程就绪。首个客户端退出时不影响其他连接。
function launch(socketPath) {
    if (fs.existsSync(socketPath)) {
        if (!fs.lstatSync(socketPath).isSocket()) {
            throw Error('PaperDesk MCP 套接字路径被其他文件占用');
        }
        fs.unlinkSync(socketPath);
    }
    const child = spawn(process.execPath, [__filename, socketPath, '--serve'], {
        detached: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    });
    child.once('message', result => {
        if (result.error) {
            console.error(result.error);
            process.exitCode = 1;
        }
        child.disconnect();
        child.unref();
    });
    child.once('exit', code => {
        process.exitCode = code || 1;
    });
}

if (require.main === module) {
    const socketPath = process.argv[2];
    if (process.argv[3] === '--serve') {
        process.umask(0o077);
        startPool(socketPath).then(
            () => process.send({ready: true}),
            error => process.send({error: error.message}),
        );
    } else {
        launch(socketPath);
    }
}

module.exports = {startPool};
