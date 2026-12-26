"""纸帆港 · 滨水建筑和舟船。与 harbor_export.py 一起在 Blender 内运行。"""

from math import atan2, cos, hypot, pi, sin, sqrt

from quay_kit import arch, box, frame, lathe, loft, material, oval, pennant, plate, pole, ring, rod, rope

ASSETS = (
    "quay_post", "quay_hand", "quay_inn", "quay_bakery", "quay_shop", "quay_cottage",
    "quay_headland", "quay_windhouse", "quay_rotor", "quay_terrace",
    "quay_stall", "quay_fish", "quay_bunting", "quay_foreshore",
    "quay_pier", "quay_crane", "quay_rope", "quay_barrel", "quay_crates",
    "quay_ferry", "quay_dinghy", "quay_buoy",
)

cream, ivory = "ffedc2", "fff7df"
stone, sandstone, brass_tone = "e8ba85", "c68c60", "ce944b"
wood, cedar, walnut = "cc8543", "a45c2e", "6f3921"
slate, ink, teal = "394f57", "29333a", "327977"
brick, red, blush = "c16640", "d94b33", "f4838a"
gold = material("quay.brass", "f9af42", 0.37)
pane = material("glass.pane", "467c81")
light = material("glass.lantern", "ffca63")
snow = material("snow.soft", "f2f8fe")
leaf = material("treeLeaf.quay", "73a547")
pine = material("treeLeaf.shade", "3f8643")


def flowers(x, y, z, scale, petal, count=5, pot=True):
    with frame(x, y, z, scale=scale):
        if pot:
            lathe("陶花盆", 0, 0, [(0, .099), (.153, .133), (.163, .15), (.199, .151)], brick, 12)
            pole("釉口", 0, 0, .175, .208, .154, wood)
        floor = .206 if pot else 0
        for i in range(count):
            a = i * 2.4
            r = .123 * sqrt(i / count)
            u, v = cos(a) * r, sin(a) * r
            h = floor + .112 - r * .431 + .028 * cos(a * 2)
            oval("蓬叶", u, v, h - .067, .097, .091, .102, leaf if i % 2 else pine, 6, 3)
            tint = ivory if i % 5 == 4 else petal
            if count < 7:
                oval("花球", u, v, h + .027, .062, .058, .055, tint, 6, 3)
            else:
                for tip in range(5):
                    angle = a + tip * 2 * pi / 5
                    oval("花瓣", u + cos(angle) * .045, v + sin(angle) * .037,
                         h + .013 - sin(angle) * .023, .038, .037, .037, tint, 5, 3)
                oval("花芯", u, v - .023, h + .045, .027, .025, .027, gold, 5, 3)


def lamp(x, y, z, size=1, wall=True):
    with frame(x, y, z, scale=size):
        lathe("仿古壁灯", 0, 0, [(-.082, .039), (.049, .063)], light, 8)
        lathe("灯冠", 0, 0, [(.047, .073), (.06, .073), (.091, .03), (.112, .022)], slate, 8)
        lathe("灯托", 0, 0, [(-.117, .013), (-.09, .045), (-.075, .048)], walnut, 8)
        for i in range(4):
            with frame(turn=(i + .5) * pi / 2):
                rod("灯棂", (.038, 0, -.079), (.062, 0, .056), .006, walnut, 5)
        if wall:
            rod("壁灯耳", (0, 0, .097), (0, .116, .097), .015, walnut)


def window(x, y, z, r, rise, frame_color=cedar, lintel=True):
    top = z + rise
    if lintel:
        arch("窗洞灰边", x, y, z, top, r + .041, .036, cream)
    arch("弧窗套", x, y - .018, z, top, r + .018, .031, frame_color)
    arch("窗扇玻璃", x, y - .033, z + .011, top, r, .023, pane)
    box("窗棂", x, y - .049, z + (rise + r) * .51, .016, .014, rise + r, wood)
    box("窗棂", x, y - .051, top - .04, 2 * r, .015, .021, wood)
    box("窗台", x, y - .036, z, 2 * r + .096, .094, .035, stone, .006)


def door(x, y, scale, paint, tall=False):
    with frame(x, y, 0, scale=scale):
        arch("门洞石套", 0, 0, .043, .411, .206, .073, stone, .007)
        arch("深门框", 0, -.033, .057, .411, .167, .044, walnut)
        arch("拱门", 0, -.054, .066, .411, .147, .029, paint)
        arch("半圆气窗", 0, -.071, .316, .408, .121, .017, pane)
        box("窗扇横档", 0, -.084, .409, .241, .017, .019, paint)
        box("竖梃", 0, -.085, .311, .019, .023, .469, paint)
        for s in (-1, 1):
            box("门板阴线", s * .077, -.072, .193, .102, .014, .151, walnut)
            box("门芯", s * .077, -.081, .193, .088, .014, .134, paint)
            oval("锁钮", s * .036, -.098, .271, .014, .02, .022, gold, 6, 3)
        for i in range(3 if tall else 2):
            box("砂岩门阶", 0, -.112 + i * .034, .019 + i * .031,
                .503 - i * .043, .225 - i * .042, .039, cream if i % 2 else stone, .008)


def canopy(width, y, z, depth, drop, tint, stripes=9):
    step = width / stripes
    for i in range(stripes):
        x = step * (i + .5) - width * .5
        stripe = tint if i % 2 == 0 else ivory
        with frame(x, y - depth / 2, z - drop / 2, rx=atan2(drop, depth)):
            box("条纹雨布", 0, 0, 0, step * 1.008, hypot(depth, drop), .032, stripe)
        r = step / 2
        profile = [(x - r, z - drop + .015), (x + r, z - drop + .015)]
        profile += [(x + r * cos(k * pi / 6), z - drop - .036 - .051 * sin(k * pi / 6))
                    for k in range(7)]
        plate("圆边垂幔", profile, y - depth, .027, stripe)
    with frame(0, y - depth / 2, z - drop / 2 + .023, rx=atan2(drop, depth)):
        box("雨棚积雪", 0, 0, 0, width, hypot(depth, drop), .049, snow, .012)


def envelope():
    box("信封", 0, 0, 0, .183, .026, .126, ivory, .008)
    for s in (-1, 1):
        rod("封口", (0, -.016, -.016), (s * .085, -.016, .053), .007, cedar)
    rod("火漆印", (0, -.018, -.018), (0, -.031, -.018), .021, red, 10)


def clock_hand():
    profile = [(-.009, -.034), (.009, -.034), (.009, .066), (.015, .084), (0, .125), (-.015, .084), (-.009, .066)]
    plate("钟针", profile, 0, .008, ink)


def dome(radius, height, z, tint, ribs, count):
    profile = [(z + height * sin(i * 1.52 / 10), radius * cos(i * 1.52 / 10)) for i in range(11)]
    lathe("金属穹顶", 0, 0, profile, tint, 32)
    for k in range(count):
        with frame(turn=k * 2 * pi / count):
            rope("穹顶铜肋", [(r, 0, h) for h, r in profile], (0, 1, 0), radius * .028, ribs)
    lathe("顶冠落雪", 0, 0, [(h + height * .046, r * 1.035) for h, r in profile[4:]], snow, 24)


def post():
    roof = material("roof", "348e86")
    trim = material("trim", "79bda8")
    box("邮务大厅", 0, 0, .438, 1.804, .808, .855, "ffe6ae", .018)
    box("勒脚", 0, 0, .076, 1.85, .843, .15, sandstone, .013)
    for s in (-1, 1):
        with frame(turn=s * pi / 2):
            for x in (-.174, .174):
                window(x, -.909, .298, .094, .243)
        with frame(turn=0 if s == 1 else pi):
            for end in (-1, 1):
                for j in range(6):
                    box("转角石", end * .864, -.389, .188 + j * .116,
                        .124 if j % 2 else .096, .082, .113, stone, .007)
                window(end * .624, -.412, .272, .11, .237)
                box("拱心石", end * .624, -.449, .657, .056, .049, .093, stone, .006)
                if s == 1:
                    flowers(end * .616, -.551, 0, .833, blush, 8)
            box("出檐", 0, -.419, .827, 1.883, .094, .074, cream, .009)
            box("门厅", 0, -.459, .499, .786, .144, .988, cream, .012)
            plate("三角楣", [(-.403, .97), (.403, .97), (0, 1.198)], -.466, .183, cream)
            for end in (-1, 1):
                x = end * .337
                box("浅壁柱", x, -.553, .519, .082, .084, .931, "f7ce94", .008)
                for h in (.119, .824):
                    box("柱头", x, -.559, h, .116, .119, .061, cream, .006)
                lamp(x, -.643, .614, .921)
                with frame(.203 * end, -.512, 1.099, ry=.479 * end):
                    box("檐下暗线", 0, 0, -.023, .484, .233, .061, sandstone, .005)
                    box("三角门楣", 0, 0, .014, .488, .248, .056, ivory, .008)
                    box("门楣积雪", 0, 0, .053, .484, .254, .047, snow, .012)
            door(0, -.539, 1.252, teal, True)
            box("招牌横槛", 0, -.542, .881, .812, .129, .061, stone, .007)
            box("信封金边", 0, -.59, .973, .307, .062, .207, gold, .012)
            with frame(0, -.632, .973, scale=1.406):
                envelope()
            with frame(0, -.248, 1.012, rx=.549):
                box("坡屋顶", 0, 0, 0, 1.942, .607, .073, roof, .011)
                for i in range(-8, 9):
                    box("折边铜缝", .115 * i, 0, .043, .018, .594, .026, trim, .004)
                box("屋面积雪", 0, 0, .057, 1.934, .596, .053, snow, .012)
            box("青铜檐口", 0, -.491, .849, 1.951, .071, .067, roof, .009)
    box("屋脊", 0, 0, 1.181, 1.934, .076, .065, trim, .009)
    for s in (-1, 1):
        box("鎏金脊饰", .94 * s, 0, 1.179, .073, .094, .091, gold, .013)
    box("钟室", 0, 0, 1.375, .564, .564, .728, cream, .011)
    for k in range(4):
        with frame(turn=k * pi / 2):
            box("钟室棱柱", .254, -.254, 1.459, .069, .07, .536, stone, .007)
            box("钟室腰线", 0, -.281, 1.258, .563, .026, .031, stone)
            rod("表圈", (0, -.266, 1.485), (0, -.304, 1.485), .186, ink, 32)
            rod("象牙钟盘", (0, -.302, 1.485), (0, -.311, 1.485), .165, ivory, 32)
            for j in range(12):
                a = pi * j / 6
                with frame(.143 * sin(a), -.316, 1.485 + .143 * cos(a), ry=a):
                    box("钟面刻度", 0, 0, 0, .012, .008, .037 if j % 3 == 0 else .021, ink)
            rod("指针轴", (0, -.302, 1.485), (0, -.349, 1.485), .019, gold, 12)
    box("檐托", 0, 0, 1.726, .615, .615, .059, stone, .008)
    box("拱顶承台", 0, 0, 1.771, .643, .643, .059, ivory, .009)
    pole("铜顶基座", 0, 0, 1.791, 1.858, .364, roof, 32)
    dome(.338, .299, 1.851, roof, trim, 12)
    lathe("旗杆", 0, 0, [(2.109, .054), (2.161, .042), (2.179, .014), (2.345, .014)], gold)
    oval("旗杆头", 0, 0, 2.34, .027, .027, .027, gold)
    pennant("邮政红旗", 0, 0, 2.279, .281, .097, red)


def shingles(half, depth, rise, roof, trim, cols=5, rows=4):
    # 板瓦沿坡铺设，瓦尾圆收。分色檐口在全景距离依然可辨认。
    angle = atan2(rise, half)
    run = hypot(half, rise)
    tile_length, step = run / rows, depth / cols
    for s in (-1, 1):
        yaw = 0 if s > 0 else pi
        with frame(0, 0, rise, turn=yaw, ry=angle):
            box("屋面基层", run / 2, 0, 0, run + .043, depth, .056, walnut, .008)
            for end in (-1, 1):
                box("山墙镶边", run / 2, end * depth / 2, .013, run + .053, .038, .068, trim, .008)
            box("檐部积雪", run * .415, 0, .122, run * .909, depth + .011, .067, snow, .019)
            for j in range(rows):
                u = j * tile_length
                for i in range(cols):
                    v = step * (i + .5) - depth / 2
                    tip = tile_length + .015
                    profile = [(u, v - step * .488), (u, v + step * .488), (u + tip, v + step * .488),
                               (u + tip + .023, v + step * .335), (u + tip + .023, v - step * .335),
                               (u + tip, v - step * .488)]
                    with frame(0, 0, .044 + .011 * (rows - j) + .002 * cos(i * 41 + j * 53), rx=-pi / 2):
                        tint = trim if (2 * i + j) % 9 == 3 else roof
                        # 只有外沿一排瓦需要打磨，屋脊下的重叠边共用平滑圆角轮廓。
                        bevel = .012 if rows > 2 and j == rows - 1 else 0
                        plate("釉瓦", profile, 0, .069, tint, bevel)
    rod("屋脊", (0, -.534 * depth, rise + .086), (0, .534 * depth, rise + .086), .071, trim, 12)
    for i in range(cols):
        y = depth * ((i + .5) / cols - .5)
        rod("筒瓦", (0, y - step * .452, rise + .086), (0, y + step * .452, rise + .086), .076, roof, 10)


def chimney(z):
    box("烟囱", .301, .213, z + .359, .139, .169, .552, brick, .005)
    for j in range(4):
        x = .301 + .031 * (-1) ** j
        box("错缝砖", x, .127, z + .383 + .063 * j, .077, .012, .054, "ec9462" if j % 2 else "a94529")
    box("烟囱收口", .301, .213, z + .665, .187, .202, .078, cream, .009)
    box("陶烟道", .301, .213, z + .731, .126, .132, .071, brick, .007)
    box("排烟口", .301, .213, z + .768, .084, .096, .006, ink)


def market_roof(height, wall, roof, trim):
    # 横脊与探出的正面老虎窗，左右山墙与橱窗分属两个方向。
    with frame(z=height, turn=pi / 2):
        plate("商店山墙", [(-.424, -.066), (.424, -.066), (0, .333)], 0, .997, wall)
        shingles(.504, 1.127, .386, roof, trim, 5, 3)
    with frame(0, -.439, height):
        plate("凸窗", [(-.237, -.012), (.237, -.012), (.237, .106),
                     (0, .314), (-.237, .106)], .012, .265, cream)
        with frame(0, -.026, .074, scale=.466):
            shingles(.558, .531, .457, roof, trim, 2, 2)
        window(0, -.128, .006, .089, .099, cedar, False)
    box("檐板", 0, -.473, height - .003, 1.179, .078, .068, cedar, .006)


def shopfront(kind):
    palette = {
        "inn": ("7da45e", "8db369", "ffda94", "548658"),
        "bakery": ("678bbe", "7b9bce", "ffd1a5", "ed875c"),
        "shop": ("ca502f", "df6648", "ffedbc", "d64d34"),
        "cottage": ("d5583b", "e76a45", "fff1cd", "498777"),
    }
    roof, trim, wall, accent = [material(key, rgb) for key, rgb in
                                zip(("roof", "trim", "wall", "accent"), palette[kind])]
    inn, bakery, cottage = kind == "inn", kind == "bakery", kind == "cottage"
    height = {"inn": 1.171, "bakery": .936, "shop": .882, "cottage": .919}[kind]
    box("勒脚", 0, 0, .071, 1.049, .884, .142, stone, .009)
    if kind == "shop":
        box("店屋", 0, 0, height * .5, 1, .846, height, wall, .009)
        market_roof(height, wall, roof, trim)
    else:
        rise = .408 if bakery else .57
        outline = [(-.5, .038), (.5, .038), (.5, height), (0, height + rise - .099), (-.5, height)]
        plate("灰泥屋", outline, 0, .846, wall, .012)
        with frame(z=height - .093):
            shingles(.567, 1.073, rise, roof, trim, 5, 3 if bakery or cottage else 4)
    offset = {"inn": 0, "bakery": -.596, "shop": .107, "cottage": 0}[kind]
    with frame(x=offset):
        drop = {"bakery": .129, "shop": .08}.get(kind, 0)
        chimney(height - drop)
    for s in (-1, 1):
        with frame(turn=s * pi / 2):
            box("檐梁", 0, -.504, height - .057, .882, .063, .064, cedar)
            if kind == "shop":
                rod("圆窗边框", (0, -.484, height + .098), (0, -.517, height + .098), .091, cedar, 16)
                rod("圆窗", (0, -.516, height + .098), (0, -.523, height + .098), .069, pane, 16)
            window(0, -.506, .251, .125, .232)
            for corner in (-1, 1):
                for j in range(3):
                    box("砌角石", corner * .372, -.48, .18 + .168 * j, .093, .058,
                        .081, sandstone if j % 2 else stone)
    with frame(turn=pi):
        window(0, -.433, .263, .132, .237)
        box("窗下木箱", 0, -.487, .214, .41, .124, .094, cedar)
        for i in range(4):
            oval("绿植", -.141 + .094 * i, -.495, .288, .067, .059, .062, leaf, 5, 3)
        if kind != "shop":
            window(0, -.429, height - .04, .078, .087, cedar, False)
        for s in (-1, 1):
            box("背窗百叶", .209 * s, -.456, .443, .094, .034, .317, accent)
            for line in range(4):
                box("百叶横档", .209 * s, -.477, .327 + .07 * line, .089, .015, .029, cedar)
    if inn:
        # 贝壳纹章和二层阳台在远景也能区别于商店。
        with frame(0, -.458, 1.331):
            for i in range(-3, 4):
                with frame(ry=i * .31):
                    oval("贝壳浮雕", 0, 0, .067, .029, .025, .074, ivory, 6, 3)
            oval("贝珠", 0, -.024, 0, .033, .023, .028, gold)
        for x in (-.215, .215):
            box("方窗套", x, -.439, .987, .208, .053, .237, accent)
            box("窗扇", x, -.469, .987, .169, .014, .199, pane)
            box("窗梃", x, -.484, .987, .018, .018, .204, wood)
            box("横档", x, -.484, .987, .177, .018, .018, wood)
        box("挑台", 0, -.529, .843, .916, .243, .055, cedar, .008)
        box("栏杆", 0, -.644, .99, .907, .039, .031, cedar, .005)
        for i in range(-3, 4):
            box("栏柱", .144 * i, -.642, .927, .028, .031, .182, wood)
        for s in (-1, 1):
            flowers(s * .239, -.657, .861, .389, blush, 4)
    elif bakery:
        arch("面包屋浮窗", 0, -.482, .831, .992, .167, .174, cream)
        window(0, -.572, .875, .097, .106, cedar, False)
        arc = [(.17 * cos(pi * j / 14), -.572, .989 + .17 * sin(pi * j / 14)) for j in range(15)]
        rope("拱沿", arc, (0, 1, 0), .027, roof)
    elif cottage:
        window(0, -.437, height + .006, .098, .112)
    door(-.217, -.439, .852, accent)
    if cottage:
        window(.216, -.436, .259, .098, .154)
        for dx in (-.193, .193):
            box("门廊支柱", -.217 + dx, -.607, .337, .042, .051, .632, cedar, .004)
        with frame(-.217, -.545, .572, scale=.501):
            shingles(.497, .636, .264, roof, trim, 2, 2)
        flowers(.266, -.549, 0, .711, blush)
        lamp(.44, -.495, .629, .689)
        return
    canopy(.931, -.433, .803 if inn else .79, .298, .121, accent)
    if inn:
        window(.214, -.437, .19, .121, .245)
        return
    box("橱窗套", .187, -.447, .334, .464, .067, .433, cedar, .009)
    box("橱窗", .187, -.487, .334, .428, .022, .394, pane)
    for i in range(2):
        z = .163 + .167 * i
        box("陈列架", .183, -.509, z, .454, .125, .026, wood, .004)
        for j in range(3):
            x = .051 + j * .131
            if bakery:
                oval("黄油面包", x, -.539, z + .06, .062, .045, .042, "ffb344", 7, 3)
                for dx in (-.023, .009):
                    rod("切口", (x + dx, -.578, z + .078), (x + dx + .016, -.562, z + .098), .005, cream, 5)
            else:
                oval("水果", x, -.538, z + .057, .043, .04, .044, [red, gold, leaf][(i + j) % 3], 7, 3)
    if bakery:
        box("店招挑梁", -.467, -.561, .77, .052, .293, .047, walnut)
        rod("吊杆", (-.467, -.703, .746), (-.467, -.703, .578), .009, walnut)
        for k in range(-2, 3):
            oval("牛角包招牌", -.467 + .047 * k, -.707, .556 - .012 * k * k,
                 .037, .042, .063 - abs(k) * .012, gold if k % 2 else wood, 7, 4)
        lathe("法棍篮", .423, -.636, [(0, .066), (.112, .098), (.14, .098)], wood, 10)
        for i in (-1, 0, 1):
            rod("长面包", (.423 + .035 * i, -.633, .111), (.423 + .079 * i, -.62, .32 - .037 * abs(i)), .03, gold)
    else:
        lamp(.463, -.495, .511, .691)
    flowers(-.443, -.556, 0, .582, blush if bakery else ivory, 4)


def stone_ring(radius, low, high, count, start=0):
    for i in range(count):
        with frame(turn=start + i * 2 * pi / count):
            box("弧砌石", 0, -radius * .889, (low + high) / 2,
                2 * radius * sin(pi / count) * .914, .191 * radius, high - low,
                stone if i % 3 else sandstone, .021)


def steps(distance, width, count, height):
    for i in range(count):
        box("石阶", 0, -distance - .153 * (count - i - 1), (i + 1) * height / 2,
            width + .051 * (count - i - 1), .273, height * (i + 1), stone if i % 2 else cream, .023)


def headland():
    bronze = material("quay.bronze", "925936", .39)
    ochre = material("quay.ochre", "e49b33", .35)
    pole("塔基", 0, 0, 0, .26, 1.094, sandstone, 40)
    stone_ring(1.156, .02, .271, 18)
    pole("底座线脚", 0, 0, .251, .331, 1.099, cream, 40)
    for row in range(4):
        base = .324 + row * .916
        r = 1.031 - row * .116
        lathe("白灰泥" if row % 2 else "朱红砖", 0, 0,
              [(base - .007, r), (base + .912, r - .115)], ivory if row % 2 else red, 40)
        if row:
            for side in range(3):
                with frame(turn=(row - 2) * .357 + side * 2 * pi / 3):
                    with frame(0, -r + .057, base + .262, scale=1.307, rx=-.126):
                        window(0, -.003, 0, .082, .176, cedar)
    with frame(0, -.984, .214):
        door(0, 0, 1.62, wood)
    steps(1.199, .757, 2, .127)
    lathe("挑台托座", 0, 0, [(3.951, .577), (4.038, .81), (4.119, .873), (4.135, 1.043),
                       (4.25, 1.043), (4.274, .977)], bronze, 36)
    pole("观海台", 0, 0, 4.272, 4.289, .978, stone, 36)
    pole("露台雪层", 0, 0, 4.285, 4.345, .994, snow, 36)
    for z in (4.326, 4.577):
        ring("黄铜扶手", 0, 0, z, .953, .039, ochre, 36, 8)
    for k in range(14):
        with frame(turn=k * pi / 7):
            pole("围栏柱", 0, -.953, 4.268, 4.579, .024, bronze, 8)
    lathe("灯室下沿", 0, 0, [(4.28, .716), (4.381, .675), (4.416, .653)], ochre, 32)
    pole("灯芯", 0, 0, 4.404, 5.171, .567, light, 32)
    for k in range(12):
        with frame(turn=(k + .5) * pi / 6):
            pole("灯框", 0, -.589, 4.403, 5.146, .022, bronze, 8)
    ring("分格铜条", 0, 0, 4.813, .587, .022, bronze, 28)
    pole("罩檐", 0, 0, 5.125, 5.237, .747, bronze, 36)
    ring("鎏金檐线", 0, 0, 5.207, .741, .034, gold, 36)
    dome(.723, .527, 5.225, ochre, gold, 10)
    lathe("塔刹", 0, 0, [(5.702, .124), (5.815, .095), (5.85, .069), (5.906, .076)], bronze)
    oval("铜球", 0, 0, 5.947, .133, .133, .139, gold, 14, 7)


def windhouse():
    pole("磨坊石座", 0, 0, 0, .291, 1.487, sandstone, 32)
    stone_ring(1.567, .017, .279, 20)
    pole("院地", 0, 0, .261, .341, 1.508, material("treeLeaf.lawn", "a6bc55"), 32)
    pole("积雪", 0, 0, .337, .409, 1.516, snow, 32)
    lathe("圆磨坊", 0, 0, [(.298, 1.073), (.761, 1.026), (2.881, .813), (3.244, .794)], ivory, 36)
    stone_ring(1.108, .321, .523, 14)
    for k in range(5):
        with frame(turn=2 * k * pi / 5):
            with frame(0, -.898, 1.693, rx=-.092, scale=1.566):
                window(0, -.002, 0, .096, .212)
    with frame(0, -1.026, .218):
        door(0, 0, 1.717, wood)
    steps(1.481, .714, 3, .114)
    for i in range(10):
        a = .531 + (2 * pi - 1.062) * i / 9
        with frame(turn=a):
            pole("围栏", 0, -1.357, .322, .815, .055, cedar, 9)
            pole("木桩顶", 0, -1.357, .795, .834, .063, wood, 9)
            if i % 2 == 0:
                flowers(0, -1.232, .35, .856, ivory, 4, False)
        if i == 0:
            continue
        b = a - (2 * pi - 1.062) / 9
        rod("横栏", (1.357 * sin(a), -1.357 * cos(a), .621),
            (1.357 * sin(b), -1.357 * cos(b), .621), .043, wood)
    pole("高檐木线", 0, 0, 2.949, 3.039, .87, cedar, 32)
    lathe("圆攒尖顶", 0, 0, [(3.066, .956), (3.157, 1.217), (3.251, 1.251),
                     (3.452, 1.153), (4.376, .107)], "bd6430", 32)
    for i in range(16):
        with frame(turn=pi * i / 8):
            rope("屋顶接缝", [(0, -1.25, 3.227), (0, -1.149, 3.452), (0, -.087, 4.405)],
                 (1, 0, 0), .029, wood)
    lathe("帽顶雪", 0, 0, [(3.614, 1.063), (3.673, .992), (4.433, .14)], snow, 32)
    pole("铜饰座", 0, 0, 4.365, 4.467, .144, walnut)
    oval("铜顶", 0, 0, 4.534, .137, .137, .151, gold, 12, 6)
    rod("风轴", (0, -.786, 3.381), (0, -1.477, 3.381), .163, walnut, 18)


def rotor():
    # 局部原点为轴心，图鉴和建造预览默认四翼组成斜十字。
    for k in range(4):
        with frame(ry=pi * (.25 + k * .5)):
            box("风轮柄", 0, 0, 1.01, .084, .094, 2.03, walnut, .015)
            plate("绷紧的帆布", [(-.113, .499), (.113, .499), (.337, 2.053), (-.337, 2.053)],
                  -.017, .052, ivory)
            for sign in (-1, 1):
                rod("翼梁", (.108 * sign, -.054, .449), (.347 * sign, -.054, 2.095), .033, cedar, 8)
            for i in range(6):
                h = .477 + .317 * i
                w = .127 + .046 * i
                rod("帆面竹骨", (-w, -.061, h), (w, -.061, h), .033 if i in (0, 5) else .016,
                    cedar if i in (0, 5) else wood, 6)
            rod("中骨", (0, -.051, .477), (0, -.051, 2.044), .013, wood)
    rod("轮毂", (0, .052, 0), (0, -.124, 0), .247, cedar, 20)
    rod("鎏金轴环", (0, -.113, 0), (0, -.172, 0), .19, gold, 20)
    oval("轴头", 0, -.189, 0, .118, .086, .118, walnut, 10, 5)


def terrace():
    petal = material("petal", "ffcd19")
    for j in range(3):
        width = 2.09 - .34 * j
        y = -.279 + .367 * j
        depth = .942 - .109 * j
        h = .161 + .163 * j
        points = [(sin(i * pi / 16), cos(i * pi / 16)) for i in range(32)]
        for start, end, tint, label in ((0, h, sandstone, "石台"), (h, h + .056, leaf, "草皮"),
                                        (h + .05, h + .109, snow, "积雪")):
            loft(label, [[(width * x, y - depth * z, level) for x, z in points]
                         for level in (start, end)], tint, bevel=.016)
        for i in range(15):
            a = (i - 7) * .182
            with frame((width - .054) * sin(a), y - depth * cos(a), turn=atan2(depth * sin(a), width * cos(a))):
                length = hypot(width * cos(a), depth * sin(a)) * .181
                box("砌石", 0, .031, h * .5, length, .192, h + .02, stone if i % 3 else sandstone, .026)
        for k in range(13 - 2 * j):
            a = -.981 + 1.908 * k / (12 - 2 * j)
            u = (width - .197) * sin(a)
            v = y - (depth - .219) * cos(a) + .072 * sin(k * 2.63 + j)
            flowers(u, v, h + .046, 1.162 + .209 * cos(k + j), petal, 5, False)
    for u, v, scale in ((-.794, .591, 1.34), (-.401, .64, 1.81), (.042, .49, 1.562)):
        oval("绣球叶簇", u, v, .652, scale * .221, scale * .195, scale * .124, leaf)
        flowers(u, v, .721, scale, blush, 5, False)
    for k in range(4):
        box("园阶", 1.443 + k * .111, .328 - k * .284, .084 * (4 - k), .419, .298, .167 * (4 - k), cream, .021)


def stall(fish=False):
    tone = "537fa3" if fish else "7caa52"
    box("木摊", 0, -.038, .236, 1.122, .613, .453, cedar, .011)
    for s in (-1, 1):
        box("棚柱", .544 * s, 0, .594, .073, .066, 1.18, walnut, .006)
        for j in range(7):
            box("挡板", (j - 3) * .151, -.038 + s * .306, .233,
                .146, .023, .381, wood if j % 3 else "b8723c")
        box("围边", .544 * s, -.041, .242, .059, .644, .482, cedar)
        with frame(turn=0 if s == 1 else pi):
            canopy(1.329, 0, 1.268, .434, .203, tone, 7)
            box("托梁", 0, -.396, 1.02, 1.22, .036, .055, walnut)
    beam_tint = "81a7c7" if fish else "a5be6e"
    box("屋脊", 0, 0, 1.271, 1.365, .057, .041, beam_tint, .009)
    box("摊面", 0, -.04, .47, 1.197, .69, .066, wood, .009)
    for j in (-1, 0, 1):
        with frame(j * .366, -.04, .51, rx=.181):
            box("陈列筐", 0, 0, .041, .359, .564, .109, walnut)
            box("筐沿", 0, -.276, .056, .346, .05, .115, wood)
            box("碎冰" if fish else "衬草", 0, 0, .102, .327, .492, .037, ivory if fish else "e5b65e")
            if fish:
                for k in (-1, 1):
                    with frame(k * .067, -.034, .177, turn=.119):
                        oval("银鱼", 0, 0, 0, .063, .168, .059, "88bdc2", 8, 4)
                        oval("背鳍", 0, .023, .027, .044, .113, .049, "41849d", 6, 3)
                        for s in (-1, 1):
                            oval("鱼眼", s * .029, -.11, .032, .013, .014, .012, ink, 5, 3)
                            with frame(s * .024, .158, 0, turn=-s * .61):
                                oval("尾鳍", 0, 0, 0, .022, .084, .019, teal, 5, 3)
            else:
                for k in range(6):
                    x, y = (k % 2 - .5) * .142, (k // 2 - 1) * .147
                    oval("果实", x, y, .19, .079, .077, .081, (red, gold, "98bc3a")[j + 1], 7, 4)
                    if not k % 2:
                        with frame(x, y, .262, ry=-.42):
                            oval("果梗叶", .021, 0, 0, .044, .023, .011, pine, 5, 3)
    for s in (-1, 1):
        with frame(.617 * s, 0, 0, turn=s * pi / 2):
            plate("山墙", [(-.424, 1.038), (.424, 1.038), (0, 1.269)], 0, .043, cream)
            for end in (-1, 1):
                with frame(.228 * end, -.023, 1.157, ry=.446 * end):
                    box("斜撑", 0, 0, 0, .531, .05, .063, tone, .004)


def bunting():
    for s in (-1, 1):
        pole("木杆", s, 0, 0, 1.584, .047, cedar)
        for h in (0, 1.447):
            pole("杆箍", s, 0, h, h + .079, .066, brass_tone)
        oval("彩球", s, 0, 1.604, .083, .083, .081, gold)
    points = [(.083 * k, 0, 1.341 + .0014 * k * k) for k in range(-12, 13)]
    rope("牵绳", points, (0, 1, 0), .014, walnut)
    for i in range(-6, 7):
        with frame(.155 * i, 0, 1.341 + .00489 * i * i, ry=-.062 * i):
            if i % 2:
                plate("彩旗", [(-.096, 0), (.096, 0), (.018, -.214)], 0, .016,
                      [red, ivory, gold, teal][((i + 5) // 2) % 4], .005)
            else:
                pole("灯座", 0, 0, -.045, .009, .024, walnut, 8)
                oval("小灯泡", 0, 0, -.071, .044, .044, .06, light, 8, 4)


def cargo_box():
    box("货箱", 0, 0, .212, .447, .441, .424, "bc7036", .009)
    for i in range(4):
        with frame(turn=i * pi / 2):
            for z in (.044, .376):
                box("木边框", 0, -.225, z, .463, .029, .071, wood)
            for x in (-.193, .193):
                box("护角", x, -.225, .213, .056, .032, .289, wood)
            with frame(0, -.229, .212, ry=-.668):
                box("斜撑", 0, 0, 0, .451, .025, .049, wood)
            for x in (-.137, .137):
                rod("铆钉", (x, -.241, .212 + x * .775), (x, -.252, .212 + x * .775), .012, walnut, 6)
    for i in range(-2, 3):
        box("盖板", i * .086, 0, .421, .081, .411, .023, wood)


def barrel():
    lathe("桶身", 0, 0, [(0, .209), (.102, .234), (.267, .251), (.443, .238), (.551, .211)], cedar, 14, False)
    for i in range(14):
        with frame(turn=2 * pi * i / 14):
            rope("桶缝", [(0, -.209, .019), (0, -.236, .119), (0, -.25, .27),
                        (0, -.237, .427), (0, -.211, .538)], (1, 0, 0), .006, walnut, 4)
    for z in (.106, .453):
        pole("桶箍", 0, 0, z - .023, z + .023, .246, slate, 16)
        for i in range(6):
            with frame(turn=pi * i / 3):
                rod("铜钉", (0, -.235, z), (0, -.252, z), .013, gold, 6)
    pole("盖板", 0, 0, .545, .559, .203, wood, 16)
    ring("桶沿", 0, 0, .557, .202, .014, cedar, 16)
    pole("木塞", .095, .021, .557, .581, .036, walnut, 8)


def bollard():
    pole("缆柱", 0, 0, .019, .48, .127, cedar)
    pole("柱靴", 0, 0, 0, .104, .153, slate)
    pole("木帽", 0, 0, .439, .495, .154, wood)
    points = []
    for j in range(77):
        angle = j * pi / 8
        points.append((.144 * sin(angle), .144 * cos(angle), .139 + .00342 * j))
    rope("盘缆", points, (0, 0, 1), .026, cream)
    rope("尾绳", [points[-1], (-.141, .093, .398), (-.103, .148, .348), (-.048, .18, .24), (0, .196, .056)],
         (1, 0, 0), .025, cream)


def crane():
    for i in (-1, 1):
        for j in (-1, 1):
            box("台基石", .17 * i, .178 * j, .106, .339, .353, .208, stone, .024)
        box("座木", 0, .157 * i, .274, .631, .146, .136, cedar, .011)
        for x in (-.214, .214):
            box("铁护角", x, i * .161, .277, .084, .161, .152, slate, .008)
            rod("螺栓", (x, .204 * i, .286), (x, .252 * i, .286), .021, gold)
    box("主柱", 0, 0, 1.055, .203, .254, 1.621, cedar, .018)
    with frame(.427, 0, 1.773, ry=-.221):
        box("吊臂", 0, 0, 0, 1.538, .172, .183, wood, .016)
        for x in (-.554, .573):
            box("铁套", x, 0, 0, .082, .202, .213, slate, .006)
    with frame(.389, 0, 1.461, ry=-.766):
        box("斜撑", 0, 0, 0, .918, .127, .133, cedar, .009)
    for x, z, size in ((-.047, .683, .191), (1.131, 1.929, .136)):
        with frame(x, 0, z, rx=pi / 2):
            pole("绞盘轴", 0, 0, -.289, .289, size * .47, gold)
            for s in (-1, 1):
                pole("滑轮", 0, 0, s * .199 - .027, s * .199 + .027, size, slate, 16)
                ring("铜箍", 0, 0, s * .226, size * .784, .014, wood, 16)
    rod("钢索", (-.204, 0, .72), (-.166, 0, 1.79), .019, walnut)
    rod("钢索", (-.166, 0, 1.79), (1.142, 0, 2.039), .019, walnut)
    rod("垂索", (1.211, 0, 1.948), (1.211, 0, 1.281), .019, walnut)
    pole("吊锤", 1.211, 0, 1.232, 1.34, .061, gold)
    rope("吊钩", [(1.211, 0, 1.241), (1.211, 0, 1.167), (1.262, 0, 1.099),
                (1.229, 0, 1.047), (1.161, 0, 1.061), (1.142, 0, 1.102)], (0, 1, 0), .021, slate)
    for sign in (-1, 1):
        rod("吊带", (1.198, 0, 1.079), (1.197 + sign * .182, 0, .943), .015, cedar)
    with frame(1.195, 0, .593, turn=.171, scale=.841):
        cargo_box()


def pier():
    for sign in (-1, 1):
        box("栈桥龙骨", .582 * sign, .133, .299, .146, 5.651, .227, walnut, .009)
    for plank in range(26):
        y = 2.86 - plank * .215
        width = 2.558 if plank > 20 else 1.684
        tone = (wood, "db9955", "c57e3f", "d68a48", "c57e3f")[plank % 5]
        box("栈板", 0, y, .395, width, .212, .116, tone, .011)
        for sign in (-1, 1):
            pole("钉帽", sign * .591, y, .452, .461, .017, walnut, 6)
    for sign in (-1, 1):
        for post in range(6):
            y = 2.46 - .981 * post
            x = (.756 if post != 5 else 1.146) * sign
            pole("木桩", x, y, -.122, .76, .104, cedar, 10)
            pole("铁脚", x, y, -.109, .111, .113, slate, 10)
            pole("桩帽", x, y, .746, .796, .114, wood, 10)
            for z in (.579, .634):
                ring("绳圈", x, y, z, .11, .026, cream, 10, 5)
            if post < 3:
                span = [(x, y - i * .122625, .61 - .178 * sin(i * pi / 8)) for i in range(9)]
                rope("栏绳", span, (1, 0, 0), .023, cream)
            if post in (2, 5):
                pole("铁灯杆", x, y, .766, 1.419, .039, slate)
                rope("灯臂", [(x, y - .146 + .146 * cos(a * pi / 8), 1.404 + .141 * sin(a * pi / 8))
                            for a in range(9)], (1, 0, 0), .029, slate)
                lamp(x, y - .292, 1.245, size=1.547, wall=False)
                ring("柱脚铜环", x, y, .846, .042, .016, gold, 10)
    with frame(-.72, -2.059, .456, scale=.706):
        barrel()
    with frame(-.337, -1.579, .454, turn=.146, scale=.763):
        cargo_box()
    for j in range(3):
        box("下水梯", .336, -2.625 - j * .108, .391 - j * .123, .741, .13, .077, wood, .009)
    for sign in (-1, 1):
        with frame(.336 + sign * .372, -2.714, .284, rx=.78):
            box("梯梁", 0, 0, 0, .071, .65, .119, cedar, .011)


def cargo_stack():
    for x, y, z, angle, size in ((-.236, 0, 0, 0, 1), (.255, .048, 0, -.127, 1), (-.083, -.016, .431, .228, .88)):
        with frame(x, y, z, angle, size):
            cargo_box()


def boat_hull(tender=False):
    # 椭圆肋骨向艏部逐渐收尖。小艇内舷折回到舱底，敞口内也能看见木板。
    ribs = [(-1.267, .127), (-1.224, .258), (-1.098, .372), (-.879, .462), (-.626, .507),
            (-.29, .538), (.023, .543), (.341, .522), (.658, .449), (.925, .324),
            (1.168, .178), (1.319, .012)]
    contour = [(x, -w) for x, w in ribs] + ribs[::-1]

    def course(label, rows, tint, closed=False):
        loops = [[(x * a, w * b, z + rise * (.046 * x * x + .021 * x)) for x, w in contour]
                 for a, b, z, rise in rows]
        return loft(label, loops, tint, True, closed=closed)

    course("水线", [(.761, .626, -.117, 0), (.853, .804, .012, .11), (.88, .847, .088, .28)], teal if tender else ink)
    course("船底", [(.872, .846, .081, .257), (.917, .896, .174, .43)], cream if tender else teal)
    course("描线", [(.916, .895, .168, .41), (.929, .911, .201, .57)], stone if tender else cream)
    hull = [(.926, .91, .199, .532), (.988, .989, .361, .961)]
    rim = [(.986, .982, .349, .929), (1, 1, .422, .98), (.998, .997, .444, 1),
           (.942, .892, .444, 1)]
    if tender:
        # 小艇敞口，舷侧回折封边。甲板顺着肋骨收尖，不穿出船尾。
        course("干舷", hull + [(.914, .876, .364, .966), (.855, .815, .199, .531)], cream, True)
        course("防撞木", rim + [(.909, .858, .349, .944)], cedar, True)
        course("舱底", [(.852, .814, .224, .429), (.87, .839, .245, .216)], walnut)
        for i, (stern, bow) in enumerate(((1.02, .983), (.998, .872), (.925, .762), (.795, .549), (.472, .285))):
            for y in ((-.091 * i, .091 * i) if i else (0,)):
                box("铺舱板", (bow - stern) / 2, y, .251, stern + bow, .084, .029, wood)
        return
    course("干舷", hull, teal)
    course("防撞木", rim + [(.905, .849, .424, 1)], ivory)
    course("甲板", [(.942, .907, .411, .963), (.944, .908, .437, 1)], wood)
    for s in (-1, 1):
        path = []
        for i, (x, w) in enumerate(ribs):
            h = .591 + .046 * x * x + .021 * x
            u, v = .982 * x, .942 * w * s
            path.append((u, v, h))
            if i % 2 == 0 or i == len(ribs) - 1:
                pole("船栏柱", u, v, h - .174, h, .017, gold, 8)
        rope("黄铜栏杆", path, (0, 0, 1), .021, gold)


def lifering(x, y, z):
    for i in range(8):
        path = []
        for j in range(4):
            a = (i + j / 3) * pi / 4
            path.append((x + .126 * cos(a), y, z + .126 * sin(a)))
        rope("救生圈", path, (0, 1, 0), .037, ivory if i % 2 == 0 else red, 8)


def ferry():
    boat_hull()
    box("邮船舱", -.133, 0, .758, 1.279, .786, .635, cream, .072)
    box("舱底镶木", -.133, 0, .508, 1.306, .813, .082, cedar, .024)
    box("舱顶", -.133, 0, 1.083, 1.507, .948, .133, red, .047)
    for i in range(-3, 4):
        box("压顶板", -.133 + .194 * i, 0, 1.146, .187, .877, .022, "e45837", .008)
    for s in (-1, 1):
        with frame(-.133, turn=pi if s < 0 else 0):
            for i in range(-1, 2):
                x = i * .382
                box("窗框", x, -.394, .812, .313, .037, .347, cedar, .035)
                box("舱窗", x, -.412, .812, .272, .029, .298, pane, .033)
                box("窗台", x, -.437, .653, .297, .045, .03, gold, .006)
        for x in (-.662, .647):
            lifering(x, .498 * s, .392)
        with frame(-.133, turn=s * pi / 2):
            for x in (-.169, .169):
                box("舷窗木框", x, -.644, .816, .256, .031, .346, cedar, .028)
                box("舷窗玻璃", x, -.661, .816, .209, .021, .296, pane, .024)
    lathe("烟囱", -.464, .041, [(1.147, .126), (1.178, .142), (1.384, .111),
                               (1.415, .136), (1.461, .136), (1.472, .115)], ink, 16)
    pole("烟囱漆带", -.464, .041, 1.269, 1.322, .136, gold, 16)
    pole("汽笛座", -.153, .052, 1.139, 1.282, .037, cedar)
    with frame(-.194, .052, 1.274, ry=pi / 2):
        lathe("铜汽笛", 0, 0, [(0, .03), (.111, .032), (.194, .077), (.209, .086)], gold)
    pole("信号杆", .378, 0, 1.112, 2.004, .024, slate)
    oval("铜球", .378, 0, 2.006, .046, .046, .046, gold)
    box("邮旗", .177, 0, 1.838, .407, .034, .237, teal, .011)
    for side in (0, pi):
        with frame(.177, 0, 1.838, turn=side, scale=1.235):
            with frame(0, -.027):
                envelope()


def dinghy():
    boat_hull(True)
    for x, span in ((-.689, .849), (-.011, .969), (.661, .744)):
        box("座板", x, 0, .397, .162, span, .059, wood, .012)
        for side in (-1, 1):
            box("座脚", x, side * span * .342, .309, .117, .051, .131, cedar)
    for s in (-1, 1):
        with frame(-.037, 0, .519 + .043 * s, turn=.248 * s):
            rod("木桨", (-.983, 0, 0), (.588, 0, 0), .033, "f3b762", 9)
            with frame(rx=-pi / 2):
                plate("桨面", [(.528, .026), (.658, .086), (.941, .092), (.993, .061), (.997, -.062),
                            (.941, -.092), (.657, -.085), (.528, -.023)], 0, .043, wood, .009)
            rod("桨柄", (-.982, 0, 0), (-.819, 0, 0), .041, cedar)
    with frame(1.291, 0, .352, rx=pi / 2):
        ring("艏环", 0, 0, 0, .102, .022, gold, 12)


def buoy():
    lathe("红漆浮体", 0, 0, [(-.106, .228), (-.009, .292), (.031, .303), (.139, .273)], red, 20)
    lathe("白漆条", 0, 0, [(.131, .274), (.234, .216)], ivory, 20)
    lathe("浮标盖", 0, 0, [(.228, .22), (.302, .171), (.34, .168)], red, 20)
    pole("海灯", 0, 0, .344, .611, .062, light)
    ring("灯座", 0, 0, .385, .079, .016, gold, 12)
    for k in range(3):
        with frame(turn=k * 2 * pi / 3):
            rod("灯笼立架", (.143, 0, .314), (.085, 0, .678), .017, red)
            oval("锁钉", .135, 0, .335, .027, .027, .026, gold, 6, 3)
    lathe("灯帽", 0, 0, [(.603, .116), (.656, .092), (.685, .042)], red)
    with frame(0, 0, .743, rx=pi / 2):
        ring("提环", 0, 0, 0, .084, .023, gold, 16)


def foreshore():
    """沿海成片出现的潮石，仅保留贴近海面的湿痕、星形和几颗浅色藤壶。"""
    granite = material("shoreGranite", "858f92")
    dry = material("shoreSandstone", "cdac87")
    wet = material("shoreWet", "506e72")
    shell = material("shorePearl", "ffebbc")
    rocks = [
        (-.26, .09, .69, .58, .45, granite),
        (.42, .17, .46, .37, .38, granite),
        (.14, -.33, .245, .405, .25, dry),
        (-.68, -.23, .18, .31, .22, dry),
        (.76, -.18, .16, .28, .23, dry),
    ]
    for k, (x, y, h, w, depth, tint) in enumerate(rocks):
        n = 9 if k < 2 else 7
        loops = []
        for j, (z, r) in enumerate(((-.161, .836), (.062, 1), (h * .615, .903), (h, .426))):
            ring_points = []
            for i in range(n):
                a = (i + k * .313) * 2 * pi / n
                d = r * (1 + .132 * sin(i * 2.783 + k * 1.09))
                u = x + (d * cos(a) - .054 * j) * w
                v = y + (d * sin(a) + .023 * j) * depth
                ring_points.append((u, v, .047 + z * (1 + .099 * cos(a + k * 2.231))))
            loops.append(ring_points)
        rock = loft("潮石", loops, tint, True)
        rock.data.materials.append(wet)
        for face in rock.data.polygons[:n]:
            face.material_index = 1
    for k in range(9):
        a = 2 * pi * k / 9
        r = .083 + .031 * sin(k * 4.37)
        oval("碎砾", .91 * cos(a), .39 * sin(a), .031, r, r * .72, r * .593, dry, 5, 3)
    for i in range(4):
        oval("藤壶", -.431 + .056 * i, -.314, .256 - .047 * cos(4 * i), .035, .041, .042, shell, 5, 3)
    with frame(.104, -.376, .303, turn=.291, rx=.24):
        points = [(r * cos(i * pi / 5), r * sin(i * pi / 5)) for i in range(10)
                  for r in (.182 if i % 2 else .075,)]
        loft("海星", [[(x * scale, y * scale, z) for x, y in points]
                      for scale, z in ((1, -.031), (1, .016), (.421, .057))], "f4623d", True)
        oval("星点", 0, 0, .057, .022, .022, .014, shell, 5, 3)


# 只有选中的源件会加入当前 Blender 场景。可单独导出钟针、风轮等动画部件。
makers = {
    "quay_post": post, "quay_hand": clock_hand,
    "quay_inn": lambda: shopfront("inn"), "quay_bakery": lambda: shopfront("bakery"),
    "quay_shop": lambda: shopfront("shop"), "quay_cottage": lambda: shopfront("cottage"),
    "quay_headland": headland, "quay_windhouse": windhouse,
    "quay_rotor": rotor, "quay_terrace": terrace,
    "quay_stall": stall, "quay_fish": lambda: stall(True), "quay_bunting": bunting,
    "quay_foreshore": foreshore, "quay_pier": pier, "quay_crane": crane,
    "quay_rope": bollard, "quay_barrel": barrel, "quay_crates": cargo_stack,
    "quay_ferry": ferry, "quay_dinghy": dinghy, "quay_buoy": buoy,
}
makers[ASSET_KIND]()
