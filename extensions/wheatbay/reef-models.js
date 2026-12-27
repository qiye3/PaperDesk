// 海底住宅仍占农舍本身的格子，靠近已占用地块时同步收小。
function reefHome(scene, x, z, island, index) {
    const scale = 1.083 * portHomeScale(island, index);
    scene.shade(x, z, scale * 1.653, scale * 1.57);
    scene.local(x, 0.447, z, 0, scale, () => {
        harborModel(scene, 'ocean_dome');
        if (!scene.bright) return;
        scene.glow(-0.369, 0.543, 0.863, 0.813);
        for (const angle of [-2.284, -0.941, 0.941, 2.284]) {
            scene.glow(0.814 * Math.sin(angle), 0.521, 0.814 * Math.cos(angle), 0.895);
        }
    });
}

function reefFan(scene, paint = 0) {
    const colors = paint ? {} : {
        'coral.main': [0xf76d89, 0xe58444, 0xd3471e, 0x7254d7][scene.season],
        'coral.tips': [0xffcacc, 0xffdb65, 0xffbd4a, 0xacdeff][scene.season],
    };
    harborModel(scene, 'coral', paint, colors);
}

function reefShelf(scene) {
    harborModel(scene, 'ocean_shelf');
}

function reefFlower(scene) {
    harborModel(scene, 'ocean_anemone');
}

function reefModel(scene, kind, paint = 0) {
    switch (kind) {
        case 'reefWreck':
            harborModel(scene, 'ocean_wreck');
            // 船边的鹿角珊瑚与独立摆件共用 Blender 原件。
            scene.local(-0.531, 1.511, 0.837, 0.291, 0.573, () => reefFan(scene));
            return;
        case 'reefGate':
            return harborModel(scene, 'ocean_gate');
        case 'reefPillar':
            return harborModel(scene, 'ocean_pillar');
        case 'reefFan':
            return scene.local(0, 0, 0, 0, 1.51, () => reefFan(scene, paint));
        case 'reefTube':
            return harborModel(scene, 'ocean_sponge');
        case 'reefShelf':
            return reefShelf(scene);
        case 'reefFlower':
            return reefFlower(scene);
        case 'reefStar':
            return harborModel(scene, 'ocean_star');
    }
}
