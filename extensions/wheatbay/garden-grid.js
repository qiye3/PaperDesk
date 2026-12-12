// 田垄图用一笔记录一次操作。拖过实体建筑时，不更换建筑，也不破坏已有作物。
function paintGardenGrid(grid) {
    const plotAt = (event) => {
        const plot = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-plot]');
        return plot ? Number(plot.dataset.plot) : -1;
    };
    const reset = () => {
        grid.querySelectorAll('.garden-valid, .garden-blocked').forEach((tile) =>
            tile.classList.remove('garden-valid', 'garden-blocked'),
        );
    };
    const mark = (n) => {
        if (!gardenPlot(n) || garden.compare) {
            return;
        }
        const stamp = gardenStamp(n);
        const kind = validStamp(stamp, garden.draft) ? 'garden-valid' : 'garden-blocked';
        Object.keys(stamp).forEach((key) => {
            grid.querySelector(`[data-plot="${key}"]`)?.classList.add(kind);
        });
    };
    const extend = (n) => {
        if (!gardenPlot(n) || drag.includes(n) || (garden.brush === 'walk' && drag.length)) {
            return;
        }
        const start = drag.at(-1);
        if (start != null) {
            let x = start % 16;
            let y = start >> 4;
            while (x !== n % 16 || y !== n >> 4) {
                x += Math.sign(n % 16 - x);
                y += Math.sign((n >> 4) - y);
                const k = y * 16 + x;
                if (gardenPlot(k) && !drag.includes(k)) {
                    drag.push(k);
                    mark(k);
                }
            }
        } else {
            drag.push(n);
            mark(n);
        }
    };
    grid.onpointerdown = (event) => {
        if (event.button !== 0 || garden.compare) {
            return;
        }
        reset();
        grid.setPointerCapture(event.pointerId);
        drag = [];
        extend(plotAt(event));
    };
    grid.onpointermove = (event) => {
        if (drag) {
            extend(plotAt(event));
        } else {
            reset();
            mark(plotAt(event));
        }
    };
    grid.onpointerleave = () => {
        if (!drag) {
            reset();
        }
    };
    grid.onpointerup = () => {
        const stroke = drag;
        drag = null;
        reset();
        if (stroke) {
            gardenPaint(stroke);
        }
    };
    grid.onpointercancel = () => {
        drag = null;
        reset();
    };
    grid.onclick = (event) => {
        const target = event.target.closest('[data-plot]');
        if (event.detail === 0 && target) {
            gardenPaint([Number(target.dataset.plot)]);
        }
    };
}
