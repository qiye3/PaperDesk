// Blender 的材质组在解码时转为关节编号。远近景共用姿态，每只猫只需三组浮点参数。
const kittyBones = {
    body: 0, chest: 1, hip: 2, hind: 3, arm: 4, paw: 5, head: 6, ear: 7,
    eye: 8, lid: 9, tongue: 10, collar: 11, bell: 12, tail: 13,
};

function kittyGeometry(spec, pose, gesture, face) {
    const geometry = harborMesh(spec, false, false, 0, {}, 'full');
    const bones = new Uint8Array(spec.vertices);
    let first = 0;
    for (const [name, count] of spec.groups) {
        const tag = name.split('.')[0];
        bones.fill(kittyBones[tag], first, first + count);
        first += count;
    }
    geometry.setAttribute('kittyBone', new THREE.BufferAttribute(bones, 1));
    geometry.setAttribute('kittyPose', pose);
    geometry.setAttribute('kittyGesture', gesture);
    geometry.setAttribute('kittyFace', face);
    return geometry;
}

const kittyRig = `
    attribute float kittyBone;
    attribute vec4 kittyPose;
    attribute vec4 kittyGesture;
    attribute vec4 kittyFace;

    mat2 kittyTurn(float angle) {
        float c = cos(angle);
        float s = sin(angle);
        return mat2(c, s, -s, c);
    }

    // 按截面计算切线与局部坐标，尾巴从尾椎开始上扬，睡着后沿右侧拢向前爪。
    void kittyTail(inout vec3 p, inout vec3 n, float stand, float sleep, float stretch, float sway) {
        float t = clamp(-p.z/.64, 0., 1.);
        float u = 1.-t;
        float high = max(stand, stretch);
        vec3 base = vec3(.084, .117, -.139);
        base += high*vec3(-.08,.144,-.087);
        vec3 a = base + vec3(.24,-.054,-.107);
        vec3 b = vec3(.187+sway,.413,-.087);
        vec3 tip = vec3(.391+sway,.38,-.049);
        a = mix(a, base + vec3(.03, .077, -.26), high);
        b = mix(b, vec3(.154+sway, .707, -.564), high);
        tip = mix(tip, vec3(.085+sway, .603, -.299), high);
        a = mix(a, vec3(.398, .063, -.215), sleep);
        b = mix(b, vec3(.386, .061, .289), sleep);
        tip = mix(tip, vec3(.072+sway, .082, .265), sleep);
        vec3 center = base*u*u*u + 3.*a*u*u*t + 3.*b*u*t*t + tip*t*t*t;
        vec3 tangent = normalize((a-base)*u*u + 2.*(b-a)*u*t + (tip-b)*t*t);
        vec3 axis = normalize(vec3(1., .91, -.23));
        vec3 radial = normalize(cross(tangent, axis));
        vec3 binormal = cross(radial, tangent);
        p = center + p.x*radial + (p.y-.1)*binormal;
        n = n.x*radial + n.y*binormal - n.z*tangent;
    }

    void kittyAnimate(inout vec3 p, inout vec3 n) {
        float stand = kittyPose.x, sleep = kittyPose.y, stretch = kittyPose.z;
        float breath = kittyPose.w;
        float stepPhase = kittyGesture.x, stride = kittyGesture.y;
        float wash = kittyGesture.z, wipe = kittyGesture.w;
        float turn = kittyFace.x, dip = kittyFace.y;
        float shut = kittyFace.z, tongue = kittyFace.w;
        float bone = kittyBone;
        float side = sign(p.x);
        float high = max(stand, stretch);
        float sway = sin(stepPhase*.51) * (.041 + .03*stride) * (1.-.91*sleep);
        float bob = .014*stride*cos(2.*stepPhase) + .72*breath;
        if (bone == 13.) {
            kittyTail(p, n, stand, sleep, stretch, sway);
            return;
        }
        if (bone == 0. || bone == 1.) {
            float front = smoothstep(-.23,.12,p.z);
            p.y += .099*stand + (.143-.191*front)*stretch + bob;
            p.y -= (.062 + .025*front)*sleep;
            p.z += (.208*front-.111)*high;
            p.x += sleep*(.077-.093*front);
            return;
        }
        if (bone == 2. || bone == 3.) {
            // 同侧后肢稍后落地。四足交替支撑，落地半周期保持足底高度。
            float foot = bone == 3. ? 1. : 1.-smoothstep(.052,.215,p.y);
            float angle = stepPhase + 2.62;
            if (bone == 2.) {
                p.z += (.036+p.z)*(-.31*high);
                p.y += .028*high;
            }
            p.z -= high*(bone == 3. ? .235 : .137);
            p.z += foot*(.103*side*sin(angle)*stride - .05*stretch);
            p.y += foot*.062*max(0.,side*cos(angle))*stride;
            p.y += (1.-foot)*(.132*stand + .139*stretch);
            p.x -= (bone == 3. ? .044 : .023)*high*side;
            p.x += .041*sleep;
            return;
        }
        if (bone == 4. || bone == 5.) {
            float foot = bone == 5. ? 1. : 1.-smoothstep(.043,.232,p.y);
            p.z += .057*stand + foot*(.117*side*sin(stepPhase)*stride + .252*stretch + .12*sleep);
            p.y += foot*.076*max(0.,side*cos(stepPhase))*stride;
            p.y += (1.-foot)*(.051*stand - .093*stretch - .116*sleep);
            p.x -= foot*.091*sleep;
            // 右爪抬到下巴处，舔湿后从脸颊向上擦到耳根。
            float right = step(0.,side);
            float raised = right*wash;
            vec2 elbow = vec2(.212,.121);
            mat2 lift = kittyTurn(-1.50*raised);
            p.yz = elbow + lift*(p.yz-elbow);
            n.yz = lift*n.yz;
            p.y += right*foot*(.147*wipe + .025*tongue);
            p.x += right*foot*(.102*wipe + .01*wash);
            return;
        }
        if (bone == 11. || bone == 12.) {
            p.z += .081*stand + .144*stretch;
            p.y += .026*stand - .113*stretch + bob;
            p.y -= .145*sleep;
            p.x -= .071*sleep;
            if (bone == 12.) {
                p.x += .032*sin(stepPhase)*stride;
                p.z -= .053*wash;
            }
            return;
        }
        if (bone == 7.) {
            vec2 base = vec2(.132*side,.504);
            mat2 tilt = kittyTurn(-side*(sleep*.35 + .11*sin(stepPhase*1.72+side)));
            p.xy = base + tilt*(p.xy-base);
            n.xy = tilt*n.xy;
        }
        if (bone == 8.) {
            p.y = .431 + (p.y-.431)*(1.-shut);
            p.z -= .046*shut;
        }
        if (bone == 9.) {
            p.z += .005 - .06*(1.-shut);
        }
        if (bone == 10.) {
            p.y += .02*(1.-tongue);
            p.z -= .044*(1.-tongue);
            p.z += .044*tongue;
        }
        vec3 pivot = vec3(0.,.427,.082);
        p -= pivot;
        mat2 roll = kittyTurn(.246*sleep - .21*wipe - .132*wash - turn*.14);
        mat2 nod = kittyTurn(dip);
        mat2 look = kittyTurn(-turn);
        p.xy = roll*p.xy;
        n.xy = roll*n.xy;
        p.yz = nod*p.yz;
        n.yz = nod*n.yz;
        p.xz = look*p.xz;
        n.xz = look*n.xz;
        p += pivot + vec3(-.105*sleep, bob-.19*sleep-.122*stretch + .025*stand, .151*stand + .119*sleep + .19*stretch);
    }
`;

function kittyMaterial() {
    const material = new THREE.MeshStandardMaterial({roughness: .81, vertexColors: true});
    islandFinish(material);
    const finish = material.onBeforeCompile;
    material.customProgramCacheKey = () => 'aju';
    material.onBeforeCompile = function(shader, renderer) {
        finish.call(this, shader, renderer);
        shader.vertexShader = kittyRig + shader.vertexShader
            .replace('#include <beginnormal_vertex>',
                '#include <beginnormal_vertex>\nvec3 posedCat = position;\nkittyAnimate(posedCat,objectNormal);')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=posedCat;');
    };
    return material;
}

function kittyExpression(cat, pose, gesture, face, index) {
    const {time, elapsed, mode, curl, stride} = cat;
    const phase = cat.phase + time * .93;
    const breath = .0065 * Math.sin(2.6 * time + cat.seed);
    const blink = pasturePulse((time + cat.seed) % 4.45, .24);
    const stretch = mode === 'stretch' ? pasturePulse(elapsed, 2.5) : 0;
    const rub = mode === 'rub' ? pasturePulse(elapsed, 2.3) : 0;
    const sniff = mode === 'sniff' ? pasturePulse(elapsed, cat.duration) : 0;
    const washing = mode === 'wash';
    const wash = washing ? Math.min(1, elapsed * 2.4, (cat.duration - elapsed) * 2.4) : 0;
    // 两次舔爪，再向耳根洗脸。每组动作之间有短暂停顿。
    const beat = elapsed % 2.36;
    const lick = wash * (pasturePulse(beat - .41, .47) + pasturePulse(beat - .97, .47));
    const wipe = wash * pasturePulse(beat - 1.46, .84);
    const look = .19 * Math.sin(phase * .68) * (1 - wash - curl) + .245 * wash;
    const turn = look + .29 * curl + .38 * rub * Math.sin(3.4 * elapsed);
    const dip = .045 * Math.sin(phase) + .19 * wash + .16 * lick - .23 * rub
        + .22 * curl + (.67 + .13 * Math.sin(10 * time)) * sniff - .17 * stretch;
    pose.setXYZW(index, cat.rising, curl, stretch, breath);
    gesture.setXYZW(index, phase, stride, wash, wipe);
    face.setXYZW(index, turn, dip, Math.max(blink, curl, wash, rub, stretch), lick);
}

function drawKitties(scene, state, island, exits) {
    const homes = scene.catHomes;
    const region = state.current;
    if (!homes.length) {
        kittyMemory.delete(region);
        return;
    }
    const field = {
        island, region, exits, layout: state.portLayout, banks: scene.portBanks,
        free: scene.pasture?.free ?? pastureGround(state, scene.residentTrail, null, exits),
        occupied: scene.pasture?.occupied ?? new Map(),
    };
    const {cats, step, command} = kittyColony(homes, field, scene.night, kittyMemory.get(region) || new Map());
    kittyMemory.set(region, cats);

    const attribute = () => new THREE.InstancedBufferAttribute(new Float32Array(cats.size * 4), 4)
        .setUsage(THREE.DynamicDrawUsage);
    const pose = attribute();
    const gesture = attribute();
    const face = attribute();
    function model(level) {
        const key = 'walking_aju_' + level;
        scene.geos[key] ??= kittyGeometry(harborFiles.aju[level], pose, gesture, face);
        return scene.geos[key];
    }
    const mesh = pastureBatch(scene, model(1), kittyMaterial(), cats.size);
    const shadow = pastureBatch(scene, harborGeometry(scene, 'pasture_shade'), new THREE.MeshBasicMaterial({
        color: '#37291e', transparent: true, depthWrite: false, opacity: .24,
    }), cats.size);
    const point = new THREE.Vector3();
    const root = new THREE.Object3D();
    const camera = new THREE.Matrix4();
    let last;
    let previousPixels;
    let next = 0;
    function update(seconds) {
        const {cam} = scene;
        const far = cameraState.scale < 2;
        const pixels = innerHeight / (cam.top - cam.bottom);
        if (seconds < next && camera.equals(cam.matrixWorldInverse) && pixels === previousPixels) {
            return;
        }
        camera.copy(cam.matrixWorldInverse);
        previousPixels = pixels;
        if (seconds >= next) {
            const dt = last === undefined ? 0 : Math.min(.12, seconds - last);
            step(dt);
            last = seconds;
            next = seconds + 1 / (far ? 15 : 30) - .002;
        }

        let count = 0;
        for (const cat of cats.values()) {
            const {x, z, yaw, floor, home, rising, curl} = cat;
            const scale = home.size;
            cat.center = floor + scale * (.33 - .131 * curl);
            point.set(x, cat.center, z).project(cam);
            cat.visible = Math.abs(point.x) < 1.16 && Math.abs(point.y) < 1.2;
            if (!cat.visible) {
                continue;
            }
            kittyExpression(cat, pose, gesture, face, count);
            root.position.set(x, floor + .008, z);
            root.rotation.set(0, yaw, 0);
            root.scale.setScalar(scale);
            root.updateMatrix();
            mesh.setMatrixAt(count, root.matrix);
            root.position.y = floor + .013;
            root.scale.set(.267 * scale, .02, (.29 + .114 * rising + .058 * curl) * scale);
            root.updateMatrix();
            shadow.setMatrixAt(count, root.matrix);
            count++;
        }
        mesh.count = count;
        shadow.count = count;
        if (count) {
            mesh.geometry = model(pixels > 49 && count * harborFiles.aju[0].count < 480000 ? 0 : 1);
            for (const buffer of [pose, gesture, face, mesh.instanceMatrix, shadow.instanceMatrix]) {
                buffer.needsUpdate = true;
            }
        }
    }
    scene.clock.push(update);

    function pick(event) {
        if (sceneCovered || !['home', 'detail', 'kitty'].includes(screen)) {
            return;
        }
        if (event.target !== scene.gl.domElement && !event.target.closest?.('[data-op="cell"]')) {
            return;
        }
        const bounds = scene.gl.domElement.getBoundingClientRect();
        const pixels = bounds.height / (scene.cam.top - scene.cam.bottom);
        let nearest = Infinity;
        let key;
        for (const [id, cat] of cats) {
            if (!cat.visible) {
                continue;
            }
            point.set(cat.x, cat.center, cat.z).project(scene.cam);
            const dx = event.clientX - bounds.left - (point.x + 1) * bounds.width / 2;
            const dy = event.clientY - bounds.top - (1 - point.y) * bounds.height / 2;
            const distance = Math.hypot(dx, dy);
            if (distance < nearest && distance < Math.max(9, pixels * .369 * cat.home.size)) {
                nearest = distance;
                key = id;
            }
        }
        return key;
    }

    function interact(key, mode) {
        const cat = cats.get(key);
        if (!cat) {
            return;
        }
        if (mode) {
            command(key, mode, cameraState.yaw);
        }
        const traveling = mode === 'back' || mode === 'walk';
        const end = mode === 'walk' ? cat.trail.at(-1) : cat.home;
        const east = traveling ? (cat.x + end.x) / 2 : cat.x;
        const south = traveling ? (cat.z + end.z) / 2 : cat.z;
        const scale = traveling ? 5.5 : Math.min(15, 13.5 / cat.home.size);
        const pitch = Math.min(cameraState.pitch, traveling ? .66 : .51);
        Object.assign(cameraState, {east, south, scale, pitch, touring: false});
        next = 0;
    }
    function status(key) {
        const cat = cats.get(key);
        if (cat?.command) {
            return kittyActions[cat.command];
        }
        if (cat?.mode === 'sniff' && !cat.index) {
            return '周围没有通路';
        }
        return cat && kittyActions[cat.mode];
    }
    return {interact, pick, status};
}
