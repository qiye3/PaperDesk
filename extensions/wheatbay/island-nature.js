// 河、源潭和西岸的浅塘落在 32 × 32 的耕地之外。地形和水面共用岸线。
function riverEast(z) {
    return 19 + 1.22 * Math.sin((z + 2) * 0.61) + 0.9 * Math.max(0, z - 8);
}
function waterDepth(x, z) {
    if (x < -16) {
        const dx = x + 18 + 0.32 * Math.sin(1.6 * z);
        return Math.max(
            1.44 - Math.hypot(dx, (z - 3) * 0.62),
            1.05 - Math.hypot(x + 17.73, (z - 5) * 0.89),
        );
    }
    if (x < 16) {
        return -1;
    }
    const width = 1.07 + 0.16 * Math.sin(1.4 * z) + 0.12 * Math.max(0, z - 8);
    const channel = Math.min(width - Math.abs(x - riverEast(z)), z + 11, 16 - z);
    const spring = 1.79 - Math.hypot(x - 18.9, (z + 10.7) * 0.84);
    return Math.max(channel, spring);
}

function riverBridge(scene, x = riverEast(.6), z = .6) {
    for (let i = -8; i <= 8; i++) {
        const lift = 0.42 * (1 - (i / 8) ** 2);
        const height = 0.51 + lift;
        scene.box(x + i * 0.235, height, z, 0.226, 0.1, 1.13, i % 2 ? '#dc9c58' : '#edb973', 0, 0, -i * 0.05);
        for (const side of [-1, 1]) {
            if (i % 4 === 0) {
                scene.pole(x + i * 0.235, height + 0.16, z + 0.51 * side, 0.066, 0.71, '#83482b');
                scene.pole(x + i * 0.235, height + 0.53, z + 0.51 * side, 0.08, 0.08, '#ffda89');
            }
            if (Math.abs(i % 4) === 2) {
                scene.box(x + i * 0.235, height + 0.36, z + 0.51 * side, 1, 0.065, 0.067, '#bd6e3b', 0, 0, -i * 0.05);
            }
        }
    }
    for (const side of [-1, 1]) {
        scene.glow(x + side * 1.88, 1.04, z, 1.35);
    }
}

function forestSpring(scene) {
    const {shape, box, world, clock} = scene;
    for (const [x, z, radius, height] of [
        [18.8, -13.28, 1.6, 2.62], [17.4, -12.9, 1.12, 1.85], [19.98, -12.55, 1.03, 1.5],
        [17.13, -11.79, 0.74, 0.92], [20.7, -11.26, 0.8, 0.67], [19.78, -14, 0.94, 1.67],
    ]) {
        shape('rock', x, height / 2, z, radius, height * 0.68, radius * 0.83, '#828f85', 0, x);
        shape('rock', x, height, z, radius * 0.81, height * 0.24, radius * 0.71, '#80ac51', 0, x);
    }
    box(18.8, 1.18, -11.97, 1.03, 2.51, 0.55, '#65cede', -0.19);
    box(18.8, 2.39, -12.46, 1, 0.21, 0.82, '#95e4e4');
    for (let i = 0; i < 9; i++) {
        const angle = i * 2.4;
        shape('rock', 18.8 + 0.57 * Math.cos(angle), 0.035, -11.5 + 0.26 * Math.sin(angle),
            0.25, 0.14, 0.21, '#d8ffff');
    }
    // 瀑布的流纹共用一个实例网格，随海浪一起暂停。
    const streams = new THREE.InstancedMesh(scene.geos.box, new THREE.MeshBasicMaterial({
        color: scene.night ? '#82b9d7' : '#deffff',
    }), 18);
    streams.frustumCulled = false;
    streams.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    world.add(streams);
    const pose = new THREE.Object3D();
    pose.rotation.x = -0.19;
    clock.push((seconds) => {
        for (let i = 0; i < streams.count; i++) {
            const fall = ((seconds * 0.89 + i * 0.329) % 1) ** 1.55;
            const height = 2.36 - fall * 2.25;
            pose.position.set(18.36 + (i % 9) * 0.11, height, -11.678 - (height - 1.18) * 0.192);
            pose.scale.set(0.045, 0.1 + fall * 0.35, 0.035);
            pose.updateMatrix();
            streams.setMatrixAt(i, pose.matrix);
        }
        streams.instanceMatrix.needsUpdate = true;
    });
}

function pondGarden(scene, pads, reeds) {
    for (const [x, z, radius] of pads ?? [[-18.3, 2.12, 0.33], [-18.7, 2.68, 0.27], [-17.65, 4.6, 0.38],
        [-18, 5.1, 0.19], [18.8, -9.86, 0.3], [18.3, -10.22, 0.19]]) {
        scene.pole(x, 0.018, z, radius, 0.04, '#62b057');
        if (radius > 0.29) {
            for (let i = 0; i < 6; i++) {
                const angle = i * Math.PI / 3;
                scene.shape('rock', x + 0.09 * Math.sin(angle), 0.105, z + 0.09 * Math.cos(angle),
                    0.067, 0.095, 0.1, i % 2 ? '#ffb2be' : '#fff0dc', 0.5, angle);
            }
            scene.orb(x, 0.18, z, 0.066, '#ffca46');
        }
    }
    for (const [x, z] of reeds ?? [[-19.4, 3], [-17.3, 1.2], [-17.1, 5.76], [-18.9, 4.38],
        [18.9, -8.6], [19.76, -2.2], [19.43, 5.3], [17.27, 7.4]]) {
        for (let i = -2; i <= 2; i++) {
            const y = 0.48 + 0.14 * Math.sin(i * 2 + x);
            scene.pole(x + i * 0.093, y / 2, z + Math.sin(i) * 0.13, 0.033, y + 0.3, '#87ae46');
            scene.pole(x + i * 0.093, y + 0.22, z + Math.sin(i) * 0.13, 0.054, 0.18, '#a46934');
        }
    }
}

function treeSite(island, x, z) {
    if (waterDepth(x, z) > -0.63 || islandCoast(x, z, true) > 0.38) {
        return false;
    }
    const half = IslandFarm.side / 2;
    if (Math.max(Math.abs(x), Math.abs(z)) >= half) {
        return true;
    }
    const cell = Math.floor(z + half) * IslandFarm.side + Math.floor(x + half);
    const parcel = IslandFarm.region(cell);
    return parcel >= 0 && !island.owned.includes(parcel);
}

function woodland(scene, island) {
    // 出生点留出田地与视线。成片的林木随各自地块开垦，岸边树丛永久保留。
    const groves = [
        [-13.8, -13.6, 1.51], [-8.5, -10.4, 1.05], [-4.7, -14.3, 1.2], [3.6, -13.75, 1.39],
        [10.3, -11.6, 1.15], [14.2, -14.2, 1.5], [10.7, -8.3, 0.78], [13.9, -2.62, 1.18],
        [10.65, 6.16, 0.83], [13.98, 10.1, 1.1], [7.72, 13.98, 1.38], [2.48, 10.17, 0.72],
        [-6.3, 13.9, 1.16], [-13.9, 11.9, 1.38], [-10.3, 6.4, 0.96], [-14.3, -0.96, 1.05],
        [-10.35, -5.97, 0.9], [-14.2, -9.18, 1.21],
        [-18.05, -6.9, 1.35], [-17.5, 8.19, 1.08], [21.5, -5.68, 1.36], [21.37, 6.42, 0.96],
        [17.24, -0.9, 0.82], [17.35, 8.77, 0.9], [-1.6, -16.92, 1.12],
    ];
    groves.forEach(([east, south, size], index) => {
        const angle = index * 2.4;
        for (let tree = 0; tree < 4; tree++) {
            const offset = tree === 0 ? 0 : 1.55 + 0.17 * tree;
            const x = east + Math.sin(angle + tree * 2.12) * offset;
            const z = south + Math.cos(angle + tree * 2.12) * offset;
            const scale = size * (1.28 - tree * 0.18);
            if (!treeSite(island, x, z)) {
                continue;
            }
            if ((index + tree) % 3 === 1) {
                scene.canopy(x, z, scale * 0.84);
            } else {
                scene.pine(x, z, scale);
            }
            if (tree === 0) {
                scene.flowers(x, z, 1.56);
            }
        }
    });
}
function drawNature(scene, island) {
    forestSpring(scene);
    riverBridge(scene);
    pondGarden(scene);
    woodland(scene, island);
}

// 沿中心线连续取样，正值在水内，负值为离岸距离。与原存档水格使用相同水位。
function valleyRiver(z, region) {
    if(region===1) return 7.25+2.41*Math.sin(z*.324+.35)+1.06*Math.sin(z*.59);
    if(region===2) return -7.64+2.71*Math.sin(z*.296);
    return 9.23+1.71*Math.sin(.44*z+.41)+Math.max(0,-z-4)*1.09;
}
function valleyDepth(x,z,region,layout) {
    if(!layout||region>2)return -20;
    let depth=-20;
    const ripple=.188*Math.cos(x*1.13+.79*z)+.101*Math.sin(2.19*z-.71*x);
    const pool=(cx,cz,rx,rz)=>rx-Math.hypot(x-cx,(z-cz)*rx/rz);
    if(layout.river){
        const center=valleyRiver(z,region);
        const spread=region===0?Math.max(0,-z-3)*.162:0;
        const delta=Math.abs(x-center);
        const width=1.54+.183*Math.sin(.851*z)+spread+.26*Math.max(0,z-11);
        depth=Math.min(width-delta,z+(region===0?10.62:15.21));
        if(region===0)depth=Math.max(depth,pool(16.23,-9.341,3.65,2.24),pool(8.72,-2.43,3.74,2.87));
        if(region===1) depth=Math.max(depth,pool(6.4,-11.71,2.66,3.94));
        if(region===2)depth=Math.max(depth,pool(-6,-11,3.47,4));
    }
    if(layout.lake){
        if(region===0)depth=Math.max(depth,pool(-12.39,2.28,4.83,5.43),pool(-10.87,-1.73,3.61,3.57),pool(-15.41,4.13,2.89,2.73));
        if(region===1)depth=Math.max(depth,pool(6.79,-9.81,5.61,4.12),pool(9.1,-7.14,3.21,3.23));
        if(region===2)depth=Math.max(depth,pool(8.28,-8.26,5.13,4.22),pool(5.14,-10.91,3.22,3.65));
    }
    return depth+ripple;
}

// 复用荷叶、香蒲和岸礁，按实际岸线取点。遇到玩家地块时为其留出空隙。
function valleyShores(scene,island,layout){
    if(scene.region===3 || !layout?.shore || !(layout.river||layout.lake))return;
    const pads=[], reeds=[], last=[];
    const region=scene.region;
    for(let index=0;index<1690;index++){
        const x=portNoise(index,14)*30-15;
        const z=portNoise(index,19)*26-13;
        const d=valleyDepth(x,z,region,layout);
        if(d<.045||d>1.16||!portFieldFree(island,x,z,1.03))continue;
        if(layout.pieces.some(p=>Math.hypot(p.x-x,p.z-z)<1.65))continue;
        if(last.some(([east,south])=>Math.hypot(x-east,z-south)<2.25)) continue;
        last.push([x,z]);
        if(d<.346){
            if(index%2===0)scene.local(x,.09,z,index,.542+portNoise(index,7)*.47,()=>harborModel(scene,'shore'));
            else if(layout.groves)reeds.push([x,z]);
        }else if(layout.flowers && index%3===0){
            pads.push([x,z,.38],[x+.35,z+.29,.213],[x-.39,z+.24,.174]);
        }
    }
    pondGarden(scene,pads,reeds);
}
