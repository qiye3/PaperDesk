// GLB 在构建阶段打包。游戏只按需展开当前岛、本次预览实际用到的模型。
const {models: harborFiles, coasts: coastFiles, size: harborSize} = /*INLINE_HARBOR*/ {};
let harborBytes;
async function loadHarbor() {
    const source = document.getElementById('harborData');
    const packed = Uint8Array.fromBase64(source.textContent);
    source.remove();
    const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    harborBytes = await new Response(stream).arrayBuffer();
    if (harborBytes.byteLength !== harborSize) throw Error('群岛模型包大小不符');
}
const harborReady = loadHarbor();
