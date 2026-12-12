window.PaperdeskTrainingUI = (() => {
    const model = PaperdeskTraining;
    const find = selector => document.querySelector(selector);
    const defaults = {
        calc: {minutes: 5, topic: '', difficulty: '', instant: false},
        rush: {
            minutes: 15, pressure: '紧张', strategy: '优先未做', folder: '', tag: '', level: '',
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
            parts.push('正确率 ' + rate, '跳过 ' + (result.count - answered));
            parts.push('平均 ' + (attempt.elapsed / result.count).toFixed(1) + ' 秒');
        }
        return parts.join(' · ');
    }

    function create({getState, getExam, render, save, esc, btn, opts, toast, openModal,
        beginExam, answerChanged, closeModal, examNow,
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
                ${card('calc', '计算速练', speed.minutes + ' 分钟 · ' + (speed.topic || '混合计算') + ' · ' + (speed.difficulty || '混合难度'), 'trainingStart:calc', '开始速练')}
                ${card('rush', '限时抢分', rush.minutes + ' 分钟 · ' + rush.pressure + ' · ' + rush.strategy + (rush.autoGrade ? ' · AI 批改' : ''), 'trainingStart:rush', '开始挑战')}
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
                    + toggle('remind', '超时提醒', config.remind)
                    + PaperdeskAI.consent(state, config.autoGrade);
            }
            const fields = speed
                ? select('topic', '专题', model.topics, '混合计算')
                    + select('difficulty', '难度', model.levels, '混合难度')
                    + toggle('instant', '每题即时反馈', config.instant)
                : rushFields();
            const duration = speed ? select('minutes', '时长（分钟）', [3, 5, 10, 15])
                : `<label class="field">时长（分钟）<input class="input" id="minutes" type="number" min="1" max="1440" required list="durations" value="${config.minutes}">
                    <datalist id="durations">${[5, 10, 15, 20, 30, 45].map(value => `<option value="${value}"></option>`).join('')}</datalist></label>`;
            const note = speed ? '混合难度按基础、进阶、进阶、困难循环。只需填写数值，支持分数、小数和四则运算。' : '按时长的 80%、100%、150%、200% 抽题，综合题整组抽取。';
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
                    if (!save({preferences: true})) {
                        state.settings.training = previous;
                        return false;
                    }
                    render();
                });
            find('#trainingOptions').onsubmit = event => event.preventDefault();
        }

        function start(kind, recommendation = null) {
            if (getExam()) {
                return;
            }
            const config = recommendation ? {...defaults[kind], ...recommendation} : preferences(kind);
            const rules = {...config, kind, allowPause: false};
            if (kind === 'calc') {
                rules.suggest = false;
                rules.seed = crypto.getRandomValues(new Uint32Array(1))[0];
                beginExam([model.calculation(rules, 0)], '计算速练 · ' + (rules.topic || '混合计算') + ' · ' + (rules.difficulty || '混合难度'),
                    rules.minutes, false, false, null, false, '', rules);
                return;
            }
            if (recommendation) {
                rules.newOnly = true;
                rules.strategy = '优先未做';
            }
            rules.autoGrade = rules.autoGrade ? PaperdeskAI.preferences(getState()) : null;
            let draw = model.draw(getState(), rules);
            if (recommendation && !draw.questions.length) {
                rules.level = '';
                draw = model.draw(getState(), rules);
                if (!draw.questions.length) {
                    start('calc', {kind: 'calc', minutes: 5, recommendedDate: recommendation.recommendedDate});
                    return;
                }
            }
            if (!draw.questions.length) {
                configure(kind);
                toast('当前范围没有可用题目，请调整筛选');
                return;
            }
            function launch() {
                beginExam(draw.questions, '限时抢分 · ' + rules.pressure, rules.minutes, false, false, null, false, '', rules);
            }
            if (!recommendation && (draw.minutes < draw.target * 0.8 || draw.minutes > draw.target * 2)) {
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
                ${PaperdeskAI.consent(getState(), getState().settings.paperAutoGrade)}
                <p>到时自动交卷，电子答案锁定后可补交纸笔附件。${sections}${note}</p>`, () => {
                    const checked = key => find('#' + key).checked;
                    const full = checked('fullToggle');
                    const training = {
                        kind: 'mock', preset: find('#preset').value, allowPause: !checked('noPause'),
                        elapsed: checked('elapsed'), suggest: checked('suggest'), remind: checked('remind'),
                        trackFocus: checked('trackFocus'),
                        autoGrade: find('#autoGrade')?.checked ? PaperdeskAI.preferences(getState()) : null,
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

        function advanceCalculation(skip) {
            const attempt = getExam();
            if (!attempt || busy() || examNow() >= attempt.deadline) {
                return;
            }
            const index = attempt.index;
            const last = index === attempt.questions.length - 1;
            const input = attempt.answers[index].trim();
            if (!skip && input) {
                try {
                    const value = model.parseAnswer(input);
                    if (last && attempt.training.instant) {
                        const expected = attempt.questions[index].solution;
                        toast(value === expected ? '回答正确' : '上一题答案为 ' + expected);
                    }
                } catch (error) {
                    if (!(error instanceof model.ExpressionError)) {
                        throw error;
                    }
                    toast(error.message);
                    return;
                }
            } else if (last && !skip) {
                toast('请填写答案，或选择跳过');
                return;
            }
            if (skip && last) {
                attempt.answers[index] = '';
            }
            // 返回旧题时只移动题号，在最后一题继续才生成新题。
            if (last) {
                model.appendCalculation(attempt);
            }
            attempt.index++;
            save();
            render();
        }

        function bindCalculation(input) {
            const attempt = getExam();
            const previous = attempt.index < attempt.questions.length - 1;
            input.readOnly = previous && attempt.training.instant && Boolean(input.value.trim());
            input.oninput = () => answerChanged(input.value);
            input.onkeydown = event => {
                if (event.key === 'Enter' && !event.isComposing && !event.repeat) {
                    event.preventDefault();
                    advanceCalculation(false);
                }
            };
            input.focus();
        }

        return {home, start, configure, paperDialog, navigate, remind, advanceCalculation, bindCalculation};
    }

    return {create, summary};
})();
