// 计划只投影到场景，不进入格子、碰撞、生产与收成计算。
function constructionPreview(scene, island, invalidate) {
    const preview = {...scene, preview: true, bright: false, night: false, dials: null, glow() {}, buildingSmoke: []};
    function outline(plans, opacity) {
        if (!plans.length) return;
        const group = scene.portGroup(() => {
            for (const {type, index} of plans) {
                const [x, z] = index === null ? [0, 0] : farmPoint(index);
                if (!regionBuilding(preview, {cells: {}}, 0, {type}, x, z)) {
                    drawBuilding(preview, {type}, x, z);
                }
            }
        });
        const material = new THREE.MeshStandardMaterial({
            flatShading: true, transparent: true, depthWrite: false, opacity, emissive: scene.night ? '#736948' : '#173d37',
        });
        for (const mesh of group.children) {
            mesh.material = material;
            mesh.castShadow = false;
        }
        return group;
    }
    const visible = (island.plans || []).filter(plan =>
        !plan.hidden && !island.cells[plan.index] && !island.ground[plan.index]);
    const saved = outline(visible, scene.night ? .65 : .5);
    let hover;
    let previous;
    return (show, type, index) => {
        if (saved) saved.visible = show;
        if (hover) hover.visible = false;
        if (type && Number.isInteger(index)) {
            if (previous !== type) {
                if (hover) {
                    hover.removeFromParent();
                    hover.children[0]?.material.dispose();
                    for (const mesh of hover.children) mesh.dispose();
                }
                hover = outline([{type, index: null}], .64);
                previous = type;
            }
            const [x, z] = farmPoint(index);
            hover.visible = true;
            hover.position.set(x, 0, z);
        }
        invalidate();
    };
}

const projects = (() => {
    const dialog = document.getElementById('projectDialog');
    let pending = false;
    let origin = null;
    let destinationIsland;
    const list = () => here().plans || [];
    const find = id => list().find(plan => plan.id === id);
    const name = plan => items.objects[plan.type][0];
    function pin(plan) {
        if (plan.hidden || here().cells[plan.index] || here().ground[plan.index]) return '';
        const [x, z] = farmPoint(plan.index);
        const label = name(plan) + ' · 建设计划';
        const selectedPlan = screen === 'project' && choice.id === plan.id;
        const attributes = 'data-id="' + plan.id + '" data-marker="' + x + ',' + z +
            '" aria-label="' + label + '" title="' + label + '"';
        return button('projectOpen', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
            '<path d="M4 20h5L21 8l-5-5L4 15Zm9-14 5 5M4 20h16"/></svg>',
            'planPin' + (selectedPlan ? ' chosen' : ''), attributes);
    }
    function show(id, focus = true) {
        const plan = find(id);
        if (!plan) return false;
        if (origin?.id === plan.id) origin = null;
        screen = 'project';
        category = 'build';
        choice = {id: plan.id};
        selected = plan.index;
        folded = true;
        if (focus) focusPlot(selected);
        return true;
    }
    function draft() {
        if (screen === 'project') return {island: game.current, project: choice.id, returnProject: origin, camera: {...cameraState}};
        if (origin) return {returnProject: origin};
    }
    function progress(plan, island = game.current) {
        const quote = farm.projectStatus({...game, current: island}, plan);
        if (quote.occupied) return '原址已占用';
        if (quote.lock) return quote.lock.label;
        const parts = [];
        if (quote.price > game.coins) parts.push('差 ' + (quote.price - game.coins) + ' 金币');
        if (Object.keys(quote.missing).length) parts.push('缺' + picnicCost(quote.missing));
        return parts.join(' · ') || '可以建造';
    }
    function primary(plan, quote) {
        if (quote.occupied) return button('projectMove', '换位置', 'trayPay');
        if (quote.lock) return gate(quote.lock);
        if (game.coins < quote.price) return earnAction(quote.price);
        const missing = Object.keys(quote.missing)[0];
        if (missing) return workshop.source(missing, quote.cost[missing]);
        return button('projectBuild', '建造' + money(quote.price), 'trayPay');
    }
    function gateOpen(lock) {
        if (lock?.island) return mapOpen(lock.island);
        showLevel();
    }
    function gate(lock) {
        return lock.island ? button('projectGate', '查看' + farm.names[lock.island], 'trayPay', 'data-index="' + lock.island + '"')
            : button('projectGate', '查看升级条件', 'trayPay');
    }
    function earnAction(price) {
        const oneCorrection = game.earning === 'correct' && price - game.coins <= farm.correctionPay;
        if (game.dailyAvailable && !oneCorrection) return button('projectDaily', '做每日一题 · +' + farm.dailyPay, 'trayPay');
        return button('correct', earningLabel() + (game.earning === 'correct' ? ' · +' + farm.correctionPay : ''), 'trayPay');
    }
    function tray() {
        const plan = find(choice.id);
        const quote = farm.projectStatus(game, plan);
        const line = quote.occupied ? '原址已占用' : quote.lock?.label || picnicCost(quote.cost);
        const price = quote.price > game.coins ? ' · 差 ' + (quote.price - game.coins) + ' 金币' : '';
        return modelCard({kind: plan.type, color: '乳白'}) +
            '<div class="plotInfo"><b>' + name(plan) + ' · 计划</b><small>' + line + price + '</small></div>' +
            primary(plan, quote) + button('projectManage', '材料与位置', 'trayLink') +
            button('projectClose', '×', 'trayClose', 'aria-label="保留计划并关闭"');
    }
    function manage(cancel = false) {
        const plan = find(choice.id);
        const quote = farm.projectStatus(game, plan);
        const tools = (quote.occupied ? '' : button('projectMove', '换位置', 'minor')) +
            button('projectHide', plan.hidden ? '显示模型' : '隐藏模型', 'minor') +
            button('projectRemove', '取消计划', 'plain');
        const header = '<header><h2>' + name(plan) + ' · 建设计划</h2>' +
            button('projectDialogClose', '×', 'trayClose', 'aria-label="关闭"') + '</header>';
        const art = scene.thumbnail({key: 'base.' + plan.type, kind: plan.type, origin: 'base'});
        const status = progress(plan);
        const summary = '<div class="workHero">' + art + '<div><b>' + status + '</b><p>余额 ' +
            game.coins + ' / 需 ' + quote.price + ' 金币</p></div></div>';
        dialog.innerHTML = header + (cancel ?
            '<p>取消这个计划？已备好的材料会留在仓库里。</p><footer>' +
                button('projectManage', '保留', 'minor') + button('projectCancel', '确认取消', 'trayPay') + '</footer>'
            : summary + workshop.bill(quote.cost) + '<footer>' + tools + primary(plan, quote) + '</footer>');
        if (!dialog.open) dialog.showModal();
        syncVisibility();
    }
    function submit(task) {
        if (pending) return;
        const plan = find(choice?.id || choice?.relocate);
        const type = plan?.type || choice.type;
        const index = ['save', 'move'].includes(task) ? selected : plan.index;
        pending = true;
        dialog.close();
        send('project', {
            task, id: plan?.id, revision: plan?.revision, index, island: game.current, type, cost: farm.costs[type],
        });
    }
    function receive(result) {
        pending = false;
        if (result.error) return;
        if (result.task === 'build' || result.task === 'cancel') {
            screen = 'home';
            folded = true;
            selected = choice = null;
            return;
        }
        show(result.id, false);
    }
    function rememberSource() {
        if (screen === 'project' && !origin) {
            origin = {id: choice.id, island: game.current, camera: {...cameraState}};
        }
    }
    function back() {
        if (!origin) return;
        if (game.current !== origin.island) {
            destinationIsland = {island: origin.island, project: origin.id, camera: origin.camera};
            return send('visit', {index: origin.island});
        }
        const camera = origin.camera;
        if (show(origin.id, false)) Object.assign(cameraState, camera);
        render();
    }
    function shortcut() {
        if (!origin || !game.islands[origin.island]?.plans?.some(plan => plan.id === origin.id)) return '';
        const plan = game.islands[origin.island].plans.find(plan => plan.id === origin.id);
        return button('projectBack', '返回' + name(plan) + '计划', 'trayLink');
    }
    function handle(target) {
        const {op, id, index} = target.dataset;
        switch (op) {
            case 'projectDaily':
                dialog.close();
                return send('daily', {date: game.offer.date, draft: editingDraft()});
            case 'projectGate':
                dialog.close();
                return index ? mapOpen(Number(index)) : showLevel();
            case 'projectManage':
                return manage();
            case 'projectDialogClose':
                return dialog.close();
            case 'projectRemove':
                return manage(true);
            case 'projectBack':
                return back();
            case 'projectOpen':
                show(id);
                break;
            case 'projectMove': {
                const plan = find(choice.id);
                dialog.close();
                choice = {type: plan.type, relocate: plan.id};
                screen = 'plan';
                selected = null;
                break;
            }
            case 'projectStopMove':
                show(choice.relocate, false);
                break;
            case 'projectClose':
                folded = true;
                screen = 'home';
                selected = choice = null;
                break;
            default: {
                const tasks = {projectSave: 'save', projectBuild: 'build', projectMoved: 'move',
                    projectHide: 'hide', projectCancel: 'cancel'};
                if (tasks[op]) return submit(tasks[op]);
                return;
            }
        }
        render();
    }
    function arrive() {
        if (!destinationIsland || game.current !== destinationIsland.island) return;
        const target = destinationIsland;
        destinationIsland = null;
        if (target.project) {
            if (show(target.project, false)) {
                Object.assign(cameraState, target.camera);
                render();
            }
        } else {
            target.action();
        }
    }
    function travel(island, action) {
        if (island === game.current) return action();
        destinationIsland = {island, action};
        send('visit', {index: island});
    }
    dialog.onclose = () => syncVisibility();
    return {dialog, list, show, find, pin, draft, progress, tray, handle, receive, rememberSource, shortcut,
        arrive, travel, gate, gateOpen, earnAction, resume: data => { origin = data || null; }};
})();

// 先找能立即收取的产物，其次找空闲设备；已开工的同款可直接查看到期时间。
function materialSource(type) {
    if (Object.hasOwn(items.crops, type)) return {crop: type};
    // 同一种库存可以来自不同动物。优先使用仓库中已有的、其次使用当前能安放的品种。
    const kinds = Object.keys(items.processes).filter(kind =>
        kind !== 'hen' && Object.hasOwn(items.processes[kind], type));
    if (!kinds.length) return;
    const stored = game.storage.find(row => kinds.includes(row.object.type));
    return {kind: stored?.object.type || kinds.find(kind => !farm.lock(game, kind)) || kinds[0]};
}

function sourceCells(type, station) {
    const candidates = [];
    const now = Date.now();
    for (const [island, land] of game.islands.entries()) {
        for (const [key, cell] of Object.entries(land.cells)) {
            if (station && (cell.crop || IslandProduction.station(cell) !== station)) {
                continue;
            }
            if (cell.crop) {
                if (type !== cell.type) continue;
            } else {
                const recipe = IslandProduction.recipes(cell)?.[type];
                if (!recipe || recipe.level > game.level || recipe.island >= game.islands.length) continue;
            }
            const producing = cell.crop || IslandProduction.batch(cell)?.type === type;
            const priority = !cell.due ? 1 : producing && cell.due <= now ? 0 : producing ? 2 : 3;
            candidates.push({island, index: Number(key), priority, due: cell.due || 0});
        }
    }
    return candidates.sort((a, b) => a.priority - b.priority ||
        Number(b.island === game.current) - Number(a.island === game.current) || a.due - b.due);
}
function materialAction(type) {
    const source = materialSource(type);
    if (!source) return items.stock[type];
    const [cell] = sourceCells(type);
    if (cell?.priority === 0) return '收取' + items.stock[type];
    if (source.crop) return '去种' + items.crops[type][0];
    if (source.kind === 'oven') return game.picnic.oven ? '去烤炉' : '去建烤炉';
    if (cell) {
        const station = game.islands[cell.island].cells[cell.index];
        return '去' + items.objects[station.type][0];
    }
    if (Object.hasOwn(items.animals, source.kind)) return '去养' + items.objects[source.kind][0];
    const stored = game.storage.some(row => row.object.type === source.kind);
    return (stored ? '安放' : '去建') + items.objects[source.kind][0];
}
function startPlacement(type, target = 0, reward = '', view = null) {
    const planting = Boolean(items.crops[type]);
    const prior = seedSelection() ? choice : null;
    const carried = (screen === 'choices' || screen === 'plan') && !here().cells[selected] ? selected : null;
    selected = planting || lineType(type, reward) ? null : carried;
    category = planting ? 'sow' : 'build';
    choice = {type, target, reward, view};
    if (planting || lineType(type, reward)) {
        choice.indices = planting && prior?.indices || (carried === null ? [] : [carried]);
        choice.history = planting && prior?.history || choice.indices.map(index => ({index, position: -1}));
    }
    screen = 'plan';
    folded = true;
    if (cameraState.scale <= 1) cameraState.scale = homeScale;
    render();
}

function findMaterial(type, count = 1, station) {
    const source = station ? {kind: station} : materialSource(type);
    if (!source) return;
    projects.rememberSource();
    for (const id of ['album', 'workshop', 'projectDialog', 'picnic']) element(id).close();
    const missing = Math.max(1, count - (game.stock[type] || 0));
    if (source.kind === 'oven') {
        return projects.travel(0, () => openPicnic('oven'));
    }
    const [cell] = sourceCells(type, station);
    if (cell && (cell.priority === 0 || !source.crop)) {
        return projects.travel(cell.island, () => {
            selected = cell.index;
            focusPlot(selected);
            screen = 'detail';
            folded = true;
            render();
            const station = here().cells[selected];
            if (!station.due && Object.keys(IslandProduction.recipes(station)).length > 1) {
                workshop.handle({dataset: {op: 'workSelect'}});
            }
        });
    }
    const kind = source.crop || source.kind;
    const recipe = items.processes[kind]?.[type];
    if (recipe?.island >= game.islands.length) return mapOpen(recipe.island);
    if (recipe?.level > game.level) return showLevel();
    const locked = farm.lock(game, kind);
    if (locked) return locked.island ? mapOpen(locked.island) : showLevel();
    if (source.crop) return startPlacement(kind, Math.ceil(missing / (items.yields[kind] || 1)));
    const stored = game.storage.find(row => row.object.type === kind);
    if (stored) {
        selected = null;
        choice = {id: stored.id, view: 'mine'};
        screen = 'stored';
        folded = true;
        if (cameraState.scale === 1) cameraState.scale = homeScale;
        return render();
    }
    const planned = projects.list().find(row => row.type === kind);
    if (planned) {
        projects.show(planned.id);
        return render();
    }
    startPlacement(kind);
}
