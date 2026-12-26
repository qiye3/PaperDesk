// 纸帆港的布景使用场景坐标，建筑平面与原存档的 32 × 32 格一一对齐。
const portPaint = {
    milk: '#fff1ce',
    wood: '#a76441',
    beam: '#693b2b',
    cedar: '#c77d47',
    honey: '#f8b94c',
    red: '#d55239',
    ink: '#203f4b',
    sea: '#278583',
    leaf: '#578649',
    glass: '#346279',
};

function portNoise(east, south) {
    const value = Math.sin(east * 94.87 + south * 46.12) * 19583.138;
    return value - Math.floor(value);
}

function gableGeometry() {
    const outline = new THREE.Shape();
    outline.moveTo(-0.5, 0);
    outline.lineTo(0.5, 0);
    outline.lineTo(0, 1);
    outline.closePath();
    const geometry = new THREE.ExtrudeGeometry(outline, {depth: 1, bevelEnabled: false});
    return geometry.translate(0, 0, -0.5);
}

function portQuayEdge(east) {
    return 16.48 + 0.039 * (east + 5.2) ** 2;
}

function portCoast(x, z, grass) {
    if (Math.max(Math.abs(x), Math.abs(z)) <= 16) {
        return 0;
    }
    const coast = islandCoast(x, z, grass);
    const ripple = 0.24 * Math.sin(x * 1.14 + z * 0.89) + 0.19 * Math.cos(x * 0.39 - z * 1.36);
    const west = Math.hypot((x + 19) * 0.86, (z + 7) * 0.69) - 5.26 + ripple;
    const north = Math.hypot((x + 5.7) * 0.37, z + 16.42) - 4.86 + ripple;
    const east = Math.hypot((x - 14) * 0.64, z + 14.6) - 4.08 + ripple;
    const cape = Math.hypot(x - 16.72 + (z - 14) * 0.39, (z - 14) * 0.5) - 3.81 + ripple;
    const cliff = Math.min(west, north, east, cape) + (grass ? 0.86 : 0);
    // 海湾从南界往外收弧，不改变农田高度，东端的岩岬绕过海上收藏。
    const quay = Math.max(Math.abs(x + 5) - 12.26, z - 18.63, 13 - z);
    const entrance = Math.min(z - portQuayEdge(x) + (grass ? 0.42 : 0), 8 - x, x + 17);
    // 东南岬角内侧留出海灯的最后一列。
    const channel = 1.86 - Math.hypot(x - 10.85, z - 20.2);
    return Math.max(0, entrance, channel, Math.min(coast, cliff, quay));
}

function portMeadow(color, x, z) {
    const broad = Math.sin(x * 0.54 + Math.sin(z * 0.67)) * Math.cos(z * 0.71 - x * 0.32);
    const grass = 0.49 + 0.21 * broad + 0.083 * Math.cos(x * 2.2 + Math.cos(z * 2));
    const ridge = THREE.MathUtils.smoothstep(-z + 0.61 * Math.sin(x), 9, 16);
    color.lerp(new THREE.Color('#9ed961'), grass);
    color.lerp(new THREE.Color('#609c55'), ridge * 0.89);
    color.multiplyScalar(0.96 + 0.05 * Math.cos(x * 1.4 + Math.sin(z * 1.8)));
}

function portLight(scene, hour) {
    const {ambient, sun, skyFill, night, sunset} = scene;
    if (night) {
        ambient.color.set('#b0ceff');
        ambient.groundColor.set('#75618c');
        ambient.intensity = 1.25;
        skyFill.intensity = 0.44;
    } else {
        // 保持正午也有斜射的光线，使瓦片和檐下结构仍然可见。
        sun.position.z = 16;
        sun.position.x -= 15;
        if (!sunset) {
            ambient.intensity = 1.18;
            ambient.color.set('#fff8ec');
            ambient.groundColor.set('#a4bdb8');
        }
        sun.intensity *= sunset ? 0.97 : 1.14;
    }
    scene.updateDials?.(hour);
    scene.water.uniforms.sunTrack.value = Math.cos(((hour - 6) / 13) * Math.PI);
}

function portWater(water, night, sunset) {
    const {light, deep, foam} = water.uniforms;
    if (night) {
        light.value.set('#287a92');
        deep.value.set('#10244c');
    } else if (sunset) {
        light.value.set('#f7c690');
        deep.value.set('#6a749f');
    } else {
        light.value.set('#7ae1ce');
        deep.value.set('#287f9c');
        foam.value.set('#effff7');
    }
    water.uniforms.sunTrack = {value: 0};
    water.uniforms.twilight = {value: Number(sunset)};
    water.fragmentShader = `
        uniform sampler2D coast;
        uniform vec2 lantern, beacon;
        uniform vec3 light, deep, foam;
        uniform float time, sunTrack, twilight;
        varying vec2 p;
        float crest(vec2 uv, float t) {
            return sin(uv.y + sin(uv.x * 0.73 + t) * 1.4 + sin(uv.x * 1.75 + uv.y * 0.3 - t)*0.52);
        }
        void main(){
            float t = time * 0.65;
            float depth = texture2D(coast, p / 64. + .5).r;
            float channel = step(16.,p.x) * (1.-smoothstep(20.7,22.3,p.x)) * smoothstep(-14.,-12.,p.y) * (1.-smoothstep(8.,11.5,p.y));
            float pond = 1.-smoothstep(1.45,2.3,length((p-vec2(-18.,3.5))*vec2(1.,.64)));
            float lake = 1.-step(16.,max(abs(p.x),abs(p.y)));
            float fresh = max(lake,max(pond,channel));
            float swell = crest(p * vec2(1.,2.4), t);
            float flow = crest(p * vec2(1.9,8.) - vec2(0.,time * (1.+channel)), t);
            float flicker = crest(p * vec2(3.4,16.) + vec2(swell, time * 0.9), -t);
            float edge = depth + .012 * swell + .009 * flow;
            float haze = .5 + .5 * cos(p.x*.72 + sin(p.y*.51) - t*.3);
            float falloff = smoothstep(.01,.97,edge);
            vec3 c = mix(light,deep,.07+.87*falloff+.021*swell+.045*haze+.04*cos(p.y*.35+sin(p.x*.38)+t*.32));
            float shallows = sin(3.48*p.x + .9*swell + 1.2*flow)*cos(3.6*p.y + .6*flicker);
            c += vec3(.062,.119,.084)*shallows*(1.-falloff)*.46;
            vec3 shallow = mix(light,deep,.08+.887*smoothstep(.025,.98,depth)+.036*flow+.033*swell);
            c = mix(c,shallow,fresh);
            // 浅水下的石影由几个相邻的圆面组成，波纹扫过石面时只保留一线高光。
            vec2 seabed = p+vec2(.056*swell,.043*flow);
            float bed = smoothstep(.074,.279,depth)*(1.-smoothstep(.413,.905,depth))*(1.-fresh);
            vec2 cell = floor(seabed*1.32);
            float seed = fract(sin(dot(cell,vec2(31.16,8.24)))*842.23);
            vec2 point = fract(seabed*1.32)-.5;
            point += vec2(.09*sin(62.*seed),.086*cos(53.*seed));
            float stone = 1.-smoothstep(.18,.38,length(point)*(.83+seed));
            float shelf = bed*stone*smoothstep(-.24,.62,sin(p.x*.93+cos(p.y*1.2))*cos(p.y*.83));
            c *= 1.-shelf*.35;
            c += shelf*light*(.12-.23*point.y-.29*point.x);
            float roll = .14 + .061*sin(t*1.6 + p.x*.36);
            float line = 1.-smoothstep(.005,.023,abs(edge-roll));
            float surf = (1.-smoothstep(.015,.071,edge))*1.1 + line*.55*haze;
            c = mix(c,foam,mix(surf,.37*(1.-smoothstep(.018,.105,edge)),fresh));
            float spark = smoothstep(.88,1.,flicker)*smoothstep(.38,.95,flow)*smoothstep(-.47,.68,swell);
            float streak = 1.-smoothstep(0.,7.+haze*4.,abs(p.x + sunTrack*10. + swell));
            c += foam*(spark*(.093+.21*streak)+.067*smoothstep(.904,1.,flow)*haze);
            c += twilight*streak*vec3(.38,.15,.055)*(.35+spark);
            float pool = min(distance(p,lantern),distance(p,beacon));
            c += vec3(.72,.34,.063)*(1.-smoothstep(.1,2.38+.11*swell,pool))*(.62+.38*flicker);
            gl_FragColor = vec4(c,1.);
            #include <colorspace_fragment>
        }`;
}

// 柔和接触阴影、灯下的暖光共用一张径向透明贴图。不会逐盏增加场景光源。
function portShading(scene) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d');
    const brush = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    brush.addColorStop(0, '#ffffffff');
    brush.addColorStop(0.5, '#ffffff77');
    brush.addColorStop(1, '#ffffff00');
    context.fillStyle = brush;
    context.fillRect(0, 0, 64, 64);
    scene.shadeTexture = new THREE.CanvasTexture(canvas);
    const patches = [[], []];
    scene.shade = (x, z, width, depth, height = 0.455, warm = false) => {
        patches[Number(warm)].push(scene.matrix(x, height, z, -Math.PI / 2, 0, 0, width, depth, 1));
    };
    scene.applyShade = () => {
        for (const [warm, poses] of patches.entries()) {
            if (!poses.length) {
                continue;
            }
            const material = new THREE.MeshBasicMaterial({
                color: warm ? '#ffaf43' : '#254739',
                map: scene.shadeTexture,
                transparent: true,
                opacity: warm ? 0.52 : 0.38,
                depthWrite: false,
                blending: warm ? THREE.AdditiveBlending : THREE.NormalBlending,
            });
            const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, poses.length);
            poses.forEach((pose, index) => mesh.setMatrixAt(index, pose));
            mesh.renderOrder = warm + 1;
            scene.world.add(mesh);
        }
    };
}

function dressPort(scene, state, island) {
    portShading(scene);
    scene.bright = scene.night || scene.sunset;
    scene.dials = [];
    scene.reflections = [];
    scene.buildingSmoke = [];
    scene.pine = (x, z, size) => portPine(scene, x, z, size);
    scene.canopy = (x, z, size) => portTree(scene, x, z, size);
    scene.flowers = (x, z, size) => portFlowers(scene, x, z, size);
    if (state.portLayout.shore) {
        portWaterfall(scene, island, state.portLayout);
        pondGarden(scene);
        portMinnows(scene, island);
        portRockCoast(scene, island, state.portLayout);
    }
    portLandscaping(scene, island, state.portLayout);
    drawPortLayout(scene, island, state.portLayout);
    if (!state.survey && state.portLayout.gulls) {
        portLife(scene);
    }
}

function finishPort(scene) {
    portClockHands(scene);
    portReflections(scene);
    scene.applyShade();
    chimneyPuffs(scene);
}
