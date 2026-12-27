// 在本岛首次使用到具体模型时，按有效材质展开几何。
const harborPool = new Map();
const harborMeta = new WeakMap();
const harborWhite = 0xffffff;

function harborMesh(spec, snow, bright, paint, colors, layer) {
    const {vertices, count, min, step, groups, offset} = spec;
    const Index = vertices > 65535 ? Uint32Array : Uint16Array;
    const faces = new Index(harborBytes, offset, count);
    const offsets = new Uint16Array(harborBytes, offset + faces.byteLength, vertices * 3);
    const normals = new Int8Array(harborBytes, offset + faces.byteLength + offsets.byteLength, vertices * 3);
    const active = [];
    let v = 0,
        f = 0,
        size = 0,
        length = 0;
    for (const [name, n, indices, r, g, b] of groups) {
        const glass = name.startsWith('glass') && bright;
        const glow = name.startsWith('glow') || glass;
        if (
            (layer !== 'living' || !name.startsWith('joint_anchor.')) &&
            (layer !== 'anchor' || name.startsWith('joint_anchor.')) &&
            (!name.startsWith('snow') || snow) &&
            (!colors.growing || !(name.startsWith('fruit') || name.startsWith('harvest'))) &&
            (layer === 'plain' || layer === 'full' || glow === (layer === 'lit'))
        ) {
            const tint = new THREE.Color(r, g, b);
            if (name === 'coral.main' && paint)
                tint.set(['#fc685c', '#ff8863', '#bf4695', '#dc3940', '#f489ae'][paint]);
            if (name.startsWith('treeLeaf') && colors.season === 1) tint.lerp(new THREE.Color('#157044'), .45);
            if (name.startsWith('treeLeaf') && colors.season === 2) tint.lerp(new THREE.Color('#f49d1c'), .69);
            if (name.startsWith('treeLeaf') && colors.season === 3) tint.lerp(new THREE.Color('#629b77'), 0.38);
            if (Object.hasOwn(colors, name)) tint.set(colors[name]);
            if (glass) tint.set('#ffdb83');
            active.push({v, f, n, indices, tint});
            size += n;
            length += indices;
        }
        v += n;
        f += indices;
    }
    if (!size) return null;
    const mesh = new THREE.BufferGeometry();
    const position = new Float32Array(size * 3);
    const normal = new Int8Array(size * 3);
    const color = new Uint8Array(size * 3);
    const index = new Index(length);
    let base = 0,
        next = 0;
    for (const {v, f, n, indices, tint} of active) {
        const pigment = tint.toArray().map(x => Math.round(255 * THREE.MathUtils.clamp(x, 0, 1)));
        for (let axis = 0; axis < 3; axis++) {
            let src = axis * vertices + v;
            const origin = min[axis],
                unit = step[axis];
            for (let dst = base * 3 + axis; dst < (base + n) * 3; dst += 3, src++) {
                position[dst] = origin + offsets[src] * unit;
                normal[dst] = normals[src];
                color[dst] = pigment[axis];
            }
        }
        // 差值索引在材质边界重新起算。回写同宽整数即恢复原始索引。
        let previous = base;
        for (let k = 0; k < indices; k++) {
            index[next] = previous + faces[f + k];
            previous = index[next++];
        }
        base += n;
    }
    mesh.setAttribute('position', new THREE.BufferAttribute(position, 3));
    mesh.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
    if (layer !== 'plain') mesh.setAttribute('color', new THREE.BufferAttribute(color, 3, true));
    mesh.setIndex(new THREE.BufferAttribute(index, 1));
    // 量化区间覆盖所有材质与积雪。无需首次显示时再扫描整份顶点缓冲。
    const diagonal = new THREE.Vector3(...step).multiplyScalar(65535);
    mesh.boundingSphere = new THREE.Sphere(
        new THREE.Vector3(...min).addScaledVector(diagonal, 0.5),
        diagonal.length() * 0.5,
    );
    return mesh;
}

// 同色的多个实例只上传一份几何，窗灯和自发光单独成批，入冬后即使雪停也保留积雪。
function harborPart(scene, id, layer, paint = 0, palette = {}) {
    const files = harborFiles[id];
    if (!files) throw Error('缺少 Blender 模型 ' + id);
    const snow =
        (scene.weather === 'snow' || scene.season === 3) && scene.region !== 3 && !scene.preview && files[0].groups.some(([name]) => name.startsWith('snow'));
    const bright = !!scene.bright && files[0].groups.some(([name]) => name.startsWith('glass'));
    const season = files[0].groups.some(([name]) => name.startsWith('treeLeaf')) ? scene.season : 0;
    const colors = {...palette, season};
    const key = 'harbor_' + id + '/' + layer + '/' + +snow + +bright + (paint || 0) + '/' + JSON.stringify(colors);
    const slot = scene.preview ? key + '/preview' : key;
    if (scene.geos[slot]) return slot;
    let meta = harborPool.get(key);
    if (!meta) {
        const reduced = Boolean(files[1] && layer === 'solid');
        const levels = [];
        const span = Math.max(...files[0].step) * 65535;
        meta = {
            key,
            reduced,
            levels,
            span,
            plain: layer === 'plain',
            read(level) {
                if (levels[level] === undefined) {
                    const mesh = harborMesh(files[level], snow, bright, paint, colors, layer);
                    if (mesh) harborMeta.set(mesh, meta);
                    levels[level] = mesh;
                }
                return levels[level];
            },
        };
        harborPool.set(key, meta);
    } else {
        harborPool.delete(key);
        harborPool.set(key, meta);
    }
    // 全岛起步只解码可见规格。转台、建造预览和近景总是可以独立取到完整母件。
    const low = meta.reduced && scene.port && !scene.preview && cameraState.scale < 2;
    const geometry = (low && meta.read(1)) || meta.read(0);
    if (!geometry) return null;
    scene.geos[slot] = geometry;
    return slot;
}

function harborGeometry(scene, id, plain = false) {
    return scene.geos[harborPart(scene, id, plain ? 'plain' : 'full')];
}

function harborModel(scene, id, paint = 0, colors = {}, pose = []) {
    const [x = 0, y = 0, z = 0, width = 1, height = 1, depth = 1, rx = 0, ry = 0, rz = 0] = pose;
    const solid = harborPart(scene, id, 'solid', paint, colors);
    if (solid) scene.shape(solid, x, y, z, width, height, depth, harborWhite, rx, ry, rz);
    if (
        harborFiles[id][0].groups.some(
            ([name]) => name.startsWith('glow') || (scene.bright && name.startsWith('glass')),
        )
    ) {
        const lit = harborPart(scene, id, 'lit', paint, colors);
        if (lit) scene.shape(lit, x, y, z, width, height, depth, harborWhite, rx, ry, rz, true);
    }
}

// 切换场景后淘汰闲置配色，避免多次换岛和翻图鉴累积 GPU 缓冲。
function harborTrim() {
    let bytes = 0;
    for (const [key, meta] of Array.from(harborPool).reverse()) {
        for (const mesh of meta.levels) {
            if (!mesh) continue;
            bytes += mesh.index.array.byteLength;
            for (const attr of Object.values(mesh.attributes)) bytes += attr.array.byteLength;
        }
        if (bytes <= 32 * 1024 * 1024) continue;
        harborPool.delete(key);
        for (const mesh of meta.levels) mesh?.dispose();
    }
}

// 正交镜头下，同一规格的物体在视野内大小一致。按屏幕占宽切换 Blender 远景件，
// 保留满精度预览。实例裁剪只重排静态批次，不影响可点击的收藏、钟针、风轮和动物。
function harborVisibility({world, cam, gl}) {
    const batches = [];
    const projection = new THREE.Matrix4();
    const point = new THREE.Vector3();
    const transform = new THREE.Matrix4();
    world.updateMatrixWorld();
    world.traverse(mesh => {
        if (!mesh.isInstancedMesh || mesh.instanceMatrix.usage !== THREE.StaticDrawUsage) return;
        const source = mesh.geometry;
        const meta = harborMeta.get(source);
        if (!meta || meta.plain) return;
        let span = 0;
        const clip = mesh.parent === world && mesh.count >= 4 && mesh.count * source.index.count > 9000;
        const balls = clip ? new Float32Array(mesh.count * 4) : null;
        if (!clip && !meta.reduced) return;
        for (let k = 0; k < mesh.count; k++) {
            mesh.getMatrixAt(k, transform);
            point.copy(source.boundingSphere.center).applyMatrix4(transform);
            const factor = transform.getMaxScaleOnAxis();
            const radius = source.boundingSphere.radius * factor;
            span = Math.max(span, meta.span * factor);
            if (clip) {
                point.toArray(balls, k * 4);
                balls[k * 4 + 3] = radius;
            }
        }
        span *= mesh.parent.matrixWorld.getMaxScaleOnAxis();
        mesh.computeBoundingSphere();
        const part = {mesh, meta, span, count: mesh.count, balls};
        if (clip) {
            part.matrices = mesh.instanceMatrix.array.slice();
            part.colors = mesh.instanceColor?.array.slice();
            part.order = new Int32Array(mesh.count);
            for (let i = 0; i < mesh.count; i++) part.order[i] = i;
        }
        batches.push(part);
    });
    let previousZoom, previousYaw, previousEast, previousSouth, previousPitch, previousHeight, previousWidth;
    let previousShadow;
    return function cull() {
        const {scale, yaw, east, south, pitch} = cameraState;
        const shadow = gl.shadowMap.needsUpdate;
        const width = cam.right - cam.left,
            height = cam.top - cam.bottom;
        if (
            scale === previousZoom &&
            yaw === previousYaw &&
            east === previousEast &&
            south === previousSouth &&
            pitch === previousPitch &&
            width === previousWidth &&
            height === previousHeight &&
            previousShadow === shadow
        )
            return;
        previousZoom = scale;
        previousYaw = yaw;
        previousEast = east;
        previousSouth = south;
        previousPitch = pitch;
        previousWidth = width;
        previousHeight = height;
        previousShadow = shadow;
        projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
        const p = projection.elements;
        const pixels = gl.domElement.clientWidth / width;
        for (const {mesh, meta, span, balls, matrices, colors, count, order} of batches) {
            if (meta.reduced) {
                const limit = mesh.geometry === meta.levels[0] ? 78 : 89;
                const small = span * pixels < limit;
                mesh.geometry = (small && meta.read(1)) || meta.read(0);
            }
            if (!balls) continue;
            // 阴影更新帧保留视口外的遮光物。平常只把可见实例拷贝到连续的绘制区间。
            let visible = 0,
                changed = false;
            for (let i = 0; i < count; i++) {
                const k = i * 4;
                if (!shadow && scale > 1.12) {
                    const x = balls[k],
                        y = balls[k + 1],
                        z = balls[k + 2],
                        radius = balls[k + 3];
                    if (
                        Math.abs(p[0] * x + p[4] * y + p[8] * z + p[12]) > 1 + (2 * radius) / width ||
                        Math.abs(p[1] * x + p[5] * y + p[9] * z + p[13]) > 1 + (2 * radius) / height
                    )
                        continue;
                }
                if (order[visible] !== i) {
                    order[visible] = i;
                    changed = true;
                    for (let j = 0; j < 16; j++) mesh.instanceMatrix.array[visible * 16 + j] = matrices[i * 16 + j];
                    if (colors)
                        for (let j = 0; j < 3; j++) mesh.instanceColor.array[visible * 3 + j] = colors[i * 3 + j];
                }
                visible++;
            }
            mesh.count = visible;
            if (changed) {
                mesh.instanceMatrix.needsUpdate = true;
                if (colors) mesh.instanceColor.needsUpdate = true;
            }
        }
    };
}
