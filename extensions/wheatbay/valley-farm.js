// 经营用磨坊和风车湾的圩堤风车共用轮心变换。缩略图及停转齿轮直接参加静态合批。
function valleyDrive(scene, id, x, y, z, phase, rotation) {
    if (!rotation || scene.preview || !scene.clock || !scene.frameAt) {
        harborModel(scene, id, 0, {}, [x, y, z, 1, 1, 1, 0, 0, phase]);
        return;
    }
    scene.local(x, y, z, 0, 1, () => {
        const pose = scene.frameAt();
        const rotor = scene.portGroup(() => harborModel(scene, id));
        pose.decompose(rotor.position, rotor.quaternion, rotor.scale);
        const heading = rotor.quaternion.clone();
        const axis = new THREE.Vector3(0, 0, 1);
        function rotate(seconds) {
            const turn = rotation(seconds, rotor.scale.x, rotor.position.x);
            rotor.quaternion.setFromAxisAngle(axis, phase + turn).premultiply(heading);
        }
        rotate(0);
        scene.clock.push(rotate);
    });
}

function valleyGrist(scene, cell) {
    harborModel(scene, 'valley_grist');
    const shaft = seconds => 0.65 - seconds * 0.267;
    // 帆轮随风转动，磨轮只在磨面期间啮合。两齿轮的齿数分别为 12 和 8。
    const running = cell.due > Date.now();
    valleyDrive(scene, 'valley_fan', 0, 1.635, 0.752, 0, seconds => shaft(seconds) - Math.PI / 4);
    valleyDrive(scene, 'valley_wheel', 0, 1.049, 0.499, 0, running && shaft);
    valleyDrive(scene, 'valley_pinion', 0.28, 1.049, 0.499, Math.PI / 8, running && (seconds => -1.5 * shaft(seconds)));
}

function valleyFence(scene, island, index) {
    const side = IslandFarm.side;
    const rails = [-1, 1, -side, side].filter(delta => {
        const near = index + delta;
        return Math.abs((near % side) - (index % side)) <= 1 && island.cells[near]?.type === 'fence';
    });
    if (!rails.length) {
        rails.push(-1, 1);
    }
    harborModel(scene, 'valley_post');
    for (const delta of rails) {
        const yaw = Math.abs(delta) === side ? (-Math.sign(delta) * Math.PI) / 2 : delta < 0 ? Math.PI : 0;
        harborModel(scene, 'valley_rail', 0, {}, [0, 0, 0, 1, 1, 1, 0, yaw]);
    }
}

function valleySoil(scene, x, z, wet = true) {
    const colors = wet ? {} : {soil: '#ac7348', furrow: '#c48757'};
    harborModel(scene, 'valley_soil', 0, colors, [x, 0.435, z]);
}

// 一格田共用一份 Blender 作物网格。生长只改变实例缩放和阶段，成熟色沿用原物品配置。
function valleyCrop(scene, x, z, type, factor = 1, tint) {
    const progress = THREE.MathUtils.clamp(factor, 0, 1);
    // 胡萝卜先长羽叶，再在同一位置露出根肩。其余作物从嫩芽转入麦穗或花苞。
    const seedling = type !== 'carrot' && progress < 0.225;
    let phase = type;
    if (seedling) phase = 'seedlings';
    else if (type === 'carrot' && progress <= 0.46) phase = 'tops';
    else if (type === 'bloom' && progress <= 0.5) phase = 'bud';
    const size = seedling ? 0.676 + progress * 1.447 : 0.24 + 0.76 * progress;
    const width = seedling ? 0.79 + 0.41 * progress : 0.698 + 0.302 * progress;
    const colors = {};
    if (phase === 'wheat') {
        if (progress < 0.64) {
            Object.assign(colors, {wheat: '#a0bf3c', sheaf: '#b1ca41', husk: '#658f32', straw: '#83aa36'});
        } else if (tint) {
            Object.assign(colors, {wheat: tint, sheaf: tint});
        }
    } else if (tint && phase === 'bloom') {
        colors.sun = tint;
    } else if (tint && phase === 'carrot') {
        colors.carrot = tint;
    }
    harborModel(scene, 'valley_' + phase, 0, colors, [x, 0.529, z, width, size, width]);
}

function valleyFarm(scene, island, index, cell, x, z) {
    const type = cell.type;
    if (cell.crop && Object.hasOwn(IslandItems.crops, type)) {
        valleySoil(scene, x, z, cell.at != null);
        const progress = cell.due > cell.at ? growth(cell) : 1;
        if (Object.hasOwn(IslandItems.cropLevels, type)) {
            const scale = .32 + .68 * progress;
            // 甘蔗和杉树按整株长高，只有玉米穗和棉铃需要分阶段显示。
            const growing = progress < .55 && (type === 'corn' || type === 'cotton');
            const variety = IslandItems.seasonalCrops[scene.season];
            const kind = !scene.preview && progress >= .55 && variety?.type === type ? variety.model : type;
            harborModel(scene, kind, 0, growing ? {growing} : {}, [x, .533, z, scale, scale, scale, 0, .14]);
        } else {
            valleyCrop(scene, x, z, type, progress, IslandItems.colors[cell.color]);
        }
        return true;
    }
    if (type === 'path') {
        harborModel(scene, 'valley_path', 0, {}, [x, 0.442, z, 1, 1, 1, 0, ((index % 4) * Math.PI) / 2]);
        return true;
    }
    if (!['fence', 'mill', 'coop', 'glass', 'lamp', 'beacon'].includes(type)) {
        return false;
    }
    scene.local(x, 0.448, z, 0, 1, () => {
        switch (type) {
            case 'fence':
                valleyFence(scene, island, index);
                break;
            case 'mill':
                valleyGrist(scene, cell);
                break;
            case 'coop':
                harborModel(scene, 'valley_coop');
                harborModel(scene, 'valley_hen', 0, {}, [0.255, 0, 0.282, 0.934, 0.934, 0.934, 0, 0.413]);
                break;
            case 'glass':
                harborModel(scene, 'valley_glass');
                break;
            case 'lamp':
                harborModel(scene, 'valley_lamp');
                if (scene.bright && !scene.preview) scene.glow(0, 1.212, 0, 1.85);
                break;
            case 'beacon':
                harborModel(scene, 'valley_beacon');
                if (scene.bright && !scene.preview) scene.glow(0, 2.501, 0, 2.7);
                if (scene.night && !scene.preview) {
                    scene.water.uniforms.beacon.value.set(x, nearWater(x, z > 0 ? 1 : -1));
                }
                break;
        }
    });
    return true;
}
