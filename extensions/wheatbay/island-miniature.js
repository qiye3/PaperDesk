// 木件和砖石的倒角在单位几何上一次生成。所有建筑复用三组面、十二条棱和八个角。
function beveledBlock() {
    const points = [];
    const inset = 0.431;
    function point(signs, axis) {
        return new THREE.Vector3(...signs.map((sign, index) => sign * (index === axis ? 0.5 : inset)));
    }
    function triangle(a, b, c) {
        const normal = b.clone().sub(a).cross(c.clone().sub(a));
        if (normal.dot(a) < 0) [b, c] = [c, b];
        points.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    }
    function quad(a, b, c, d) {
        triangle(a, b, c);
        triangle(c, d, a);
    }
    for (let axis = 0; axis < 3; axis++) {
        const next = (axis + 1) % 3;
        const last = (axis + 2) % 3;
        for (const side of [-1, 1]) {
            const face = (u, v) => {
                const signs = [];
                signs[axis] = side;
                signs[next] = u;
                signs[last] = v;
                return point(signs, axis);
            };
            quad(face(-1, -1), face(1, -1), face(1, 1), face(-1, 1));
            for (const along of [-1, 1]) {
                const edge = (u, direction) => {
                    const signs = [];
                    signs[axis] = u;
                    signs[next] = side;
                    signs[last] = along;
                    return point(signs, direction);
                };
                quad(edge(-1, next), edge(1, next), edge(1, last), edge(-1, last));
            }
        }
    }
    for (const x of [-1, 1])
        for (const y of [-1, 1])
            for (const z of [-1, 1]) {
                const s = [x, y, z];
                triangle(point(s, 0), point(s, 1), point(s, 2));
            }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.computeVertexNormals();
    return geometry;
}

// 在物件局部空间取样，木纹跟随长轴，旋转或拖动镜头不会造成纹理滑动。
function islandFinish(material, ground = false) {
    const original = material.onBeforeCompile;
    material.customProgramCacheKey = () => (ground ? 'islandSoil' : 'islandSurfaces');
    material.onBeforeCompile = function (shader, renderer) {
        original.call(this, shader, renderer);
        shader.vertexShader =
            'varying vec3 modelFiber;\n' +
            shader.vertexShader.replace(
                '#include <begin_vertex>',
                `
            #include <begin_vertex>
            modelFiber=position;
            #ifdef USE_INSTANCING
                vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
                vec3 localGrain=position*size;
                modelFiber=(size.y>max(size.x,size.z)?localGrain.yzx:(size.z>size.x?localGrain.zxy:localGrain));
                modelFiber+=fract(instanceMatrix[3].xyz*.432)*3.;
            #endif
        `,
            );
        shader.fragmentShader =
            `
            varying vec3 modelFiber;
            float scaleHash(vec2 cell) {
                vec3 f=fract(cell.xyx*vec3(.1031,.1030,.0973));
                f+=dot(f,f.yzx+33.33);
                return fract((f.x+f.y)*f.z);
            }
            float scaleNoise(vec2 p) {
                vec2 f=fract(p), cell=floor(p);
                f=f*f*(3.-2.*f);
                return mix(mix(scaleHash(cell),scaleHash(cell+vec2(1,0)),f.x),
                    mix(scaleHash(cell+vec2(0,1)),scaleHash(cell+vec2(1)),f.x),f.y)-.5;
            }
        ` +
            shader.fragmentShader.replace(
                '#include <color_fragment>',
                `
            #include <color_fragment>
            vec2 samplePoint=modelFiber.xz + modelFiber.y*vec2(.394,.839);
            vec3 pigment=diffuseColor.rgb;
            float umber=smoothstep(.05,.26,pigment.r-pigment.g)*(1.-smoothstep(.38,.68,pigment.b));
            float detail=1.-smoothstep(.012,.11,length(fwidth(samplePoint)));
            float mottling=scaleNoise(samplePoint*3.)*.19 + scaleNoise(samplePoint*10.)*.15;
            float flecks=scaleNoise(samplePoint*47.)*.22;
            float grain=scaleNoise(vec2(modelFiber.x*3.2,55.*(modelFiber.y+modelFiber.z)+mottling*8.));
            float line=sin(modelFiber.x*1.7+137.*(modelFiber.y+modelFiber.z)+grain*4.);
            diffuseColor.rgb*=1.+mottling*${ground ? '1.28' : '.77'}+
                detail*(flecks+umber*(.2*grain+.046*line));
        `,
            );
    };
}

// 太阳压低到模型的一侧，天光和反光只负责暗部，避免把建筑正背面同时照亮。
function miniatureLight(scene, hour) {
    const {sun, ambient, skyFill, night, sunset, region, weather} = scene;
    if (night) return;
    if (region !== 3) {
        const day = Math.sin(Math.PI * THREE.MathUtils.clamp((hour - 6) / 13, 0, 1));
        const west = hour >= 15.5;
        sun.position.set((west ? 1 : -1) * (22 + 4 * day), 17.9 + 12.2 * day, west ? 11 : 6);
        sun.color.lerp(new THREE.Color(sunset ? '#ffba79' : '#ffdfab'), sunset ? 0.26 : 0.39);
        sun.intensity *= sunset ? 1.1 : 1.29;
        ambient.intensity *= weather === 'clear' ? 0.91 : 1.02;
        ambient.color.lerp(new THREE.Color('#dceaff'), 0.56);
        ambient.groundColor.set('#ac9f8a');
        skyFill.position.set(west ? -7 : 7, 7, 13);
        skyFill.color.set('#d5e8ff');
        skyFill.intensity = sunset ? 0.38 : 0.51;
    } else {
        sun.position.set(-26, 25, -7);
        sun.color.lerp(new THREE.Color('#ffdeb3'), 0.58);
        sun.intensity *= 1.35;
    }
}

// 在正交相机深度图上比较成对样点，平坡两边的高差互相抵消，墙角、石缝及檐下保留接触阴影。
function miniatureFrame(scene) {
    const {gl, cam, world, night} = scene;
    if (!gl.capabilities.isWebGL2) return {draw: () => gl.render(world, cam), dispose() {}};
    const size = new THREE.Vector2();
    const target = new THREE.WebGLRenderTarget(1, 1, {
        type: gl.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthTexture: new THREE.DepthTexture(1, 1),
        samples: Math.min(4, gl.capabilities.maxSamples),
    });
    const lens = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const screenScene = new THREE.Scene();
    const geometry = new THREE.PlaneGeometry(2, 2);
    const uniforms = {
        sceneColor: {value: target.texture},
        sceneDepth: {value: target.depthTexture},
        pixel: {value: new THREE.Vector2()},
        mpp: {value: 0.1},
        range: {value: cam.far - cam.near},
        focusBlur: {value: 1},
        dark: {value: night ? 1 : 0},
    };
    const material = new THREE.ShaderMaterial({
        uniforms,
        depthTest: false,
        depthWrite: false,
        vertexShader: `
            varying vec2 uvScreen;
            void main(){uvScreen=uv;gl_Position=vec4(position.xy,0.,1.);}
        `,
        fragmentShader: `
            varying vec2 uvScreen;
            uniform sampler2D sceneColor,sceneDepth;
            uniform vec2 pixel;
            uniform float mpp,range,focusBlur,dark;
            float contact(vec2 where,float depth,float scale){
                float dz=range*(depth-texture2D(sceneDepth,where).r);
                return clamp(dz/scale,-1.,1.)*(1.-smoothstep(.42,2.6,abs(dz)));
            }
            void main(){
                vec2 uv=uvScreen;
                float depth=texture2D(sceneDepth,uv).r;
                float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
                float angle=noise*3.14159;
                vec2 ray=vec2(cos(angle),sin(angle));
                float accumulated=0.;
                float scale=clamp(.58/mpp,3.,21.);
                for(int i=0;i<8;i++){
                    float radius=1.08+scale*pow((float(i)+.5)*.125,1.54);
                    vec2 delta=ray*pixel*radius;
                    vec2 ends=vec2(contact(uv+delta,depth,radius*mpp),contact(uv-delta,depth,radius*mpp));
                    accumulated+=max(0.,ends.x+ends.y-.035);
                    ray=mat2(.36236,.93204,-.93204,.36236)*ray;
                }
                vec3 color=texture2D(sceneColor,uv).rgb;
                float blur=focusBlur*smoothstep(.309,.53,abs(uv.y-.495));
                if(blur>.015){
                    vec2 d=pixel*blur*min(3.,.0027/pixel.y);
                    vec3 sum=color*2.;
                    for(int k=0;k<8;k++){
                        sum+=texture2D(sceneColor,uv+d*ray*(.62+.49*float(k%2))).rgb;
                        ray=mat2(.7071,.7071,-.7071,.7071)*ray;
                    }
                    color=sum*.1;
                }
                color*=1.-min(.47,accumulated*.045)*(1.-blur*.6);
                float luminance=dot(color,vec3(.2126,.7152,.0722));
                color=mix(vec3(luminance),color,1.113-.091*dark);
                color=color*vec3(1.062,1.018,.963)+vec3(.0028,.0041,.0057);
                color=mix(color,.7+(color-.7)/(1.+max(vec3(0.),color-.7)*2.92),step(vec3(.7),color));
                vec2 square=(uv-.5)*1.6;
                color*=1.102-.084*dot(square,square);
                gl_FragColor=vec4(color,1.);
                #include <colorspace_fragment>
                gl_FragColor.rgb+=(noise-.5)*.009;
            }
        `,
    });
    const quad = new THREE.Mesh(geometry, material);
    quad.frustumCulled = false;
    screenScene.add(quad);
    return {
        draw() {
            gl.getDrawingBufferSize(size);
            if (!size.x || !size.y) return;
            target.setSize(size.x, size.y);
            uniforms.pixel.value.set(1 / size.x, 1 / size.y);
            uniforms.mpp.value = (cam.right - cam.left) / size.x;
            uniforms.focusBlur.value =
                portStudio.active() || document.getElementById('markers').classList.contains('placing') ? 0 : 1;
            gl.setRenderTarget(target);
            gl.render(world, cam);
            gl.setRenderTarget(null);
            gl.render(screenScene, lens);
        },
        dispose() {
            target.depthTexture.dispose();
            target.dispose();
            geometry.dispose();
            material.dispose();
        },
    };
}
