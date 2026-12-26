// 物品的功能句和数值来自同一份定义。生成器只能挑选已经实现的效果。
(function (root) {
    const colors = {
        金黄: '#ffc847',
        珊瑚红: '#e96a50',
        薄荷绿: '#64cdab',
        湖蓝: '#64b5e4',
        紫罗兰: '#ae87dd',
        乳白: '#fff2d3',
    };
    const rules = [
        '每件物品只写两句。第一句说明实际是什么，可补充颜色、形状、尺寸。第二句只写玩家可以验证的用途。',
        '例：提灯鸭。其实是一盏提灯（并非鸭子）。可以照亮一片海域。',
        '不写故事、氛围、拟人、情绪、愿望、宣传或玩家指令。不虚构功能、奖励、范围和数值。',
        '只选指定的物品类型和颜色。名称用具体事物或外形命名，不含标点。两句由游戏按对应功能填入。',
    ].join('\n');
    // 新一轮生产的时长统一以分钟存放。已开始的生产沿用存档里的到期时间。
    const minutes = {carrot: 60, wheat: 300, bloom: 540, seed: 240, mill: 120, coop: 360, hen: 240};
    function duration(value) {
        const hours = Math.floor(value / 60);
        const rest = value % 60;
        const parts = [];
        if (hours) {
            parts.push(hours + ' 小时');
        }
        if (rest) {
            parts.push(rest + ' 分钟');
        }
        return parts.join(' ');
    }
    function useText(type, length = minutes[type]) {
        const time = duration(length);
        switch (type) {
            case 'carrot':
                return time + '成熟，可用于修栅栏。';
            case 'wheat':
                return time + '成熟，可用于铺路、磨面和喂鸡。';
            case 'bloom':
                return time + '成熟，可收花籽建温室。';
            case 'seed':
                return time + '成熟，每格可收两份小麦。';
            case 'mill':
                return '用两份小麦，' + time + '可磨成一份面粉。';
            case 'coop':
            case 'hen':
                return '每喂一份小麦，' + time + '后可收一枚鸡蛋。';
        }
    }
    const greenhouse = '相邻八格新播作物的生长时间缩短 25%，最短 1 小时。';
    const crops = {
        wheat: ['小麦', '一种结金色麦穗的谷物。', useText('wheat'), minutes.wheat, 1],
        carrot: ['胡萝卜', '一种橙色根菜。', useText('carrot'), minutes.carrot, 0],
        bloom: ['向日葵', '一种黄色的大花。', useText('bloom'), minutes.bloom, 5],
    };
    const terrain = {
        water: ['水地块', '一格浅蓝色的水面。', '相邻的水地块可以连成池塘或水道。', 6],
        grove: ['松林', '一格长着松树的林地。', '可以连成一排树篱。', 4],
        flowers: ['花地', '一格长着彩色小花的草地。', '可以拼成花坛。', 3],
        sand: ['沙地', '一格浅金色的细沙。', '可以沿水边铺成沙滩。', 2],
        gravel: ['碎石地', '一格铺着灰白卵石的地面。', '可以拼成一条石子路。', 2],
        grass: ['草地', '一格普通草地。', '可以收回原来的地形块，腾出空地种植或建造。', 0],
    };
    const objects = {
        house: ['小屋', '一间红顶木屋。', '可以查看岛上的收成。'],
        pine: ['松树', '一棵常绿针叶树。', '可以移到田边作界标。'],
        tree: ['阔叶树', '一棵圆冠落叶树。', '可以按叶色分辨季节。'],
        path: ['石板路', '一块浅色的铺路石。', '可以连成小路，分隔田地。', 1, 'wheat', 1],
        fence: ['木栅栏', '一段白色木栏。', '可以围出田地的边界。', 1, 'carrot', 2],
        lamp: ['路灯', '一盏木杆灯。', '可以在夜间照亮附近的地面。', 3, 'wheat', 4],
        mill: ['风车', '一座有四片叶轮的磨坊。', useText('mill'), 5, 'wheat', 8],
        coop: ['鸡舍', '一间养鸡的木棚。', useText('coop'), 7, 'flour', 3],
        glass: ['温室', '一间有玻璃顶的育苗房。', greenhouse, 9, 'bloom', 6],
        beacon: ['灯塔', '一座红白相间的塔。', '可以在夜间照亮一片海面。', 9, 'egg', 6],
    };
    const stockInfo = {
        flour: ['面粉', '用两份小麦磨成的粉。', '三份面粉可用来建一座鸡舍。'],
        egg: ['鸡蛋', '母鸡产下的蛋。', '六枚鸡蛋可用于建造灯塔。'],
        bloom: ['花籽', '向日葵的种子。', '六份花籽可用于建造温室。'],
    };
    const stock = {wheat: '小麦', carrot: '胡萝卜', flour: '面粉', egg: '鸡蛋', bloom: '花籽'};
    const placement = {
        apple: 'apple', rabbit: 'rabbit', fountain: 'fountain', barn: 'barn',
        root: 'carrot', seed: 'wheat', shed: 'glass', hen: 'coop', lamp: 'lamp', fence: 'fence', path: 'path',
    };
    const collection = {
        apple: ['苹果树', '一棵挂着苹果的果树。', '周围八格新种的小麦每格多收一份，同类效果不叠加。'],
        rabbit: ['田兔', '一只长耳田兔。', '周围八格新种的胡萝卜每格多收一份，同类效果不叠加。'],
        fountain: ['喷泉', '一座带水池的喷泉。', '周围八格新种的作物生长时间缩短一成，最短一小时，与温室取较快效果。'],
        barn: ['谷仓', '一座储存收成的谷仓。', '可以查看岛上的作物和加工品库存。'],
        lotus: ['睡莲', '一朵带有浮叶的睡莲。', '可以放在近海，随水面起伏。'],
        root: ['胡萝卜', '一种彩色胡萝卜。', '四小时成熟，每格可收两份胡萝卜。'],

        lamp: ['庭灯', '一盏庭院灯。', '可以在夜间照亮附近的地面。'],
        fence: ['围栏', '一段装饰围栏。', '可以围出田地的边界。'],
        path: ['地砖', '一块彩色地砖。', '可以拼成小路，分隔田地。'],
        duck: ['提灯鸭', '其实是一盏提灯（并非鸭子）。', '可以照亮一片海域。'],
        seed: ['穗麦', '一种有色麦穗的小麦。', useText('seed')],
        float: ['浮灯', '一盏漂在水上的灯。', '可以照亮一片海域。'],
        shed: ['育苗房', '一间有彩色屋顶的育苗房。', greenhouse],
        hen: ['母鸡', '一只带彩色羽毛的母鸡。', useText('hen')],
    };
    function describe(item) {
        const [name, what, use] = collection[item.kind];
        if (item.kind === 'duck') {
            return {name, what, use};
        }
        const traits = {
            apple: '一棵挂果的苹果树，占一格地。',
            rabbit: '一只' + item.color + '色的长耳兔。',
            fountain: '一座' + item.color + '色的喷泉。',
            barn: '一座' + item.color + '色的谷仓。',
            lotus: '一朵' + item.color + '色的睡莲。',
            root: '一种' + item.color + '色的胡萝卜。',
            lamp: '一盏' + item.color + '色的庭院灯。',
            fence: '一段' + item.color + '色的围栏。',
            path: '一块' + item.color + '色的地砖。',
            seed: '一种麦穗呈' + item.color + '色的小麦。',
            float: '一盏' + item.color + '色的水上浮灯。',
            shed: '一间屋顶呈' + item.color + '色的育苗房。',
            hen: '一只羽毛呈' + item.color + '色的母鸡。',
        };
        return {name: item.name || name, what: traits[item.kind], use};
    }
    const families = {
        seed: '作物', root: '作物', apple: '果树', rabbit: '动物', hen: '动物',
        barn: '建筑', shed: '建筑', fountain: '景观', lotus: '水域',
        path: '建材', fence: '建材', float: '灯具', lamp: '灯具', duck: '灯具',
    };
    const isSeed = kind => families[kind] === '作物';
    const onSea = kind => ['float', 'duck', 'lotus'].includes(kind);

    function available(level) {
        const kinds = ['seed', 'apple', 'rabbit', 'barn', 'fountain', 'lotus', 'path', 'root', 'fence', 'float', 'lamp'];
        if (level >= 9) {
            kinds.push('shed');
        }
        if (level >= 7) {
            kinds.push('hen');
        }
        return kinds;
    }
    // 按实际定稿顺序轮转，跳过的日子不会缩短灯具间隔。
    function nextKind(level, history) {
        const lastFamily = new Map();
        const lastKind = new Map();
        for (const [index, item] of history.entries()) {
            lastFamily.set(families[item.kind], index);
            lastKind.set(item.kind, index);
        }
        const lastLamp = lastFamily.get('灯具');
        const choices = available(level).filter(kind =>
            families[kind] !== '灯具' || (history.length >= 7 && (lastLamp === undefined || history.length - lastLamp >= 14))
        );
        const ageOrder = (left, right) => (lastFamily.get(families[left]) ?? -1) - (lastFamily.get(families[right]) ?? -1);
        choices.sort((left, right) => ageOrder(left, right) || (lastKind.get(left) ?? -1) - (lastKind.get(right) ?? -1));
        return choices[0];
    }

    function localOffer(level, history) {
        const kind = nextKind(level, history);
        const palette = Object.keys(colors);
        const firstColor = {apple: '珊瑚红', rabbit: '乳白', barn: '珊瑚红', lotus: '紫罗兰', fountain: '湖蓝'};
        const start = Math.max(0, palette.indexOf(firstColor[kind]));
        const count = history.filter(item => item.kind === kind).length;
        const names = new Set(history.map(item => item.name));
        let index = count + start;
        let name;
        do {
            const series = Math.floor((index - start) / palette.length);
            const suffix = series ? String(series + 1) : '';
            name = palette[index % palette.length] + collection[kind][0] + suffix;
            index++;
        } while (names.has(name));
        const variant = count % 4;
        return {kind, name, color: palette[(index - 1) % palette.length], variant};
    }
    const api = {
        families, isSeed, onSea, nextKind, localOffer,
        terrain,
        minutes,
        duration,
        useText,
        placement,
        colors,
        rules,
        crops,
        objects,
        stock,
        stockInfo,
        collection,
        describe,
        available,
    };
    if (typeof module === 'object') {
        module.exports = api;
    } else {
        root.IslandItems = api;
    }
})(globalThis);
