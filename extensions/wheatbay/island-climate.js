// 季节按北京时间，天气每三小时取一段。使用日期与岛号生成本地天气，重开不重抽。
const islandSeasons = ['春', '夏', '秋', '冬'];
const islandWeather = {clear: '晴', cloudy: '多云', mist: '薄雾', rain: '阵雨', storm: '雷阵雨', snow: '落雪'};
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
    if (roll < precipitation) weather = season === 3 ? 'snow' : season === 1 && roll < 12 ? 'storm' : 'rain';
    else if (roll < precipitation + ([1, 2, 3].includes(slot) ? 20 : 7)) weather = 'mist';
    else if (roll < precipitation + 35) weather = 'cloudy';
    if (preview?.weather) weather = preview.weather;
    if (weather === 'snow' && season !== 3 || weather === 'storm' && season !== 1) weather = 'clear';
    return {season, weather};
}

// 预览仅影响光照、天气和外观。游戏时钟、生产进度与跨日判定仍取真实时间。
function climateTime(now) {
    const phase = climatePreview?.phase;
    return phase ? {...now, phase, hour:{dawn:6.5,day:13,dusk:17.6,night:21}[phase]} : now;
}

function skyName(season, weather) {
    return season === 0 && weather === 'rain' ? '春雨' : islandWeather[weather];
}

const seasonVisits = [
    [
        ['落樱与蝴蝶', '摇落花瓣'],
        ['日间蝉鸣，晚间流萤', '唤来流萤'],
        ['枫叶与麦捆', '卷起落叶'],
        ['雪枝与冰河', '扬起雪花'],
    ],
    [
        ['郁金香田与苹果花', '放飞风筝'],
        ['向日葵与蓝绣球', '追风筝'],
        ['金麦与芒草', '吹动麦浪'],
        ['冰瀑与红果', '卷起风雪'],
    ],
    [
        ['垂花藤树与珍珠贝', '吹起珠泡'],
        ['蓝绣球与夜光潮', '摇响风铃'],
        ['红叶与莲灯', '放飞莲灯'],
        ['冰挂与月光', '点亮冰月'],
    ],
    [
        ['粉珊瑚与上浮的卵粒', '珊瑚放卵'],
        ['海带林与斑点蝠鲼', '唤来蝠鲼'],
        ['金海扇与洄游鱼群', '引鱼洄游'],
        ['海雪与发光水母', '唤来水母'],
    ],
];

function climateMenu() {
    const sheet = document.getElementById('climate');
    const now = islandTimeAt(Date.now());
    const reef = viewedIsland() === 3;
    const actual = islandClimate(now, viewedIsland());
    const {season, weather} = islandClimate(now, viewedIsland(), climatePreview);
    const phase = climatePreview?.phase || '';
    const variety = IslandItems.seasonalCrops[season];
    const build = (field,key,title,picked) =>
        '<button data-'+field+'="'+key+'" aria-pressed="'+(picked===key)+'">'+title+'</button>';
    const seasons = islandSeasons.map((name,i) => build('season',i,name+'季',season)).join('');
    const skies = Object.keys(islandWeather)
        .filter(kind => (kind !== 'snow' || season === 3) && (kind !== 'storm' || season === 1))
        .map(kind => build('weather',kind,skyName(season,kind),weather)).join('');
    const hours = Object.entries({'':'实时',dawn:'清晨',day:'白天',dusk:'黄昏',night:'夜晚'})
        .map(([key,name]) => build('phase',key,name,phase)).join('');
    const [detail, action] = seasonVisits[viewedIsland()][season];
    const play = reducedMotion.matches || !scene?.seasonAction ? '' :
        '<button data-play>'+action+'</button>';
    const sound = reef ? '' : '<button data-audio title="夏日蝉鸣、风铃、雨声和远雷" aria-pressed="'+islandAmbience.enabled()+'">自然声 · '+
        (islandAmbience.enabled()?'开':'关')+'</button>';
    sheet.innerHTML = '<div><b>'+(reef?'海底四季与海面天气':'四季与天气')+'</b>' +
        '<button popovertarget="climate" popovertargetaction="hide" aria-label="关闭">×</button></div>'+
        '<small>北京 '+now.date+'　'+islandSeasons[actual.season]+'季 · '+skyName(actual.season,actual.weather)+
        '　每 3 小时更新</small><h3>预览四季</h3><div>'+seasons+'</div><div>'+skies+'</div><div>'+hours+
        '</div><section class="seasonNote">'+detail+'<br><small>时令品种　'+variety.name+
        ' · 使用'+IslandItems.crops[variety.type][0]+'种子</small></section>'+
        '<div>'+play+sound+'<button data-auto>恢复自动</button></div>'+
        '<small>全年可种植，预览不影响收成和计时</small>';
    sheet.onclick = event => {
        const target = event.target.closest('button');
        if (!target || target.hasAttribute('popovertarget')) return;
        if (target.hasAttribute('data-play')) {
            sheet.hidePopover();
            scene?.seasonAction?.();
            scene?.size();
            return;
        }
        if (target.hasAttribute('data-audio')) {
            islandAmbience.toggle();
        } else if (target.hasAttribute('data-auto')) {
            climatePreview = null;
        } else {
            const next = Number(target.dataset.season ?? season);
            const chosen = {season:next,weather:target.dataset.weather ?? weather};
            climatePreview = {...islandClimate(now,viewedIsland(),chosen),phase:target.dataset.phase ?? phase};
        }
        element('islandTime').outerHTML = clockFace(islandTimeAt(Date.now()));
        if (screen === 'detail') renderPanel();
        paint();
        climateMenu();
    };
}

// 缓存的地形保留原有边界及高差。草地、圩田和潮滩各自使用一套季节色。
function meadowStripe(x,z) {
    return 0.5 + 0.29 * Math.sin(x * 0.81 + Math.cos(z * 0.64)) + 0.21 * Math.cos(z * 1.31 + x * 0.19);
}

function seasonMeadow(region, season, snowy) {
    const palettes = [
        ['#a4de6b', '#4e994f', '#dea44b', '#dde7ed'],
        ['#aacb64', '#579637', '#d79233', '#afc6eb'],
        ['#8dce91', '#278d83', '#e59c53', '#93addc'],
        ['#f0dcae', '#d6d998', '#e9a365', '#819bc9'],
    ];
    const tint = new THREE.Color(palettes[region][season]);
    const frost = new THREE.Color('#edf6fc');
    const weight = [
        [.48, .38, .64, .36],
        [.59, .74, .72, .46],
        [.56, .72, .58, .68],
        [.34, .22, .62, .81],
    ][region][season];
    return (color, x, z, stripe = meadowStripe(x,z)) => {
        color.lerp(tint, weight * (0.73 + 0.43 * stripe));
        if (season === 3 && region !== 3) color.lerp(frost, (snowy ? .68 : .46) + .27*stripe);
    };
}

function climateLight(scene) {
    const {sun, ambient, weather, night, sunset, region} = scene;
    if (region === 3) return;
    const cloud = {clear: 0, cloudy: 0.28, rain: 0.57, storm: .72, snow: 0.42, mist: 0.36}[weather];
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

function climateParticles(scene, layout) {
    if (scene.region === 3) return;
    const {weather, season, world, night, water} = scene;
    const storm = weather === 'storm';
    const rain = weather === 'rain' || storm;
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
    if (!rain && !snow) return;
    if (storm && !reducedMotion.matches) summerLightning(scene);
    const count = storm ? 1450 : rain ? (season === 0 ? 860 : 1180) : 810;
    // 初始位置只上传一次。用岛景时钟在 GPU 上计算雨线、雪片和水花，切到后台自然暂停。
    const rainLength = season === 0 ? .155 : .32;
    const motion = rain ? 'rain' : 'snow';
    function precipitation(geometry, total, splash) {
        const material = new THREE.MeshBasicMaterial({
            color: rain ? '#c7edff' : '#ffffff', transparent:true, depthWrite:false,
            side: THREE.DoubleSide, forceSinglePass: true,
            opacity: rain ? (storm ? .57 : .44) : .91,
        });
        material.customProgramCacheKey = () => 'precipitation.'+motion+'.'+splash;
        material.onBeforeCompile = shader => {
            shader.uniforms.fallTime = water.uniforms.time;
            shader.uniforms.rainLength = {value: storm ? .49 : rainLength};
            const travel = splash ? `
                float size = .221 * fract(progress+.37);
                vec3 transformed = vec3(position.x,0.,-position.y) * size;
            ` : rain ? `
                float height = .5 * position.y * (rainLength+rate*.165);
                vec3 across = (vec4(.0125*position.x,0.,0.,0.)*viewMatrix).xyz;
                vec3 transformed = across + vec3(-.35*height,height,.078*height);
                transformed += vec3(2.9*progress,8.45-8.*progress,-.71*progress);
            ` : `
                float arc = sin(seed*46. + fallTime*.9);
                weatherUV = position.xy;
                vec3 quad = (vec4(position.xy,0.,0.) * viewMatrix).xyz;
                vec3 transformed = quad*(.026+.036*rate) + vec3(arc*.57+progress*2.1, 8.45-8.*progress, .76*arc);
            `;
            shader.vertexShader = 'uniform float fallTime, rainLength;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
                vec2 origin = instanceMatrix[3].xz;
                float seed = fract(origin.x*.563 + origin.y*.767);
                float rate = fract(origin.y*.381 - origin.x*.951);
                float progress = fract(fallTime * (${rain ? '1.41+rate*.19' : '.086+rate*.07'}) + seed);
                ${travel}
            `);
            if (snow) {
                shader.vertexShader = 'varying vec2 weatherUV;\n' + shader.vertexShader;
                shader.fragmentShader = 'varying vec2 weatherUV;\n' + shader.fragmentShader.replace(
                    '#include <color_fragment>',
                    '#include <color_fragment>\ndiffuseColor.a *= 1.-smoothstep(.39,1.,dot(weatherUV,weatherUV));');
            }
        };
        const batch = new THREE.InstancedMesh(geometry,material,total);
        batch.frustumCulled = false;
        const matrix = new THREE.Matrix4();
        for (let i=0;i<total;i++) {
            const x = i*17.5351%58-29, z = i*11.5973%52-26;
            const east = x+2.9, south = z-.71;
            if (splash) {
                const sea = islandTheme(scene.region).coast(east,south,false)>.81 ||
                    waterDepth(east,south)>0 || valleyDepth(east,south,scene.region,layout)>0;
                matrix.setPosition(east,sea ? .039 : .469,south);
            } else matrix.setPosition(x,0,z);
            batch.setMatrixAt(i,matrix);
        }
        world.add(batch);
    }
    // 雪花与雨线只需覆盖镜头方向的两个三角面。共用带倒角的实体会浪费绝大多数顶点。
    precipitation(harborGeometry(scene, 'weathercard', true), count, false);
    if (rain) precipitation(new THREE.RingGeometry(.82,1,12),98,true);
}
