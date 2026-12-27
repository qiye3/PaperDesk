// Blender 在合并网格前把头、对角腿、耳翼等写入材质分区。每个品种只需一次实例绘制。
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
            attribute vec2 animalJoint;
            attribute vec4 animalPose;
            mat2 bendJoint(float a) {
                float c=cos(a), s=sin(a);
                return mat2(c,s,-s,c);
            }
            void animateAnimal(inout vec3 p,inout vec3 n) {
                float bone=animalJoint.x, eye=animalJoint.y;
                float stepAngle=animalPose.x, dip=animalPose.y, rest=animalPose.z, phase=animalPose.w;
                if(bone>9.5){
                    // 两只蜜蜂交错盘旋，落在蜂巢旁时收翼。
                    float signX=(bone==10.||bone==12.)?-1.:1.;
                    if(bone>11.5){
                        float wing=sign(p.x-signX*.231);
                        mat2 flap=bendJoint(wing*(.29+.54*sin(phase*30.))*(1.-rest));
                        vec2 pivot=vec2(signX*.231,.561+signX*.066);
                        p.xy=pivot+flap*(p.xy-pivot);
                        n.xy=flap*n.xy;
                    }
                    p.x+=signX*.14*sin(phase*2.1)*(1.-rest);
                    p.z+=signX*.16*cos(phase*2.1)*(1.-rest);
                    p.y+=.082*cos(phase*4.5+signX)*(1.-rest)-rest*.17;
                    return;
                }
                if(eye<.3){
                    // 蚕的各腹节依次收缩，头部和触角一起探向叶面。
                    float wave=.5+.5*sin(phase*5.-p.z*11.);
                    p.y+=.047*wave*(1.-rest)-.08*rest;
                    p.z+=.03*wave;
                }
                if(bone==1.||bone==2.){
                    float side=bone==1.?1.:-1.;
                    float stride=stepAngle*side;
                    bool bird=(eye<.53 && abs(eye-.446)>.001) || eye>.76;
                    float hip=bird?.145:.233;
                    mat2 swing=bendJoint(stride*.58);
                    p.yz=vec2(hip,0.)+swing*(p.yz-vec2(hip,0.));
                    n.yz=swing*n.yz;
                    p.y+=.046*max(0.,stride);
                    p.y=mix(p.y,p.y*.31,rest);
                }else{
                    if(bone==3.||bone==4.){
                        float side=bone==3.?-1.:1.;
                        mat2 flap=bendJoint(side*(.17*abs(stepAngle)+max(0.,-dip)*2.8));
                        vec2 hinge=vec2(side*.16,.35);
                        p.xy=hinge+flap*(p.xy-hinge);
                        n.xy=flap*n.xy;
                    }
                    if(bone>=5.){
                        if(bone==6.){
                            float blink=smoothstep(.986,1.,cos(phase*1.87));
                            p.y=mix(p.y,eye+(p.y-eye)*.12,max(rest,blink));
                        }
                        if(bone==7.||bone==8.){
                            float side=bone==7.?-1.:1.;
                            mat2 tilt=bendJoint(-side*(rest*.72+.13*sin(phase*4.+side)+.19*abs(stepAngle)));
                            vec2 base=vec2(.09*side, eye+.08);
                            p.xy=base+tilt*(p.xy-base);
                            n.xy=tilt*n.xy;
                        }
                        vec2 hinge=eye<.3?vec2(.16,.14):vec2(.288,.081);
                        mat2 nod=bendJoint(mix(dip,eye<.3?.24:.68,rest));
                        p.yz=hinge+nod*(p.yz-hinge);
                        n.yz=nod*n.yz;
                        // 休息时把头偏向肩边，长颈鸟靠在翅膀上，区别于低头进食。
                        if(eye>.3){
                            mat2 tuck=bendJoint(rest*(eye>.76?1.23:.72));
                            p.xz=tuck*p.xz;
                            n.xz=tuck*n.xz;
                        }
                    }
                    if(eye>.3) p.y-=.096*rest;
                }
            }
        ` + shader.vertexShader
            .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 mobilePosition=position;animateAnimal(mobilePosition,objectNormal);')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=mobilePosition;');
    };
    return material;
}

function pastureGeometry(kind, level, poses) {
    const spec = harborFiles[kind][level];
    const geometry = harborMesh(spec, false, false, 0, {}, 'living');
    const joints = new Float32Array(geometry.attributes.position.count * 2);
    let at = 0;
    for (const [name, count] of spec.groups) {
        const joint = name.split('.')[0].slice(6);
        if (joint === 'anchor') continue;
        const bone = pastureBones[joint];
        const eye = pastureEyes[kind] || 0;
        for (let i=0; i<count; i++) {
            joints[at++] = bone;
            joints[at++] = eye;
        }
    }
    geometry.setAttribute('animalJoint', new THREE.BufferAttribute(joints, 2));
    geometry.setAttribute('animalPose', poses);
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
        if (feeding) harborModel(scene, 'pasture_food', 0, {}, [x,.462,z]);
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

function drawPasture(state, scene, entries) {
    if (!entries.length) {
        if (!state.survey && !portStudio.active()) pastureMemory.delete(state.current);
        return;
    }
    const memory = pastureMemory.get(state.current) || new Map();
    pastureMemory.set(state.current, memory);
    const flock = pastureWalk(pastureGround(state, scene.residentTrail), entries, scene.night, memory);
    const island = IslandFarm.current(state);
    function ground(index) {
        return island.cells[index]?.type === 'path' ? .494 : island.ground[index] ? .48 : .462;
    }
    const material = pastureMaterial();
    const batches = new Map();
    for (const a of flock.herd) {
        if (!batches.has(a.kind)) batches.set(a.kind, {kind:a.kind, animals:[], levels:[]});
        batches.get(a.kind).animals.push(a);
    }
    function level(batch, index) {
        if (!batch.levels[index]) {
            const geometry = pastureGeometry(batch.kind, index, batch.poses);
            scene.geos['walking_'+batch.kind+index] = geometry;
            batch.levels[index] = geometry;
        }
        return batch.levels[index];
    }
    for (const batch of batches.values()) {
        const count = batch.animals.length;
        batch.poses = new THREE.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(THREE.DynamicDrawUsage);
        batch.mesh = pastureBatch(scene, level(batch, 1), material, count);
    }
    const shadow = pastureBatch(scene, harborGeometry(scene,'pasture_shade'), new THREE.MeshBasicMaterial({
        color: '#2a3134', transparent:true, opacity:.23, depthWrite:false,
    }), entries.length);
    const point = new THREE.Vector3();
    const root = new THREE.Object3D();
    const shade = new THREE.Matrix4();
    let last, next = 0, view = -1, yaw, east, south, pitch, width, height;
    function update(seconds) {
        const far = cameraState.scale < 2;
        // 近处动作独立更新，远处降低姿态刷新频率。相机改变时立即刷新裁剪结果。
        const cam = scene.cam;
        const cameraChanged = view !== cameraState.scale || yaw !== cameraState.yaw ||
            east !== cameraState.east || south !== cameraState.south || pitch !== cameraState.pitch || width !== cam.right || height !== cam.top;
        if (seconds < next && !cameraChanged) return;
        if (seconds >= next) {
            const dt = last === undefined ? 0 : Math.min(.12, seconds-last);
            if (dt > 0) flock.step(dt);
            last = seconds;
            next = seconds + 1/(far ? 15 : 30) - .002;
        }
        ({scale:view,yaw,east,south,pitch} = cameraState);
        width = cam.right;
        height = cam.top;
        let shadows = 0;
        const pixels = innerHeight/(cam.top-cam.bottom);
        for (const batch of batches.values()) {
            const {mesh, poses, kind} = batch;
            let count = 0;
            for (const a of batch.animals) {
                point.set(a.x,.72,a.z).project(cam);
                a.visible = Math.abs(point.x)<1.16 && Math.abs(point.y)<1.2;
                if (!a.visible) continue;
                const moving = a.from !== a.to;
                const phase = a.time + (a.home*.97)%32;
                const wave = moving ? Math.sin(a.phase) : 0;
                const hop = moving && kind === 'bunny' ? .165*Math.sin(Math.PI*a.step) : 0;
                const pet = .112*Math.sin(a.response*Math.PI/1.32)**2;
                const bob = (.005+.006*a.rest)*Math.sin(phase*3)+.023*wave*wave;
                const insect = kind === 'silkworm';
                const greeting = a.mode === 'greet' ? .073*Math.sin(Math.PI*a.wait/2) : 0;
                const x = a.x + greeting*Math.sin(a.yaw), z = a.z + greeting*Math.cos(a.yaw);
                const lift = ground(a.from)*(1-a.step)+ground(a.to)*a.step;
                const offLeaf = insect ? Math.min(1, Math.hypot(a.x-a.hx, a.z-a.hz)*1.95) : 0;
                const y = lift + bob + hop + pet - offLeaf*.107;
                root.position.set(x,y,z);
                root.rotation.set(hop*.38, a.yaw, wave*(a.info.bird ? .117 : .035), 'YXZ');
                root.updateMatrix();
                mesh.setMatrixAt(count, root.matrix);
                poses.setXYZW(count++, wave, a.dip, a.rest, phase);
                if (kind !== 'apiary') {
                    const size = (insect ? .14 : .246) - hop*.24 - pet*.25;
                    shade.makeScale(size, .02, size*1.12).setPosition(x,lift+.013,z);
                    shadow.setMatrixAt(shadows++, shade);
                }
            }
            mesh.count = count;
            if (!count) continue;
            // 贴近时才载入完整模型。密集畜群限制每批三角面，避免上百只动物同时使用近景网格。
            const full = pixels > 49 && count*harborFiles[kind][0].count < 480000;
            mesh.geometry = level(batch, full ? 0 : 1);
            mesh.instanceMatrix.needsUpdate = true;
            poses.needsUpdate = true;
        }
        shadow.count = shadows;
        if (shadows) shadow.instanceMatrix.needsUpdate = true;
    }
    scene.clock.push(update);
    function interact(index, call) {
        const a = memory.get(index);
        if (!a) return;
        if (call || !a.visible || cameraState.scale < 2) {
            const x = call ? a.hx : a.x, z = call ? a.hz : a.z;
            Object.assign(cameraState, {east:x, south:z, scale:Math.max(homeScale, cameraState.scale), touring:false});
        }
        flock.interact(index, call);
        next = 0;
    }
    function pick(event) {
        if (sceneCovered || !['home','detail'].includes(screen) || state.survey) return;
        if (event.target !== scene.gl.domElement && !event.target.closest?.('[data-op="cell"]')) return;
        const pixels = innerHeight/(scene.cam.top-scene.cam.bottom);
        let chosen, best = Infinity;
        for (const a of flock.herd) {
            if (!a.visible) continue;
            point.set(a.x,.46+.47*a.info.height,a.z).project(scene.cam);
            const x = event.clientX-(point.x+1)*innerWidth/2;
            const y = event.clientY-(1-point.y)*innerHeight/2;
            const d = x*x+(y*.84)**2;
            if (d < best && d < Math.max(7,pixels*.42)**2) {
                best=d;
                chosen=a;
            }
        }
        return chosen?.home;
    }
    return {interact, pick, status:flock.status};
}
