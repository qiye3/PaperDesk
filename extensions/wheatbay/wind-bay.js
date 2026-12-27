// 圩堤外轮廓为圆角低地。西侧芦苇滩通到原池塘，东河仍由 waterDepth 切出。
function windCoast(x, z, grass = false) {
    if (Math.max(Math.abs(x), Math.abs(z)) <= 16) {
        return 0;
    }
    const west = x < 0;
    const reaches = west ? 22.24 - 1.68 * Math.tanh(z * 0.25) : 22.61;
    const reach = reaches + 0.346 * Math.cos(z * 0.56 + (west ? 2.18 : 0.393));
    const height =
        z < 0 ? 19.912 + 0.79 * Math.cos((x + 6.12) * 0.372) : 18.683 - 0.005 * x * x + 0.395 * Math.cos(x * 0.683);
    const radius = z < 0 ? 11.3 : 9.5;
    const dx = Math.max(0, Math.abs(x) - reach + radius);
    const dz = Math.max(0, Math.abs(z) - height + radius);
    const verge = 0.241 * Math.cos(x * 1.16 + z * 0.68) + 0.157 * Math.sin(x * 3.871 - z * 2.36);
    const cove = Math.max(0, z - 14) * 0.091 * Math.cos(x * 0.553);
    const coast = Math.hypot(dx, dz) - radius + verge + cove;
    const canal = 5.054 - Math.hypot((x + 23.22) * 0.813, (z - 3.15) * 0.826) + verge;
    return Math.max(0, coast, canal) + (grass ? 0.187 : 0);
}

function windMeadow(color, x, z) {
    const ripple = Math.sin(x * 0.874 + z * 0.539 + Math.sin(z * 1.47));
    const stripe = Math.cos(z * 3.67 + 0.33 * Math.sin(x));
    const fringe = THREE.MathUtils.smoothstep(Math.max(Math.abs(x), Math.abs(z)), 14.6, 17.6);
    color.lerp(new THREE.Color('#a8ca48'), 0.906 + ripple * 0.058 - fringe * 0.087);
    color.multiplyScalar(0.921 + 0.057 * ripple + 0.022 * stripe - 0.131 * fringe + 0.128 * portNoise(x, z));
}

function windLight(scene, hour) {
    const {sun, ambient, skyFill, night, sunset} = scene;
    if (night) {
        ambient.color.set('#a2c6f4');
        ambient.groundColor.set('#7a728c');
        ambient.intensity = 1.29;
        skyFill.intensity = 0.44;
    } else {
        sun.position.x -= 10;
        sun.position.z = 15;
        ambient.groundColor.set('#b4a980');
        ambient.intensity = sunset ? 1.18 : 1.42;
        skyFill.intensity = 0.51;
    }
    scene.updateDials?.(hour);
    scene.water.uniforms.sunTrack.value = Math.cos(((hour - 6) * Math.PI) / 13);
}

function windWater(water, night, sunset) {
    const {light, deep, foam} = water.uniforms;
    if (night) {
        light.value.set('#4595a5');
        deep.value.set('#254f6c');
    } else if (sunset) {
        light.value.set('#ffc98b');
        deep.value.set('#468994');
    } else {
        light.value.set('#8febdf');
        deep.value.set('#246e9c');
        foam.value.set('#fffae8');
    }
    water.uniforms.sunTrack = {value: 0};
    water.uniforms.glitter = {value: night ? 0.33 : 1};
    // 海上短浪随西风成列。渠里只保留微波和贴岸的亮边。
    water.fragmentShader = `
        varying vec2 p;
        uniform sampler2D coast;
        uniform vec2 lantern, beacon;
        uniform vec3 light, deep, foam;
        uniform float time, sunTrack, glitter;
        float breeze(vec2 uv, float t) {
            return sin(uv.y + .77*sin(uv.x + t) + .34*cos(uv.x*2.3-uv.y*.21-t));
        }
        void main() {
            float depth = texture2D(coast, p/64.+.5).r;
            vec2 wind = vec2(p.x*.93 + p.y*.34,p.y*.93 - p.x*.34);
            float t = time*.84;
            float gust = breeze(wind*vec2(.43,1.38),t*.4);
            float roll = breeze(wind.yx*vec2(1.4,1.86), t*.55);
            float wave = breeze(wind*vec2(3.6,11.4)+vec2(-t,t*.72+gust*2.38+roll*1.84),t*.48);
            float crest = breeze(wind*vec2(7.1,22.6)+vec2(-t,gust*1.1+t*1.27+wave*1.88),t);
            float shore = depth+.009*wave+.007*gust;
            float canal = 1.-smoothstep(20.,22.8,abs(p.x));
            canal *= 1.-smoothstep(11.,16.,abs(p.y));
            float inland = max(canal,1.-step(16.,max(abs(p.x),abs(p.y))));
            float distanceMix = smoothstep(.0,1.1,shore);
            vec3 sea = mix(light,deep,.51+.23*distanceMix+.028*roll+.026*wave+.037*crest);
            float flow = sin(p.y*9.-time*1.44+.67*wave);
            vec3 river = mix(light,deep,.13+.71*smoothstep(.0,1.1,depth)+.017*flow+.028*gust+.012*roll);
            vec3 color = mix(sea,river,inland);
            float surf = 1.-smoothstep(.015,.067,shore);
            float white = 1.-smoothstep(.0,.017,abs(shore-.096-.023*gust));
            color = mix(color,foam,(.37*surf+.04*white)*(.48+.35*wave+.1*roll)*(1.-.65*inland));
            float sun = 1.-smoothstep(0.,13.,abs(p.x+sunTrack*19.-11.+gust));
            float glint = smoothstep(.76,1.,crest)*smoothstep(.44,.89,wave);
            float ripple = smoothstep(.84,1.,breeze(wind*vec2(2.86,11.1)+vec2(0.,t),t*.74));
            color += foam*glitter*glint*(.072+sun*.12)*(.52+.44*gust)*(.52+ripple)*(1.-inland*.86);
            vec2 dots = p * vec2(.51,.83);
            float seed = fract(sin(dot(floor(dots),vec2(23.272,41.314))) * 5723.743);
            vec2 shift = vec2(.25 * cos(66.*seed),.31 * sin(45.*seed+t*.57));
            float point = length((fract(dots)-.5+shift) * vec2(.69,1.));
            float shine = smoothstep(.55,1.,sin(seed*71.+t*1.44)) * (1.-smoothstep(.025,.07,point));
            color = mix(color,foam,shine*glitter*(.75-.44*inland));
            float pool = min(distance(p,lantern), distance(p,beacon));
            color += vec3(.8,.37,.088)*(1.-smoothstep(.1,2.32+.1*wave,pool))*(.66+.34*crest);
            gl_FragColor = vec4(color,1.);
            #include <colorspace_fragment>
        }`;
}


function windFree(island, east, south, unclaimed = false) {
    if (Math.max(Math.abs(east), Math.abs(south)) >= IslandFarm.side / 2) {
        return true;
    }
    const index = (Math.floor(south) + 16) * 32 + Math.floor(east) + 16;
    const parcel = IslandFarm.region(index);
    if (unclaimed && (parcel < 0 || island.owned.includes(parcel))) {
        return false;
    }
    return !island.cells[index] && !island.ground[index];
}

// 四个顶点顺序为西北、东北、东南、西南。垄线沿两侧田埂插值，边缘随草坡转弯。
const windBeds = [
    [
        [-11.614, -13.877],
        [7.36, -16.08],
        [3.71, -13.068],
        [-8.86, -9.616],
    ],
    [
        [2.63, -10.961],
        [12.63, -13.507],
        [14.581, -9.362],
        [7.7, -8.099],
    ],
];

function windFurrow(corners, length, across) {
    const [nw, ne, se, sw] = corners;
    const mix = THREE.MathUtils.lerp;
    const arc = Math.sin(length * Math.PI);
    const offset = arc * Math.cos(across * 4.2 + length * 4.75);
    const x = mix(mix(nw[0], ne[0], length), mix(sw[0], se[0], length), across) + 0.376 * offset;
    const z = mix(mix(nw[1], ne[1], length), mix(sw[1], se[1], length), across) - arc * (1.985 - 0.324 * across);
    return [x, z];
}

// 弧形色带随田埂弯曲。花叶与花瓣分别着色，只有麦穗整株使用实例色。
function windBedRows(season) {
    if (season === 0) {
        return ['#ff5479', '#fff1bf', '#ff8272', '#ec365a'].map(petal => ({
            id: 'valley_tulip', tint: {petal}, width: 1.46, height: 1.28, instances: [],
        }));
    }
    if (season === 1) {
        return [{id: 'wind_sunflower', tint: {}, width: 1.09, height: 1.06, instances: []}];
    }
    return [{id: 'valley_ear', tint: {}, width: 1.19, height: .784, instances: []}];
}

function windCrop(scene, plant, x, z) {
    const seed = portNoise(x, z);
    const drift = portNoise(z, x);
    const height = plant.height * (.858 + seed * .282 + .062 * Math.cos(x * 1.83 + z));
    const light = .91 + .067 * Math.sin(x * 4.7 + z * 2.5) + .203 * drift;
    const straw = ['#da9132', '#eaae43', '#f2bf51'];
    const color = new THREE.Color(plant.id === 'valley_ear' ? straw[Math.floor(seed * 3)] : '#ffffff');
    color.multiplyScalar(light);
    const pose = scene.matrix(x, .439, z, 0, seed * .832 - .416, 0, plant.width, height, plant.width);
    plant.instances.push({pose, color});
}

function windFields(scene, island, layout) {
    const clearings = layout.pieces.map(piece => ({
        x: piece.x,
        z: piece.z,
        radius: piece.kind === 'windMill' ? 2.137 * piece.size : PortLayout.catalog[piece.kind].radius * piece.size,
    }));
    function site(x, z) {
        if (
            valleyDepth(x, z, 1, layout) > -0.42 ||
            !windFree(island, x, z, true) ||
            windCoast(x, z, true) > 0.409 ||
            waterDepth(x, z) > -0.61
        ) {
            return false;
        }
        return !clearings.some(piece => (piece.x - x) ** 2 + (piece.z - z) ** 2 < (piece.radius + 0.226) ** 2);
    }
    if (scene.season !== 3) {
        const batches = windBedRows(scene.season);
        const spacing = [.39, .52, .162][scene.season];
        for (const bed of windBeds) {
            windSwath(bed, spacing, (x, z, across) => {
                const east = x + (portNoise(x, z) - .5) * .115;
                const south = z + (portNoise(z, x) - .5) * .117;
                if (site(east, south)) {
                    windCrop(scene, batches[Math.floor(across * batches.length)], east, south);
                }
            });
        }
        for (const batch of batches) {
            windStalks(scene, batch);
        }
    }
    windTulipBorder(scene, site);
    windFence(scene, site, -15.865, 12.716, 0.713, 2.577);
    windFence(scene, site, -15.152, 15.293, 3.192, 0.865);
    windFence(scene, site, -8.158, 15.457, 1.365, -3.103);
    windFence(scene, site, 6.038, -8.443, 3.422, 0.355);
}

function windSwath(bed, spacing, plant) {
    const [nw, ne, se, sw] = bed;
    const edge = (from, to) => Math.hypot(to[0] - from[0], to[1] - from[1]);
    const width = Math.ceil(((edge(nw, ne) + edge(sw, se)) * 0.5) / spacing);
    const depth = Math.ceil(((edge(nw, sw) + edge(ne, se)) * 0.5) / spacing);
    for (let row = 0; row < depth; row++) {
        const inward = 1 - Math.sin((Math.PI * row) / depth);
        const rounded = Math.min(width, depth) * 0.311 * inward ** 2;
        const start = portNoise(row, nw[0]) * 1.873 + rounded;
        const finish = width - portNoise(row, ne[1]) * 1.623 - rounded;
        for (let step = start; step < finish; step++) {
            plant(...windFurrow(bed, step / width, row / depth), row / depth);
        }
    }
}

function windFence(scene, site, x, z, dx, dz) {
    const yaw = -Math.atan2(dz, dx);
    const length = Math.hypot(dx, dz) / 3;
    for (let post = 0; post < 3; post++) {
        const east = x + (dx * post) / 3;
        const south = z + (dz * post) / 3;
        if (!site(east, south) || !site(east + dx / 3, south + dz / 3)) {
            continue;
        }
        harborModel(scene, 'valley_hurdle', 0, {}, [east + dx / 6, 0.44, south + dz / 6, length, 1, 1, 0, yaw]);
    }
}

// 麦秆和芒尖用渐收截面，各田共用同一阵风。只更新时钟，避免逐帧修改数千个实例。
function windStalks(scene, {id, tint, instances: plants}) {
    if (!plants.length) {
        return;
    }
    const wheat = id === 'valley_ear';
    const geometry = scene.geos[harborPart(scene, id, wheat ? 'plain' : 'full', 0, tint)];
    const material = new THREE.MeshStandardMaterial({roughness: 1, vertexColors: !wheat});
    scene.gustStart ??= {value: -100};
    material.onBeforeCompile = shader => {
        shader.uniforms.windTime = scene.water.uniforms.time;
        shader.uniforms.gustStart = scene.gustStart;
        shader.vertexShader =
            'uniform float windTime, gustStart;\n' +
            shader.vertexShader.replace(
                '#include <begin_vertex>',
                `
                #include <begin_vertex>
                vec3 origin = instanceMatrix[3].xyz;
                float phase = origin.x * 1.23 + origin.z * .761 - windTime * 1.937;
                float gust = sin(phase) + .32 * cos(phase * 1.92 + origin.z);
                float front = (windTime-gustStart)*7.8-14.-origin.x-.24*origin.z;
                float gustWave = 1.-smoothstep(0.,5.,abs(front));
                gust += 3.8*gustWave;
                float grain = sin(origin.x * 347.214 + origin.z * 61.21);
                transformed.x += position.y * position.y * (.124 + .064 * gust + .064 * grain) * instanceMatrix[1].y;
                transformed.z += position.y * .081 * grain;
                vColor.xyz *= 1. + .118 * gust * position.y;
                vColor.xyz = mix(vColor.xyz * vec3(.742,.667,.572),
                    vColor.xyz, smoothstep(.16,.821,position.y));
            `,
            );
    };
    const mesh = new THREE.InstancedMesh(geometry, material, plants.length);
    plants.forEach(({pose, color}, index) => {
        mesh.setMatrixAt(index, pose);
        mesh.setColorAt(index, color);
    });
    mesh.receiveShadow = true;
    scene.world.add(mesh);
}

function windTulipBorder(scene, site) {
    // 沿河向南岸内收，桥头留出通道。
    const palette = ['#ff8a45', '#f96556', '#ffc341', '#ff9273'];
    for (let step = -19; step <= 35; step++) {
        const z = step * 0.437;
        if (Math.abs(z - 0.6) < 1.58) {
            continue;
        }
        for (let row = 0; row <= 2; row++) {
            const seed = portNoise(step, row);
            const south = z + row * 0.218;
            const turn = Math.max(0, south - 8);
            const bank = riverEast(Math.min(south, 8)) - 1.185 * turn - 0.051 * turn ** 2;
            const east = bank - 3.223 + row * 0.547 + seed * 0.159;
            if (!site(east, south) || seed < 0.083) {
                continue;
            }
            if (scene.season > 0) {
                // 沿河分簇，留出草地与踏水的间隙。
                if (row !== 1 || step % 2 !== 0 || seed < .26) {
                    continue;
                }
                const id = ['', 'blue_hydrangea', 'tide_pampas', 'wind_berry'][scene.season];
                const span = .97 + .46 * seed;
                harborModel(scene, id, 0, {}, [east, .445, south, span, span, span, 0, seed]);
                continue;
            }
            const hue = palette[row];
            const rise = 1.248 + seed * 0.391;
            harborModel(scene, 'valley_tulip', 0, {petal: hue}, [east, 0.445, south, 1.431, rise, 1.431, 0, seed * 2.37]);
        }
    }
}

function windLandscape(scene, island, layout, state) {
    const home = Object.keys(island.cells).find(index => island.cells[index].type === 'house');
    const homeSize = home ? windHomeScale(island, Number(home)) : 0;
    scene.canopy = (x, z, size) => {
        const span = size * 1.124;
        windOrchard(scene, x, z, span);
    };
    scene.pine = (x, z, size) => harborModel(scene, 'valley_spruce', 0, {}, [x, 0.445, z, size, size, size, 0, 0.193]);
    scene.flowers = (x, z, size) => {
        const colors = {petal: windBlooms[Math.floor(portNoise(x, z) * windBlooms.length)]};
        harborModel(scene, 'valley_tulips', 0, colors, [x, 0.445, z, size, size, size]);
    };
    if (layout.lane && home) {
        windLane(scene, island, layout, homeSize);
    }
    if (layout.shore) {
        windBanks(scene, island);
    }
    if (layout.groves && !state.survey) {
        windTrees(scene, island, layout);
        if (homeSize > 1.5) {
            const [x, z] = farmPoint(Number(home));
            if (x >= -13.5 && z <= 14.5 && windFree(island, x - 2.228, z + 1.244)) {
                windShrub(scene, x - 2.228, z + 1.244, 0.779);
            }
        }
    }
    if (layout.flowers && !state.survey) {
        windFields(scene, island, layout);
        windDaisies(scene, island, layout);
    }
    if (layout.gulls && !state.survey) {
        portLife(scene);
    }
    for (const key of Object.keys(island.cells)) {
        const [east, south] = farmPoint(Number(key));
        if (island.cells[key].type !== 'path') {
            scene.shade(east, south, 1.757, 1.431);
        }
    }
}

// 石径连接主宅与风车脚下的台阶，谷仓前的草地留给经营地块。
function windLane(scene, island, layout, homeSize) {
    const mill = layout.pieces.find(piece => piece.kind === 'windMill' && !portConflict(island, piece, 1));
    if (!mill) {
        return;
    }
    const [x, z] = portHome(island);
    const angle = (mill.turn * Math.PI) / 12;
    const gateX = mill.x + 2.141 * Math.sin(angle) * mill.size;
    const gateZ = mill.z + 2.141 * Math.cos(angle) * mill.size;
    const direction = x > mill.x ? -1 : 1;
    const bends = [
        [0, 0],
        [0.175, 1.91],
        [0.521, 0.745],
        [0.811, 0.979],
        [1, 0],
    ];
    const path = new THREE.CatmullRomCurve3(
        bends.map(
            ([distance, shift]) =>
                new THREE.Vector3(
                    THREE.MathUtils.lerp(x - 0.145 * homeSize, gateX, distance) + direction * shift,
                    0,
                    THREE.MathUtils.lerp(z + 1.138 * homeSize, gateZ, distance),
                ),
        ),
    );
    const points = path.getSpacedPoints(Math.ceil(path.getLength() * 0.822));
    for (const point of points) {
        const {x: east, z: south} = point;
        if (!windFree(island, east, south) || windCoast(east, south, true) > 0.409 || waterDepth(east, south) > -0.61) {
            continue;
        }
        const seed = portNoise(east, south);
        const width = 0.443 + 0.059 * Math.cos(south * 1.052) + seed * 0.036;
        harborModel(scene, 'valley_paver', 0, {}, [east, 0.435, south, width, 0.323, width, 0, seed * 2.687]);
    }
}

function windRushes(scene, x, z, size) {
    harborModel(scene, 'valley_reeds', 0, {}, [x, 0.168, z, size, size, size, 0, portNoise(z, x) * 2.917]);
}

function windBanks(scene, island) {
    // 沿外缘分组留出几段开阔滩涂，避开桥头、池水和灯船。
    for (let sample = 0; sample < 39; sample++) {
        const seed = portNoise(sample, 771);
        const angle = ((sample + 0.587 * seed) * Math.PI * 2) / 39;
        const east = Math.cos(angle);
        const south = Math.sin(angle);
        let radius = 30;
        while (windCoast(radius * east, radius * south) > 0.547) {
            radius -= 0.093;
        }
        const x = east * radius;
        const z = south * radius;
        if (!windFree(island, x, z) || waterDepth(x, z) > -0.295 || (x > 14 && Math.abs(z - 0.6) < 1.3)) {
            continue;
        }
        if (seed > 0.466) {
            windRushes(scene, x, z, 0.799 + seed * 0.504);
        }
        if (sample % 3 === 0 || seed < 0.214) {
            for (let stone = 0; stone <= 2; stone++) {
                const span = 0.411 - stone * 0.106;
                const offset = 0.658 + stone * 0.43;
                const colors = {cement: stone % 2 ? '#c6b69b' : '#a69d8b'};
                harborModel(scene, 'valley_stone', 0, colors, [
                    x + south * offset, 0.169, z - east * offset, span, span * 1.039, span * 0.944, seed, stone,
                ]);
            }
        }
    }
    for (const [x, z, size] of [
        [-16.721, 1.308, 1.258],
        [-16.734, 4.771, 1.034],
        [-18.633, 7.25, 1.464],
        [-20.36, 7.942, 1.223],
        [-20.764, -2.857, 1.421],
        [-22.386, -3.012, 1.451],
        [17.54, -11.751, 1.458],
        [18.962, -12.511, 1.436],
        [20.174, -12.102, 1.666],
        [20.967, -9.774, 0.833],
        [21.456, 6.771, 1.139],
        [21.557, 7.798, 1.406],
    ]) {
        windRushes(scene, x, z, size);
    }
    portMinnows(scene, island);
}

function windShrub(scene, x, z, size) {
    harborModel(scene, 'valley_shrub', 0, {}, [x, 0.446, z, size, size, size, 0, x]);
}

function windOrchard(scene, x, z, span) {
    const id = ['wind_blossom', 'valley_orchard', 'valley_orchard', 'wind_bare'][scene.season];
    const colors = scene.season === 1 ? {apple: '#a1c941'} : {};
    harborModel(scene, id, 0, colors, [x, .445, z, span, span, span, 0, .413 + portNoise(x, z)]);
}

function windTrees(scene, island, layout) {
    const trees = [
        [-12.487, -15.421, 1.461],
        [-12.365, -17.138, 1.693],
        [-11.183, -13.716, 1.46],
        [11.276, -14.455, 1.568],
        [11.855, -16.554, 1.731],
        [12.706, -15.726, 1.492],
        [15.075, -13.292, 1.549],
        [16.015, -9.293, 1.337],
        [-20.816, -5.909, 1.476],
        [-19.483, -3.372, 1.55],
        [-16.82, 8.807, 1.312],
    ];
    const shrubs = [
        [-19.196, -8.318, 1.075],
        [-16.142, -5.853, 0.943],
        [-15.579, -4.443, 1.205],
        [-10.267, -6.371, 0.889],
        [-6.997, -17.558, 1.071],
        [14.849, -10.778, 0.832],
        [14.372, -8.649, 0.728],
        [5.958, 16.986, 0.86],
        [-15.839, 10.293, 1.081],
        [-9.057, 10.974, 0.916],
    ];
    function available(x, z) {
        return (
            windFree(island, x, z, true) &&
            windCoast(x, z, true) < 0.398 &&
            valleyDepth(x, z, 1, layout) < -0.94 &&
            waterDepth(x, z) < -0.621 &&
            !layout.pieces.some(
                piece =>
                    Math.hypot(piece.x - x, piece.z - z) < PortLayout.catalog[piece.kind].radius * piece.size + 0.601,
            )
        );
    }
    for (const [x, z, size] of trees) {
        if (available(x, z)) {
            const id = scene.season === 3 ? 'valley_spruce' : 'valley_poplar';
            harborModel(scene, id, 0, {}, [x, 0.445, z, size, size, size, 0, x]);
            scene.shade(x, z, size * 1.447, size);
        }
    }
    for (const [x, z, size] of [[-17.45, -4.09, 1.42], [-18.9, -7.21, 1.37], [17.66, -7.83, 1.54]]) {
        if (available(x, z)) {
            windOrchard(scene, x, z, size);
            scene.shade(x, z, 2.17 * size, size * 1.77);
        }
    }
    for (const [x, z, size] of shrubs) {
        if (available(x, z)) {
            windShrub(scene, x, z, size);
            scene.shade(x, z, size * 2.169, size * 1.998);
        }
    }
}

function windDaisies(scene, island, layout) {
    for (let patch = 0; patch < 349; patch++) {
        const x = portNoise(patch, 223) * 39.4 - 19.775;
        const z = portNoise(patch, 56) * 34.908 - 17.43;
        if (
            !windFree(island, x, z) ||
            windCoast(x, z, true) > 0.336 ||
            valleyDepth(x, z, 1, layout) > -0.22 ||
            waterDepth(x, z) > -0.671
        ) {
            continue;
        }
        if (Math.sin(x * 1.17 + z * 0.419) + Math.cos(z * 1.827 - x * 0.957) < 0.247) {
            continue;
        }
        for (const leaf of [-1, 0, 1]) {
            const size = 0.113 + 0.029 * Math.sin(x * 44 + leaf);
            const east = x + leaf * 0.214;
            const south = z + 0.179 * Math.cos(leaf * 5 + x);
            if (patch % 3 === 0) {
                harborModel(scene, 'valley_daisy', 0, {}, [east, 0.456, south, size, size, size, 0, east]);
            } else {
                harborModel(scene, 'valley_clover', 0, {}, [east, 0.447, south, size, size, size, 0, south]);
            }
        }
    }
}
