// 平铺件的基准宽度为一格，围栏和矮墙的接缝落在格子边缘。
function portKit(scene, kind) {
    const {shape, box, pole, orb} = scene;
    const {milk, red, honey, ink, sea, cedar, wood, beam} = portPaint;
    switch (kind) {
        case 'cobble':
            box(0, 0.004, 0, 1, 0.013, 1, '#968276');
            for (let row = -1; row <= 1; row++) {
                const widths = row ? [0.365, 0.635] : [0.674, 0.326];
                let left = -0.5;
                for (const width of widths) {
                    box(
                        left + width / 2,
                        0.019,
                        row / 3,
                        width - 0.016,
                        0.026,
                        0.314,
                        width > 0.5 ? '#bfb8a5' : '#e0d0af',
                    );
                    left += width;
                }
            }
            break;
        case 'planks':
            for (let board = 0; board < 6; board++) {
                const z = (board - 2.5) / 6;
                box(0, 0.023, z, 1, 0.056, 0.155, board % 2 ? cedar : '#d69756');
                for (const side of [-1, 1]) pole(side * 0.396, 0.055, z, 0.013, 0.01, beam);
            }
            break;
        case 'hedge':
            for (let branch = -2; branch <= 2; branch++) {
                shape('rock', branch * 0.184, 0.173, 0, 0.213, 0.223, 0.213, '#518055', 0.31, branch);
                shape('rock', branch * 0.184, 0.323, 0.012, 0.19, 0.147, 0.179, '#91ac45', 0.31, branch);
                orb(branch * 0.186, 0.383, 0.136, 0.048, branch % 2 ? '#ff8d83' : '#ffd797');
            }
            break;
        case 'wall':
            for (let row = 0; row < 3; row++) {
                const seam = row % 2 ? -0.127 : 0.166;
                for (const side of [-1, 1]) {
                    box(
                        (seam + 0.5 * side) / 2,
                        0.08 + row * 0.152,
                        0,
                        0.492 - seam * side,
                        0.151,
                        0.269,
                        side === 1 ? '#b4a494' : '#c0b8a6',
                    );
                }
            }
            box(0, 0.483, 0, 0.998, 0.085, 0.343, '#818a84');
            break;
        case 'picket':
            for (const height of [0.127, 0.311]) box(0, height, -0.046, 1, 0.059, 0.071, wood);
            for (let board = -2; board <= 2; board++) {
                box(board * 0.2, 0.221, 0, 0.125, 0.448, 0.059, milk);
                shape('gable', board * 0.2, 0.445, 0, 0.125, 0.076, 0.059, milk);
                pole(board * 0.2, 0.434, 0, 0.038, 0.026, cedar);
            }
            break;
        case 'waypost':
            pole(0, 0.669, 0, 0.065, 1.343, beam);
            for (const side of [-1, 1]) {
                const y = 1.023 + side * 0.125;
                const tint = side < 0 ? sea : red;
                box(side * 0.091, y, 0.084, 0.653, 0.193, 0.058, tint);
                shape('gable', side * 0.418, y, 0.084, 0.193, 0.105, 0.058, tint, 0, 0, (-side * Math.PI) / 2);
                box(side * 0.23, y, 0.12, 0.217, 0.024, 0.021, milk);
                orb(0, y, 0.124, 0.022, honey);
            }
            orb(0, 1.349, 0, 0.082, honey);
            break;
        case 'streetlight':
            pole(0, 0.901, 0, 0.051, 1.802, ink);
            pole(0, 0.169, 0, 0.133, 0.339, ink);
            box(0, 1.677, 0, 0.94, 0.061, 0.072, ink);
            orb(0, 1.815, 0, 0.084, honey);
            for (const side of [-1, 1]) {
                const x = side * 0.374;
                box(side * 0.182, 1.501, 0, 0.058, 0.501, 0.052, ink, 0, 0, -side * 0.81);
                pole(x, 1.566, 0, 0.027, 0.223, ink);
                shape('cone', x, 1.423, 0, 0.181, 0.172, 0.181, sea);
                shape(
                    'round',
                    x,
                    1.249,
                    0,
                    0.121,
                    0.174,
                    0.121,
                    scene.bright ? '#ffe49c' : milk,
                    0,
                    0,
                    0,
                    scene.bright,
                );
                pole(x, 1.107, 0, 0.096, 0.042, ink);
                scene.glow(x, 1.27, 0, 1.673);
            }
            break;
        case 'sunshade':
            pole(0, 0.723, 0, 0.037, 1.451, wood);
            pole(0, 0.061, 0, 0.189, 0.122, ink);
            for (let rib = 0; rib < 10; rib++) {
                const angle = (rib * Math.PI) / 5;
                const tint = rib % 2 ? red : milk;
                scene.local(0, 1.021, 0, angle, 1, () => {
                    shape('gable', 0, 0.13, 0.88, 0.594, 0.944, 0.048, tint, -1.181);
                    box(0, 0.06, 0.883, 0.589, 0.149, 0.053, tint);
                    shape('tube', 0, -0.012, 0.879, 0.064, 0.583, 0.064, tint, 0, 0, Math.PI / 2);
                });
            }
            orb(0, 1.521, 0, 0.067, honey);
            break;
        case 'chair':
            for (const side of [-1, 1]) {
                box(side * 0.323, 0.311, 0, 0.053, 0.942, 0.067, wood, 0.946);
                box(side * 0.323, 0.541, -0.093, 0.059, 1.242, 0.068, cedar, -0.56);
            }
            for (let stripe = -3; stripe <= 3; stripe++) {
                const tint = stripe % 2 ? milk : sea;
                box(stripe * 0.086, 0.676, -0.151, 0.086, 0.845, 0.03, tint, -0.56);
                box(stripe * 0.086, 0.342, 0.225, 0.086, 0.047, 0.378, tint, -0.211);
            }
            break;
        case 'pergola':
            for (const side of [-1, 1]) {
                for (const corner of [-1, 1]) {
                    box(side * 0.911, 0.939, corner * 0.613, 0.092, 1.878, 0.092, beam);
                    box(side * 0.911, 0.162, corner * 0.613, 0.135, 0.324, 0.135, '#bca68a');
                    box(side * 0.754, 1.634, corner * 0.613, 0.074, 0.539, 0.074, cedar, 0, 0, side * 0.761);
                }
                box(0, 1.862, side * 0.614, 2.236, 0.13, 0.121, wood);
            }
            for (let slat = -5; slat <= 5; slat++) {
                box(slat * 0.207, 1.956, 0, 0.084, 0.092, 1.651, cedar);
                for (let leaf = 0; leaf < 5; leaf++) {
                    const x = slat * 0.206;
                    const z = (leaf - 2) * 0.358;
                    if (portNoise(leaf, slat) < 0.27) continue;
                    shape('rock', x, 2.04, z, 0.222, 0.139, 0.252, leaf % 2 ? '#689339' : '#9ab450', 0.377, leaf);
                    if (leaf === 4 || slat === 5) {
                        for (let flower = 0; flower < 4; flower++) {
                            const extent = 0.106 - flower * 0.018;
                            shape(
                                'rock',
                                x,
                                1.959 - flower * 0.112,
                                z + 0.119,
                                extent,
                                0.118,
                                extent,
                                flower < 2 ? '#865ca1' : '#d4a4ea',
                            );
                        }
                    }
                }
            }
            break;
    }
}
