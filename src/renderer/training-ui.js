window.PaperdeskTrainingUI = (() => {
    const model = PaperdeskTraining;
    const find = selector => document.querySelector(selector);
    const defaults = {
        calc: {minutes: 5, topic: '', instant: false},
        rush: {
            minutes: 15, pressure: '紧张', strategy: '随机', folder: '', tag: '', level: '',
            defaultMode: 'electronic', elapsed: true, remind: true, suggest: true,
        },
    };

    function summary(attempt, result, fmtTime, esc) {
        if (!attempt.training) {
            return esc(attempt.title);
        }
        const answered = attempt.answers.filter((answer, index) =>
            answer.trim() || attempt.attachments?.[index]?.length).length;
        const parts = [esc(attempt.title), fmtTime(attempt.elapsed), '已答 ' + answered + '/' + result.count];
        if (attempt.training.kind === 'calc') {
            const rate = result.complete ? Math.round(result.outcomes.correct * 100 / result.count) + '%' : '待复核';
            parts.push('正确率 ' + rate, '跳过 ' + attempt.marks.filter(Boolean).length);
            parts.push('平均 ' + (attempt.elapsed / result.count).toFixed(1) + ' 秒');
        }
        return parts.join(' · ');
    }

    function create({getState, getExam, render, save, esc, btn, opts, toast, openModal,
        beginExam, answerChanged, finishExam, fmtTime, mathTypeset, formula, closeModal, examNow,
        isAnswered, sectionAllowed, folders, busy}) {
        function preferences(kind) {
            return {...defaults[kind], ...getState().settings.training?.[kind]};
        }

        function home() {
            const speed = preferences('calc');
            const rush = preferences('rush');
            function card(kind, title, description, action, label) {
                const settings = kind === 'mock' ? '' : btn('设置', null, 'trainingSettings:' + kind, 'small');
                return `<section class="panel quick-card ${kind}">
                    <div><h3>${title}</h3>${settings}</div>
                    <p>${esc(description)}</p>${btn(label, 'play', action)}
                </section>`;
            }
            return `<div class="quick-training">
                ${card('calc', '计算速练', speed.minutes + ' 分钟 · ' + (speed.topic || '混合计算'), 'trainingStart:calc', '开始速练')}
                ${card('rush', '限时抢分', rush.minutes + ' 分钟 · ' + rush.pressure + ' · ' + rush.strategy, 'trainingStart:rush', '开始挑战')}
                ${card('mock', '模拟考试', '按试卷计时 · 可选实战模式', 'goPapers', '选择试卷')}
            </div>`;
        }

        function toggle(key, label, enabled) {
            return `<label class="pilltoggle"><input id="${key}" type="checkbox" ${enabled ? 'checked' : ''}>${label}</label>`;
        }

        function configure(kind) {
            const state = getState();
            const config = preferences(kind);
            const speed = kind === 'calc';
            function select(key, label, values, empty) {
                const entries = values.map(value => Array.isArray(value) ? value : [value, value]);
                if (empty) {
                    entries.unshift(['', empty]);
                }
                return `<label class="field">${label}<select class="select" id="${key}">${opts(entries, config[key])}</select></label>`;
            }
            function rushFields() {
                const tags = new Set(state.questions.filter(question => !question.deletedAt).flatMap(PaperdeskTags.questionTags));
                return select('pressure', '时间压力', Object.keys(model.pressure))
                    + select('folder', '题库目录（含子目录）', folders(), '全部目录')
                    + select('tag', '标签', [...tags].sort(), '全部标签')
                    + select('level', '难度', ['基础', '进阶', '困难'], '混合')
                    + select('strategy', '抽题策略', ['随机', '优先未做', '优先错题'])
                    + select('defaultMode', '默认作答方式', [['electronic', '电子'], ['paper', '纸笔'], ['mixed', '混合']])
                    + toggle('elapsed', '显示本题耗时', config.elapsed)
                    + toggle('suggest', '显示建议用时', config.suggest)
                    + toggle('remind', '超时提醒', config.remind);
            }
            const fields = speed ? select('topic', '专题', model.topics, '混合计算') + toggle('instant', '每题即时反馈', config.instant) : rushFields();
            const duration = speed ? select('minutes', '时长（分钟）', [3, 5, 10, 15])
                : `<label class="field">时长（分钟）<input class="input" id="minutes" type="number" min="1" max="1440" required list="durations" value="${config.minutes}">
                    <datalist id="durations">${[5, 10, 15, 20, 30, 45].map(value => `<option value="${value}"></option>`).join('')}</datalist></label>`;
            const note = speed ? '不限题量，支持小数、分数和四则运算。' : '按时长的 80%、100%、150%、200% 抽题，综合题整组抽取。';
            openModal(speed ? '计算速练设置' : '限时抢分设置',
                `<form id="trainingOptions" class="grid2">${duration}${fields}</form><p>${note} 开始后禁止暂停。</p>`, () => {
                    const form = find('#trainingOptions');
                    if (!form.reportValidity()) {
                        return false;
                    }
                    for (const field of form.elements) {
                        config[field.id] = field.type === 'checkbox' ? field.checked : field.value;
                    }
                    config.minutes = Number(config.minutes);
                    const previous = state.settings.training;
                    state.settings.training = {...previous, [kind]: config};
                    if (!save()) {
                        state.settings.training = previous;
                        return false;
                    }
                    render();
                });
            find('#trainingOptions').onsubmit = event => event.preventDefault();
        }

        function start(kind) {
            if (getExam()) {
                return;
            }
            const rules = {...preferences(kind), kind, allowPause: false};
            if (kind === 'calc') {
                rules.seed = crypto.getRandomValues(new Uint32Array(1))[0];
                beginExam([model.calculation(rules, 0)], '计算速练 · ' + (rules.topic || '混合计算'),
                    rules.minutes, false, false, null, true, '', rules);
                return;
            }
            const draw = model.draw(getState(), rules);
            if (!draw.questions.length) {
                configure(kind);
                toast('当前范围没有可用题目，请调整筛选');
                return;
            }
            function launch() {
                beginExam(draw.questions, '限时抢分 · ' + rules.pressure, rules.minutes, false, false, null, false, '', rules);
            }
            if (draw.minutes < draw.target * 0.8 || draw.minutes > draw.target * 2) {
                openModal('题量与目标不匹配', `<p>可用 ${draw.questions.length} 题，建议用时 ${draw.minutes} 分钟。倒计时仍为 ${rules.minutes} 分钟。</p>`, () => {
                    closeModal();
                    launch();
                }, '继续开考');
                return;
            }
            launch();
        }

        function paperDialog(paper, questions) {
            const labels = {fullToggle: '进入全屏', trackFocus: '记录切屏', noPause: '禁止暂停',
                elapsed: '显示本题耗时', suggest: '显示建议用时', remind: '超时提醒'};
            const presets = {
                日常训练: ['elapsed', 'suggest', 'remind'],
                严格训练: ['fullToggle', 'trackFocus', 'noPause', 'elapsed'],
                实战模拟: ['fullToggle', 'trackFocus', 'noPause'],
            };
            const score = questions.reduce((sum, question) => sum + question.score, 0);
            const options = Object.entries(labels).map(([key, label]) => toggle(key, label, false)).join('');
            const sections = paper.sectionTiming?.length ? '每区结束后不可返回。' : '可自由切换题目。';
            const note = paper.strict ? '本卷严格模式限制粘贴并记录切屏。' : '';
            openModal('开始考试', `<h3>${esc(paper.title)}</h3>
                <p>${questions.length} 题 · ${score} 分 · ${paper.minutes} 分钟</p>
                <label class="field">考试模式<select class="select" id="preset">${opts(Object.keys(presets).map(name => [name, name]), '日常训练')}</select></label>
                <div class="grid2 training-options">${options}</div>
                <p>到时自动交卷，电子答案锁定后可补交纸笔附件。${sections}${note}</p>`, () => {
                    const checked = key => find('#' + key).checked;
                    const full = checked('fullToggle');
                    const training = {
                        kind: 'mock', preset: find('#preset').value, allowPause: !checked('noPause'),
                        elapsed: checked('elapsed'), suggest: checked('suggest'), remind: checked('remind'),
                        trackFocus: checked('trackFocus'),
                    };
                    closeModal();
                    beginExam(questions, paper.title, paper.minutes, false, paper.strict, paper.id, full, '', training);
                }, '开始计时');
            const preset = find('#preset');
            preset.onchange = () => {
                for (const key of Object.keys(labels)) {
                    find('#' + key).checked = presets[preset.value].includes(key);
                }
                if (paper.strict) {
                    find('#trackFocus').checked = true;
                    find('#trackFocus').disabled = true;
                }
            };
            preset.onchange();
        }

        function navigate(mark) {
            const attempt = getExam();
            const count = attempt.questions.length;
            if (mark) {
                attempt.marks[attempt.index] = true;
            }
            for (let offset = 1; offset < count; offset++) {
                const next = (attempt.index + offset) % count;
                if (sectionAllowed(next) && (mark || !isAnswered(next))) {
                    attempt.index = next;
                    save();
                    render();
                    return;
                }
            }
            save();
            render();
            toast('当前范围没有其他可跳转的题目');
        }

        function remind() {
            const attempt = getExam();
            const message = find('#overTime');
            if (!message || !attempt.training?.remind) {
                return;
            }
            const index = attempt.index;
            const excess = Math.floor(attempt.times[index] - attempt.questions[index].minutes * 60);
            if (excess > 0) {
                const left = attempt.questions.filter((_, number) => sectionAllowed(number) && !isAnswered(number)).length;
                message.textContent = `超时 ${excess} 秒 · 未答 ${left} 题`;
            }
        }

        function advanceSpeed(skip) {
            const attempt = getExam();
            if (!attempt || busy() || examNow() >= attempt.deadline) {
                return;
            }
            const input = attempt.answers[attempt.index];
            if (skip) {
                attempt.marks[attempt.index] = true;
                attempt.answers[attempt.index] = '';
            } else {
                const expected = attempt.questions[attempt.index].solution;
                let value;
                try {
                    value = model.parseAnswer(input);
                } catch (error) {
                    if (!(error instanceof model.ExpressionError)) {
                        throw error;
                    }
                    toast(error.message);
                    return;
                }
                const correct = value === expected;
                if (attempt.training.instant) {
                    toast(correct ? '回答正确' : '上一题答案为 ' + expected);
                }
            }
            model.appendCalculation(attempt);
            attempt.index++;
            save();
            render();
        }

        function speedFormula(question) {
            // 速练题由本地生成，条件和待求式之间以 LaTeX 间隔分隔。
            const parts = question.stem.slice(1, -1).split(',\\quad ');
            const expression = parts.pop();
            const given = parts.length ? `<div class="speed-given">${formula(parts[0], true)}</div>` : '';
            return `${given}<div class="speed-formula">${formula(expression, true)}</div>`;
        }

        function bindFormulaZoom(input) {
            const key = 'paperdesk-speed-zoom';
            const smaller = find('#speedSmaller');
            const bigger = find('#speedBigger');
            const reset = find('#speedReset');
            let percent = Number(localStorage.getItem(key) || 100);

            function applyZoom() {
                find('.speed-body').style.setProperty('--speed-scale', percent / 100);
                reset.textContent = percent + '%';
                smaller.disabled = percent <= 40;
                bigger.disabled = percent >= 200;
            }

            function chooseZoom(value) {
                percent = value;
                applyZoom();
                localStorage.setItem(key, String(percent));
                input.focus();
            }

            smaller.onclick = () => chooseZoom(percent - 10);
            bigger.onclick = () => chooseZoom(percent + 10);
            reset.onclick = () => chooseZoom(100);
            applyZoom();
        }

        function renderSpeed() {
            const attempt = getExam();
            const question = attempt.questions[attempt.index];
            find('#app').innerHTML = `<div class="exam-shell speed-shell">
                <div class="titlebar"><div class="windowtitle">PaperDesk · 计算速练</div></div>
                <div class="examtop"><strong>计算速练 · ${esc(question.title)} · 第 ${attempt.index + 1} 题</strong>
                    <div class="speed-zoom" role="group" aria-label="题目大小">
                        <button id="speedSmaller" title="缩小题目" aria-label="缩小题目">−</button>
                        <button id="speedReset" title="恢复默认大小"></button>
                        <button id="speedBigger" title="放大题目" aria-label="放大题目">+</button>
                    </div>
                    <span id="savedText">自动保存</span>
                    <button id="saveRecovery" class="btn small hidden" data-a="retrySave">重试保存</button>
                    <button id="exportRecoveryExam" class="btn small hidden" data-a="exportRecovery">导出恢复稿</button>
                    <span class="timer" id="examTimer">${fmtTime((attempt.deadline - examNow()) / 1000)}</span>
                    ${btn('切换全屏', 'expand', 'fullScreen', 'small')}
                    ${btn('交卷', 'check', 'submitExam')}</div>
                <main class="speed-body">${speedFormula(question)}</main>
                <footer class="speed-response">
                    <div class="actions">
                        <button class="btn" id="speedSkip">跳过</button>
                        <input class="input" id="speedInput" maxlength="128" autocomplete="off" aria-label="计算结果" placeholder="输入答案">
                        <button class="btn primary" id="speedNext">提交并下一题 <kbd>Enter</kbd></button>
                    </div>
                    <div class="smallmuted">支持小数、分数和四则运算 · 跳过计零分</div>
                </footer></div>`;
            const input = find('#speedInput');
            bindFormulaZoom(input);
            input.value = attempt.answers[attempt.index];
            input.oninput = () => answerChanged(input.value);
            input.onkeydown = event => {
                if (event.key === 'Enter' && !event.isComposing && !event.repeat) {
                    event.preventDefault();
                    find('#speedNext').click();
                }
            };
            find('#speedNext').onclick = () => advanceSpeed(false);
            find('#speedSkip').onclick = () => advanceSpeed(true);
            input.focus();
            mathTypeset(find('#app'));
        }

        return {home, start, configure, paperDialog, navigate, remind, renderSpeed};
    }

    return {create, summary};
})();
