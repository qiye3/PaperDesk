// 只续用本用途目录保存的会话 ID，绝不使用 --last。
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {codexHome, executables} = require('./codex-grader.cjs');
const {atomicWrite} = require('./backup.cjs');

function argumentsFor(config, session, job, images) {
    const args = [
        'exec',
        '--sandbox',
        'read-only',
        ...(session ? ['resume'] : []),
        '--ignore-user-config',
        '--skip-git-repo-check',
        '--disable',
        'shell_tool',
        '--disable',
        'multi_agent',
        '--disable',
        'hooks',
        '--model',
        config.model,
        '-c',
        'model_reasoning_effort=' + JSON.stringify(config.effort),
        '--json',
        '--output-schema',
        path.join(job, 'shape.json'),
        '-o',
        path.join(job, 'result.json'),
    ];
    for (const file of images) args.push('-i', file);
    if (session) {
        args.push(session);
    }
    return [...args, '-'];
}
function run(binary, directory, args, prompt, signal, timeout, profileHome) {
    return new Promise((resolve, reject) => {
        const child = spawn(binary, args, {
            cwd: directory,
            env: {...process.env, CODEX_HOME: profileHome},
            signal,
            timeout,
        });
        let events = '';
        let diagnostic = '';
        child.stdout.on('data', (data) => {
            events += data.toString();
        });
        child.stderr.on('data', (data) => {
            diagnostic = (diagnostic + data.toString()).slice(-2500);
        });
        child.on('error', reject);
        child.stdin.on('error', (error) => {
            if (error.code !== 'EPIPE') {
                reject(error);
            }
        });
        child.on('close', (code) => {
            const id = events.match(/"thread_id"\s*:\s*"([a-f0-9-]{36})"/i)?.[1];
            if (code === 0) {
                resolve(id);
                return;
            }
            const expired =
                /no (?:saved )?(?:session|rollout)|(?:thread|session|rollout).{0,90}(?:not found|does not exist|no rollout)/i.test(
                    diagnostic + events,
                );
            if (/usage_limit|rate_limit|quota exceeded/i.test(diagnostic)) return reject(Error('Codex 额度不足或已限流'));
            if (/unauthorized|login required|401|not logged in/i.test(diagnostic)) {
                return reject(Error(`Codex 登录失效（~/${path.basename(profileHome)}），请在 AI 模型设置中切换配置目录或重新登录`));
            }
            if (/model_not_found|not supported|invalid.*effort/i.test(diagnostic)) return reject(Error('请检查模型和思考强度'));
            reject(Error(expired ? 'missing_session' : 'Codex 请求失败，请检查网络或稍后重试'));
        });
        child.stdin.end(prompt);
    });
}
async function invoke(directory, config, signal, schema, prompt, execute = run, images = [], timeout = 180000) {
    const binary = execute === run ? executables.find(fs.existsSync) : 'codex';
    if (!binary) {
        throw Error('未安装 Codex CLI');
    }
    // 原有 session.txt 属于 .codex，切换目录时不能跨账号续用。
    const profileHome = codexHome();
    const sessionFile = path.basename(profileHome) === '.codex-e' ? 'session-e.txt' : 'session.txt';
    const sessionPath = path.join(directory, sessionFile);
    const prior = fs.existsSync(sessionPath) ? fs.readFileSync(sessionPath, 'utf8').trim() : '';
    const session = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(prior) ? prior : null;
    // 会话目录在重启后仍可解析，单次的格式文件和结果另存，完成后清理。
    const studio = path.join(directory, 'studio');
    fs.mkdirSync(studio, {recursive: true});
    const job = fs.mkdtempSync(path.join(directory, 'request-'));
    try {
        fs.writeFileSync(path.join(job, 'shape.json'), JSON.stringify(schema));
        const start = (id) => execute(binary, studio, argumentsFor(config, id, job, images), prompt, signal, timeout, profileHome);
        let id;
        try {
            id = await start(session);
        } catch (error) {
            if (!session || error.message !== 'missing_session' || signal.aborted) {
                throw error;
            }
            id = await start(null);
        }
        signal.throwIfAborted();
        if (id) {
            atomicWrite(sessionPath, id);
        }
        return JSON.parse(fs.readFileSync(path.join(job, 'result.json'), 'utf8'));
    } finally {
        fs.rmSync(job, {force: true, recursive: true});
    }
}
module.exports = {invoke};
