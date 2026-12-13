// 灯节、花台、田旗的更新频率不同。每层共用一个面朝相机的实例网格，转动视角时不用重排灯光。
function islandLights(world, night) {
    const T = THREE;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 96;
    const ctx = cv.getContext('2d');
    const gr = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    gr.addColorStop(0, 'rgba(255,250,193,1)');
    gr.addColorStop(0.16, 'rgba(255,193,73,.7)');
    gr.addColorStop(0.5, 'rgba(255,144,16,.17)');
    gr.addColorStop(1, 'rgba(255,145,28,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 96, 96);
    const map = new T.CanvasTexture(cv);
    const plane = new T.PlaneGeometry();
    const material = new T.MeshBasicMaterial({
        map, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.83,
    });
    // 保留 Three 的雾效、颜色管理和纹理采样，只把平面展开到视图坐标系。
    material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
            vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
            mvPosition.xy += position.xy * instanceMatrix[0].x;
            gl_Position = projectionMatrix * mvPosition;
        `);
    };
    const layers = new Map();
    const points = [];
    const pose = new T.Matrix4();
    function add(center, width) {
        points.push({center, size: width * (night ? 1 : 0.45)});
    }
    function instances(capacity) {
        const mesh = new T.InstancedMesh(plane, material, capacity);
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        world.add(mesh);
        return mesh;
    }
    function flush(layer) {
        let mesh = layers.get(layer);
        if (!points.length) {
            if (mesh) {
                mesh.visible = false;
            }
            return;
        }
        if (!mesh || mesh.instanceMatrix.count < points.length) {
            if (mesh) {
                mesh.removeFromParent();
                mesh.dispose();
            }
            mesh = instances(2 ** Math.ceil(Math.log2(points.length)));
            layers.set(layer, mesh);
        }
        mesh.visible = true;
        mesh.count = points.length;
        points.forEach(({center, size}, i) => mesh.setMatrixAt(i, pose.makeScale(size, size, size).setPosition(center)));
        mesh.instanceMatrix.needsUpdate = true;
        points.length = 0;
    }
    // 实例、平面和材质由场景统一回收。
    return {add, flush, instances, dispose: () => map.dispose()};
}
