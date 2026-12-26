const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {packHarborFiles} = require('../scripts/harbor-pack.cjs');

const folder = path.join(__dirname, '../extensions/wheatbay');
const load = name => fs.readFileSync(path.join(folder, name), 'utf8');
let archive;

// 和正式包共用对齐、量化与目录。测试场景之间只共享只读模型数据。
function loadModels(context) {
    archive ??= packHarborFiles(folder);
    const {index, bytes} = archive;
    Object.assign(context, {
        harborFiles: index.models,
        coastFiles: index.coasts,
        harborBytes: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
        Int8Array,
        Uint8Array,
        Uint16Array,
        Uint32Array,
        Float32Array,
    });
    vm.runInContext(load('harbor-assets.js'), context);
}
module.exports = {load, loadModels};
