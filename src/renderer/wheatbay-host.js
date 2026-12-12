/* 农场页关闭后，宿主仅保留本机开关和独立存档。 */
(function (root) {
    const enabledKey = 'paperdesk.wheatbay.enabledSince';
    const pendingKey = 'paperdesk.wheatbay.pending';
    const saveKey = 'paperdesk.wheatbay.save.v1';

    function enabled() {
        return Number(localStorage.getItem(enabledKey)) > 0;
    }

    function settingsHTML() {
        return `<div class="panel"><h3>可选扩展</h3>
            <label class="pilltoggle"><input type="checkbox" id="wheatbayToggle" ${enabled() ? 'checked' : ''}>麦穗湾农场</label>
            ${enabled() ? '<button class="btn small" data-page="wheatbay">进入农场</button>' : ''}
        </div>`;
    }

    function toggle(checked, attempts) {
        if (checked) {
            localStorage.setItem(enabledKey, String(Date.now()));
        } else {
            // 先保留还未回岛查看的邮包。关闭期间不积累新的奖励。
            const stamps = letters(
                attempts,
                Number(localStorage.getItem(enabledKey)),
                PaperdeskDaily.localDate,
            );
            const pending = JSON.parse(localStorage.getItem(pendingKey) || '[]');
            localStorage.setItem(pendingKey, JSON.stringify([...new Set([...pending, ...stamps])]));
            localStorage.removeItem(enabledKey);
        }
    }

    function pageHTML() {
        return '<iframe id="wheatbay" title="麦穗湾农场" sandbox="allow-scripts allow-downloads" src="vendor/wheatbay.html" style="flex:1;width:100%;min-height:0;border:0"></iframe>';
    }

    function studyKind(attempt) {
        const kind = attempt.training?.kind;
        if (kind === 'rush' || kind === 'calc') {
            return kind;
        }
        if (kind === 'mock' || (attempt.paperId && !attempt.practice)) {
            return 'mock';
        }
        return 'practice';
    }

    // 每种训练每天一封信。日期和类别足够去重，题目、答案、附件和分数均留在主界面。
    function letters(attempts, since, localDate) {
        const stamps = new Set();
        for (const attempt of attempts) {
            if (attempt.stage !== 'done' || !(attempt.start >= since) || !attempt.finishTime) {
                continue;
            }
            const answered = attempt.answers.some(
                (answer, index) => answer.trim() || attempt.attachments?.[index]?.length,
            );
            if (answered) {
                const date = localDate(new Date(attempt.finishTime));
                stamps.add(date + '/' + studyKind(attempt));
            }
        }
        return [...stamps];
    }

    function connect({getState, busy, launch, toast}) {
        window.addEventListener('message', (event) => {
            const frame = document.getElementById('wheatbay');
            if (!frame || event.source !== frame.contentWindow || !enabled() || busy()) {
                return;
            }
            const state = getState();
            if (state.active) {
                return;
            }
            const request = event.data?.wheatbay;
            if (request === 'ready') {
                const training = state.settings.training;
                frame.contentWindow.postMessage(
                    {
                        wheatbay: 'welcome',
                        save: localStorage.getItem(saveKey),
                        letters: [
                            ...JSON.parse(localStorage.getItem(pendingKey) || '[]'),
                            ...letters(
                                state.attempts,
                                Number(localStorage.getItem(enabledKey)),
                                PaperdeskDaily.localDate,
                            ),
                        ],
                        calcMinutes: Number(training?.calc?.minutes || 5),
                        rushMinutes: Number(training?.rush?.minutes || 15),
                        autoGrade: Boolean(training?.rush?.autoGrade),
                    },
                    '*',
                );
            } else if (request === 'save') {
                try {
                    localStorage.setItem(saveKey, event.data.save);
                    localStorage.removeItem(pendingKey);
                } catch {
                    toast('农场存档写入失败，请检查本机存储空间');
                }
            } else if (['calc', 'rush', 'practice', 'mock'].includes(request)) {
                launch(request);
            }
        });
    }

    if (typeof module === 'object') {
        module.exports = {letters};
    } else {
        root.PaperdeskWheatbay = {enabled, toggle, settingsHTML, pageHTML, connect};
    }
})(globalThis);
