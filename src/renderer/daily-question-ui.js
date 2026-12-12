/* 首页每日一题；按偏好展示题干，作答沿用现有练习与复盘界面。 */
window.PaperdeskDailyUI = {
    create({getState, commit, mutate, render, openModal, closeModal, toast, esc, ic, mdHTML, start, resume, viewAttempt, folderPickerHTML, bindFolderPicker}) {
        const model = PaperdeskDaily;
        let historyPage = 0;
        let displayedDate = '';

        function prepare() {
            const state = getState();
            const date = model.localDate();
            if (state.active || model.get(state, date)) {
                return;
            }
            const next = {...state};
            if (model.choose(next, date)) {
                commit(next);
            }
        }

        function status(record) {
            const attempt = model.attemptFor(getState(), record);
            if (!record.attemptId) {
                return '待作答';
            }
            if (!attempt) {
                return '作答记录已删除';
            }
            if (attempt.stage !== 'done') {
                return attempt.stage === 'upload' ? '补交答案中' : '已暂停';
            }
            const grade = PaperdeskGrading.summary(attempt);
            return grade.complete ? `已完成 · ${grade.score} / ${grade.total} 分` : '已完成 · 待批改';
        }

        function currentRecord() {
            const date = getState().active?.dailyDate || model.localDate();
            return model.get(getState(), date);
        }

        function problemHTML(question) {
            const options = (question.options || []).map((option, index) =>
                `<div class="daily-option"><span>${String.fromCharCode(65 + index)}.</span><div>${mdHTML(option)}</div></div>`).join('');
            const parts = (question.subquestions || []).map((part, index) =>
                `<section class="daily-part"><h3>${index + 1}. ${esc(part.title)}</h3>${problemHTML(part)}</section>`).join('');
            return mdHTML(question.stem) + options + parts;
        }

        function previewHTML(question, attempt) {
            if (question) {
                return `<div class="daily-question doc">${problemHTML(question)}</div>`;
            }
            // 题库原题删除后，已作答的每日题仍可展示归档题目。
            if (attempt) {
                return `<div class="daily-question doc">${attempt.questions.map(problemHTML).join('')}</div>`;
            }
            return '';
        }

        function cardHTML() {
            displayedDate = model.localDate();
            const state = getState();
            const record = currentRecord();
            const attempt = model.attemptFor(state, record);
            const paused = Boolean(state.active);
            const question = state.questions.find(item => item.id === record?.questionId);
            const locked = Boolean(record?.attemptId);
            let action = 'start';
            let label = '开始作答';
            if (attempt?.stage === 'done') {
                action = 'view';
                label = '查看作答';
            } else if (attempt) {
                action = 'resume';
                label = '继续作答';
            }
            const unavailable = !record || locked && !attempt || !locked && !question;
            const settings = model.config(state);
            const scope = settings.folder === 'all' ? '全部题库' : settings.folder;
            const empty = state.questions.length ? '当前范围暂无可选题目' : '先向题库添加一些题目';
            return `<section class="daily-card panel" aria-label="每日一题">
                <div class="daily-heading"><div><span class="daily-label">${ic('sun')}每日一题</span><span class="smallmuted">${esc(record?.date || model.localDate())}</span></div>
                    <div class="actions"><button class="btn small" data-daily-action="history" ${paused ? 'disabled' : ''}>${ic('history')}往期</button>
                        <button class="ib" data-daily-action="settings" aria-label="每日一题设置" title="选题设置" ${paused ? 'disabled' : ''}>${ic('settings')}</button></div></div>
                ${record ? `<h2>${esc(record.title)}</h2><div class="daily-meta"><span>${ic('folder')}${esc(record.folder)}</span><span class="level l${record.level}">L${record.level}</span><span>建议 ${record.minutes} 分钟</span></div>`
                    : `<h2>${empty}</h2><div class="smallmuted">${esc(scope)}</div>`}
                ${settings.showQuestion ? previewHTML(question, attempt) : ''}
                <div class="daily-footer"><span class="daily-status ${attempt?.stage === 'done' ? 'completed' : ''}">${record ? esc(status(record)) : ''}${record && !locked && !question ? ' · 题目已移出题库' : ''}</span>
                    <div class="actions">${!locked ? `<button class="btn small" data-daily-action="swap" ${paused ? 'disabled' : ''}>换一题</button>` : ''}
                    <button class="btn primary" data-daily-action="${action}" ${unavailable ? 'disabled' : ''}>${ic(action === 'view' ? 'book' : 'play')}${label}</button></div></div></section>`;
        }

        function rollover() {
            if (displayedDate !== model.localDate() && document.querySelector('.daily-card') && !document.querySelector('.modal')) {
                render();
            }
        }

        function swap() {
            const next = {...getState()};
            if (!model.choose(next, model.localDate(), true)) {
                toast('当前范围没有其他题目，可调整选题设置');
                return;
            }
            if (commit(next)) {
                render();
            }
        }

        function settingsModal() {
            const settings = model.config(getState());
            const options = (rows, value) => rows.map(([id, label]) => `<option value="${id}" ${id === value ? 'selected' : ''}>${label}</option>`).join('');
            openModal('每日一题设置', `<label class="field"><span>知识目录</span>${folderPickerHTML('dailyFolder', settings.folder === 'all' ? '' : settings.folder, {allowRoot: true, canCreate: false, rootLabel: '全部题库'})}</label>
                <label class="field"><span>难度</span><select id="dailyLevel">${options([['all', '全部难度'], ...[1, 2, 3, 4, 5].map(level => [String(level), 'L' + level])], settings.level)}</select></label>
                <label class="field"><span>选题偏好</span><select id="dailyMode">${options([['mixed', '新题为主，穿插复习'], ['new', '只选未做过的'], ['review', '复习未掌握和错题']], settings.mode)}</select></label>
                ${settingsHTML()}`, () => {
                const selected = {
                    folder: document.getElementById('dailyFolder').value || 'all',
                    level: document.getElementById('dailyLevel').value,
                    mode: document.getElementById('dailyMode').value,
                    showQuestion: document.getElementById('dailyShowQuestion').checked,
                };
                const scopeChanged = ['folder', 'level', 'mode'].some(field => settings[field] !== selected[field]);
                if (!mutate(next => {
                    next.settings.dailyQuestion = selected;
                    const date = model.localDate();
                    if (scopeChanged && !model.get(next, date)?.attemptId) {
                        next.dailyQuestions = (next.dailyQuestions || []).filter(record => record.date !== date);
                        model.choose(next, date);
                    }
                })) {
                    return false;
                }
                render();
                return true;
            }, '保存');
            bindFolderPicker('dailyFolder');
        }

        function settingsHTML() {
            return `<label class="pilltoggle"><input type="checkbox" id="dailyShowQuestion" ${model.config(getState()).showQuestion ? 'checked' : ''}> 首页展示每日题干</label>`;
        }

        function bindSettings() {
            const checkbox = document.getElementById('dailyShowQuestion');
            checkbox.onchange = () => {
                const showQuestion = checkbox.checked;
                if (!mutate(next => {
                    next.settings.dailyQuestion = {...model.config(next), showQuestion};
                })) {
                    checkbox.checked = model.config(getState()).showQuestion;
                }
            };
        }

        function openRecord(date) {
            const state = getState();
            const record = model.get(state, date);
            const attempt = model.attemptFor(state, record);
            if (state.active && state.active.id !== attempt?.id) {
                toast('请先结束当前练习或考试');
                return;
            }
            if (attempt) {
                closeModal();
                if (attempt.stage === 'done') {
                    viewAttempt(attempt.id);
                } else {
                    resume();
                }
                return;
            }
            const question = state.questions.find(item => item.id === record.questionId);
            if (record.attemptId || !question) {
                toast(record.attemptId ? '作答记录已删除' : '题目已移出题库');
                return;
            }
            closeModal();
            // 使用往期记录的原日期开始练习，保持与当天选题相互独立。
            start(question, record.date);
        }

        function historyRowHTML(record) {
            const state = getState();
            const attempt = model.attemptFor(state, record);
            const questionAvailable = state.questions.some(question => question.id === record.questionId);
            let actionHTML = '';
            if (attempt?.stage === 'done') {
                actionHTML = `<button class="btn small" data-daily-history="${esc(attempt.id)}">查看作答</button>`;
            } else if (attempt) {
                actionHTML = `<button class="btn small" data-daily-open="${esc(record.date)}">继续作答</button>`;
            } else if (!record.attemptId) {
                const label = record.date < model.localDate() ? '补做' : '开始作答';
                actionHTML = `<button class="btn small" data-daily-open="${esc(record.date)}" ${questionAvailable ? '' : 'disabled title="题目已移出题库"'}>${label}</button>`;
            }
            const unavailable = !record.attemptId && !questionAvailable;
            return `<div class="daily-history-row"><div><strong>${esc(record.date)}</strong><span>${esc(record.title)}</span><small>${esc(status(record))}${unavailable ? ' · 题目已移出题库' : ''}</small></div>${actionHTML}</div>`;
        }

        function historyModal() {
            const records = [...(getState().dailyQuestions || [])].sort((left, right) => right.date.localeCompare(left.date));
            const pagination = PaperdeskLibrary.pageOf(records, historyPage, 14);
            historyPage = pagination.page;
            openModal('每日一题 · 往期', `<div class="daily-history">${pagination.rows.map(historyRowHTML).join('') || '<div class="empty">暂无每日记录</div>'}</div>
                ${pagination.pages > 1 ? `<div class="list-pagination"><button class="btn small" data-daily-history-page="-1" ${historyPage === 0 ? 'disabled' : ''}>‹</button><span>${historyPage + 1} / ${pagination.pages}</span><button class="btn small" data-daily-history-page="1" ${historyPage + 1 === pagination.pages ? 'disabled' : ''}>›</button></div>` : ''}`, null);
            document.getElementById('modalCancel').textContent = '关闭';
        }

        document.addEventListener('click', event => {
            const action = event.target.closest('[data-daily-action]')?.dataset.dailyAction;
            const historyId = event.target.closest('[data-daily-history]')?.dataset.dailyHistory;
            const historyDate = event.target.closest('[data-daily-open]')?.dataset.dailyOpen;
            const page = event.target.closest('[data-daily-history-page]')?.dataset.dailyHistoryPage;
            if (historyDate) {
                openRecord(historyDate);
                return;
            }
            if (historyId) {
                closeModal();
                viewAttempt(historyId);
                return;
            }
            if (page) {
                historyPage += Number(page);
                historyModal();
                return;
            }
            if (!action) {
                return;
            }
            if (action === 'history') {
                historyPage = 0;
                historyModal();
            } else if (action === 'settings') {
                settingsModal();
            } else if (action === 'swap') {
                swap();
            } else if (action === 'resume') {
                resume();
            } else if (action === 'view') {
                viewAttempt(model.attemptFor(getState(), currentRecord()).id);
            } else if (action === 'start') {
                openRecord(currentRecord().date);
            }
        });

        return {prepare, cardHTML, rollover, settingsHTML, bindSettings};
    },
};
