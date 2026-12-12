/* 代码题录入沿用原有题目表单；模板、样例和草稿一起保存。 */
window.PaperdeskCodingQuestion = {
    html(value, esc) {
        const config = PaperdeskCoding.normalize(value);
        const options = (items, selected) => Object.entries(items).map(([id, label]) => `<option value="${id}" ${id === selected ? 'selected' : ''}>${label}</option>`).join('');
        return `<div id="codingFields" class="coding-question-fields"><div class="grid2">
            <label class="field"><span>代码题类别</span><select id="codingCategory">${options(PaperdeskCoding.categories, config.category)}</select></label>
            <label class="field"><span>默认语言 / 编辑模板</span><select id="codingLanguage">${options(PaperdeskCoding.languages, config.language)}</select></label></div>
            <details><summary>初始代码（可选）</summary><textarea id="codingStarter" class="code-config-source" spellcheck="false" rows="8">${esc(config.starter[config.language] ?? PaperdeskCoding.starters[config.language])}</textarea></details>
            <details id="codingSqlFields" ${config.language === 'sql' ? 'open' : 'hidden'}><summary>SQL 初始化数据</summary><textarea id="codingSqlSetup" class="code-config-source" rows="5" spellcheck="false">${esc(config.sqlSetup)}</textarea></details>
            <div class="coding-sample-heading"><strong>样例（可选）</strong><button type="button" class="btn small" id="codingAddSample">添加样例</button></div><div id="codingSamples"></div></div>`;
    },

    bind(question, esc) {
        question.coding = PaperdeskCoding.normalize(question.coding);
        const config = question.coding;
        const language = document.getElementById('codingLanguage');
        const starter = document.getElementById('codingStarter');
        function showSamples() {
            const root = document.getElementById('codingSamples');
            root.innerHTML = config.samples.map((sample, index) => `<div class="coding-sample"><div class="coding-sample-heading"><strong>样例 ${index + 1}</strong><button type="button" class="btn small" data-remove-code-sample="${index}">删除</button></div><div class="grid2">
                <label class="field"><span>输入</span><textarea id="codingInput${index}" data-coding-sample="${index}" data-field="input" rows="3" spellcheck="false">${esc(sample.input)}</textarea></label>
                <label class="field"><span>预期输出</span><textarea id="codingOutput${index}" data-coding-sample="${index}" data-field="output" rows="3" spellcheck="false">${esc(sample.output)}</textarea></label></div></div>`).join('');
            root.oninput = event => {
                const input = event.target.closest('[data-coding-sample]');
                if (input) {
                    config.samples[Number(input.dataset.codingSample)][input.dataset.field] = input.value;
                }
            };
            root.onclick = event => {
                const index = event.target.closest('[data-remove-code-sample]')?.dataset.removeCodeSample;
                if (index !== undefined) {
                    config.samples.splice(Number(index), 1);
                    showSamples();
                }
            };
        }
        starter.oninput = () => { config.starter[config.language] = starter.value; };
        language.onchange = () => {
            config.language = language.value;
            starter.value = config.starter[config.language] ?? PaperdeskCoding.starters[config.language];
            document.getElementById('codingSqlFields').hidden = config.language !== 'sql';
        };
        document.getElementById('codingCategory').onchange = event => { config.category = event.target.value; };
        document.getElementById('codingSqlSetup').oninput = event => { config.sqlSetup = event.target.value; };
        document.getElementById('codingAddSample').onclick = () => {
            config.samples.push({input: '', output: ''});
            showSamples();
        };
        showSamples();
    },

    samplesHTML(question, esc) {
        if (question.type !== '代码题' || !question.coding.samples.length) {
            return '';
        }
        return `<section class="code-question-samples">${question.coding.samples.map((sample, index) => `<h3>样例 ${index + 1}</h3><div class="smallmuted">输入</div><pre class="code-output">${esc(sample.input)}</pre><div class="smallmuted">输出</div><pre class="code-output">${esc(sample.output)}</pre>`).join('')}</section>`;
    },
};
