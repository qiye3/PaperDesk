// 动效只描述物品局部坐标中的动作。生成端、存档读取和图鉴使用同一份约束。
(function (root) {
    const effects = {
        swing: '摆动', spin: '旋转', breathe: '呼吸', blink: '眨眼', bloom: '花瓣开合',
        bob: '浮动', hop: '轻跳', land: '落地回弹', glow: '灯芯明暗', glint: '金属反光',
        ripple: '涟漪', steam: '蒸汽', petals: '落花', jet: '喷泉',
    };
    const triggers = ['always', 'sometimes', 'night', 'working', 'placed', 'touch'];
    const joints = ['swing', 'spin', 'breathe', 'blink', 'bloom'];
    const allowed = {
        bob: ['float', 'duck', 'lotus'], ripple: ['float', 'duck', 'lotus'], hop: ['hen', 'rabbit'],
        blink: ['hen', 'rabbit'], steam: ['shed'], jet: ['float', 'shed', 'fountain'], petals: ['seed', 'shed', 'float', 'apple', 'lotus'],
        glow: ['lamp', 'float', 'duck', 'shed'],
    };
    const finite = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;

    function clean(track, kind, count) {
        if (!track || !Object.hasOwn(effects, track.effect)) {
            return null;
        }
        const {effect, when, targets, pivot, axis, strength, period, interval} = track;
        if (effect === 'land' && when !== 'placed') {
            return null;
        }
        if (allowed[effect] && !allowed[effect].includes(kind)) {
            return null;
        }
        if (!triggers.includes(when) || !['x', 'y', 'z'].includes(axis) ||
            (when === 'working' && !['seed', 'root', 'hen', 'shed'].includes(kind))) {
            return null;
        }
        if (!Array.isArray(pivot) || pivot.length !== 3 || !pivot.every(value => finite(value, -3, 3)) ||
            !finite(strength, 0.1, 1.5) || !finite(period, 0.25, 30) || !finite(interval, 0, 120)) {
            return null;
        }
        if (!Array.isArray(targets) || targets.length > count ||
            !targets.every(index => Number.isInteger(index) && index >= 0 && index < count) ||
            (joints.includes(effect) && !targets.length)) {
            return null;
        }
        return {effect, when, targets: [...new Set(targets)], pivot, axis, strength, period, interval};
    }

    function track(effect, when, period, targets = [], pivot = [0, 0, 0], strength = 1, axis = 'y', interval = 5) {
        return {effect, when, targets, pivot, strength, axis, period, interval};
    }

    // 已定稿的旧模型不重写。索引对应原始 parts 顺序，不能套在其他造型上。
    function defaults(item, parts) {
        const all = parts.map((_, index) => index);
        const land = track('land', 'placed', 0.78);
        if (item.name === '莲花浮灯' && item.motif === '重瓣莲花' && parts.length === 29) {
            return [
                track('bob', 'always', 4.2),
                track('bloom', 'always', 7.5, all.slice(10, 18), [0, 0.13, 0]),
                track('glow', 'night', 3.4, [20], [0, 0.46, 0]),
                track('ripple', 'always', 3.8),
            ];
        }
        if (item.name === '圆顶提梁灯' && item.motif === '老式煤油灯' && parts.length === 29) {
            return [
                track('glow', 'night', 2.6, [5], [0, 0.66, 0], 1.22),
                track('swing', 'touch', 1.9, [21], [0, 1.12, 0], 1.1, 'x'),
                track('glint', 'sometimes', 1.65, [24, 25, 27], [0, 0, 0], 0.8, 'y', 6),
            ];
        }
        if (item.name === '交叉木马围栏' && item.motif === '木马式栅栏' && parts.length === 28) {
            return [
                land,
                track('glint', 'sometimes', 2, [24, 25, 16, 17, 26, 27, 18, 19], [0, 0, 0], 1, 'y', 5),
            ];
        }
        const middle = Math.max(...parts.map(part => part.y)) * 0.52;
        switch (item.kind) {
            case 'float':
            case 'duck':
                return [
                    track('bob', 'always', 4.5), track('ripple', 'always', 3.6),
                    track('glow', 'night', 3, [], [0, middle, 0]),
                ];
            case 'lamp':
                return [track('glow', 'night', 2.9, [], [0, middle, 0]), land];
            case 'rabbit':
                return [track('breathe', 'always', 3.3, all), track('hop', 'sometimes', .64, [], [0, 0, 0], .5, 'y', 10)];
            case 'fountain':
                return [land, track('jet', 'always', 2.7, [], [0, .91, 0], .65)];
            case 'lotus':
                return [track('bob', 'always', 5), track('ripple', 'always', 4)];
            case 'apple':
                return [land, track('swing', 'always', 5.3, all.slice(1), [0, .52, 0], .22, 'z')];
            case 'hen':
                return [
                    track('breathe', 'always', 3.1, all),
                    track('hop', 'sometimes', 0.55, [], [0, 0, 0], 0.7, 'y', 9),
                    track('swing', 'working', 2.3, all, [0, 0, 0], 0.45, 'x'),
                ];
            case 'root':
            case 'seed':
            case 'wheat':
            case 'carrot':
                return [track('swing', 'always', 4.6, all, [0, 0, 0], 0.45, 'z')];
            case 'shed':
                return [land, track('glow', 'night', 5, [], [0, middle, 0], 0.5)];
            default:
                return [land, track('glint', 'sometimes', 1.6, [parts.length - 1])];
        }
    }

    function resolve(item, parts) {
        const tracks = Array.isArray(item.motion) ? item.motion.slice(0, 5) : [];
        const valid = tracks.map(entry => clean(entry, item.kind, parts.length)).filter(Boolean);
        if (!valid.length) {
            return defaults(item, parts);
        }
        // 浮灯的水面跟随和灯具夜光始终保留，避免新方案丢失原有表现。
        if (['lamp', 'float', 'duck'].includes(item.kind)) {
            for (const base of defaults(item, parts)) {
                if (['glow', 'bob', 'ripple'].includes(base.effect) &&
                    !valid.some(entry => entry.effect === base.effect)) {
                    valid.push(base);
                }
            }
        }
        return valid;
    }

    const api = {effects, triggers, joints, resolve};
    if (typeof module === 'object') {
        module.exports = api;
    } else {
        root.IslandMotion = api;
    }
})(globalThis);
