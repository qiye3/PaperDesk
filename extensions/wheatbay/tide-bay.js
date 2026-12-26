// 经营格外用几段相接的圆弧勾出北湾和南滩。南侧把收藏原有的航道留在水中。
function tideCoast(x, z, grass) {
    const square = Math.max(Math.abs(x), Math.abs(z)) - IslandFarm.side / 2;
    if (square <= 0) return 0;
    const cape = Math.hypot((x + 14.81) * 0.82, (z + 15.13) * 0.81) - 6.07;
    const cove = Math.hypot((x - 5.35) * 0.277, z + 22.56) - 1.302;
    const bank = Math.hypot((x - 16.17) * 0.87, (z + 17.78) * 0.75) - 4.13;
    const west = Math.hypot(x + 16.21, (z - 1.69) * 0.347) - 5.61;
    const stream = Math.hypot(x - 16.22, (z + 0.879) * 0.426) - 6.587;
    const beach = Math.hypot((x + 1.59) * 0.546, z - 11.75) - 7.528;
    const sill = square - 0.616 - 0.49 * Math.cos(0.33 * x - 0.52 * z);
    const bend = Math.sin(x * 0.73 - z * 0.29) + 0.51 * Math.cos(z * 1.03 + x * 0.61);
    const junction = Math.hypot(x + 7.91, (z + 18.38) * 1.241) - 3.59;
    const shoulder = Math.hypot((x + 15.38) * 0.86, (z - 13.21) * 1.08) - 4.456;
    const fringe = Math.min(cape, cove, bank, west, stream, beach, sill, junction, shoulder) + 0.292 * bend;
    const sand = 0.32 + 1.21 * Math.min(1, Math.max(0, (z - 11) / 5));
    return Math.max(0, Math.min(square, fringe + (grass ? sand : 0)));
}

let tideMoss;
let tideHeather;
function tideMeadow(color, x, z) {
    tideMoss ??= new THREE.Color('#b0d851');
    tideHeather ??= new THREE.Color('#75bb77');
    const shade = Math.cos(z * 0.487 + x * 0.128) * Math.sin(0.58 * x + Math.sin(0.49 * z));
    const edge = Math.min(1, Math.hypot(x, z) / 17);
    color.lerp(tideMoss, 0.791 + 0.14 * shade);
    color.lerp(tideHeather, 0.29 * edge * edge + 0.101 * shade);
    color.multiplyScalar(0.99 + 0.051 * Math.cos(x * 2.3 + Math.sin(z * 2.1)));
}
function tideLight(scene, hour) {
    const {sun, ambient, skyFill, night, sunset} = scene;
    sun.position.z = night ? 13 : 17;
    skyFill.color.set('#b59cf0');
    skyFill.intensity = night ? 0.8 : 0.64;
    ambient.groundColor.set('#8471b3');
    if (night) {
        ambient.color.set('#94acfb');
        ambient.intensity = 1.39;
        sun.color.set('#b4e1ff');
        sun.intensity = 1.35;
    } else {
        ambient.intensity = 1.62;
        ambient.color.set(sunset ? '#b2aaed' : '#cee7ff');
        sun.color.set(sunset ? '#ffbf9a' : '#fff8ee');
        sun.intensity = sunset ? 2.09 : 2.42;
    }
    scene.updateDials?.(hour);
}

function tideWater(water, night, sunset) {
    const {light, deep, foam} = water.uniforms;
    deep.value.set(night ? '#25436d' : sunset ? '#627eb5' : '#569fd9');
    light.value.set(night ? '#198eae' : sunset ? '#62c3ca' : '#69dfe0');
    foam.value.set(night ? '#9ef8fe' : sunset ? '#ffe7ce' : '#f4fffe');
    water.uniforms.glimmer = {value: night || sunset ? 0.42 : 1};
    water.fragmentShader = `
        uniform sampler2D coast;
        uniform vec2 lantern, beacon;
        uniform vec3 light, deep, foam;
        uniform float time,glimmer;
        varying vec2 p;
        // 求最近两片波纹的间距，交界处形成弯曲的亮纹。浅滩图案比远海清晰。
        float cells(vec2 field, float phase) {
            vec2 c=floor(field);
            vec2 f=fract(field);
            float first=4.,second=4.;
            for(int i=-1;i<=1;i++) {
                for(int j=-1;j<=1;j++) {
                    vec2 offset=vec2(float(i),float(j));
                    vec2 point=fract((c+offset)*mat2(.6317,.9913,.1275,.7674));
                    vec2 s=offset+.5+.33*sin(phase+6.283*point)-f;
                    float d=dot(s,s);
                    second=min(second,max(first,d));
                    first=min(first,d);
                }
            }
            return second-first;
        }
        void main() {
            float t=time*.575;
            float depth=texture2D(coast,p/64.+.5).r;
            float ripple=sin(.72*p.x+1.24*p.y+t+sin(p.y*.96-t*.8));
            float wave=cos(p.y*5.16+sin(p.x*1.8-t)*1.05-t*1.4);
            float fine=sin(12.46*p.y+p.x*.87+2.17*wave+cos(2.6*p.x+t)+t*2.+cos(p.x*5.-p.y+t));
            float shimmer=.5+.5*cos(p.x*.93+cos(p.y*1.05-t*.48)+ripple*.6);
            float edge=depth+.013*ripple+.005*wave;
            vec3 color=mix(light,deep,.26*edge+.74*smoothstep(.168,1.195,edge));
            color+=light*(.019*wave+.035*ripple+.044*shimmer);
            float glass=smoothstep(.79,1.,fine)*smoothstep(.37,.97,wave)*shimmer;
            float gleam=1.-smoothstep(0.,9.,abs(p.x+9.4+1.24*ripple));
            color+=foam*glass*(.14+.49*gleam);
            if(depth<.87) {
                vec2 field=p*vec2(1.08,1.57)+.141*vec2(sin(3.49*p.y+t+cos(p.x*5.3)),sin(3.56*p.x+2.87*p.y-t));
                float d=cells(field,t*1.3);
                float crest=1.-smoothstep(.004,.028,abs(edge-.12-.036*cos(t*1.8+p.x*.44+p.y*.36)));
                float surf=1.-smoothstep(.023,.088,edge);
                float lace=1.-smoothstep(.005,.042+.19*surf,d);
                float caustic=(.032+.29*lace)*(1.-smoothstep(.12,.81,depth));
                color+=foam*caustic*(.56+.63*shimmer)*glimmer;
                color=mix(color,foam,.46*surf+.39*surf*lace+.62*crest*shimmer);
            }
            float pool=min(distance(p,lantern),distance(p,beacon));
            color+=vec3(.92,.49,.16)*(1.-smoothstep(.16,2.38+.07*wave,pool))*(.69+.25*fine);
            gl_FragColor=vec4(color,1.);
            #include <colorspace_fragment>
        }`;
}

function tideDefaults() {
    return [
        {kind: 'tideBridge', x: valleyRiver(4.6, 2), z: 4.6, turn: 0, size: 1.4, paint: 0},
        {kind: 'tideMoon', x: -13.88, z: -19.13, turn: 1, size: 1.58, paint: 0},
        {kind: 'tideHut', x: 15.89, z: 20.07, turn: 22, size: 1.6, paint: 0},
        {kind: 'tideShell', x: -19.78, z: 1.39, turn: 2, size: 1.59, paint: 0},
    ];
}
function tideOccupied(pieces, x, z, margin) {
    return pieces.some(piece => {
        const radius = PortLayout.catalog[piece.kind].radius;
        return Math.hypot(x - piece.x, z - piece.z) < radius * piece.size + margin;
    });
}
function tideFree(island, x, z) {
    const half = IslandFarm.side / 2;
    if (Math.max(Math.abs(x), Math.abs(z)) >= half) {
        return tideCoast(x, z, true) < 0.41 && waterDepth(x, z) < -0.61;
    }
    const cell = Math.floor(z + half) * IslandFarm.side + Math.floor(x + half);
    return !island.cells[cell] && !island.ground[cell];
}

function tideDaisy(scene, x, y, z, size) {
    for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        scene.shape(
            'rock',
            x + 0.091 * size * Math.sin(a),
            y,
            z + 0.091 * size * Math.cos(a),
            0.064 * size,
            0.047 * size,
            0.11 * size,
            '#fff8ee',
            0.36,
            a,
        );
    }
    scene.shape('rock', x, y + 0.038 * size, z, 0.072 * size, 0.061 * size, 0.072 * size, '#ffc446');
}

function tideSprig(scene, x, y, z, size, bloom = false) {
    const angle = x * 1.6 + z;
    for (let i = 0; i < 7; i++) {
        const a = angle + i * 2.4;
        const dx = Math.sin(a);
        const dz = Math.cos(a);
        const height = 0.092 + 0.082 * Math.sin(1.77 * i);
        scene.shape(
            'rock',
            x + dx * 0.137 * size,
            y + height * size,
            z + dz * 0.137 * size,
            0.09 * size,
            0.047 * size,
            0.219 * size,
            i % 3 ? '#8ec852' : '#c4db6c',
            -0.24,
            a,
        );
        if (bloom && i < 3) {
            tideDaisy(scene, x + dx * 0.142 * size, y + 0.226 * size, z + dz * 0.142 * size, 0.72 * size);
        }
    }
}

function tideFlowers(scene, x, z, size) {
    tideSprig(scene, x, 0.462, z, size, true);
}

function tideBluff(scene, x, z, width, top, depth, green) {
    const seed = portNoise(x, z);
    const color = ['#aa99bb', '#bda9c2', '#c4b0c4', '#a69cbc'];
    const type = Math.floor(3 * seed);
    scene.shape(
        'tideRock' + type,
        x,
        -0.22,
        z,
        width,
        top + 0.22,
        depth,
        color[Math.floor(4 * seed)],
        0,
        (seed - 0.5) * 0.88,
    );
    if (!green) return;
    const dx = 0.18 * width * Math.cos(type * 3);
    const r = width * 0.737;
    const frost = scene.weather === 'snow';
    scene.shape(
        'round',
        x + dx,
        top - 0.061,
        z,
        r,
        0.221,
        depth * 0.731,
        frost ? '#f0f7fe' : seed > 0.5 ? '#9dca58' : '#afd464',
    );
    for (let i = 0; i < 7; i++) {
        const a = i * 0.898;
        const k = 0.95 + 0.38 * Math.sin(a * 2.3);
        scene.shape(
            'rock',
            x + dx + r * 0.73 * Math.sin(a),
            top - 0.08,
            z + depth * 0.554 * Math.cos(a),
            0.32 * r,
            0.163 * k,
            0.37 * depth,
            frost ? '#cddfee' : seed > 0.5 ? '#9dc858' : '#b0d967',
            0.354,
            a,
        );
        if (i % 3 === 0) {
            tideSprig(scene, x + dx + r * 0.83 * Math.sin(a), top, z + depth * 0.638 * Math.cos(a), 0.666);
        }
    }
}

function tideCoastalRocks(scene, layout) {
    // 岸线控制点存放平面位置和岩顶标高。相邻岩块共享一条山脊走向，湾口自然降低。
    function ridge(points, size) {
        const curve = new THREE.CatmullRomCurve3(points.map(([x, z, h]) => new THREE.Vector3(x, h, z)));
        const count = Math.ceil(curve.getLength() / (size * 1.15));
        for (let i = 0; i <= count; i++) {
            const {x, z, y} = curve.getPointAt(i / count);
            if (
                Math.max(Math.abs(x), Math.abs(z)) < 16 + size * 0.63 ||
                tideOccupied(layout.pieces, x, z, size * 0.53) ||
                waterDepth(x, z) > 0.46
            )
                continue;
            const seed = portNoise(x, z);
            const span = size * (0.817 + 0.392 * seed);
            const top = y * (0.89 + 0.25 * seed);
            tideBluff(scene, x, z, span, top, span * 1.062, top > 0.78 && seed > 0.172);
            if (layout.flowers && top > 1 && seed > 0.731) {
                tideSprig(scene, x, top + 0.078, z, 1.26, true);
            }
        }
    }
    ridge(
        [
            [-21.07, -8.46, 0.56],
            [-21.62, -12.55, 1.59],
            [-20.73, -16.14, 2.31],
            [-19.72, -20.21, 2.97],
            [-15.66, -21.76, 2.39],
            [-10.16, -21.69, 2.11],
            [-7.36, -19.612, 1.49],
            [-6.92, -17.51, 1.38],
            [-4.39, -17.12, 0.39],
        ],
        1.47,
    );
    ridge(
        [
            [-8.03, -19.62, 1.693],
            [-5.78, -20.239, 1.016],
            [-3.483, -21.022, 0.88],
            [-0.01, -22.48, 1.47],
            [4.116, -23.3, 2.43],
            [8.667, -22.882, 3.04],
            [12.93, -21.45, 2.34],
            [17.53, -19.51, 2.573],
            [19.76, -16.56, 1.66],
            [20.53, -13.01, 0.937],
        ],
        1.87,
    );
    ridge(
        [
            [10.623, -20.148, 0.714],
            [13.53, -18.576, 1.351],
            [16.338, -17.54, 1.46],
            [17.68, -14.19, 0.883],
        ],
        1.062,
    );
    ridge(
        [
            [21.19, -13.24, 0.497],
            [22.09, -9.12, 1.556],
            [22.58, -5.51, 0.71],
            [22.61, 2.4, 1.156],
            [21.88, 6.18, 0.936],
            [20.21, 8.74, 0.45],
        ],
        0.918,
    );
    ridge(
        [
            [-20.23, -4.84, 0.381],
            [-21.22, -2.27, 1.99],
            [-21.76, 2.21, 1.49],
            [-20.667, 6.29, 1.883],
            [-18.96, 9.073, 1.11],
            [-18.87, 13.063, 0.793],
            [-17.767, 15.116, 0.427],
        ],
        1.276,
    );
    ridge(
        [
            [-19.77, 3.031, 0.461],
            [-20.36, 4.13, 0.767],
            [-19.67, 6.39, 0.916],
            [-17.27, 6.84, 0.493],
            [-16.65, 5.812, 0.36],
        ],
        0.714,
    );
    ridge(
        [
            [-20.323, 1.21, 0.412],
            [-18.64, 0.12, 0.91],
            [-16.685, 0.86, 0.586],
        ],
        0.791,
    );
    for (const [x, z, r] of [
        [-17.1, 16.276, 0.577],
        [-16.285, 16.88, 0.317],
        [-20.7, 16.993, 0.859],
        [-19.762, 17.726, 0.349],
        [-6.19, 18.19, 0.415],
        [-6.81, 18.11, 0.21],
        [8.764, -19.737, 0.73],
        [5.41, -21.84, 0.58],
        [-8.756, -18.225, 0.973],
    ]) {
        tideBluff(scene, x, z, r, 0.81 * r + 0.11, r * 0.79, false);
    }
}

function tideGroves(scene, island, layout) {
    // 月台留出完整轮廓。大树沿北湾高低错落，近岸一株与远端树冠对角呼应。
    const groves = [
        [-17.87, 11.51, 1.03, 3.76, 0.29, 0],
        [-3.71, -17.24, 0.83, 2.93, -0.21, 1],
        [11.64, -20.21, 2.36, 2.87, 0.53, 0],
        [16.82, -16.74, 1.68, 2.35, 2.94, 1],
    ];
    for (const [x, z, top, size, yaw, paint] of groves) {
        if (tideOccupied(layout.pieces, x, z, size * 0.61)) continue;
        tideBluff(scene, x, z, size * 0.873, top, size * 0.738, true);
        scene.local(x, top, z, yaw, size, () => tideVine(scene, paint));
    }
}

function tideMeadowPlants(scene, island, layout, trail) {
    const [east, south] = portHome(island);
    const clumps = [
        [east - 1.536, south + 1.339, 1.16],
        [east + 1.496, south + 1.374, 1.19],
        [-13.58, -13.61, 1.17],
        [-9.36, -15.391, 0.97],
        [-15.74, 5.844, 1.17],
        [15.723, -12.36, 1.23],
        [15.75, 6.83, 1.17],
        [13.645, 13.857, 0.857],
        [-12.344, 14.168, 0.88],
    ];
    for (const [x, z, size] of clumps) {
        for (let i = 0; i < 5; i++) {
            const u = x + 0.308 * Math.sqrt(i) * Math.sin(2.4 * i);
            const v = z + 0.208 * Math.sqrt(i) * Math.cos(2.4 * i);
            if (
                valleyDepth(u, v, 2, layout) > -0.62 ||
                !tideFree(island, u, v) ||
                tideOccupied(layout.pieces, u, v, 0.16)
            )
                continue;
            tideSprig(scene, u, 0.46, v, size * (1 - i * 0.083), i % 2 === 0);
        }
    }
    // 将现成的花树树冠低植成绣球色花丛，沿前滩、台阶和螺屋方向分组。
    const banks = [
        [-13.97, 13.91, 1.72, 0.27],
        [-10.84, 15.16, 1.23, -0.39],
        [-3.51, 17.14, 1.01, 0.12],
        [-16.63, -14.38, 1.19, -0.48],
        [-8.51, -15.42, 0.79, 0.11],
        [14.87, 14.17, 1.43, -0.64],
        [11.77, 15.21, 0.89, 0.06],
        [15.24, -12.79, 0.87, 0.19],
    ];
    for (const [x, z, size, yaw] of banks) {
        for (const [dx, dz, scale] of [
            [0, 0, 1],
            [-0.79, 0.24, 0.69],
            [0.8, 0.37, 0.78],
        ]) {
            const u = x + size * (dx * Math.cos(yaw) - dz * Math.sin(yaw));
            const v = z + size * (dx * Math.sin(yaw) + dz * Math.cos(yaw));
            const radius = size * scale;
            if (
                valleyDepth(u, v, 2, layout) > -0.62 ||
                !tideFree(island, u, v) ||
                tideOccupied(layout.pieces, u, v, radius * 0.73)
            )
                continue;
            if (Math.max(Math.abs(u), Math.abs(v)) < 16 && !treeSite(island, u, v)) continue;
            scene.local(u, -radius * 0.874, v, yaw + dx, 1, () => tideFlowerTree(scene, 0, 0, radius));
            tideSprig(scene, u, 0.46, v + 0.29 * radius, radius * 2.13);
            scene.shade(u, v, radius * 1.94, radius * 1.56);
        }
    }
    for (const [x, z, size] of [
        [-12.96, 12.51, 1.21],
        [-9.48, 15.72, 0.78],
        [12.35, 14.53, 0.95],
    ]) {
        if (
            valleyDepth(x, z, 2, layout) < -0.53 &&
            treeSite(island, x, z) &&
            tideFree(island, x, z) &&
            !tideOccupied(layout.pieces, x, z, 0.41)
        ) {
            tideLupines(scene, x, z, size);
        }
    }
    for (let i = 0; i < 39; i++) {
        const x = portNoise(i, 341) * 32 - 16;
        const z = portNoise(i, 371) * 32 - 16;
        if (valleyDepth(x, z, 2, layout) > -0.39 || !tideFree(island, x, z) || tideOccupied(layout.pieces, x, z, 0.16))
            continue;
        if (trail.some(point => (point.x - x) ** 2 + (point.z - z) ** 2 < 0.78)) continue;
        for (let n = 0; n < 3; n++) {
            tideSprig(
                scene,
                x + 0.25 * Math.sin(2 * n),
                0.454,
                z + 0.19 * Math.cos(2 * n),
                0.38 + 0.2 * Math.sin(i + n),
            );
        }
    }
}

function tidePaths(scene, island) {
    const [x, z] = portHome(island);
    const points = [
        [x, z + 1.916],
        [x + 1.541, z + 3.386],
        [3.89, 5.19],
        [3.41, 8.83],
        [7.63, 12.218],
        [8.98, 16.33],
    ];
    const path = new THREE.CatmullRomCurve3(points.map(([east, south]) => new THREE.Vector3(east, 0, south)));
    const count = Math.ceil(path.getLength() / 1.015);
    const trail = [];
    for (let i = 0; i <= count; i++) {
        const point = path.getPointAt(i / count);
        if (!tideFree(island, point.x, point.z)) continue;
        trail.push(point);
        const r = 0.437 + 0.072 * Math.sin(4.16 * i);
        scene.shape('tideRock1', point.x, 0.407, point.z, r, 0.133, 0.388, i % 3 ? '#ebcdb6' : '#e0bba4', 0, i * 0.267);
        if (i % 3 === 2) {
            scene.shape('tideRock2', point.x + 0.453, 0.413, point.z - 0.354, 0.145, 0.116, 0.119, '#efd8bf');
        }
    }
    return trail;
}

function tideBoardwalk(scene, island, layout) {
    const huts = layout.pieces.filter(
        piece => piece.kind === 'tideHut' && piece.x > 10 && piece.z > 15 && !portConflict(island, piece, scene.region),
    );
    for (const {x, z, size} of huts) {
        const end = x - size * 1.296;
        const rise = size * 0.81;
        const route = new THREE.CatmullRomCurve3([
            new THREE.Vector3(8.977, 0.502, 16.589),
            new THREE.Vector3(9.247, 0.674, 18.216),
            new THREE.Vector3(10.906, rise * 0.814, z + 0.056),
            new THREE.Vector3(end, rise, z),
        ]);
        const span = route.getLength();
        const count = Math.round(span / 0.257);
        const lines = [];
        for (let i = 0; i <= count; i++) {
            const p = route.getPointAt(i / count);
            const dir = route.getTangentAt(i / count);
            const yaw = Math.atan2(dir.x, dir.z);
            scene.box(
                p.x,
                p.y - 0.069,
                p.z,
                1.316,
                0.139,
                span / count + 0.033,
                i % 3 ? '#d9a06e' : '#e1b58b',
                -dir.y,
                yaw,
            );
            if ((i % 5 !== 0 && i !== count) || count - i === 1) continue;
            for (const [index, side] of [-1, 1].entries()) {
                const east = p.x + side * 0.596 * Math.cos(yaw);
                const south = p.z - side * 0.596 * Math.sin(yaw);
                scene.pole(east, p.y * 0.5 + 0.132, south, 0.075, p.y + 0.686, '#996342');
                scene.pole(east, p.y + 0.479, south, 0.091, 0.057, '#edbb7e');
                const endpoint = [east, p.y + 0.385, south];
                if (lines[index]) tideCord(scene, lines[index], endpoint, 0.119, 0.022);
                lines[index] = endpoint;
                if (side === -1 && (i === 0 || i === count)) {
                    scene.pole(east, p.y + 0.847, south, 0.033, 0.79, '#a9724d');
                    tideLamp(scene, east, p.y + 1.151, south, 1.051);
                    scene.reflections.push({x: east, z: south, size: 1});
                }
            }
        }
        scene.reflections.push({x, z: z + size, size});
    }
}

function tideJellyfish(scene, island) {
    const lights = (island.lights || []).map((_, index) => lampPoint(index));
    const pod = [
        [-6.19, 23.69, 0.96],
        [0.24, 23.81, 1.14],
        [-23.58, 16.33, 1.13],
    ].filter(([x, z]) => !lights.some(([east, south]) => Math.hypot(x - east, z - south) < 1.83));
    const bells = scene.portGroup(() => {
        for (const [x, z, size] of pod) {
            scene.local(x, 0, z, x, size, () => {
                scene.shape('tideBell', 0, 0.59, 0, 0.437, 0.271, 0.434, '#c4aae9', 0, 0, 0, true);
                scene.shape('tideRing', 0, 0.591, 0, 0.429, 0.435, 0.272, '#aeecfd', Math.PI / 2, 0, 0, true);
                scene.shape('rock', -0.062, 0.798, 0.051, 0.19, 0.081, 0.207, '#acd9ff', 0, 0, 0, true);
                for (let trail = 0; trail < 7; trail++) {
                    const angle = (2 * Math.PI * trail) / 7;
                    const reach = 0.245 + 0.09 * Math.cos(angle * 3);
                    scene.shape(
                        'tube',
                        reach * Math.cos(angle),
                        0.346,
                        reach * Math.sin(angle),
                        0.023,
                        0.515,
                        0.023,
                        trail % 2 ? '#e9aeff' : '#ace2ff',
                        0.17,
                        angle,
                        0.154,
                        true,
                    );
                }
            });
        }
    });
    tideJellyMotion(scene, bells, pod.length);
}

function tideJellyMotion(scene, bells, count) {
    const motions = bells.children.map(mesh => {
        const base = mesh.instanceMatrix.array.slice();
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.castShadow = false;
        if (mesh.geometry === scene.geos.tideBell) {
            mesh.material = scene.lit.clone();
            mesh.material.transparent = true;
            mesh.material.opacity = 0.7;
            mesh.material.depthWrite = false;
        }
        return {mesh, base};
    });
    scene.clock.push(seconds => {
        for (const {mesh, base} of motions) {
            const coords = mesh.instanceMatrix.array;
            const perBell = mesh.count / count;
            for (let index = 0; index < mesh.count; index++) {
                // 列主序实例矩阵的最后一列保存位置，前三列的 X、Z 分量控制伞缘伸缩。
                const basis = index * 16;
                const offset = basis + 12;
                const phase = Math.floor(index / perBell) * 2.39;
                const pulse = Math.sin(phase + seconds * 1.51);
                const drift = 0.477 * Math.sin(phase + seconds * 0.45);
                coords[offset] = base[offset] + drift;
                const spread = 1 + 0.099 * pulse;
                for (let axis = 0; axis < 3; axis++) {
                    const component = basis + 4 * axis;
                    coords[component] = base[component] * spread;
                    coords[component + 2] = base[component + 2] * spread;
                }
                coords[offset + 1] = base[offset + 1] + 0.131 * pulse;
                coords[offset + 2] = base[offset + 2] + 0.363 * Math.cos(phase + seconds * 0.62);
            }
            mesh.instanceMatrix.needsUpdate = true;
        }
    });
}

// 松叶逐层散开，落雪只覆在枝梢。普通花树比崖间紫藤低，避免遮挡住家正门。
function tidePine(scene, x, z, size) {
    const snow = scene.weather === 'snow';
    scene.local(x, 0.445, z, 0, size, () => {
        scene.pole(0, 0.511, 0, 0.101, 1.022, '#966343');
        for (let tier = 0; tier < 4; tier++) {
            const h = 0.579 + tier * 0.337;
            const radius = 0.612 - 0.101 * tier;
            const color = ['#408477', '#478e77', '#499e85', '#68b996'][tier];
            for (let i = 0; i < 9; i++) {
                const a = (i * Math.PI * 2) / 9 + tier;
                scene.shape(
                    'round',
                    Math.sin(a) * radius * 0.49,
                    h,
                    Math.cos(a) * radius * 0.49,
                    radius * 0.32,
                    0.126,
                    radius * 0.735,
                    snow && tier > 1 ? '#dfedff' : color,
                    0.69,
                    a,
                );
            }
        }
        scene.shape('round', 0, 1.737, 0, 0.133, 0.291, 0.133, snow ? '#ebf7ff' : '#6dbe8c');
        tideSprig(scene, 0.188, 0.01, 0.126, 0.78);
    });
}

function tideFlowerTree(scene, x, z, size) {
    const hue = scene.weather === 'snow' ? '#eaf8ff' : ['#efb9ea', '#bd9beb', '#ec997d', '#beb8ed'][scene.season];
    scene.local(x, 0.445, z, 0, size, () => {
        scene.shape('tideTrunk', 0, 0, 0, 0.701, 0.66, 0.74, '#9c6747');
        scene.shape('tideFork', 0, 0, 0, 0.66, 0.677, 0.76, '#b77e5d');
        for (let i = 0; i < 6; i++) {
            const r = 0.214 * Math.sqrt(i);
            const east = r * Math.sin(i * 2.4);
            const south = r * Math.cos(i * 2.4);
            const top = 1.443 - 0.166 * r - 0.64 * r * r;
            scene.shape('round', east, top, south, 0.326, 0.281, 0.306, hue);
            for (let j = 0; j < 7; j++) {
                const a = j * 2.4 + i;
                const k = 0.104 * Math.sqrt(j);
                scene.shape(
                    'rock',
                    east + k * Math.sin(a),
                    top + 0.261 - 0.88 * k,
                    south + k * Math.cos(a),
                    0.142,
                    0.168,
                    0.161,
                    j === 4 ? '#f8d5ea' : hue,
                    0.536,
                    a,
                );
            }
        }
        tideSprig(scene, -0.241, 0.027, 0.027, 1.13);
    });
}

function tideLupines(scene, x, z, size) {
    const colors = scene.weather === 'snow' ? ['#ace3fd', '#e3efff'] : ['#b597ef', '#f1c2ff'];
    scene.local(x, 0.451, z, 0, size, () => {
        for (let i = 0; i < 7; i++) {
            const a = i * 2.4;
            const east = 0.239 * Math.sqrt(i) * Math.sin(a);
            const south = 0.149 * Math.sqrt(i) * Math.cos(a);
            const h = 0.55 + 0.37 * portNoise(i, x);
            scene.pole(east, h * 0.5, south, 0.019, h, '#5c9959');
            tideSprig(scene, east, 0.022, south, 0.953);
            for (let bud = 0; bud < 7; bud++) {
                const r = 0.092 - 0.0061 * bud;
                const t = bud * 2.4;
                scene.shape(
                    'rock',
                    east + r * 0.52 * Math.sin(t),
                    h * (0.48 + bud * 0.084),
                    south + r * 0.53 * Math.cos(t),
                    r,
                    0.104,
                    r,
                    colors[(i + bud) % 2],
                    -0.442,
                    t,
                    0,
                    scene.night && bud === 6,
                );
            }
        }
    });
}

function tideLandscape(scene, island, layout, state) {
    scene.canopy = (x, z, size) => tideFlowerTree(scene, x, z, size);
    scene.pine = (x, z, size) => tidePine(scene, x, z, size);
    scene.flowers = (x, z, size) => tideFlowers(scene, x, z, size);
    if (layout.shore) tideCoastalRocks(scene, layout);
    if (layout.groves) tideGroves(scene, island, layout);
    const trail = layout.lane ? tidePaths(scene, island) : [];
    if (layout.lane) {
        tideBoardwalk(scene, island, layout);
    }
    if (layout.flowers) tideMeadowPlants(scene, island, layout, trail);
    if (layout.gulls && !state.survey) tideJellyfish(scene, island);
    for (const [number, cell] of Object.entries(island.cells)) {
        if (cell.type !== 'path') {
            const [x, z] = farmPoint(Number(number));
            scene.shade(x, z, 1.79, 1.41);
        }
    }
}
