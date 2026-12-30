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
    Object.assign(minutes, {corn: 180, log: 480, cotton: 360, cane: 480});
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
    // 田园作物的播种、库存和图鉴共用一份生长时间与用途。
    const gardenCrops = {
        rice: ['水稻', '一种结金色稻穗的谷物。', '一份稻谷可以喂白鸭或鹌鹑。', 120, 2, '稻谷'],
        cabbage: ['卷心菜', '一种叶片层层包裹的蔬菜。', '可以喂花兔或白鹅。', 90, 3],
        strawberry: ['草莓', '一种长着红色果实的浆果作物。', '可以配蜂蜜野餐，也可用来喂蜜蜂。', 150, 4],
        potato: ['土豆', '一种结黄色块茎的作物。', '可以搭配番茄和茄子烤成时蔬。', 120, 5],
        tomato: ['番茄', '一种沿木架生长的红果蔬菜。', '可以搭配土豆和茄子烤成时蔬。', 150, 5],
        aubergine: ['茄子', '一种结紫色长果的蔬菜。', '可以搭配土豆和番茄烤成时蔬。', 180, 5],
        pumpkin: ['南瓜', '一种带橙色棱纹的瓜。', '可以喂山羊或羊驼。', 240, 8],
        mulberry: ['桑树苗', '一株结紫色桑葚的桑苗。', '收下的桑叶可以喂家蚕。', 240, 10, '桑叶'],
    };
    // 时令品种共用原作物的种子、库存和配方，只在岛上切换成熟后的外形。
    const seasonalCrops = [
        {type:'strawberry', model:'blush_berry', name:'桃粉草莓'},
        {type:'tomato', model:'sun_tomato', name:'金珠番茄'},
        {type:'pumpkin', model:'cream_pumpkin', name:'奶油南瓜'},
        {type:'cabbage', model:'violet_cabbage', name:'紫叶卷心菜'},
    ];
    const animals = {
        mallard: ['白鸭', '一只橙嘴白羽的家鸭。', 2, 'rice', 'egg', 1, 240],
        quail: ['鹌鹑', '一只有褐色条纹和冠羽的鹌鹑。', 6, 'rice', 'egg', 2, 420],
        goose: ['白鹅', '一只长颈、橙喙的白鹅。', 7, 'cabbage', 'egg', 2, 480],
        bunny: ['花兔', '一只黑白花的长耳兔。', 3, 'cabbage', 'wool', 1, 360],
        goat: ['山羊', '一只长着弯角和胡须的奶山羊。', 9, 'pumpkin', 'milk', 2, 420],
        alpaca: ['羊驼', '一只披着卷曲棕毛的羊驼。', 12, 'pumpkin', 'wool', 2, 480],
        apiary: ['蜜蜂', '一群围着草编蜂巢飞的蜜蜂。', 4, 'strawberry', 'honey', 1, 180],
        silkworm: ['家蚕', '一条伏在桑叶上的家蚕。', 10, 'mulberry', 'cloth', 1, 480],
    };
    const crops = {
        wheat: ['小麦', '一种结金色麦穗的谷物。', useText('wheat'), minutes.wheat, 1],
        carrot: ['胡萝卜', '一种橙色根菜。', useText('carrot'), minutes.carrot, 0],
        corn: ['玉米', '一种结黄色棒穗的谷物。', '3 小时成熟，可磨成饲料。', minutes.corn],
        log: ['杉树苗', '一株常绿的杉树幼苗。', '8 小时长成，每格可收两份原木。', minutes.log],
        cotton: ['棉花', '一种结白色棉絮的作物。', '6 小时成熟，可用来织布。', minutes.cotton],
        cane: ['甘蔗', '一种有竹节状茎秆的高秆作物。', '8 小时成熟，可以榨汁制糖。', minutes.cane],
        bloom: ['向日葵', '一种黄色的大花。', useText('bloom'), minutes.bloom, 5],
    };
    const cropLevels = {corn: 9, log: 6, cotton: 12, cane: 16};
    for (const [kind, [name, what, use, time, level]] of Object.entries(gardenCrops)) {
        minutes[kind] = time;
        cropLevels[kind] = level;
        crops[kind] = [name, what, duration(time) + '成熟，' + use, time];
    }
    const islandGates = {mill: 1, bloom: 2, glass: 2, beacon: 2, pavilion: 3};
    const yields = {log: 2};
    const terrain = {
        water: ['水地块', '一格浅蓝色的水面。', '相邻的水地块可以连成池塘或水道。', 6],
        grove: ['松林', '一格长着松树的林地。', '可以连成一排树篱。', 4],
        flowers: ['花地', '一格长着彩色小花的草地。', '可以拼成花坛。', 3],
        sand: ['沙地', '一格浅金色的细沙。', '可以沿水边铺成沙滩。', 2],
        gravel: ['碎石地', '一格铺着灰白卵石的地面。', '可以拼成一条石子路。', 2],
        grass: ['草地', '一格普通草地。', '可以收回原来的地形块，腾出空地种植或建造。', 0],
    };
    const objects = {
        house: ['小屋', '一间随岛屿改变造型的农舍。', '可以查看岛上的收成。'],
        pine: ['松树', '一棵常绿针叶树。', '可以移到田边作界标。'],
        tree: ['阔叶树', '一棵圆冠落叶树。', '可以按叶色分辨季节。'],
        path: ['石板路', '一块浅色的铺路石。', '可以连成小路，分隔田地。', 1, 'wheat', 1],
        fence: ['木栅栏', '一段白色木栏。', '可以围出田地的边界。', 1, 'carrot', 2],
        lamp: ['路灯', '一盏木杆灯。', '可以在夜间照亮附近的地面。', 3, 'wheat', 4],
        grinder: ['饲料坊', '一座带石磨和粮斗的小作坊。', '一份玉米磨 2 小时，可得两份饲料。', 9, 'wheat', 3],
        sawmill: ['锯木棚', '一间堆着圆木的敞口木棚。', '一份原木锯 2 小时，可得两块木板。', 6, 'log', 2],
        quarry: ['采石场', '一处装有木吊架的石坑。', '每次开采需要 5 小时，可得两份石料。', 8, 'plank', 2],
        kiln: ['砖窑', '一座带烟囱的圆顶砖窑。', '用一份原木烧制两份石料，3 小时可得两块砖。', 8, 'stone', 2],
        cowshed: ['牛棚', '一座养着黑白花奶牛的红顶棚。', '喂两份饲料，6 小时后可收两瓶牛奶。', 9, 'plank', 2],
        citrus: ['橘树', '一棵圆冠常绿果树。', '每 12 小时结两个橘子，采摘后重新结果。', 10, 'carrot', 4],
        dairy: ['奶酪坊', '一间带铜锅的蓝顶作坊。', '用两瓶鲜奶，3 小时可做一块奶酪。', 11, 'brick', 2],
        pen: ['羊圈', '一座带草棚的木围栏，里面养着绵羊。', '喂两份饲料，8 小时后可剪两份羊毛。', 12, 'plank', 2],
        loom: ['织布房', '一间架着织机的木屋。', '可以把棉花织成布，再配绒毛织成毯子。', 12, 'plank', 3],
        press: ['压榨坊', '一座带木制压榨机的作坊。', '可以用甘蔗制糖，或用花籽榨油。', 16, 'brick', 3],
        seat: ['羊毛软椅', '一把铺着羊毛毯的木椅。', '可以摆放在庭院里，也能收回仓库。', 12, 'plank', 2],
        swing: ['布篷秋千', '一座带条纹布篷的木秋千。', '可以放在草地上，座板会轻轻摆动。', 14, 'plank', 3],
        pavilion: ['观海茶亭', '一座青瓦顶的六角木亭。', '入夜后，檐下的窗格会亮起。', 35, 'brick', 4],
        mill: ['风车', '一座有四片叶轮的磨坊。', useText('mill'), 5, 'wheat', 8],
        coop: ['鸡舍', '一间养鸡的木棚。', useText('coop'), 7, 'wheat', 6],
        glass: ['温室', '一间有玻璃顶的育苗房。', greenhouse, 9, 'bloom', 6],
        beacon: ['灯塔', '一座红白相间的塔。', '可以在夜间照亮一片海面。', 9, 'egg', 6],
    };
    const extraMaterials = {seat: {blanket: 1}, swing: {cloth: 2}, pavilion: {plank: 4, cloth: 2}};
    function buildingMaterials(kind) {
        const [, , , , material, amount] = objects[kind];
        return {[material]: amount, ...extraMaterials[kind]};
    }
    const upgrades = {
        grinder: {name: '加装粮斗', cost: {feed: 2, wheat: 3}},
        sawmill: {name: '加装锯台', cost: {plank: 4, log: 2}},
        quarry: {name: '加装吊篮', cost: {plank: 3, stone: 4}},
        kiln: {name: '加层窑架', cost: {brick: 4, plank: 2}},
        cowshed: {name: '加装食槽', cost: {plank: 3, milk: 4}},
        pen: {name: '扩建羊栏', cost: {plank: 3, wool: 4}},
        dairy: {name: '增设铜锅', cost: {brick: 2, cheese: 2}},
        loom: {name: '增设织机', cost: {cloth: 3, plank: 3}},
        press: {name: '加装压辊', cost: {brick: 3, sugar: 4}},
        oven: {name: '加装烤盘', island: 1, cost: {flour: 3, wheat: 2}},
        mill: {name: '加装磨盘', cost: {flour: 2, wheat: 4}},
        coop: {name: '增设鸡窝', cost: {egg: 3, wheat: 4}},
        glass: {name: '加装滴灌', cost: {bloom: 4, flour: 2}, boost: 40},
    };
    function storedDescription(item) {
        const [, what, use] = objects[item.kind];
        if (!item.upgraded) return [item.name, what, use];
        const effect = item.kind === 'glass'
            ? '相邻八格新播作物的生长时间缩短 ' + upgrades.glass.boost + '%，最短 1 小时。'
            : '可以同时加工两份，用料和产量翻倍，用时不变。';
        return [item.name, what, effect];
    }
    const processes = {
        oven: {
            roast: {cost: {potato: 1, tomato: 1, aubergine: 1}, count: 1, minutes: 90, level: 5},
            biscuit: {cost: {wheat: 2}, count: 1, minutes: 120},
            bread: {cost: {flour: 1}, count: 2, minutes: 120},
            jam: {cost: {orange: 2, sugar: 1}, count: 1, minutes: 120, level: 16},
            omelet: {cost: {egg: 2, oil: 1}, count: 2, minutes: 90, island: 2},
        },
        grinder: {feed: {cost: {corn: 1}, count: 2, minutes: 120}},
        sawmill: {plank: {cost: {log: 1}, count: 2, minutes: 120}},
        quarry: {stone: {cost: {}, price: 1, count: 2, minutes: 300}},
        kiln: {brick: {cost: {stone: 2, log: 1}, count: 2, minutes: 180}},
        cowshed: {milk: {cost: {feed: 2}, count: 2, minutes: 360}},
        citrus: {orange: {cost: {}, count: 2, minutes: 720}},
        dairy: {cheese: {cost: {milk: 2}, count: 1, minutes: 180}},
        pen: {wool: {cost: {feed: 2}, count: 2, minutes: 480}},
        loom: {
            cloth: {cost: {cotton: 2}, count: 1, minutes: 180},
            blanket: {cost: {cloth: 1, wool: 2}, count: 1, minutes: 240},
        },
        press: {
            sugar: {cost: {cane: 2}, count: 2, minutes: 180},
            oil: {cost: {bloom: 2}, count: 1, minutes: 120, island: 2},
        },
        mill: {flour: {cost: {wheat: 2}, count: 1, minutes: minutes.mill}},
        coop: {egg: {cost: {wheat: 1}, count: 1, minutes: minutes.coop}},
        hen: {egg: {cost: {wheat: 1}, count: 1, minutes: minutes.hen}},
    };
    const stockInfo = {
        honey: ['蜂蜜', '一罐金黄色的蜂蜜。', '可以和草莓一起带去野餐。'],
        roast: ['烤时蔬', '一盘烤熟的土豆、番茄和茄子。', '可以送给小禾，解锁烤时蔬盘。'],
        corn: ['玉米', '一根金黄的玉米棒。', '可以磨成饲料喂牛和羊。'],
        feed: ['饲料', '一袋磨碎的玉米粒。', '两份可以喂一次奶牛或绵羊。'],
        milk: ['鲜奶', '一瓶牛奶或羊奶。', '两瓶可以制成一块奶酪。'],
        cheese: ['奶酪', '一块黄色的奶酪。', '可以与橘子一起送给小禾。'],
        wool: ['绒毛', '从绵羊、花兔或羊驼身上收集的绒毛。', '两份绒毛配一块布，可以织一条毯子。'],
        cotton: ['棉花', '一团采下的白色棉絮。', '两份可以织成一块棉布。'],
        cloth: ['布料', '一卷棉布或丝布。', '可以做秋千布篷、茶亭帷幔或织毯子。'],
        blanket: ['羊毛毯', '一条带条纹的厚毯子。', '可以给羊毛软椅做坐垫。'],
        log: ['原木', '一段带树皮的杉木。', '可以锯成木板，也可以用来烧砖。'],
        plank: ['木板', '一块锯好的杉木板。', '可以建造、升级设施或用来扩地。'],
        stone: ['石料', '从采石场采出的石块。', '可以建砖窑，也能在窑里烧成砖。'],
        brick: ['砖', '一块烧好的红砖。', '可以建造、升级设施或用来扩地。'],
        orange: ['橘子', '一只圆滚滚的橘子。', '可以做果酱，也可以搭配奶酪送给小禾。'],
        cane: ['甘蔗', '一捆收下的甘蔗。', '可以拿到压榨坊制糖。'],
        sugar: ['蔗糖', '一包从甘蔗汁中提取的糖。', '可以和橘子一起熬成果酱。'],
        jam: ['橘子酱', '一罐橙色果酱。', '可以配面包送给小禾。'],
        oil: ['葵花籽油', '一瓶从花籽里榨出的食用油。', '可以和禽蛋一起做烘蛋。'],
        omelet: ['烘蛋', '一块烤至金黄的禽蛋。', '可以送给小禾，解锁烘蛋盘。'],
        biscuit: ['麦饼', '一块烤得金黄的圆麦饼。', '可以送给小禾，解锁麦穗格布。'],
        bread: ['面包', '一只松软的面包。', '可以送给小禾，也可以配禽蛋做早餐。'],
        flour: ['面粉', '用两份小麦磨成的粉。', '可以烤面包，也可以用来给小屋烤炉加一层烤盘。'],
        egg: ['禽蛋', '由鸡、鸭、鹅或鹌鹑产下的蛋。', '可以搭配面包做早餐，六枚可用于建造灯塔。'],
        bloom: ['花籽', '向日葵的种子。', '六份花籽可用于建造温室。'],
    };
    for (const [kind, [name, what, use, , , product]] of Object.entries(gardenCrops)) {
        const description = {rice: '一束脱粒前的稻穗。', mulberry: '从桑树上摘下的绿叶。'};
        stockInfo[kind] = [product || name, description[kind] || what, use];
    }
    const stock = {wheat: '小麦', carrot: '胡萝卜'};
    for (const [type, [name]] of Object.entries(stockInfo)) stock[type] = name;
    for (const [kind, [name, what, level, food, product, count, time]] of Object.entries(animals)) {
        const use = '喂一份' + stock[food] + '，' + duration(time) + '后可收' + count + '份' + stock[product] + '。';
        objects[kind] = [name, what, use, level, food, 1];
        processes[kind] = {[product]: {cost: {[food]: 1}, count, minutes: time}};
    }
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
    // 图鉴只按物品本体分册。经营关系连接不同条目。生成排期仍按原 families 轮换。
    // 名称与款式均可重复。前缀区分同名的作物和收成，以及共享落格类型的收藏。
    const volumes = {
        动植物: {
            作物: {
                谷物: 'crop.wheat daily.seed crop.corn crop.rice', 根菜: 'crop.carrot daily.root crop.potato',
                瓜果蔬菜: 'crop.cabbage crop.tomato crop.aubergine crop.pumpkin crop.strawberry',
                经济作物: 'crop.mulberry crop.log crop.cotton crop.cane crop.bloom',
            },
            动物: {家禽:'daily.hen base.mallard base.quail base.goose', 田园动物:'daily.rabbit base.bunny base.goat base.alpaca', 昆虫:'base.apiary base.silkworm', 伴侣动物:'port.kitty', 海洋动物:'port.reefStar port.reefFlower port.reefTube port.reefFan port.reefShelf'},
            树木花草: {
                果树:'daily.apple base.citrus port.orchard', 乔木:'base.pine port.cedar base.tree port.oak port.magnolia port.birch port.windPoplar port.tideVine',
                花灌木:'port.shrub port.flowerbed port.terrace port.windTulips', 水生植物:'daily.lotus',
            },
        },
        建筑与设施: {
            经营建筑: {
                粮食加工: 'base.grinder base.mill base.press', 畜牧: 'base.coop base.cowshed base.pen base.dairy',
                工坊: 'base.sawmill base.quarry base.kiln base.loom', 育苗:'base.glass daily.shed', 仓储:'daily.barn',
            },
            辅助设施: {灌溉:'daily.fountain'},
            民居街市: {
                住宅:'base.house port.cottage port.tideHut', 公共建筑:'port.post port.tideMoon', 田园建筑:'port.windhouse port.windMill port.windBarn', 店铺:'port.bakery port.shop port.inn',
                摊位:'port.stall port.fish',
            },
            港口与船只: {
                岸上设施:'port.pier port.crane port.rope', 船只:'port.ferry port.dinghy port.sail', 航标:'port.buoy',
            },
            海底遗迹: {沉船:'port.reefWreck', 石构建筑:'port.reefGate port.reefPillar'},
            照明: {陆地照明:'base.lamp port.streetlight daily.lamp', 水域照明:'base.beacon daily.float daily.duck port.headland'},
        },
        景观与地形: {
            铺装围挡: {
                路面:'base.path daily.path port.cobble port.planks port.stones',
                墙与篱笆:'base.fence daily.fence port.picket port.hedge port.wall',
                桥与廊架:'port.bridge port.pergola port.trellis port.windLift port.tideBridge',
            },
            庭院陈设: {
                户外家具:'base.seat base.swing base.pavilion port.bench port.chair port.sunshade',
                生活器具:'port.well port.drying port.cart port.boxmail',
                货物:'port.barrel port.crates port.windHay',
                四季陈设:'port.windWagon port.tideChime port.reefNursery',
                装饰:'port.bunting port.basket port.pot port.waypost',
            },
            山石: {山体:'port.peak port.windAlpine', 岩石:'port.rockery port.reef port.tideBasalt', 潮间带:'port.tideShell port.tidePool'},
            地形块: {水面:'terrain.water', 植被:'terrain.grove terrain.flowers', 地面:'terrain.sand terrain.gravel terrain.grass'},
        },
        物产: {
            农产物: {
                粮食: 'stock.wheat stock.corn stock.rice', 果蔬: 'stock.carrot stock.orange stock.strawberry stock.tomato stock.potato stock.cabbage stock.aubergine stock.pumpkin', 经济作物: 'stock.mulberry stock.cotton stock.cane stock.bloom',
            },
            畜产物: {蛋奶: 'stock.egg stock.milk', 毛料: 'stock.wool', 蜂产品: 'stock.honey'},
            加工品: {原料: 'stock.feed stock.flour stock.sugar stock.oil', 食品: 'stock.biscuit stock.bread stock.cheese stock.jam stock.omelet stock.roast'},
            工艺材料: {木石: 'stock.log stock.plank stock.stone stock.brick', 织物: 'stock.cloth stock.blanket'},
        },
    };

    const portDescriptions = {
        windWagon:['四季花车','一辆装着花束、果蔬或雪人的木车。','可以随季节更换陈设，也可以固定一种造型。'],
        tideChime:['潮音铃架','一座两侧悬着串珠的木质吊架。','挂饰会随风摆动，可以自动换季或固定款式。'],
        reefNursery:['四季礁盘','一块长着海葵、海绵或珊瑚的平底礁石。','可以随季节更换海底生物，也可以固定一种造型。'],
        reefWreck:['金首沉船','一艘船首镶金、桅杆上挂着破帆的木船残骸。','可以放在外围海床，布置沉船遗址。'],
        reefGate:['螺纹石门','一座拱顶刻有螺旋纹的石门。','可以放在外围海床，和石柱组成遗迹。'],
        reefPillar:['古海石柱','一根带竖槽和方形柱头的石柱。','可以在海床上成排布置。'],
        reefFan:['鹿角珊瑚','一丛有多层分枝的珊瑚。','可以在海床上成簇摆放。'],
        reefTube:['紫管海绵','一簇紫色管状海绵。','可用来装饰海床。'],
        reefShelf:['层板珊瑚','一丛边缘浅黄、层层展开的橙色珊瑚。','可以摆在海床上组成珊瑚丛。'],
        reefFlower:['珊瑚海葵','一只长着粉色触手的海葵。','入夜后触手末端会发光。'],
        reefStar:['橙海星','一只伏在碎石旁的橙色海星。','可以在海床上排成小径。'],
        headland:['岬角航标塔','一座带金属灯室的红白砖塔。','入夜后塔顶会发光。'],
        windhouse:['花田风车屋','一座有石砌底座和四片帆翼的风车屋。','帆翼会随时间缓慢转动。'],
        terrace:['花圃台地','三层石坎上种着成带的小花。','可以旋转和更换花色。'],
        windAlpine:['冰川雪山','一座带有常年积雪和冰川的山峰。','冬天雪线会降低，瀑布上会出现冰柱。'],
        windMill:['圩堤风车','一座有木廊和四扇帆叶的青瓦白塔。','安放后四扇帆叶会绕轮轴转动。'],
        windBarn:['木板谷仓','一座带双扇门和尖顶的红木谷仓。','入夜后窗户会亮起。'],
        windHay:['卷草垛','三卷堆成两层的捆扎干草。','可以在陆地上成组摆放。'],
        windTulips:['郁金香畦','木框花畦中种着两排郁金香。','可以沿田边拼接成花带。'],
        windPoplar:['银叶杨','一棵树冠细长、枝叶分层的杨树。','可以沿路排成树列。'],
        windLift:['双臂吊桥','两副蓝白木架用拉索吊着一段木桥。','可以横跨东河或西岸池塘。'],
        tideMoon:['弦月观潮台','玄武岩台上立着金色弯月和一颗悬珠。','可以放在海岸外围，入夜后弯月会发光。'],
        tideHut:['螺顶潮屋','一间架在木桩上的螺旋顶圆屋。','可以放在近海，夜间窗户会亮起。'],
        tideShell:['珍珠扇贝','粉紫色扇形贝壳里有一颗白珍珠。','可以放在陆地上，珍珠会发光。'],
        tideVine:['垂花藤树','一棵垂着串串花穗的藤树。','花冠随季节变色，冬天枝下有冰挂。'],
        tideBasalt:['六棱岩礁','一组高低错落的六角石柱。','可以在近海组成礁群。'],
        tidePool:['星砂潮池','一座石沿附着海星和珊瑚的青色浅池。','可以放在陆地上装饰海岸。'],
        tideBridge:['珊瑚木桥','一座立着珊瑚状栏柱的木拱桥。','可以横跨东河或西岸池塘。'],
        post:['钟楼邮局','一幢带圆顶钟楼和信封招牌的邮局。','钟面按北京时间走时。'],
        bakery:['面包铺','一间带雨棚和拱窗的面包铺。','可与民居拼成街道。'],
        shop:['港边商店','一间带条纹雨棚的店铺。','可用来布置临街店面。'],
        inn:['海风旅舍','一幢两层的尖顶旅舍。','入夜后窗户会亮起。'],
        cottage:['红瓦民居','一间门前有盆花的红顶住宅。','可以成排摆放，组成街区。'],
        stall:['水果摊','一座摆着三筐水果的摊位。','可以和鲜鱼摊拼成集市。'],
        fish:['鲜鱼摊','一座陈列鲜鱼的条纹棚摊位。','可沿岸布置成鱼市。'],
        bunting:['庆典彩旗','一串彩旗和小灯泡。','入夜后灯泡会亮起。'],
        pier:['木栈桥','一座有缆绳和灯柱的木码头。','可以沿岸安放，桥头灯能在水面投下倒影。'],
        ferry:['邮船','一艘挂有信封旗的红顶邮船。','可以放在近海，随水面起伏。'],
        dinghy:['小艇','一艘带木桨的敞篷小船。','可以在码头旁随波起伏。'],
        sail:['白帆船','一艘有两面三角帆的木船。','可以在近海随波起伏。'],
        buoy:['航标浮筒','一只红白相间的浮标。','夜间亮灯并在海面留下倒影。'],
        reef:['礁石','一组半露出水面的岩石。','可以在近海组成礁石带。'],
        bridge:['木拱桥','一座有护栏的弧形木桥。','可跨在河道或湖面上。'],
        crane:['吊货架','一座带滑轮和货箱的木架。','可以放在码头陆侧。'],
        crates:['货箱','一摞带斜木条的货箱。','可用来布置货场。'],
        barrel:['木桶','一只带箍的直立木桶。','可用来布置院子或码头。'],
        rope:['缆桩','一根缠有绳索的木桩。','可以沿岸排列。'],
        boxmail:['信箱','一只带小旗的红色信箱。','可以放在住宅门口。'],
        bench:['长椅','一张木条长椅。','可以沿路布置。'],
        drying:['晾衣架','一副挂着彩色织物的双杆架。','可以放在屋后的空地上。'],
        well:['水井','一口带有顶棚和水桶的石井。','可放在院中作装饰。'],
        cart:['手推车','一辆装着货物的木推车。','可以放在店铺或码头旁。'],
        trellis:['蔷薇拱门','一座带蔷薇的拱门。','可以跨在庭院入口。'],
        pot:['陶盆花','一盆开花植物。','可以摆在窗前或院墙边。'],
        stones:['踏石','三块扁平的浅色石片。','可以连接成小径。'],
        kitty:['阿橘','一只戴着绿项圈和铜铃的橘白猫。','会在附近散步、舔毛和睡觉，也可以摸摸它或叫它回来。'],
        basket:['花篮','一篮彩色花朵。','可以布置在小屋旁。'],
        cobble:['灰石铺面','一块由长短石砖组成的路面。','可连成小路或广场。'],
        planks:['木板铺面','一块带钉的木板地面。','可以拼成木平台。'],
        wall:['石矮墙','一段有压顶的砖石矮墙。','可以连接成院墙。'],
        picket:['白篱笆','一段白色尖顶木篱笆。','可以连续围合庭院。'],
        hedge:['花篱','一段开着小花的树篱。','可以连成绿篱。'],
        waypost:['指路牌','一根带两块箭头的路牌。','可以旋转到路口朝向。'],
        streetlight:['双臂港灯','一根挂着两盏灯的港区灯柱。','可以照亮街边的地面。'],
        pergola:['紫藤廊架','一架垂有紫藤花的木廊。','可以连续布置成花廊。'],
        sunshade:['遮阳伞','一把红白相间的遮阳伞。','可以和沙滩椅搭配摆放。'],
        chair:['沙滩椅','一把有条纹帆布的躺椅。','可以在海岸上摆放。'],
        cedar:['雪松','一棵深绿色的针叶树。','可以在山坡组成林带。'],
        magnolia:['玉兰','一棵枝头开着粉白花朵的玉兰树。','可在陆地种植，落雪时树冠会积雪。'],
        oak:['橡树','一棵圆冠橡树。','树叶会随季节变色。'],
        orchard:['橘树','一棵挂有橙色果实的树。','可成排布置成观赏果园。'],
        birch:['白桦','一棵浅色树干的乔木。','可以沿路排列。'],
        shrub:['灌木','一丛带花的矮灌木。','可以布置在庭院角落。'],
        flowerbed:['雏菊丛','一丛彩色的小花。','可以安放在草地上。'],
        rockery:['苔石','一组覆有青苔的石块。','可在陆地布置成石景。'],
        peak:['青草台地','一组覆着草皮的层叠高地。','可以在岛屿外围布置成山坡。'],
    };
    const harvestInfo = {
        wheat:['小麦','一份收获的小麦。','可以烤饼、磨面、喂鸡、建造或送给小禾。'],
        carrot:['胡萝卜','一份收获的胡萝卜。','两份可以修一段栅栏，也可以送给小禾。'],
        ...stockInfo,
    };
    const sources = {crop:crops,base:objects,daily:collection,port:portDescriptions,terrain,stock:harvestInfo};
    const entries = {};
    for (const [volume,chapters] of Object.entries(volumes)) {
        for (const [chapter,groups] of Object.entries(chapters)) {
            for (const [group,ids] of Object.entries(groups)) {
                for (const id of ids.split(' ')) {
                    const [origin,kind] = id.split('.');
                    const [name,what,use] = sources[origin][kind];
                    entries[id] = {id,volume,chapter,group,origin,kind,name,what,use,links:[]};
                }
            }
        }
    }
    function relate(from,to,action,reverse) {
        entries[from].links.push({id:to,label:action});
        entries[to].links.push({id:from,label:reverse});
    }
    for (const id of Object.keys(crops)) relate('crop.'+id,'stock.'+id,'收获','来源');
    for (const id of ['seed','root']) relate('daily.'+id,'stock.'+placement[id],'收获','来源');
    for (const [kind, info] of Object.entries(objects)) {
        if (!info[4]) continue;
        for (const [type, count] of Object.entries(buildingMaterials(kind))) {
            if (animals[kind]) {
                relate('stock.' + type, 'base.' + kind, '购入或喂养', '购入 ×' + count);
            } else {
                relate('stock.' + type, 'base.' + kind, '建造', '建材 ×' + count);
            }
        }
    }
    for (const [kind, recipes] of Object.entries(processes)) {
        const id = kind === 'hen' ? 'daily.hen' : 'base.' + (kind === 'oven' ? 'house' : kind);
        for (const [output, recipe] of Object.entries(recipes)) {
            for (const [material, count] of Object.entries(recipe.cost)) {
                // 动物已与饲料关联。禽蛋通过动物产出，不能把稻谷直接加工成蛋。
                if (animals[kind]) {
                    continue;
                }
                relate('stock.' + material, id, kind === 'oven' ? '烘焙' : '供给', '消耗 ×' + count);
                relate('stock.' + material, 'stock.' + output, '加工', '原料 ×' + count);
            }
            relate(id, 'stock.' + output, '产出', '来源');
        }
    }
    for (const [kind, upgrade] of Object.entries(upgrades)) {
        const id = 'base.' + (kind === 'oven' ? 'house' : kind);
        for (const [type, amount] of Object.entries(upgrade.cost)) {
            relate('stock.' + type, id, '升级', '升级 ×' + amount);
        }
    }
    for (const crop of [...Object.keys(crops).map(kind => 'crop.' + kind), 'daily.seed', 'daily.root']) {
        for (const facility of ['base.glass','daily.shed','daily.fountain']) {
            relate(facility,crop,'加快生长','加快生长');
        }
        if (['crop.wheat', 'daily.seed', 'crop.carrot', 'daily.root'].includes(crop)) {
            relate(crop==='crop.wheat'||crop==='daily.seed' ? 'daily.apple':'daily.rabbit',crop,'增产','增产');
        }
    }
    const directory = {volumes, entries};

    const api = {
        directory, processes, animals, seasonalCrops, gardenCrops, upgrades, storedDescription, buildingMaterials, cropLevels, yields, islandGates,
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
