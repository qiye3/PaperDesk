const fs = require('node:fs');
const path = require('node:path');

// 构建时解析 Blender 导出的单一静态网格。每个模型独立量化，运行时只解码本岛用到的部件。
function packHarborMesh(data, id) {
    const reject = detail => {
        throw Error('请用 harbor_export.py 重新导出 ' + id + '（' + detail + '）');
    };
    if (
        data.length < 28 ||
        data.readUInt32LE(0) !== 0x46546c67 ||
        data.readUInt32LE(4) !== 2 ||
        data.readUInt32LE(8) !== data.length
    )
        reject('GLB 文件头');
    const end = 20 + data.readUInt32LE(12);
    const doc = JSON.parse(data.toString('utf8', 20, end));
    if (
        doc.meshes.length !== 1 ||
        doc.nodes.length !== 1 ||
        ['matrix', 'rotation', 'translation', 'scale'].some(key => key in doc.nodes[0])
    )
        reject('未应用变换');
    const types = {5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array};
    function read(number, size) {
        const a = doc.accessors[number];
        const view = doc.bufferViews[a.bufferView];
        const ArrayType = types[a.componentType];
        if (view.byteStride || view.buffer || a.sparse || !ArrayType || a.type !== (size === 3 ? 'VEC3' : 'SCALAR')) {
            reject('需要连续的顶点、法线和索引');
        }
        const offset = end + 8 + (view.byteOffset || 0) + (a.byteOffset || 0);
        return new ArrayType(data.buffer, data.byteOffset + offset, size * a.count);
    }
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    let vertices = 0;
    let count = 0;
    const groups = [];
    const parts = doc.meshes[0].primitives.map(p => {
        const v = read(p.attributes.POSITION, 3);
        const n = read(p.attributes.NORMAL, 3);
        const t = read(p.indices, 1);
        if (v.length !== n.length || t.length % 3 || (p.mode ?? 4) !== 4) reject('面不是三角形');
        for (let i = 0; i < v.length; i++) {
            const k = i % 3;
            min[k] = Math.min(min[k], v[i]);
            max[k] = Math.max(max[k], v[i]);
        }
        if (t.some(index => index >= v.length / 3)) reject('面索引越界');
        const material = doc.materials[p.material];
        const rgb = material.pbrMetallicRoughness?.baseColorFactor || [1, 1, 1];
        groups.push([material.name, v.length / 3, t.length, ...rgb.slice(0, 3).map(x => +x.toFixed(6))]);
        vertices += v.length / 3;
        count += t.length;
        return {v, n, t};
    });
    const step = max.map((top, k) => (top - min[k]) / 65535);
    if (!parts.length || !step.every(Number.isFinite)) reject('无效坐标');
    // 按材质连续存放。位置 16 位、单位法线 8 位、局部三角面索引 16 或 32 位。
    const Index = vertices > 65535 ? Uint32Array : Uint16Array;
    const indices = new Index(count);
    const positions = new Uint16Array(vertices * 3);
    const normals = new Int8Array(vertices * 3);
    let i = 0,
        j = 0;
    for (const {v, n, t} of parts) {
        const base = i / 3;
        for (let a = 0; a < v.length; a++, i++) {
            const axis = a % 3;
            // 同一坐标轴连续存放；重复平面、法线和相邻三角面在压缩时可以共享字节。
            const column = axis * vertices + base + Math.floor(a / 3);
            positions[column] = step[axis] ? Math.round((v[a] - min[axis]) / step[axis]) : 0;
            normals[column] = Math.round(Math.min(1, Math.max(-1, n[a])) * 127);
        }
        let previous = 0;
        for (const index of t) {
            indices[j++] = index - previous;
            previous = index;
        }
    }
    const bytes = Buffer.concat([indices, positions, normals].map(array => Buffer.from(array.buffer)));
    return {vertices, count, min, step, groups, bytes};
}

// 资源与脚本分开，避免浏览器把整包顶点数据当作 JS 源码编译或逐段计算脚本摘要。
function packHarborFiles(directory) {
    const parts = [];
    let size = 0;
    function append(bytes) {
        const padding = (4 - (size % 4)) % 4;
        const offset = size + padding;
        parts.push(Buffer.alloc(padding), bytes);
        size = offset + bytes.length;
        return offset;
    }
    function model(file, id) {
        const {bytes, ...spec} = packHarborMesh(fs.readFileSync(file), id);
        return {...spec, offset: append(bytes)};
    }
    const models = {};
    for (const file of fs.readdirSync(directory).sort()) {
        const match = /^harbor_([a-z_]+)\.glb$/.exec(file);
        if (!match) continue;
        const id = match[1];
        const variants = [model(path.join(directory, file), id)];
        const reduced = path.join(directory, 'lod', file);
        if (fs.existsSync(reduced)) variants.push(model(reduced, id));
        models[id] = variants;
    }
    for (const file of fs.readdirSync(path.join(directory, 'lod'))) {
        if (file.endsWith('.glb') && !fs.existsSync(path.join(directory, file)))
            throw Error('远景件缺少原模型 ' + file);
    }
    for (const key of [
        'home',
        'tree',
        'shore',
        'magnolia',
        'alpine',
        'moon',
        'sail',
        'coral',
        'oven',
        'picnic',
        'board',
        'sprig',
        'biscuit',
        'carrot',
        'cane',
        'cheese',
        'citrus',
        'corn',
        'cotton',
        'cowshed',
        'crate',
        'dairy',
        'grinder',
        'jam',
        'kiln',
        'log',
        'loom',
        'nest',
        'omelet',
        'pavilion',
        'pen',
        'press',
        'quarry',
        'sacks',
        'sawmill',
        'seat',
        'swing',
        'swing_seat',
        'tank',
        'tray',
    ])
        if (!models[key]) throw Error('缺少模型 ' + key);
    const coasts = ['port', 'wind', 'tide', 'reef'].map(label => {
        const file = fs.readFileSync(path.join(directory, 'coasts', label + '.bin'));
        const count = (1 + file.readUInt16LE(0)) * (1 + file.readUInt16LE(2));
        const expected = 8 + 6 * count + 65536 + (label === 'reef' ? 0 : count + 65536);
        if (file.length !== expected) throw Error('岛岸数据损坏 ' + label);
        return [append(file), file.length];
    });
    return {index: {models, coasts, size}, bytes: Buffer.concat(parts)};
}

module.exports = {packHarborFiles};
