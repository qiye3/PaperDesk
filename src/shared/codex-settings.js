/* 旧版共用的模型与强度作为各用途初值，首次调整时分别保存。 */
(function (root) {
    const purposes = {grading: '自动批改', generation: '变式出题', review: '独立验题', tutor: 'AI 辅导', island: '群岛物品'};
    const efforts = ['low', 'medium', 'high', 'xhigh', 'max', 'ultra'];

    function preferences(state, purpose = 'grading') {
        const settings = state.settings || {};
        const saved = settings.codexProfiles?.[purpose];
        const island = purpose === 'island';
        const fallback = island ? 'gpt-6.3-astra' : 'gpt-6.1-sol';
        const model = saved?.model ?? (island ? fallback : settings.codexModel);
        const effort = saved?.effort ?? (island ? 'medium' : settings.codexEffort);
        return {
            model: typeof model === 'string' && /^gpt-[\w.-]{1,96}$/.test(model) ? model : fallback,
            effort: efforts.includes(effort) ? effort : 'medium',
        };
    }

    function update(state, purpose, config) {
        const profiles = Object.fromEntries(Object.keys(purposes).map(key => [key, preferences(state, key)]));
        profiles[purpose] = config;
        state.settings.codexProfiles = profiles;
        state.settings.codexModel = profiles.grading.model;
        state.settings.codexEffort = profiles.grading.effort;
    }

    const api = {purposes, efforts, preferences, update};
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PaperdeskCodexSettings = api;
    }
})(globalThis);
