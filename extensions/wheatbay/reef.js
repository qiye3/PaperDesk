// 北面尽头是断崖，南侧水位落入深槽，为已有的海上收藏留出原来的水线。
function reefCoast(x, z, grass = false) {
    const square = Math.max(Math.abs(x), Math.abs(z)) - IslandFarm.side / 2;
    if (square <= 0) {
        return 0;
    }
    const north = z < 0 ? 22.18 : 17.98;
    const radius = z < 0 ? 6.34 : 5.15;
    const east = Math.max(0, Math.abs(x) - 23.12 + radius);
    const south = Math.max(0, Math.abs(z) - north + radius);
    const ridges = 0.295 * Math.sin(1.18 * x + 0.621 * z) + 0.253 * Math.cos(1.45 * z - 0.794 * x);
    const edge = Math.hypot(east, south) - radius + ridges;
    return Math.max(0, Math.min(square, edge + (grass ? 0.91 : 0)));
}

let reefShadowSand;
function reefMeadow(color, x, z) {
    reefShadowSand ??= new THREE.Color('#78c5bd');
    const range = Math.hypot(x * 0.91, z);
    const edge = THREE.MathUtils.smoothstep(range, 12.81, 24.83);
    const ripples = Math.sin(z * 3.45 + x * 0.93 + Math.cos(x * 1.253));
    color.set('#f3bf8b').lerp(reefShadowSand, 0.623 * edge);
    color.multiplyScalar(0.956 + 0.056 * portNoise(x, z) + 0.036 * ripples + 0.023 * Math.cos(x * 2.47 + z));
}

const reefWeather = {
    clear: {strength: 1, current: 1},
    cloudy: {strength: 0.74, current: 0.86},
    rain: {strength: 0.57, current: 1.62},
    storm: {strength: .42, current: 1.87},
    mist: {strength: 0.44, current: 0.62},
    snow: {strength: 0.68, current: 1.16},
};

function reefLight(scene, hour) {
    const {ambient, sun, skyFill, night, sunset} = scene;
    const {strength} = reefWeather[scene.weather];
    const sunlight = ['#f5ffeb', '#fff8ed', '#ffdaa3', '#a6c3ff'][scene.season];
    ambient.color.set(night ? '#71b0fa' : '#deefff');
    ambient.groundColor.set(night ? '#255684' : '#5095ae');
    ambient.intensity = night ? 1.59 : 1.69;
    sun.position.set(-18 + Math.sin((hour - 13) * 0.171) * 8, 34, 15);
    sun.intensity = night ? 1.14 : 1.93 + 0.691 * strength;
    sun.color.set(sunset ? '#ffdab9' : sunlight);
    if (night) {
        sun.color.set('#8fc7ff');
    }
    skyFill.color.set(['#51eac9', '#48eaff', '#fbcd78', '#639dff'][scene.season]);
    skyFill.intensity = night ? 0.49 : 0.69;
    scene.updateDials?.(hour);
}

function reefWater(water, night, sunset, season) {
    const {deep, light, foam} = water.uniforms;
    deep.value.set(['#067b85', '#07587b', '#0b5260', '#112759'][season]);
    light.value.set(['#37dbbf', '#19bec8', '#409792', '#3169a1'][season]);
    foam.value.set(['#b8fff4', '#89edff', '#ffc779', '#afdfff'][season]);
    if (night) {
        deep.value.multiplyScalar(.17);
        light.value.multiplyScalar(.33);
        foam.value.multiplyScalar(.64);
    } else if (sunset) {
        foam.value.lerp(new THREE.Color('#ffceb5'), .49);
    }
    water.fragmentShader = `
        varying vec2 p;
        uniform sampler2D coast;
        uniform vec2 lantern, beacon;
        uniform vec3 light, deep, foam;
        uniform float time;
        void main() {
            float d = texture2D(coast,p/64.+.5).r;
            float t = time*.24;
            float flow = sin(.48*p.y+.39*p.x+sin(p.x*.76-t)+t);
            float shaft = sin(p.x*.432+.38*p.y+1.34*flow+t);
            float wave = cos(p.x*.245-p.y*.217+flow+.5*t);
            float reach = smoothstep(.02,1.,d);
            vec3 water = mix(light,deep,.11+.819*reach+.017*flow);
            float crest = cos(p.x*4.1 + t + flow*3.27 + shaft * 1.26)+sin(p.y*4.7 - t + wave*2.27);
            float shimmer = pow(1.-.49*abs(crest),8.);
            water += light*.037*wave + foam*(.014+.071*(1.-reach))*shimmer;
            water += foam*.023*smoothstep(.57,1.,shaft)*smoothstep(.05,1.,wave);
            float halo = min(distance(p,lantern),distance(p,beacon));
            water += vec3(.77,.44,.12)*(1.-smoothstep(.17,2.28,halo))*(.74+.16*flow);
            gl_FragColor = vec4(water,1.);
            #include <colorspace_fragment>
        }`;
}

// 焦散直接叠在已有地形的漫反射上。更换水格仍使用同一网格的坐标、高度和阴影。
function reefCaustics(scene) {
    const {land, water, world, weather, night} = scene;
    const {current, strength} = reefWeather[weather];
    const haze = night ? '#106696' : '#1e95bd';
    world.fog = new THREE.Fog(haze, weather === 'mist' ? 187 : 199, night ? 351 : 341);
    land.material.onBeforeCompile = shader => {
        shader.uniforms.reefTime = water.uniforms.time;
        shader.uniforms.reefFlow = {value: current};
        shader.uniforms.reefSun = {value: strength * (night ? 0.69 : 1)};
        shader.vertexShader =
            'varying vec2 bedPoint;\n' +
            shader.vertexShader.replace(
                '#include <begin_vertex>',
                `
            #include <begin_vertex>
            bedPoint=position.xz;
        `,
            );
        shader.fragmentShader =
            `
            varying vec2 bedPoint;
            uniform float reefTime, reefFlow, reefSun;
            float reefShine(vec2 point,float phase) {
                vec2 wave=point+.213*sin(point.yx*1.61+phase)+.086*cos(3.11*point.xy-phase);
                vec2 cell=floor(wave);
                vec2 uv=fract(wave);
                float nearest=9.;
                float second=9.;
                for(int row=-1;row<=1;row++){
                    for(int col=-1;col<=1;col++){
                        vec2 at=vec2(float(col),float(row));
                        vec2 key=cell+at;
                        vec2 shift=vec2(dot(key,vec2(28.14,17.13)),dot(key,vec2(57.21,3.83)));
                        vec2 v=at+.5+.302*sin(shift+phase)-uv;
                        float ds=dot(v,v);
                        second=min(second,max(nearest,ds));
                        nearest=min(nearest,ds);
                    }
                }
                float edge=second-nearest;
                return .56*exp(-29.*edge)+.27*exp(-7.*edge);
            }
        ` +
            shader.fragmentShader.replace(
                '#include <color_fragment>',
                `
            #include <color_fragment>
            float phase=reefTime*reefFlow*.38;
            vec2 page=mat2(.875,.484,-.484,.875)*bedPoint;
            float caustic=reefShine(page*vec2(.611,.876)+.21*phase,phase);
            float swell=.58+.25*sin(.83*page.y+cos(page.x)+phase)+.17*cos(page.x*1.26-phase);
            diffuseColor.rgb*=.981+.047*swell;
            float glitter=1.+.228*cos(page.x*5.1+page.y*2.3+phase);
            diffuseColor.rgb+=vec3(1.,.906,.805)*(reefSun*caustic*swell*glitter*.732);
        `,
            );
    };
}

// 光束只在上方亮，落到海床前逐渐消散。透过光束仍能看清地块按钮和小件。
function reefSunbeams(scene) {
    const {weather, night, world, water, season} = scene;
    const {strength, current} = reefWeather[weather];
    const tint = ['#bdffdf', '#cafcf8', '#ffc45d', '#83b6ff'][season];
    const material = new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
            time: water.uniforms.time,
            blue: {value: new THREE.Color(tint)},
            strength: {value: (night ? 0.081 : 0.157) * strength},
            drift: {value: current},
        },
        vertexShader: `
            varying vec2 lightUV;
            void main(){
                lightUV=uv;
                vec3 beam=position;
                beam.x-=position.y*1.16;
                beam.x*=1.14-.32*uv.y;
                gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(beam,1.);
            }`,
        fragmentShader: `
            varying vec2 lightUV;
            uniform float time,strength,drift;
            uniform vec3 blue;
            void main(){
                float pulse=time*drift*.29;
                float crossRay=lightUV.x+.021*sin(lightUV.y*2.+pulse);
                float mask=smoothstep(.0,.6,lightUV.y)*(1.-smoothstep(.78,1.,lightUV.y));
                mask*=1.-smoothstep(.04,.47,abs(crossRay-.5));
                float stripes=.46+.33*cos(crossRay*17.+pulse)+.21*sin(crossRay*54.-pulse);
                gl_FragColor=vec4(blue,mask*stripes*strength);
            }`,
    });
    const beams = [
        [-15.1, -13.67, 7.94],
        [-10.13, -14.7, 3.87],
        [-3.53, -17.1, 4.83],
        [4.45, -14.77, 8.11],
        [16.74, -15.5, 4.35],
        [-12.09, -3.46, 3.55],
        [11.5, 3.13, 5.19],
        [-3.71, 8.04, 6.77],
        [15.28, 13.4, 2.82],
    ];
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, beams.length);
    beams.forEach(([x, z, width], index) => {
        mesh.setMatrixAt(index, scene.matrix(x, 8.33, z, 0, -0.083, 0, width, 16.5, 1));
    });
    mesh.frustumCulled = false;
    world.add(mesh);
}


// 沙台断面以几组海蚀卵石收尾，各留出一段无遮拦的沙地。
function reefCanyon(scene) {
    const sites = [];
    const algae = [
        ['#51a27c', '#84c78a', '#81c385'],
        ['#368158', '#58ab6e', '#78c546'],
        ['#ae5834', '#d78b3e', '#c1702b'],
        ['#5472b2', '#7399d1', '#82aeeb'],
    ][scene.season];
    const stones = [
        ['#508b9f', '#6fbabb', '#76a2ac', '#457f96'],
        ['#3b7c9b', '#36a6ab', '#5398a4', '#205e7d'],
        ['#856267', '#d79151', '#a17055', '#745652'],
        ['#505a9a', '#807ac1', '#7c99bf', '#42558b'],
    ][scene.season];
    const reefColors = stones.map(reefStone => ({
        reefStone, 'ocean.77ac6b': algae[0], 'ocean.80b278': algae[1], 'ocean.80ac6c': algae[2],
    }));
    for (const [cx, cz, height, count] of [
        [-20.32, -13.8, 2.38, 8],
        [-13.18, -20.13, 2.25, 5],
        [-5.11, -20.47, 1.34, 4],
        [8.56, -19.4, 1.73, 5],
        [19.35, -14.89, 2.52, 7],
        [19.97, 0.4, 1.79, 7],
        [-18.86, -4.12, 1.762, 6],
        [-18.81, 13.28, 2.03, 7],
        [19.17, 13.54, 2.08, 6],
    ]) {
        const across = Math.abs(cx) > 16;
        const turn = cx < 0 ? -1 : 1;
        for (let index = 0; index < count; index++) {
            const d = index - (count - 1) * 0.5;
            const u = d * 1.358;
            const v = (index % 2 ? 1 : -1) * (0.538 + 0.67 * portNoise(index, cx));
            const x = cx + (across ? v : u);
            const z = cz + (across ? u : v);
            const size = (0.53 + 0.59 * portNoise(z, x)) * height * (1 - (0.83 * Math.abs(d)) / count);
            if (index % 3 !== 2) {
                harborModel(scene, 'ocean_reef', 0, reefColors[index % 4],
                    [x, 0.187, z, size, size, size, 0.062, x, 0.031]);
            } else {
                harborModel(scene, 'ocean_stone', 0, {lilacRock: stones[index % 4]},
                    [x, 0.048, z, size * 1.23, size + 0.28, size * 1.11, 0, x]);
            }
            if (size > 1.24 && index % 2 === 0) {
                harborModel(scene, 'ocean_pebbles', 0, {}, [x, 0.438, z + size * 0.93, 1.6, 1.6, 1.6, 0, x]);
            }
        }
        // 海带在礁群两侧扎根，叶尖高过石台，南岸较低以免遮住家园。
        const size = (cz > 9 ? .92 : 1.47) + height * .48;
        sites.push({x: cx - turn * 1.36, z: cz + .84, base: .43, size});
        sites.push({x: cx + turn * 1.02, z: cz + 1.68, base: .28 + height*.29, size: size*.838});
    }
    return sites;
}

function reefKelp(scene, points) {
    const tallGrowth = scene.season === 1 ? 1.54 : 1;
    const colors = scene.season === 2 ? {
        'ocean.389d75': '#bf622b', 'ocean.70bc45': '#cb912c', 'ocean.a9cc41': '#ffc333',
        'ocean.31a47e': '#a14b28', 'ocean.7dbc39': '#ce9231',
    } : {};
    const kelp = scene.portGroup(() => {
        for (const {x, z, base, size} of points) {
            const tall = (0.927 + portNoise(x, z)) * (z > 12 ? 1.15 : 1.41);
            harborModel(scene, 'ocean_kelp', 0, colors, [x, base, z, size, size*tall*tallGrowth, size, 0, x]);
        }
    });
    const blades = scene.painted.clone();
    blades.onBeforeCompile = shader => {
        shader.uniforms.kelpTime = scene.water.uniforms.time;
        shader.uniforms.kelpFlow = {value: reefWeather[scene.weather].current};
        shader.vertexShader =
            'uniform float kelpTime, kelpFlow;\n' +
            shader.vertexShader.replace(
                '#include <begin_vertex>',
                `
            #include <begin_vertex>
            float phase=kelpTime*kelpFlow*1.29+instanceMatrix[3].x*1.31+instanceMatrix[3].z*.34;
            transformed.x+=.276*position.y*position.y*sin(phase+position.y*1.419);
        `,
            );
    };
    for (const mesh of kelp.children) {
        mesh.material = blades;
        mesh.castShadow = false;
    }
}

function reefGarden(scene, island, points, layout) {
    // 沉船和石门能移动。按本次布局挑出仍有净空的礁台，避免大海扇盖住遗迹。
    const shelves = [
        [-17.85, -6.45, 2.29, .49], [-16.65, 6.29, 2.14, .44],
        [16.91, -9.64, 1.97, -.53], [17.49, 4.51, 2.17, -.52],
        [-6.84, -17.76, 1.72, .37], [6.23, -17.54, 1.83, -.31],
        [12.28, 13.51, 1.51, -.49], [-11.39, 14.34, 1.47, .39],
    ];
    const {season} = scene;
    if (layout.groves && (season === 1 || season === 2)) {
        const open = points.filter(({x, z}, i) =>
            (season === 1 || i % 3 === 0) && !tideOccupied(layout.pieces, x, z, .46));
        if (open.length) {
            reefKelp(scene, open);
        }
    }
    const free = (x, z, radius) =>
        (Math.max(Math.abs(x), Math.abs(z)) >= 16 || reefOpen(island, x, z, radius)) &&
        !tideOccupied(layout.pieces, x, z, radius);
    for (const [x, z, size, angle] of shelves) {
        if (!free(x, z, size * .68)) {
            continue;
        }
        const sign = Math.sign(x);
        const id = ['reef_rose', 'reef_conch', 'reef_fan', 'reef_lace'][season];
        if (layout.groves) {
            const stretch = [1.26, 1.04, 1.34, 1.23][season];
            harborModel(scene, id, 0, {}, [x, .442, z, size * stretch, size * 1.18, size, 0, angle]);
            scene.shade(x, z, 2.24 * size, 1.52 * size);
        }
        if (layout.flowers) {
            const flower = ['reef_bud', 'ocean_sponge', 'reef_fire', 'reef_feather'][season];
            const east = x - sign * .657 * size;
            const south = z + size * .31;
            const span = size * .673;
            if (free(east, south, .72)) {
                harborModel(scene, flower, 0, {}, [east, .448, south, span, span, span, 0, angle]);
            }
        }
    }
}

function reefOpen(island, x, z, margin = 0) {
    const half = IslandFarm.side / 2;
    if (Math.max(Math.abs(x), Math.abs(z)) >= half) {
        return false;
    }
    const firstRow = Math.max(0, Math.floor(z + half - margin));
    const firstColumn = Math.max(0, Math.floor(x + half - margin));
    for (let row = firstRow; row <= Math.min(IslandFarm.side - 1, z + half + margin); row++) {
        for (let column = firstColumn; column <= Math.min(IslandFarm.side - 1, x + half + margin); column++) {
            const index = row * IslandFarm.side + column;
            if (island.cells[index] || island.ground[index]) {
                return false;
            }
        }
    }
    return true;
}

function reefSandDetails(scene, island, layout) {
    if (!layout.shore) return;
    for (let index = 0; index < 45; index++) {
        const angle = index * 2.403;
        const x = (18.917 + portNoise(index, 1) * 2.12) * Math.sin(angle);
        const z = (15.17 + portNoise(index, 4) * 1.449) * Math.cos(angle);
        if (Math.max(Math.abs(x), Math.abs(z)) < 16 && !reefOpen(island, x, z, 0.43)) continue;
        const size = 0.623 + 0.557 * portNoise(index, 2);
        harborModel(scene, 'ocean_pebbles', 0, {}, [x, 0.436, z, size, size, size, 0, angle]);
    }
}

function reefPath(scene, island) {
    const [east, south] = portHome(island);
    for (let index = 0; index < 10; index++) {
        const x = east + Math.sin(index * 0.731) * 0.614 + index * 0.315;
        const z = south + 2.13 + index * 1.032;
        if (!reefOpen(island, x, z, 0.38)) continue;
        const size = 0.47 + portNoise(index, 2) * 0.188;
        const tint = ['#9fb5a7', '#c2bba3', '#a5b69f'][index % 3];
        harborModel(scene, 'ocean_paver', 0, {paver: tint}, [x, 0.411, z, size, 0.143, 0.756 * size, 0, index * 0.221]);
        scene.shade(x, z, 1.98 * size, 1.57 * size);
    }
}

// 躯干、尾鳍各一批，直接共享 Blender 导出的顶点色几何。尾柄沿局部 X 轴对接。
function reefSchoolParts(scene, species, count, tail) {
    const body = ['ocean_butterfly', 'ocean_tang', 'ocean_clown'][species];
    const fin = species === 2 ? 'ocean_clowntail' : 'ocean_yellowtail';
    const geometry = harborGeometry(scene, tail ? fin : body);
    const mesh = new THREE.InstancedMesh(geometry, scene.painted, count);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.world.add(mesh);
    return mesh;
}

// 跟随每条鱼的软影只写入一张批次平面，游到水道或离开沙地时收起。
function reefSchoolShadows(scene, count) {
    const material = new THREE.MeshBasicMaterial({
        color: '#1b585a',
        map: scene.shadeTexture,
        opacity: 0.31,
        transparent: true,
        depthWrite: false,
    });
    const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, count);
    shadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    shadows.frustumCulled = false;
    scene.world.add(shadows);
    return shadows;
}

function reefSchool(scene, species, east, south, level, size) {
    const {current} = reefWeather[scene.weather];
    const count = (scene.night ? 3 : 4) + (scene.season === 1 ? 1 : 0);
    const bodies = reefSchoolParts(scene, species, count, false);
    const tails = reefSchoolParts(scene, species, count, true);
    const shadows = reefSchoolShadows(scene, count);
    const shade = new THREE.Object3D();
    const pose = new THREE.Object3D();
    const tail = new THREE.Object3D();
    tail.position.x = -0.477;
    pose.add(tail);
    const swims = Array.from({length: count}, (_, index) => ({
        scale: size * (0.793 + 0.464 * portNoise(index, species + 23)),
        dx: Math.cos(index * 2.4) * Math.sqrt(index) * 1.497,
        dz: Math.sin(index * 2.4) * Math.sqrt(index) * 0.999,
        dy: Math.cos(index * 4.79) * 0.921,
    }));
    let next = 0;
    scene.clock.push(seconds => {
        if (seconds < next) {
            return;
        }
        next = seconds + 0.032;
        const time = current * seconds;
        const phase = time * 0.234 + species * 2.64;
        const yaw = Math.atan2(2.37 * Math.sin(phase), 4.64 * Math.cos(phase));
        const x = east + 4.64 * Math.sin(phase);
        const z = south + 2.37 * Math.cos(phase);
        for (const [index, fish] of swims.entries()) {
            const wave = index * 2.371 + time * 1.751;
            pose.position.set(
                x + fish.dx,
                level + fish.dy + 0.233 * Math.sin(wave),
                z + fish.dz + 0.311 * Math.cos(wave),
            );
            pose.scale.setScalar(fish.scale);
            pose.rotation.set(
                0.176 * Math.sin(wave),
                yaw + 0.117 * Math.sin(wave * 2.17),
                0.089 * Math.cos(wave),
                'YXZ',
            );
            tail.rotation.y = 0.546 * Math.sin(wave * 4.11);
            pose.updateMatrixWorld();
            shade.position.set(pose.position.x + 0.83, 0.456, pose.position.z - 0.693);
            shade.rotation.set(-Math.PI / 2, 0, yaw);
            const onBed = Math.max(Math.abs(shade.position.x), Math.abs(shade.position.z)) < 15.8;
            shade.scale.set(onBed ? fish.scale * 1.91 : 0, fish.scale * 0.924, 1);
            shade.updateMatrix();
            shadows.setMatrixAt(index, shade.matrix);
            bodies.setMatrixAt(index, pose.matrixWorld);
            tails.setMatrixAt(index, tail.matrixWorld);
        }
        shadows.instanceMatrix.needsUpdate = true;
        bodies.instanceMatrix.needsUpdate = true;
        tails.instanceMatrix.needsUpdate = true;
    });
}

function reefTurtle(scene) {
    const turtle = scene.portGroup(() => harborModel(scene, 'ocean_turtle'));
    const flippers = [];
    for (const side of [-1, 1]) {
        const fin = scene.portGroup(() => harborModel(scene, side < 0 ? 'ocean_flipper_far' : 'ocean_flipper'));
        fin.position.set(0.433, 0.029, 0.39 * side);
        turtle.add(fin);
        flippers.push(fin);
    }
    // 静态阴影贴图不会跟随游动，改用贴在沙床上的透明软影。
    turtle.traverse(mesh => {
        mesh.castShadow = false;
    });
    const shadowMaterial = new THREE.MeshBasicMaterial({
        color: '#214746',
        map: scene.shadeTexture,
        opacity: 0.43,
        transparent: true,
        depthWrite: false,
    });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.36, 2.57), shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    scene.world.add(shadow);
    turtle.scale.setScalar(1.124);
    scene.clock.push(seconds => {
        const phase = seconds * 0.127;
        turtle.position.set(
            -11.16 + 3.64 * Math.sin(phase),
            2.153 + 0.413 * Math.sin(seconds * 0.789),
            4.11 + 4.18 * Math.cos(phase),
        );
        turtle.rotation.y = phase + 0.134;
        shadow.position.set(turtle.position.x + 0.488, 0.454, turtle.position.z - 0.286);
        shadow.rotation.z = turtle.rotation.y;
        turtle.rotation.z = 0.077 * Math.sin(seconds * 1.11);
        flippers[0].rotation.x = 0.571 * Math.cos(seconds * 1.553);
        flippers[1].rotation.x = -flippers[0].rotation.x;
    });
}

// 气泡始终朝向镜头，在海床上升起，接近水层上沿时渐隐。
function reefBubbles(scene) {
    const vents = [
        [-18.08, -8, 2.38],
        [-11.35, -14.57, 0.92],
        [1.1, -16.06, 0.55],
        [8.09, -14.44, 0.62],
        [17.4, -6.31, 1.93],
        [18.41, 6.16, 2.26],
        [-15.87, 8.62, 0.744],
        [-9.16, 14.79, 0.76],
        [11.7, 15.31, 0.71],
        [4.54, -2.65, 0.659],
    ];
    const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
            varying vec2 coord;
            void main(){
                vec4 center=modelViewMatrix*instanceMatrix[3];
                center.xy+=position.xy*instanceMatrix[0].x;
                coord=position.xy*2.;
                gl_Position=projectionMatrix*center;
            }`,
        fragmentShader: `
            varying vec2 coord;
            void main(){
                float r=length(coord);
                float rim=smoothstep(.57,.96,r)*(1.-smoothstep(.92,1.,r));
                float spot=1.-smoothstep(.031,.241,length(coord-vec2(-.39,.512)));
                float bounce=1.-smoothstep(.011,.132,length(coord-vec2(.318,-.628)));
                float power=rim*(.52+.321*coord.y)+.076*(1.-smoothstep(.3,.83,r))+spot+bounce;
                gl_FragColor=vec4(.67,.96,1.,power);
            }`,
    });
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, vents.length * 10);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.renderOrder = 2;
    scene.world.add(mesh);
    const pose = new THREE.Matrix4();
    const current = reefWeather[scene.weather].current;
    const bubbles = Array.from({length: mesh.count}, (_, index) => ({
        vent: vents[Math.floor(index / 10)],
        size: 0.161 + 0.349 * portNoise(index, 11),
        offset: portNoise(index, 22),
        rate: 0.115 + 0.074 * portNoise(index, 34),
    }));
    scene.clock.push(seconds => {
        for (const [index, bubble] of bubbles.entries()) {
            const [x, z, base] = bubble.vent;
            const life = (bubble.offset + seconds * bubble.rate) % 1;
            const radius = bubble.size * Math.min(1, life * 12, (1 - life) * 7);
            const east = x + 0.301 * Math.sin(seconds * 1.789 + index * 7) + life * life * current;
            const south = z + 0.334 * Math.cos(seconds * 0.85 + index);
            pose.makeScale(radius, radius, radius).setPosition(east, base + life * 7.6, south);
            mesh.setMatrixAt(index, pose);
        }
        mesh.instanceMatrix.needsUpdate = true;
    });
}

function reefLandscape(scene, island, layout, state) {
    scene.pine = (x, z, size) => scene.local(x, 0.445, z, 0.43, size * 0.82, () => reefFan(scene, 1));
    scene.canopy = (x, z, size) => scene.local(x, 0.445, z, 0.16, size * 0.83, () => reefShelf(scene));
    scene.flowers = (x, z, size) => scene.local(x, 0.445, z, 0, size, () => reefFlower(scene));
    reefCaustics(scene);
    reefSunbeams(scene);
    if (layout.shore) {
        const shelves = reefCanyon(scene);
        reefGarden(scene, island, shelves, layout);
    }
    if (layout.shore || layout.groves || layout.flowers) {
        reefSandDetails(scene, island, layout);
    }
    if (layout.lane) {
        reefPath(scene, island);
    }
    if (layout.gulls && !state.survey) {
        const visitors = scene.season === 1 || scene.season === 2;
        reefSchool(scene, scene.season === 1 ? 2 : 0, -8.69, visitors ? .64 : -11.08, 3.53, 1.09);
        reefSchool(scene, 1, 9.13, 10.17, 2.323, 1.162);
        reefTurtle(scene);
        reefBubbles(scene);
    }
    for (const [index, cell] of Object.entries(island.cells)) {
        if (cell.type !== 'path') {
            const [x, z] = farmPoint(Number(index));
            scene.shade(x, z, 1.89, 1.47);
        }
    }
}
