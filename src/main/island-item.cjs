const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {preferences} = require('../shared/codex-settings.js');
const {localDate} = require('../shared/daily-question.js');
const items = require('../shared/island-items.js');
const session = require('./island-session.cjs');
const motion = require('../shared/island-motion.js');
const {atomicWrite} = require('./backup.cjs');

const componentTypes = ['sphere', 'box', 'tube', 'cone', 'ring', 'gem'];
const object = (properties) => ({
    type: 'object',
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
});
const text = {type: 'string'};
const number = {type: 'number'};
const part = object({
    shape: {type: 'string', enum: componentTypes},
    paint: text,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    pitch: number,
    yaw: number,
    roll: number,
});
const track = object({
    effect: {type: 'string', enum: Object.keys(motion.effects)},
    when: {type: 'string', enum: motion.triggers},
    targets: {type: 'array', items: {type: 'integer'}},
    pivot: {type: 'array', items: number},
    axis: {type: 'string', enum: ['x', 'y', 'z']},
    strength: number,
    period: number,
    interval: number,
});
const motionBrief = [
    '在同一份设计里给出 2 到 4 个 motion 动作。只提供数据，不能输出程序。细节服从物体结构，静止的底座不要晃动。',
    'effect 备选 ' + JSON.stringify(motion.effects) + '。至少一个持续或偶发动作，另配一个点击或安放时的短动作。',
    'when 选 always 常驻、sometimes 随机间歇、night 北京夜间、working 生产中、placed 安放、touch 轻点。',
    'targets 是 parts 从 0 开始的部件序号。摆动、旋转、呼吸、眨眼、花瓣开合必须指定部件。联动零件一起选，其余特效可用空数组。',
    'pivot 是 [x,y,z] 关节中心或发射点，轴 axis 选 x/y/z。花瓣围绕花心向外张开。glow 指向发光部件，glint 只选金属或玻璃。',
    'strength 0.1 至 1.5，通常 0.6 到 1。period 为秒数 0.25 到 30，interval 为偶发动作休息秒数 2 到 120，其余填 0。',
    '浮灯用 bob、ripple，灯用 night glow。只有母鸡用 hop、blink。steam 只给有烟囱的建筑，jet 用于有出水口的浮灯或建筑，petals 用于有花的作物、浮灯、建筑。',
    'working 只用于生长中的作物、喂食中的母鸡或加速相邻作物的育苗房。land 仅在 placed 触发。动作不改变用途和收益。',
].join('\n');

function candidates(level, history) {
    const available = items.available(level);
    const recent = history.slice(-Math.min(3, available.length - 1)).map((entry) => entry.kind);
    return available.filter((kind) => !recent.includes(kind));
}
function validated(item, kinds, history) {
    if (
        !kinds.includes(item.kind) ||
        !Object.hasOwn(items.colors, item.color) ||
        !/^[\u4e00-\u9fa5]{2,8}$/.test(item.name) ||
        !/^[\u4e00-\u9fa5]{2,10}$/.test(item.motif) ||
        history.some((entry) => entry.name === item.name || entry.motif === item.motif)
    ) {
        throw Error('名称、题材或类别重复或无效');
    }
    const parts = item.parts;
    if (
        !Array.isArray(parts) ||
        parts.length < 16 ||
        parts.length > 48 ||
        new Set(parts.map((piece) => String(piece.paint).toLowerCase())).size < 3 ||
        new Set(parts.map((piece) => piece.shape)).size < 2
    ) {
        throw Error('造型细节不足');
    }
    const geometry = (piece) =>
        JSON.stringify([
            piece.shape,
            piece.x,
            piece.y,
            piece.z,
            piece.width,
            piece.height,
            piece.depth,
            piece.pitch,
            piece.yaw,
            piece.roll,
        ]);
    // 忽略颜色和排列顺序，拦截换色复刻和重叠堆数的模型。
    const shape = parts.map(geometry).sort();
    if (
        new Set(shape).size < 16 ||
        history.some((entry) => entry.parts && entry.parts.map(geometry).sort().join() === shape.join())
    ) {
        throw Error('造型重复');
    }
    for (const piece of parts) {
        const {shape, paint, x, y, z, width, height, depth, pitch, yaw, roll} = piece;
        if (
            !componentTypes.includes(shape) ||
            !/^#[0-9a-f]{6}$/i.test(paint) ||
            ![x, y, z, pitch, yaw, roll].every((value) => Number.isFinite(value) && Math.abs(value) <= 360) ||
            ![width, height, depth].every(
                (value) => Number.isFinite(value) && value >= 0.005 && value <= 2.2,
            ) ||
            Math.max(Math.abs(x), Math.abs(z)) > 1.2 ||
            y < -0.15 ||
            y > 2.5
        ) {
            throw Error('模型尺寸或颜色超出限制');
        }
    }
    const {kind, name, color, motif} = item;
    return {kind, name, color, motif, parts, motion: motion.resolve(item, parts)};
}
async function generate(state, {level, used}, signal, invoke) {
    if (state.active) {
        throw Error('考试中无法生成物品');
    }
    const kinds = candidates(level, used);
    const schema = object({
        kind: {type: 'string', enum: kinds},
        name: text,
        color: {type: 'string', enum: Object.keys(items.colors)},
        motif: text,
        parts: {type: 'array', items: part},
        motion: {type: 'array', items: track},
    });
    const brief = used.slice(-45).map(({kind, name, motif, color}) => ({kind, name, motif, color}));
    const prompt = [
        '为麦穗湾设计一个全新的可旋转三维物品。请只返回指定结构的设计数据。禁止调用工具或访问任何文件。',
        items.rules,
        motionBrief,
        '本次可用类型及用途 ' + JSON.stringify(kinds.map((kind) => [kind, ...items.collection[kind]])),
        '最近物品 ' + JSON.stringify(brief),
        '忽略此前轮次的可用类型和输出，依照本轮提供的类型和格式，选择未用的现实题材和轮廓，避免仅换色或换名字。名称用2至8个汉字。motif 是形状来源，用2到10个汉字，如贝壳、六角蜂巢。选取一种主色。',
        '三维坐标为右手系，Y 向上，正面朝 +Z，地面 y=0。宽深约 1，高 0.5 至 1.8。xyz 是部件中心，width/height/depth 是完整长宽高而不是半径。绕 X/Y/Z 旋转用角度 pitch/yaw/roll。',
        '设计 20 至 32 个实体，至少 16 个，最多 48 个。至少两种不同几何体和三种 #RRGGBB 颜色。sphere 椭球，tube 竖圆柱，cone 竖圆锥，ring 在 XY 面，gem 切面多面体，box 方块。',
        '每件物品有独特剪影、主体、连接结构和精细装饰。做出厚度和背面，避免漂浮、相交穿帮或共面闪烁。轮廓和第一眼读出的实际类型要一致。按掌心大小的收藏模型制作，明暗配色有层次，不要外加展台。',
    ].join('\n');
    const result = await invoke(preferences(state, 'island'), signal, schema, prompt);
    signal.throwIfAborted();
    return validated(result, kinds, used);
}

function fallback(level, used) {
    if (!used.length) {
        return {kind: 'duck', color: '金黄', name: '提灯鸭'};
    }
    const kinds = candidates(level, used);
    for (const color of Object.keys(items.colors)) {
        for (const kind of kinds) {
            const name = color + items.collection[kind][0];
            if (!used.some((item) => item.name === name)) {
                return {kind, color, name};
            }
        }
    }
    return {kind: 'duck', color: '金黄', name: '提灯鸭'};
}
function documentItem(root, record) {
    if (!root || !fs.existsSync(root)) {
        return;
    }
    const {item, source, model, effort} = record;
    const folder = path.join(root, '物品设计', item.date.slice(0, 7));
    fs.mkdirSync(folder, {recursive: true});
    const {name, what, use} = items.describe(item);
    const description = [
        '# ' + name,
        '',
        what + '  ',
        use,
        '',
        item.date + '　·　' + source + '　·　' + model + ' / ' + effort,
        '',
        ...(item.motion ? ['动效　' + item.motion.map(entry => motion.effects[entry.effect]).join('、'), ''] : []),
        '[三维参数](./' + item.date + '.json)',
        '',
    ].join('\n');
    const archive = path.join(folder, item.date + '.json');
    const page = path.join(folder, item.date + '.md');
    if (!fs.existsSync(archive)) {
        atomicWrite(archive, JSON.stringify(record, null, 2));
    }
    if (!fs.existsSync(page)) {
        atomicWrite(page, description);
    }
}
async function daily(state, request, signal, directory, options = {}) {
    if (state.active) {
        throw Error('考试期间暂停设计');
    }
    const date = localDate();
    const root = options.root ?? path.join(os.homedir(), 'Desktop/docs/Projects/PaperDeskGame');
    fs.mkdirSync(directory, {recursive: true});
    const file = path.join(directory, date + '.json');
    let record;
    if (fs.existsSync(file)) {
        record = JSON.parse(fs.readFileSync(file, 'utf8'));
    } else {
        const previous = fs
            .readdirSync(directory)
            .filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name))
            .sort();
        const catalog = new Map(request.used.map((item) => [item.date, item]));
        for (const name of previous) {
            try {
                const {item} = JSON.parse(fs.readFileSync(path.join(directory, name), 'utf8'));
                catalog.set(item.date, item);
            } catch {
                console.warn('跳过损坏的历史物品', name);
            }
        }
        const used = [...catalog.values()].sort((a, b) => a.date.localeCompare(b.date));
        let item = catalog.get(date);
        let source = '已领取';
        if (!item) {
            const invoke = options.invoke || ((...args) => session.invoke(directory, ...args));
            try {
                item = await generate(state, {level: request.level, used}, signal, invoke);
                source = 'Codex';
            } catch (error) {
                signal.throwIfAborted();
                console.warn('群岛物品使用本地备选', error.message);
                item = fallback(request.level, used);
                source = '本地备选';
            }
        }
        signal.throwIfAborted();
        record = {item: {...item, date}, source, ...preferences(state, 'island')};
        atomicWrite(file, JSON.stringify(record));
    }
    try {
        documentItem(root, record);
    } catch (error) {
        console.warn('无法同步物品设计记录', error.message);
    }
    return record.item;
}
// 首次打开只返回检索字段。选定日期后再把该页的三维部件传给农场。
async function albumRecords(directory, dates = null) {
    const indexOnly = dates === null;
    if (!indexOnly && (!Array.isArray(dates) || dates.length > 6)) {
        throw Error('无效的图鉴页');
    }
    const today = localDate();
    const files = await fs.promises.readdir(directory, {withFileTypes: true}).catch((error) => {
        if (error.code === 'ENOENT') {
            return [];
        }
        throw error;
    });
    const names = files.filter((file) => {
        const date = file.name.slice(0, -5);
        return file.isFile() && /^\d{4}-\d{2}-\d{2}\.json$/.test(file.name) && date <= today &&
            (indexOnly || dates.includes(date));
    }).map((file) => file.name).sort().reverse();
    async function readItem(name) {
        try {
            const {item} = JSON.parse(await fs.promises.readFile(path.join(directory, name), 'utf8'));
            if (item.date + '.json' !== name || !Object.hasOwn(items.collection, item.kind) || !item.name) {
                return null;
            }
            const {date, name: title, kind, color, motif} = item;
            const entry = {date, name: title, kind, color, motif};
            if (!indexOnly && item.parts) {
                Object.assign(entry, validated(item, [kind], []));
            }
            return entry;
        } catch {
            console.warn('跳过损坏的图鉴记录', name);
            return null;
        }
    }
    const entries = [];
    for (let i = 0; i < names.length; i += 12) {
        const batch = await Promise.all(names.slice(i, i + 12).map(readItem));
        entries.push(...batch.filter(Boolean));
    }
    return entries;
}
module.exports = {generate, daily, validated, albumRecords};
