// 季节按北京时间，天气每三小时取一段。使用日期与岛号生成本地天气，重开不重抽。
const islandSeasons = ['春', '夏', '秋', '冬'];
const islandWeather = {clear: '晴', cloudy: '多云', mist: '薄雾', rain: '阵雨', snow: '落雪'};
let climatePreview = null;

function islandClimate(time, region, preview = null) {
    const season = preview?.season ?? Math.floor(((time.month + 10) % 12) / 3);
    const slot = Math.floor(time.hour / 3);
    const day = Math.floor(Date.parse(time.day) / 86400000);
    let seed = Math.imul(day * 8 + slot + 13, 1103515245) ^ Math.imul(region + 1, 0x5bd1e995);
    seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
    const roll = ((seed ^ (seed >>> 16)) >>> 0) % 100;
    const precipitation = [23, 28, 15, 24][season];
    let weather = 'clear';
    if (roll < precipitation) weather = season === 3 ? 'snow' : 'rain';
    else if (roll < precipitation + ([1, 2, 3].includes(slot) ? 20 : 7)) weather = 'mist';
    else if (roll < precipitation + 35) weather = 'cloudy';
    if (preview) weather = preview.weather;
    return {season, weather};
}

function climateMenu() {
    const sheet = document.getElementById('climate');
    const now = islandTimeAt(Date.now());
    const actual = islandClimate(now, viewedIsland());
    const {season, weather} = climatePreview || actual;
    const build = (field, key, title, picked) =>
        '<button data-' + field + '="' + key + '" aria-pressed="' + (picked === key) + '">' + title + '</button>';
    const seasons = islandSeasons.map((name, index) => build('season', index, name + '季', season)).join('');
    const skies = Object.entries(islandWeather)
        .filter(([kind]) => kind !== 'snow' || season === 3)
        .map(([kind, name]) => build('weather', kind, name, weather))
        .join('');
    const title = viewedIsland() === 3 ? '海面天气' : '岛上天气';
    const auto = islandSeasons[actual.season] + '季 · ' + islandWeather[actual.weather];
    sheet.innerHTML =
        '<div><b>' +
        title +
        '</b><button popovertarget="climate" popovertargetaction="hide" aria-label="关闭">×</button></div>' +
        '<small>' +
        now.date +
        '　' +
        now.weekday +
        '　' +
        auto +
        '　每 3 小时更新</small>' +
        '<h3>预览四季</h3><div>' +
        seasons +
        '</div><div>' +
        skies +
        '</div>' +
        '<div><small>预览仅改变景色</small><button data-auto>恢复自动</button></div>';
    sheet.onclick = event => {
        const target = event.target.closest('button');
        if (!target || target.hasAttribute('popovertarget')) return;
        if (target.hasAttribute('data-auto')) {
            climatePreview = null;
        } else if (target.dataset.season) {
            const next = Number(target.dataset.season);
            climatePreview = {season: next, weather: weather === 'snow' && next !== 3 ? 'clear' : weather};
        } else {
            climatePreview = {season, weather: target.dataset.weather};
        }
        climateMenu();
        const time = islandTimeAt(Date.now());
        element('islandTime').outerHTML = clockFace(time);
        paint();
    };
}

// 缓存的地形保留原有边界及高差。草地、圩田和潮滩各自使用一套季节色。
function meadowStripe(x,z) {
    return 0.5 + 0.29 * Math.sin(x * 0.81 + Math.cos(z * 0.64)) + 0.21 * Math.cos(z * 1.31 + x * 0.19);
}

function seasonMeadow(region, season, snowy) {
    const palettes = [
        ['#a5cf65', '#68ac50', '#c69843', '#bacdb2'],
        ['#b9ce54', '#86b538', '#ca9739', '#acc1ad'],
        ['#77c9ac', '#2da9a0', '#a885bd', '#9fc1ce'],
        ['#e2cf9a', '#f8ca87', '#e6b288', '#acced7'],
    ];
    const tint = new THREE.Color(palettes[region][season]);
    const frost = new THREE.Color('#edf6fc');
    const weight = region === 3 ? 0.075 : region === 2 ? 0.105 : [0.32, 0.16, 0.5, 0.22][season];
    return (color, x, z, stripe = meadowStripe(x,z)) => {
        color.lerp(tint, weight * (0.73 + 0.43 * stripe));
        if (snowy && region !== 3) color.lerp(frost, 0.41 + 0.43 * stripe);
    };
}

function climateLight(scene) {
    const {sun, ambient, weather, night, sunset, region} = scene;
    if (region === 3) return;
    const cloud = {clear: 0, cloudy: 0.28, rain: 0.57, snow: 0.42, mist: 0.36}[weather];
    sun.intensity *= 1 - cloud;
    if (!night && !sunset) {
        ambient.color.lerp(new THREE.Color('#badcfa'), cloud);
        sun.color.lerp(new THREE.Color(['#fff8e7', '#fff2c7', '#ffc781', '#d6edff'][scene.season]), 0.33);
    }
}

// 少量重复的海雾/云影沿地面漂移。平面材质在边缘自然消隐，随岛景一起释放。
function climateHaze(scene) {
    const {weather, world, clock, night} = scene;
    const fog = weather === 'mist';
    const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
            tint: {value: new THREE.Color(fog ? (night ? '#adcffb' : '#fcfffe') : '#163451')},
            amplitude: {value: fog ? (night ? 0.087 : 0.16) : 0.14},
            stamp: {value: 0},
        },
        vertexShader: `
            varying vec2 point;
            void main() {
                point=position.xy;
                gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`,
        fragmentShader: `
            varying vec2 point;
            uniform vec3 tint;
            uniform float stamp,amplitude;
            void main(){
                vec2 p=point*.21+vec2(stamp*.092,stamp*.013);
                float clouds=sin(p.x+cos(p.y*1.4))+sin(p.y*1.17-p.x*.63)+.36*cos(3.*p.x+p.y);
                float edge=1.-smoothstep(24.,38.,length(point));
                gl_FragColor=vec4(tint,amplitude*edge*smoothstep(-.84,1.54,clouds));
                #include <colorspace_fragment>
            }`,
    });
    const layer = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), material);
    layer.rotation.x = -Math.PI / 2;
    layer.position.y = fog ? 2.65 : 0.52;
    world.add(layer);
    clock.push(t => (material.uniforms.stamp.value = t));
}

function climateParticles(scene) {
    if (scene.region === 3) return;
    const {weather, season, world, night, clock, geos, water} = scene;
    const rain = weather === 'rain';
    const snow = weather === 'snow';
    if (weather !== 'clear') {
        const tint = new THREE.Color(night ? '#234063' : '#7295ab');
        water.uniforms.deep.value.lerp(tint, rain ? 0.37 : 0.23);
        water.uniforms.light.value.lerp(tint, rain ? 0.28 : 0.12);
    }
    if (weather === 'mist' || weather === 'cloudy' || rain) climateHaze(scene);
    if (weather === 'mist') {
        world.fog.color.set(night ? '#96b4ea' : '#e2f2f4');
        world.fog.density = 0.00222;
    }
    if (!rain && !snow) {
        if (season !== 3) driftingPetals(scene);
        return;
    }
    const count = rain ? 1180 : 810;
    const material = new THREE.MeshBasicMaterial({
        color: rain ? '#c7edff' : '#ffffff',
        transparent: true,
        depthWrite: false,
        opacity: rain ? 0.49 : 0.93,
    });
    const drops = new THREE.InstancedMesh(rain ? geos.box : geos.round, material, count);
    drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    drops.frustumCulled = false;
    world.add(drops);
    const pose = new THREE.Object3D();
    const splashes = rain ? new THREE.InstancedMesh(new THREE.RingGeometry(0.82, 1, 12), material, 98) : null;
    if (splashes) {
        splashes.frustumCulled = false;
        world.add(splashes);
    }
    const seeds = Array.from({length: count}, (_, i) => ({
        x: ((i * 17.5351) % 58) - 29,
        z: ((i * 11.5973) % 52) - 26,
        start: portNoise(i, 25),
        rate: portNoise(46, i),
        phase: i * 2.4,
    }));
    clock.push(seconds => {
        for (const [i, {x, z, start, rate, phase}] of seeds.entries()) {
            const t = (seconds * (rain ? 1.41 + rate * 0.19 : 0.086 + rate * 0.07) + start) % 1;
            const arc = Math.sin(phase + seconds * 0.9);
            const drift = rain ? 2.9 * t : arc * 0.57 + t * 2.1;
            const size = rain ? 0.023 : 0.024 + 0.032 * rate;
            pose.position.set(x + drift, 8 * (1 - t) + 0.45, z + (rain ? -0.71 * t : 0.76 * arc));
            pose.scale.set(size, rain ? 0.32 + rate * 0.18 : size, size);
            pose.rotation.set(0.07, 0, rain ? 0.35 : 0);
            pose.updateMatrix();
            drops.setMatrixAt(i, pose.matrix);
            if (splashes && i < splashes.count) {
                const radius = 0.23 * ((t + 0.37) % 1);
                const east = x + 2.9;
                const sea = islandTheme(scene.region).coast(east, z, false) > 0.81 || waterDepth(east, z) > 0;
                pose.position.set(east, sea ? 0.039 : 0.469, z - 0.71);
                pose.rotation.set(-Math.PI / 2, 0, 0);
                pose.scale.setScalar(radius);
                pose.updateMatrix();
                splashes.setMatrixAt(i, pose.matrix);
            }
        }
        if (splashes) splashes.instanceMatrix.needsUpdate = true;
        drops.instanceMatrix.needsUpdate = true;
    });
}
