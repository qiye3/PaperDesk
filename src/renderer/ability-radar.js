// 只在有足够样本的轴上绘点；空缺维度仍可选中查看题目。
window.PaperdeskRadar = function ({
    scores,
    prior = [],
    active,
    target = true,
    previous = false,
    currentLabel = '本卷',
    priorLabel = '前卷',
    blankLabel = '不足 5 题留空',
}) {
    const axes = scores.map(({ id, name, n, score }, index) => ({
        id,
        title: name,
        index,
        n,
        score,
        previous: prior.find((item) => item.id === id)?.score ?? null,
    }));
    const selected = axes.find((axis) => axis.id === active);
    function coordinate(index, percent) {
        const angle = (index * Math.PI) / 4;
        const distance = percent * 1.08;
        return [180 + Math.sin(angle) * distance, 144 - Math.cos(angle) * distance];
    }
    function ring(percent) {
        return axes.map((axis) => coordinate(axis.index, percent).join(',')).join(' ');
    }
    function pathPoints(field) {
        return axes
            .filter((axis) => axis[field] !== null)
            .map((axis) => coordinate(axis.index, axis[field]).join(','))
            .join(' ');
    }
    function drawLabel(axis) {
        const missing = axis.score === null;
        const anchor = ['middle', 'start', 'start', 'start', 'middle', 'end', 'end', 'end'][axis.index];
        const [left, top] = coordinate(axis.index, [123, 112, 106, 112, 124, 112, 106, 112][axis.index]);
        const point = missing ? '' : pointMarker(axis);
        const value = missing ? '样本不足，未评分' : axis.score + ' 分';
        const hint =
            axis.title +
            '，' +
            value +
            (axis.n != null ? '，共 ' + axis.n + ' 题' : '') +
            (previous && axis.previous != null ? '，对比 ' + axis.previous + ' 分' : '');
        return `<g class="radar-axis ${missing ? 'insufficient' : ''} ${axis === selected ? 'primary-axis' : ''}" data-axis="${axis.id}" role="button" tabindex="0" aria-label="${hint}">
            <title>${hint}</title>${point}
            <text x="${left}" y="${top}" text-anchor="${anchor}" dy=".35em">${axis.title}</text>
        </g>`;
    }
    function pointMarker(axis) {
        const [left, top] = coordinate(axis.index, axis.score);
        return `<circle class="axis-hit" cx="${left}" cy="${top}" r="12" fill="transparent"/>
            <circle class="axis-point" cx="${left}" cy="${top}" r="${axis === selected ? 5.2 : 3.8}"/>`;
    }
    const previousPoints = axes
        .filter((axis) => axis.previous !== null)
        .map((axis) => {
            const [x, y] = coordinate(axis.index, axis.previous);
            return `<circle cx="${x}" cy="${y}" r="3" />`;
        })
        .join('');
    return `            <svg class="ability-radar" viewBox="0 0 360 290" role="group" aria-label="能力雷达图，点选能力可查看评分依据">
                <g class="radar-grid">
                    ${[25, 50, 75, 100].map((level) => `<polygon points="${ring(level)}" />`).join('')}
                    ${axes
                        .map((axis) => {
                            const [x, y] = coordinate(axis.index, 100);
                            return `<line x1="180" y1="144" x2="${x}" y2="${y}"/>`;
                        })
                        .join('')}
                </g>
                <polygon class="radar-target" points="${ring(75)}" style="display:${target ? 'inline' : 'none'}"/>
                <polygon class="radar-area" points="${pathPoints('score')}"/>
                <g class="radar-prior" style="display:${previous ? 'inline' : 'none'}">
                    <polygon points="${pathPoints('previous')}"/>${previousPoints}
                </g>
                ${axes.map(drawLabel).join('')}
            </svg>
            <div class="radar-legend">
                <span><i></i>${currentLabel}</span>
                <span class="legend-target" ${target ? '' : 'hidden'}><i></i>目标线</span>
                <span class="legend-prior" ${previous ? '' : 'hidden'}><i></i>${priorLabel}</span>
                <span class="legend-blank"><i></i>${blankLabel}</span>
            </div>
`;
};
// 在页面原有的点击处理里统一切换维度。
document.addEventListener('keydown', (event) => {
    const axis = event.target.closest('.ability-radar [data-axis]');
    if (!axis || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    axis.dispatchEvent(new MouseEvent('click', { bubbles: true }));
});
