const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const {progress} = require('./zhiyan-progress.cjs');
const practiceLink = /^paperdesk:\/\/practice\/([A-Za-z0-9_-]{1,160})$/;
const pageId = /^[A-Za-z0-9_-]{1,160}$/;
const questionLink = /^paperdesk:\/\/questions\/([A-Za-z0-9_-]{1,80})$/;

function related(state, id) {
    if (!state || !pageId.test(id)) return {error: '页面不可用'};
    if (state.active && !state.active.practice) return {error: '正式考试期间暂停关联查询'};
    const questions = state.questions.filter(q => q.zhiyanPages?.some(link => link.id === id));
    return progress(state, questions);
}

// 单独的只读通道只接收页面 ID，不向知研提供答题或题库写入接口。
function serve(directory, getState) {
    const file = path.join(directory, 'zhiyan.sock');
    if (fs.existsSync(file) && fs.lstatSync(file).isSocket()) fs.unlinkSync(file);
    const server = net.createServer(socket => {
        socket.on('error', () => socket.destroy());
        socket.setTimeout(3000, () => socket.destroy());
        let data = '';
        socket.on('data', chunk => {
            data += chunk.toString();
            if (data.length > 161) return socket.destroy();
            if (!data.includes('\n')) return;
            socket.removeAllListeners('data');
            socket.end(JSON.stringify(related(getState(), data.trim())) + '\n');
        });
    });
    server.on('error', error => console.warn('知研关联查询未启动', error.message));
    server.listen(file, () => fs.chmodSync(file, 0o600));
    return server;
}

function search(query, file = path.join(os.homedir(), 'Library/Application Support/local.zhiyan.knowledge/knowledge-api.sock')) {
    if (typeof query !== 'string' || !query.trim() || query.length > 160) throw Error('请输入页面名称或 ID');
    return new Promise((resolve, reject) => {
        const client = net.createConnection(file);
        let data = '';
        client.setEncoding('utf8');
        client.setTimeout(5000, () => client.destroy(Error('知研未响应')));
        client.on('error', () => reject(Error('请打开知研后重试')));
        client.on('connect', () => client.write(JSON.stringify({tool: 'search_pages', arguments: {query: query.trim(), limit: 30}}) + '\n'));
        client.on('data', chunk => {
            data += chunk;
            if (data.length > 1024 * 1024) client.destroy(Error('响应过长'));
        });
        client.on('end', () => {
            try {
                const {result, error} = JSON.parse(data);
                if (error) throw Error(error);
                resolve(result.pages.filter(p => pageId.test(p.id) && !['module', 'industry', 'company'].includes(p.type))
                    .map(({id, title, path, type}) => ({id, title, path, type})));
            } catch (error) {
                reject(error);
            }
        });
    });
}

function install({app, shell, handle, directory, getState, focus, emit}) {
    const server = serve(directory, getState);
    app.once('will-quit', () => server.close());
    function check() {
        if (getState()?.active && !getState().active.practice) throw Error('正式考试期间暂停知研联动');
    }
    handle('pd:zhiyan-search', async query => {
        check();
        const pages = await search(query);
        check();
        return pages;
    });
    handle('pd:zhiyan-open', id => {
        check();
        if (typeof id !== 'string' || !pageId.test(id)) throw Error('无效的知研页面');
        return shell.openExternal('zhiyan://pages/' + id);
    });
    let ready = false;
    function deliver() {
        if (!ready || !pending) return;
        const target = pending;
        pending = null;
        const state = getState();
        if (!state || state.active) {
            return;
        }
        if (target.page) {
            const {questions} = related(state, target.page);
            emit('pd:open-question', {page: target.page, questions});
            return;
        }
        emit('pd:open-question', target.id);
    }
    handle('pd:question-ready', () => {
        ready = true;
        deliver();
    });
    app.on('browser-window-created', () => { ready = false; });
    app.on('open-url', (_event, url) => {
        if (!questionLink.test(url) && !practiceLink.test(url)) {
            return;
        }
        focus();
        deliver();
    });
}

let pending;
function register(app) {
    // 冷启动时 open-url 早于窗口和工作区就绪。
    app.on('open-url', (event, url) => {
        const match = questionLink.exec(url);
        const practice = practiceLink.exec(url);
        if (match || practice) {
            event.preventDefault();
            pending = practice ? {page: practice[1]} : {id: match[1]};
        }
    });
}

module.exports = {register, install, search, related, serve};
