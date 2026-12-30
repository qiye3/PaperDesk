/* 复盘和题库共用订正编辑器；输入只更新当前编辑器，延迟提交并保留失败恢复稿。 */
window.PaperdeskCorrectionEditor = {
    create({getState, saveCorrection, esc, editorHTML, initEditor, disposeEditor, readFormDraft, persistFormDraft, forgetRecoveryDraft, onSaved}) {
        const sources = new Map();
        const sessions = new Map();
        let serial = 0;

        function html(metadata, code) {
            const snippet = code?.body;
            sources.set(metadata.id, {metadata, snippet});
            const record = (getState().corrections || []).find(item => item.id === metadata.id);
            const draft = readFormDraft(metadata.id);
            const content = draft?.editors.correctionEditor.value ?? record?.content ?? '';
            const completed = draft?.fields.completed.value ?? record?.completed ?? false;
            const importButton = snippet?.trim() && !content && !completed
                ? '<button class="btn small" data-correction-action="importCode" title="仅带入原始作答函数，不含预置测试">带入作答</button>'
                : '';
            const editorId = 'correctionEditor-' + (++serial);
            return `<div class="correction-editor" data-correction-id="${esc(metadata.id)}" data-editor-id="${editorId}">
                <div class="correction-heading"><strong>我的订正</strong>${importButton}<button class="btn small ${completed ? 'on' : ''}" data-correction-action="complete" aria-pressed="${completed}">${completed ? '已完成订正' : '标为订正完成'}</button></div>
                ${editorHTML(editorId, content, '写下订正过程、错因或总结…')}
                <div class="correction-footer"><span class="correction-save-status smallmuted" role="status">${draft ? '有未保存的订正' : record ? '已保存' : ''}</span>
                    <span class="smallmuted" data-reward-status>${esc(PaperdeskWheatbay.correctionReward(metadata))}</span>
                    <button class="btn small ${draft ? '' : 'hidden'}" data-correction-action="retry">重试保存</button></div>
            </div>`;
        }

        function flush(session) {
            clearTimeout(session.timer);
            if (!session.dirty) {
                return true;
            }
            const draft = {
                fields: {completed: {value: session.completed}},
                editors: {correctionEditor: {value: session.content, mode: session.editor.mode}},
            };
            persistFormDraft(session.metadata.id, draft);
            const accepted = saveCorrection(session.metadata, session.content, session.completed);
            session.root.querySelector('.correction-save-status').textContent = accepted ? '已保存' : '保存失败，订正已保留，可重试';
            session.root.querySelector('[data-correction-action="retry"]').classList.toggle('hidden', accepted);
            if (accepted) {
                session.dirty = false;
                forgetRecoveryDraft(session.metadata.id);
                if (session.completed) {
                    session.root.querySelector('[data-reward-status]').textContent =
                        PaperdeskWheatbay.correctionReward(session.metadata, true);
                }
                onSaved?.();
            }
            return accepted;
        }

        function mount(container) {
            for (const root of container.querySelectorAll('.correction-editor')) {
                const {metadata, snippet} = sources.get(root.dataset.correctionId);
                if (sessions.get(metadata.id)?.root === root) {
                    continue;
                }
                const details = root.closest('.library-correction');
                if (details && !details.open) {
                    details.ontoggle = () => {
                        if (details.open && details.isConnected) {
                            mount(details);
                        }
                    };
                    continue;
                }
                const record = (getState().corrections || []).find(item => item.id === metadata.id);
                const draft = readFormDraft(metadata.id);
                const session = {
                    root, metadata,
                    content: draft?.editors.correctionEditor.value ?? record?.content ?? '',
                    completed: draft?.fields.completed.value ?? record?.completed ?? false,
                    dirty: Boolean(draft),
                };
                const importCode = root.querySelector('[data-correction-action="importCode"]');
                session.editor = initEditor(root.dataset.editorId, session.content, value => {
                    session.content = value;
                    if (importCode) {
                        importCode.classList.toggle('hidden', Boolean(value || session.completed));
                    }
                    session.dirty = true;
                    root.querySelector('.correction-save-status').textContent = '未保存';
                    clearTimeout(session.timer);
                    session.timer = setTimeout(() => flush(session), 450);
                });
                sessions.set(metadata.id, session);
                if (importCode) {
                    importCode.onclick = () => {
                        if (session.content || session.completed) {
                            return;
                        }
                        root.querySelector('[data-mode="rich"]').click();
                        const rich = session.editor.rich;
                        rich.innerHTML = PaperdeskCode.render(snippet, 'python');
                        rich.dispatchEvent(new Event('input', {bubbles: true}));
                        rich.focus();
                    };
                }
                root.querySelector('[data-correction-action="complete"]').onclick = event => {
                    session.completed = !session.completed;
                    if (importCode) {
                        importCode.classList.toggle('hidden', Boolean(session.content || session.completed));
                    }
                    session.dirty = true;
                    const button = event.currentTarget;
                    button.textContent = session.completed ? '已完成订正' : '标为订正完成';
                    button.setAttribute('aria-pressed', String(session.completed));
                    button.classList.toggle('on', session.completed);
                    flush(session);
                };
                root.querySelector('[data-correction-action="retry"]').onclick = () => flush(session);
                root.addEventListener('focusout', event => {
                    if (!root.contains(event.relatedTarget)) {
                        flush(session);
                    }
                });
            }
        }

        function flushAll(detach = false) {
            let accepted = true;
            for (const session of sessions.values()) {
                if (!flush(session)) {
                    accepted = false;
                }
            }
            if (detach) {
                for (const session of sessions.values()) {
                    disposeEditor(session.root.dataset.editorId);
                }
                sessions.clear();
                sources.clear();
            }
            return accepted;
        }

        window.addEventListener('beforeunload', () => flushAll());
        return {html, mount, flushAll};
    },
};
