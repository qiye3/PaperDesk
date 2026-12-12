window.PaperdeskTutorUI = {
    create({getState, esc, mdHTML, mathTypeset, toast, flush}) {
        const bridge = window.paperdesk;
        const tutor = PaperdeskTutor;
        let current;
        let opened;
        let job;
        let failed;
        const drafts = new Map();
        const button = (op, label, css = '') => `<button type="button" class="btn small ${css}" data-help="${op}">${esc(label)}</button>`;

        function attempt(ref) {
            const state = getState();
            return ref.review ? state.attempts.find(a => a.id === ref.attemptId) : state.active;
        }

        function rows(ref) {
            return attempt(ref)?.tutoring?.[ref.index] || [];
        }

        function detach() {
            current = null;
        }

        function mount(record, index, review) {
            if (!bridge?.askTutor || !record || (review ? getState().active : !tutor.allowed(record))) return;
            const host = document.querySelector(review ? '.review-grid' : '.examgrid');
            const bar = document.querySelector(review ? '.review-question-heading' : '.examtop');
            if (!host || !bar) return;
            const key = JSON.stringify([record.id, index, review]);
            const group = JSON.stringify([record.id, review]);
            const ref = {attemptId: record.id, index, review, key, group, host};
            current = ref;
            const toggle = document.createElement('button');
            toggle.className = 'btn small tutor-toggle';
            toggle.textContent = 'AI 辅导';
            toggle.setAttribute('aria-expanded', 'false');
            if (review) bar.append(toggle);
            else bar.querySelector('.examtitle').after(toggle);
            ref.toggle = toggle;
            toggle.onclick = () => {
                opened = opened === group ? null : group;
                draw();
            };
            if (review) {
                const summary = tutor.summary(record, index);
                if (summary) bar.insertAdjacentHTML('afterend', `<p class="smallmuted">${esc(summary)}</p>`);
            }
            if (opened === group) draw();
        }

        function draw() {
            if (!current) return;
            const {host, toggle, group, key, index, review} = current;
            host.querySelector('.tutor-panel')?.remove();
            const open = opened === group;
            host.classList.toggle('tutor-open', open);
            toggle.setAttribute('aria-expanded', String(open));
            if (!open) return;
            const history = rows(current);
            const highest = history.reduce((n, row) => Math.max(n, row.level || 0), 0);
            const config = PaperdeskAI.preferences(getState(), 'tutor');
            const busy = job?.key === key;
            const error = failed?.key === key ? failed.message : '';
            const log = history.map(row => `<article>
                <div class="tutor-label">${row.review ? '复盘 · ' : ''}${esc(row.label)}${row.interrupted ? ' · 已停止' : ''}</div>
                ${row.text ? `<p class="tutor-user">${esc(row.text)}</p>` : ''}
                ${row.reply ? `<div class="doc">${mdHTML(row.reply)}</div>` : ''}
            </article>`).join('');
            const controls = button('first', '带我做第一步', 'primary')
                + (highest < 4 ? button('hint', highest === 3 ? '查看完整解析' : '提示 ' + (highest + 1) + ' · ' + tutor.hints[highest]) : '')
                + button('check', '检查我的过程') + button('knowledge', '相关知识点');
            const summary = review ? '复盘对话不影响成绩' : tutor.summary(attempt(current), index);
            const panel = document.createElement('aside');
            panel.className = 'tutor-panel';
            panel.innerHTML = `<div class="tutor-head"><strong>AI 辅导 · 第 ${index + 1} 题</strong>${button('close','收起')}</div>
                <div class="smallmuted">${esc(summary)}</div>
                <div class="tutor-log">${log}
                ${busy ? `<article><div class="tutor-label">${esc(job.text || job.label)}</div><div class="tutor-stream"></div></article>` : ''}
                ${error ? `<p role="alert">${esc(error)}</p>` : ''}
                ${!log && !busy && !error ? '<p>不知道怎么下笔？先试试「带我做第一步」。写完一步，再让我检查。</p>' : ''}</div>
                <div class="actions">${job ? button('stop', busy ? '停止生成' : '停止另一题的辅导') : controls}</div>
                <textarea rows="2" maxlength="1500" aria-label="向 AI 提问" placeholder="围绕这道题追问…">${esc(drafts.get(key) || '')}</textarea>
                <div class="tutor-head"><span class="smallmuted">${config.model} · ${config.effort}${getState().settings.tutorEconomy ? ' · 省额' : ''}</span>
                <div class="actions">${!job && (error || history.at(-1)?.reply) ? button('retry', '重新提问') : ''}
                ${job ? '' : button('ask','发送','primary')}</div></div>
                <div class="smallmuted">点击请求会向 Codex 发送本题文字、正式电子作答和近期对话，消耗额度。完整解析还会发送参考答案。不发送草稿和附件。</div>`;
            host.append(panel);
            const input = panel.querySelector('textarea');
            input.oninput = () => drafts.set(key, input.value);
            input.onkeydown = event => {
                if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && !job) request('ask');
            };
            panel.onclick = event => {
                const op = event.target.closest('[data-help]')?.dataset.help;
                if (op === 'close') toggle.click();
                else if (op === 'stop') {
                    job.stopped = true;
                    bridge.cancelTutor();
                } else if (op) request(op);
            };
            if (busy) panel.querySelector('.tutor-stream').textContent = job.partial || '正在思考…';
            mathTypeset(panel);
            const list = panel.querySelector('.tutor-log');
            list.scrollTop = list.scrollHeight;
        }

        bridge?.onTutorChunk?.(({id, delta, reused}) => {
            if (!job || job.id !== id) return;
            if (reused) {
                toast('作答未变，已复用上次检查，未请求 Codex');
                return;
            }
            job.partial += delta;
            if (current?.key !== job.key) return;
            const area = current.host.querySelector('.tutor-stream');
            if (area) {
                const log = area.closest('.tutor-log');
                const follow = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
                area.textContent = job.partial;
                if (follow) log.scrollTop = log.scrollHeight;
            }
        });

        async function request(op) {
            if (!current || job) {
                toast('请先停止当前辅导');
                return false;
            }
            const {key, index, review, attemptId} = current;
            const previous = failed?.key === key ? failed : rows(current).at(-1);
            const kind = op === 'retry' ? previous.kind : op;
            const text = op === 'retry' ? previous.text : kind === 'ask' ? drafts.get(key)?.trim() : '';
            if (kind === 'ask' && !text) return toast('请先输入问题');
            const task = {key, index, review, attemptId, kind, text, id: crypto.randomUUID(), partial: '',
                label: tutor.actions[kind] || '渐进提示', retry: op === 'retry' && failed?.key !== key && previous.review === review};
            job = task;
            failed = null;
            if (kind === 'ask' && op !== 'retry') drafts.delete(key);
            if (kind !== 'solution') draw();
            try {
                if (!review && !await flush()) throw Error('请先保存当前作答');
                if (task.stopped || current?.key !== key) return false;
                const history = await bridge.askTutor(task);
                const target = attempt(task);
                if (target?.id === attemptId) {
                    target.tutoring ??= {};
                    target.tutoring[index] = history;
                }
                return true;
            } catch (error) {
                if (kind === 'ask' && !drafts.has(key)) drafts.set(key, text);
                if (kind === 'solution') toast('未能记录查看，请重试');
                else failed = {...task, message: task.stopped ? '已停止' : error.message.split('Error: ').pop()};
                return false;
            } finally {
                job = null;
                draw();
            }
        }

        return {mount, detach, recordSolution: () => request('solution')};
    },
};
