const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const THREE = require('../extensions/wheatbay/three.min.js');
const PaperdeskTime = require('../src/shared/beijing-time.js');
const IslandItems = require('../src/shared/island-items.js');
const IslandFarm = require('../src/shared/island-farm.js');
const {load,loadModels} = require('./harbor-fixture.cjs');

function context() {
    const world = vm.createContext({PaperdeskTime,IslandItems,IslandFarm,THREE});
    for (const name of ['island-clock','island-climate','island-seasons','valley-farm']) {
        vm.runInContext(load(name+'.js'),world);
    }
    return world;
}

test('北京节令在本地午夜切换，预览夜景不移动真实时钟', () => {
    const ctx = context();
    for (const [month,season] of [['03',0],['06',1],['09',2],['12',3]]) {
        const now = Date.parse('2028-'+month+'-01T00:00:00+08:00');
        assert.equal(ctx.islandClimate(ctx.islandTimeAt(now-1),0).season,(season+3)%4);
        assert.equal(ctx.islandClimate(ctx.islandTimeAt(now),0).season,season);
    }
    const time = ctx.islandTimeAt(Date.parse('2026-12-26T05:27:00Z'));
    vm.runInContext("climatePreview={phase:'night',season:1,weather:'storm'}",ctx);
    assert.equal(ctx.climateTime(time).phase,'night');
    assert.equal(ctx.climateTime(time).clock,'13:27');
    assert.equal(time.phase,'day');
    assert.equal(ctx.islandClimate(time,0).season,3);
    vm.runInContext('climatePreview=null',ctx);
    assert.equal(ctx.climateTime(time),time);
});

test('四岛天气按时段固定，雷阵雨只在夏天，降雪只在冬天', () => {
    const ctx = context();
    for (let region=0;region<4;region++) {
        const seen = new Set();
        for (let month=0;month<12;month++) {
            for (let day=1;day<=20;day++) {
                const t = ctx.islandTimeAt(Date.UTC(2027,month,day,5));
                const {season,weather} = ctx.islandClimate(t,region);
                seen.add(weather);
                assert.equal(ctx.islandClimate({...t,hour:14.98},region).weather,weather);
                if (weather==='storm') assert.equal(season,1);
                if (weather==='snow') assert.equal(season,3);
            }
        }
        for (const weather of ['clear','storm','snow','rain']) assert.ok(seen.has(weather));
    }
});

test('四种时令外观跟随原作物长成，换季保留耕地、配方、计时和收获种类', () => {
    const ctx = context();
    const state = IslandFarm.create(Date.now());
    const island = IslandFarm.current(state);
    let model;
    ctx.harborModel = (scene,kind) => {model=kind;};
    ctx.growth = () => .98;
    for (const [season,kind] of IslandItems.seasonalCrops.entries()) {
        const cell = {type:kind.type,crop:true,at:1,due:9000};
        island.cells[495] = cell;
        const baseline = JSON.stringify(state);
        const harvest = IslandFarm.harvestAmount(cell);
        for (let i=0;i<4;i++) {
            ctx.valleyFarm({season:i},island,495,cell,1,1);
            assert.equal(model,season===i ? kind.model : kind.type);
            assert.equal(IslandFarm.harvestAmount(cell),harvest);
            assert.equal(JSON.stringify(state),baseline);
        }
    }
    loadModels(ctx);
    for (const {model} of IslandItems.seasonalCrops) assert.equal(ctx.harborFiles[model].length,2);
    const scene = {geos:{},region:0,season:3,weather:'clear'};
    const house = (region,season) => {
        scene.season=season;
        scene.region=region;
        return scene.geos[ctx.harborPart(scene,'home','solid')].index.count;
    };
    assert.ok(house(0,3)>house(0,2));
    assert.equal(house(3,3),house(0,2));
});

test('夜里重新打开已有生产计时的羊驼先睡觉，新的喂养才叫醒它', () => {
    const ctx = context();
    vm.runInContext(load('pasture.js'),ctx);
    const home=496, memory=new Map();
    const entries=[{home,kind:'alpaca',due:Date.now()+10000}];
    const init = () => ctx.pastureWalk(new Uint8Array(1024),entries,true,memory);
    let sim=init();
    assert.equal(sim.status(home),'睡觉中');
    entries[0].due += 90000;
    sim=init();
    sim.step(1/30);
    assert.equal(sim.status(home),'进食中');
});
