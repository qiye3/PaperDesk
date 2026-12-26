// 构建时嵌入本地 GLB，仅读取导出脚本生成的单网格、静态、无纹理模型。
const harborFiles = /*INLINE_HARBOR*/ {};
const harborParts = new Map();
const harborBytes = new Map();
function loadHarborGeometry(geos) {
    for (const [id, encoded] of Object.entries(harborFiles)) {
        if (!harborBytes.has(id))
            harborBytes.set(
                id,
                Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0)),
            );
        const data = harborBytes.get(id);
        const header = new DataView(data.buffer);
        const end = 20 + header.getUint32(12, true);
        const doc = JSON.parse(new TextDecoder().decode(data.subarray(20, end)));
        if (
            header.getUint32(0, true) !== 0x46546c67 ||
            doc.meshes.length !== 1 ||
            doc.nodes.length !== 1 ||
            ['matrix', 'rotation', 'translation', 'scale'].some(key => key in doc.nodes[0])
        ) {
            throw Error('请使用 harbor_export.py 重新导出 ' + id);
        }
        const types = {5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array};
        function attribute(number, size) {
            const access = doc.accessors[number];
            const view = doc.bufferViews[access.bufferView];
            const Type = types[access.componentType];
            if (view.byteStride || access.sparse || !Type) throw Error('模型未按连续数组导出 ' + id);
            const offset = end + 8 + (view.byteOffset || 0) + (access.byteOffset || 0);
            return new THREE.BufferAttribute(new Type(data.buffer, offset, access.count * size), size);
        }
        const parts = doc.meshes[0].primitives.map((primitive, index) => {
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', attribute(primitive.attributes.POSITION, 3));
            geometry.setAttribute('normal', attribute(primitive.attributes.NORMAL, 3));
            geometry.setIndex(attribute(primitive.indices, 1));
            const key = 'harbor_' + id + '_' + index;
            geos[key] = geometry;
            const material = doc.materials[primitive.material];
            const color = new THREE.Color().fromArray(material.pbrMetallicRoughness?.baseColorFactor || [1, 1, 1]);
            return {key, color, name: material.name};
        });
        harborParts.set(id, parts);
    }
}
function harborModel(scene, id, paint = 0) {
    for (const {key, name, color} of harborParts.get(id)) {
        if (name.startsWith('snow') && (scene.weather !== 'snow' || scene.preview)) continue;
        const illuminated = name.startsWith('glass') && scene.bright;
        const tint = color.clone();
        if (name === 'coral.main' && paint) tint.set(['#fc685c', '#ff8863', '#bf4695', '#dc3940', '#f489ae'][paint]);
        if (name.startsWith('treeLeaf') && scene.season === 2) tint.lerp(new THREE.Color('#e89726'), 0.49);
        if (name.startsWith('treeLeaf') && scene.season === 3) tint.lerp(new THREE.Color('#629b77'), 0.38);
        scene.shape(key, 0, 0, 0, 1, 1, 1, illuminated ? '#ffdb83' : tint, 0, 0, 0, illuminated);
    }
}
