function waterfrontObject(scene, kind) {
    harborModel(scene, kind === 'reef' ? 'shore' : 'quay_' + kind);
    if (kind === 'pier') {
        for (const side of [-1, 1]) {
            scene.glow(side * 0.756, 1.245, -0.206, 1.83);
            scene.glow(side * 1.146, 1.245, 2.737, 1.83);
        }
    } else if (kind === 'bunting') {
        for (let index = -6; index <= 6; index += 2) {
            scene.glow(index * 0.155, 1.27 + 0.00489 * index * index, 0, 0.51);
        }
    }
}

function vesselModel(scene, kind) {
    harborModel(scene, kind === 'sail' ? 'sail' : 'quay_' + kind);
}

function portVessel(scene, piece, size, yaw) {
    const {kind, x, z} = piece;
    const boat = scene.portGroup(() => vesselModel(scene, kind));
    const span = kind === 'buoy' ? 0.97 : 2.98;
    scene.shade(x, z, size * span, size * span * 0.65, 0.013);
    boat.scale.setScalar(size);
    scene.clock.push(time => {
        boat.position.set(x, 0.047 + 0.042 * Math.sin(time * 1.407 + x), z);
        boat.rotation.set(0.031 * Math.sin(time + z), yaw, 0.028 * Math.cos(time * 1.24 + x));
    });
}

// 把水面的碎光沿视线铺开。所有灯影共用水面时钟和一次绘制。
function portReflections(scene) {
    if (!scene.bright || !scene.reflections.length) return;
    const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {time: scene.water.uniforms.time},
        vertexShader: `
            varying vec2 patchUV;
            varying float phase;
            void main() {
                vec3 origin = instanceMatrix[3].xyz;
                vec2 side = normalize(vec2(viewMatrix[0].x,viewMatrix[2].x));
                vec2 toward = vec2(-side.y,side.x);
                float size = instanceMatrix[0].x;
                vec2 offset = (side * position.x * 1.36 + toward * uv.y * 2.87)*size;
                patchUV = vec2(position.x,uv.y);
                phase = origin.x * 2.752;
                gl_Position = projectionMatrix * viewMatrix * vec4(origin.x+offset.x,.023,origin.z+offset.y,1.);
            }`,
        fragmentShader: `
            uniform float time;
            varying vec2 patchUV;
            varying float phase;
            void main() {
                float along = patchUV.y;
                float crossWave = patchUV.x + .057*sin(34.*along + time*2. + phase);
                float wave = sin(along*61. - time*1.78 + sin(crossWave*9.+time+phase) + phase);
                float width = .09 + .08*sin(along*31.+phase+time) + .15*along;
                float fade = (1.-smoothstep(0.,width+.09,abs(crossWave)))*(1.-along);
                float sparkle = smoothstep(.31,.97,wave) * smoothstep(.07,.28,1.-along);
                gl_FragColor = vec4(1.,.663,.203,fade*(.22+.82*sparkle));
                #include <colorspace_fragment>
            }`,
    });
    const lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, scene.reflections.length);
    scene.reflections.forEach(({x, z, size}, index) => {
        lights.setMatrixAt(index, scene.matrix(x, 0, z, 0, 0, 0, size, 1, 1));
    });
    lights.renderOrder = 1;
    lights.frustumCulled = false;
    scene.world.add(lights);
}
