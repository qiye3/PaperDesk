// 纸帆港原有五套涂装。默认配色直接取 Blender 中各店的材质。
const quayCoats = [
    {},
    {roof: 0x4f8e9c, trim: 0x80b5b3, wall: 0xffedb4, accent: 0xd0893e},
    {roof: 0xc86263, trim: 0xf4a385, wall: 0xffe3c9, accent: 0xa76155},
    {roof: 0x6d80a6, trim: 0x98b8d7, wall: 0xf3dbbb, accent: 0x6488a7},
    {roof: 0xca6842, trim: 0xf1a476, wall: 0xfff1ce, accent: 0x5d9488},
];
const quayCopper = [
    {},
    {roof: 0x3a9690, trim: 0x73bcad},
    {roof: 0xcb6450, trim: 0xec936e},
    {roof: 0x687fa9, trim: 0x86b3d5},
    {roof: 0x649356, trim: 0x96bd7b},
];

function portHouse(scene, kind, paint = 0) {
    if (kind !== 'post') {
        harborModel(scene, 'quay_' + kind, paint, quayCoats[paint]);
        const chimney = {
            bakery: [-0.295, 1.586],
            inn: [0.301, 1.95],
            shop: [0.408, 1.581],
            cottage: [0.301, 1.698],
        };
        const [east, top] = chimney[kind];
        scene.smokeOutlet?.(east, top, -0.213);
        if (kind === 'shop' || kind === 'cottage') {
            scene.glow(0.45, kind === 'shop' ? 0.51 : 0.63, 0.544, 0.47);
        }
        return;
    }
    harborModel(scene, 'quay_post', paint, quayCopper[paint]);
    for (let side = 0; side < 4; side++) {
        scene.local(0, 0, 0, (side * Math.PI) / 2, 1, () => {
            if (side % 2 === 0) {
                for (const x of [-0.337, 0.337]) {
                    scene.glow(x, 0.614, 0.688, 0.635);
                }
            }
            if (scene.preview || !scene.dials) {
                harborModel(scene, 'quay_hand', 0, {}, [0, 1.485, 0.326, 1, 0.712, 1, 0, 0, 0.954]);
                harborModel(scene, 'quay_hand', 0, {}, [0, 1.485, 0.337, 1, 1, 1, 0, 0, -1.047]);
            } else {
                scene.dials.push(scene.frameAt());
            }
        });
    }
}

function portStall(scene, fish) {
    harborModel(scene, fish ? 'quay_fish' : 'quay_stall');
}

// 同一批钟针每分钟更新一次，四个方向的表盘都使用邮局的实际旋转和比例。
function portClockHands(scene) {
    if (!scene.dials.length) {
        return;
    }
    const geometry = harborGeometry(scene, 'quay_hand');
    const hands = new THREE.InstancedMesh(geometry, scene.painted, scene.dials.length * 2);
    hands.frustumCulled = false;
    scene.world.add(hands);
    scene.updateDials = hour => {
        let index = 0;
        const pointers = [
            [hour / 12, 0.712, 0.326],
            [hour % 1, 1, 0.337],
        ];
        for (const base of scene.dials) {
            for (const [turn, length, depth] of pointers) {
                const pose = scene.matrix(0, 1.485, depth, 0, 0, -turn * Math.PI * 2, 1, length, 1);
                hands.setMatrixAt(index++, pose.premultiply(base));
            }
        }
        hands.instanceMatrix.needsUpdate = true;
    };
}
