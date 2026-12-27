// 面板只选择礼物和位置。正式扣料、替换藏品和烤炉收取由宿主一次结算。
const picnicDialog = document.getElementById('picnic');
let picnicTab = 'gift';
let picnicChoice = null;
let picnicPending = false;
let picnicSpots = [];
let picnicSearch = '';
let giftLimit = 8;
function giftImage(item) {
    return scene.thumbnail({item, origin: 'daily', kind: item.kind, key: 'edition.' + item.date});
}

function picnicGift() {
    return game.collection.find(item => item.date === game.picnic.gift);
}
function picnicCost(cost) {
    return Object.entries(cost).map(([type, count]) => items.stock[type] + ' ×' + count).join(' ＋ ');
}
function picnicOption(label, description, action, attributes, art = '') {
    return button('picnicOption', art + '<span><b>' + esc(label) + '</b><small>' +
        esc(description) + '</small></span><strong>' + esc(action) + '</strong>', 'picnicOption', attributes);
}
function picnicMealList() {
    const {hasPin, wheatPin} = game.picnic;
    const action = wheatPin ? '摘下' : '戴上';
    const detail = hasPin ? '小禾的草帽饰物' : '送给小禾别在帽子上 · 库存 ' + game.stock.wheat;
    const cards = [picnicOption('麦穗帽饰', detail, hasPin ? action : '送小麦 ×1',
        'data-task="pin"' + (!hasPin && !game.stock.wheat ? ' disabled' : ''), cropIcon('wheat'))];
    for (const [type, meal] of Object.entries(IslandPicnic.meals)) {
        if (meal.level > game.level || meal.island >= game.islands.length) continue;
        const missing = Object.keys(IslandProduction.missing(game, meal.cost))[0];
        const amounts = Object.entries(meal.cost).map(([id, count]) => items.stock[id] + ' ' + game.stock[id] + '/' + count);
        const effect = game.picnic.styles.includes(type) ? '一起野餐' : '解锁' + meal.style;
        const source = missing && 'data-task="source" data-type="' + missing + '" data-count="' + meal.cost[missing] + '"';
        cards.push(picnicOption(meal.name, amounts.join(' · '), missing ? materialAction(missing) : effect,
            source || 'data-task="meal" data-type="' + type + '"',
            cropIcon(({breakfast: 'egg', berryplate: 'strawberry'})[type] || type)));
    }
    return cards.join('');
}
function giftInventory() {
    const left = game.collection.slice().reverse().filter(item =>
        !items.isSeed(item.kind) && IslandPicnic.giftCount(game, item, farm) > 0 && item.date !== game.picnic.gift &&
        (item.name + item.date).includes(picnicSearch.trim()));
    if (!left.length) {
        return picnicSearch || !game.picnic.gift ? '<small>没有匹配的闲置藏品</small>' : '';
    }
    const rows = left.slice(0, giftLimit).map(item => {
        const count = IslandPicnic.giftCount(game, item, farm);
        return picnicOption(item.name, item.date + ' · 库存 ' + count, '送给小禾',
            'data-task="give" data-reward="' + esc(item.date) + '"', giftImage(item));
    });
    if (left.length > giftLimit) {
        rows.push(button('picnicMore', '更多藏品', 'minor'));
    }
    return rows.join('');
}
function picnicGallery() {
    const current = picnicGift();
    const shown = current ? picnicOption(current.name, '小禾正在欣赏', '取回仓库', 'data-task="return"', giftImage(current)) : '';
    return shown + '<input id="giftSearch" placeholder="搜索闲置藏品或日期" aria-label="搜索闲置藏品或日期">' +
        '<div id="giftInventory">' + giftInventory() + '</div>';
}
function picnicKitchen() {
    const {oven, batch} = game.picnic;
    const rule = IslandPicnic.oven;
    if (!oven) {
        const locked = game.level < rule.level;
        const ready = IslandPicnic.afford(game, rule.cost);
        const label = locked ? '查看等级' : !ready ? '去种小麦' : game.coins < rule.price ? earningLabel() : '建造';
        const task = locked ? 'level' : !ready ? 'source' : game.coins < rule.price ? 'earn' : 'install';
        return '<p>一座红砖小烤炉。<br>可以烘焙麦饼和面包，也能做果酱和烘蛋。</p>' +
            picnicOption('加建烤炉', 'Lv.' + rule.level + ' · 小麦 ' + game.stock.wheat +
            '/' + rule.cost.wheat + ' · 金币 ' + game.coins + '/' + rule.price,
            label, 'data-task="' + task + '" data-type="wheat" data-count="' + rule.cost.wheat + '"');
    }
    const cards = [];
    if (batch) {
        const ready = Date.now() >= batch.due;
        const label = ready ? '已经烤好' : maturityTime(batch.due) + ' 出炉';
        const amount = batch.count ?? IslandPicnic.recipes[batch.type].count;
        return picnicOption(items.stock[batch.type] + ' ×' + amount, label, ready ? '收取' : '烘焙中',
            'data-task="collect"' + (ready ? '' : ' disabled'));
    }
    const {upgraded} = game.picnic;
    const cell = {type: 'oven', upgraded};
    if (upgraded) cards.push(workshop.amountPicker(workshop.ovenUnits(), 'picnicUnits'));
    for (const type of Object.keys(IslandPicnic.recipes)) {
        const order = IslandProduction.quote(game, cell, type, workshop.ovenUnits());
        if (!order) continue;
        const shortage = Object.keys(order.missing)[0];
        const detail = picnicCost(order.cost) + ' · ' + items.duration(order.minutes);
        const action = shortage ? '缺' + items.stock[shortage] + ' ›' : '烘焙';
        const attr = shortage ? 'data-task="source" data-type="' + shortage + '" data-count="' + order.cost[shortage] + '"' :
            'data-task="bake" data-type="' + type + '"';
        cards.push(picnicOption(workshop.productName(order), detail, action, attr, cropIcon(type)));
    }
    if (!upgraded) {
        const upgrade = items.upgrades.oven;
        const missing = Object.keys(IslandProduction.missing(game, upgrade.cost))[0];
        const locked = game.islands.length <= upgrade.island;
        const action = locked ? '需开通风车湾' : missing ? '缺' + items.stock[missing] + ' ›' : '升级';
        const attr = locked ? 'data-task="map"' : missing ? 'data-task="source" data-type="' + missing + '" data-count="' + upgrade.cost[missing] + '"' :
            'data-task="upgrade"';
        cards.push(picnicOption(upgrade.name + ' · 可烤双份', picnicCost(upgrade.cost), action, attr));
    }
    return cards.join('');
}
function picnicDecor() {
    const {spot, style, styles} = game.picnic;
    if (!styles.length) {
        return '<p>送一份食物或藏品，给小禾选个休息的地方。</p>';
    }
    const decor = styles.map(type => picnicOption(IslandPicnic.meals[type].style, '已解锁',
        type === style ? '使用中' : '换上', 'data-task="style" data-type="' + type + '"' +
        (type === style ? ' disabled' : ''))).join('');
    const actions = button('picnicOption', spot === null ? '重新铺开' : '换位置', 'trayPay', 'data-task="move"');
    const store = spot === null ? '' : button('picnicOption', '收起', 'minor', 'data-task="store"');
    return decor + '<footer>' + store + actions + '</footer>';
}
const picnicTabs = {
    gift: ['野餐', picnicMealList],
    display: ['藏品', picnicGallery],
    decor: ['布置', picnicDecor],
    oven: ['烤炉', picnicKitchen],
};
function openPicnic(tab = 'gift', line = '') {
    if (game.current !== 0 || scouting) {
        return;
    }
    picnicTab = tab;
    giftLimit = 8;
    picnicSearch = '';
    const tabs = Object.entries(picnicTabs).map(([key, [name]]) =>
        button('picnicTab', name, '', 'data-type="' + key + '" aria-pressed="' + (key === tab) + '"')).join('');
    const title = tab === 'oven' ? '小屋烤炉' : '小禾的野餐';
    picnicDialog.innerHTML = '<header><h2>' + title + '</h2>' +
        button('picnicClose', '×', 'plain', 'aria-label="关闭"') + '</header>' +
        (line ? '<p>' + esc(line) + '</p>' : '') + '<nav>' + tabs + '</nav><section>' +
        picnicTabs[tab][1]() + '</section>';
    if (!picnicDialog.open) {
        picnicDialog.showModal();
    }
    syncVisibility();
}
picnicDialog.onclose = () => syncVisibility();
picnicDialog.oninput = event => {
    giftLimit = 8;
    picnicSearch = event.target.value;
    element('giftInventory').innerHTML = giftInventory();
};
function confirmPicnic(task, type, reward, count) {
    const current = picnicGift();
    let question;
    let price;
    switch (task) {
        case 'pin':
            if (game.picnic.hasPin) {
                return submitPicnic({task});
            }
            question = '送小禾一枝麦穗？';
            price = '消耗小麦 ×1，之后可以随时戴上或摘下。';
            break;
        case 'install':
            question = '给小屋加建烤炉？';
            price = picnicCost(IslandPicnic.oven.cost) + ' ＋ ' + IslandPicnic.oven.price + ' 金币';
            break;
        case 'level':
            picnicDialog.close();
            return showLevel();
        case 'earn': {
            const draft = {oven: true, island: game.current, camera: {...cameraState}};
            picnicDialog.close();
            if (game.earning !== 'challenge') return send('correct', {draft});
            if (!game.challenge) return send('library', {add: true, draft});
            return dailyAlbum.showExam(false, draft);
        }
        case 'map':
            picnicDialog.close();
            return mapOpen(1);
        case 'source':
            picnicDialog.close();
            return findMaterial(type, count || 1);
        case 'upgrade':
            question = '给烤炉多加一层烤盘？';
            price = picnicCost(items.upgrades.oven.cost) + '。双份用料和产量翻倍，时间不变。';
            break;
        case 'bake':
            return submitPicnic({task, type, units: workshop.ovenUnits()});
        case 'store':
            question = '收起野餐布？';
            price = current ? current.name + '会一起回到仓库' : '原位放回免费，换位置需 4 金币';
            break;
        default:
            return submitPicnic({task, type, reward});
    }
    picnicDialog.querySelector('section').innerHTML = '<h3>' + esc(question) + '</h3><p>' + esc(price) +
        '</p><footer>' + button('picnicTab', '取消', 'minor', 'data-type="' + picnicTab + '"') +
        button('picnicSubmit', '确认', 'trayPay', 'data-task="' + task + '" data-type="' + (type || '') + '"') + '</footer>';
}
function choosePicnic(task, type, reward) {
    picnicSpots = IslandPicnic.paths(game, farm);
    if (!picnicSpots.length) {
        openPicnic(picnicTab);
        picnicDialog.querySelector('section').innerHTML = '<p>请给小屋门口留出一块相通的空草地。</p>';
        return;
    }
    const {spot} = game.picnic;
    picnicChoice = {task, type, reward, camera: {...cameraState}};
    picnicDialog.close();
    if (element('album').open) {
        element('album').close();
    }
    screen = 'picnic';
    const house = farm.positions.find(index => here().cells[index]?.type === 'house');
    const lawn = picnicSpots.find(index => index >= house + farm.side * 3 && index % farm.side > house % farm.side);
    selected = picnicSpots.includes(spot) ? spot : lawn ?? picnicSpots[0];
    focusPlot(selected);
    render();
}
function picnicTray() {
    const {task, reward, type} = picnicChoice;
    const current = picnicGift();
    let label = '放在这里';
    const fee = IslandPicnic.moveCost(game.picnic, selected);
    let detail = fee ? '野餐布' : '原位铺设';
    if (task === 'give') {
        const gift = game.collection.find(item => item.date === reward);
        label = '送给小禾';
        detail = gift.name + ' ×1 · ' + (current ? '换回' + current.name : '可随时取回');
    } else if (task === 'meal') {
        label = '一起野餐';
        detail = '消耗 ' + picnicCost(IslandPicnic.meals[type].cost);
    }
    if (fee) {
        label += ' · 移位 ' + fee + ' 金币';
    }
    return '<b>' + esc(detail) + '</b>' + button('picnicCancel', '取消', 'trayLink') +
        button('picnicSubmit', label, 'trayPay', picnicPending || fee > game.coins ? 'disabled' : '');
}
function submitPicnic(data) {
    if (picnicPending) {
        return;
    }
    picnicPending = true;
    send('picnic', {...data, version: game.picnic.version});
}
function picnicButton(target) {
    const {op, task, type, reward} = target.dataset;
    switch (op) {
        case 'picnicUnits':
            workshop.setOvenUnits(Number(target.dataset.units));
            return openPicnic('oven');
        case 'picnicMore':
            giftLimit += 8;
            element('giftInventory').innerHTML = giftInventory();
            return;
        case 'picnicOpen':
        case 'picnicTab':
            return openPicnic(type);
        case 'picnicClose':
            return picnicDialog.close();
        case 'picnicOption':
            if (!picnicDialog.open && task === 'give') {
                picnicTab = 'display';
            }
            if (['give', 'meal', 'move'].includes(task)) {
                return choosePicnic(task, type, reward);
            }
            return confirmPicnic(task, type, reward, Number(target.dataset.count));
        case 'picnicSubmit':
            if (screen === 'picnic') {
                const {task, type, reward} = picnicChoice;
                return submitPicnic({task, type, reward, index: selected});
            }
            return submitPicnic({task, type, units: workshop.ovenUnits()});
        case 'picnicCancel':
            Object.assign(cameraState, picnicChoice.camera);
            picnicChoice = null;
            selected = null;
            screen = 'home';
            render();
            return openPicnic(picnicTab);
    }
}
function picnicResponse({task, error}, previousStock) {
    picnicPending = false;
    if (error) {
        notify(error);
        if (picnicDialog.open) {
            openPicnic(picnicTab, error);
        }
        return;
    }
    if (task === 'pin') {
        picnicDialog.close();
        if (element('album').open) {
            element('album').close();
        }
        screen = 'home';
        folded = true;
        portView('focus');
        notify(game.picnic.wheatPin ? '小禾把麦穗别在了草帽上' : '小禾把麦穗收好了');
    } else if (task === 'collect') {
        const gain = Object.keys(IslandPicnic.recipes).find(type => game.stock[type] > previousStock[type]);
        openPicnic('oven', gain ? items.stock[gain] + ' +' + (game.stock[gain] - previousStock[gain]) : '已收取');
    } else if (picnicDialog.open) {
        openPicnic(picnicTab);
    }
    if (['give', 'meal', 'move'].includes(task)) {
        picnicChoice = null;
        screen = 'home';
        folded = true;
        focusPlot(game.picnic.spot);
        Object.assign(cameraState, {scale: 6, yaw: .14, pitch: .55});
    }
}

function drawPicnic(state, scene) {
    if (state.current !== 0 || !state.picnic) {
        return;
    }
    const {spot, style, gift, oven} = state.picnic;
    if (oven) {
        const house = farm.positions.find(index => farm.current(state).cells[index]?.type === 'house');
        const [east, south] = farmPoint(house);
        const scale = portHomeScale(farm.current(state), house);
        scene.local(east - scale * .61, .468, south + scale * .53, .15, scale * .38,
            () => {
                harborModel(scene, 'oven');
                if (state.picnic.upgraded) scene.local(0, .48, .432, 0, 1, () => harborModel(scene, 'tray'));
            });
    }
    const index = state.picnicView ?? spot;
    if (index === null) {
        return;
    }
    const [east, south] = farmPoint(index);
    const previewGift = state.picnicView !== null && picnicChoice?.task === 'give';
    const date = previewGift ? picnicChoice.reward : gift;
    const keepsake = state.collection.find(item => item.date === date);
    scene.local(east, .462, south, 0, 1, () => harborModel(scene, 'picnic'));
    if (['rain', 'snow'].includes(scene.weather)) {
        scene.local(east - .4, .484, south - .41, 0, 1.15, () => portKit(scene, 'sunshade'));
    }
    if (keepsake) {
        placeCollectible(scene, keepsake, east + .36, .49, south - .04, .47, .59, -9999);
    }
    if (['cheese', 'jam', 'omelet', 'berryplate', 'roast'].includes(style)) {
        scene.local(east + .16, .49, south + .27, -.16, 1.14, () => harborModel(scene, style));
    } else if (style === 'breakfast') {
        scene.local(east + .21, .49, south + .28, .18, .92, () => harborModel(scene, 'board'));
    } else if (style === 'bread') {
        scene.local(east - .3, .71, south - .31, .35, .8, () => harborModel(scene, 'biscuit'));
    } else if (style === 'biscuit') {
        scene.local(east - .33, .49, south + .24, .4, .91, () => harborModel(scene, 'sprig'));
    }
}

// 礼物跟着骨骼运动。手里的食品只在第一次用餐出现，之后路过只会休息和看收藏。
function picnicReaction(state, scene, rig, route) {
    const {root, arms, head, hat} = rig;
    const {gift, serving, version, wheatPin} = state.picnic;
    const item = state.collection.find(entry => entry.date === gift);
    const active = serving && route[0].stop === 'picnic' && state.picnicView === null;
    const start = islandSeconds;
    const props = [];
    function wearable(kind, joint, offset, scale) {
        const pivot = new THREE.Group();
        pivot.position.set(...offset);
        pivot.scale.setScalar(scale);
        joint.add(pivot);
        // 同一件小物的材质已保存在 Blender 顶点色中，整件跟随一个关节。
        const mesh = new THREE.InstancedMesh(harborGeometry(scene, kind), scene.painted, 1);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        scene.world.add(mesh);
        props.push({pivot, mesh});
        return pivot;
    }
    if (wheatPin) {
        const pin = wearable('sprig', hat, [-.19,.09,.311], 1.08);
        pin.rotation.z = .67;
    }
    let food;
    if (active && Object.hasOwn(IslandPicnic.meals, serving)) {
        const kind = ['carrot', 'omelet', 'cheese', 'roast', 'berryplate'].includes(serving) ? serving : 'biscuit';
        food = wearable(kind, arms[0], [.04,-.24,.047], .92);
    }
    let seen = false;
    function pose(seconds) {
        if (root.userData.stop !== 'picnic') {
            if (food) {
                food.visible = false;
            }
            return;
        }
        const elapsed = root.userData.elapsed;
        const firstVisit = active && seconds - start < 9;
        const eating = firstVisit && Boolean(food);
        const look = Math.min(1, elapsed, Math.max(0, 7 - elapsed));
        if (eating) {
            const bite = (1 + Math.cos((elapsed - 2.7) * 3)) / 2;
            food.visible = elapsed < 6;
            food.rotation.x = .72;
            food.scale.setScalar(.92 * Math.min(1, Math.max(0, 6 - elapsed)));
            head.rotation.x = .14 + .11 * bite;
            head.rotation.y = -.22;
            arms[0].rotation.z = .36;
            arms[0].rotation.x = -1.4 - .36 * bite;
        } else if (item) {
            head.rotation.y = .79 * look;
            head.rotation.x = .41 * look;
            root.rotation.y += .61 * look;
            arms[0].rotation.z -= look * (.72 + .25 * Math.sin(elapsed * 4));
        }
        if (!firstVisit || seen || sceneCovered || !farmForeground || screen !== 'home') {
            return;
        }
        if (elapsed >= 1 || reducedMotion.matches) {
            seen = true;
            const line = eating ? IslandPicnic.meals[serving].line : '谢谢你！\n' + item.name + '放在这儿正好。';
            scene.sayThanks(line);
            send('picnicSeen', {version});
            if (game.picnic.version === version) {
                game.picnic.serving = null;
            }
        }
    }
    function place() {
        for (const {pivot, mesh} of props) {
            mesh.visible = pivot.visible;
            mesh.setMatrixAt(0, pivot.matrixWorld);
            mesh.instanceMatrix.needsUpdate = true;
        }
    }
    function time(seconds) {
        if (!active) {
            return seconds;
        }
        return reducedMotion.matches ? 2 : seconds - start;
    }
    return {time, pose, place};
}
