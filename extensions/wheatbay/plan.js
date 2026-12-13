// 平面图和三维场景共用同一块田，适合精确布置设施，也可在无 WebGL 时操作。
const buildingMarks = ['💦', '🐝', '🌳', '·', '╫', '🌸', '🏮', '🏡', '🌱', '🐓', '≈', '🌹', '🪑'];
let flat = false;
let supports3D = true;

function tileLabel(index, network) {
    const cell = gardenCell(index);
    if (onDeck(index)) {
        if (cell?.crop || cell?.plant != null) {
            const eta = cell.crop ? finished(cell) ? '可采' : timeText(due(cell) - farmNow()) : '待种';
            return cropNames[deckFlower(cell)] + ' · ' + eta;
        }
        if (cell?.bloom != null) {
            return flowerVarieties[cell.bloom].name;
        }
        return cell ? structures[cell.b][0] : '空台';
    }
    if (!canUse(index)) {
        return '未开垦';
    }
    if (cell?.b === canalId) {
        const flowing = (network ?? waterNetwork()).supplied.has(index);
        return (cell.bridge ? '木桥' : '水渠') + (flowing ? ' · 通水' : ' · 断流');
    }
    if (cell?.b === pastureId) {
        return '放养坪' + (inOrchard(index) ? ' · 果树遮荫' : '');
    }
    if (!cell) {
        return '空地';
    }
    if (cell.crop) {
        const remaining = cell.at == null ? '待浇水' : timeText(due(cell) - farmNow());
        return cropNames[cell.id] + ' · ' + (finished(cell) ? '可收获' : remaining);
    }
    return structures[cell.b][0] + (finished(cell) ? ' · 可收获' : '');
}

function planTile(index, network) {
    const cell = gardenCell(index);
    const classes = ['plot'];
    let symbol = '';
    if (!canUse(index) && !onDeck(index)) {
        classes.push('uncleared');
    } else if (cell?.plant != null || cell?.bloom != null || (onDeck(index) && cell?.b === 1)) {
        symbol = cell.bloom != null ? bloomIcon(cell.bloom) : cell.plant ? ico(cell.plant) : flowerBrushIcon(1);
        classes.push('built');
    } else if (cell?.crop) {
        symbol = ico(cell.id);
        classes.push(cell.at == null ? 'dry' : 'growing');
    } else if (cell?.b === canalId) {
        symbol = canalSymbol(index, network, cell.bridge);
        classes.push(network.supplied.has(index) ? 'flowing' : 'built');
    } else if (cell) {
        symbol = gardenTools.includes(cell.b)
            ? gardenIcon(cell.b, cell.style ?? 0)
            : buildingMarks[cell.b];
        classes.push('built');
        if (cell.b === pastureId) {
            classes.push('pasture');
        }
    }
    if (finished(cell)) {
        classes.push('ripe');
    }
    if (garden && !garden.compare && garden.draft[index]) {
        classes.push('garden-change');
    }
    const owner = bedAt(index);
    const name = owner === -1 ? '' : bedFlags[owner].name + ' · ';
    const dot = owner === -1 ? '' : `<i class="field-dot" style="--flag:${bedFlags[owner].color}"></i>`;
    const x = index % 16 + (onDeck(index) ? 1 : -1);
    const y = onDeck(index) ? ((index - deckStart) >> 4) + 1 : (index >> 4) - 4;
    return `<button class="${classes.join(' ')}" title="${cellName(index)} · ${name}${tileLabel(index, network)}"
        data-plot="${index}" style="grid-column:${x};grid-row:${y}">
        ${symbol}${dot}<small>${cellName(index)}</small></button>`;
}

function previewBuilding(index) {
    if (tool === 'move') {
        return item(moveFrom)?.b;
    }
    return tool.startsWith('b') ? Number(tool.slice(1)) : item(index)?.b;
}

function shadePair(building, index) {
    return (building === pastureId && item(index)?.b === 2) ||
        (building === 2 && item(index)?.b === pastureId);
}

function drawPlan(view) {
    const network = waterNetwork();
    const area = deckFocus ? deckTiles : fields;
    const cells = area.map((n) => planTile(n, network)).join('');
    view.innerHTML = `<div id="plan" class="${deckFocus ? 'deck-plan' : ''}">${cells}</div>`;
    const grid = $('#plan');
    grid.onclick = (event) => {
        const target = event.target.closest('[data-plot]');
        if (target) {
            if (plantingTray) {
                toggleStubble(Number(target.dataset.plot));
            } else {
                useAt(Number(target.dataset.plot));
            }
        }
    };
    grid.onpointerover = (event) => {
        const target = event.target.closest('[data-plot]');
        if (!target) {
            return;
        }
        const index = Number(target.dataset.plot);
        const building = previewBuilding(index);
        const banks = building === canalId ? canalCoverage(index, network) : [];
        for (const plot of grid.children) {
            const n = Number(plot.dataset.plot);
            const distance = range(index, n);
            plot.classList.toggle(
                'orchard',
                distance === 1 && shadePair(building, n),
            );
            plot.classList.toggle(
                'covered',
                banks.includes(n) ||
                    ([0, 1, 8].includes(building) &&
                        distance > 0 &&
                        distance <= (building === 1 ? 2 : 1) &&
                        canUse(n)),
            );
        }
    };
    grid.onpointerleave = () => {
        grid.querySelectorAll('.covered, .orchard').forEach((plot) => plot.classList.remove('covered', 'orchard'));
    };
    if (garden) {
        grid.onpointerover = null;
        paintGardenGrid(grid);
    }
    return {
        isOnRight(plot) {
            return plot != null && plot % 16 >= (deckFocus ? 2 : 8);
        },
        dispose() {
            grid.remove();
        },
    };
}

function switchPlan() {
    closePanel();
    lens?.dispose();
    lens = null;
    flat = !flat;
    paintAll();
}

function sceneTools() {
    const travel = farm.deck ? btn('deck/switch', deckFocus ? '回田' : '花台') : '';
    if (flat) {
        return travel + (supports3D ? btn('plan', '回到岛上') : '');
    }
    return (
        travel + btn('zoomout', '−') +
        btn('fit', '⌖') +
        btn('zoomin', '＋') +
        btn('plan', deckFocus ? '平面图' : '田垄图') +
        btn('photo', '相机') +
        btn('full', '观景')
    );
}

function confirmPlanting() {
    const cost = seedPrice[Number(tool.slice(1))];
    const plots = fields.filter(allowed);
    const count = Math.min(plots.length, Math.floor(farm.coins / cost));
    if (!count) {
        notify('没有可播种的空地或金币不足');
        return;
    }
    const dialog = $('#planting');
    dialog.querySelector('p').textContent =
        `在 ${count} 格空地播种${title(tool)}，花费 ${count * cost} 枚金币？`;
    dialog.querySelector('[data-confirm]').onclick = () => {
        dialog.close();
        batch(plots);
    };
    dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
    dialog.showModal();
}
