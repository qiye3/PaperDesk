/* 开考时生成题序；试卷模板与已开始的作答快照均保持原样。 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./sections.js'), require('../renderer/protocol.js'));
    } else {
        root.PaperdeskPaperOrder = factory(root.PaperdeskSections, root.PaperdeskProtocol);
    }
})(globalThis, (sections, protocol) => {
    function validate(value = 'fixed') {
        if (!['fixed', 'random'].includes(value)) {
            throw Error('题目顺序须为 fixed 或 random');
        }
        return value;
    }

    function prepare(paper, library = [], random = Math.random) {
        const mode = validate(paper.questionOrder);
        const source = paper.questions || paper.ids.map(id => library.find(question => question.id === id)).filter(Boolean);
        const blocks = sections.plan(source, paper.sectionTiming, paper.minutes);
        const ordered = structuredClone(source);
        if (mode === 'random') {
            const ranges = blocks || [{start: 0, end: ordered.length}];
            for (const range of ranges) {
                for (let index = range.end - 1; index > range.start; index--) {
                    const target = range.start + Math.floor(random() * (index - range.start + 1));
                    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
                }
            }
        }
        // 先移动整道母题，再展开小问，保留小问和选项的原顺序及外部编号。
        return protocol.expand(ordered);
    }

    return {validate, prepare};
});
