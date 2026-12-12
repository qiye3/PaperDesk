/* 知识目录按同级顺序展示；未手动排序时沿用原有名称排序。 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PaperdeskFolderOrder = api;
    }
})(globalThis, () => {
    const parent = path => path.split('/').slice(0, -1).join('/');

    function paths(state) {
        const available = new Set(['待整理']);
        for (const value of [...state.folders, ...state.questions.map(question => question.folder)]) {
            const parts = value.split('/').filter(Boolean);
            for (let depth = 1; depth <= parts.length; depth++) {
                available.add(parts.slice(0, depth).join('/'));
            }
        }
        const ranks = new Map((state.folderOrder || []).map((path, index) => [path, index]));
        const children = new Map();
        for (const path of available) {
            const directory = parent(path);
            if (!children.has(directory)) {
                children.set(directory, []);
            }
            children.get(directory).push(path);
        }
        for (const siblings of children.values()) {
            siblings.sort((left, right) => {
                const leftRank = ranks.get(left) ?? Infinity;
                const rightRank = ranks.get(right) ?? Infinity;
                return leftRank !== rightRank ? leftRank - rightRank : left.localeCompare(right, 'zh');
            });
        }
        const ordered = [];
        function visit(directory) {
            for (const path of children.get(directory) || []) {
                ordered.push(path);
                visit(path);
            }
        }
        visit('');
        return ordered;
    }

    function place(state, source, target, position) {
        const ordered = paths(state);
        if (!['before', 'after'].includes(position) || source === target || !ordered.includes(source) || !ordered.includes(target)
            || parent(source) !== parent(target)) {
            throw Error('请选择同一级目录的上方或下方');
        }
        const belongs = path => path === source || path.startsWith(source + '/');
        const branch = ordered.filter(belongs);
        const remaining = ordered.filter(path => !belongs(path));
        let index = remaining.indexOf(target);
        if (position === 'after') {
            index++;
            while (index < remaining.length && remaining[index].startsWith(target + '/')) {
                index++;
            }
        }
        remaining.splice(index, 0, ...branch);
        state.folderOrder = remaining;
    }

    function remap(state, from, to, deleted = false) {
        if (!state.folderOrder) {
            return;
        }
        const matches = path => path === from || path.startsWith(from + '/');
        const remapped = [];
        for (const path of state.folderOrder) {
            if (matches(path)) {
                if (!deleted) {
                    remapped.push(to + path.slice(from.length));
                }
            } else if (deleted || path !== to && !path.startsWith(to + '/')) {
                remapped.push(path);
            }
        }
        state.folderOrder = remapped;
    }

    function validate(state) {
        const order = state.folderOrder;
        if (order !== undefined && (!Array.isArray(order) || order.some(path => typeof path !== 'string' || !path)
            || new Set(order).size !== order.length)) {
            throw Error('知识目录排序结构无效');
        }
    }

    return {parent, paths, place, remap, validate};
});
