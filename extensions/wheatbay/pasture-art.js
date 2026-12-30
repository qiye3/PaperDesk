// Blender 导出的材质分区标记关节。近远景共用同一套动作，每个品种仍然只绘制一批实例。
const pastureBones = {
    body: 0, left: 1, right: 2, wingL: 3, wingR: 4, head: 5, eyes: 6, earL: 7, earR: 8,
    neck: 9, beeL: 10, beeR: 11, flapL: 12, flapR: 13,
};
const pastureEyes = {mallard: .509, quail: .449, goose: .769, bunny: .446, goat: .539, alpaca: .752, silkworm: .272};

function pastureMaterial() {
    const material = new THREE.MeshStandardMaterial({roughness: .8, vertexColors: true});
    islandFinish(material);
    const surface = material.onBeforeCompile;
    material.customProgramCacheKey = () => 'pastureJoints';
    material.onBeforeCompile = function(shader, renderer) {
        surface.call(this, shader, renderer);
        shader.vertexShader = `
            attribute vec3 animalJoint;
            attribute vec4 animalPose;
            attribute vec4 animalGesture;
            mat2 bendJoint(float a) {
                float c = cos(a), s = sin(a);
                return mat2(c,s,-s,c);
            }
            void animateBees(inout vec3 p, inout vec3 n, float bone, float phase, float rest, float dance) {
                float side = (bone == 10. || bone == 12.) ? -1. : 1.;
                vec2 pivot = vec2(side*.231, .561 + side*.066);
                if (bone > 11.5) {
                    float wing = sign(p.x-pivot.x);
                    mat2 flap = bendJoint(wing*(.29 + .54*sin(phase*30.+side))*(1.-rest));
                    p.xy = pivot + flap*(p.xy-pivot);
                    n.xy = flap*n.xy;
                }
                float arc = phase*2.1;
                p.x += side*(.124 + .034*dance)*sin(arc)*(1.-rest);
                p.z += side*(.142*cos(arc) + .106*dance*sin(2.*arc))*(1.-rest);
                p.y += (.077 + .07*dance)*cos(phase*4.5+side)*(1.-rest) - rest*.17;
            }
            void animateAnimal(inout vec3 p, inout vec3 n) {
                float bone = animalJoint.x, eye = animalJoint.y;
                bool bird = animalJoint.z == 1.;
                bool rabbit = animalJoint.z == 2.;
                float stride = animalPose.x, dip = animalPose.y, rest = abs(animalPose.z), phase = animalPose.w;
                float look = animalGesture.x, tilt = animalGesture.y, accent = animalGesture.z;
                if (bone > 9.5) {
                    animateBees(p, n, bone, phase, rest, accent);
                    return;
                }
                if (eye < .3) {
                    float wave = .5 + .5*sin(phase*5. - p.z*11.);
                    p.y += .049*wave*(1.-rest) - .034*rest;
                    p.z += .035*wave*(1.-rest);
                }
                if (bone == 1. || bone == 2.) {
                    // 四足动物的前后腿各绕自己的髋点，兔子用前后肢成对收放。
                    float side = bone == 1. ? 1. : -1.;
                    float front = sign(p.z);
                    vec2 pivot = bird ? vec2(.145,0.) : vec2(.233,front*.13);
                    float kick = rabbit ? front*accent : stride*side;
                    mat2 swing = bendJoint(kick*.57);
                    p.yz = pivot + swing*(p.yz-pivot);
                    n.yz = swing*n.yz;
                    p.y += .043*max(0.,kick);
                    p.y *= 1. - .69*rest;
                    return;
                }
                if (bone == 3. || bone == 4.) {
                    float side = bone == 3. ? -1. : 1.;
                    float opening = .15*abs(stride) + accent;
                    if (abs(look) > 1. && look*side < 0.) opening *= .22;
                    mat2 flap = bendJoint(side*opening);
                    vec2 hinge = vec2(side*.153,.371);
                    p.xy = hinge + flap*(p.xy-hinge);
                    n.xy = flap*n.xy;
                }
                if (bone == 0. && eye > .3) {
                    float tail = smoothstep(.25,.38,-p.z);
                    p.x += tail * (.05*stride - .074*look);
                    p.y += tail * .045*accent;
                }
                if (bone >= 5.) {
                    if (bone == 6.) {
                        p.y = mix(p.y, eye+(p.y-eye)*.12, max(rest,animalGesture.w));
                    }
                    if (bone == 7. || bone == 8.) {
                        float side = bone == 7. ? -1. : 1.;
                        float flick = .08*sin(phase*3.6+side) + .55*max(0.,side*accent);
                        mat2 ear = bendJoint(-side*(rest*.72 + flick + .18*abs(stride)));
                        vec2 base = vec2(.09*side, eye+.08);
                        p.xy = base + ear*(p.xy-base);
                        n.xy = ear*n.xy;
                    }
                    // 歪头以双眼中点为轴。低头时长颈略微回弯，嘴落在窝前的食盆上。
                    float crown = smoothstep(eye-.193,eye-.07,p.y);
                    mat2 curious = bendJoint(tilt*crown);
                    p.xy = vec2(0.,eye) + curious*(p.xy-vec2(0.,eye));
                    n.xy = curious*n.xy;
                    float grooming = bird ? max(rest, smoothstep(1.05,1.73,abs(look))) : 0.;
                    float neckBend = smoothstep(.272,.54,p.y);
                    if (bird && eye > .7) p.y -= .087*neckBend*grooming;
                    vec2 hinge = eye < .3 ? vec2(.16,.14) : vec2(.288,.081);
                    mat2 nod = bendJoint(mix(dip, eye < .3 ? .24 : .68, rest));
                    p.yz = hinge + nod*(p.yz-hinge);
                    n.yz = nod*n.yz;
                    if (eye > .7) {
                        p.z -= neckBend*mix(.16*smoothstep(.66,1.27,dip)*(1.-rest),.194,grooming);
                    } else if (bird) {
                        p.z -= .064*grooming;
                    }
                    float tuck = sign(animalPose.z)*(bird ? 1.73 : .79*step(.3,eye));
                    mat2 glance = bendJoint(-mix(look,tuck,rest));
                    vec2 neck = vec2(0.,hinge.y);
                    p.xz = neck + glance*(p.xz-neck);
                    n.xz = glance*n.xz;
                }
                if (eye > .3) p.y -= .086*rest;
            }
        ` + shader.vertexShader
            .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 mobilePosition=position;animateAnimal(mobilePosition,objectNormal);')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=mobilePosition;');
    };
    return material;
}

function pastureGeometry(kind, level, poses, gestures) {
    const spec = harborFiles[kind][level];
    const geometry = harborMesh(spec, false, false, 0, {}, 'living');
    const joints = new Float32Array(geometry.attributes.position.count * 3);
    const species = pastureSpecies[kind];
    // 明确标记鸟脚和兔爪，不依赖眼睛高度推断物种。
    const form = kind === 'bunny' ? 2 : Number(Boolean(species.bird));
    const eye = pastureEyes[kind] || 0;
    let at = 0;
    for (const [name, count] of spec.groups) {
        const joint = name.split('.')[0].slice(6);
        if (joint === 'anchor') {
            continue;
        }
        const bone = pastureBones[joint];
        for (let i = 0; i < count; i++) {
            joints[at++] = bone;
            joints[at++] = eye;
            joints[at++] = form;
        }
    }
    geometry.setAttribute('animalJoint', new THREE.BufferAttribute(joints, 3));
    geometry.setAttribute('animalPose', poses);
    geometry.setAttribute('animalGesture', gestures);
    return geometry;
}

// 归巢标记留在经营格。蚕的桑叶和蜂巢继续使用原模型的固定部分。
function pastureHome(scene, type, x, z, feeding) {
    if (type === 'apiary' || type === 'silkworm') {
        scene.shape(harborPart(scene, type, 'anchor'), x, .462, z, 1, 1, 1, harborWhite);
    } else {
        if (scene.season === 3 && scene.region !== 3 && type === 'alpaca') {
            harborModel(scene, 'winter_shelter', 0, {}, [x,.462,z]);
            scene.glow(x-.38,1.034,z+.1,.66);
        }
        harborModel(scene, 'pasture_bed', 0, {}, [x,.462,z]);
        if (feeding) {
            harborModel(scene, 'pasture_food', 0, {}, [x,.462,z]);
        }
    }
}

function pastureBatch(scene, geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = !material.transparent;
    scene.world.add(mesh);
    return mesh;
}

// 复用 Blender 导出的圆形接触阴影。水面以下的脚由海面遮挡，尾波使用一批透明实例。
function pastureWake(scene) {
    return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
            time: scene.water.uniforms.time,
            foam: scene.water.uniforms.foam,
        },
        vertexShader: `
            varying vec2 local;
            varying float phase;
            void main() {
                local = position.xz;
                phase = dot(instanceMatrix[3].xz,vec2(.073,.127));
                gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
            }
        `,
        fragmentShader: `
            uniform float time;
            uniform vec3 foam;
            varying vec2 local;
            varying float phase;
            float ring(float age) {
                vec2 center = vec2(0.,.15-.22*age);
                float radius = length(local-center) + .019*sin(local.y*7.+local.x*5.+time);
                float arc = abs(radius - .31 - age*.6);
                float highlight = 1. - smoothstep(.007,.046,arc);
                return highlight * sin(age*3.14159);
            }
            void main() {
                float beat = time*.86 + phase;
                float ripple = ring(fract(beat)) + ring(fract(beat+.5));
                float trail = smoothstep(-.13,.44,-local.y);
                float fade = 1.-smoothstep(.81,.99,length(local));
                float glint = .76 + .24*cos(local.x*7. - local.y*3. + time*3.);
                gl_FragColor = vec4(foam,ripple*fade*glint*(.25+.37*trail));
                #include <colorspace_fragment>
            }
        `,
    });
}

// 只在近景拍水时画飞溅的细珠。最多同时给六只鸟绘制水花，仍只需一次实例绘制。
function pastureSplash(scene, swimmers) {
    const perBird = 6;
    const limit = Math.min(6, swimmers) * perBird;
    const material = new THREE.MeshBasicMaterial({
        color: scene.water.uniforms.foam.value, transparent: true, opacity: .86, depthWrite: false,
    });
    const mesh = pastureBatch(scene, scene.geos.rock, material, limit);
    const drop = new THREE.Matrix4();
    let count = 0;
    function spray(animal) {
        if (count >= limit) {
            return;
        }
        const {x, z, yaw, time, started, wait} = animal;
        const age = time - started;
        const intensity = Math.min(1, age * 5, wait * 5);
        const east = Math.cos(yaw);
        const south = Math.sin(yaw);
        for (let i = 0; i < perBird; i++) {
            const height = i * .39 % 1;
            const progress = (age * 2.74 + i * .329) % 1;
            const across = (i % 2 ? 1 : -1) * (.214 + progress * (.23 + .19 * height));
            const along = (height - .5) * .34;
            const y = .03 + progress * (1 - progress) * (.94 + .98 * height);
            const radius = intensity * (.019 + .015 * height) * Math.sin(progress * Math.PI);
            drop.makeScale(radius, radius * 1.36, radius);
            drop.setPosition(x + across * east + along * south, y, z - across * south + along * east);
            mesh.setMatrixAt(count++, drop);
        }
    }
    function finish() {
        mesh.count = count;
        if (count) {
            mesh.instanceMatrix.needsUpdate = true;
        }
        count = 0;
    }
    return {spray, finish};
}

function pasturePauseGesture(animal, pose) {
    const {mode, info, side} = animal;
    const age = animal.time - animal.started;
    const envelope = Math.max(0, Math.min(1, age * 3, animal.wait * 3));
    if (mode === 'idle' || mode === 'listen' || mode === 'probe') {
        const scan = Math.sin(2.67 * age) * side * envelope;
        pose.look += scan * .52;
        pose.tilt += scan * .17;
        pose.accent = scan;
    } else if (mode === 'greet') {
        const hello = pasturePulse(age - animal.reply - .22, .82);
        pose.forward = .061 * hello;
        pose.tilt = .18 * hello * side;
        pose.accent = .49 * hello;
    } else if (mode === 'shake') {
        const flick = Math.sin(age * 24) * envelope;
        pose.roll += flick * .106;
        pose.look = flick * .57;
        pose.accent = info.bird ? .76 * Math.abs(flick) : flick;
    } else if (mode === 'preen') {
        const comb = Math.sin(age * 9.3);
        pose.look = side * (1.94 + .27 * comb) * envelope;
        pose.accent = (.63 + .18 * comb) * envelope;
        pose.tilt = -.29 * side * envelope;
        pose.blink = Math.max(pose.blink, envelope * .75);
    } else if (mode === 'bathe') {
        pose.roll += .14 * Math.sin(age * 6.5) * envelope;
        pose.accent = (.67 + .42 * Math.sin(age * 17)) * envelope;
    } else if (mode === 'stretch') {
        pose.pitch = .154 * envelope;
        pose.forward = -.064 * envelope;
        pose.wave = .74 * envelope;
    } else if (mode === 'chew') {
        pose.accent = .65 * Math.sin(age * 4) * envelope;
        pose.look = .31 * side * envelope;
    } else if (mode === 'dance') {
        pose.accent = envelope;
        pose.roll = .18 * Math.sin(age * 7) * envelope;
    }
}

function pasturePetGesture(animal, pose) {
    const {kind, info, side, response} = animal;
    const pat = pasturePulse(response, 1.32);
    const elapsed = 1.32 - response;
    pose.tilt = .27 * side * pat;
    if (info.bird) {
        const flap = kind === 'quail' ? 24 : 16;
        pose.accent = (.84 + .48 * Math.sin(elapsed * flap)) * pat;
        pose.bob += (kind === 'goose' ? .052 : .09) * pat;
    } else if (kind === 'bunny') {
        const bounce = pasturePulse(elapsed - .14, .49) + .67 * pasturePulse(elapsed - .64, .42);
        pose.bob += .213 * bounce;
        pose.accent = .91 * bounce;
    } else if (kind === 'alpaca') {
        pose.forward = .094 * pat;
        pose.blink = Math.max(pose.blink, pat);
        pose.accent = .82 * Math.sin(elapsed * 13) * pat;
    } else if (kind === 'goat') {
        pose.bob += .152 * pat;
        pose.pitch = -.28 * pat;
        pose.wave += .56 * pat;
    } else if (kind === 'apiary') {
        pose.accent = pat;
        pose.bob += .145 * pat;
    } else {
        pose.look = .46 * Math.sin(elapsed * 7) * pat;
    }
}

// 各动物的开始时刻错开。每个可见实例只算一次眼神、耳翼和身体重心。
function pastureGesture(animal, pose) {
    const {kind, info, mode, time, response, rest} = animal;
    const phase = time + (animal.home * .97) % 32;
    const awake = 1 - rest;
    const wave = animal.wave;
    const blink = (phase + animal.home * .24) % (2.65 + (animal.home % 13) * .12);
    pose.phase = phase;
    pose.wave = wave;
    pose.blink = Math.max(0, 1 - Math.abs(blink - .084) * 12);
    pose.look = .12 * Math.sin(phase * 1.66) + (animal.target - animal.yaw) * .18;
    pose.tilt = .052 * Math.sin(phase * 2.37);
    pose.accent = 0;
    pose.bob = .005 * Math.sin(phase * 3) + .021 * wave * wave;
    pose.forward = 0;
    pose.roll = wave * (info.bird ? .112 : .035);
    pose.pitch = 0;
    if (mode !== 'walk' && mode !== 'swim' && mode !== 'sleep') {
        pasturePauseGesture(animal, pose);
    }
    if (kind === 'bunny') {
        const jump = Math.sin(Math.PI * animal.step);
        pose.bob += .182 * jump * jump;
        pose.pitch -= .19 * Math.sin(2 * Math.PI * animal.step);
        pose.accent += jump * .81;
    }
    if (response) {
        pasturePetGesture(animal, pose);
    }
    pose.roll *= awake;
    pose.bob *= awake;
    pose.tilt *= awake;
    pose.accent *= awake;
    pose.breath = rest ? rest * .033 * Math.sin(phase * 2.14) : 0;
}

// 三个支撑点沿行进方向跟随岸坡。浅滩收起摇摆，浮起后只随水起伏。
function pastureLevel(animal, pose, bank, ground) {
    const {x, z, yaw, from, to, step} = animal;
    let floor = ground(from) * (1 - step) + ground(to) * step;
    pose.afloat = 0;
    if (animal.info.swimmer && bank && (animal.bath || animal.returning || animal.afloat)) {
        const east = Math.sin(yaw) * .156;
        const south = Math.cos(yaw) * .156;
        const front = bank(x + east, z + south);
        const back = bank(x - east, z - south);
        const height = (bank(x, z) * 2 + front + back) / 4;
        floor = Math.max(-.151, height + .017);
        if (animal.crossing) {
            const intoWater = animal.crossing > 0 ? step : 1 - step;
            const land = animal.crossing > 0 ? ground(from) : ground(to);
            const fall = Math.max(0, Math.min(1, (intoWater - .51) / .46));
            const lift = Math.sin(Math.PI * intoWater) ** 2;
            floor = Math.max(floor, land - (land + .151) * fall * fall * (3 - 2 * fall) + .121 * lift);
            pose.accent += .91 * lift;
            pose.pitch += animal.crossing * .162 * lift;
        }
        const floating = Math.min(1, Math.max(0, (.136 - floor) / .23));
        pose.afloat = floating;
        pose.roll *= 1 - .82 * floating;
        pose.roll += .09 * floating * Math.max(-1, Math.min(1, animal.target - yaw));
        if (!animal.crossing) {
            pose.pitch += (back - front) * .32 * (1 - floating);
        }
        pose.bob = pose.bob * (1 - floating) + .018 * floating * Math.sin(pose.phase * 3.82);
    }
    pose.floor = floor;
    if (animal.kind === 'silkworm') {
        const offLeaf = Math.min(1, Math.hypot(x - animal.hx, z - animal.hz) * 1.95);
        pose.bob -= offLeaf * .085;
    }
}

function drawPasture(state, scene, entries, kittyExits) {
    if (!entries.length) {
        if (!state.survey && !portStudio.active()) {
            pastureMemory.delete(state.current);
        }
        return;
    }
    const memory = pastureMemory.get(state.current) || new Map();
    pastureMemory.set(state.current, memory);
    const bank = pastureBank(scene, entries);
    const free = pastureGround(state, scene.residentTrail, bank, kittyExits);
    const weather = scene.region === 3 ? 'clear' : scene.weather;
    const flock = pastureWalk(free, entries, scene.night, memory, weather);
    const island = IslandFarm.current(state);
    function ground(index) {
        if (island.cells[index]?.type === 'path') {
            return .494;
        }
        return island.ground[index] ? .48 : .462;
    }
    const material = pastureMaterial();
    const batches = new Map();
    for (const animal of flock.herd) {
        if (!batches.has(animal.kind)) {
            batches.set(animal.kind, {kind:animal.kind, animals:[], levels:[]});
        }
        batches.get(animal.kind).animals.push(animal);
    }
    function level(batch, index) {
        if (!batch.levels[index]) {
            const geometry = pastureGeometry(batch.kind, index, batch.poses, batch.gestures);
            scene.geos['walking_'+batch.kind+index] = geometry;
            batch.levels[index] = geometry;
        }
        return batch.levels[index];
    }
    for (const batch of batches.values()) {
        const count = batch.animals.length;
        batch.poses = new THREE.InstancedBufferAttribute(new Float32Array(count*4), 4).setUsage(THREE.DynamicDrawUsage);
        batch.gestures = new THREE.InstancedBufferAttribute(new Float32Array(count*4), 4).setUsage(THREE.DynamicDrawUsage);
        batch.mesh = pastureBatch(scene, level(batch, 1), material, count);
    }
    const disc = harborGeometry(scene, 'pasture_shade');
    const swimmers = flock.herd.filter(animal => flock.canSwim(animal.home)).length;
    const wakes = swimmers ? pastureBatch(scene, disc, pastureWake(scene), swimmers) : null;
    const splash = swimmers ? pastureSplash(scene, swimmers) : null;
    const pose = {};
    const shadow = pastureBatch(scene, disc, new THREE.MeshBasicMaterial({
        color: '#2a3134', transparent:true, opacity:.23, depthWrite:false,
    }), entries.length);
    const point = new THREE.Vector3();
    const root = new THREE.Object3D();
    const shade = new THREE.Matrix4();
    const wake = new THREE.Object3D();
    let last, next = 0, view = -1, yaw, east, south, pitch, width, height;
    function update(seconds) {
        const far = cameraState.scale < 2;
        // 近处动作独立更新，远处降低姿态刷新频率。相机改变时立即刷新裁剪结果。
        const cam = scene.cam;
        const cameraChanged = view !== cameraState.scale || yaw !== cameraState.yaw ||
            east !== cameraState.east || south !== cameraState.south || pitch !== cameraState.pitch || width !== cam.right || height !== cam.top;
        if (seconds < next && !cameraChanged) {
            return;
        }
        if (seconds >= next) {
            const dt = last === undefined ? 0 : Math.min(.12, seconds-last);
            if (dt > 0) {
                flock.step(dt);
            }
            last = seconds;
            next = seconds + 1/(far ? 15 : 30) - .002;
        }
        ({scale:view,yaw,east,south,pitch} = cameraState);
        width = cam.right;
        height = cam.top;
        let shadows = 0;
        let ripples = 0;
        const pixels = innerHeight/(cam.top-cam.bottom);
        for (const batch of batches.values()) {
            const {mesh, poses, gestures, kind} = batch;
            let count = 0;
            for (const animal of batch.animals) {
                point.set(animal.x,.72,animal.z).project(cam);
                animal.visible = Math.abs(point.x)<1.16 && Math.abs(point.y)<1.2;
                if (!animal.visible) {
                    continue;
                }
                pastureGesture(animal, pose);
                pastureLevel(animal, pose, bank, ground);
                const x = pose.forward ? animal.x + pose.forward * Math.sin(animal.yaw) : animal.x;
                const z = pose.forward ? animal.z + pose.forward * Math.cos(animal.yaw) : animal.z;
                animal.center = pose.floor + pose.bob + .47 * animal.info.height - .08 * animal.rest;
                root.position.set(x, pose.floor + pose.bob, z);
                root.rotation.set(pose.pitch, animal.yaw, pose.roll, 'YXZ');
                root.scale.set(1 + pose.breath * .34, 1 + pose.breath, 1);
                root.updateMatrix();
                mesh.setMatrixAt(count, root.matrix);
                poses.setXYZW(count, pose.wave, animal.dip, animal.rest * animal.side, pose.phase);
                gestures.setXYZW(count, pose.look, pose.tilt, pose.accent, pose.blink);
                count++;
                if (kind === 'apiary') {
                    continue;
                }
                const size = (kind === 'silkworm' ? .14 : .246) - Math.max(0, pose.bob) * .25;
                const groundY = animal.crossing && bank ? bank(x, z) + .022 : pose.floor + .013;
                shade.makeScale(size, .02, size * 1.12).setPosition(x, Math.max(.004, groundY), z);
                shadow.setMatrixAt(shadows++, shade);
                if (wakes && pose.afloat > .16) {
                    const spread = (.58 + .132 * pose.accent) * pose.afloat;
                    wake.scale.set(spread, .02, spread * 1.31);
                    wake.rotation.y = animal.yaw;
                    wake.position.set(x, .009, z);
                    wake.updateMatrix();
                    wakes.setMatrixAt(ripples++, wake.matrix);
                    if (!far && animal.mode === 'bathe') {
                        splash.spray(animal);
                    }
                }
            }
            mesh.count = count;
            if (!count) {
                continue;
            }
            // 贴近时才载入完整模型。密集畜群限制每批三角面，避免上百只动物同时使用近景网格。
            const full = pixels > 49 && count*harborFiles[kind][0].count < 480000;
            mesh.geometry = level(batch, full ? 0 : 1);
            mesh.instanceMatrix.needsUpdate = true;
            poses.needsUpdate = true;
            gestures.needsUpdate = true;
        }
        if (wakes) {
            splash.finish();
            wakes.count = ripples;
            if (ripples) {
                wakes.instanceMatrix.needsUpdate = true;
            }
        }
        shadow.count = shadows;
        if (shadows) {
            shadow.instanceMatrix.needsUpdate = true;
        }
    }
    scene.clock.push(update);
    function interact(index, command) {
        const animal = memory.get(index);
        if (!animal) {
            return;
        }
        if (command === 'swim' && flock.canSwim(index)) {
            const pool = flock.swimTarget(animal);
            const distance = Math.hypot(pool.x - animal.x, pool.z - animal.z);
            const scale = Math.max(1, Math.min(4.82, 31 / (distance + 5.5)));
            const east = animal.x * .37 + pool.x * .63;
            const south = animal.z * .37 + pool.z * .63;
            Object.assign(cameraState, {east, south, scale, touring: false});
        } else if (command || !animal.visible || cameraState.scale < 2) {
            const recall = command === true;
            const east = recall ? animal.hx : animal.x;
            const south = recall ? animal.hz : animal.z;
            const scale = Math.max(command === 'preen' ? 5.4 : homeScale, cameraState.scale);
            Object.assign(cameraState, {east, south, scale, touring: false});
        }
        flock.interact(index, command);
        next = 0;
    }
    function pick(event) {
        if (sceneCovered || !['home','detail'].includes(screen) || state.survey) {
            return;
        }
        if (event.target !== scene.gl.domElement && !event.target.closest?.('[data-op="cell"]')) {
            return;
        }
        const pixels = innerHeight/(scene.cam.top-scene.cam.bottom);
        let chosen, best = Infinity;
        for (const animal of flock.herd) {
            if (!animal.visible) {
                continue;
            }
            point.set(animal.x, animal.center, animal.z).project(scene.cam);
            const x = event.clientX-(point.x+1)*innerWidth/2;
            const y = event.clientY-(1-point.y)*innerHeight/2;
            const d = x*x+(y*.84)**2;
            if (d < best && d < Math.max(7,pixels*.42)**2) {
                best=d;
                chosen=animal;
            }
        }
        return chosen?.home;
    }
    return {interact, pick, status: flock.status, canSwim: flock.canSwim, free, occupied: flock.occupied};
}
