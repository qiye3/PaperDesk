const assert = require('node:assert/strict');
const test = require('node:test');
const {generate} = require('../src/main/zhiyan-generate.cjs');
const quote = '一个直角等于九十度';
const page = {id: 'p1', title: '角度', version: 9, markdown: '无关内容' + quote + '另一段'};
const request = {id: page.id, version: 9, start: 4, end: 4 + quote.length, type: '单选题', count: 1, level: 2, goal: '基础理解'};
const draft = {
    title: '直角', stem: '一个直角是多少度？', solution: 'B', explain: '根据定义可得', rubric: '正确得 5 分',
    tags: ['角度'], minutes: 1, score: 5, level: 2, quote, options: ['45','90','120','180']
};
const state = {questions: [], settings: {}};
const signal = new AbortController().signal;

test('仅发送选区，写入来源、版本和题型，生成阶段不改变题库', async () => {
    const questions = await generate(state, page, request, signal, async (config, signal, schema, prepare) => {
        const {prompt} = prepare();
        assert.ok(prompt.includes(quote));
        assert.doesNotMatch(prompt, /无关内容|另一段/);
        return {questions: [draft]};
    });
    assert.equal(questions[0].source, '知研 · 角度 · v9');
    assert.deepEqual(questions[0].zhiyanPages, [{id: 'p1', title: '角度'}]);
    assert.equal(questions[0].type, '单选题');
    assert.equal(state.questions.length, 0);
});

test('场次、材料版本、选区、证据和选项约束', async () => {
    const refuse = () => assert.fail('不应调用模型');
    await assert.rejects(generate({...state, active: {}}, page, request, signal, refuse), /场次/);
    await assert.rejects(generate(state, {...page, version: 10}, request, signal, refuse), /更新/);
    await assert.rejects(generate(state, page, {...request, start: -1}, signal, refuse), /范围/);
    const reply = changes => async () => ({questions: [{...draft, ...changes}]});
    await assert.rejects(generate(state, page, request, signal, reply({quote: '无关内容'})), /依据/);
    await assert.rejects(generate(state, page, request, signal, reply({solution: 'E'})), /选项/);
});

test('跨题库和批内去重，保留可用题目', async () => {
    const other = {...draft, stem: '两个直角是多少度？'};
    const reply = async () => ({questions: [draft, other, other]});
    const questions = await generate({questions: [{stem: ' 一个直角 是多少度？'}]}, page,
        {...request, count: 3}, signal, reply);
    assert.deepEqual(questions.map(item => item.stem), [other.stem]);
});
