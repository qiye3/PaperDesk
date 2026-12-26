// 各拼接件以一格为基准。港灯的两处光晕跟随灯柱的旋转和大小。
function portKit(scene, kind) {
    harborModel(scene, 'yard_' + kind);
    if (kind === 'streetlight') {
        for (const x of [-0.374, 0.374]) {
            scene.glow(x, 1.27, 0, 1.673);
        }
    }
}
