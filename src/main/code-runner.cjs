/* 单次运行在独立临时目录和 macOS 沙箱中执行；仅点击运行时启动进程。 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn} = require('node:child_process');
const Coding = require('../shared/coding.js');
const Timing = require('../shared/exam-timing.js');
const Sections = require('../shared/sections.js');

const outputLimit = 65536;
const sqlRunner = `import sqlite3, sys
connection = sqlite3.connect(":memory:")
connection.executescript(sys.stdin.read())
with open(sys.argv[1], encoding="utf-8") as source:
    cursor = connection.execute(source.read())
if cursor.description:
    for row in cursor:
        print("\\t".join("NULL" if value is None else str(value) for value in row))
else:
    connection.commit()
    print("受影响行数:", cursor.rowcount)
`;

function executable(configured, defaults, label) {
    const candidates = configured ? [configured] : defaults;
    for (const candidate of candidates) {
        if (!path.isAbsolute(candidate)) {
            throw Error(label + '路径须为绝对路径');
        }
        try {
            fs.accessSync(candidate, fs.constants.X_OK);
            if (fs.statSync(candidate).isFile()) {
                return candidate;
            }
        } catch (error) {
            if (!['ENOENT', 'EACCES'].includes(error.code)) {
                throw error;
            }
        }
    }
    throw Error('找不到' + label + '，请在设置中选择可执行文件');
}

function runtimePrefix(filename) {
    const directory = path.dirname(filename);
    return path.basename(directory) === 'bin' ? path.dirname(directory) : directory;
}

function sandboxProfile(directory, runtime) {
    const readable = [directory, runtimePrefix(runtime), runtimePrefix(fs.realpathSync(runtime))];
    const exceptions = [...new Set(readable)].map(prefix => `(require-not (subpath ${JSON.stringify(prefix)}))`).join(' ');
    return `(version 1)
(allow default)
(deny network*)
(deny appleevent-send)
(deny file-write* (require-all (require-not (subpath ${JSON.stringify(directory)})) (require-not (literal "/dev/null"))))
(deny file-read* (require-all
    (require-any (subpath "/Users") (subpath "/Volumes") (subpath "/private/tmp") (subpath "/private/var/folders"))
    ${exceptions}))
`;
}

function execute(command, args, {directory, input = '', signal, timeout}) {
    if (signal.aborted) {
        return Promise.resolve({status: 'cancelled', stdout: '', stderr: '', exitCode: null, durationMs: 0});
    }
    const profile = path.join(directory, 'sandbox.sb');
    fs.writeFileSync(profile, sandboxProfile(directory, command));
    return new Promise(resolve => {
        const started = Date.now();
        const child = spawn('/usr/bin/sandbox-exec', ['-f', profile, command, ...args], {
            cwd: directory, detached: true,
            env: {
                PATH: '/usr/bin:/bin:/usr/sbin:/sbin', LANG: 'en_US.UTF-8', TMPDIR: directory,
                PYTHONNOUSERSITE: '1', PYTHONDONTWRITEBYTECODE: '1', PYTHONUNBUFFERED: '1',
                CLANG_MODULE_CACHE_PATH: path.join(directory, 'modules'),
            },
            stdio: ['pipe', 'pipe', 'pipe'],
        });
        const chunks = {stdout: [], stderr: []};
        let bytes = 0;
        let status = null;
        let finished = false;
        function stop(reason) {
            status ||= reason;
            if (child.pid) {
                try {
                    process.kill(-child.pid, 'SIGKILL');
                } catch (error) {
                    if (error.code !== 'ESRCH') {
                        throw error;
                    }
                }
            }
        }
        function collect(stream, data) {
            const remaining = Math.max(0, outputLimit - bytes);
            chunks[stream].push(data.subarray(0, remaining));
            bytes += data.length;
            if (bytes > outputLimit) {
                stop('output_limit');
            }
        }
        const timer = setTimeout(() => stop('timeout'), timeout);
        const cancel = () => stop('cancelled');
        signal.addEventListener('abort', cancel, {once: true});
        child.stdout.on('data', data => collect('stdout', data));
        child.stderr.on('data', data => collect('stderr', data));
        child.stdin.on('error', error => {
            if (error.code !== 'EPIPE') {
                chunks.stderr.push(Buffer.from(error.message));
            }
        });
        function finish(exitCode, error, signalName) {
            if (finished) {
                return;
            }
            finished = true;
            clearTimeout(timer);
            signal.removeEventListener('abort', cancel);
            resolve({
                status: status || (exitCode === 0 ? 'success' : 'error'),
                stdout: Buffer.concat(chunks.stdout).toString('utf8'),
                stderr: Buffer.concat(chunks.stderr).toString('utf8') + (error ? error.message : '') + (signalName && !status ? '\n进程终止：' + signalName : ''),
                exitCode, durationMs: Date.now() - started,
            });
        }
        child.on('error', error => finish(null, error));
        child.on('close', (exitCode, signalName) => finish(exitCode, null, signalName));
        child.stdin.end(input);
    });
}

function createCodeRunner(getState) {
    let running = null;

    function cancel() {
        running?.controller.abort();
    }

    function cancelIfInactive() {
        const attempt = getState()?.active;
        if (running && (attempt?.id !== running.attemptId || attempt.stage !== 'exam' || Timing.isPaused(attempt)
            || attempt.index !== running.index || !Sections.allowed(attempt, running.index))) {
            cancel();
        }
    }

    async function run({attemptId, index}) {
        const state = getState();
        const attempt = state?.active;
        if (!attempt || attempt.id !== attemptId || attempt.stage !== 'exam' || Timing.isPaused(attempt)
            || index !== attempt.index || !Sections.allowed(attempt, index) || attempt.questions[index]?.type !== '代码题') {
            throw Error('请在当前代码题的作答界面运行');
        }
        if (running) {
            throw Error('已有程序正在运行');
        }
        const answer = structuredClone(attempt.codeAnswers[index]);
        Coding.validateAnswer(answer);
        const source = answer.sources[answer.language];
        if (!source.trim()) {
            throw Error('请先编写代码');
        }
        if (process.platform !== 'darwin' || !fs.existsSync('/usr/bin/sandbox-exec')) {
            throw Error('当前运行器需要 macOS');
        }
        const settings = state.settings.codeRunner || {};
        const runtime = answer.language === 'cpp'
            ? executable(settings.cpp, ['/Library/Developer/CommandLineTools/usr/bin/clang++', '/usr/bin/clang++', '/usr/bin/g++'], 'C++ 编译器')
            : executable(settings.python, ['/Library/Developer/CommandLineTools/usr/bin/python3', '/usr/bin/python3', '/opt/homebrew/bin/python3', '/usr/local/bin/python3'], 'Python');
        const directory = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'paperdesk-code-')));
        const controller = new AbortController();
        running = {attemptId, index, controller};
        const options = {directory, signal: controller.signal, timeout: Math.max(1, Math.min(60, Number(settings.timeoutSeconds) || 10)) * 1000, input: answer.stdin};
        try {
            let result;
            if (answer.language === 'cpp') {
                const filename = path.join(directory, 'answer.cpp');
                const binary = path.join(directory, 'answer');
                fs.writeFileSync(filename, source);
                const compilerArgs = ['-std=c++20', '-O2', '-fno-modules'];
                const sdk = ['/Library/Developer/CommandLineTools/SDKs/MacOSX.sdk', '/Applications/Xcode.app/Contents/Developer/Platforms/MacOSX.platform/Developer/SDKs/MacOSX.sdk'].find(candidate => fs.existsSync(candidate));
                if (sdk) {
                    compilerArgs.push('-isysroot', sdk);
                }
                compilerArgs.push(filename, '-o', binary);
                const compilation = await execute(runtime, compilerArgs, {...options, input: '', timeout: 30000});
                if (compilation.status !== 'success') {
                    return {...compilation, phase: 'compile', source, input: answer.stdin, language: answer.language};
                }
                result = await execute(binary, [], options);
            } else if (answer.language === 'sql') {
                const filename = path.join(directory, 'answer.sql');
                const launcher = path.join(directory, 'query.py');
                fs.writeFileSync(filename, source);
                fs.writeFileSync(launcher, sqlRunner);
                result = await execute(runtime, [launcher, filename], options);
            } else {
                const filename = path.join(directory, 'answer.py');
                fs.writeFileSync(filename, source);
                result = await execute(runtime, ['-u', filename], options);
            }
            return {...result, phase: 'run', source, input: answer.stdin, language: answer.language};
        } finally {
            running = null;
            fs.rmSync(directory, {recursive: true, force: true});
        }
    }

    return {run, cancel, cancelIfInactive};
}

module.exports = {createCodeRunner};
