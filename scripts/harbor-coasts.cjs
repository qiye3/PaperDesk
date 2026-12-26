// 预采样既有岸线、坡向和天然河道，供 Blender 生成与经营格对齐的四座岛基底。
// node scripts/harbor-coasts.cjs <工作目录>
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = path.join(__dirname, '../extensions/wheatbay');
const context = vm.createContext({matchMedia: () => ({}), IslandFarm: {side: 32}});
for (const name of [
    'three.min',
    'island-scene',
    'island-nature',
    'island-climate',
    'port',
    'wind-bay',
    'tide-bay',
    'reef',
    'tide-models',
    'wind-models',
    'reef-models',
    'island-themes',
]) {
    vm.runInContext(fs.readFileSync(path.join(source, name + '.js'), 'utf8'), context, {filename: name});
}
const directory = path.resolve(process.argv[2]);
fs.mkdirSync(directory, {recursive: true});

function sample(name, region) {
    const {THREE, waterDepth, valleyDepth} = context;
    const width = 304,
        rows = 272,
        count = (width + 1) * (rows + 1);
    const data = Buffer.alloc(8 + count * 6 + 65536 + (region < 3 ? count + 65536 : 0));
    const channel = n => Math.round(Math.max(0, Math.min(255, n)));
    const clamp = n => Math.max(0, Math.min(1, n));
    const theme = context.islandTheme(region);
    const {coast, meadow} = theme;
    const sand = new THREE.Color(theme.sand);
    const turf = new THREE.Color(0x94bc65);
    const islands = {lake: true, river: true};
    let seed = 98343;
    data.writeUInt16LE(width, 0);
    data.writeUInt16LE(rows, 2);
    const mask = 8 + count * 6;
    function wet(x, z, i) {
        if (region === 3) return;
        const depth = valleyDepth(x, z, region, islands);
        data[mask + 65536 + i] = depth < -0.56 ? 0 : channel(1 + 88 * (depth + 0.56));
    }
    for (let i = 0; i < count; i++) {
        const x = Math.fround((i % (width + 1)) * (56 / width) - 28);
        const z = Math.fround(Math.floor(i / (width + 1)) * (50 / rows) - 25);
        const edge = waterDepth(x, z);
        const u = Math.max(coast(x, z, false), edge + 0.6);
        const v = Math.max(coast(x, z, true), edge + 1.03);
        const h = 0.21 + 0.235 * clamp((0.72 - v) * 6) - 0.62 * clamp((u - 0.51) * 4) + 0.002 * Math.sin(x * 9 - z * 7);
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        const c = sand
            .clone()
            .lerp(turf, clamp((0.62 - v) * 16))
            .multiplyScalar(0.96 + 0.05 * Math.cos(x * 2.7 + z * 2) + (seed / 4294967296) * 0.055);
        const base = 8 + i * 6;
        if (v < 0.62) {
            c.multiplyScalar(0.96 + 0.055 * Math.sin(x * 0.57 - z * 0.23) + 0.04 * Math.cos(z * 0.86 + x * 0.38));
            meadow(c, x, z, v);
            data[base + 5] = 1 + Math.round(254 * context.meadowStripe(x, z));
        }
        data.writeInt16LE(Math.round(h * 32000), base);
        data[base + 2] = channel(c.r * 220);
        data[base + 3] = channel(c.g * 220);
        data[base + 4] = channel(c.b * 220);
        wet(x, z, i);
    }
    for (let i = 0; i < 65536; i++) {
        const x = ((i % 256) - 127.5) / 4,
            z = (Math.floor(i / 256) - 127.5) / 4;
        data[mask + i] = Math.floor(clamp((Math.max(coast(x, z, false), waterDepth(x, z) + 0.6) - 0.46) * 0.24) * 255);
        wet(x, z, i + count);
    }
    data.writeUInt32LE(seed, 4);
    fs.writeFileSync(path.join(directory, name + '.grid'), data);
}

['port', 'wind', 'tide', 'reef'].forEach(sample);
