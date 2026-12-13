const codex = require('./codex-grader.cjs');
const {preferences} = require('../shared/codex-settings.js');
const items = require('../shared/island-items.js');

async function generate(state, {level, used}, signal, invoke = codex.structured) {
    if (state.active) {
        throw Error('考试中无法生成物品');
    }
    const kinds = items.available(level);
    const colors = Object.keys(items.colors);
    const schema = {
        type: 'object',
        additionalProperties: false,
        required: ['kind', 'name', 'color'],
        properties: {
            kind: {type: 'string', enum: kinds},
            color: {type: 'string', enum: colors},
            name: {type: 'string'},
        },
    };
    const examples = kinds.map((kind) => [kind, ...items.collection[kind]]);
    const prompt = [
        '为麦穗湾设计一件新物品，用二至六个汉字命名，名称结尾要体现实际种类。',
        items.rules,
        JSON.stringify(examples),
        '避免重复最近的名称和造型。' + JSON.stringify(used.slice(-20)),
    ].join('\n');
    const config = preferences(state, 'island');
    const item = await invoke(config, signal, schema, () => ({prompt, images: []}));
    signal.throwIfAborted();
    const ending = {seed: '麦', float: '灯', shed: '房', hen: '鸡'};
    if (
        !kinds.includes(item.kind) ||
        !colors.includes(item.color) ||
        !/^[\u4e00-\u9fa5]{2,6}$/.test(item.name) ||
        !item.name.endsWith(ending[item.kind]) ||
        used.some((entry) => entry.name === item.name)
    ) {
        throw Error('新品名称或类别不符合规则');
    }
    return {kind: item.kind, name: item.name, color: item.color};
}
module.exports = {generate};
