// 模型的部件顺序在按几何体合批前确定。只改实例矩阵，不拆成逐部件的绘制调用。
const itemEffects = (() => {
    const T = THREE;
    const turn = 2 * Math.PI;
    const axes = {x: new T.Vector3(1, 0, 0), y: new T.Vector3(0, 1, 0), z: new T.Vector3(0, 0, 1)};

    // 面向相机的柔光和四角反光，无纹理下载，也不增加场景光源或阴影贴图。
    function highlight(parent, glint, width) {
        const material = new T.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
            uniforms: {brightness: {value: 0}, star: {value: glint}},
            vertexShader: `
                varying vec2 point;
                void main() {
                    point = uv * 2.0 - 1.0;
                    vec4 center = modelViewMatrix * vec4(0., 0., 0., 1.);
                    float span = length(modelViewMatrix[0].xyz);
                    center.xy += position.xy * span;
                    center.z += span * 0.24;
                    gl_Position = projectionMatrix * center;
                }`,
            fragmentShader: `
                varying vec2 point;
                uniform float brightness;
                uniform bool star;
                void main() {
                    vec2 d = abs(point);
                    float r = length(d);
                    float mask = pow(max(0.0, 1.0-r), 2.0);
                    vec3 color = mix(vec3(1.,.40,.09), vec3(1.,.90,.55), mask);
                    if (star) {
                        mask *= .3 + 2.8 * exp(-160. * d.x * d.y);
                        color = vec3(1.,.88,.58);
                    }
                    gl_FragColor = vec4(color, mask * brightness);
                }`,
        });
        const plane = new T.Mesh(new T.PlaneGeometry(1, 1), material);
        plane.scale.setScalar(width);
        plane.renderOrder = 3;
        parent.add(plane);
        return plane;
    }

    function light(parent, track, parts, span, slots) {
        const glint = track.effect === 'glint';
        const size = glint ? 0.19 : 1.32;
        const plane = highlight(parent, glint, span * size);
        plane.position.fromArray(track.pivot);
        const targets = track.targets;
        const cores = glint ? [] : targets.map(index => ({
            slot: slots[index], color: new T.Color(parts[index].paint),
        }));
        const tint = new T.Color();
        let sequence = 0;
        let lastPhase = 0;
        return (phase, weight, time, touch) => {
            plane.visible = weight > 0;
            // 直接调节灯芯颜色，光晕只负责周围的散射。
            for (const {slot, color} of cores) {
                const intensity = 1 + weight * (0.33 + 0.13 * Math.sin(time * 9) + 0.22 * touch);
                slot.mesh.setColorAt(slot.index, tint.copy(color).multiplyScalar(intensity));
                slot.mesh.instanceColor.needsUpdate = true;
            }
            if (!plane.visible) {
                return;
            }
            let energy;
            if (glint) {
                const sweep = phase * Math.max(1, Math.min(4, targets.length));
                const step = Math.floor(sweep);
                if (targets.length) {
                    if (phase < lastPhase) {
                        sequence += 4;
                    }
                    lastPhase = phase;
                    const index = targets[(step + sequence) % targets.length];
                    const {x, y, z} = parts[index];
                    plane.position.set(x, y, z);
                }
                energy = Math.sin(Math.PI * (sweep - step)) ** 2;
            } else {
                const flame = 0.12 * Math.sin(phase * turn) + 0.05 * Math.sin(13 * time) + 0.04 * Math.sin(21 * time);
                energy = 0.59 + flame + 0.38 * touch;
            }
            plane.material.uniforms.brightness.value = weight * energy;
        };
    }

    function ripples(root, span, preview) {
        const rings = [0, 1].map(() => {
            const ring = new T.Mesh(
                new T.RingGeometry(0.976, 1, 56),
                new T.MeshBasicMaterial({
                    color: '#8de6ee', transparent: true, depthWrite: false, side: T.DoubleSide,
                }),
            );
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = preview ? 0 : -0.018;
            root.add(ring);
            return ring;
        });
        return (phase, weight, time, touch) => {
            rings.forEach((ring, index) => {
                const progress = (phase + index / 2) % 1;
                const radius = span * (0.32 + progress * (preview ? 0.33 : 0.7));
                ring.scale.setScalar(radius);
                ring.material.opacity = Math.sin(Math.PI * progress) * (0.38 + 0.3 * touch) * weight;
                ring.visible = weight > 0;
            });
        };
    }

    // 用一组实例做整束粒子，轨迹只依赖局部时间，隐藏后无需补算漏掉的帧。
    function particles(parent, track, span) {
        const steam = track.effect === 'steam';
        const jet = track.effect === 'jet';
        const material = new T.MeshBasicMaterial({
            color: steam ? '#fff5dd' : jet ? '#a1eaff' : '#ffb8b2',
            transparent: true, opacity: steam ? 0.26 : 0.84, depthWrite: false,
        });
        const count = jet ? 20 : 7;
        const mesh = new T.InstancedMesh(new T.SphereGeometry(1, 7, 5), material, count);
        mesh.frustumCulled = false;
        mesh.position.fromArray(track.pivot);
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        parent.add(mesh);
        const pose = new T.Object3D();
        return (phase, weight) => {
            mesh.visible = weight > 0;
            if (!mesh.visible) {
                return;
            }
            for (let index = 0; index < count; index++) {
                const age = (phase + index / count) % 1;
                const angle = index * 2.4;
                const life = Math.sin(Math.PI * age);
                const size = span * weight * life;
                if (steam) {
                    pose.position.set(0.1 * age + 0.035 * Math.sin(8 * age), 0.46 * age, 0.025 * Math.cos(angle));
                    pose.scale.setScalar((0.028 + 0.055 * age) * size);
                } else if (jet) {
                    const radius = 0.23 * age;
                    pose.position.set(radius * Math.cos(angle), 1.2 * age * (1 - age), radius * Math.sin(angle));
                    pose.scale.set(0.014 * size, 0.025 * size, 0.014 * size);
                } else {
                    pose.position.set(0.18 * Math.sin(7 * age + angle), -0.56 * age, 0.16 * Math.cos(angle));
                    pose.rotation.set(7 * age, angle, 4 * age);
                    pose.scale.set(0.022 * size, 0.006 * size, 0.036 * size);
                }
                pose.position.multiplyScalar(span);
                pose.updateMatrix();
                mesh.setMatrixAt(index, pose.matrix);
            }
            mesh.instanceMatrix.needsUpdate = true;
        };
    }

    function joint(track, parts, slots) {
        const pivot = new T.Vector3(...track.pivot);
        const rotation = new T.Matrix4();
        const transform = new T.Matrix4();
        const links = track.targets.map(index => {
            const part = parts[index];
            let axis = axes[track.axis];
            const anchor = pivot.clone();
            if (track.effect === 'bloom') {
                // 花瓣绕各自根部的切线翻开，中心花蕊留在原处。
                const radial = new T.Vector3(part.x - pivot.x, 0, part.z - pivot.z);
                anchor.addScaledVector(radial, 0.55);
                axis = new T.Vector3(radial.z, 0, -radial.x).normalize();
                if (!axis.lengthSq()) {
                    axis.copy(axes.x);
                }
            }
            if (track.effect === 'blink') {
                anchor.set(part.x, part.y, part.z);
            }
            return {
                slot: slots[index], axis,
                start: new T.Matrix4().makeTranslation(anchor.x, anchor.y, anchor.z),
                end: new T.Matrix4().makeTranslation(-anchor.x, -anchor.y, -anchor.z),
            };
        });
        return (phase, weight, time, touch) => {
            if (!weight) {
                return;
            }
            const wave = Math.sin(phase * turn);
            for (const link of links) {
                switch (track.effect) {
                    case 'breathe':
                        rotation.makeScale(1 + 0.014 * wave * weight, 1 + 0.036 * wave * weight, 1);
                        break;
                    case 'blink':
                        rotation.makeScale(1, Math.max(0.045, 1 - weight * Math.sin(phase * Math.PI) ** 6), 1);
                        break;
                    case 'spin':
                        rotation.makeRotationAxis(link.axis, phase * turn);
                        break;
                    case 'bloom':
                        rotation.makeRotationAxis(link.axis, (0.22 * wave + 0.26 * touch) * weight);
                        break;
                    default:
                        rotation.makeRotationAxis(link.axis, 0.18 * wave * weight * (1 + touch));
                }
                transform.multiplyMatrices(link.start, rotation).multiply(link.end);
                link.slot.pose.premultiply(transform);
            }
        };
    }

    function action(track, rig) {
        const {root, carrier, origin, parts, slots, span, preview} = rig;
        switch (track.effect) {
            case 'bob':
                return (phase, weight, time, touch) => {
                    const angle = turn * phase;
                    carrier.position.y += span * 0.036 * weight * Math.sin(angle);
                    carrier.rotation.z += 0.058 * weight * Math.sin(angle + 0.6) + 0.09 * touch;
                    carrier.rotation.y += 0.12 * weight * Math.sin(angle - 0.8);
                };
            case 'land':
                return (phase, weight) => {
                    // 从低处落下，随后两次短促的抛物线回弹。
                    let height;
                    if (phase < 0.53) {
                        height = 0.165 * (1 - (phase / 0.53) ** 2);
                    } else if (phase < 0.84) {
                        height = 0.033 * (1 - ((phase - 0.685) / 0.155) ** 2);
                    } else {
                        height = 0.007 * (1 - ((phase - 0.92) / 0.08) ** 2);
                    }
                    carrier.position.y += Math.max(0, height) * weight * span;
                };
            case 'hop':
                return (phase, weight) => {
                    carrier.position.y += 0.56 * phase * (1 - phase) * span * weight;
                };
            case 'glow':
            case 'glint':
                return light(origin, track, parts, span, slots);
            case 'ripple':
                return ripples(root, span, preview);
            case 'petals':
            case 'steam':
            case 'jet':
                return particles(origin, track, span);
            default:
                return joint(track, parts, slots);
        }
    }

    function schedule(track, rig) {
        const play = action(track, rig);
        const {when, period, strength, interval} = track;
        let start = when === 'sometimes' ? Math.random() * 0.8 : -Infinity;
        let next = start + period + Math.max(interval, 2);
        let running = true;
        const offset = rig.preview ? 0 : Math.random();
        const temporary = ['placed', 'touch', 'sometimes'].includes(when);
        function trigger(time, placed) {
            if (when === 'sometimes' || (when === 'touch' && !placed) || (placed && when === 'placed')) {
                start = time;
                next = time + period + Math.max(interval, 2);
            }
        }
        function frame(time, night, working, touch) {
            let phase = (time / period + offset) % 1;
            let weight = strength;
            if (when === 'sometimes' && time >= next) {
                start = time;
                next = start + period + Math.max(2, interval) * (0.7 + Math.random() * 0.6);
            }
            if (temporary) {
                phase = (time - start) / period;
                if (phase < 0 || phase >= 1) {
                    weight = 0;
                    phase = 0;
                }
            }
            if ((when === 'night' && !night) || (when === 'working' && !working)) {
                weight = 0;
            }
            const changed = running || weight > 0;
            running = weight > 0;
            if (changed) {
                play(phase, weight, time, touch);
            }
            return changed;
        }
        return {frame, trigger, joint: IslandMotion.joints.includes(track.effect)};
    }

    function attach(rig, tracks) {
        const {slots, carrier} = rig;
        const animated = new Set();
        const meshes = new Set();
        for (const track of tracks) {
            if (!IslandMotion.joints.includes(track.effect)) {
                continue;
            }
            for (const index of track.targets) {
                const slot = slots[index];
                animated.add(slot);
                meshes.add(slot.mesh);
                slot.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
            }
        }
        const actions = tracks.map(track => schedule(track, rig));
        let touched = -Infinity;
        function trigger(time, placed = false) {
            touched = time;
            for (const action of actions) {
                action.trigger(time, placed);
            }
        }
        function update(time, night, working) {
            const touch = Math.sin(Math.min(1, Math.max(0, time - touched)) * Math.PI) ** 2;
            carrier.position.y = 0;
            carrier.rotation.set(0, 0, 0);
            for (const slot of animated) {
                slot.pose.copy(slot.rest);
            }
            let changed = false;
            let moved = false;
            for (const action of actions) {
                if (action.frame(time, night, working, touch)) {
                    changed = true;
                    moved ||= action.joint;
                }
            }
            if (moved) {
                for (const slot of animated) {
                    slot.mesh.setMatrixAt(slot.index, slot.pose);
                }
                for (const mesh of meshes) {
                    mesh.instanceMatrix.needsUpdate = true;
                }
            }
            return changed;
        }
        return {update, trigger};
    }
    return {attach};
})();
