/* 代码题配置和作答格式共用；代码原文独立保存，历史答案使用 Markdown 代码块。 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PaperdeskCoding = api;
    }
})(globalThis, () => {
    const languages = {python: 'Python', cpp: 'C++', sql: 'SQL · SQLite'};
    const categories = {algorithm: '算法与数据结构', implementation: '手写实现', data: '数据处理', sql: 'SQL'};
    const starters = {
        python: 'import sys\n\n\ndef solve():\n    data = sys.stdin.read().strip()\n    # 在这里编写解答\n\n\nif __name__ == "__main__":\n    solve()\n',
        cpp: '#include <iostream>\n#include <vector>\n#include <string>\n#include <algorithm>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    // 在这里编写解答\n    return 0;\n}\n',
        sql: '-- 在这里编写查询\nSELECT 1;\n',
    };

    function normalize(value = {}) {
        const category = value.category || 'algorithm';
        const language = value.language || (category === 'sql' ? 'sql' : 'python');
        const result = {
            category, language,
            starter: {...value.starter},
            samples: (value.samples || []).map(sample => ({input: sample.input || '', output: sample.output ?? ''})),
            sqlSetup: value.sqlSetup || '',
        };
        validateConfig(result);
        return result;
    }

    function validateConfig(config) {
        if (!config || !Object.hasOwn(languages, config.language) || !Object.hasOwn(categories, config.category)
            || !config.starter || typeof config.starter !== 'object' || Array.isArray(config.starter)
            || Object.entries(config.starter).some(([language, source]) => !Object.hasOwn(languages, language) || typeof source !== 'string')
            || !Array.isArray(config.samples) || config.samples.some(sample => typeof sample.input !== 'string' || typeof sample.output !== 'string')
            || typeof config.sqlSetup !== 'string') {
            throw Error('代码题配置无效');
        }
    }

    function initial(question) {
        const config = normalize(question.coding);
        return {
            language: config.language,
            sources: {[config.language]: config.starter[config.language] ?? starters[config.language]},
            stdin: config.samples[0]?.input || (config.language === 'sql' ? config.sqlSetup : ''),
            sampleIndex: config.samples.length ? 0 : -1,
        };
    }

    function initialize(attempt) {
        if (attempt.questions.some(question => question.type === '代码题')) {
            attempt.codeAnswers = attempt.questions.map(question => question.type === '代码题' ? initial(question) : null);
        }
    }

    function validateAnswer(answer) {
        if (!answer || !Object.hasOwn(languages, answer.language) || !answer.sources || typeof answer.sources !== 'object'
            || Array.isArray(answer.sources) || typeof answer.sources[answer.language] !== 'string'
            || Object.entries(answer.sources).some(([language, source]) => !Object.hasOwn(languages, language) || typeof source !== 'string' || source.length > 262144)
            || typeof answer.stdin !== 'string' || answer.stdin.length > 65536 || !Number.isInteger(answer.sampleIndex)) {
            throw Error('代码作答结构无效或内容过长');
        }
        const run = answer.lastRun;
        if (run !== undefined && (!run || !['success', 'error', 'timeout', 'output_limit', 'cancelled'].includes(run.status)
            || !['compile', 'run'].includes(run.phase) || !Object.hasOwn(languages, run.language)
            || ['stdout', 'stderr', 'source', 'input'].some(field => typeof run[field] !== 'string')
            || !Number.isFinite(run.durationMs) || run.durationMs < 0
            || run.exitCode !== null && !Number.isInteger(run.exitCode))) {
            throw Error('代码运行记录无效');
        }
    }

    // 只从原题模板定位手写区。作答时删掉 TODO、补上辅助函数也不会移动边界。
    function pythonAnswerSection(starter) {
        if (!starter) {
            return null;
        }
        const lines = starter.split('\n');
        const isTask = line => /^[ \t]+#\s*TODO\b/i.test(line);
        const first = lines.findIndex(isTask);
        const last = lines.findLastIndex(isTask);
        let start = lines.findLastIndex((line, index) => index < first && /^(?:class|def|async def)\s/.test(line));
        let end = lines.findIndex((line, index) => index > last && /^\S/.test(line));
        if (start < 0 || end < 0) {
            return null;
        }
        while (start > 0 && lines[start - 1].startsWith('@')) {
            start--;
        }
        while (end > last && !lines[end - 1].trim()) {
            end--;
        }
        const prefix = lines.slice(0, start).join('\n') + (start ? '\n' : '');
        const suffix = '\n' + lines.slice(end).join('\n');
        if (!/\b(?:check_solution\w*|test_solution|run_tests|check_or_skip|try_check)\s*\(/.test(suffix)) {
            return null;
        }
        return {
            lineOffset: start,
            extract(source) {
                // 完整模式下改过预置代码时，不隐藏这些修改，也不拿原始模板覆盖。
                if (source.length < prefix.length + suffix.length || !source.startsWith(prefix) || !source.endsWith(suffix)) {
                    return null;
                }
                return source.slice(prefix.length, -suffix.length);
            },
            assemble(body) {
                return prefix + body + suffix;
            },
        };
    }

    function markdown(answer) {
        const source = answer.sources[answer.language];
        if (!source.trim()) {
            return '';
        }
        const markers = source.match(/`+/g) || [];
        const fenceLength = markers.reduce((length, marker) => Math.max(length, marker.length + 1), 3);
        const fence = '`'.repeat(fenceLength);
        return `${fence}${answer.language}\n${source}${source.endsWith('\n') ? '' : '\n'}${fence}`;
    }

    function validateState(state) {
        for (const question of [...state.questions, ...(state.trash || []), ...state.papers.flatMap(paper => paper.questions || [])]) {
            for (const item of [question, ...(question.subquestions || [])]) {
                if (item.type === '代码题') {
                    normalize(item.coding);
                }
            }
        }
        for (const attempt of [...state.attempts, ...(state.active ? [state.active] : [])]) {
            if (attempt.codeAnswers === undefined) {
                continue;
            }
            if (!Array.isArray(attempt.codeAnswers) || attempt.codeAnswers.length !== attempt.questions.length) {
                throw Error('代码作答数组不完整');
            }
            attempt.codeAnswers.forEach((answer, index) => {
                if (attempt.questions[index].type === '代码题') {
                    validateAnswer(answer);
                } else if (answer !== null) {
                    throw Error('普通题目不能包含代码作答');
                }
            });
        }
    }

    return {languages, categories, starters, normalize, initial, initialize, validateAnswer, pythonAnswerSection, markdown, validateState};
});
