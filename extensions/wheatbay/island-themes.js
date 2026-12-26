// 各岛沿用同一经营格网。海岸、草色、灯光、地标及玩家的布置分别由各岛决定。
function islandTheme(index) {
    if (index === 3)
        return {
            coast: reefCoast,
            meadow: reefMeadow,
            water: reefWater,
            light: reefLight,
            sand: '#fae3ae',
            defaults: reefDefaults,
            landscape: reefLandscape,
            home: reefHome,
            views: ['沉船', '海门'],
            dockView: {scale: 2.76, east: -15.46, south: -20.15, yaw: -0.185, pitch: 0.435},
            hillView: {scale: 2.76, east: 13.49, south: -20.33, yaw: 0.24, pitch: 0.439},
        };
    if (index === 1)
        return {
            coast: windCoast,
            meadow: windMeadow,
            water: windWater,
            light: windLight,
            sand: '#d7b16e',
            defaults: windDefaults,
            landscape: windLandscape,
            home: windHome,
            views: ['田庄', '风车堤'],
            dockView: {scale: 3.04, east: -11.4, south: 13.35, yaw: 0.285, pitch: 0.62},
            hillView: {scale: 2.02, east: -10.5, south: -13.6, yaw: 0.33, pitch: 0.535},
        };
    if (index === 2)
        return {
            coast: tideCoast,
            meadow: tideMeadow,
            water: tideWater,
            light: tideLight,
            sand: '#ffdbad',
            defaults: tideDefaults,
            landscape: tideLandscape,
            home: tideHome,
            views: ['螺屋', '观潮台'],
            dockView: {scale: 3.8, east: 15.4, south: 18.31, yaw: 0.36, pitch: 0.47},
            hillView: {scale: 2.92, east: -13.73, south: -21.5, yaw: 0.22, pitch: 0.49},
        };
    return {
        coast: portCoast,
        meadow: portMeadow,
        water: portWater,
        light: portLight,
        sand: '#f7ce8e',
        views: ['港口', '北坡'],
        dockView: {scale: 2.35, east: -5.2, south: 14.32, yaw: -0.222, pitch: 0.495},
        hillView: {scale: 2.11, east: -4, south: -20.11, yaw: 0.226, pitch: 0.521},
    };
}

function islandLayout(index, island) {
    if (!index) return defaultPort(island);
    const pieces = islandTheme(index).defaults(island);
    return {
        format: 1,
        river: index !== 3,
        lake: index !== 3,
        pieces,
        shore: true,
        lane: true,
        groves: true,
        flowers: true,
        gulls: true,
    };
}

function drawDistricts(scene, state, island) {
    valleyShores(scene, island, state.portLayout);
    if (!scene.region) {
        dressPort(scene, state, island);
        return;
    }
    portShading(scene);
    scene.bright = scene.night || scene.sunset;
    scene.dials = [];
    scene.reflections = [];
    scene.buildingSmoke = [];
    const layout = state.portLayout;
    islandTheme(scene.region).landscape(scene, island, layout, state);
    drawPortLayout(scene, island, layout);
}

function regionBuilding(scene, island, index, cell, x, z) {
    if (scene.region && cell.type === 'house') {
        islandTheme(scene.region).home(scene, x, z, island, index);
        return true;
    }
    return portFixture(scene, island, index, cell, x, z);
}

// 地标只在所属岛提供建造。其他岛可在图鉴中查看，通用小件共享。
function districtOf(kind) {
    if (
        [
            'post',
            'headland',
            'terrace',
            'windhouse',
            'bakery',
            'shop',
            'inn',
            'peak',
            'ferry',
            'cottage',
            'pier',
        ].includes(kind)
    )
        return 0;
    if (kind.startsWith('wind')) return 1;
    if (kind.startsWith('tide')) return 2;
    if (kind.startsWith('reef') && kind !== 'reef') return 3;
    return null;
}
