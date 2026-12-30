// 像素预算只作用于三维画布，菜单和地块标记始终保持屏幕分辨率。
function islandPixelRatio(view) {
    const area = Math.max(1, view.clientWidth * view.clientHeight);
    const photo = document.body.classList.contains('portPhoto') || reducedMotion.matches;
    const limit = Math.sqrt((photo ? 4640000 : 1430000) / area);
    return Math.min(devicePixelRatio, photo ? 1.85 : 1.45, Math.max(.84,limit));
}
const homeScale = 3.45;
const defaultView = {scale: 1, east: 0, south: 0, yaw: 0.112, pitch: 0.76};
const cameraState = {...defaultView, touring: false};

// 拖动和按键都以屏幕为参照，缩放、旋转和俯仰不会改变操作方向。
function panIsland(state, start, x, y, pixels) {
    const right = x / pixels;
    const down = y / (pixels * Math.sin(start.pitch));
    const cos = Math.cos(start.yaw);
    const sin = Math.sin(start.yaw);
    state.east = THREE.MathUtils.clamp(start.east + right * cos + down * sin, -28, 28);
    state.south = THREE.MathUtils.clamp(start.south - right * sin + down * cos, -27, 27);
}

function islandCamera({view, cam, gl, port, region}, invalidate, tap) {
    const canvas = gl.domElement;
    const markers = document.getElementById('markers');
    const pins = document.getElementById('pins');
    const tray = document.getElementById('tray');
    const panel = document.getElementById('panel');
    const state = cameraState;
    // 留足浅俯角下近岸和远海的可见深度。
    const distance = 220;
    cam.far = distance * 2;

    const controls = new AbortController();
    const options = {signal: controls.signal};
    let drag;
    let pixels;
    let width;
    let height;
    let usableWidth;
    let usableHeight;
    let projectionDirty = true;
    let compass;

    // 地块中心都在同一高度。正交相机下只需投影原点和两个单位向量。
    const origin = new THREE.Vector3();
    const east = new THREE.Vector3();
    const south = new THREE.Vector3();
    let pinPositions = [];
    let firstPin, plane;
    function alignPins() {
        if (!pinPositions.length && !plane) {
            return;
        }
        origin.set(0, 0.49, 0).project(cam);
        east.set(1, 0.49, 0).project(cam).sub(origin);
        south.set(0, 0.49, 1).project(cam).sub(origin);
        const xx = east.x*width/2, xy = -east.y*height/2;
        const zx = south.x*width/2, zy = -south.y*height/2;
        const ox = (1+origin.x)*width/2, oy = (1-origin.y)*height/2;
        if (plane) {
            plane.style.transform = 'matrix('+[xx/32,xy/32,zx/32,zy/32,ox,oy].join(',')+')';
        }
        for (const {button, x, z} of pinPositions) {
            const left = ox + xx*x + zx*z;
            const top = oy + xy*x + zy*z;
            button.style.translate = left + 'px ' + top + 'px';
        }
    }
    function project() {
        const {yaw, pitch, scale} = state;
        const span = Math.max(39.6, Math.sin(pitch) * 55.6);
        pixels = Math.max(1, Math.min(usableWidth / 55.6, (usableHeight - 90) / span)) * scale;
        if (port && scale < 2) {
            // 全景按各岛岸线留出边距，放大后用相同的格距。
            pixels = Math.min(pixels * (1 + ([.104,.043,.102,.127][region] ?? 0) * (2 - scale)), usableWidth / 54.8 * scale);
        }
        cam.left = -usableWidth / 2 / pixels;
        cam.right = cam.left + width / pixels;
        cam.top = usableHeight / 2 / pixels;
        cam.bottom = cam.top - height / pixels;
        const radius = distance * Math.cos(pitch);
        cam.position.set(
            state.east + radius * Math.sin(yaw),
            0.58 + distance * Math.sin(pitch),
            state.south + radius * Math.cos(yaw),
        );
        cam.lookAt(state.east, 0.58, state.south);
        cam.updateMatrixWorld();
        cam.updateProjectionMatrix();
        if (compass) {
            compass.style.transform = 'rotate(' + yaw + 'rad)';
        }
        markers.classList.toggle('overview', scale < 2);
        const pinSize = Math.max(9, Math.min(27, pixels * 0.61));
        markers.style.setProperty('--pin',pinSize+'px');
        if (plane) plane.style.setProperty('--pin', Math.min(30,32*pinSize/(pixels*Math.sqrt(Math.sin(pitch))))+'px');
        alignPins();
        projectionDirty = false;
    }
    function size() {
        const ratio = islandPixelRatio(view);
        if (gl.getPixelRatio() !== ratio) gl.setPixelRatio(ratio);
        width = view.clientWidth;
        height = view.clientHeight;
        const compact = innerWidth < 740;
        const studio = document.getElementById('portStudio');
        const reserved = compact || panel.hidden ? 0 : panel.offsetWidth + 36;
        const reserve = studio.hidden ? reserved : studio.offsetWidth + 23;
        usableWidth = width - reserve;
        // 连续收获时保持相邻地块的屏幕位置。
        const bottom = tray.hidden || tray.classList.contains('plotTray') ? 0 : height - tray.getBoundingClientRect().top;
        usableHeight = compact && !panel.hidden ? height * 0.54 : height - bottom;
        if (
            canvas.width !== Math.floor(width * gl.getPixelRatio()) ||
            canvas.height !== Math.floor(height * gl.getPixelRatio())
        ) {
            gl.setSize(width, height, false);
        }
        markers.style.width = usableWidth + 'px';
        markers.style.height = usableHeight + 'px';
        compass = document.querySelector('[data-op="north"] svg');
        if (pins.firstElementChild !== firstPin) {
            firstPin = pins.firstElementChild;
            plane = firstPin?.classList.contains('plotPlane') ? firstPin : null;
            pinPositions = Array.from(pins.children).slice(plane ? 1 : 0).map(button => {
                const [x, z] = button.dataset.marker.split(',').map(Number);
                return {button, x, z};
            });
        }
        project();
        invalidate();
    }
    let activeUntil = performance.now() + 3500;
    function wake() {
        activeUntil = performance.now() + 3500;
    }
    for (const key of ['pointerdown', 'wheel', 'keydown', 'focus']) {
        window.addEventListener(key, wake, {signal: controls.signal, passive: true, capture: true});
    }
    const held = new Set();
    let stepTime;
    function stopKeys() {
        if (!held.size) return;
        held.clear();
        rememberWork();
    }
    function blocked() {
        return drag || document.hidden || !farmForeground || sceneCovered ||
            document.querySelector('dialog[open], :popover-open') ||
            document.activeElement?.matches('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
    }
    function moveKeys(now) {
        if (!held.size) return;
        if (blocked()) return stopKeys();
        const x = Number(held.has('KeyD')) - Number(held.has('KeyA'));
        const y = Number(held.has('KeyS')) - Number(held.has('KeyW'));
        const dt = Math.min(0.065, (now - stepTime) / 1000);
        stepTime = now;
        if ((!x && !y) || dt <= 0) return;
        const speed = Math.min(540, Math.max(240, usableHeight * .62));
        const step = speed * dt / Math.hypot(x, y);
        panIsland(state, state, x * step, y * step, pixels);
        projectionDirty = true;
    }
    function pressKey(event) {
        if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return stopKeys();
        if (event.defaultPrevented || !['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code) || blocked()) return;
        event.preventDefault?.();
        if (event.repeat || held.has(event.code)) return;
        stopTour();
        const now = performance.now();
        moveKeys(now);
        stepTime = now;
        held.add(event.code);
        invalidate();
    }
    function releaseKey(event) {
        if (!held.has(event.code)) return;
        moveKeys(performance.now());
        held.delete(event.code);
        if (!held.size) rememberWork();
        invalidate();
    }
    function update(delta) {
        // 复用岛屿的绘制循环，减弱动态效果时也只在按键期间刷新。
        if (held.size) {
            moveKeys(performance.now());
            if (held.size) invalidate();
        }
        if (state.touring && delta > 0) {
            state.yaw += delta * 0.095;
            projectionDirty = true;
        }
        if (projectionDirty) {
            project();
        }
    }
    let cameraSave;
    function refresh() {
        clearTimeout(cameraSave);
        cameraSave = setTimeout(rememberWork, 100);
        projectionDirty = true;
        invalidate();
    }
    function stopTour() {
        if (state.touring) {
            state.touring = false;
            document.querySelector('[data-op="tour"]')?.setAttribute('aria-pressed', 'false');
        }
    }
    function reset(scale = 1) {
        stopKeys();
        stopTour();
        Object.assign(state, defaultView, {scale});
        refresh();
    }
    function zoom(factor) {
        stopTour();
        state.scale = THREE.MathUtils.clamp(state.scale * factor, 1, Math.max(6, state.scale));
        if (state.scale === 1) {
            state.east = 0;
            state.south = 0;
        }
        refresh();
    }
    function startDrag(event) {
        if (!event.isPrimary || drag) {
            return;
        }
        stopKeys();
        stopTour();
        // 选地与观景共用同一组手势，Shift 或中键拖动平移，其余拖动旋转。
        const pan = event.shiftKey || event.button === 1;
        drag = {
            pointer: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            start: {...state},
            pan,
            moved: false,
        };
        const handle = event.target.closest('button') || canvas;
        handle.setPointerCapture(event.pointerId);
    }
    function moveDrag(event) {
        if (drag?.pointer !== event.pointerId) {
            return;
        }
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 4) {
            return;
        }
        if (!drag.moved) {
            drag.moved = true;
            canvas.setPointerCapture(event.pointerId);
        }
        const start = drag.start;
        if (drag.pan) {
            panIsland(state, start, -dx, -dy, pixels);
        } else {
            state.yaw = start.yaw - dx * 0.007;
            state.pitch = THREE.MathUtils.clamp(start.pitch + dy * 0.005, 0.43, 1.48);
        }
        refresh();
    }
    function endDrag(event) {
        if (event.pointerId === drag?.pointer) {
            if (!drag.moved && event.type === 'pointerup' && event.button === 0) {
                if (!portStudio.tap(event, cam, canvas)) {
                    tap(event);
                }
            }
            drag = null;
            rememberWork();
        }
    }
    function wheel(event) {
        event.preventDefault();
        zoom(Math.exp(-event.deltaY * 0.002));
    }
    // 格子也可作为拖动起点。轻点保留按钮行为，拖动后由画布接管指针。
    for (const target of [canvas, markers]) {
        target.addEventListener('wheel', wheel, {...options, passive: false});
        target.addEventListener('contextmenu', (event) => event.preventDefault(), options);
        target.addEventListener('pointerdown', startDrag, options);
        target.addEventListener('pointermove', moveDrag, options);
    }
    window.addEventListener('message', event => {
        if (event.source !== window.parent || event.data?.wheatbay !== 'cameraKey') return;
        if (event.data.down) pressKey(event.data);
        else releaseKey(event.data);
    }, options);
    window.addEventListener('keydown', pressKey, options);
    window.addEventListener('keyup', releaseKey, options);
    document.addEventListener('visibilitychange', stopKeys, options);
    document.addEventListener('focusin', () => {
        if (held.size && blocked()) stopKeys();
    }, options);
    window.addEventListener('pointerup', endDrag, options);
    window.addEventListener('pointercancel', endDrag, options);
    window.addEventListener('blur', () => {
        drag = null;
        stopKeys();
    }, options);
    if (port) {
        canvas.addEventListener('pointermove',event => portStudio.hover(event,cam,canvas),options);
        canvas.addEventListener('pointerleave',() => portStudio.hover(null,cam,canvas),options);
    }
    const observer = new ResizeObserver(size);
    observer.observe(view);
    size();
    return {
        update,
        active: now => state.touring || !!drag || held.size > 0 || now < activeUntil,
        stopKeys,
        size,
        reset,
        zoom,
        focus: () => reset(homeScale),
        dispose() {
            clearTimeout(cameraSave);
            controls.abort();
            observer.disconnect();
        },
    };
}
