// 环境音只在玩家主动开启后合成。循环缓冲在音频线程播放，岛屿动画无需逐帧采样。
const islandAmbience = (() => {
    let context, master, current, source, enabled = false;
    const cache = new Map();

    function loop(kind) {
        if (cache.has(kind)) return cache.get(kind);
        const rate = 24000;
        const seconds = kind === 'storm' ? 13 : 8;
        const audio = context.createBuffer(1,rate*seconds,rate);
        const samples = audio.getChannelData(0);
        let wind = 0, bass = 0, sky = 0, prev = 0;
        const tau = Math.PI*2;
        for (let i=0;i<samples.length;i++) {
            const t=i/rate, a=t*tau/seconds;
            const noise=Math.random()*2-1;
            const edge=Math.min(1, t*18, (seconds-t)*18);
            wind += .105*(noise-wind);
            bass += .024*(wind-bass);
            sky += .068*(bass-sky);
            if (kind === 'cicada') {
                // 振膜的急促脉冲叠上两组高频共振，轮流起伏。
                const pulse = (.6+.4*Math.sin(t*377+Math.sin(a*4)*6))*(.65+.35*Math.sin(t*588));
                const swell = .46+.36*Math.sin(a*3+.8*Math.sin(a))+.16*Math.cos(a*5);
                const carrier = Math.sin(t*18590+4*Math.sin(a*9))+.73*Math.sin(t*23250+7*Math.sin(a*5));
                samples[i] = edge*(.067*pulse*swell*(carrier+noise)+.056*wind);
            } else {
                const thunder = kind === 'storm' ? Math.exp(-Math.abs(t-4.15)*1.5) : 0;
                samples[i] = edge*(.17*wind+.022*(noise-prev)+.21*bass+thunder*1.8*sky);
            }
            prev = noise;
        }
        cache.set(kind,audio);
        return audio;
    }
    function sync() {
        if (!context) return;
        const active = enabled && !document.hidden && farmForeground && !sceneCovered && scene && viewedIsland() !== 3;
        const kind = !active ? null : ['rain','storm'].includes(scene.weather) ? scene.weather :
            scene.season === 1 && sky === 'day' ? 'cicada' : null;
        if (current === kind) return;
        if (source) {
            source.stop();
            source.disconnect();
            source = null;
        }
        current = kind;
        if (!kind) {
            context.suspend().catch(()=>{});
            return;
        }
        context.resume().catch(()=>{});
        source = context.createBufferSource();
        source.buffer = loop(kind);
        source.loop = true;
        source.connect(master);
        master.gain.cancelScheduledValues(context.currentTime);
        master.gain.setValueAtTime(0,context.currentTime);
        master.gain.linearRampToValueAtTime(.54,context.currentTime+.62);
        source.start();
    }
    function toggle() {
        if (!context) {
            context = new AudioContext();
            master = context.createGain();
            master.connect(context.destination);
        }
        enabled = !enabled;
        sync();
    }
    return {enabled:()=>enabled,toggle,sync};
})();
