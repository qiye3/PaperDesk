// 河湖重新着色沿用各岛的岸线。冰面不改变水域占地，海港、外海和海底保持流动。
function winterIce(water, region, night, frozen) {
    if (region === 3) return;
    // 冰水共用着色程序，预览冬季时不再编译一套完整的海面。
    water.uniforms.freeze = {value: frozen};
    water.uniforms.iceTint = {value: new THREE.Color(night ? '#5a89bf' : '#93d0e5')};
    const mask = ['max(lake,pond)', 'inland', '1.-smoothstep(15.45,16.47,max(abs(p.x),abs(p.y)))'][region];
    const ice = `
        if (freeze && (${mask}) > .001) {
            // 河口冰缘随岸边起伏，在接入外海前逐渐变薄。
            float mouth = p.y + .46*sin(p.x*1.56) + .24*sin(3.74*p.x+.57*p.y);
            float frozen = (${mask}) * (1.-smoothstep(13.58,16.04,mouth));
            vec2 uv = p*vec2(.54,.46)+.05*sin(p.yx*2.2);
            vec2 tile = floor(uv);
            vec2 nearest = vec2(5.);
            for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++) {
                vec2 cell = tile + vec2(float(i),float(j));
                vec2 rand = fract(sin(vec2(dot(cell,vec2(37.1,14.8)),dot(cell,vec2(12.4,25.7))))*4323.16);
                vec2 d = cell+.15+.7*rand-uv;
                float dist = dot(d,d);
                nearest = vec2(min(nearest.x,dist),min(nearest.y,max(nearest.x,dist)));
            }
            float vein = smoothstep(.02,.87,sin(uv.x*2.6+uv.y*.81+.76*sin(uv.y*4.)));
            float crack = (1.-smoothstep(.002,.019,nearest.y-nearest.x))*vein;
            float wind = sin(p.x*1.58-p.y*2.53+.5*sin(p.y*1.79));
            float rim = 1.-smoothstep(.01,.226,depth);
            vec3 ice = iceTint*(.86+.042*wind+.09*cos(p.x*1.71+p.y*.41)+.04*nearest.x);
            ice += (.23*crack + rim*.37 + .028*smoothstep(.9,1.,wind))*vec3(.84,.93,1.);
            gl_FragColor.rgb = mix(gl_FragColor.rgb,ice,frozen*.963);
        }
    `;
    water.fragmentShader = 'uniform bool freeze;\nuniform vec3 iceTint;\n' +
        water.fragmentShader.replace('#include <colorspace_fragment>',ice+'#include <colorspace_fragment>');
}

// 雷阵雨只让远处的天光短暂变亮。复用补光，减少动态阴影和屏幕闪烁。
function summerLightning(scene) {
    const start = islandSeconds;
    let extra = 0, previous;
    scene.clock.push(t => {
        const u = (t-start+10.5)%13;
        const amount = .76*Math.exp(-((u-1)**2)*7);
        const fill = scene.skyFill;
        if (fill.intensity !== previous) extra = 0;
        fill.intensity += amount-extra;
        previous = fill.intensity;
        extra = amount;
    });
}

function seasonalBatch(scene, geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry,material,count);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.world.add(mesh);
    return mesh;
}

// 同一岛的树与农田共用一批花瓣或落叶。互动只增加可见实例，不创建额外的网格和定时器。
function seasonalDance(scene, sites, house) {
    const {season, night, weather} = scene;
    const firefly = season === 1;
    const winter = season === 3;
    const rain = weather === 'rain' || weather === 'storm';
    const normal = winter || rain || firefly && !night && !scene.sunset ? 0 : firefly ? 59 : 70;
    const maximum = normal + 68;
    const tint = firefly ? 0xfff484 : winter ? 0xf8fbff : night ? 0xbab5d8 : 0xffffff;
    const mesh = winter || firefly ? scene.geos.round :
        harborGeometry(scene,season === 0 ? 'cherry_petal' : 'maple_leaf');
    const dots = seasonalBatch(scene,mesh,new THREE.MeshBasicMaterial({
        color:tint, vertexColors:!!mesh.attributes.color && !firefly && !winter,
    }),maximum);
    const glow = firefly ? seasonalBatch(scene,mesh,new THREE.ShaderMaterial({
        transparent:true, blending:THREE.AdditiveBlending, depthWrite:false,
        uniforms:{hue:{value:new THREE.Color(tint)}},
        vertexShader:`
            varying float edge;
            void main() {
                edge = max(0.,(normalMatrix*normal).z);
                gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
            }
        `,
        fragmentShader:`
            uniform vec3 hue;
            varying float edge;
            void main() {
                gl_FragColor = vec4(hue,.62*pow(edge,6.));
                #include <colorspace_fragment>
            }
        `,
    }),maximum) : null;
    const pose = new THREE.Object3D();
    let reaction = -Infinity, where = house, last = -Infinity;
    scene.seasonAction = (x,z) => {
        reaction = islandSeconds;
        where = Number.isFinite(x) ? [x,z] : [cameraState.east, cameraState.south];
        last = -Infinity;
    };
    scene.clock.push(t => {
        if (t-last < (cameraState.scale < 2 ? .064 : .031)) return;
        last = t;
        const elapsed = t-reaction;
        const count = elapsed < 5 ? maximum : normal;
        dots.count = count;
        if (glow) glow.count = count;
        if (!count) return;
        for (let i=0; i<count; i++) {
            const burst = i>=normal;
            const [x,z] = burst ? where : i%4 === 0 ? house : sites[i%sites.length];
            const u = burst ? Math.max(0,Math.min(1,(elapsed-(i%9)*.14)/3.74)) : (i*.618+t*.157)%1;
            const a = i*2.39996;
            const radius = burst ? .16+u*(2.3+i%7*.46) : .55+i%16*.227;
            const swirl = !burst ? 0 : firefly ? -3.6*u : season === 2 ? 4.8*u : 0;
            const w = a+t*(firefly ? .31 : .15)+swirl;
            const height = firefly ?
                1.23+.48*Math.sin(i*1.77+t*1.8)+.4*Math.cos(a) : burst && (winter || season === 2) ?
                .56+Math.sin(u*Math.PI)*(1.27+i%5*.427) : .47+(1-u)*(burst?3.8:2.56);
            const scale = Math.min(1,u*7,(1-u)*7);
            const size = scale*(firefly ? .038+.019*Math.sin(i*3.2+t*3.7) :
                winter ? .036+i%3*.012 : .51+i%4*.084);
            pose.position.set(x+Math.cos(w)*radius+.31*Math.cos(t+a),height,z+Math.sin(w)*radius+.2*Math.sin(t*1.38+a));
            pose.scale.setScalar(size);
            if (!firefly && !winter) pose.rotation.set(.61*Math.sin(w*3),a+t,Math.sin(a+t*.84));
            pose.updateMatrix();
            dots.setMatrixAt(i,pose.matrix);
            if (glow) {
                pose.scale.multiplyScalar(4.19);
                pose.updateMatrix();
                glow.setMatrixAt(i,pose.matrix);
            }
        }
        dots.instanceMatrix.needsUpdate = true;
        if (glow) glow.instanceMatrix.needsUpdate = true;
    });
}

function springWings(scene,sites) {
    const wings = seasonalBatch(scene,harborGeometry(scene,'butterfly_wing'),
        new THREE.MeshStandardMaterial({vertexColors:true,roughness:.83,side:THREE.DoubleSide}),16);
    const pose = new THREE.Object3D();
    let last = -Infinity;
    scene.clock.push(t => {
        if (t-last < .031) return;
        last = t;
        for (let i=0;i<8;i++) {
            const [x,z] = sites[i%sites.length];
            const a = t*(.54+i%3*.12)+i*2.4;
            pose.position.set(x+1.53*Math.cos(a),1.39+.26*Math.sin(a*3.2)+.085*Math.sin(t*7),z+.9*Math.sin(a*2.1));
            for (const side of [-1,1]) {
                pose.rotation.set(.15,a+.8,side*(.69+.65*Math.sin(t*21+i)),'YXZ');
                pose.scale.set(side*.94,.94,.94);
                pose.updateMatrix();
                wings.setMatrixAt(2*i+(side+1)/2,pose.matrix);
            }
        }
        wings.instanceMatrix.needsUpdate = true;
    });
}

function drawIslandSeasons(scene,state,island) {
    const {region,season,night} = scene;
    winterIce(scene.water, region, night, season === 3);
    if (state.survey || state.tending) return;
    if (region !== 0) {
        islandVisits(scene, island, state.portLayout);
        return;
    }
    const sites = [];
    let house = [0,0];
    for (const [key,cell] of Object.entries(island.cells)) {
        if (cell.type === 'house') house = farmPoint(+key);
        if (cell.type === 'tree' || cell.type === 'pine' || cell.crop && sites.length < 7) sites.push(farmPoint(+key));
    }
    const [east,south] = house;
    // 花丛和麦捆仅借用房屋占地内的檐角。主宅缩小或关闭花草时一并收起。
    if (state.portLayout?.flowers && scene.porchScale > 2 && (season === 1 || season === 2)) {
        const k = scene.porchScale;
        const id = season === 1 ? 'blue_hydrangea' : 'autumn_sheaf';
        harborModel(scene,id,0,{},[east+.554*k,.453,south+.732*k,.91,.91,.91,0,-.25]);
    }
    if (season === 0 || season === 2) {
        const kind = season === 0 ? 'cherry_petal' : 'maple_leaf';
        for (let i=0;i<Math.min(46,sites.length*7);i++) {
            const [x,z]=sites[i%sites.length];
            const a=i*2.4, r=.63+portNoise(i,7)*1.13;
            const u=x+r*Math.cos(a), v=z+r*Math.sin(a);
            const index=(Math.floor(v+16)*32)+Math.floor(u+16);
            if (island.cells[index] || island.ground[index] || valleyDepth(u,v,region,state.portLayout)>-.3) continue;
            harborModel(scene,kind,0,{},[u,.451,v,.66,.66,.66,0,a]);
        }
    }
    sites.unshift(house);
    if (season === 0 && !night && !['rain','storm'].includes(scene.weather)) springWings(scene,sites);
    seasonalDance(scene,sites,house);
}
