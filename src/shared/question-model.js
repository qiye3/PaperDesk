/* 题目标准化供桌面录题、文件导入和 MCP 共用。 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('../renderer/protocol.js'));
    } else {
        root.PaperdeskQuestions = factory(root.PaperdeskProtocol);
    }
})(globalThis, protocol => {
    function normalize(question, uid) {
        const type = protocol.asType(question.type);
        const types = ['解答题', '单选题', '多选题', '填空题', '综合题', '代码题'];
        const title = String(question.stem || '').split('\n')[0].replace(/^#+\s*/, '').slice(0, 45);
        const result = {
            id: /^[A-Za-z0-9_-]{1,80}$/.test(String(question.id || '')) ? String(question.id) : uid('Q'),
            title: String(question.title || title || '未命名题目'),
            folder: String(question.folder || '待整理'),
            type: types.includes(type) ? type : '解答题',
            level: Math.min(5, Math.max(1, Number(question.level) || 3)),
            tags: Array.isArray(question.tags) ? question.tags.map(String) : [],
            score: Number.isFinite(Number(question.score)) && question.score !== undefined ? Math.max(0, Number(question.score)) : 10,
            minutes: Math.max(1, Number(question.minutes) || 15),
            fav: Boolean(question.fav),
            status: question.status || '未练习',
            source: String(question.source || '导入'),
            stem: String(question.stem || ''),
            solution: String(question.solution || ''),
            explain: String(question.explain || ''),
            note: String(question.note || ''),
            options: Array.isArray(question.options) ? question.options.map(String) : [],
            section: String(question.section || ''),
            sourceQuestionId: question.sourceQuestionId,
            partId: question.partId,
            number: question.number,
            rubric: String(question.rubric || ''),
            subquestions: [],
        };
        if (question.zhiyanPages !== undefined) {
            const links = question.zhiyanPages;
            if (!Array.isArray(links) || links.length > 50 || links.some(link =>
                typeof link?.id !== 'string' || !/^[A-Za-z0-9_-]{1,160}$/.test(link.id) ||
                typeof link.title !== 'string' || !link.title.trim())) {
                throw Error('知研页面关联无效');
            }
            result.zhiyanPages = [...new Map(links.map(({id, title}) => [id, {id, title}])).values()];
        }
        if (question.paperOrigins) {
            result.paperOrigins = structuredClone(question.paperOrigins);
        }
        if (type === '代码题') {
            const coding = typeof module === 'object' && module.exports ? require('./coding.js') : globalThis.PaperdeskCoding;
            result.coding = coding.normalize(question.coding);
        }
        if (Array.isArray(question.subquestions)) {
            result.subquestions = question.subquestions.map((child, index) => ({
                ...normalize({
                    ...child,
                    subquestions: [],
                    id: child.id || 'part' + (index + 1),
                    title: child.title || '小问 ' + (index + 1),
                    folder: question.folder,
                    level: child.level || question.level,
                }, uid),
                section: String(question.section || ''),
            }));
        }
        return result;
    }

    return {normalize};
});
