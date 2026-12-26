let terrain;
const islandTerrains = [];
let islandSeconds = 0;
function model(view, island = null) {
    const T = THREE,
        world = new T.Scene(),
        cam = new T.OrthographicCamera(-10, 10, 8, -8, 0.1, 130);
    const gl = (sharedGL ??= new T.WebGLRenderer({
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: false,
    }));
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = island ? T.PCFShadowMap : T.PCFSoftShadowMap;
    const pixelRatio = Math.min(devicePixelRatio, 1.65);
    if (gl.getPixelRatio() !== pixelRatio) {
        gl.setPixelRatio(pixelRatio);
    }
    if (gl.domElement.parentNode !== view) {
        view.prepend(gl.domElement);
    }
    const port = Boolean(island);
    const theme = port && islandTheme(island.current);
    const month = island ? PaperdeskTime.parts(farmNow()).month : new Date(farmNow()).getMonth();
    const season = island?.season ?? Math.floor(((month + 10) % 12) / 3);
    const snowy = island?.weather === 'snow';
    const night = sky === 'night',
        sunset = sky === 'gold' || sky === 'dawn' || sky === 'dusk';
    const color = (c) => new T.Color(c),
        pi = Math.PI;
    world.background = color(night ? 0x152e57 : sunset ? 0xf5b993 : 0xa1deda);
    world.fog = new T.FogExp2(world.background, island ? 0.00051 : 0.014);
    const sun = new T.DirectionalLight(
        night ? 0xb5ddff : sunset ? 0xffc58c : 0xffefd9,
        night ? 1.48 : sunset ? 3.0 : 2.28,
    );
    const ambient = new T.HemisphereLight(
        night ? 0xd4dcff : sunset ? 0xffdfd6 : 0xfff7ec,
        night ? 0x785484 : sunset ? 0xb27778 : 0xa7c2c4,
        night ? 1.52 : sunset ? 1.54 : 1.57,
    );
    sun.position.set(sunset ? -12 : -7, sunset ? 7 : 14, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    Object.assign(sun.shadow.camera, {left: -11, right: 11, top: 11, bottom: -11, near: 0.5, far: 43});
    if (island) {
        sun.position.multiplyScalar(2);
        Object.assign(sun.shadow.camera, {left: -24, right: 24, top: 24, bottom: -24, far: 70});
    }
    if (!island && deckVisible()) {
        Object.assign(sun.shadow.camera, {left: -14, right: 14, top: 14, bottom: -14});
    }
    if (port) {
        sun.shadow.mapSize.set(3072,3072);
        sun.shadow.radius = 2.35;
        Object.assign(sun.shadow.camera, {left: -28, right: 28, top: 28, bottom: -28, far: 82});
    }
    sun.shadow.normalBias = 0.018;
    sun.shadow.bias = island ? -0.00016 : -0.0003;
    world.add(ambient, sun);
    const skyFill = new T.DirectionalLight(night ? 0x7099ef : 0xfff8de, night ? 0.38 : 0.46);
    skyFill.position.set(6, 6, -9);
    world.add(skyFill);
    let seed = 98343;
    function rnd() {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        return seed / 4294967296;
    }
    const chooseOne = (list) => list[Math.floor(rnd() * list.length)];
    const geos = {
        box: port ? beveledBlock() : new T.BoxGeometry(),
        rock: port ? new T.IcosahedronGeometry(1,1) : new T.DodecahedronGeometry(1,0),
        round: new T.IcosahedronGeometry(1, port ? 2 : 1),
        tube: new T.CylinderGeometry(1, 1, 1, port ? 18 : 12),
        cone: new T.CylinderGeometry(0.01, 1, 1, 9),
        pot: new T.CylinderGeometry(0.75, 1, 1, 12),
        tri: new T.CylinderGeometry(1, 1, 1, 3),
    };
    if (port) {
        loadHarborGeometry(geos);
        Object.assign(geos,portCliffGeometries());
        if (typeof tideGeometries==='function') Object.assign(geos,tideGeometries());
        if (typeof reefGeometries==='function') Object.assign(geos,reefGeometries());
        geos.gable = gableGeometry();
        geos.cupola = new T.CylinderGeometry(.18,1,1,8);
        geos.slate = new T.CylinderGeometry(.42,1,1,4).rotateY(Math.PI/4);
        geos.trim = new T.TorusGeometry(1,.109,7,26);
        geos.boulder = new T.IcosahedronGeometry(1);
        geos.bell = new T.CylinderGeometry(0.32, 1, 1, 9);
    }
    const mat = new T.MeshStandardMaterial({roughness: port ? .76:1, flatShading: !port}),
        lit = new T.MeshBasicMaterial();
    if(port) islandFinish(mat);
    let groups = new Map();
    const clock = [],
        targets = [];
    let frame = new T.Matrix4(),
        tag = -1;
    const vector = (x, y, z) => new T.Vector3(x, y, z);
    const matrix = (x, y, z, rx, ry, rz, w, h, d) =>
        new T.Matrix4().compose(
            vector(x, y, z),
            new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')),
            vector(w, h, d),
        );
    function local(x, y, z, rot, s, fn) {
        const prior = frame;
        frame = frame.clone().multiply(matrix(x, y, z, 0, rot, 0, s, s, s));
        fn();
        frame = prior;
    }
    function shape(type, x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0, bright = false) {
        const k = type + (bright ? '!' : '');
        if (!groups.has(k)) {
            groups.set(k, []);
        }
        groups.get(k).push([frame.clone().multiply(matrix(x, y, z, rx, ry, rz, w, h, d)), color(c), tag]);
    }
    const box = (...args) => shape('box', ...args);
    const orb = (x, y, z, r, c) => shape('rock', x, y, z, r, r, r, c, 0, rnd() * 6);
    const pole = (x, y, z, r, h, c) => shape('tube', x, y, z, r, h, r, c);
    const roof = '#d45936',
        dark = '#364750',
        wood = '#945b34',
        cedar = '#bc8045',
        ivory = '#fff2cf',
        lime = '#ffd36c',
        glass = night ? '#ffd67c' : '#32647a';
    const lights = night || sunset ? islandLights(world, night) : null;
    function glow(x, y, z, r) {
        lights?.add(vector(x, y, z).applyMatrix4(frame), r);
    }
    function moving(type, x, y, z, w, h, d, c, bright = false) {
        const m = new T.Mesh(geos[type], (bright ? lit : mat).clone());
        m.material.color.set(c);
        m.castShadow = !bright;
        m.receiveShadow = !bright;
        m.position.set(x, y, z);
        m.scale.set(w, h, d);
        world.add(m);
        return m;
    }
    const fieldLayer = new T.Group();
    const plotMeshes = new Map();
    // 作物变多时才扩充实例缓冲，保持未变化的岛景、相机和动画时间不动。
    function portGroup(draw) {
        const parent = new T.Group();
        const previous = groups;
        const prior = frame;
        frame = new T.Matrix4();
        groups = new Map();
        draw();
        const parts = groups;
        groups = previous;
        finish(parent, parts);
        world.add(parent);
        frame = prior;
        return parent;
    }
    function fieldMesh(key, capacity) {
        let mesh = plotMeshes.get(key);
        if (!mesh || mesh.instanceMatrix.count < capacity) {
            if (mesh) {
                fieldLayer.remove(mesh);
                mesh.dispose();
            }
            const limit = 2 ** Math.ceil(Math.log2(capacity));
            mesh = new T.InstancedMesh(geos[key.replace('!', '')], key.endsWith('!') ? lit : mat, limit);
            mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            fieldLayer.add(mesh);
            plotMeshes.set(key, mesh);
        }
        mesh.count = capacity;
        mesh.visible = true;
        mesh.boundingSphere = null;
        return mesh;
    }
    function finish(layer = world, batches = groups) {
        for (const [k, list] of batches) {
            const m = layer === fieldLayer ? fieldMesh(k, list.length) :
                new T.InstancedMesh(geos[k.replace('!', '')], k.endsWith('!') ? lit : mat, list.length);
            list.forEach(([tr, c], i) => {
                m.setMatrixAt(i, tr);
                m.setColorAt(i, c);
            });
            m.castShadow = m.material === mat;
            m.receiveShadow = true;
            if (layer === fieldLayer) {
                m.instanceMatrix.needsUpdate = true;
                m.instanceColor.needsUpdate = true;
            }
            if (!island && layer !== gardenLayer && list.some((l) => l[2] >= 0)) {
                m.userData.ids = list.map((l) => l[2]);
                targets.push(m);
            }
            if (layer !== fieldLayer) {
                layer.add(m);
            }
        }
        if (batches === groups) {
            groups.clear();
            lights?.flush(layer);
        }
    }
    // 一起运动的零件只在建模时排好位置，每帧只转动风轮或船体。
    function rigidParts(parent, destination = -1) {
        const batches = new Map();
        function add(type, x, y, z, w, h, d, tint, tilt = 0, pivot) {
            const pose = matrix(x, y, z, 0, 0, tilt, w, h, d);
            if (pivot) {
                pose.premultiply(pivot);
            }
            if (!batches.has(type)) {
                batches.set(type, []);
            }
            batches.get(type).push([pose, color(tint), destination]);
        }
        return {add, build: () => finish(parent, batches)};
    }
    // Smoothed signed coast field, with shallows shaded by distance from the beach.
    // 海岸距离场与地形固定，保留静态网格以减少每次操作的计算量。
    function createTerrain() {
        const groundColor = port && seasonMeadow(island.current, season, snowy);
        const field = (x, z, grass = false) => {
            if (island) {
                const bank = waterDepth(x, z) + (grass ? 1.03 : 0.6);
                const shore = theme.coast(x,z,grass);
                return Math.max(shore, bank);
            }
            let best = 10;
            const u = x + 7.5,
                v = z + 5.5;
            for (let j = Math.max(0, Math.floor(v) - 2); j <= Math.min(11, Math.ceil(v) + 2); j++) {
                for (let i = Math.max(0, Math.floor(u) - 2); i <= Math.min(15, Math.ceil(u) + 2); i++) {
                    const g = tile(j * 16 + i);
                    if (g === '.' || (grass && g === 's')) {
                        continue;
                    }
                    const dx = Math.abs(i - u),
                        dz = Math.abs(j - v);
                    best = Math.min(best, Math.pow(dx ** 4 + dz ** 4, 0.25));
                }
            }
            return best + 0.032 * Math.sin(x * 5 + z * 2) + 0.027 * Math.sin(z * 8 - x);
        };
        const floor = island ? new T.PlaneGeometry(56, 50, 304, 272) : new T.PlaneGeometry(22, 22, 198, 198);
        floor.rotateX(-pi / 2);
        const points = floor.attributes.position,
            clamp = (t) => Math.max(0, Math.min(1, t)),
            rgb = [];
        const herbs = island ? 0x94bc65 : 0xa7c66d;
        for (let i = 0; i < points.count; i++) {
            const x = points.getX(i),
                z = points.getZ(i),
                u = field(x, z),
                v = field(x, z, true);
            const h =
                0.21 +
                0.235 * clamp((0.72 - v) * 6) -
                0.62 * clamp((u - 0.51) * 4) +
                (island ? 0.002 : 0.009) * Math.sin(x * 9 - z * 7);
            points.setY(i, h);
            const c = color(port ? theme.sand : 0xf9d68a)
                .lerp(color(herbs), clamp((0.62 - v) * 16))
                .multiplyScalar(0.96 + 0.05 * Math.cos(x * 2.7 + z * 2) + rnd() * 0.055);
            if (island && v < 0.62) {
                c.multiplyScalar(0.96 + 0.055 * Math.sin(x * 0.57 - z * 0.23) + 0.04 * Math.cos(z * 0.86 + x * 0.38));
            }
            if (port && v < 0.62) {
                theme.meadow(c,x,z,v);
                groundColor(c,x,z);
            }
            rgb.push(c.r, c.g, c.b);
        }
        floor.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
        floor.computeVertexNormals();
        const density = island ? 4 : 12;
        const fade = island ? 0.24 : 0.5;
        const mask = new Uint8Array(256 * 256);
        for (let i = 0; i < mask.length; i++) {
            const x = ((i % 256) - 127.5) / density;
            const z = (Math.floor(i / 256) - 127.5) / density;
            mask[i] = Math.floor(clamp((field(x, z) - 0.46) * fade) * 255);
        }
        const dist = new T.DataTexture(mask, 256, 256, T.RedFormat);
        dist.magFilter = T.LinearFilter;
        dist.minFilter = T.LinearFilter;
        dist.needsUpdate = true;
        return {floor, dist, seed};
    }
    // 每岛仅留一份地形，换季或积雪改变时重建，所有地块仍取自农场。
    if (port) {
        const cached = islandTerrains[island.current];
        if (!cached || cached.season !== season || cached.snowy !== snowy) {
            cached?.floor.dispose();
            cached?.dist.dispose();
            islandTerrains[island.current] = {...createTerrain(),season,snowy};
        }
    } else {
        terrain ??= createTerrain();
    }
    const surface = port ? islandTerrains[island.current] : terrain;
    if (island) {
        shapePonds(surface,IslandFarm.current(island),island.current,island.portLayout);
    }
    const {floor, dist} = surface;
    seed = surface.seed;
    const land = new T.Mesh(floor, new T.MeshStandardMaterial({vertexColors: true, roughness: 1}));
    if(port && island.current!==3) islandFinish(land.material,true);
    land.receiveShadow = true;
    land.castShadow = true;
    world.add(land);
    const seaSpan = island ? 480 : 110;
    const seaGeo = new T.PlaneGeometry(seaSpan, seaSpan, 1, 1);
    seaGeo.rotateX(-pi / 2);
    const water = new T.ShaderMaterial({
        uniforms: {
            time: {value: 0},
            coast: {value: dist},
            lantern: {value: new T.Vector2(100, 100)},
            beacon: {value: new T.Vector2(100, 100)},
            deep: {value: color(night ? 0x112340 : sunset ? 0x576a92 : 0x308da9)},
            light: {value: color(night ? 0x176083 : sunset ? 0xf4aa78 : 0x73e3d1)},
            foam: {value: color(night ? 0x54a0b8 : sunset ? 0xffd28e : 0xe5fff5)},
        },
        vertexShader: `
 varying vec2 p;
 void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,
        fragmentShader: `
 uniform vec2 lantern, beacon;
 uniform sampler2D coast;uniform vec3 deep,light,foam;uniform float time;varying vec2 p;
 float hash(vec2 v){return fract(sin(dot(v,vec2(31.32,9.91)))*11238.14);}
 void main(){
 float d=texture2D(coast,p*${island ? '4.' : '12.'}/256.+.5).r;
 float w=sin(p.x*2.8+p.y*2.+time)+sin(p.y*4.2-time*.7);
 float v=sin(p.y*24.+time*1.4+w*1.4+p.x*2.+sin(p.x*3.-time))*0.5+0.5;
 float patchiness=0.5+0.5*sin(2.2*p.x+cos(5.*p.y-time)+time*.45);
 float edge=d+w*.008;
 vec3 c=mix(light,deep,smoothstep(.03,.97,edge)*.74+.12+.05*w);
 c=mix(c,foam,.85*(1.-smoothstep(.073,.085,edge))+.37*(1.-smoothstep(.001,.008,abs(edge-.109-.013*sin(time)))));
 c+=foam*(.04*step(.8,v)+.78*smoothstep(.93,.99,v)*step(.8,hash(floor(p*vec2(2.,9.)))))*patchiness*(.7+.3*sin(time*2.+p.x));
 c+=foam*.135*patchiness*smoothstep(.62,.97,v)*step(.88,hash(floor(p*vec2(1.4,3.))));c=mix(c,light,.38*smoothstep(6.,16.,length(p)));
 ${island ? `
 // 河水沿南向流动，入海处逐渐过渡到外海的颜色与潮线。
 float river = (1. - smoothstep(20.6, 23., p.x)) * (1. - smoothstep(8., 11.6, p.y)) * smoothstep(-13.6, -12., p.y);
 float pond = (1. - smoothstep(1.8, 2.5, abs(p.x + 18.))) * (1. - smoothstep(3.1, 4., abs(p.y - 3.)));
 float inland = 1. - step(16., max(abs(p.x), abs(p.y)));
 float fresh = max(inland, max(pond, river * step(15., p.x)));
 float flow = sin(p.y * 11. - time * 2.25 + sin(p.x * 3.7 + time * .44) + w * .35);
 vec3 stream = mix(light, deep, .23 + .49 * smoothstep(.03,.36,d) + .05 * w);
 stream += foam * (.29 * smoothstep(.91, 1., flow) * patchiness + .48 * (1. - smoothstep(.014,.102,d)));
 c = mix(c, stream, fresh);
 // 两道水线沿海岸的距离场依次向沙滩靠拢。
 float tide = fract(d * 2.5 + time * .22 + w * .05);
 float crest = smoothstep(.65, .97, tide) * (1. - smoothstep(.97, 1., tide));
 c = mix(c, foam, (1. - fresh) * crest * (1. - smoothstep(.08, .62, d)) * (.17 + .33 * patchiness));
 ` : ''}
 float radius = min(distance(p,lantern), distance(p,beacon));
 float pool = 1. - smoothstep(.15, 2.26 + .06*w, radius);
 c += vec3(.94, .58, .13) * pool * (.62 + v*.38);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    });
    if (port) {
        theme.water(water,night,sunset);
    }
    const ocean = new T.Mesh(seaGeo, water);
    world.add(ocean);
    function pine(x, z, k) {
        const c = chooseOne(['#287e62', '#236c5b', '#388363', '#4b9861']);
        pole(x, 0.45 + 0.32 * k, z, 0.055 * k, 0.68 * k, wood);
        for (let j = 0; j < 3; j++) {
            const r = k * (0.41 - j * 0.075);
            shape(
                'cone',
                x,
                0.45 + k * (0.62 + j * 0.32),
                z,
                r,
                k * 0.87,
                r,
                j === 2 ? '#60a35b' : c,
                0,
                rnd(),
            );
        }
    }
    function fruit(x, z, k) {
        pole(x, 0.45 + 0.3 * k, z, 0.065 * k, 0.6 * k, wood);
        for (const [dx, h, dz, r] of [
            [0, 0.92, 0, 0.44],
            [0.23, 0.71, 0.1, 0.31],
            [-0.25, 0.69, 0.1, 0.34],
            [0.01, 0.68, -0.23, 0.34],
        ]) {
            orb(x + dx * k, 0.45 + h * k, z + dz * k, r * k, chooseOne(['#74a738', '#8cb638', '#628f39']));
        }
        for (let j = 0; j < 6; j++) {
            const angle = j * 2.4;
            orb(
                x + 0.42 * k * Math.sin(angle),
                0.45 + k * (0.88 + rnd() * 0.2),
                z + 0.4 * k * Math.cos(angle),
                0.055 * k,
                j % 2 ? '#f57931' : '#ffb631',
            );
        }
    }
    function flowers(x, z, r) {
        for (let j = 0; j < 13; j++) {
            const u = x + (rnd() - 0.5) * r,
                v = z + (rnd() - 0.5) * r;
            orb(u, 0.52, v, 0.12, '#4d932e');
            orb(u, 0.63 + rnd() * 0.04, v, 0.065, chooseOne(['#fff6cf', '#f85f4c', '#ffbe26', '#ed7f9b']));
        }
    }
    function fence(x, z, rot, length) {
        local(x, 0.44, z, rot, 1, () => {
            for (let i = 0; i <= length * 4; i++) {
                box(-length / 2 + i * 0.25, 0.14, 0, 0.059, 0.29, 0.062, ivory);
            }
            for (const h of [0.09, 0.22]) {
                box(0, h, 0, length, 0.047, 0.04, '#e5c58c');
            }
        });
    }
    function house(x, z, r, tint, k = 1, fancy = true) {
        local(x, 0.45, z, r, k, () => {
            box(0, 0.36, 0, 1.04, 0.72, 0.84, ivory);
            box(0, 0.06, 0, 1.09, 0.12, 0.9, '#bda788');
            for (const sign of [-1, 1]) {
                box(sign * 0.29, 0.915, 0, 0.795, 0.085, 1.04, tint, 0, 0, -sign * 0.69);
                for (let i = 0; i < 4; i++) {
                    box(
                        sign * (0.14 + 0.135 * i),
                        1.09 - 0.112 * i,
                        0,
                        0.05,
                        0.07,
                        1.05,
                        tint,
                        0,
                        0,
                        -sign * 0.69,
                    );
                }
                box(sign * 0.52, 0.686, 0, 0.05, 0.09, 1.05, wood);
                for (const j of [-0.22, 0.22]) {
                    box(0.523 * sign, 0.42, j, 0.027, 0.25, 0.18, glass, 0, 0, 0, night);
                    box(0.54 * sign, 0.42, j, 0.035, 0.027, 0.2, ivory);
                    box(0.54 * sign, 0.42, j, 0.036, 0.25, 0.022, ivory);
                }
            }
            box(0, 0.72, 0, 0.67, 0.67, 0.83, ivory, 0, 0, pi / 4);
            box(0, 1.17, 0, 0.09, 0.08, 1.07, tint);
            box(0.28, 1.1, -0.2, 0.14, 0.45, 0.155, '#e9c59b');
            box(0.28, 1.34, -0.2, 0.18, 0.065, 0.195, roof);
            for (const sign of [-1, 1]) {
                const f = sign * 0.43;
                box(-0.17, 0.26, f, 0.235, 0.47, 0.04, dark);
                box(-0.17, 0.26, f + 0.022 * sign, 0.19, 0.44, 0.034, tint);
                box(0.216, 0.398, f, 0.27, 0.246, 0.04, glass, 0, 0, 0, night);
                box(0.216, 0.398, f + 0.02 * sign, 0.027, 0.25, 0.04, ivory);
                box(0.216, 0.405, f + 0.02 * sign, 0.28, 0.024, 0.04, ivory);
                box(0.216, 0.253, f + 0.02 * sign, 0.34, 0.045, 0.1, wood);
                shape('tube', 0, 0.87, f, 0.092, 0.04, 0.092, glass, pi / 2, 0, 0, night);
                if (sign === 1) {
                    glow(0.21, 0.42, 0.52, 0.61);
                }
            }
            if (fancy) {
                box(-0.16, 0.052, 0.525, 0.36, 0.09, 0.21, '#e5d5b3');
                for (let j = 0; j < 6; j++) {
                    orb(0.06 + j * 0.055, 0.301, 0.495, 0.046, j % 2 ? '#f45943' : '#4d9639');
                }
            }
        });
    }
    // 两轮齿距一致，传动比取齿数之比。磨面结束时两轮停止，风轮仍可随风转。
    function millGear(x, y, z, teeth, tint) {
        const gear = new T.Group();
        gear.position.set(x, y, z);
        world.add(gear);
        const details = rigidParts(gear);
        const radius = teeth * 0.014;
        for (let tooth = 0; tooth < teeth; tooth++) {
            const angle = tooth * 2 * pi / teeth;
            details.add('box', 0, radius, 0, 0.04, 0.065, 0.041, tint, 0, new T.Matrix4().makeRotationZ(angle));
        }
        const face = new T.Matrix4().makeRotationX(pi / 2);
        details.add('tube', 0, 0, 0, radius - 0.023, 0.037, radius - 0.023, tint, 0, face);
        details.add('tube', 0, 0.023, 0, 0.042, 0.024, 0.042, wood, 0, face);
        details.build();
        return gear;
    }
    function millDrive(x,y,z,running) {
        const shaft = millGear(x, y, z, 12, cedar);
        const pinion = millGear(x + .28, y, z, 8, '#e6b457');
        clock.push(seconds => {
            shaft.rotation.z = running ? .65 - seconds*.267 : 0;
            pinion.rotation.z = pi / 8 - shaft.rotation.z * 1.5;
        });
    }
    function windmill(x, z) {
        shape('pot', x, 1.49, z, 0.65, 2.1, 0.65, ivory);
        shape('cone', x, 2.84, z, 0.76, 0.85, 0.76, roof);
        box(x, 0.8, z + 0.61, 0.36, 0.72, 0.12, wood);
        pole(x, 2.39, z, 0.6, 0.13, tintBlue);
        const rotor = new T.Group();
        rotor.position.set(x, 2.16, z + 0.74);
        world.add(rotor);
        const blades = rigidParts(rotor);
        for (let i = 0; i < 4; i++) {
            const arm = new T.Matrix4().makeRotationZ((i * pi) / 2);
            for (const [dx, y, w, h, c] of [
                [0, 0.73, 0.064, 1.49, wood],
                [0.15, 0.956, 0.26, 1, ivory],
                [0.28, 0.96, 0.035, 1, cedar],
                [0.15, 1.42, 0.28, 0.045, wood],
                [0.15, 0.52, 0.28, 0.04, wood],
                [0.15, 1, 0.28, 0.04, wood],
            ]) {
                blades.add('box', dx, y, 0, w, h, 0.055, c, 0, arm);
            }
        }
        blades.build();
        orb(x, 2.16, z + 0.8, 0.135, wood);
        clock.push((t) => (rotor.rotation.z = 0.48 + t * 0.45));
    }
    const tintBlue = '#39798b';
    function sailboat(x, z, k, phase) {
        const boat = new T.Group();
        world.add(boat);
        const hull = rigidParts(boat);
        for (const [ty, u, y, v, w, h, d, c, rot] of [
            ['pot', 0, 0.14, 0, 0.4, 0.28, 0.87, wood, pi],
            ['tube', 0, 0.287, 0, 0.4, 0.04, 0.865, ivory, 0],
            ['tube', 0, 1.04, 0, 0.027, 1.55, 0.027, wood, 0],

            ['box', 0, 1.77, 0.17, 0.042, 0.18, 0.35, roof, 0],
        ]) {
            hull.add(ty, u, y, v, w, h, d, c, rot);
        }
        hull.build();
        for (const q of [-1, 1]) {
            const g = new T.BufferGeometry();
            g.setAttribute(
                'position',
                new T.Float32BufferAttribute(
                    [0, 0.39, 0.03 * q, 0, 0.39, q * 0.74, 0, q === 1 ? 1.65 : 1.36, 0.03 * q],
                    3,
                ),
            );
            g.computeVertexNormals();
            const sail = new T.Mesh(
                g,
                new T.MeshStandardMaterial({
                    color: q === 1 ? ivory : phase ? roof : '#eba944',
                    side: T.DoubleSide,
                }),
            );
            sail.castShadow = true;
            boat.add(sail);
        }
        boat.scale.setScalar(k);
        const bob = island ? 0.032 * k : 0.032;
        if (island) {
            // 船只在外海浮动，海面由着色器上色，不接收投影。
            boat.traverse((part) => {
                part.castShadow = false;
            });
        }
        clock.push((t) => {
            boat.position.set(
                x + 0.31 * Math.cos(0.31 * t + phase),
                0.016 + bob * Math.sin(t * 1.4 + phase),
                z + 0.27 * Math.sin(t * 0.32 + phase),
            );
            boat.rotation.set(
                0.04 * Math.sin(t * 1.5),
                -1.06 + 0.23 * Math.cos(0.31 * t + phase),
                0.04 * Math.cos(t),
            );
        });
    }

    function buildCargoBoat() {
        const receipt = shipment(farmNow());
        const crossing = 15000;
        if (
            receipt &&
            (farmNow() - receipt.at >= crossing || matchMedia('(prefers-reduced-motion: reduce)').matches)
        ) {
            return;
        }
        const boat = new T.Group();
        world.add(boat);
        const {add: piece, build} = rigidParts(boat, receipt ? -1 : 206);
        piece('pot', 0, 0.16, 0, 0.85, 0.32, 0.36, '#9f4930', pi);
        piece('tube', 0, 0.31, 0, 0.86, 0.055, 0.37, ivory);
        piece('box', 0, 0.36, 0, 1.16, 0.06, 0.54, cedar);
        piece('box', -0.28, 0.57, 0, 0.51, 0.42, 0.54, ivory);
        piece('box', -0.28, 0.64, 0, 0.53, 0.16, 0.55, '#33616a');
        piece('box', -0.28, 0.815, 0, 0.65, 0.07, 0.64, '#267476');
        piece('tube', -0.4, 0.96, 0, 0.06, 0.27, 0.06, dark);
        piece('tube', 0.05, 0.84, 0, 0.025, 1.03, 0.025, wood);
        piece('box', -0.1, 1.24, 0, 0.3, 0.16, 0.035, '#ea9630');
        for (const side of [-1, 1]) {
            piece('box', 0.28, 0.52, side * 0.13, 0.32, 0.28, 0.24, '#d99446');
            piece('box', 0.28, 0.56, side * 0.13, 0.33, 0.045, 0.25, wood);
        }
        build();
        clock.push((time) => {
            const progress = receipt ? Math.max(0, (farmNow() - receipt.at) / crossing) : 0;
            boat.visible = progress < 1;
            if (!boat.visible) {
                return;
            }
            // 船尾朝栈桥，向西出港。重绘时按实际发船时间恢复船位。
            const turn = Math.min(1, progress * 3);
            boat.position.set(
                -2.25 - progress * progress * 14 + 0.04 * Math.cos(time * 0.7),
                0.045 + 0.032 * Math.sin(time * 1.7),
                5.74 + turn * 0.58 + 0.035 * Math.sin(time * 0.56),
            );
            boat.rotation.set(0.03 * Math.cos(time), pi + 0.24 * (1 - turn), 0.04 * Math.sin(time * 1.55));
        });
    }

    function buildPier() {
        tag = 206;
        for (let j = 0; j < 8; j++) {
            box(-0.65, 0.24, 4.44 + j * 0.18, 1.26, 0.11, 0.17, cedar);
        }
        for (const side of [-1, 1]) {
            for (let j = 0; j < 3; j++) {
                pole(-0.65 + side * 0.52, 0.216, 4.46 + 0.61 * j, 0.071, 0.62, wood);
            }
        }
        const destinations = visitedPorts();
        if (destinations.size) {
            pole(-0.12, 1.05, 4.56, 0.038, 1.62, wood);
            for (let i = 0; i < destinations.size; i++) {
                const tint = [roof, lime, ivory, '#469a9d', '#a783c9', '#cc825e'][i];
                box(0.03, 1.74 - i * 0.18, 4.56, 0.32, 0.13, 0.026, tint);
            }
        }
        tag = -1;
        buildCargoBoat();
    }

    const foliage = ['#efa3ac', '#76ad45', '#de773b', '#a8ceba'][season];
    function canopy(x, z, k) {
        pole(x, 0.83, z, 0.089 * k, 0.94 * k, wood);
        for (let i = 0; i < 5; i++) {
            orb(
                x + 0.37 * k * Math.cos(i * 1.25),
                0.58 + k * (i === 4 ? 1.22 : 0.9),
                z + 0.34 * k * Math.sin(i * 1.25),
                0.48 * k,
                i % 2 ? foliage : season === 3 ? '#eff7e9' : season === 0 ? '#ffc8c1' : '#9abc4a',
            );
        }
    }
    function lamp(x, z, palette) {
        pole(x, 1, z, 0.047, 1.12, palette?.wood || wood);
        box(x, 1.56, z, 0.19, 0.24, 0.19, '#ffce61', 0, 0, 0, night);
        shape('cone', x, 1.76, z, 0.23, 0.2, 0.23, palette?.roof || dark);
        glow(x, 1.59, z, 1.26);
    }
    function lightStrings() {
        let halos = 0;
        const bright = sunset || night;
        for (const {n, k, span} of gardenWires()) {
            const [x, z] = coords(n);
            const [x2] = coords(k);
            const palette = gardenColors[gardenCell(n)?.style || 0];
            const tilt = x === x2 ? -pi / 2 : 0;
            const fall = 0.09 + 0.035 * span;
            const height = (t) => 1.57 - 4 * fall * t * (1 - t);
            const count = span * 3;
            local(x, 0, z, tilt, 1, () => {
                for (let i = 0; i < count; i++) {
                    const a = height(i / count);
                    const b = height((i + 1) / count);
                    box((i + 0.5) / 3, (a + b) / 2, 0, Math.hypot(1 / 3, b - a), 0.014, 0.014,
                        '#63462d', 0, 0, Math.atan2(b - a, 1 / 3));
                    if (!i) {
                        continue;
                    }
                    const shade = [palette.flower, '#ffe08d', '#fff0bf'][i % 3];
                    pole(i / 3, a - 0.034, 0, 0.013, 0.062, dark);
                    shape('round', i / 3, a - 0.089, 0, 0.053, 0.068, 0.053, shade, 0, 0, 0, bright);
                    if (bright && i % 2 === 1 && halos < 18) {
                        glow(i / 3, a - 0.089, 0, 0.48);
                        halos++;
                    }
                }
            });
        }
    }

    function gardenFence(n, x, z, c, palette) {
        const connected = [1, -16, -1, 16].map((d) => gardenCell(n + d)?.b === 4);
        const runs = connected.some(Boolean) ? connected : [0, 1, 2, 3].map((i) => i % 2 === (c.turn || 0) % 2);
        // 每格只画到边界的半段。拐角、三岔和十字共用一个中心桩。
        box(x, 0.614, z, 0.079, 0.371, 0.079, palette.trim);
        box(x, 0.811, z, 0.107, 0.04, 0.107, palette.wood);
        runs.forEach((run, i) => {
            if (!run) {
                return;
            }
            local(x, 0.445, z, pi * i / 2, 1, () => {
                for (const h of [0.087, 0.217]) {
                    box(0.25, h, 0, 0.5, 0.046, 0.035, palette.wood);
                }
                for (const dx of [0.16, 0.382]) {
                    box(dx, 0.145, 0, 0.067, 0.292, 0.056, palette.trim);
                    box(dx, 0.295, 0, 0.047, 0.047, 0.047, palette.trim, 0, 0, pi / 4);
                }
            });
        });
    }

    function gardenArch(x, z, c, palette) {
        local(x, 0.46, z, c.turn * pi / 2, 1, () => {
            for (const side of [-1, 1]) {
                const dx = side * 0.376;
                for (const dz of [-0.2, 0.2]) {
                    box(dx, 0.463, dz, 0.069, 0.926, 0.069, palette.trim);
                    box(dx, 0.098, dz, 0.098, 0.196, 0.098, palette.wood);
                }
                for (let j = 0; j < 3; j++) {
                    for (const s of [-1, 1]) {
                        box(dx, 0.218 + j * 0.26, 0, 0.038, 0.5, 0.032, palette.wood, s * 1.01);
                    }
                }
                for (let j = 0; j < 6; j++) {
                    const h = 0.118 + j * 0.151;
                    const u = dx + 0.046 * Math.cos(j * 1.7);
                    orb(u, h, 0.212, 0.097, j % 2 ? '#527b37' : '#629748');
                    if (j % 2 === 0) {
                        orb(u + 0.013, h + 0.048, 0.282, 0.067, palette.flower);
                    }
                }
            }
            for (const dz of [-0.212, 0.212]) {
                for (const s of [-1, 1]) {
                    box(s * 0.216, 0.96, dz, 0.47, 0.073, 0.081, palette.trim, 0, 0, -s * 0.29);
                }
            }
            for (let i = -2; i <= 2; i++) {
                box(i * 0.195, 1.037 - Math.abs(i) * 0.054, 0, 0.067, 0.069, 0.62, palette.wood);
            }
            for (let j = 0; j < 13; j++) {
                const dx = (j - 6) / 15;
                const h = 1.089 - Math.abs(dx) * 0.27;
                const dz = 0.146 * Math.sin(j * 1.3);
                orb(dx, h, dz, 0.134, j % 2 ? '#83ad48' : '#639544');
                orb(dx, h + 0.082, dz + 0.042, 0.082, j % 4 ? palette.flower : '#fff2ca');
            }
            box(0, 0.919, 0, 0.015, 0.137, 0.015, wood);
            shape('round', 0, 0.842, 0, 0.067, 0.085, 0.067, '#ffce56', 0, 0, 0, night);
            glow(0, 0.84, 0, 0.55);
        });
    }

    function gardenBench(x, z, c, palette) {
        local(x, 0.45, z, c.turn * pi / 2, 1, () => {
            box(0, 0.01, 0, 0.87, 0.029, 0.56, palette.stone);
            for (const side of [-1, 1]) {
                const dx = side * 0.301;
                box(dx, 0.199, 0.112, 0.045, 0.346, 0.046, dark);
                box(dx, 0.268, -0.135, 0.045, 0.502, 0.047, dark, -0.13);
                box(dx, 0.356, 0, 0.062, 0.038, 0.343, palette.trim);
                box(0, 0.43 + 0.052 * side, -0.173, 0.786, 0.085, 0.045, palette.wood, -0.13);
            }
            for (const i of [-1, 0, 1]) {
                box(0, 0.24, i * 0.105, 0.782, 0.045, 0.094, palette.wood);
            }
            box(0.164, 0.36, -0.045, 0.204, 0.207, 0.086, palette.flower, -0.36, 0, -0.13);
            box(-0.122, 0.282, 0.062, 0.159, 0.036, 0.123, '#426d70', 0, 0.3);
            box(-0.122, 0.305, 0.062, 0.154, 0.017, 0.119, ivory, 0, 0.3);
            const books = shelfColors();
            if (books.length) {
                box(-0.219, 0.09, 0.325, 0.456, 0.17, 0.18, wood);
                box(-0.219, 0.183, 0.325, 0.479, 0.035, 0.201, cedar);
                books.forEach((tint, i) => {
                    const x = -0.397 + i * 0.071;
                    const h = 0.161 + i % 3 * 0.029;
                    box(x, 0.2 + h / 2, 0.323, 0.063, h, 0.148, tint);
                    box(x, 0.159 + h, 0.401, 0.049, 0.016, 0.009, ivory);
                });
            }
        });
    }

    function gardenBush(x, z, palette) {
        for (let i = 0; i < 9; i++) {
            const dx = x + (i % 3 - 1) * 0.221 + (rnd() - 0.5) * 0.068;
            const dz = z + (Math.floor(i / 3) - 1) * 0.209;
            const h = 0.61 + rnd() * 0.124;
            orb(dx, 0.539, dz, 0.173, i % 2 ? '#588747' : '#62934a');
            orb(dx, h, dz, 0.122, i % 4 ? palette.flower : '#fff0c9');
            for (const offset of [-1, 1]) {
                orb(dx + offset * 0.076, h + 0.062, dz, 0.062, palette.flower);
            }
            orb(dx, h + 0.115, dz + 0.03, 0.044, '#ffdf8b');
        }
    }

    function pathTile(n, x, z, palette) {
        box(x, 0.459, z, 0.94, 0.028, 0.94, palette?.stone || '#ebcb92');
        const neighbors = onDeck(n) ? [n + 1, n - 1, n + 16, n - 16].filter(onDeck) : beside(n);
        for (const k of neighbors) {
            const neighbor = gardenCell(k);
            if (neighbor?.b !== 3 && !neighbor?.bridge && neighbor?.b !== archId) {
                continue;
            }
            const [xx, zz] = coords(k);
            const sideways = x !== xx;
            box(x + (xx - x) * 0.48, 0.46, z + (zz - z) * 0.48,
                sideways ? 0.06 : 0.79, 0.024, sideways ? 0.79 : 0.06, palette?.stone || '#ebcb92');
        }
        for (let j = 0; j < 4; j++) {
            shape(
                'tube',
                x + ((j % 2) - 0.5) * 0.43,
                0.476,
                z + (Math.floor(j / 2) - 0.5) * 0.49,
                0.205,
                0.033,
                0.196,
                palette ? palette.stone : chooseOne(['#f3d89b', '#edce91', '#ebc383']),
            );
        }
    }
    function hive(x, z) {
        for (let i = 0; i < 4; i++) {
            box(x, 0.66 + i * 0.129, z, 0.56, 0.12, 0.46, i === 1 ? ivory : '#ecaa35');
        }
        box(x, 0.63, z + 0.235, 0.251, 0.065, 0.043, dark);
        for (let s of [-1, 1]) {
            box(x + s * 0.17, 1.152, z, 0.42, 0.059, 0.58, '#418879', 0, 0, -s * 0.51);
        }
    }
    function grow(n, x, z, c) {
        const i = c.id,
            v = growth(c),
            k = 0.18 + v * 0.82,
            wet = c.at != null;
        box(x, 0.48, z, 0.98, 0.126, 0.98, wet ? '#7c4b33' : '#b07849');
        for (let j = 0; j < 4; j++) {
            box(x - 0.359 + j * 0.24, 0.542, z, 0.18, 0.063, 0.951, wet ? '#935b39' : '#c48857');
        }
        if (c.rich) {
            for (let q = 0; q < 6; q++) {
                orb(x + rnd() - 0.5, 0.577, z + rnd() - 0.5, 0.035, '#f5d6aa');
            }
        }
        if (i === 0) {
            if (v > 0.46) {
                shape('pot', x, 0.585, z, 0.16 * k, 0.21 * k, 0.16 * k, '#fa7024');
            }
            // 幼苗先展开子叶。根部仍按实际生长进度露出土面。
            const leaf = 0.98 + 0.42 * v;
            for (const side of [-1, 0, 1]) {
                shape(
                    'rock',
                    x + side * 0.077 * leaf,
                    0.58 + (side ? 0.116 : 0.185) * leaf,
                    z + side * 0.041 * leaf,
                    0.067 * leaf,
                    0.158 * leaf,
                    0.064 * leaf,
                    side === 1 ? '#c4eb54' : side ? '#81cb37' : '#50ac44',
                    side * 0.32,
                    0,
                    -side * 0.82,
                    night && side !== 0,
                );
            }
            return;
        }
        const count = [1, 5, 2, 4, 2, 3][i];
        for (let j = 0; j < count; j++) {
            for (let m = 0; m < count; m++) {
                const X = x + (j + 0.5) / count - 0.5 + (rnd() - 0.5) * 0.066,
                    Z = z + (m + 0.5) / count - 0.5 + (rnd() - 0.5) * 0.061;
                const y = 0.57 + k * 0.5;
                if (i === 1 || i === 3) {
                    const H = (i === 1 ? 0.68 : 0.56) * k * (0.74 + rnd() * 0.41);
                    shape(
                        'tube',
                        X,
                        0.568 + H / 2,
                        Z,
                        0.018,
                        H,
                        0.02,
                        i === 1 && v > 0.67 ? (c.tint || '#d58c19') : '#628832',
                    );
                    shape(
                        'rock',
                        X,
                        0.56 + H,
                        Z,
                        0.068 * k,
                        0.154 * k,
                        0.063 * k,
                        i === 1
                            ? v < 0.64
                                ? '#93b735'
                                : c.tint || chooseOne(['#ffc431', '#ffe57e', '#ffbd18'])
                            : v < 0.45
                              ? '#588b46'
                              : chooseOne(['#b78ae6', '#8b58b9', '#9e71df']),
                        0,
                        0,
                        0.21,
                    );
                } else if (i === 2) {
                    pole(X, 0.99, Z, 0.019, 0.88, cedar);
                    for (let q = 0; q < 6; q++) {
                        const a = q * 1.8;
                        orb(
                            X + Math.cos(a) * 0.094 * k,
                            0.594 + q * 0.099 * k,
                            Z + Math.sin(a) * 0.104 * k,
                            0.138 * k,
                            q % 2 ? '#479744' : '#78a837',
                        );
                        if (q % 2 && v > 0.47) {
                            orb(
                                X + Math.cos(a) * 0.174,
                                0.65 + q * 0.075 * k,
                                Z + Math.sin(a) * 0.2,
                                0.092 * k,
                                v > 0.75 ? '#ec4922' : '#a3c34a',
                            );
                        }
                    }
                } else if (i === 4) {
                    for (let q = 0; q < 3; q++) {
                        orb(
                            X + 0.115 * Math.sin(q * 2),
                            0.58,
                            Z + 0.127 * Math.cos(q * 2),
                            0.138 * k,
                            '#618b31',
                        );
                    }
                    if (v > 0.29) {
                        for (let q = 0; q < 5; q++) {
                            shape(
                                'rock',
                                X + 0.089 * k * Math.sin(q * 1.257),
                                0.56 + 0.17 * k,
                                Z + 0.088 * k * Math.cos(q * 1.257),
                                0.147 * k,
                                0.163 * k,
                                0.147 * k,
                                v > 0.7 ? '#ff8315' : '#efb437',
                            );
                        }
                        pole(X, 0.58 + 0.357 * k, Z, 0.024, 0.13, '#456d2c');
                    }
                } else {
                    const h = (0.63 + rnd() * 0.22) * k;
                    pole(X, 0.56 + h / 2, Z, 0.021, h, '#558140');
                    for (let j of [-1, 1]) {
                        shape(
                            'rock',
                            X + j * 0.064,
                            0.6 + h * 0.46,
                            Z,
                            0.115 * k,
                            0.045 * k,
                            0.08 * k,
                            '#76a840',
                            0,
                            0,
                            j * 0.46,
                        );
                    }
                    if (v > 0.5) {
                        shape('tube', X, 0.58 + h, Z, 0.143 * k, 0.055, 0.143 * k, '#ffbf13', 1.22, 0, 0);
                        shape(
                            'tube',
                            X,
                            0.59 + h,
                            Z + 0.042,
                            0.078 * k,
                            0.056,
                            0.078 * k,
                            '#713215',
                            1.22,
                            0,
                            0,
                        );
                    }
                }
            }
        }
    }
    if (island) {
        return islandScene(island, {
            view, world, cam, gl, geos, floor, land, weather:island.weather || 'clear', sun, ambient, skyFill, water, night, sunset, lights, clock,
            matrix, mat, lit, port, region:island.current, local, portGroup, frameAt: () => frame.clone(),
            house, pine, canopy, box, orb, pole, shape, lamp, windmill, millDrive, grow, fence, finish, glow, sailboat, season, flowers,
        });
    }
    const yard = pasture();
    const flock = nest(farmNow());
    const ranging = yard != null && flock?.index > 0 && !flock.ready;

    function grazingYard(x, z) {
        local(x, 0.46, z, 0, 1, () => {
            box(0, 0, 0, 0.99, 0.05, 0.99, inOrchard(yard) ? '#84b446' : '#acbd61');
            for (const side of [-1, 1]) {
                for (const end of [-1, 1]) {
                    box(0.44 * side, 0.16, end * 0.43, 0.072, 0.32, 0.072, cedar);
                    box(0.44 * side, 0.33, end * 0.43, 0.09, 0.048, 0.09, ivory);
                }
                box(0.44 * side, 0.21, 0, 0.04, 0.06, 0.87, ivory);
            }
            box(0, 0.21, -0.43, 0.88, 0.06, 0.04, ivory);
            box(0, 0.083, 0.364, 0.52, 0.14, 0.16, wood);
            box(0, 0.16, 0.364, 0.46, 0.03, 0.13, ranging ? lime : '#744327');
            for (let j = 0; j < 4; j++) {
                const x = j % 2 ? 0.34 : -0.34;
                const z = j < 2 ? 0.31 : -0.32;
                pole(x, 0.08, z, 0.016, 0.16, '#537c3e');
                shape('rock', x, 0.18, z, 0.055, 0.052, 0.055, j % 3 ? ivory : lime);
            }
        });
    }

    const irrigation = waterNetwork();

    function fieldCanal(n, x, z, bridge) {
        const links = beside(n).filter((k) => irrigation.channels.has(k) || isPump(k));
        const running = irrigation.supplied.has(n);
        const surface = running ? '#4abacc' : '#ad8153';
        local(x, 0.45, z, 0, 1, () => {
            box(0, 0.008, 0, 0.98, 0.03, 0.98, '#aec45d');
            box(0, 0.032, 0, 0.5, 0.052, 0.5, surface);
            for (const [i, step] of [16, 1, -16, -1].entries()) {
                local(0, 0, 0, i * pi / 2, 1, () => {
                    box(0.28, 0.069, 0.28, 0.111, 0.105, 0.111, '#ba9569');
                    if (links.includes(n + step)) {
                        box(0, 0.032, 0.375, 0.5, 0.052, 0.25, surface);
                        for (const edge of [-1, 1]) {
                            box(edge * 0.285, 0.061, 0.414, 0.089, 0.102, 0.174, '#eed4a3');
                        }
                    } else {
                        for (const edge of [-1, 1]) {
                            box(edge * 0.119, 0.061, 0.281, 0.223, 0.1, 0.097, '#e7c490');
                        }
                    }
                });
            }
            if (bridge) {
                const along = links.some((k) => Math.abs(k - n) === 16);
                local(0, 0, 0, along ? 0 : pi / 2, 1, () => {
                    for (let i = -3; i <= 3; i++) {
                        const rise = 0.196 - 0.006 * i * i;
                        box(i * 0.128, rise, 0, 0.121, 0.065, 0.302, i % 2 ? '#dc9c53' : '#f3be71');
                    }
                    for (const side of [-1, 1]) {
                        box(0, 0.319, side * 0.159, 0.81, 0.033, 0.036, wood);
                        for (const end of [-1, 1]) {
                            box(end * 0.353, 0.242, side * 0.159, 0.058, 0.271, 0.057, cedar);
                            box(end * 0.353, 0.389, side * 0.159, 0.065, 0.044, 0.065, ivory);
                        }
                    }
                });
            } else {
                for (let i = -1; i <= 1; i++) {
                    shape('cone', -0.395 + i * 0.036, 0.139, -0.404, 0.046, 0.29, 0.057, '#72a446', 0, 0, -i * 0.34);
                }
            }
        });
    }

    // 一批绘制全部渠段的水光，方向跟随各自的上游，不向断流的渠里加动画。
    function canalRipples() {
        if (!irrigation.supplied.size) {
            return;
        }
        const routes = [...irrigation.upstream].map(([n, previous]) => {
            const [x, z] = coords(n);
            const [sx, sz] = coords(previous);
            return {x, z, dx: sx - x, dz: sz - z};
        });
        const mesh = new T.InstancedMesh(geos.box, lit, routes.length);
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        mesh.frustumCulled = false;
        const pose = new T.Matrix4();
        const gleam = color('#c4f4ed');
        routes.forEach((_, index) => mesh.setColorAt(index, gleam));
        world.add(mesh);
        clock.push((seconds) => {
            routes.forEach(({x, z, dx, dz}, i) => {
                const progress = (seconds * 0.64 + i * 0.61) % 1;
                const offset = 0.48 - progress * 0.62;
                const width = 0.134 * Math.sin(progress * pi);
                pose.makeScale(dx ? 0.026 : width, 0.01, dz ? 0.026 : width);
                pose.setPosition(x + dx * offset + dz * 0.087, 0.514, z + dz * offset - dx * 0.087);
                mesh.setMatrixAt(i, pose);
            });
            mesh.instanceMatrix.needsUpdate = true;
        });
    }

    function farmWell() {
        tag = 207;
        local(-0.5, 0.46, -1.23, 0, 1, () => {
            if (irrigation.channels.has(well + 16)) {
                box(0, 0.032, 0.155, 0.50, 0.052, 0.31, '#4abacc');
            }
            pole(0, 0.119, 0, 0.27, 0.229, '#b39169');
            pole(0, 0.245, 0, 0.301, 0.084, '#f1ce98');
            pole(0, 0.289, 0, 0.235, 0.015, '#53a7b7');
            for (const side of [-1, 1]) {
                box(side * 0.248, 0.441, 0, 0.055, 0.644, 0.053, wood);
                box(0, 0.763, side * 0.147, 0.825, 0.075, 0.354, roof, side * 0.54);
            }
            box(0, 0.548, 0, 0.63, 0.055, 0.061, cedar);
            pole(0.091, 0.435, 0, 0.012, 0.215, wood);
            shape('pot', 0.091, 0.38, 0, 0.074, 0.1, 0.071, '#d99745');
        });
        tag = -1;
    }

    function drawSoil(n, x, z, c) {
        if (!c) {
            for (let i = 0; i < 5; i++) {
                shape(
                    'cone',
                    x + rnd() - 0.5,
                    0.51,
                    z + rnd() - 0.5,
                    0.035,
                    0.15,
                    0.03,
                    '#6aa448',
                    0,
                    0,
                    0.23,
                );
            }
        } else if (c.crop) {
            grow(n, x, z, c);
        } else if (c.b === 2) {
            fruit(x, z, 0.91);
            if (finished(c)) {
                for (let j = 0; j < 6; j++) {
                    orb(x + 0.41 * Math.sin(j), 1.26 + j * 0.034, z + 0.38 * Math.cos(j), 0.084, '#d52e1c');
                }
            }
        }
    }

    // 每片田只保存当前生长阶段的矩阵。换茬、浇水、施肥和成熟都会更新对应格子。
    const plotCache = new Map();
    function flowerBox(x, z, c) {
        box(x, .516, z, .87, .154, .87, cedar);
        box(x, .581, z, .91, .054, .91, ivory);
        if (c.crop || c.plant != null) {
            // 图纸用盛放的样子试摆。真正开始生长的时间由建成动作写入。
            const preview = c.crop ? c : {id: c.plant, at: farmNow() - MIN, time: MIN};
            local(x, .179, z, 0, .842, () => grow(0, 0, 0, preview));
        } else if (c.bloom != null) {
            buildBlossom(c.bloom, x, z, {local, shape, pole, box, night});
        } else {
            gardenBush(x, z, gardenColors[c.style] || gardenColors[0]);
        }
    }

    function renderSoil(n) {
        const c = item(n);
        const deck = onDeck(n);
        if (deck ? c?.b !== 5 : !canUse(n) || (c && !c.crop && c.b !== 2)) {
            return;
        }
        const stage = c?.crop ? Math.floor(growth(c) * 8) : Number(finished(c));
        if (deck && c.bloom === 1 && night) {
            const [x, z] = coords(n);
            glow(x, 1.18, z, .76);
        }
        const key = [c?.id, c?.b, c?.at, c?.time, c?.rich, c?.style, c?.bloom, stage].join('/');
        let entry = plotCache.get(n);
        if (entry?.key !== key) {
            const pending = groups;
            groups = new Map();
            tag = n;
            seed = 98343 + n * 7919;
            const [x, z] = coords(n);
            if (deck) {
                flowerBox(x, z, c);
            } else {
                drawSoil(n, x, z, c);
            }
            tag = -1;
            entry = {key, parts: groups};
            plotCache.set(n, entry);
            groups = pending;
        }
        for (const [type, list] of entry.parts) {
            if (!groups.has(type)) {
                groups.set(type, []);
            }
            groups.get(type).push(...list);
        }
    }

    // 预览层只接管空地和可翻新的装饰。作物、水网与动物留在主场景。
    const editing = Boolean(garden);
    const gardenLayer = editing ? new T.Group() : null;
    function buildFields(previewOnly = false) {
        const skyBlue = '#508894';
        const drawDeck = deckVisible() && (Boolean(garden?.deck) === previewOnly);
        const area = drawDeck ? all.concat(deckTiles) : all;
        for (const n of area) {
            const deck = onDeck(n);
            if (editing && !deck) {
                const current = item(n);
                const editable = canUse(n) && (!current || (gardenTools.includes(current.b) && current.b !== 2));
                if (editable !== previewOnly) {
                    continue;
                }
            }
            const [x, z] = coords(n),
                g = deck ? 'g' : tile(n);
            if (g === '.') {
                continue;
            }
            if (g === 's') {
                if (rnd() > 0.58) {
                    shape('rock', x, 0.225, z, 0.115, 0.054, 0.083, '#e5b36e');
                }
                if (n % 5 === 0) {
                    for (let j = -2; j <= 2; j++) {
                        shape('cone', x + j * 0.056, 0.376, z, 0.051, 0.345, 0.045, '#91ad49', 0, 0, -j * 0.18);
                    }
                }
                continue;
            }
            if (n < 80) {
                continue;
            }
            tag = n;
            const c = gardenCell(n);
            const palette = gardenColors[c?.style];
            // 每格单独取样，修改一盏灯不会使远处整片花草跳动。
            seed = 98343 + n * 7919;
            if (deck && !c) {
                tag = -1;
                continue;
            }
            if (deck && c.b === 5) {
                if (editing) {
                    flowerBox(x, z, c);
                    if (c.bloom === 1 && night) {
                        glow(x, 1.18, z, .76);
                    }
                }
                tag = -1;
                continue;
            }
            if (!deck && !canUse(n)) {
                for (let i = 0; i < 9; i++) {
                    shape(
                        'cone',
                        x + rnd() - 0.5,
                        0.57,
                        z + rnd() - 0.5,
                        0.083,
                        0.3,
                        0.07,
                        '#88a654',
                        0,
                        0,
                        0.33,
                    );
                }
                if (n % 2 === 0) {
                    flowers(x, z, 0.6);
                }
            } else if (!c || c.crop || c.b === 2) {
                if (editing) {
                    drawSoil(n, x, z, c);
                }
            } else if (c.b === 0) {
                pole(x, 0.78, z, 0.069, 0.67, '#68848b');
                pole(x, 1.12, z, 0.159, 0.156, skyBlue);
                box(x, 1.19, z, 0.54, 0.06, 0.08, dark);
                for (let j = 0; j < 9; j++) {
                    const u = j * 0.71,
                        b = moving('round', x, 1, z, 0.032, 0.044, 0.034, '#83ebfe', true);
                    clock.push((t) => {
                        const q = (t * 0.67 + j * 0.1) % 1;
                        b.position.set(
                            x + q * 1.2 * Math.sin(u + t),
                            1.22 + 0.9 * q - 1.56 * q * q,
                            z + q * 1.2 * Math.cos(u + t),
                        );
                    });
                }
            } else if (c.b === 1) {
                hive(x, z);
            } else if (c.b === canalId) {
                fieldCanal(n, x, z, c.bridge);
            } else if (c.b === 3) {
                pathTile(n, x, z, palette);
            } else if (c.b === 4) {
                gardenFence(n, x, z, c, palette || gardenColors[0]);
            } else if (c.b === 5) {
                gardenBush(x, z, palette || gardenColors[0]);
            } else if (c.b === 6) {
                lamp(x, z, palette);
            } else if (c.b === 7) {
                house(x, z, (c.turn || 0) * pi / 2, palette?.roof || skyBlue, 0.81);
            } else if (c.b === archId) {
                gardenArch(x, z, c, palette);
            } else if (c.b === benchId) {
                gardenBench(x, z, c, palette);
            } else if (c.b === pastureId) {
                grazingYard(x, z);
            } else if (c.b === 8) {
                box(x, 0.803, z, 0.81, 0.66, 0.81, '#82ccba');
                for (const k of [-1, 1]) {
                    box(x + k * 0.21, 1.21, z, 0.52, 0.06, 0.94, '#caeee4', 0, 0, -k * 0.55);
                }
                for (let j = -1; j <= 1; j++) {
                    box(x + j * 0.39, 0.81, z + 0.41, 0.043, 0.68, 0.05, ivory);
                }
            }
            tag = -1;
        }
    }
    function buildFieldFlags() {
        farm.beds.forEach((bed, index) => {
            const visible = garden && !garden.compare ? bed.plots.filter((n) => !garden.draft[n]) : bed.plots;
            const n = flagLocation({plots: visible});
            if (n == null) {
                return;
            }
            tag = 210 + index;
            const [x, z] = coords(n);
            const ready = bed.plots.some((k) => item(k)?.crop && finished(item(k)));
            local(x - 0.405, 0.46, z + 0.404, -0.15, 1, () => {
                pole(0, 0.67, 0, 0.032, 1.34, wood);
                shape('round', 0, 1.37, 0, 0.066, 0.066, 0.066, ready ? lime : ivory);
                for (let j = 0; j < 8; j++) {
                    const y = 1.141 + 0.03 * Math.sin(j * 0.91);
                    const h = 0.31 - j * 0.017;
                    box(0.062 * j + 0.056, y, 0, 0.066, h, 0.04, bedFlags[index].color);
                }
                box(0.171, 1.16, 0, 0.105, 0.105, 0.052, ivory, 0, 0, pi / 4);
                if (ready) {
                    glow(0, 1.36, 0, 0.55);
                }
            });
            tag = -1;
        });
    }
    function drawGardenLayer() {
        // 只释放旧的实例缓冲。几何体、材质、光晕和相机在连续落笔时复用。
        for (const child of gardenLayer.children) {
            if (child.isInstancedMesh) {
                child.dispose();
            }
        }
        gardenLayer.clear();
        buildFields(true);
        buildFieldFlags();
        lightStrings();
        finish(gardenLayer);
    }
    buildFields();
    if (deckVisible()) {
        buildTerrace({
            world, shape, box, pole, orb, local, glow, sailboat, clock, night, sunset,
            towerTarget() {
                tag = beaconId;
            },
        });
        tag = -1;
    }
    if (!editing) {
        lightStrings();
    } else {
        buildCart();
    }
    canalRipples();
    farmWell();
    // 四只鸡共用三组几何体。走动时只更新实例矩阵，喙下探时脚仍落在草地上。
    function buildFlock() {
        const birds = [];
        const parts = {round: [], rock: [], tube: []};
        for (let index = 0; index < 4; index++) {
            const outside = ranging && index < 2;
            const [x, z] = outside ? coords(yard) : [2.26 + index * 0.672, -1.55];
            const feet = new T.Object3D();
            const body = new T.Object3D();
            feet.scale.setScalar(outside ? 0.87 : 1);
            birds.push({feet, body, x, z, outside});
            const coat = index % 2 ? '#eea446' : ivory;
            const id = outside ? yard : 203;
            function part(type, dx, y, dz, w, h, d, tint, joint = body) {
                const offset = matrix(dx, y, dz, 0, 0, 0, w, h, d);
                parts[type].push({joint, offset, tint, id});
            }
            part('round', 0, 0.178, 0, 0.156, 0.144, 0.201, coat);
            part('round', 0, 0.286, 0.127, 0.094, 0.096, 0.098, coat);
            part('rock', 0, 0.39, 0.137, 0.034, 0.063, 0.055, roof);
            part('rock', 0, 0.268, 0.23, 0.043, 0.032, 0.057, lime);
            part('rock', 0, 0.241, -0.189, 0.07, 0.088, 0.084, index % 2 ? dark : ivory);
            for (const side of [-1, 1]) {
                part('rock', side * 0.074, 0.3, 0.18, 0.015, 0.016, 0.015, dark);
                part('tube', side * 0.06, 0.043, 0, 0.016, 0.085, 0.016, cedar, feet);
            }
        }
        const layers = Object.entries(parts).map(([type, list]) => {
            const mesh = new T.InstancedMesh(geos[type], mat, list.length);
            mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
            mesh.castShadow = mesh.receiveShadow = true;
            mesh.userData.ids = list.map((part) => part.id);
            list.forEach((part, i) => mesh.setColorAt(i, color(part.tint)));
            world.add(mesh);
            targets.push(mesh);
            return {mesh, list};
        });
        const pose = new T.Matrix4();
        clock.push((t) => {
            birds.forEach(({feet, body, x, z, outside}, j) => {
                const phase = t * 0.8 + j;
                const peck = Math.max(0, Math.cos(phase * 3.6)) ** 3;
                const step = outside ? 0.052 : 0.135;
                feet.position.set(
                    x + (outside ? (j ? 0.205 : -0.205) : 0) + step * Math.sin(phase),
                    outside ? 0.487 : 0.46,
                    z - (outside ? 0.085 : 0) + step * Math.cos(phase * 1.35),
                );
                feet.rotation.y = Math.cos(phase) * (outside ? 0.7 : 1.3);
                feet.updateMatrix();
                body.position.y = 0.014 * Math.abs(Math.cos(phase * 7));
                body.rotation.x = peck * 0.76;
                body.updateMatrix();
                body.matrix.premultiply(feet.matrix);
            });
            for (const {mesh, list} of layers) {
                list.forEach(({joint, offset}, i) => mesh.setMatrixAt(i, pose.multiplyMatrices(joint.matrix, offset)));
                mesh.instanceMatrix.needsUpdate = true;
            }
        });
    }

    // 农舍前的木车和清单共用收成来源，车斗里的颜色跟着当下能收的货物变化。
    function buildCart() {
        tag = 208;
        const rows = cartSources(farmNow());
        const products = rows.flatMap((row) => cartGoods(row.amounts).map(([id]) => id));
        local(-1.83, 0.473, -1.49, -0.16, 0.91, () => {
            box(0, 0.21, 0, 0.92, 0.083, 0.545, wood);
            for (const side of [-1, 1]) {
                box(0, 0.345, side * 0.26, 0.93, 0.221, 0.053, '#bf5732');
                box(0, 0.458, side * 0.26, 0.97, 0.044, 0.062, '#f8b353');
                box(side * 0.43, 0.35, 0, 0.05, 0.24, 0.53, cedar);
                box(0.682, 0.32, side * 0.191, 0.56, 0.051, 0.056, wood, 0, 0, 0.31);
                for (const x of [-0.314, 0.314]) {
                    shape('tube', x, 0.166, side * 0.31, 0.172, 0.088, 0.172, dark, pi / 2);
                    shape('tube', x, 0.166, side * 0.366, 0.11, 0.037, 0.11, cedar, pi / 2);
                    shape('tube', x, 0.166, side * 0.39, 0.039, 0.031, 0.039, lime, pi / 2);
                }
            }
            if (products.length) {
                for (let j = 0; j < 6; j++) {
                    const id = products[j % products.length];
                    const x = (j % 3 - 1) * 0.26;
                    const z = j < 3 ? -0.1 : 0.1;
                    shape('round', x, j < 3 ? 0.54 : 0.45, z, 0.137, 0.163, 0.137, colors[id]);
                    if (id < 6 || id === 13) {
                        box(x + 0.016, j < 3 ? 0.701 : 0.611, z, 0.109, 0.037, 0.043, '#5e922b', 0, j, 0.53);
                    }
                }
            }
        });
        tag = -1;
    }

    function buildVillage() {
        for (let j = -6; j <= 6; j++) {
            if (Math.abs(j) > 2) {
                if (j % 3 === 0) {
                    canopy(j, -3.55, 1.25);
                } else {
                    pine(j, -3.36, 1 + rnd() * 0.72);
                }
            }
        }
        tag = 202;
        house(-0.42, -2.64, 0, '#c34b33', 1.54);
        house(0.59, -2.79, pi / 2, '#a9432b', 1.13);
        box(-0.62, 0.56, -1.81, 1.48, 0.22, 0.46, cedar);
        for (let i = 0; i < 2; i++) {
            box(-0.62, 0.52, -1.59 + i * 0.14, 0.58, 0.13, 0.32, '#f5dab1');
        }
        lamp(0.56, -1.78);
        tag = 201;
        windmill(-3.79, -2.22);
        tag = -1;
        for (const dx of [-5.5, -4.95, -3.08, -2.45, 1.24, 5.77]) {
            flowers(dx, -1.44, 0.59);
        }
        for (let j = 0; j < 10; j++) {
            box(-2 + j * 0.39, 0.452, -1.57, 0.4, 0.031, 0.72, '#e9ca8c');
        }
        // 箱子按工作台分列。已完工的货物封上金色箱盖，点击即可回到工坊。
        tag = 201;
        for (const bench of benches.keys()) {
            const jobs = jobsAt(bench);
            for (const [row, job] of jobs.entries()) {
                const x = -3.22 + bench * 0.42;
                const y = 0.61 + row * 0.29;
                const lid = job.done <= farmNow() ? lime : wood;
                box(x, y, -1.31, 0.34, 0.25, 0.33, cedar);
                box(x, y + 0.13, -1.31, 0.36, 0.042, 0.35, lid);
                box(x, y, -1.136, 0.22, 0.12, 0.017, colors[crafts[job.i][1]]);
            }
        }
        tag = 203;
        house(3.7, -2.27, 0, '#527a7c', 0.963);
        for (let j = 0; j < 3; j++) {
            box(3.64, 0.494 + j * 0.078, -1.75 - j * 0.103, 0.46, 0.072, 0.13, wood);
        }
        fence(3.67, -1.083, 0, 3.75);
        for (const i of [-1, 1]) {
            fence(3.67 + i * 1.847, -1.966, pi / 2, 1.75);
        }
        // 收成到点后鸡群回到鸡舍，篮里的鸡蛋一直留到玩家领取。
        box(5.03, 0.61, -1.51, 0.7, 0.27, 0.49, wood);
        box(5.03, 0.74, -1.51, 0.74, 0.08, 0.53, cedar);
        if (flock?.ready) {
            for (let j = 0; j < flock.eggs; j++) {
                const row = Math.floor(j / 4);
                shape('round', 4.78 + 0.16 * (j % 4) + row * 0.08, 0.827, -1.42 - row * 0.19,
                    0.083, 0.13, 0.085, ivory);
            }
        }
        buildFlock();
        tag = -1;
        if (farm.level >= 2) {
            tag = bakeryId;
            house(-2.12, -2.67, 0, '#c7893b', 1.07);
            for (let k = -3; k <= 3; k++) {
                box(-2.12 + k * 0.14, 1.137, -2.04, 0.14, 0.065, 0.42, k % 2 ? '#e36c41' : ivory, 0.36);
            }
            box(-2.05, 0.68, -1.99, 0.78, 0.3, 0.31, cedar);
            box(-2.05, 0.84, -1.99, 0.82, 0.05, 0.34, wood);
            for (const [k, job] of bakedGoods().filter((j) => j.done <= farmNow()).entries()) {
                shape('round', -2.3 + k % 3 * 0.25, 0.925 + Math.floor(k / 3) * 0.12, -1.99,
                    0.121, 0.08, 0.09, job.i === 1 ? '#f7bf5a' : '#dd7d36');
            }
            tag = -1;
        } else {
            fruit(-2.2, -2.53, 0.96);
        }
        if (farm.level >= 3) {
            tag = 204;
            for (let k = 0; k < 7; k++) {
                box(1.04 + 0.151 * k, 1.36, -2.24, 0.155, 0.076, 0.83, k % 2 ? ivory : roof, 0.22);
            }
            box(1.49, 0.726, -2.17, 1.04, 0.38, 0.63, cedar);
            for (let k = 0; k < 3; k++) {
                orb(1.28 + 0.224 * k, 0.961, -2, 0.101, k ? lime : roof);
            }
            for (const i of [-1, 1]) {
                pole(1.49 + i * 0.422, 1.03, -2.45, 0.037, 0.64, wood);
            }
            tag = -1;
        }
        if (farm.level >= 4) {
            for (let j = -12; j <= 12; j++) {
                const y = 2 + Math.cos(j * 0.61) * 0.27;
                box(j * 0.43, y, -1.31, 0.206, 0.255, 0.027, [ivory, lime, roof][(j + 12) % 3]);
                glow(j * 0.43, y, -1.26, 0.75);
            }
        }
        for (const i of [-1, 1]) {
            fence(i * 6.12, 1.42, pi / 2, 3.75);
            lamp(i * 6.18, 2.93);
            pine(i * 5.86, -2, 0.96);
        }
        sailboat(-6.45, 4.8, 0.83, 0.4);
        sailboat(6.8, 4.13, 0.6, 0.55);
        buildPier();
        tag = skiffId;
        buildSkiff({local, shape, box, pole, glow, night});
        tag = shoreId;
        buildScarecrow({local, shape, box, pole, glow, night});
        tag = stationId;
        buildStation({local, shape, box, pole, glow, bright: night || sunset});
        tag = -1;
        // 来信在码头直接可见。
        if (readPost().length) {
            tag = 205;
            pole(-1.16, 0.74, 4.53, 0.068, 0.94, wood);
            box(-1.16, 1.19, 4.53, 0.54, 0.43, 0.4, roof);
            box(-1.16, 1.21, 4.75, 0.42, 0.23, 0.035, ivory);
            box(-1.16, 1.38, 4.53, 0.58, 0.068, 0.47, dark);
            box(-0.87, 1.43, 4.54, 0.05, 0.53, 0.07, cedar);
            box(-0.75, 1.61, 4.54, 0.24, 0.16, 0.07, lime);
            glow(-1.16, 1.5, 4.8, 0.94);
            tag = -1;
        }
    }
    seed = 858472;
    buildVillage();
    finish();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const effects = fieldEffects(world, geos, lit, reduced, season);
    clock.push(beachCourier(world, geos, mat, matrix, targets, reduced));
    clock.push(stationCat(world, geos, mat, matrix, targets));
    const insects = night ? nightFireflies(lights) : daytimeBees(world, geos.rock, mat);
    clock.push(effects.animate, insects.animate);
    const permanentTargets = targets.length;
    function updateCrops() {
        targets.length = permanentTargets;
        for (const mesh of plotMeshes.values()) {
            mesh.visible = false;
        }
        producingPlots().forEach(renderSoil);
        buildFieldFlags();
        buildCart();
        finish(fieldLayer);
        effects.scan();
        insects.scan();
    }
    if (editing) {
        world.add(gardenLayer);
        drawGardenLayer();
        effects.scan();
        insects.scan();
    } else {
        world.add(fieldLayer);
        updateCrops();
    }

    // 视角与工具始终由同一套指针事件驱动。
    const canvas = gl.domElement,
        ray = new T.Raycaster();
    const viewport = gl.getSize(new T.Vector2());
    let width = viewport.x;
    let height = viewport.y;
    function size() {
        const w = view.clientWidth,
            h = view.clientHeight;
        if (!w || !h) {
            return;
        }
        // 改焦距时只动投影，避免同尺寸下反复重置绘图缓冲。
        if (width !== w || height !== h) {
            width = w;
            height = h;
            gl.setSize(w, h, false);
        }
        frames.invalidate();
        const k = Math.max(17.15, (w / h) * 12.1) / 2 / scale;
        cam.left = -k;
        cam.right = k;
        cam.top = (k * h) / w;
        cam.bottom = -cam.top;
        cam.updateProjectionMatrix();
    }

    let pointer = null;
    const frames = islandFrames(render, reduced);
    const ro = new ResizeObserver(() => {
        if (view.clientWidth !== width || view.clientHeight !== height) {
            size();
        }
    });
    ro.observe(view);
    size();
    function render(delta) {
        // 新建筑、开灯或改草图会重建场景，风车和波浪沿用上一帧的相位。
        if (!reduced) {
            islandSeconds += delta;
        }
        const t = reduced ? 0 : islandSeconds;
        cam.position.set(
            center[0] + Math.sin(az) * Math.cos(el) * 25,
            25 * Math.sin(el),
            center[1] + Math.cos(az) * Math.cos(el) * 25,
        );
        cam.lookAt(center[0], 0.7, center[1]);
        cam.updateMatrixWorld();
        water.uniforms.time.value = t;
        clock.forEach((fn) => fn(t));
        gl.render(world, cam);
    }
    frames.start();
    function hit(e) {
        const b = canvas.getBoundingClientRect();
        ray.setFromCamera(
            {x: ((e.clientX - b.left) / b.width) * 2 - 1, y: 1 - ((e.clientY - b.top) / b.height) * 2},
            cam,
        );
        const p = ray.ray.intersectPlane(new T.Plane(vector(0, 1, 0), -0.46), new T.Vector3());
        if (!p) {
            return -1;
        }
        if (deckVisible()) {
            const slot = deckHit(p.x, p.z);
            if (slot !== -1) {
                return slot;
            }
        }
        const x = Math.floor(p.x + 8),
            z = Math.floor(p.z + 6);
        return x >= 0 && x < 16 && z >= 0 && z < 12 ? z * 16 + x : -1;
    }
    const cursor = new T.Mesh(
        new T.BoxGeometry(0.986, 0.048, 0.986),
        new T.MeshBasicMaterial({color: 0xfffbaf, transparent: true, opacity: 0.49}),
    );
    world.add(cursor);
    cursor.visible = false;
    function pick(e) {
        const n = hit(e);
        if (garden || plantingTray || tool !== 'hand') {
            return n;
        }
        const top = ray.intersectObjects(targets, false)[0];
        const tag = top ? (top.object.userData.destination ?? top.object.userData.ids[top.instanceId]) : -1;
        if (tool === 'hand' && (tag >= 200 || (canUse(tag) && item(tag)))) {
            return tag;
        }
        return n;
    }
    function hover(e, n) {
        preview.forEach((o) => (o.visible = false));
        if (plantingTray) {
            cursor.visible = false;
            const card = $('#hover');
            card.hidden = !stubble.includes(n);
            if (!card.hidden) {
                card.textContent = cellName(n) + (plantingTray.quote.spots.includes(n) ? ' · 留空' : ' · 加入');
                card.style.left = Math.min(innerWidth - card.offsetWidth - 10, e.clientX + 16) + 'px';
                card.style.top = Math.max(10, e.clientY - 49) + 'px';
            }
            return;
        }
        if (garden) {
            const card = $('#hover');
            cursor.visible = false;
            card.hidden = !gardenPlot(n) || garden.compare;
            if (card.hidden) {
                return;
            }
            const stamp = gardenStamp(n);
            const available = validStamp(stamp, garden.draft);
            Object.keys(stamp).filter((key) => gardenPlot(Number(key))).forEach((key, i) => {
                const [tx, tz] = coords(Number(key));
                const mask = preview[i];
                mask.visible = true;
                mask.position.set(tx, 0.6, tz);
                mask.material.color.set(available ? '#fff3a3' : '#ff5449');
                mask.material.opacity = 0.52;
            });
            const name = available ? gardenName(garden.brush) : tileLabel(n, irrigation);
            card.textContent = cellName(n) + '　' + name;
            card.style.left = Math.min(innerWidth - card.offsetWidth - 10, e.clientX + 16) + 'px';
            card.style.top = Math.max(10, e.clientY - 49) + 'px';
            return;
        }
        const b = previewBuilding(n);
        const orchardPreview = b === pastureId || b === 2;
        if (([0, 1, 8, canalId].includes(b) || orchardPreview) && canUse(n)) {
            const nearby = b === canalId
                ? canalCoverage(n, irrigation)
                : fields.filter((k) => k !== n && canUse(k) && range(k, n) <= (b === 1 ? 2 : 1));
            nearby
                .filter((k) => !orchardPreview || shadePair(b, k))
                .forEach((k, i) => {
                    const [xx, zz] = coords(k),
                        m = preview[i];
                    m.visible = true;
                    m.position.set(xx, orchardPreview ? 0.77 : 0.662, zz);
                    m.material.color.set(orchardPreview || b === 1 ? '#ffdd66' : '#85ecff');
                });
        }
        const card = $('#hover');
        if (!fields.includes(n) && n < 200) {
            card.hidden = true;
            cursor.visible = false;
            return;
        }
        card.hidden = false;
        if (n === stationId) {
            card.textContent = '阿橘 · 顺风车站';
            cursor.visible = false;
        } else if (n === skiffId) {
            card.textContent = skiffReady(farmNow()) ? '麦船 · 取货' : '阿栗的麦船';
            cursor.visible = false;
        } else if (n === shoreId) {
            card.textContent = farm.level ? '南岸菜园' : '开垦南岸 · 八格田';
            cursor.visible = false;
        } else if (n === bakeryId) {
            card.textContent = '海风烘焙坊';
            cursor.visible = false;
        } else if (n === beaconId) {
            card.textContent = '灯塔练习';
            cursor.visible = false;
        } else if (onDeck(n)) {
            card.textContent = cellName(n) + '　' + tileLabel(n, irrigation);
            const [x, z] = coords(n);
            cursor.position.set(x, 0.6, z);
            cursor.visible = true;
            cursor.material.color.set(allowed(n) ? 0xfff6b0 : 0xff8979);
        } else if (n >= 210) {
            card.textContent = bedFlags[n - 210].name;
            cursor.visible = false;
        } else if (n >= 200) {
            card.textContent = ['风车工坊', '农舍', '鸡舍', '集市', '栈桥来信', '码头订货', '农舍引水', '收成小车', '小邮差 · 麦粒'][n - 201];
            cursor.visible = false;
        } else {
            const c = item(n);
            let description = !c && canUse(n) && tool !== 'hand' ? title(tool) : tileLabel(n, irrigation);
            if (!c && canUse(n) && orchardPreview) {
                const shade = b === pastureId ? inOrchard(n) : by(n, pastureId);
                if (shade) {
                    description += ' · 放养多一枚蛋';
                }
            }
            card.textContent = cellName(n) + '　' + description;
            const [x, z] = coords(n);
            cursor.position.set(x, 0.619, z);
            cursor.visible = true;
            cursor.material.color.set(allowed(n) ? 0xfff6b0 : 0xff8979);
        }
        card.style.left = Math.min(innerWidth - card.offsetWidth - 10, e.clientX + 16) + 'px';
        card.style.top = Math.max(10, e.clientY - 49) + 'px';
    }
    const preview = [];
    for (let i = 0; i < 25; i++) {
        const g = cursor.clone();
        g.material = cursor.material.clone();
        g.material.color.set('#baf5ff');
        g.material.opacity = 0.27;
        g.visible = false;
        world.add(g);
        preview.push(g);
    }
    const marks = [];
    function trace(n) {
        const valid = garden ? gardenPlot(n) && validStamp(gardenStamp(n), garden.draft) : allowed(n);
        if (!valid || drag.includes(n) || (drag.length && onDeck(drag[0]) !== onDeck(n))) {
            return;
        }
        drag.push(n);
        const c = cursor.clone(),
            [x, z] = coords(n);
        c.visible = true;
        c.position.set(x, 0.638, z);
        marks.push(c);
        world.add(c);
    }
    canvas.oncontextmenu = (e) => e.preventDefault();
    canvas.onpointerdown = (e) => {
        if (quiet) {
            handleAction('full');
            return;
        }
        if (ledger) {
            closePanel();
            return;
        }
        frames.invalidate();
        canvas.setPointerCapture(e.pointerId);
        drag = [];
        pointer = [
            e.clientX,
            e.clientY,
            az,
            el,
            center.slice(),
            e.shiftKey,
            e.button !== 0 || e.altKey || e.shiftKey,
            pick(e),
        ];
        if (!pointer[6] && !plantingTray && !garden?.compare && garden?.brush !== 'walk') {
            trace(pointer[7]);
        }
    };
    canvas.onpointermove = (e) => {
        if (quiet || (ledger && !pointer)) {
            return;
        }
        frames.invalidate();
        if (!pointer) {
            hover(e, pick(e));
            return;
        }
        focusClear();
        const dx = e.clientX - pointer[0],
            dy = e.clientY - pointer[1];
        if (pointer[6]) {
            if (pointer[5]) {
                const u = (dx / canvas.clientWidth) * cam.left * 2,
                    v = ((dy / canvas.clientWidth) * cam.left * 2) / Math.sin(el);
                center = [
                    pointer[4][0] + u * Math.cos(az) + v * Math.sin(az),
                    pointer[4][1] - u * Math.sin(az) + v * Math.cos(az),
                ].map((q, i) => Math.min(i === 0 && deckVisible() ? 14 : 7, Math.max(-7, q)));
            } else {
                az = pointer[2] - dx * 0.007;
                el = Math.min(1.48, Math.max(0.43, pointer[3] + dy * 0.005));
            }
        } else if (!plantingTray && !garden?.compare && garden?.brush !== 'walk' && tool !== 'move' && (pointer[7] < 200 || onDeck(pointer[7])) && Math.hypot(dx, dy) > 5) {
            const n = tool === 'hand' ? pick(e) : hit(e),
                last = drag.at(-1);
            if (last !== undefined && onDeck(last) === onDeck(n) && (onDeck(n) || (n >= 0 && n < 192))) {
                let x = last % 16,
                    y = last >> 4;
                while (x !== n % 16 || y !== n >> 4) {
                    x += Math.sign((n % 16) - x);
                    y += Math.sign((n >> 4) - y);
                    trace(y * 16 + x);
                }
            } else {
                trace(n);
            }
        }
    };
    function stopDrag() {
        for (const m of marks) {
            world.remove(m);
        }
        preview.forEach((o) => (o.visible = false));
        marks.length = 0;
        frames.invalidate();
        pointer = null;
        drag = null;
        cursor.visible = false;
        focusClear();
    }
    canvas.onpointerleave = () => {
        preview.forEach((o) => (o.visible = false));
        frames.invalidate();
        cursor.visible = false;
        focusClear();
    };
    canvas.onpointercancel = stopDrag;
    canvas.onpointerup = (e) => {
        const old = pointer,
            batchCells = drag;
        stopDrag();
        if (!old || old[6]) {
            return;
        }
        const n = old[7];
        if (plantingTray) {
            toggleStubble(n);
            return;
        }
        if (garden) {
            if (gardenPlot(n)) {
                gardenPaint(batchCells.length ? batchCells : [n]);
            }
            return;
        }
        if (n === stationId) {
            openPanel('ride');
            return;
        }
        if (n === skiffId) {
            handleAction('skiff/open');
            return;
        }
        if (n === shoreId) {
            handleAction('shore/open');
            return;
        }
        if (n === bakeryId) {
            handleAction('bake/open');
            return;
        }
        if (n === beaconId) {
            if (!deckFocus) {
                visitDeck(true);
            }
            openPanel('book');
            return;
        }
        if (onDeck(n)) {
            if (batchCells.length > 1) {
                batch(batchCells);
            } else {
                useAt(n);
            }
            return;
        }
        if (n >= 210) {
            visitFlag(n - 210);
            return;
        }
        if (n === 209) {
            openPanel('book');
            return;
        }
        if (n === 208) {
            openCart();
            return;
        }
        if (n === 207) {
            focusClear();
            planIrrigation('canals');
            return;
        }
        if (n >= 200) {
            openPanel(['gear', 'farm', 'coop', 'market', 'book', 'dock'][n - 201]);
            return;
        }
        if (batchCells.length > 1) {
            batch(batchCells);
        } else {
            useAt(batchCells[0] ?? n);
        }
    };
    canvas.onwheel = (e) => {
        e.preventDefault();
        scale = Math.max(farm.deck ? 0.58 : 0.71, Math.min(3.45, scale * Math.exp(-e.deltaY * 0.0018)));
        size();
    };

    return {
        syncFrames: frames.sync,
        redrawCrops() {
            updateCrops();
            frames.invalidate();
        },
        markSoil(selected, plots) {
            effects.markSoil(selected, plots);
            frames.invalidate();
        },
        scatter(plots, mode) {
            effects.scatter(plots, mode);
            frames.invalidate();
        },
        redrawGarden() {
            if (gardenLayer) {
                drawGardenLayer();
                insects.scan();
                cursor.visible = false;
                preview.forEach((tile) => tile.visible = false);
                frames.invalidate();
            }
        },
        isOnRight(plot) {
            const [x, z] = plot == null ? [3.7, -2.27] : coords(plot);
            return vector(x, 0.6, z).project(cam).x > 0;
        },
        refreshTicket() {
            frames.invalidate();
        },
        reframe() {
            stopDrag();
            size();
        },
        reset() {
            setGardenCamera(deckFocus);
            size();
        },
        zoom(k) {
            scale = Math.min(3.45, Math.max(farm.deck ? 0.58 : 0.67, scale * k));
            size();
        },
        snap() {
            gl.render(world, cam);
            const link = document.createElement('a');
            link.download = '麦穗湾 · 农场.png';
            link.href = canvas.toDataURL('image/png');
            link.click();
        },
        dispose(keep = false) {
            frames.dispose();
            ro.disconnect();
            const materials = new Set(),
                geometry = new Set(Object.values(geos));
            world.traverse((m) => {
                if (m.geometry) {
                    geometry.add(m.geometry);
                }
                if (m.material) {
                    materials.add(m.material);
                }
                if (m.isInstancedMesh) {
                    m.dispose();
                }
            });
            geometry.delete(floor);
            geometry.forEach((o) => o.dispose());
            materials.forEach((o) => o.dispose());
            lights?.dispose();
            sun.shadow.dispose();
            if (!keep) {
                floor.dispose();
                dist.dispose();
                terrain = null;
                gl.dispose();
                gl.forceContextLoss();
                sharedGL = null;
                canvas.remove();
            }
        },
    };
}
