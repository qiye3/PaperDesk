/* 代码作答与运行面板；输入时只保存内容，结果展开不会重建编辑器。 */
window.PaperdeskCodingUI = {
    create({getAttempt, getState, update, flush, mutate, esc, ic, toast, native}) {
        const model = PaperdeskCoding;
        const views = new Map();
        let editorLoading = null;
        let attemptId = null;
        let running = null;

        function dispose() {
            const id = getAttempt()?.id || null;
            if (attemptId !== id) {
                for (const editors of views.values()) {
                    editors.answer?.destroy();
                    editors.full?.destroy();
                }
                views.clear();
                attemptId = id;
            }
        }

        function loadEditor() {
            if (!editorLoading) {
                editorLoading = new Promise((resolve, reject) => {
                    const script = document.createElement('script');
                    script.src = 'vendor/code-editor.js';
                    script.onload = resolve;
                    script.onerror = () => reject(Error('代码编辑器加载失败，请重新打开应用'));
                    document.head.append(script);
                }).catch(error => {
                    editorLoading = null;
                    throw error;
                });
            }
            return editorLoading;
        }

        function resultHTML(entry, question) {
            const result = entry.lastRun;
            if (!result) {
                return '<div class="smallmuted">运行后在这里查看输出</div>';
            }
            const labels = {success: '运行完成', error: '运行错误', timeout: '运行超时', output_limit: '输出超过限制', cancelled: '已停止'};
            const label = result.phase === 'compile' && result.status !== 'success' ? '编译失败' : labels[result.status];
            const changed = result.source !== entry.sources[entry.language] || result.language !== entry.language || result.input !== entry.stdin;
            const expected = question.coding.samples[entry.sampleIndex]?.output;
            let comparison = '';
            if (result.status === 'success' && expected !== undefined && !changed) {
                const matches = result.stdout.replace(/\r\n/g, '\n').trimEnd() === expected.replace(/\r\n/g, '\n').trimEnd();
                comparison = `<span class="${matches ? 'code-match' : 'code-mismatch'}">${matches ? '与样例输出一致' : '与样例输出不同'}</span>`;
            }
            return `<div class="code-run-summary"><strong>${label}</strong><span>${result.durationMs} ms</span>${comparison}${changed ? '<span data-stale>代码或输入已修改，请重新运行</span>' : ''}</div>
                ${result.stdout ? `<pre class="code-output">${esc(result.stdout)}</pre>` : '<div class="smallmuted">无标准输出</div>'}
                ${result.stderr ? `<pre class="code-output code-error">${esc(result.stderr)}</pre>` : ''}
                ${expected !== undefined ? `<details class="code-expected"><summary>样例预期输出</summary><pre class="code-output">${esc(expected)}</pre></details>` : ''}`;
        }

        function html(question, index) {
            const entry = getAttempt().codeAnswers[index];
            const choices = Object.entries(model.languages).map(([language, label]) => `<option value="${language}" ${entry.language === language ? 'selected' : ''}>${label}</option>`).join('');
            const busy = running?.attemptId === getAttempt().id && running.index === index;
            return `<section class="code-workspace" data-code-question="${index}">
                <div class="code-toolbar"><select class="select" data-code-language aria-label="作答语言">${choices}</select>
                    <button class="btn small hidden" data-code-action="scope"></button>
                    <button class="btn small" data-code-action="wrap" aria-label="自动折行" aria-pressed="false" title="开启自动折行" disabled>${ic('wrapText')}</button>
                    <span class="smallmuted" data-code-save-label>单文件 · 自动保存</span>
                    <button class="btn small primary" data-code-action="run" ${!native?.runCode || running ? 'disabled' : ''}>${ic('play')}运行</button>
                    <button class="btn small ${busy ? '' : 'hidden'}" data-code-action="stop">停止</button></div>
                <div class="code-editor-host" aria-label="代码编辑器"></div>
                <details class="code-console" ${entry.lastRun || busy ? 'open' : ''}><summary>输入与运行结果</summary>
                    <div class="code-console-body"><select class="select" data-code-sample aria-label="选择样例"><option value="-1" ${entry.sampleIndex === -1 ? 'selected' : ''}>自定义输入</option>${question.coding.samples.map((sample, sampleIndex) => `<option value="${sampleIndex}" ${entry.sampleIndex === sampleIndex ? 'selected' : ''}>样例 ${sampleIndex + 1}</option>`).join('')}</select>
                    <label class="field"><span data-code-input-label>${entry.language === 'sql' ? '初始化 SQL（建表和数据）' : '标准输入'}</span><textarea data-code-input spellcheck="false" rows="3">${esc(entry.stdin)}</textarea></label>
                    <div data-code-result>${busy ? '<span class="smallmuted">正在运行…</span>' : resultHTML(entry, question)}</div></div></details></section>`;
        }

        function visibleWorkspace(id, index) {
            if (getAttempt()?.id !== id) {
                return null;
            }
            return document.querySelector(`.code-workspace[data-code-question="${index}"]`);
        }

        function updateRunControls() {
            for (const workspace of document.querySelectorAll('.code-workspace')) {
                workspace.querySelector('[data-code-action="run"]').disabled = !native?.runCode || Boolean(running);
                const busy = running?.attemptId === getAttempt()?.id && running.index === Number(workspace.dataset.codeQuestion);
                workspace.querySelector('[data-code-action="stop"]').classList.toggle('hidden', !busy);
            }
        }

        async function runCurrent(question, index) {
            if (running || !native?.runCode) {
                return;
            }
            const id = getAttempt().id;
            const job = {attemptId: id, index};
            running = job;
            updateRunControls();
            const root = visibleWorkspace(id, index);
            root.querySelector('.code-console').open = true;
            root.querySelector('[data-code-result]').textContent = '正在运行…';
            try {
                update(index, () => {}, true);
                if (!await flush()) {
                    const target = visibleWorkspace(id, index);
                    if (target) {
                        target.querySelector('[data-code-result]').textContent = '作答尚未保存，请先重试保存';
                    }
                    return;
                }
                if (getAttempt()?.id !== id || getAttempt().stage !== 'exam' || PaperdeskTiming.isPaused(getAttempt())) {
                    return;
                }
                let result;
                if (job.cancelled) {
                    const answer = getAttempt().codeAnswers[index];
                    result = {
                        status: 'cancelled', phase: 'run', stdout: '', stderr: '', exitCode: null, durationMs: 0,
                        source: answer.sources[answer.language], input: answer.stdin, language: answer.language,
                    };
                } else {
                    result = await native.runCode({attemptId: id, index});
                }
                if (getAttempt()?.id === id && getAttempt().stage === 'exam' && !PaperdeskTiming.isPaused(getAttempt())) {
                    update(index, answer => { answer.lastRun = result; }, false);
                    const target = visibleWorkspace(id, index);
                    if (target) {
                        target.querySelector('[data-code-result]').innerHTML = resultHTML(getAttempt().codeAnswers[index], question);
                    }
                }
            } catch (error) {
                const target = visibleWorkspace(id, index);
                if (target) {
                    target.querySelector('[data-code-result]').textContent = error.message;
                }
            } finally {
                if (running === job) {
                    running = null;
                }
                updateRunControls();
            }
        }

        async function mount(root, question, index) {
            dispose();
            const id = getAttempt().id;
            const current = () => getAttempt()?.id === id && getAttempt().stage === 'exam' && root.isConnected;
            const entry = () => getAttempt().codeAnswers[index];
            const host = root.querySelector('.code-editor-host');
            const scope = root.querySelector('[data-code-action="scope"]');

            function saveSource(language, source) {
                if (getAttempt()?.id !== id || entry().language !== language) {
                    return;
                }
                update(index, answer => { answer.sources[language] = source; }, true);
                const result = entry().lastRun;
                if (!result) {
                    return;
                }
                // 仅在结果变旧或撤销回原代码时更新，保留输出及滚动位置。
                const target = visibleWorkspace(id, index);
                const summary = target?.querySelector('.code-run-summary');
                const changed = result.source !== source || result.language !== language || result.input !== entry().stdin;
                if (summary && changed !== Boolean(summary.querySelector('[data-stale]'))) {
                    refreshResult(target);
                }
            }

            function bindWrapButton(view) {
                const button = root.querySelector('[data-code-action="wrap"]');
                function refresh() {
                    const enabled = PaperdeskCodeEditor.isWrapped(view);
                    button.setAttribute('aria-pressed', String(enabled));
                    button.title = enabled ? '关闭自动折行' : '开启自动折行';
                }
                button.disabled = false;
                button.onclick = () => {
                    PaperdeskCodeEditor.toggleWrap(view);
                    refresh();
                    view.focus();
                };
                refresh();
            }

            function showSource(language, editors) {
                const source = entry().sources[language];
                const section = editors.section;
                const body = section?.extract(source);
                const focused = body != null && !editors.showFull;
                const mode = focused ? 'answer' : 'full';
                const value = focused ? body : source;
                root.querySelector('[data-code-save-label]').textContent = section ? '自动保存' : '单文件 · 自动保存';
                scope.classList.toggle('hidden', body == null);
                scope.textContent = focused ? '完整代码' : '只看作答';
                scope.title = focused ? '查看导入、测试数据和自测代码' : '隐藏预置代码';
                scope.onclick = () => {
                    editors.showFull = focused;
                    showSource(language, editors);
                };

                // 两种范围各自保存光标和撤销记录。另一范围改过代码后，不能复用旧内容。
                let view = editors[mode];
                if (view && view.state.doc.toString() !== value) {
                    view.destroy();
                    view = null;
                }
                if (!view) {
                    view = PaperdeskCodeEditor.create(host, {
                        value, language,
                        lineOffset: focused ? section.lineOffset : 0,
                        onChange(text) {
                            const fullSource = focused ? section.assemble(text) : text;
                            saveSource(language, fullSource);
                            if (!focused && section) {
                                const button = visibleWorkspace(id, index)?.querySelector('[data-code-action="scope"]');
                                button?.classList.toggle('hidden', section.extract(text) == null);
                            }
                        },
                    });
                    editors[mode] = view;
                }
                host.replaceChildren(view.dom);
                bindWrapButton(view);
                view.requestMeasure();
            }

            async function showEditor() {
                try {
                    await loadEditor();
                    if (!current()) {
                        return;
                    }
                    const language = entry().language;
                    const key = id + ':' + index + ':' + language;
                    if (!views.has(key)) {
                        const section = language === 'python' ? model.pythonAnswerSection(question.coding.starter.python) : null;
                        views.set(key, {section, showFull: false});
                    }
                    showSource(language, views.get(key));
                } catch (error) {
                    host.textContent = error.message;
                }
            }
            function refreshResult(target = root) {
                target.querySelector('[data-code-result]').innerHTML = resultHTML(entry(), question);
            }
            root.querySelector('[data-code-language]').onchange = event => {
                const language = event.target.value;
                update(index, answer => {
                    answer.language = language;
                    answer.sources[language] ??= question.coding.starter[language] ?? model.starters[language];
                }, true);
                root.querySelector('[data-code-input-label]').textContent = language === 'sql' ? '初始化 SQL（建表和数据）' : '标准输入';
                refreshResult();
                showEditor();
            };
            root.querySelector('[data-code-input]').oninput = event => {
                update(index, answer => {
                    answer.stdin = event.target.value;
                    if (question.coding.samples[answer.sampleIndex]?.input !== answer.stdin) {
                        answer.sampleIndex = -1;
                    }
                }, false);
                root.querySelector('[data-code-sample]').value = entry().sampleIndex;
                refreshResult();
            };
            root.querySelector('[data-code-sample]').onchange = event => {
                const sampleIndex = Number(event.target.value);
                update(index, answer => {
                    answer.sampleIndex = sampleIndex;
                    if (sampleIndex >= 0) {
                        answer.stdin = question.coding.samples[sampleIndex].input || (answer.language === 'sql' ? question.coding.sqlSetup : '');
                    }
                }, false);
                root.querySelector('[data-code-input]').value = entry().stdin;
                refreshResult();
            };
            root.onclick = async event => {
                const action = event.target.closest('[data-code-action]')?.dataset.codeAction;
                if (action === 'stop') {
                    if (running) {
                        running.cancelled = true;
                    }
                    await native.stopCode();
                } else if (action === 'run') {
                    await runCurrent(question, index);
                }
            };
            await showEditor();
        }

        function settingsHTML() {
            const settings = getState().settings.codeRunner || {};
            return `<div class="panel code-runtime-settings"><h3>代码运行</h3>
                <label class="field"><span>Python 环境</span><div class="actions"><input id="codePythonPath" value="${esc(settings.python || '')}" placeholder="自动选择系统 Python"><button class="btn small" data-code-runtime="python">选择</button></div></label>
                <label class="field"><span>C++ 编译器</span><div class="actions"><input id="codeCppPath" value="${esc(settings.cpp || '')}" placeholder="自动选择 clang++"><button class="btn small" data-code-runtime="cpp">选择</button></div></label>
                <label class="field"><span>运行时间上限（秒）</span><input id="codeTimeout" type="number" min="1" max="60" value="${settings.timeoutSeconds || 10}"></label></div>`;
        }

        function bindSettings() {
            const paths = {python: document.getElementById('codePythonPath'), cpp: document.getElementById('codeCppPath')};
            function persist() {
                return mutate(next => {
                    next.settings.codeRunner = {
                        python: paths.python.value.trim(), cpp: paths.cpp.value.trim(),
                        timeoutSeconds: Math.max(1, Math.min(60, Number(document.getElementById('codeTimeout').value) || 10)),
                    };
                });
            }
            for (const input of [...Object.values(paths), document.getElementById('codeTimeout')]) {
                input.onchange = () => {
                    if (!persist()) {
                        toast('运行设置尚未保存，请重试');
                    }
                };
            }
            for (const button of document.querySelectorAll('[data-code-runtime]')) {
                button.disabled = !native?.pickCodeRuntime;
                button.onclick = async () => {
                    const filename = await native.pickCodeRuntime();
                    if (filename) {
                        paths[button.dataset.codeRuntime].value = filename;
                        persist();
                    }
                };
            }
        }

        return {html, mount, dispose, settingsHTML, bindSettings};
    },
};
