function portView(op) {
    const [east, south] = portHome(scouting?.island || here());
    const options = {
        center: [
            {scale: 1, east: 0, south: -0.55, yaw: 0.063, pitch: 0.649},
            {scale: 1, east: -0.5, south: -5.65, yaw: 0.041, pitch: 0.651},
            {scale: 1, east: 0, south: -1.86, yaw: 0.053, pitch: 0.632},
            {scale: 1, east: 0, south: -2.39, yaw: 0.064, pitch: 0.639},
        ][viewedIsland()],
        focus: {scale: 4.65, east: east + 1.03, south: south + 0.72, yaw: 0.28, pitch: 0.692},
        dockView: islandTheme(viewedIsland()).dockView,
        hillView: islandTheme(viewedIsland()).hillView,
    };
    Object.assign(cameraState, options[op], {touring: false});
}

// 预览在子页面中完成。点击保存才向宿主发送完整方案，不进入农场交易或考试结算。
const portStudio = (() => {
    const pane = document.getElementById('portStudio');
    const {catalog, limit} = PortLayout;
    let draft = null;
    let choice = -1;
    let adding = '';
    let repeat = false;
    let snap = false;
    let template = null;
    let tab = '民居街市';
    let inspected = '';
    let environment = false;
    let pending;
    let records;
    let past = [];
    let future = [];
    let waiting = false;
    let saveTimer;
    let photograph = false;
    let confirmation = '';
    let original;
    let originalView;
    const active = () => draft !== null;
    const selectedPiece = () => draft.pieces[choice];
    const layout = (island, index = game.current) =>
        (index === game.current && draft) || game.portLayouts?.[index] || islandLayout(index, island);
    const control = (op, text, extra = '', style = '') => button('port-' + op, text, style, extra);
    function leave() {
        scene?.ghost?.(null);
        draft = null;
        waiting = false;
        clearTimeout(saveTimer);
        pending = null;
        inspected = '';
        pane.hidden = true;
        confirmation = '';
        document.body.classList.remove('arranging');
        photo(false);
    }
    function start() {
        originalView = {...cameraState, touring: false};
        if (tab === '已放') tab = '民居街市';
        original = layout(here());
        draft = structuredClone(original);
        past = [];
        future = [];
        adding = '';
        choice = -1;
        screen = 'decor';
        pane.hidden = false;
        document.body.classList.add('arranging');
        cameraState.touring = false;
        refresh();
    }
    function refresh() {
        scene.ghost?.(null);
        showDesk();
        render();
    }
    function done(cancel) {
        if (cancel) {
            Object.assign(cameraState, originalView);
        }
        leave();
        screen = 'home';
        render();
    }
    function saved(data) {
        if (!waiting) {
            return;
        }
        waiting = false;
        clearTimeout(saveTimer);
        if (data.error) {
            pending = null;
            showDesk();
            notify(data.error);
            return;
        }
        game.portLayouts ??= [];
        game.portLayouts[game.current] = draft;
        if (pending) return toOperation(pending);
        done(false);
        notify('景观布局已保存');
    }
    function photo(on) {
        photograph = on;
        document.body.classList.toggle('portPhoto', on);
        element('leavePhoto').hidden = !on;
        if (on) {
            panel.hidden = true;
            scene.size();
        }
    }
    function pins() {
        let existing = '';
        for (const row of records.values()) {
            if (!allowed(row) || row.origin === 'port') continue;
            for (const place of row.places) {
                if (place.island !== game.current) continue;
                const [x, z] = place.cell ? farmPoint(place.index) : lampPoint(place.slot);
                const attrs =
                    'data-marker="' +
                    x +
                    ',' +
                    z +
                    '" aria-label="查看' +
                    esc(row.name) +
                    '" title="' +
                    esc(row.name) +
                    '" ';
                existing += place.cell
                    ? button('locate', '•', 'portPin farmPin', attrs + 'data-index="' + place.index + '"')
                    : button('collection', '•', 'portPin farmPin', attrs + 'data-reward="' + esc(row.item.date) + '"');
            }
        }
        return (
            existing +
            draft.pieces
                .map((piece, index) => {
                    if (portConflict(here(), piece, game.current, draft)) {
                        return '';
                    }
                    const label = catalog[piece.kind].name;
                    const attrs = `data-id="${index}" data-marker="${piece.x},${piece.z}" title="${label}" aria-label="选择${label}"`;
                    return control(
                        'pick',
                        index === choice ? '✦' : '•',
                        attrs,
                        'portPin' + (index === choice ? ' selected' : ''),
                    );
                })
                .join('')
        );
    }
    function startChange() {
        past.push({layout: structuredClone(draft), choice});
        if (past.length > 60) {
            past.shift();
        }
        future = [];
    }
    function rollback(from, to) {
        inspected = '';
        const entry = from.pop();
        if (entry) {
            to.push({layout: draft, choice});
            draft = entry.layout;
            choice = entry.choice;
            adding = '';
        }
    }
    function choose(index, focus) {
        adding = '';
        choice = index;
        inspected = '';
        if (focus && selectedPiece()) {
            const {x, z} = selectedPiece();
            Object.assign(cameraState, {east: x, south: z, scale: Math.max(cameraState.scale, 3.4), touring: false});
        }
        refresh();
    }
    function pendingPiece(x, z) {
        const base = adding ? template : selectedPiece();
        if (!base) {
            return;
        }
        const align = value => (snap ? Math.floor(value) + 0.5 : Math.round(value * 10) / 10);
        return {...base, x: align(x), z: align(z)};
    }
    function conflict(piece) {
        if (
            draft.pieces.some(
                (other, index) =>
                    index !== choice &&
                    other.kind === piece.kind &&
                    Math.hypot(other.x - piece.x, other.z - piece.z) < 0.09,
            )
        ) {
            return '这里已经有相同的布景';
        }
        return portConflict(here(), piece, game.current, draft);
    }
    function place(x, z) {
        const piece = pendingPiece(x, z);
        const reason = conflict(piece);
        if (reason) {
            notify(reason);
            return;
        }
        if (adding && draft.pieces.length >= limit) {
            notify('布景已满，请先收起一件');
            return;
        }
        startChange();
        if (adding) {
            draft.pieces.push(piece);
            if (!repeat) {
                choice = draft.pieces.length - 1;
                adding = '';
            }
        } else {
            draft.pieces[choice] = piece;
        }
        refresh();
    }
    function tap(event, camera, canvas) {
        if (photograph) {
            return true;
        }
        if (!active()) {
            return false;
        }
        if (waiting || event.target !== canvas || confirmation) {
            return true;
        }
        const point = pointerPosition(event, camera, canvas);
        if (adding || selectedPiece()) {
            place(point.x, point.z);
        } else {
            const found = draft.pieces.findIndex(
                piece =>
                    !portConflict(here(), piece, game.current, draft) &&
                    Math.hypot(point.x - piece.x, point.z - piece.z) < catalog[piece.kind].radius * piece.size,
            );
            if (found >= 0) {
                choose(found, false);
            } else {
                notify('点物件底部选中，或从「已放」里定位');
            }
        }
        return true;
    }
    function hover(event, camera, canvas) {
        if (!active() || waiting || confirmation) return;
        if (!event || event.buttons || event.target !== canvas || !(adding || selectedPiece())) {
            scene.ghost(null);
            return;
        }
        const {x, z} = pointerPosition(event, camera, canvas);
        const piece = pendingPiece(x, z);
        scene.ghost(piece, conflict(piece));
    }
    function pointerPosition(event, camera, canvas) {
        const bounds = canvas.getBoundingClientRect();
        const ray = new THREE.Raycaster();
        ray.setFromCamera(
            {
                x: (2 * (event.clientX - bounds.left)) / bounds.width - 1,
                y: 1 - (2 * (event.clientY - bounds.top)) / bounds.height,
            },
            camera,
        );
        const kind = adding || selectedPiece()?.kind;
        const zone = catalog[kind]?.zone;
        const planeY = zone === 'sea' || zone === 'pier' || zone === 'bridge' ? 0 : 0.445;
        const point = new THREE.Vector3();
        ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY), point);
        return point;
    }
    function selection() {
        const entry = selectedPiece();
        if (!entry) {
            const instructions = adding
                ? repeat
                    ? '连续安放 · R 旋转 · Esc 结束'
                    : '点击安放 · R 旋转'
                : '点选物件，再点地面移动';
            return (
                '<div class="portHint"><b>' +
                (adding ? catalog[adding].name : '自由布景') +
                '</b><small>' +
                instructions +
                '</small>' +
                (adding ? control('deselect', '取消') : '') +
                '</div>'
            );
        }
        const reason = portConflict(here(), entry, game.current, draft);
        const recolor = [
            'cottage',
            'inn',
            'shop',
            'bakery',
            'post',
            'terrace',
            'windTulips',
            'tideHut',
            'tideVine',
            'reefFan',
        ].includes(entry.kind)
            ? control('paint', '换色')
            : '';
        const position = reason || '点地面移动 · ' + entry.turn * 15 + '° · ' + Math.round(entry.size * 100) + '%';
        return `<div class="portHint"><b>${catalog[entry.kind].name}</b><small>${position}</small>
            ${control('deselect', '完成')}</div>
            <div class="adjust">${control('left', '左转')}${control('right', '右转')}
            ${recolor}${control('clone', '复制')}${control('shrink', '缩小')}${control('grow', '放大')}${control('remove', '收起', '', 'danger')}</div>`;
    }
    function panelControl(next) {
        const label = next;
        return control('tab', label, 'data-tab="' + next + '"', tab === next ? 'chosen' : '');
    }
    function nativeEntry(row) {
        const artwork = islandIllustration(row);
        const label = artwork + '<b>' + esc(row.name) + '</b><small>' + esc(islandCost(row)) + '</small>';
        return control('inspect', label, 'data-key="' + esc(row.key) + '"', inspected === row.key ? 'chosen' : '');
    }
    function inspectActions(row) {
        const actions = [];
        const {item, kind, stored, origin} = row;
        if (stored.length) actions.push(button('stored', '重新安放', '', 'data-id="' + esc(stored[0].id) + '"'));
        if (origin === 'base' && Object.hasOwn(farm.costs, kind) && !recipeLock(kind)) {
            actions.push(button('plan', stored.length ? '另建' : '选址建造', 'primary', 'data-type="' + kind + '"'));
        }
        if (item && row.stock && !stored.length && !items.onSea(kind)) {
            actions.push(
                button(
                    'plan',
                    '安放',
                    'primary',
                    'data-type="' + items.placement[kind] + '" data-reward="' + esc(item.date) + '"',
                ),
            );
        }
        if (item)
            actions.push(
                button(
                    'collection',
                    items.onSea(kind) ? '海上安放与收回' : '查看收藏',
                    '',
                    'data-reward="' + esc(item.date) + '"',
                ),
            );
        const local = row.places.filter(place => place.island === game.current && place.cell);
        if (local.length) actions.push(button('locate', '岛上查看', '', 'data-index="' + local[0].index + '"'));
        if (origin === 'daily' && !item) actions.push(button('worldHistory', '查看每日图鉴'));
        const text = item ? items.describe(item) : row;
        const note = origin === 'base' ? recipeLock(kind) : '';
        return (
            '<div class="portHint"><b>' +
            esc(row.name) +
            '</b><small>' +
            esc(text.what + text.use) +
            (note ? '<br>' + esc(note) : '') +
            '</small>' +
            control('deselect', '关闭') +
            '</div><div class="adjust">' +
            actions.join('') +
            '</div>'
        );
    }
    function palette() {
        const tabs = [...new Set([...records.values()].filter(allowed).map(row => row.chapter))];
        if (tab !== '已放' && !tabs.includes(tab)) tab = '民居街市';
        const books = Object.entries(items.directory.volumes)
            .map(([title, sections]) => ({title, chapters: Object.keys(sections).filter(name => tabs.includes(name))}))
            .filter(book => book.chapters.length);
        const volumes = books
            .map(({title, chapters}) => {
                const selected = chapters.includes(tab);
                const chapter = selected ? tab : chapters[0];
                return control(
                    'volume',
                    title,
                    'data-chapter="' + chapter + '" aria-pressed="' + selected + '"',
                    selected ? 'current' : '',
                );
            })
            .join('');
        const headings = books
            .map(
                ({chapters}) =>
                    '<div class="portTabs"' +
                    (chapters.includes(tab) ? '' : ' hidden') +
                    '>' +
                    chapters.map(panelControl).join('') +
                    '</div>',
            )
            .join('');
        const visible = [...records.values()].filter(row => allowed(row) && (tab === '已放' || row.chapter === tab));
        let content = '';
        let lastGroup = '';
        for (const row of visible) {
            const local = row.places.filter(place => place.island === game.current);
            if (tab === '已放' && !local.length) continue;
            const heading = tab === '已放' ? row.chapter : row.group;
            if (heading !== lastGroup) {
                lastGroup = heading;
                content += '<h4>' + heading + '</h4>';
            }
            if (tab === '已放') {
                for (const place of local) {
                    const label = esc(row.name);
                    const detail = place.hidden
                        ? '暂时隐藏'
                        : place.cell
                          ? '地块 ' + (place.index + 1)
                          : place.piece
                            ? '自由摆放'
                            : '海上收藏';
                    const html =
                        islandIllustration(row, place.piece?.paint) +
                        '<b>' +
                        label +
                        '</b><small>' +
                        detail +
                        '</small>';
                    if (place.piece) {
                        content += control(
                            'locate',
                            html,
                            'data-id="' + place.number + '"',
                            choice === place.number ? 'chosen' : '',
                        );
                    } else if (place.cell) {
                        content += button('locate', html, '', 'data-index="' + place.index + '"');
                    } else {
                        content += button('collection', html, '', 'data-reward="' + esc(row.item.date) + '"');
                    }
                }
            } else if (row.origin === 'port') {
                const html = islandIllustration(row) + '<b>' + row.name + '</b><small>' + islandCost(row) + '</small>';
                content += control('add', html, 'data-kind="' + row.kind + '"', adding === row.kind ? 'chosen' : '');
            } else {
                content += nativeEntry(row);
            }
        }
        return (
            '<div class="buildVolumes">' +
            volumes +
            '</div>' +
            headings +
            '<div class="portCatalog">' +
            (content || '尚未安放') +
            '</div>'
        );
    }
    function allowed(row) {
        if (row.chapter === '作物' || ['stock', 'terrain'].includes(row.origin)) return false;
        if (row.origin !== 'port') return true;
        const local = row.places.some(place => place.island === game.current);
        const district = districtOf(row.kind);
        return local || district === null || district === game.current;
    }
    function showDesk() {
        const scroll = pane.querySelector('.portCatalog')?.scrollTop || 0;
        records = islandContents(game, layout);
        const [shore, lane, groves, flowers, gulls] = [
            ['岸景', '小路', '林带', '野花', '海鸟'],
            ['河堤', '田埂', '林带', '花田', '海鸟'],
            ['岩礁', '栈道', '藤林', '星花', '水母'],
            ['海礁', '海径', '藻林', '珊瑚', '鱼群'],
        ][game.current];
        const settings = {shore, lane, groves, flowers, gulls};
        if (game.current !== 3) Object.assign(settings, {river: '河流', lake: '湖泊'});
        const toggles = Object.entries(settings)
            .map(([field, label]) =>
                control(
                    'toggle',
                    label,
                    `data-field="${field}" aria-pressed="${draft[field]}"`,
                    draft[field] ? 'on' : '',
                ),
            )
            .join('');
        const modes =
            '<div class="portModes">' +
            control('repeat', '连续安放', 'aria-pressed="' + repeat + '"', repeat ? 'on' : '') +
            control('snap', '对齐格心', 'aria-pressed="' + snap + '"', snap ? 'on' : '') +
            '</div>';
        const title =
            '<div class="portTitle"><b>建造</b>' +
            panelControl('已放') +
            button('terrainOpen', '地形') +
            control('environment', '环境', '', environment ? 'chosen' : '') +
            '</div>';
        const prompt = {
            clear: '清空免费景观？',
            reset: '重置免费景观？',
            cancel: '放弃景观修改？',
            route: '保存景观并继续？',
        };
        const bottom = confirmation
            ? '<b>' +
              prompt[confirmation] +
              '</b>' +
              control('back', '返回') +
              control('confirm', confirmation === 'route' ? '保存并继续' : '确定', '', 'primary')
            : control('cancel', '退出') +
              control('clear', '清空') +
              control('reset', '默认') +
              control('save', waiting ? '保存中' : '保存', '', 'primary');
        const edits =
            '<div class="portMoves">' +
            control('undo', '撤销', past.length ? '' : 'disabled') +
            control('redo', '重做', future.length ? '' : 'disabled') +
            '<small>免费景观 ' +
            draft.pieces.length +
            ' / ' +
            limit +
            '</small></div>';
        const tools =
            inspected && records.has(inspected)
                ? inspectActions(records.get(inspected))
                : adding || selectedPiece()
                  ? selection() + modes
                  : '<small class="portHelp">点物件底部选中，也可在「已放」里定位</small>';
        const options = environment ? '<div class="portSwitch">' + toggles + '</div>' : '';
        pane.innerHTML = title + options + tools + palette() + edits + '<div class="portBottom">' + bottom + '</div>';
        if (scroll) pane.querySelector('.portCatalog').scrollTop = scroll;
        pane.classList.toggle('targeting', Boolean(adding || selectedPiece()));
    }
    function toOperation(target) {
        leave();
        screen = 'home';
        selected = null;
        if (target.dataset.op === 'collection' || target.dataset.op === 'worldHistory') {
            render();
            return dailyAlbum.open(
                target.dataset.op === 'collection' ? 'mine' : 'history',
                target.dataset.reward || '',
            );
        }
        handleButton(target);
    }
    function commit() {
        waiting = true;
        saveTimer = setTimeout(() => saved({error: '保存未确认，修改仍在，请重试'}), 4000);
        send('savePort', {layout: draft, island: game.current});
    }
    function command(target) {
        const {op, kind, id, field} = target.dataset;
        if (op !== 'port-confirm') {
            confirmation = '';
            pending = null;
        }
        switch (op.slice(5)) {
            case 'environment':
                environment = !environment;
                break;
            case 'inspect':
                inspected = target.dataset.key;
                choice = -1;
                adding = '';
                break;
            case 'volume':
            case 'tab':
                inspected = adding = '';
                choice = -1;
                tab = target.dataset.tab ?? target.dataset.chapter;
                pane.querySelector('.portCatalog').scrollTop = 0;
                break;
            case 'repeat':
                repeat = !repeat;
                break;
            case 'snap':
                snap = !snap;
                break;
            case 'clone':
                template = {...selectedPiece()};
                adding = template.kind;
                choice = -1;
                break;
            case 'add':
                inspected = '';
                template = {kind, turn: 0, size: 1};
                choice = -1;
                adding = kind;
                break;
            case 'locate':
                return choose(Number(id), true);
            case 'pick':
                return choose(Number(id) === choice ? -1 : Number(id), false);
            case 'deselect':
                return choose(-1, false);
            case 'undo':
                rollback(past, future);
                break;
            case 'redo':
                rollback(future, past);
                break;
            case 'paint':
                startChange();
                selectedPiece().paint = ((selectedPiece().paint || 0) + 1) % 5;
                break;
            case 'remove':
                startChange();
                draft.pieces.splice(choice, 1);
                choice = -1;
                break;
            case 'toggle':
                startChange();
                draft[field] = !draft[field];
                break;
            case 'left':
            case 'right':
            case 'shrink':
            case 'grow':
                adjust(op);
                break;
            case 'save':
                commit();
                break;
            case 'cancel':
                if (JSON.stringify(draft) === JSON.stringify(original)) {
                    return done(true);
                }
                confirmation = 'cancel';
                break;
            case 'reset':
            case 'clear':
                confirmation = op.slice(5);
                break;
            case 'confirm':
                if (confirmation === 'route') {
                    confirmation = '';
                    commit();
                    break;
                }
                if (confirmation === 'cancel') {
                    return done(true);
                }
                startChange();
                draft =
                    confirmation === 'reset'
                        ? islandLayout(game.current, here())
                        : {
                              format: 1,
                              pieces: [],
                              shore: false,
                              lane: false,
                              groves: false,
                              flowers: false,
                              gulls: false,
                          };
                choice = -1;
                inspected = adding = confirmation = '';
                break;
        }
        refresh();
    }
    function adjust(op) {
        const piece = selectedPiece();
        startChange();
        if (op === 'port-left' || op === 'port-right') {
            piece.turn = (piece.turn + (op === 'port-left' ? 1 : 23)) % 24;
        } else {
            const next = Math.round(piece.size * 10) + (op === 'port-grow' ? 1 : -1);
            piece.size = THREE.MathUtils.clamp(next, 6, 16) / 10;
        }
    }
    function action(target) {
        const {op} = target.dataset;
        if (active() && ['plan', 'stored', 'terrainOpen', 'locate', 'collection', 'worldHistory'].includes(op)) {
            if (waiting) return true;
            if (JSON.stringify(draft) !== JSON.stringify(original)) {
                pending = target;
                confirmation = 'route';
                showDesk();
            } else {
                toOperation(target);
            }
            return true;
        }
        if (
            ['sow', 'plan', 'stored', 'terrainOpen'].includes(op) &&
            Math.max(Math.abs(cameraState.east), Math.abs(cameraState.south)) >= 9
        ) {
            portView('focus');
        }
        if (op === 'photo') {
            photo(!photograph);
            if (!photograph) {
                render();
            }
        } else if (op === 'north') {
            Object.assign(cameraState, {yaw: 0, touring: false});
            scene.size();
        } else if (['dockView', 'hillView', 'focus', 'center'].includes(op)) {
            portView(op);
            if (!scouting && screen === 'home' && (op === 'dockView' || op === 'hillView') && !folded) {
                setFolded(true);
            }
            render();
        } else if (active()) {
            if (op.startsWith('port-') && !waiting) {
                command(target);
            }
            return !['north', 'plus', 'minus'].includes(op);
        } else {
            return false;
        }
        return true;
    }
    function key(event) {
        if (photograph && event.key === 'Escape') {
            photo(false);
            render();
            return true;
        }
        if (!active()) {
            return false;
        }
        if (!waiting && (event.metaKey || event.ctrlKey) && event.code === 'KeyZ') {
            event.preventDefault();
            rollback(...(event.shiftKey ? [future, past] : [past, future]));
            confirmation = '';
            pending = null;
            refresh();
            return true;
        }
        if (!waiting && !confirmation && event.code === 'KeyR' && (adding || selectedPiece())) {
            if (adding) {
                template.turn = (template.turn + 1) % 24;
            } else {
                adjust('port-left');
            }
            refresh();
            return true;
        }
        if (event.key === 'Escape' && !waiting) {
            if (confirmation) {
                confirmation = '';
                pending = null;
                showDesk();
            } else if (adding || selectedPiece() || inspected) {
                choose(-1, false);
            } else {
                command(pane.querySelector('[data-op="port-cancel"]'));
            }
        }
        return true;
    }
    return {active, start, layout, action, pins, tap, hover, refresh, key, leave, saved};
})();

// 先让建造和图鉴按钮可用。只为还留在当前页面上的卡片出图，相同物件共用一次取景。
const portImages = new Map();
const portPending = new Map();
let thumbnailGL, thumbnailFrame;
let thumbnailId = 0, busyThumbnails = 0;
function portThumbnail(scene, entry, paint = 0) {
    const key = [entry.key, scene.region, scene.season, scene.weather === 'snow', paint].join('/');
    const image = portImages.get(key);
    if (image) return '<img alt="" draggable="false" src="' + image + '">';
    const job = portPending.get(key) || {id: ++thumbnailId};
    job.capture = () => renderThumbnail(scene, entry, paint);
    portPending.set(key, job);
    resumePortThumbnails();
    return '<img alt="" draggable="false" data-thumb="' + job.id + '">';
}

function resumePortThumbnails() {
    if (thumbnailFrame || portPending.size === busyThumbnails || document.body.inert || busyThumbnails >= 3) return;
    // 先交付面板的首帧。后续缩略图在帧间空闲时分批生成，编码交给浏览器。
    const next = () => requestIdleCallback(drawThumbnails, {timeout: 32});
    thumbnailFrame = thumbnailGL ? next() : requestAnimationFrame(next);
}

async function finishThumbnail(key, job, selector) {
    job.busy = true;
    busyThumbnails++;
    try {
        const image = await job.capture();
        if (!image) return;
        const src = 'data:image/png;base64,' + new Uint8Array(await image.arrayBuffer()).toBase64();
        portImages.set(key, src);
        if (portImages.size > 300) portImages.delete(portImages.keys().next().value);
        for (const img of document.querySelectorAll(selector)) {
            img.src = src;
            delete img.dataset.thumb;
        }
    } finally {
        portPending.delete(key);
        busyThumbnails--;
        resumePortThumbnails();
    }
}

function drawThumbnails() {
    thumbnailFrame = null;
    if (document.body.inert) return;
    const start = performance.now();
    for (const [key, job] of portPending) {
        if (job.busy) continue;
        const selector = '[data-thumb="' + job.id + '"]';
        if (!document.querySelector(selector)) {
            portPending.delete(key);
            continue;
        }
        finishThumbnail(key, job, selector);
        if (performance.now() - start >= 6 || busyThumbnails >= 3) break;
    }
    resumePortThumbnails();
}

async function renderThumbnail(scene, entry, paint) {
    const {kind, origin, item} = entry;
    const preview = {
        ...scene,
        preview: true,
        bright: false,
        night: false,
        dials: null,
        smokeOutlet: null,
        glow() {},
    };
    let subject;
    if (origin === 'port') {
        subject = scene.portGroup(() => portModel(preview, kind, paint));
    } else if (origin === 'base') {
        subject = portBuildingPreview(scene, kind);
    } else {
        subject = collectible(item || {kind, color: '金黄'}, 'thumbnail');
    }
    const stage = new THREE.Scene();
    const sun = new THREE.DirectionalLight('#fff4de', 2.57);
    sun.position.set(-3, 6, 4);
    stage.add(subject, sun, new THREE.HemisphereLight('#fffdf1', '#b4c5c1', 1.66));
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    const bounds = new THREE.Box3().setFromObject(subject);
    const center = bounds.getCenter(new THREE.Vector3());
    camera.position.copy(center).add(new THREE.Vector3(8, 9, 17));
    camera.lookAt(center);
    camera.updateMatrixWorld();
    const size = bounds.applyMatrix4(camera.matrixWorldInverse).getSize(new THREE.Vector3());
    const span = Math.max(size.x / 1.5, size.y) * 0.504;
    Object.assign(camera, {left: -span * 1.5, right: span * 1.5, top: span, bottom: -span});
    camera.updateProjectionMatrix();
    if (!thumbnailGL) {
        thumbnailGL = new THREE.WebGLRenderer({alpha: true, antialias: true});
        thumbnailGL.setSize(270, 180);
    }
    try {
        if (!thumbnailGL.info.render.frame && thumbnailGL.extensions.has('KHR_parallel_shader_compile')) {
            // 目录可能在下一帧前换岛，不长时间持有原岛材质的异步编译句柄。
            thumbnailGL.compile(stage, camera);
            await new Promise(resolve => requestAnimationFrame(resolve));
        }
        thumbnailGL.render(stage, camera);
        return new Promise(resolve => thumbnailGL.domElement.toBlob(resolve));
    } finally {
        subject.traverse(mesh => {
            if (mesh.isInstancedMesh) mesh.dispose();
            if (origin !== 'port' && mesh.isMesh) {
                if (!harborMeta.has(mesh.geometry)) mesh.geometry.dispose();
                mesh.material.dispose();
            }
        });
        thumbnailGL.renderLists.dispose();
    }
}

// 同一种成熟作物按四邻接合并显示。每格仍有详情入口，收获沿用农场原有结算。
function portHarvestBeds(pins) {
    const ripe = new Set(farm.ripeCrops(game, Date.now()));
    const grouped = new Set();
    const cells = here().cells;
    const side = farm.side;
    for (const first of ripe) {
        const crop = cells[first];
        const bed = [first];
        ripe.delete(first);
        let east = 0;
        let south = 0;
        for (const index of bed) {
            const [x, z] = farmPoint(index);
            east += x;
            south += z;
            for (const next of [index - 1, index + 1, index - side, index + side]) {
                if (
                    ripe.has(next) &&
                    Math.abs((next % side) - (index % side)) <= 1 &&
                    cells[next].type === crop.type &&
                    cells[next].reward === crop.reward
                ) {
                    bed.push(next);
                    ripe.delete(next);
                }
            }
        }
        if (bed.length < 3) continue;
        for (const index of bed) grouped.add(index);
        const label = esc(cropName(crop)) + ' ' + bed.length + ' 格';
        const position = east / bed.length + ',' + south / bed.length;
        pins.push(
            button(
                'cell',
                '✓ ' + label,
                'portBed',
                'data-index="' + first + '" data-marker="' + position + '" title="查看成熟作物"',
            ),
        );
    }
    return grouped;
}

// 预放只移动一套半透明模型，拖动镜头或更换品种不会在布景里留下副本。
function portGhost(scene, invalidate) {
    let group;
    let lastKind;
    let material;
    return (piece, blocked) => {
        if (!piece) {
            if (group?.visible) {
                group.visible = false;
                invalidate();
            }
            return;
        }
        const appearance = piece.kind + (piece.paint || 0);
        if (lastKind !== appearance) {
            if (group) {
                scene.world.remove(group);
                group.children.forEach(mesh => mesh.dispose());
            }
            material ??= new THREE.MeshStandardMaterial({
                transparent: true,
                opacity: 0.61,
                depthWrite: false,
                flatShading: true,
            });
            const preview = {...scene, preview: true, dials: null, smokeOutlet: null, glow() {}};
            group = scene.portGroup(() => portModel(preview, piece.kind, piece.paint));
            group.children.forEach(mesh => {
                mesh.material = material;
                mesh.castShadow = false;
            });
            lastKind = appearance;
        }
        material.emissive.set(blocked ? '#d4271a' : '#176644');
        group.visible = true;
        group.position.set(piece.x, portHeight(piece, scene.region, scene.portBanks) + 0.025, piece.z);
        group.rotation.y = (piece.turn * Math.PI) / 12;
        group.scale.setScalar(piece.size * PortLayout.catalog[piece.kind].scale);
        invalidate();
    };
}
