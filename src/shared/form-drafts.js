/* 目录变更时同步草稿中的录题目录，保留正文和编辑状态。 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PaperdeskFormDrafts = api;
    }
})(globalThis, () => {
    function remapFolders(drafts, {from, to, deleted = false}) {
        let updated = drafts;
        for (const [key, draft] of Object.entries(drafts)) {
            for (const selector of ['#newFolder', '#quickFolder']) {
                const field = draft.fields[selector];
                if (!field || (field.value !== from && !field.value.startsWith(from + '/'))) {
                    continue;
                }
                if (updated === drafts) {
                    updated = {...drafts};
                }
                const value = deleted ? to : to + field.value.slice(from.length);
                updated[key] = {
                    ...updated[key],
                    fields: {...updated[key].fields, [selector]: {...field, value}},
                };
            }
        }
        return updated;
    }

    return {remapFolders};
});
