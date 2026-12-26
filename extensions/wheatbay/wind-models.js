// 与纸帆港采用相同的邻格净空规则。风车湾钟形山墙更宽，按屋面宽度换算比例。
function windHomeScale(island, index) {
    return island ? portHomeScale(island, index) * 0.741 : 1.15;
}

function windHome(scene, x, z, island, index) {
    const size = windHomeScale(island, index);
    scene.local(x, 0.448, z, -0.135, size, () => {
        harborModel(scene, 'valley_home');
        if (scene.preview) return;
        scene.buildingSmoke.push([x + 0.588 * size, 0.448 + 2.137 * size, z - 0.161 * size]);
        if (scene.bright) {
            scene.glow(0, 1.462, 1.141, 1.228);
            for (const side of [-1, 1]) {
                scene.glow(side * 0.637, 0.628, 0.99, 1.278);
                scene.glow(side * 1.114, 0.626, 0.369, 1.148);
            }
        }
    });
}

function windMill(scene) {
    scene.local(0, 0, 0, 0, 1.152, () => {
        harborModel(scene, 'valley_mill');
        // 帆布已在源件中呈交叉姿态。以铜轴作为局部原点，转动时继承摆件朝向和缩放。
        valleyDrive(scene, 'valley_sails', 0, 4.205, 1.763, 0, (seconds, scale, east) => {
            const phase = 0.882 + 0.332 * Math.sin(east);
            const breeze = 0.062 * Math.sin(seconds * 0.734 + phase);
            return phase - Math.PI / 4 - (seconds * 0.192) / Math.sqrt(scale) + breeze;
        });
        if (scene.bright && !scene.preview) {
            for (const side of [-1, 1]) {
                scene.glow(0, 2.64, side * 1.046, 1.512);
                scene.glow(side * 1.046, 2.64, 0, 1.512);
            }
        }
    });
}

const windBlooms = ['#e67865', '#fff0c2', '#fa997f', '#ffc561', '#a85758'];

function windModel(scene, kind, paint = 0) {
    switch (kind) {
        case 'windMill':
            return windMill(scene);
        case 'windBarn':
            harborModel(scene, 'valley_barn');
            if (scene.bright && !scene.preview) {
                scene.glow(-0.767, 0.811, 1.084, 1.183);
                for (const side of [-1, 1]) {
                    scene.glow(side * 1.12, 0.627, 0.369, 1.158);
                }
            }
            return;
        case 'windPoplar':
            return harborModel(scene, 'valley_poplar');
        case 'windTulips':
            return harborModel(scene, 'valley_tulips', paint, {petal: windBlooms[paint]});
        case 'windHay':
            return harborModel(scene, 'valley_hay');
        case 'windLift':
            return harborModel(scene, 'valley_lift');
    }
}
