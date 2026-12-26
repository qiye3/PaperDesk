// 栈板和护绳沿实际曲线布置，岩块随地形起伏。只改实例矩阵，沿用图鉴里的 Blender 几何。
function oceanPlace(scene, id, x, y, z, w, h, d, colors, pitch = 0, yaw = 0) {
    harborModel(scene, id, 0, colors, [x, y, z, w, h, d, pitch, yaw]);
}

function tideCord(scene, start, end) {
    let previous = start;
    for (let i = 1; i <= 6; i++) {
        const t = i / 6;
        const next = start.map((coord, axis) => coord + (end[axis] - coord) * t);
        next[1] -= 0.476 * t * (1 - t);
        const [dx, dy, dz] = next.map((coord, axis) => coord - previous[axis]);
        const pitch = Math.atan2(Math.hypot(dx, dz), dy);
        const yaw = Math.atan2(dx, dz);
        oceanPlace(
            scene,
            'ocean_rope',
            next[0] - dx / 2,
            next[1] - dy / 2,
            next[2] - dz / 2,
            1,
            Math.hypot(dx, dy, dz) * 1.04,
            1,
            {},
            pitch,
            yaw,
        );
        previous = next;
    }
}

function tideLamp(scene, x, base, z, size) {
    scene.local(x, base, z, 0, size, () => {
        harborModel(scene, 'ocean_lamp');
        if (scene.bright) scene.glow(0, 0.14, 0, 1.07);
    });
}

function tidePetals(scene, paint) {
    const tint = [
        [0xe7b3f4, 0xc7afff, 0xf7abcd, 0xb893f5, 0xffc6f2],
        [0xc79af8, 0xa3b1ff, 0xdd99ef, 0x967de5, 0xf0b3e3],
        [0xd692df, 0xb594f4, 0xf4a09d, 0xb17ad9, 0xffbeab],
        [0xc0aff9, 0xb0ceff, 0xd6c7f9, 0x9f91e1, 0xedcefa],
    ][scene.season][paint];
    const snow = scene.weather === 'snow' && !scene.preview;
    return {
        petal: tint,
        petalBase: new THREE.Color(tint).multiplyScalar(0.6).getHex(),
        petalTip: snow ? 0xe6f6ff : new THREE.Color(tint).lerp(new THREE.Color(0xfff3fc), 0.39).getHex(),
    };
}

function tideVine(scene, paint = 0) {
    harborModel(scene, 'ocean_vine', paint, tidePetals(scene, paint));
}

function tideHome(scene, x, z, island, index) {
    const size = island ? Math.min(1.91, portHomeScale(island, index) * 0.775) : 1.83;
    scene.local(x, 0.447, z, 0, size, () => {
        harborModel(scene, 'ocean_cottage', 0, tidePetals(scene, 0));
        if (!scene.bright) return;
        for (const side of [-1, 1]) {
            scene.glow(0.61 * side, 0.51, 0.797, 1.08);
            scene.glow(1.06 * side, 0.57, 0, 0.99);
        }
        scene.glow(0, 1.271, 0.76, 0.95);
        scene.glow(0.683, 0.827, 0.927, 0.94);
    });
}

function tideModel(scene, kind, paint = 0) {
    switch (kind) {
        case 'tideMoon':
            harborModel(scene, 'ocean_moon');
            scene.local(0.261, 3.822, -0.19, 0, 1.724, () => harborModel(scene, 'moon'));
            if (scene.bright) {
                scene.glow(0.985, 4.298, -0.19, 1.28);
                scene.glow(-0.91, 3.84, 0.31, 2.36);
            }
            return;
        case 'tideHut': {
            const shellRoof = [0x8fbff1, 0xb1a3f3, 0xf3a4b3, 0x80c9b8, 0xffd099][paint];
            const shellBand = new THREE.Color(shellRoof).lerp(new THREE.Color(0xfff9f1), 0.29).getHex();
            harborModel(scene, 'ocean_hut', paint, {shellRoof, shellBand});
            if (!scene.bright) return;
            for (const a of [-2.271, -0.943, 0.943, 2.271]) {
                scene.glow(1.16 * Math.sin(a), 1.325, 1.16 * Math.cos(a), 1.01);
            }
            scene.glow(-0.439, 1.401, 1.137, 0.921);
            return;
        }
        case 'tideShell':
            harborModel(scene, 'ocean_shell');
            if (scene.bright) scene.glow(0, 0.435, 0.289, 1.07);
            return;
        case 'tideVine':
            return tideVine(scene, paint);
        case 'tideBasalt':
            return harborModel(scene, 'ocean_basalt');
        case 'tidePool':
            harborModel(scene, 'ocean_pool');
            if (scene.bright) scene.glow(-0.692, 0.337, 0.571, 0.68);
            return;
        case 'tideBridge':
            harborModel(scene, 'ocean_bridge');
            if (!scene.bright) return;
            for (const x of [-2.043, 2.043]) {
                for (const z of [-0.538, 0.538]) scene.glow(x, 1.26, z, 0.91);
            }
    }
}
