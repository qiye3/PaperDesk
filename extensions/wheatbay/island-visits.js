// 四季访客和小禾共用岛屿时钟。每种外形一个实例批次，活动只复用预留的槽位。
function visitGroup(scene, model, count, motion, lit = false) {
    const geometry = harborGeometry(scene, model);
    const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .72});
    if (lit) {
        material.emissive.set('#ff8c31');
        material.emissiveIntensity = .46;
    }
    if (motion) {
        material.customProgramCacheKey = () => model;
        material.onBeforeCompile = shader => {
            shader.uniforms.visitTime = scene.water.uniforms.time;
            shader.vertexShader = 'uniform float visitTime;\n' + shader.vertexShader.replace(
                '#include <begin_vertex>', '#include <begin_vertex>\n' + motion);
        };
    }
    return seasonalBatch(scene, geometry, material, count);
}

function visitHalo(scene, count, color) {
    const light = new THREE.MeshBasicMaterial({
        color, map: scene.shadeTexture, opacity: .67, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false,
    });
    return seasonalBatch(scene, new THREE.PlaneGeometry(), light, count);
}

function visitPose(batch, index, pose) {
    pose.updateMatrix();
    batch.setMatrixAt(index, pose.matrix);
}

function visitTick(scene, pulse, animate) {
    let next = -Infinity;
    let lastEvent = -Infinity;
    scene.clock.push(seconds => {
        if (seconds < next && pulse.start === lastEvent) {
            return;
        }
        lastEvent = pulse.start;
        const age = seconds - pulse.start;
        next = seconds + (age < 8 || cameraState.scale > 2 ? .031 : .064);
        animate(seconds, age);
    });
}

function visitScale(phase) {
    return THREE.MathUtils.smoothstep(phase, 0, .16) * (1 - THREE.MathUtils.smoothstep(phase, .77, 1));
}

// 风筝尾部越远离结绳，弯曲越自由。头部和竹骨保持刚性。
function windKite(scene, pulse, layout) {
    const id = scene.season === 1 ? 'wind_baykite' : 'wind_kite';
    const kites = visitGroup(scene, id, 2, `
        float strip = max(0., -position.y - .89);
        float wave = visitTime*3.7 + strip*4.2 + position.x*1.1;
        transformed.x += strip * .167 * sin(wave);
        transformed.z += strip * .204 * cos(wave*.67);
        transformed.y += strip * .073 * cos(wave);
    `);
    const summer = scene.season === 1;
    const color = new THREE.Color();
    kites.setColorAt(0, color.set(summer ? '#fff8bd' : '#fffcf1'));
    kites.setColorAt(1, color.set(summer ? '#ffe9bc' : '#ffe3ec'));
    const pose = new THREE.Object3D();
    const mill = layout.pieces.find(piece => piece.kind === 'windMill');
    const idle = layout.gulls && !scene.night && !['rain', 'storm'].includes(scene.weather);
    visitTick(scene, pulse, (seconds, age) => {
        let count = 0;
        const drift = seconds * .31;
        if (idle) {
            const x = mill ? mill.x : -14;
            const z = mill ? mill.z : -8;
            pose.position.set(x - 1.69 + 2.86*Math.sin(drift), 10.9 + .68*Math.sin(drift*2.3), z - 4.4 + Math.cos(drift));
            pose.rotation.set(-.39, -.28 + .33*Math.sin(drift), -.42 + .17*Math.sin(drift*3.3), 'YXZ');
            pose.scale.setScalar(1.39);
            visitPose(kites, count++, pose);
        }
        if (age < 7) {
            const u = age/7;
            const height = 2.31 + 3.46*u + 1.06*Math.sin(u*Math.PI);
            const across = -2.7 + 6*u;
            pose.position.set(pulse.x + across*pulse.cos, height, pulse.z - across*pulse.sin + .46*Math.sin(age*.8));
            pose.rotation.set(-.45, pulse.yaw - .24 + .5*Math.cos(age), -.41 + .29*Math.sin(age*2.7), 'YXZ');
            pose.scale.setScalar(visitScale(u)*1.29);
            visitPose(kites, count++, pose);
        }
        kites.count = count;
        kites.instanceMatrix.needsUpdate = count > 0;
    });
}

// 蝠鲼从胸鳍根部逐渐向外传递波动；鱼尾单独沿脊柱左右摆动。
const mantaStroke = `
    float span = max(0., abs(position.x)-.206);
    float beat = visitTime*2.27 - span*1.24 + position.z*.58 + instanceMatrix[0].y;
    transformed.y += .462*span*span*sin(beat);
    transformed.x *= 1.-.126*span*abs(cos(beat));
    transformed.x += .079*max(0.,-position.z-.56)*sin(beat*1.44);
`;
const fishStroke = `
    float tail = 1. - smoothstep(-.58,.17,position.z);
    transformed.x += .152*tail*sin(visitTime*10.8+position.z*4.1+instanceMatrix[3].z);
`;

function reefMigration(scene, pulse, layout) {
    const ray = scene.season === 1;
    const groupSize = ray ? 2 : 13;
    const visitors = visitGroup(scene, ray ? 'reef_manta' : 'reef_goldfish',
        groupSize * 2, ray ? mantaStroke : fishStroke);
    const shadows = reefSchoolShadows(scene, groupSize * 2);
    const pose = new THREE.Object3D();
    const shade = new THREE.Object3D();
    const current = reefWeather[scene.weather].current;
    const speed = .121 + .043 * current;
    const school = Array.from({length: groupSize}, (_, i) => ({
        x: ray ? -1.94*i : -i*.557,
        z: ray ? 2.457*i : (i%2 ? 1 : -1) * (.47 + .133*i),
        height: ray ? -.52*i : .52*Math.cos(i*2.4),
        size: ray ? 1.83 - .66*i : .88 + .42*portNoise(i, 407),
    }));
    function swim(index, x, z, y, yaw, size, wave) {
        pose.position.set(x, y + .227*Math.sin(wave), z);
        pose.rotation.set(.076*Math.cos(wave), yaw, .139*Math.sin(wave*.69), 'YXZ');
        pose.scale.setScalar(size);
        visitPose(visitors, index, pose);
        const onBed = Math.abs(x) < 15.7 && Math.abs(z) < 14.9;
        const width = ray ? 2.78 : 1.27;
        shade.position.set(x+.42, .456, z-.37);
        shade.rotation.set(-Math.PI/2, 0, yaw);
        shade.scale.set(onBed ? size*width : 0, size*1.63, 1);
        visitPose(shadows, index, shade);
    }
    visitTick(scene, pulse, (seconds, age) => {
        let count = 0;
        const turn = seconds * speed;
        if (layout.gulls) {
            for (const [i, fish] of school.entries()) {
                const phase = turn + fish.x * .106;
                const x = 10.3*Math.sin(phase);
                // 常驻的鱼群沿北侧礁廊洄游，给家门口受召的访客留出独立水层。
                const reach = 2.79 + fish.z*.64;
                const z = -9.37 + reach*Math.cos(phase);
                const yaw = Math.atan2(10.3*Math.cos(phase), -reach*Math.sin(phase));
                swim(count++, x, z, 3.84 + fish.height, yaw, fish.size, 1.67*seconds+i);
            }
        }
        if (age < 8) {
            for (const [i, fish] of school.entries()) {
                const u = (age + .257*fish.x) / 6.11;
                if (u <= 0 || u >= 1) {
                    continue;
                }
                const across = -8.34 + 16.68*u;
                const depth = .71 + .84*Math.sin(u*6.28) + fish.z*.72;
                const x = pulse.x + across*pulse.cos + depth*pulse.sin;
                const z = pulse.z - across*pulse.sin + depth*pulse.cos;
                const yaw = pulse.yaw + Math.atan2(16.68, 5.275*Math.cos(u*6.28));
                swim(count++, x, z, 3.06 + fish.height, yaw, fish.size*visitScale(u)*.91, age*2.42+i);
            }
        }
        visitors.count = shadows.count = count;
        visitors.instanceMatrix.needsUpdate = shadows.instanceMatrix.needsUpdate = count > 0;
    });
}


// 伞盖的收缩先于触须，薄边逆光时比透明的中心亮。
function reefMedusae(scene, pulse, layout) {
    const count = 9;
    const material = new THREE.ShaderMaterial({
        uniforms: {time: scene.water.uniforms.time},
        vertexColors: true, transparent: true, depthWrite: false,
        vertexShader: `
            uniform float time;
            varying vec3 hue;
            varying float edge;
            void main() {
                float phase = time*2.25 + instanceMatrix[3].x;
                float tail = max(0.,-position.y);
                float close = sin(phase-tail*.72);
                vec3 point = position;
                point.xz *= 1. + .128*close;
                point.y *= 1. - .126*close;
                point.x += tail*.124*sin(tail*4. - phase);
                point.z += tail*.109*cos(tail*3.2 - phase);
                hue = color*(1.+.24*close);
                edge = 1.-abs((normalMatrix*normalize(mat3(instanceMatrix)*normal)).z);
                gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(point,1.);
            }
        `,
        fragmentShader: `
            varying vec3 hue;
            varying float edge;
            void main() {
                float rim = edge*edge;
                gl_FragColor = vec4(hue*(1.12+.59*rim)+vec3(.13,.28,.56)*rim, .48+.51*rim);
                #include <colorspace_fragment>
            }
        `,
    });
    const bells = seasonalBatch(scene, harborGeometry(scene, 'reef_medusa'), material, count);
    const glow = visitHalo(scene, count, '#538aff');
    const pose = new THREE.Object3D();
    visitTick(scene, pulse, (seconds, age) => {
        const ambient = layout.gulls ? 5 : 0;
        const active = ambient + (age < 8 ? 4 : 0);
        bells.count = glow.count = active;
        for (let i = 0; i < active; i++) {
            const summoned = i >= ambient;
            const phase = seconds * .26 + i * 2.4;
            const u = (age - .42 * (i-ambient))/6.61;
            const base = 1.58 - .24 * (i % 4);
            const size = summoned ? base * visitScale(u) : base;
            const x = summoned ? pulse.x - 3.3 + 2.34 * (i - ambient) : 7.37*Math.cos(i*1.82);
            const z = summoned ? pulse.z : -8.84 + 3.17*Math.sin(i*1.82);
            const height = summoned ? 1.69 + u*4.01 : 3.34 + .45*i;
            pose.position.set(x + 1.13*Math.sin(phase), height + .31*Math.cos(phase*2.37), z + Math.cos(phase));
            pose.rotation.set(.053, .094*Math.sin(phase), .161*Math.cos(phase), 'YXZ');
            pose.scale.setScalar(size);
            visitPose(bells, i, pose);
            pose.rotation.copy(scene.cam.rotation);
            pose.scale.setScalar(size*2.87);
            visitPose(glow, i, pose);
        }
        bells.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = active > 0;
    });
}

function tideLamps(scene, pulse, layout, island) {
    const winter = scene.season === 3;
    const id = winter ? 'tide_moonlight' : 'tide_lotus';
    const sites = [];
    const add = (x, z, size) => {
        if (tideOccupied(layout.pieces, x, z, .64) || !portFieldFree(island, x, z, 1.21)) {
            return;
        }
        sites.push({x, z, size});
    };
    if (layout.shore && layout.river) {
        for (const z of [-9.1, -4.02, 1.38, 9.16, 14.47]) {
            add(valleyRiver(z, 2), z, winter ? 1.24 : 1.42);
        }
    }
    if (layout.shore && layout.lake) {
        add(6.16, -8.44, 1.65);
        add(9.75, -7.18, 1.12);
    }
    if (layout.shore && !winter) {
        const lamps = (island.lights || []).map((_, i) => lampPoint(i));
        for (const [x, z] of [[-20.41,18.85],[-8.611,22.13],[.51,22.55],[22.1,15.08]]) {
            if (!lamps.some(([u, v]) => Math.hypot(u-x, v-z) < 2.24)) {
                add(x, z, 1.62);
            }
        }
    }
    const slots = sites.length + 3;
    const lights = visitGroup(scene, id, slots, null, !winter);
    const halo = visitHalo(scene, slots, winter ? '#7fceff' : '#ffad50');
    const pose = new THREE.Object3D();
    function lamp(i, x, z, height, size, t) {
        const phase = .81*t + 2.4*i;
        pose.position.set(x, height, z);
        pose.rotation.set(0, .27*Math.cos(phase*.45), winter ? 0 : .081*Math.sin(phase));
        pose.scale.setScalar(size);
        visitPose(lights, i, pose);
        pose.position.y = height + .064;
        pose.rotation.set(-Math.PI/2, 0, 0);
        pose.scale.setScalar(size*(2.48+.224*Math.sin(phase*3)));
        visitPose(halo, i, pose);
    }
    visitTick(scene, pulse, (t, age) => {
        let count = 0;
        for (const site of sites) {
            const shift = winter ? 0 : .269*Math.cos(.38*t+count);
            const bob = winter ? .021 : .041 + .027*Math.sin(.78*t+count);
            lamp(count++, site.x+shift, site.z+.51*shift, bob, site.size, t);
        }
        // 互动时化成三盏短暂浮在身边的灯。不会在陆地生成永久布景。
        if (age < 7) {
            for (let i = 0; i < 3; i++) {
                const u = (age - i*.46)/6;
                const angle = .49*t + i*2.094;
                const radius = 1.61 + 1.75*u;
                const y = .79 + 1.74*u + .3*Math.sin(t*2+i);
                lamp(count++, pulse.x+radius*Math.cos(angle), pulse.z+radius*Math.sin(angle), y, 1.22*visitScale(u), t);
            }
        }
        lights.count = halo.count = count;
        lights.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = count > 0;
    });
}


// 粉色卵粒、海雪和光点用同一片带柔边的圆片。实例只上传落点和序号，逐帧复用水面时钟。
function driftParticles(scene, pulse, sites, ambient, tint, rising) {
    const marineSnow = scene.region === 3 && scene.season === 3;
    const rate = scene.region === 3 ? .083 * reefWeather[scene.weather].current : .154;
    const capacity = ambient + 56;
    const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: {
            time: scene.water.uniforms.time, call: {value: pulse.origin},
            tint: {value: new THREE.Color(tint)}, rate: {value: rate},
            snow: {value: marineSnow}, rising: {value: rising},
        },
        vertexShader: `
            uniform float time, rate;
            uniform vec3 call;
            uniform bool snow, rising;
            varying vec2 uvDisc;
            void main() {
                float i = instanceMatrix[0].x;
                bool burst = instanceMatrix[0].y > .5;
                float phase = burst ? (time-call.z-.157*mod(i,9.))/4.24 : fract(i*.618+time*rate);
                float angle = i*2.4 + time*.234;
                float span = burst ? .24 + phase*(2.14+mod(i,7.)*.49) : .35 + mod(i,9.)*.277;
                vec2 center = burst ? call.xy : instanceMatrix[3].xz;
                vec2 offset = vec2(cos(angle),sin(angle))*span;
                float height = .88+phase*(3.9+mod(i,6.)*.33);
                if (snow && !burst) {
                    offset = vec2(18.4*sin(i*6.717)+.74*sin(angle),16.9*cos(i*3.177)+.58*cos(angle));
                    center = vec2(0.);
                    height = .55+(1.-phase)*7.21;
                } else if (!rising) {
                    offset.x += 2.17*phase;
                    height = 1.31+.26*cos(angle*2.)+sin(phase*3.14159)*(1.46+mod(i,4.)*.372);
                }
                vec3 point = vec3(center.x+offset.x+.38*cos(3.*angle),height,center.y+offset.y);
                vec4 view = modelViewMatrix * vec4(point,1.);
                float fade = smoothstep(0.,.16,phase)*(1.-smoothstep(.77,1.,phase));
                float radius = (.041 + mod(i,4.)*.012) * fade;
                view.xy += position.xy * radius * (snow ? .74 : 2.74);
                uvDisc = position.xy;
                gl_Position = projectionMatrix * view;
            }
        `,
        fragmentShader: `
            uniform vec3 tint;
            uniform bool snow;
            varying vec2 uvDisc;
            void main() {
                float dist = dot(uvDisc,uvDisc);
                float core = 1.-smoothstep(.038,.188,dist);
                float glow = 1.-smoothstep(.02,1.,dist);
                float alpha = snow ? .89*(1.-smoothstep(.18,1.,dist)) : min(1.,core+.43*glow*glow);
                gl_FragColor = vec4(tint*(1.+.31*core), alpha);
                #include <colorspace_fragment>
            }
        `,
    });
    const geometry = harborGeometry(scene, 'weathercard', true);
    const particles = new THREE.InstancedMesh(geometry, material, capacity);
    particles.frustumCulled = false;
    const marker = new THREE.Matrix4();
    for (let i = 0; i < capacity; i++) {
        const [x, z] = sites[i % sites.length];
        marker.setPosition(x, 0, z);
        marker.elements[0] = i;
        marker.elements[1] = Number(i >= ambient);
        particles.setMatrixAt(i, marker);
    }
    scene.world.add(particles);
    scene.clock.push(t => {
        particles.count = t - pulse.start < 5.52 ? capacity : ambient;
    });
}

function windChaff(scene, pulse, layout) {
    const beds = [[-6,-11.59],[-1.8,-12.8],[11.61,-11],[-13,13.43]];
    const ambient = layout.flowers ? 33 : 0;
    const chaff = visitGroup(scene, 'wind_chaff', ambient + 56);
    const pose = new THREE.Object3D();
    visitTick(scene, pulse, (seconds, age) => {
        chaff.count = ambient + (age < 5.52 ? 56 : 0);
        for (let i = 0; i < chaff.count; i++) {
            const burst = i >= ambient;
            const u = burst ? (age-.157*(i%9))/4.24 : (i*.618 + seconds*.154)%1;
            const angle = i*2.4 + seconds*.234;
            const [east, south] = beds[i%4];
            const radius = burst ? .24+u*(2.14+i%7*.49) : .35+i%9*.277;
            const x = (burst ? pulse.x : east) + Math.cos(angle)*radius + 2.17*u;
            const z = (burst ? pulse.z : south) + Math.sin(angle)*radius;
            const height = 1.31+.26*Math.cos(angle*2)+Math.sin(u*Math.PI)*(1.46+i%4*.372);
            pose.position.set(x, height, z);
            pose.scale.setScalar(1.35*visitScale(u));
            pose.rotation.set(angle, seconds, Math.sin(angle*3));
            visitPose(chaff, i, pose);
        }
        chaff.instanceMatrix.needsUpdate = chaff.count > 0;
    });
}

function seasonalDrift(scene, pulse, layout, house) {
    const {region, season} = scene;
    if (region === 3) {
        const sites = [[-16,7], [-12,14], [12,13], [17,5], [17,-9], [-17,-6], [-7,-16], [6,-17], house];
        const snow = season === 3;
        const count = snow ? 103 : 83;
        driftParticles(scene, pulse, sites, layout.gulls ? count : 0, snow ? 0xc5e6ff : 0xff94b7, !snow);
    } else if (region === 2) {
        const sites = [[-17.87,11.51], [-3.71,-17.24], [11.64,-20.21], [16.82,-16.74], house];
        driftParticles(scene, pulse, sites, layout.flowers ? 42 : 0, season ? 0x63faff : 0xffd7fa, true);
    } else if (season === 2) {
        windChaff(scene, pulse, layout);
    } else {
        driftParticles(scene, pulse, [house], 0, 0xffffff, false);
    }
}

function islandVisits(scene, island, layout) {
    const {region, season} = scene;
    const pulse = {start: -Infinity, x: 0, z: 0, origin: new THREE.Vector3(0, 0, -10)};
    scene.seasonAction = (x = cameraState.east, z = cameraState.south) => {
        pulse.start = islandSeconds;
        // 镜头旋转后仍从近侧横穿视野。避免风筝和鱼从屋顶中穿过。
        pulse.yaw = cameraState.yaw;
        pulse.cos = Math.cos(pulse.yaw);
        pulse.sin = Math.sin(pulse.yaw);
        const front = Math.min(3.47, 2.91 / Math.tan(cameraState.pitch));
        pulse.x = x + front * pulse.sin;
        pulse.z = z + front * pulse.cos;
        pulse.origin.set(x + pulse.sin, z + pulse.cos, pulse.start);
        if (scene.gustStart) {
            scene.gustStart.value = pulse.start;
        }
        if (region === 2 && season === 1) {
            scene.chimePulse = pulse.start;
            islandAmbience.ring();
        }
    };
    if (region === 1 && season < 2) {
        windKite(scene, pulse, layout);
    } else if (region === 2 && season > 1) {
        tideLamps(scene, pulse, layout, island);
    } else if (region === 3 && (season === 1 || season === 2)) {
        reefMigration(scene, pulse, layout);
    } else {
        if (region === 3 && season === 3) {
            reefMedusae(scene, pulse, layout);
        }
        seasonalDrift(scene, pulse, layout, portHome(island));
    }
}
