// 水格共边处不留岸，斜对角的干地仍保留。地面和水纹共用同一个离岸距离。
function pondDepth(ground, x, z) {
    const side = IslandFarm.side;
    const column = Math.floor(x + side / 2);
    const row = Math.floor(z + side / 2);
    function wet(dx, dz) {
        const horizontal = column + dx;
        if (horizontal < 0 || horizontal >= side) {
            return false;
        }
        return ground[(row + dz) * side + horizontal] === 'water';
    }
    if (!wet(0, 0)) {
        return 0;
    }
    const east = x + side / 2 - column - 0.5;
    const south = z + side / 2 - row - 0.5;
    const dx = east > 0 ? 1 : -1;
    const dz = south > 0 ? 1 : -1;
    const width = 0.5 - Math.abs(east);
    const height = 0.5 - Math.abs(south);
    const horizontal = wet(dx, 0);
    const vertical = wet(0, dz);
    if (!horizontal && !vertical) {
        return 0.5 - Math.hypot(east, south);
    }
    let depth = Math.min(horizontal ? 1 : width, vertical ? 1 : height);
    if (!wet(dx, dz)) {
        depth = Math.min(depth, Math.hypot(width, height));
    }
    return depth;
}

// 自然河湖只改变空地表面。原有水格并入水系，其余经营格、地形和收藏优先。
function shapePonds(terrain, island, region, layout) {
    const {ground,cells}=island;
    const signature=JSON.stringify([ground,Object.keys(cells),layout?.river,layout?.lake]);
    if (terrain.ponds===signature)return;
    terrain.ponds=signature;
    const {floor,dist}=terrain;
    const {position,color}=floor.attributes;
    terrain.originalMask??=dist.image.data.slice();
    dist.image.data.set(terrain.originalMask);
    for(const [i,y,r,g,b] of terrain.banks||[]){
        position.setY(i,y);
        color.setXYZ(i,r,g,b);
    }
    const banks=[];
    const sand=new THREE.Color(region===1?'#c7cfb4':'#f1cf94');
    function wet(x,z){
        let depth=valleyDepth(x,z,region,layout);
        if(Math.abs(x)<16&&Math.abs(z)<16){
            const manual=pondDepth(ground,x,z);
            if(manual>0)depth=Math.max(depth,manual*2.74-.138);
        }
        if(depth<-.56)return depth;
        for(let j=Math.max(0,Math.floor(z+14.6));j<=Math.min(31,z+17.4);j++){
            for(let i=Math.max(0,Math.floor(x+14.6));i<=Math.min(31,x+17.4);i++){
                const key=j*32+i;
                if(!cells[key]&&(!ground[key]||ground[key]==='water'))continue;
                const dx=Math.max(0,Math.abs(x-i+15.5)-.48), dz=Math.max(0,Math.abs(z-j+15.5)-.48);
                depth=Math.min(depth,Math.hypot(dx,dz)-.546);
            }
        }
        return depth;
    }
    for(let i=0;i<position.count;i++){
        const d=wet(position.getX(i),position.getZ(i));
        if(d<=-.54)continue;
        const y=position.getY(i);
        banks.push([i,y,color.getX(i),color.getY(i),color.getZ(i)]);
        position.setY(i,Math.min(y,.445-.232*THREE.MathUtils.smoothstep(d,-.54,-.19)-.64*THREE.MathUtils.smoothstep(d,-.12,.29)));
        if(d>-.39) color.setXYZ(i,sand.r,sand.g,sand.b);
    }
    terrain.banks=banks;
    position.needsUpdate=color.needsUpdate=true;
    floor.computeVertexNormals();
    const {data,width}=dist.image;
    for(let i=0;i<data.length;i++){
        const d=wet((i%width+.5-width/2)/4,(Math.floor(i/width)+.5-width/2)/4);
        if(d>0)data[i]=Math.max(data[i],Math.min(255,Math.round(111*d)));
    }
    dist.needsUpdate=true;
}

function drawGround(scene, ground) {
    const level = 0;
    for (const [key, type] of Object.entries(ground)) {
        const [x, z] = farmPoint(Number(key));
        switch (type) {
            case 'water':
                if (Number(key) % 5 === 0) {
                    scene.pole(x, level + 0.024, z, 0.19, 0.035, '#6fb453');
                    scene.pole(x + 0.145, level + 0.022, z - 0.165, 0.12, 0.032, '#97c858');
                    for (let i = 0; i < 5; i++) {
                        const angle = 2 * Math.PI * i / 5;
                        scene.shape('rock', x + Math.sin(angle) * 0.073, level + 0.084, z + Math.cos(angle) * 0.073,
                            0.055, 0.057, 0.078, i % 2 ? '#ff9eb8' : '#ffe5e2', 0.36, angle);
                    }
                    scene.orb(x, level + 0.12, z, 0.048, '#ffcf49');
                }
                break;
            case 'grove':
                scene.pine(x, z, 1.12);
                scene.pine(x + 0.28, z + 0.25, 0.57);
                break;
            case 'flowers':
                scene.flowers(x, z, 0.79);
                break;
            case 'sand':
                scene.box(x, 0.45, z, 1, 0.035, 1, '#f2d28e');
                break;
            case 'gravel':
                scene.box(x, 0.45, z, 1, 0.035, 1, '#b8af98');
                for (let i = 0; i < 7; i++) {
                    const angle = i * 2.4;
                    const radius = i ? 0.3 : 0;
                    scene.shape('rock', x + Math.sin(angle) * radius, 0.47, z + Math.cos(angle) * radius,
                        0.16, 0.049, 0.13, i % 2 ? '#d7d2bd' : '#f5e7d3', 0, angle);
                }
                break;
        }
    }
}
