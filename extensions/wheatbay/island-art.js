// 卡片、放大视图与岛上实体使用相同的部件坐标。尺寸统一取完整宽、高、深。
function localParts(item) {
    const parts = [];
    const color = IslandItems.colors[item.color] || '#ffc447';
    const wood = '#96512d',
        brass = '#dd942e',
        cream = '#fff2ad',
        ink = '#283740',
        green = '#5c9253';
    function add(shape, paint, x, y, z, width, height, depth, roll = 0, pitch = 0, yaw = 0) {
        parts.push({shape, paint, x, y, z, width, height, depth, pitch, yaw, roll});
    }
    const variant = item.variant || 0;
    if (item.kind === 'rabbit') {
        add('sphere', color, 0, .43, -.1, .78, .8, .94);
        add('sphere', cream, 0, .45, .13, .62, .68, .59);
        add('sphere', color, 0, .86, .23, .84, .71, .71);
        add('sphere', cream, 0, .39, -.56, .32, .32, .32);
        add('gem', '#df8372', 0, .79, .6, .096, .075, .068);
        for (const side of [-1, 1]) {
            const angle = side * (10 + variant * 6);
            add('sphere', color, side * .22, 1.35, .16, .235, .76, .23, -angle);
            add('sphere', '#f4ac9a', side * .22, 1.37, .229, .14, .56, .14, -angle);
            add('sphere', ink, side * .19, .91, .539, .098, .115, .083);
            add('sphere', '#ffffff', side * .18, .939, .57, .037, .04, .037);
            add('sphere', cream, side * .08, .75, .55, .17, .137, .127);
            add('sphere', color, side * .33, .27, -.18, .33, .43, .55);
            add('sphere', cream, side * .185, .105, .29, .22, .21, .41);
        }
        add('tube', '#468e88', 0, .617, .126, .705, .083, .66);
        add('gem', brass, 0, .61, .466, .124, .139, .09);
        return parts;
    }
    if (item.kind === 'lotus') {
        const petals = 8 + variant;
        add('tube', '#407759', 0, .045, 0, 1.35, .085, 1.35);
        for (let i = 0; i < petals; i++) {
            const angle = i * 360 / petals;
            const radians = angle * Math.PI / 180;
            const side = Math.sin(radians);
            const front = Math.cos(radians);
            add('sphere', green, .45 * side, .09, .45 * front, .43, .08, .64, 0, 0, angle);
            add('sphere', color, .31 * side, .245, .31 * front, .29, .14, .68, 0, -22, angle);
            add('sphere', cream, .19 * side, .33, .19 * front, .19, .12, .52, 0, -49, angle);
        }
        add('sphere', brass, 0, .37, 0, .31, .21, .31);
        return parts;
    }
    if (item.kind === 'fountain') {
        add('tube', '#697b8a', 0, .07, 0, 1.35, .14, 1.35);
        add('tube', color, 0, .19, 0, 1.27, .17, 1.27);
        add('tube', '#63ceea', 0, .279, 0, 1.16, .045, 1.16);
        add('tube', cream, 0, .5, 0, .235, .48, .235);
        add('tube', color, 0, .745, 0, .73, .12, .73);
        add('tube', '#63ceea', 0, .813, 0, .66, .025, .66);
        add('gem', brass, 0, .875, 0, .19, .16, .19);
        const streams = 6 + variant;
        for (let i = 0; i < streams; i++) {
            const angle = i * Math.PI * 2 / streams;
            const side = Math.sin(angle);
            const front = Math.cos(angle);
            add('tube', '#8ae8fb', side * .355, .535, front * .355, .047, .53, .047);
            add('sphere', '#ddfaff', side * .355, .307, front * .355, .18, .054, .18);
            add('gem', brass, side * .627, .184, front * .627, .104, .105, .104);
        }
        return parts;
    }
    if (item.kind === 'apple') {
        add('tube', wood, 0, .409, 0, .17, .819, .17);
        for (const side of [-1, 1]) {
            add('tube', wood, side * .16, .615, 0, .091, .56, .09, -side * 42);
            add('sphere', green, side * .248, .842, 0, .87, .74, .974);
        }
        add('sphere', '#84aa4c', 0, 1.15, 0, .935, .79, .918);
        const fruit = 9 + variant;
        for (let i = 0; i < fruit; i++) {
            const angle = i * 2 * Math.PI / fruit;
            const radius = i % 2 ? .423 : .533;
            const x = radius * Math.sin(angle);
            const z = radius * Math.cos(angle);
            const y = i % 2 ? 1.19 : .87;
            add('sphere', color, x, y, z, .213, .205, .216);
            add('sphere', '#346e48', x + .045, y + .109, z, .128, .046, .063, 28);
        }
        return parts;
    }
    if (item.kind === 'pine' || item.kind === 'tree') {
        add('tube', wood, 0, 0.35, 0, 0.16, 0.7, 0.16);
        if (item.kind === 'pine') {
            add('cone', '#22674f', 0, 0.69, 0, 1.04, 0.88, 1.04);
            add('cone', '#328863', 0, 1.02, 0, 0.85, 0.81, 0.85);
            add('cone', '#69ad70', 0, 1.31, 0, 0.61, 0.68, 0.61);
        } else {
            add('sphere', '#488450', -0.19, 0.76, -0.12, 0.95, 0.81, 0.85);
            add('sphere', '#7dad4f', 0.24, 0.82, 0.12, 0.82, 0.82, 0.83);
            add('sphere', '#9bc85c', -0.04, 1.15, 0, 0.89, 0.79, 0.92);
        }
        return parts;
    }
    if (item.kind === 'beacon') {
        for (let i = 0; i < 5; i++) {
            const width = 0.72 - i * 0.07;
            add('tube', i % 2 ? '#cf4938' : cream, 0, 0.13 + i * 0.25, 0, width, 0.26, width);
        }
        add('tube', ink, 0, 1.29, 0, 0.64, 0.09, 0.64);
        add('tube', brass, 0, 1.46, 0, 0.4, 0.28, 0.4);
        add('cone', '#cf4938', 0, 1.71, 0, 0.65, 0.25, 0.65);
        return parts;
    }
    if (item.kind === 'duck') {
        add('tube', wood, 0, 0.08, 0, 1.25, 0.14, 1.15);
        add('tube', brass, 0, 0.165, 0, 1.22, 0.05, 1.14);
        add('sphere', color, 0, 0.56, -0.09, 1.23, 0.88, 1.38);
        add('sphere', cream, 0, 0.52, 0.25, 0.99, 0.76, 1.05);
        add('cone', color, 0, 0.72, -0.73, 0.44, 0.6, 0.4, 0, -57);
        add('sphere', color, 0, 1.12, 0.25, 0.94, 0.9, 0.93);
        add('sphere', '#f67e2f', 0, 0.99, 0.72, 0.48, 0.15, 0.39);
        add('sphere', '#ca5228', 0, 0.96, 0.72, 0.44, 0.07, 0.36);
        add('tube', wood, 0, 1.557, 0.25, 0.28, 0.066, 0.28);
        add('ring', brass, 0, 1.76, 0.25, 0.47, 0.47, 0.075);
        for (const sign of [-1, 1]) {
            add('sphere', ink, 0.266 * sign, 1.16, 0.619, 0.106, 0.128, 0.092);
            add('sphere', '#ffffff', 0.27 * sign, 1.189, 0.659, 0.034, 0.033, 0.03);
            add('sphere', '#ff963e', sign * 0.341, 1.04, 0.546, 0.134, 0.054, 0.085, 0, 0, sign * 41);
            add('sphere', '#ffb22b', sign * 0.54, 0.64, -0.12, 0.26, 0.49, 0.84, 0, -16);
            for (let n = 0; n < 3; n++) {
                add('sphere', '#ffdb61', sign * 0.63, 0.54 + 0.08 * n, -0.23, 0.098, 0.095, 0.47, 0, -15);
            }
            add('sphere', brass, sign * 0.193, 0.467, 0.712, 0.035, 0.55, 0.066, -sign * 6);
        }
        add('ring', brass, 0, 0.21, 0, 1.16, 0.98, 0.042, 0, 90);
        return parts;
    }
    if (item.kind === 'float' || item.kind === 'lamp') {
        add('tube', wood, 0, 0.07, 0, 0.87, 0.13, 0.87);
        add('tube', cream, 0, 0.54, 0, 0.63, 0.88, 0.63);
        for (let i = 0; i < 8; i++) {
            const angle = (i * Math.PI) / 4;
            add('tube', brass, Math.sin(angle) * 0.34, 0.55, Math.cos(angle) * 0.34, 0.031, 0.92, 0.031);
        }
        add('cone', color, 0, 1.12, 0, 1.04, 0.45, 1.04);
        add('ring', wood, 0, 1.39, 0, 0.32, 0.32, 0.055);
    } else if (
        IslandItems.isSeed(item.kind) ||
        item.kind === 'wheat' ||
        item.kind === 'carrot' ||
        item.kind === 'bloom'
    ) {
        for (const sign of [-1, 0, 1]) {
            const x = sign * (0.24 + variant * .025);
            add('tube', green, x, 0.55, 0, 0.036, 1, 0.036);
            if (item.kind === 'carrot' || item.kind === 'root') {
                add('cone', item.kind === 'root' ? color : '#ff872c', x, 0.38, 0, 0.23, 0.75, 0.23, 180);
                if (item.kind === 'root') {
                    for (const side of [-1, 1]) {
                        add('sphere', '#89be59', x + side * .066, .95, .06, .11, .53, .15, -side * (21 + variant * 4));
                        add('sphere', cream, x + side * .041, .564, .079, .047, .022, .019);
                    }
                }
                add('sphere', green, x, 0.86, 0, 0.17, 0.46, 0.22, sign * 24);
            } else {
                for (let i = 0; i < 6; i++) {
                    add(
                        'sphere',
                        color,
                        x + (i % 2 ? -0.049 : 0.049),
                        0.75 + 0.078 * i,
                        0,
                        0.093,
                        0.217,
                        0.12,
                        i % 2 ? 33 : -33,
                    );
                }
                add('sphere', green, x - 0.08, 0.51, 0, 0.08, 0.32, 0.15, 39);
            }
        }
    } else if (item.kind === 'hen') {
        add('sphere', color, 0, 0.51, 0, 0.89, 0.79, 1);
        add('sphere', color, 0, 0.95, 0.31, 0.54, 0.54, 0.54);
        add('sphere', '#e5492e', 0, 1.22, 0.3, 0.17, 0.23, 0.37);
        add('cone', '#f39823', 0, 0.91, 0.62, 0.17, 0.2, 0.17, 0, 90);
        for (const side of [-1, 1]) {
            add('sphere', ink, side * 0.16, 0.99, 0.51, 0.063, 0.067, 0.068);
            add('tube', brass, side * 0.18, 0.14, 0, 0.056, 0.27, 0.056);
            add('sphere', cream, 0.4 * side, 0.56, -0.08, 0.2, 0.42, 0.62);
        }
    } else if (item.kind === 'fence') {
        for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) {
            add('box', color, x, 0.29, 0, 0.136, 0.56, 0.11);
            add('cone', color, x, 0.631, 0, 0.157, 0.134, 0.15);
        }
        for (const y of [0.2, 0.45]) {
            add('box', wood, 0, y, 0.081, 1, 0.08, 0.08);
        }
    } else if (item.kind === 'path') {
        for (const x of [-0.24, 0.24]) {
            for (const z of [-0.24, 0.24]) {
                add('box', color, x, 0.065, z, 0.45, 0.13, 0.45);
            }
        }
    } else {
        const mill = item.kind === 'mill';
        const timber = mill || item.kind === 'coop';
        add('box', timber ? '#e9ac6c' : '#87c9d1', 0, 0.35, 0, 0.98, 0.67, 0.82);
        for (const side of [-1, 1]) {
            add('box', timber ? '#bd5139' : color, side * 0.265, 0.81, 0, 0.665, 0.09, 1, -side * 30);
            for (const z of [-0.42, 0.42]) {
                add('box', wood, side * 0.47, 0.35, z, 0.053, 0.7, 0.054);
            }
        }
        add('box', wood, 0, 0.265, 0.438, 0.37, 0.53, 0.045);
        if (item.kind === 'barn') {
            for (const side of [-1, 1]) {
                add('box', cream, 0, .273, .47, .035, .57, .046, side * 34);
                add('box', cream, side * .205, .27, .46, .036, .54, .044);
                add('box', ink, side * .33, .457, .42, .144, .18, .036);
                add('box', cream, side * .33, .457, .442, .02, .18, .024);
                add('box', cream, side * .33, .457, .442, .144, .02, .023);
            }
            add('box', wood, 0, .676, 0, .91, .19, .81);
            add('box', color, 0, .831, 0, .403, .2, .8);
            add('ring', brass, 0, .733, .426, .187, .187, .039);
            add('box', wood, 0, .963, 0, .104, .091, 1.06 + variant * .07);
        }
        if (mill) {
            for (const angle of [-45, 45]) {
                add('box', cream, 0, 0.71, 0.56, 0.12, 1.42, 0.06, angle);
            }
            add('sphere', wood, 0, 0.71, 0.61, 0.22, 0.22, 0.18);
        }
    }
    // 旧定稿保留原有轮廓，新备选按款式增加实体花纹和构件。
    if (Number.isInteger(item.variant)) {
        const count = 6 + variant;
        for (let i = 0; i < count; i++) {
            const fraction = i / count;
            const angle = fraction * Math.PI * 2;
            const x = .29 * Math.sin(angle);
            const z = .29 * Math.cos(angle);
            if (item.kind === 'path') {
                add('gem', cream, x, .14, z, .12, .036, .12);
                add('box', brass, x * .56, .14, z * .56, .044, .029, .125, 0, 0, 360 * fraction);
            } else if (item.kind === 'fence') {
                add('gem', brass, fraction - .42, .45, .128, .074, .073, .05);
            } else if (item.kind === 'lamp' || item.kind === 'float') {
                add('gem', brass, x * 1.47, 1.005, z * 1.47, .09, .17, .09);
            } else if (item.kind === 'hen') {
                add('sphere', cream, x, .5, z * 1.53, .132, .21, .14);
            } else if (item.kind === 'shed') {
                add('box', cream, fraction * .82 - .38, .546, .412, .027, .25, .047);
                add('tube', green, fraction * .82 - .38, .108, -.465, .098, .212, .098);
            }
        }
    }
    return parts;
}

function collectible(item, mode = 'island') {
    const T = THREE;
    const root = new T.Group();
    // 六种 Blender 母件沿用历史全宽与轴向。只读几何共享，颜色和动作始终按原部件索引保存。
    const source = {geos: {}};
    const pieces = item.parts || localParts(item);
    const tracks = IslandMotion.resolve(item, pieces);
    const metal = new Set(tracks.filter(track => track.effect === 'glint').flatMap(track => track.targets));
    const batches = new Map();
    const slots = [];
    const carrier = new T.Group();
    const origin = new T.Group();
    root.add(carrier);
    carrier.add(origin);
    pieces.forEach((part, index) => {
        const key = part.shape + (metal.has(index) ? '-metal' : '');
        if (!batches.has(key)) {
            batches.set(key, []);
        }
        batches.get(key).push(index);
    });
    for (const list of batches.values()) {
        const shape = pieces[list[0]].shape;
        const material = new T.MeshStandardMaterial(metal.has(list[0])
            ? {roughness: 0.28, metalness: 0.56}
            : {roughness: 0.63, metalness: 0.07});
        const geometry = harborGeometry(source, 'craft_' + shape, true);
        const mesh = new T.InstancedMesh(geometry, material, list.length);
        list.forEach((partIndex, index) => {
            const part = pieces[partIndex];
            const pose = new T.Object3D();
            pose.position.set(part.x, part.y, part.z);
            pose.rotation.set(...[part.pitch, part.yaw, part.roll].map(T.MathUtils.degToRad));
            pose.scale.set(part.width, part.height, part.depth);
            pose.updateMatrix();
            mesh.setMatrixAt(index, pose.matrix);
            mesh.setColorAt(index, new T.Color(part.paint));
            slots[partIndex] = {mesh, index, rest: pose.matrix, pose: new T.Matrix4()};
        });
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        origin.add(mesh);
    }
    const bounds = new T.Box3().setFromObject(root);
    const span = bounds.getSize(new T.Vector3());
    const center = bounds.getCenter(new T.Vector3());
    origin.position.set(-center.x, -bounds.min.y, -center.z);
    root.userData.span = span;
    if (mode !== 'thumbnail') {
        root.userData.motion = itemEffects.attach({
            root, carrier, origin, parts: pieces, slots,
            span: Math.max(span.x, span.y, span.z), preview: mode === 'preview',
        }, tracks);
    }
    return root;
}
function placeCollectible(scene, item, x, y, z, width, maximum, index = null) {
    const body = collectible(item);
    const size = body.userData.span;
    body.scale.setScalar(Math.min(width / Math.max(size.x, size.z), maximum / size.y));
    body.position.set(x, y, z);
    body.rotation.y = -0.38;
    scene.world.add(body);
    scene.collectibles.set(index, body);
    return body;
}

const preview = (() => {
    let renderer;
    let close;
    let resume;
    const T = THREE;
    let starLayer;
    function createStarLayer() {
        // 星点只随拖动产生轻微视差，静止时不占用动画帧。
        const stars = document.createElement('canvas');
        stars.className = 'stars';
        stars.width = 1120;
        stars.height = 800;
        const brush = stars.getContext('2d');
        for (let index = 1; index <= 148; index++) {
            const x = (index * 733.648) % stars.width;
            const y = ((((Math.sin(index * 42) * 43218.17) % 1) + 1) % 1) * stars.height;
            const bright = index % 7 === 0;
            brush.fillStyle = bright ? '#fff4dbcf' : '#dce5ff84';
            brush.beginPath();
            brush.arc(x, y, bright ? 2 : 1.25, 0, Math.PI * 2);
            brush.fill();
        }
        return stars;
    }
    function disposeModel(model) {
        model.traverse((child) => {
            if (child.isMesh) {
                if (!harborMeta.has(child.geometry)) child.geometry.dispose();
                child.material.dispose();
            }
            if (child.isInstancedMesh) {
                child.dispose();
            }
        });
    }
    function displayModel(world, item, mode) {
        const model = ((item.basic || item.portBuilding) && scene?.buildingPreview?.(item.kind, item.upgraded)) ||
            collectible(item, mode);
        const pivot = new T.Group();
        pivot.add(model);
        model.position.y = -model.userData.span.y / 2;
        const tilt = ['lotus', 'path'].includes(item.kind) ? .52 : .23;
        pivot.rotation.set(tilt, -0.55, 0, 'YXZ');
        world.add(pivot);
        return pivot;
    }
    function studio() {
        const world = new T.Scene();
        const key = new T.DirectionalLight('#fff2dc', 2.4);
        key.position.set(-3, 6, 4);
        const rim = new T.DirectionalLight('#d1deff', 1.85);
        rim.position.set(2, 2, -4);
        world.add(key, rim, new T.HemisphereLight('#fff9ec', '#a6abc2', 1.5));
        return world;
    }
    // 一次只渲染当前页的缩略图，复制到静态画布后释放模型。与大图共用同一个 WebGL 上下文。
    function thumbnails(slots, models) {
        renderer ??= new T.WebGLRenderer({alpha: true, antialias: true});
        renderer.setPixelRatio(1);
        renderer.setSize(240, 200, false);
        const world = studio();
        const camera = new T.OrthographicCamera(-1.2, 1.2, 1, -1, 0.01, 100);
        camera.position.z = 8;
        slots.forEach((slot, i) => {
            const pivot = displayModel(world, models[i], 'thumbnail');
            const size = pivot.children[0].userData.span;
            pivot.scale.setScalar(1.47 / Math.max(size.x, size.y, size.z));
            renderer.render(world, camera);
            slot.getContext('2d').drawImage(renderer.domElement, 0, 0);
            world.remove(pivot);
            disposeModel(pivot);
        });
    }
    let dailyCard;
    let delayed = null;
    function mount(element, item) {
        if (delayed) {
            cancelAnimationFrame(delayed);
            delayed = null;
        }
        // 新建第二个 WebGL 上下文会阻塞首帧。实际画好岛屿后再绘制今日物品。
        if (!renderer && !sharedGL?.info.render.frame && element?.closest('#panel.todayCard')) {
            function afterIsland() {
                if (!element.isConnected || document.getElementById('album').open) {
                    delayed = null;
                    return;
                }
                if (!sharedGL?.info.render.frame) {
                    delayed = requestAnimationFrame(afterIsland);
                    return;
                }
                delayed = requestAnimationFrame(() => {
                    delayed = null;
                    if (element.isConnected && !document.getElementById('album').open) display(element, item);
                });
            }
            delayed = requestAnimationFrame(afterIsland);
            return;
        }
        display(element, item);
    }
    function display(element,item) {
        // 回岛、刷新余额或切页后今日物品没变，沿用已绘制的卡片和转台。
        const key = item?.date && element?.closest('#panel.todayCard') ? JSON.stringify(item) : null;
        if (key && dailyCard?.key === key && !document.getElementById('showcase').open) {
            element.replaceWith(dailyCard.element);
            resume?.();
            return;
        }
        close?.();
        dailyCard = key ? {element,key} : null;
        if (!element) {
            return;
        }
        renderer ??= new T.WebGLRenderer({alpha: true, antialias: true});
        const canvas = renderer.domElement;
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        const world = studio();
        const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
        camera.position.set(0, 0, 8);
        const pivot = displayModel(world, item, 'preview');
        const {motion, span: size} = pivot.children[0].userData;
        const slot = element.querySelector('.turntable');
        const stars = (starLayer ??= createStarLayer());
        slot.append(stars);
        slot.append(canvas);
        let zoom = 1;
        function paint() {
            const width = slot.clientWidth;
            const height = slot.clientHeight;
            if (!width || !height) {
                return;
            }
            const aspect = width / height;
            const extent = (Math.max(size.y, size.x, size.z) * 0.63) / zoom;
            camera.top = extent * Math.max(1, 1 / aspect);
            camera.bottom = -camera.top;
            camera.left = -camera.top * aspect;
            camera.right = -camera.left;
            camera.updateProjectionMatrix();
            if (
                canvas.width !== Math.floor(width * renderer.getPixelRatio()) ||
                canvas.height !== Math.floor(height * renderer.getPixelRatio())
            ) {
                renderer.setSize(width, height, false);
            }
            stars.style.transform =
                'translate(' + 2 * Math.sin(pivot.rotation.y) + '%, ' + 2 * Math.sin(pivot.rotation.x) + '%)';
            renderer.render(world, camera);
        }
        const watch = new ResizeObserver(paint);
        watch.observe(slot);
        const dialog = document.getElementById('showcase');
        const controls = new AbortController();
        const options = {signal: controls.signal};
        let holder, sibling;
        function toggle() {
            if (dialog.open) {
                dialog.close();
            } else {
                holder = element.parentNode;
                sibling = element.nextSibling;
                dialog.append(element);
                dialog.showModal();
                dialog.focus({preventScroll: true});
            }
        }
        element.querySelector('button').onclick = toggle;
        dialog.addEventListener(
            'close',
            () => {
                holder.insertBefore(element, sibling?.parentNode === holder ? sibling : null);
                zoom = 1;
                paint();
            },
            options,
        );
        // 预览只驱动当前大图。拖拽与滚轮仍即时绘制，静止的等待间隔不重画。
        let seconds = 0;
        let previous = 0;
        let frame = null;
        let visible = true;
        let night = islandTimeAt(Date.now()).phase === 'night';
        function animate(now) {
            frame = requestAnimationFrame(animate);
            if (now - previous < 1000 / 30 - 1) {
                return;
            }
            seconds += Math.min(0.1, (now - previous) / 1000);
            previous = now;
            if (motion.update(seconds, night, true)) {
                renderer.render(world, camera);
            }
        }
        resume = () => {
            night = islandTimeAt(Date.now()).phase === 'night';
            const paused = !motion || !visible || document.hidden || !farmForeground || reducedMotion.matches || !elementInFront();
            if (paused) {
                cancelAnimationFrame(frame);
                frame = null;
            } else if (frame === null) {
                previous = performance.now();
                frame = requestAnimationFrame(animate);
            }
        };
        function elementInFront() {
            return document.getElementById('atlas').hidden &&
                (!document.getElementById('album').open || !!element.closest('dialog'));
        }
        const visibility = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            resume?.();
        });
        visibility.observe(slot);
        document.addEventListener('visibilitychange', resume, options);
        if (!reducedMotion.matches) {
            motion?.trigger(0, true);
        }
        motion?.update(0, night, true);
        resume();
        let start;
        canvas.onpointerdown = (event) => {
            canvas.setPointerCapture(event.pointerId);
            start = {x: event.clientX, y: event.clientY, rx: pivot.rotation.x, ry: pivot.rotation.y};
        };
        canvas.onpointermove = (event) => {
            if (!start) {
                return;
            }
            pivot.rotation.y = start.ry + (event.clientX - start.x) * 0.016;
            pivot.rotation.x = Math.max(-1.5, Math.min(1.5, start.rx + (event.clientY - start.y) * 0.014));
            paint();
        };
        canvas.onpointerup = (event) => {
            if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 4) {
                if (!reducedMotion.matches) {
                    motion?.trigger(seconds);
                }
                toggle();
            }
            start = null;
        };
        canvas.onpointercancel = () => (start = null);
        canvas.addEventListener(
            'wheel',
            (event) => {
                event.preventDefault();
                zoom = Math.max(0.65, Math.min(1.65, zoom * Math.exp(-event.deltaY * 0.0015)));
                paint();
            },
            {passive: false, signal: controls.signal},
        );
        paint();
        close = () => {
            cancelAnimationFrame(frame);
            resume = null;
            visibility.disconnect();
            controls.abort();
            watch.disconnect();
            if (dialog.open) {
                dialog.close();
            }
            element.remove();
            disposeModel(pivot);
            canvas.onpointerdown = canvas.onpointermove = canvas.onpointerup = canvas.onpointercancel = null;
            close = null;
        };
    }
    return {mount, thumbnails, sync: () => resume?.()};
})();
