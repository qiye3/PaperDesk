"""风车湾与岛上经营摆件。运行 harbor_export.py -- <输出目录> valley。"""

from math import atan2, cos, pi, sin, tau
from pathlib import Path
import sys

import bpy

folder = str(Path(__file__).resolve().parent)
if folder not in sys.path:
    sys.path.insert(0, folder)
from valley_kit import Kit

ASSETS = (
    'valley_home', 'valley_mill', 'valley_sails', 'valley_barn', 'valley_hay', 'valley_lift',
    'valley_tulips', 'valley_tulip', 'valley_poplar', 'valley_orchard', 'valley_spruce',
    'valley_shrub', 'valley_reeds', 'valley_daisy', 'valley_clover', 'valley_stone',
    'valley_paver', 'valley_hurdle', 'valley_ear',
    'valley_grist', 'valley_fan', 'valley_wheel', 'valley_pinion',
    'valley_coop', 'valley_hen', 'valley_glass', 'valley_beacon', 'valley_lamp',
    'valley_path', 'valley_post', 'valley_rail', 'valley_soil', 'valley_seedlings',
    'valley_carrot', 'valley_tops', 'valley_wheat', 'valley_bloom', 'valley_bud',
)

kit = Kit()


def dome(z, radius, rise, paint, seam, divisions=12):
    """穹顶的铜皮包缝与塔身分件，雪帽贴合拱面。"""
    def profile(t, padding=0):
        return radius * (cos(t) + padding), z + rise*sin(t)
    meridian = [profile(i*1.51/8) for i in range(9)]
    kit.lathe(0, 0, meridian, paint, 24, "穹顶")
    kit.lathe(0, 0, [(radius*.98, z-.049), (radius*1.036, z-.026),
                     (radius*1.033, z+.062), (radius, z+.079)], seam, 24, "穹顶外沿")
    for i in range(divisions):
        with kit.local(yaw=tau*i/divisions):
            for (a, h), (b, k) in zip(meridian, meridian[1:]):
                kit.wire((0, -a, h), (0, -b, k), .016*radius, seam, 5, "铜皮压缝")
    kit.lathe(0, 0, [profile(i*1.51/8, .061) for i in range(4, 9)], "snow", 16, "顶雪")
    with kit.local(z=z+rise, size=radius):
        kit.lathe(0, 0, [(.18, -.031), (.179, .032), (.072, .111), (.056, .257)], "gold", 12, "铜饰")
        kit.oval(0, 0, .308, .119, .119, .147, "gold", 12, 6, "顶珠")


def sails(small=False):
    # 模型原点与转轴重合。帆面保留细小弧度，正反面均有独立的包边。
    for i in range(4):
        with kit.local(roll=pi/4 + i*pi/2):
            kit.box(0, 0, 1.495, .117, .115, 3.019, "timber", .017, "主帆桁")
            kit.box(0, 0, .469, .158, .149, .109, "gold", .014)
            start, end = .544, 2.937
            for side in (-1, 1):
                kit.beam((side*.197, 0, start), (side*.429, 0, end), .041, .075, "cedar", .007, "帆框")
            for z, width in ((start, .442), (end, .898)):
                kit.box(0, 0, z, width, .079, .055, "cedar", .008)
            offsets = [start, .957, 1.363, 1.767, 2.16, 2.379, 2.511, 2.663, 2.797, end]
            for j, (a, b) in enumerate(zip(offsets, offsets[1:])):
                fill = "coral" if not small and j in (5, 7) else ("ivory" if j % 2 else "cream")
                rings = []
                for h in (a-.004, b+.004):
                    w = .197 + .232*(h-start)/(end-start)
                    rings.append([(u*w, v, h) for u, v in (
                        (-1, -.017), (-.48, -.044), (0, -.053), (.48, -.044), (1, -.017),
                        (1, .021), (.48, -.008), (0, -.016), (-.48, -.008), (-1, .021))])
                kit.loft("帆布", rings, fill, False)
                if j in (1, 2, 3):
                    kit.box(0, .031, a, 2*(.197+.232*(a-start)/(end-start)), .044, .041, "oak")
    with kit.local(pitch=pi/2):
        kit.lathe(0, 0, [(.248, -.17), (.301, -.13), (.301, .125), (.252, .195)], "timber", 20, "轴套")
        kit.lathe(0, 0, [(.229, .176), (.241, .219), (.172, .25), (.125, .285)], "gold", 18)
        kit.oval(0, 0, .27, .14, .14, .096, "oak", 10, 4, "销帽")


def mill():
    kit.lathe(0, 0, [(1.836, -.032), (1.885, .053), (1.549, .201), (1.273, .321),
                     (1.007, .428)], "leafLight", 28, "风车草堤")
    kit.lathe(0, 0, [(1.819, .116), (1.571, .226), (1.275, .395), (1.072, .46)], "snow", 24, "堤雪")
    kit.lathe(0, 0, [(1.147, .359), (1.145, .633), (1.039, 1.667), (1.016, 1.732),
                     (.772, 3.953)], "plaster", 36, "磨坊石灰墙")
    for i in range(20):
        with kit.local(yaw=(i+.5)*tau/20):
            kit.box(0, -1.131, .521, .351, .101, .191, "stone" if i%3 else "cement", .018, "基石")
    for i in range(4):
        with kit.local(yaw=i*pi/2):
            if i % 2 == 0:
                kit.entrance(0, -1.119, .485, .516, .916)
            else:
                kit.window(0, -1.103, 1.021, .314, .429, True)
            kit.window(0, -.956, 2.641, .278, .503, True)
            kit.window(0, -.863, 3.368, .167, .261, True)

    kit.lathe(0, 0, [(1.481, 1.571), (1.503, 1.603), (1.495, 1.701), (1.434, 1.753)], "cedar", 32, "木廊")
    kit.ring(0, 0, 1.613, 1.499, .024, .043, "timber", 32)
    kit.ring(0, 0, 2.193, 1.431, .083, .074, "oak", 32)
    kit.ring(0, 0, 1.943, 1.435, .047, .046, "cedar", 32)
    kit.ring(0, 0, 2.233, 1.431, .073, .035, "snow", 32)
    for i in range(16):
        with kit.local(yaw=(i+.5)*tau/16):
            kit.box(0, -1.432, 1.966, .064, .064, .458, "timber", .01, "栏柱")
            if i % 2 == 0:
                kit.beam((0, -1.043, 1.275), (0, -1.361, 1.651), .135, .123, "timber", .012, "斜撑")
            kit.oval(0, -1.499, 1.677, .027, .022, .027, "gold", 5, 3, "铜钉")
    for step in range(4):
        kit.box(0, -1.282-.201*step, .221-.049*step, .831+.046*step, .251,
                .471-.103*step, "stone" if step%2 else "sand", .024, "石阶")
    for side in (-1, 1):
        kit.flowerbed(.904*side, -1.071, .369, .413, .382, 6, "petal" if side==1 else "ivory")
        for j in range(3):
            with kit.local((1.064+j*.139)*side, -.851+j*.24, .219, size=.851+j*.147):
                tulip()
    dome(3.909, .951, .927, "pine", "verdigris")
    kit.wire((0, -.641, 4.205), (0, -1.763, 4.205), .147, "timber", 14, "转轴")
    kit.wire((0, -.872, 4.205), (0, -1.014, 4.205), .216, "gold", 14, "轴承")


def roof_segment(a, b, y, depth, tiles, rows, paints, clay=False):
    """瓦面沿坡向逐排压搭，正面和背面的檐板共用同一条屋面折线。"""
    dx, dz = b[0]-a[0], b[1]-a[1]
    slope = atan2(-dz, abs(dx))
    span = (dx*dx + dz*dz)**.5
    side = 1 if dx > 0 else -1
    with kit.local(a[0], y, a[1], roll=slope*side):
        kit.box(side*span/2, 0, -.017, span+.03, depth, .058, paints[0], name="屋面")
        for row in range(rows):
            length = span/rows
            x = side*(row+.5)*length
            for col in range(tiles):
                color = kit.rng.choice(paints)
                w = depth / tiles
                with kit.local(x, (col+.5)*w-depth*.5, .021):
                    if clay:
                        rings = []
                        for sign in (-1, 1):
                            rise = .014*sign*side
                            rings.append([(sign*(length+.021)/2, u*w, v*w+rise) for u, v in (
                                (-.5, -.094), (.5, -.094), (.49, .049), (.278, .239), (0, .287), (-.292, .218), (-.5, .051))])
                        kit.loft("筒瓦", rings, color, False)
                    else:
                        kit.box(0, 0, 0, length+.018, w*.928, .051, color, name="木瓦")
        kit.box(side*span*.493, 0, .097, span*1.006, depth*.978, .051, "snow", .014, "屋面积雪")
        for end in (-1, 1):
            kit.box(side*span*.5, end*depth*.5, .011, span+.031, .075, .118, "cream", .013, "山墙包边")


def gable(house):
    shade = "mintShade" if house else "barnShade"
    slats = ("mint", "mintLight") if house else ("barn", "barnLight")
    paint = ("terra", "tile", "clay") if house else ("timber", "cedar", "timber")
    edge = [(0, 1.99), (1.124, 1.057)] if house else [(0, 1.971), (.594, 1.698), (1.144, 1.01)]
    eave = 1.128 if house else 1.16
    face = [(-1, 0), (1, 0), (1, eave)] + list(reversed(edge[:-1]))
    face += [(-x, z) for x, z in edge[1:-1]] + [(-1, eave)]
    kit.slab(face, 0, 1.691, shade, name="木构山墙")
    kit.box(0, 0, .074, 2.045, 1.747, .142, "cement", .016, "基座")
    for side in (-1, 1):
        with kit.local(yaw=pi/2*side):
            for i in range(-5, 6):
                kit.box(.144*i, -.999, .594, .137, .037, .91, slats[(i+1)%2])
            kit.window(-.369, -1.031, .626, .312, .39)
            kit.window(.369, -1.031, .626, .312, .39)
            kit.box(0, -1.043, 1.022, 1.906, .08, .103, "cream", .011)
            for end in (-1, 1):
                kit.box(.813*end, -1.01, .612, .079, .08, .982, "cream", .008)
        for k, (a, b) in enumerate(zip(edge, edge[1:])):
            roof_segment((side*a[0], a[1]), (side*b[0], b[1]), 0, 1.949, 10 if house else 9,
                         6 if house else 3+k, paint, house)
    kit.wire((0, -1.004, edge[0][1]), (0, 1.004, edge[0][1]), .074, paint[1], 12, "正脊")
    for side in (0, pi):
        with kit.local(yaw=side):
            for i in range(-7, 8):
                x = i*.13
                top = 1.976-abs(x)*.826 if house else min(1.973-.46*abs(x), 2.424-1.251*abs(x))
                kit.box(x, -.854, (top+.119)/2, .123, .052, top-.119, slats[i%2])
            for i in range(-4, 5):
                kit.box(i*.225, -.873, .084, .221, .065, .143, "stone" if i%2 else "sand", .009, "基石")
            if house:
                cottage_front()
            else:
                barn_front()
    if house:
        chimney()
        with kit.local(-.715, -1.252):
            kit.lathe(0, 0, [(.098, 0), (.126, .201), (.149, .205), (.148, .244)], "tile", 10, "陶盆")
            kit.flowerbed(0, 0, .23, .149, .144, 4, "petal")
    else:
        kit.lantern(-.767, -1.027, .697, .622)
        kit.beam((-.767, -.887, 1.011), (-.767, -1.058, 1.011), .041, .051, "timber")
        kit.flowerbed(-.832, -1.041, .002, .178, .123, 3, "ivory")


def chimney():
    with kit.local(.561, .239):
        kit.box(0, 0, 1.719, .232, .269, .699, "cream", .011, "烟囱")
        for row in range(5):
            for side in (-1, 1):
                with kit.local(yaw=(row % 2)*pi/2):
                    kit.box(side*.062, 0, 1.711+row*.082, .117, .27, .078,
                            "terra" if side==1 else "tile", .004, "烟囱砖")
        kit.box(0, 0, 2.094, .313, .342, .083, "sand", .012)
        kit.box(0, 0, 2.132, .198, .228, .016, "ink")


def cottage_front():
    # 台阶形荷兰钟形山墙沿手绘弧线描边，线槽位于瓦面前方。
    edge = [(0, 2.158), (.126, 2.122), (.188, 2.061), (.207, 1.957), (.232, 1.827),
            (.293, 1.735), (.379, 1.695), (.467, 1.688), (.491, 1.576), (.564, 1.458),
            (.653, 1.406), (.747, 1.39), (.769, 1.29), (.841, 1.214), (.97, 1.177), (1.055, 1.162)]
    outline = [(-1.055, 1.003), (1.055, 1.003)] + list(reversed(edge)) + [(-x, z) for x, z in edge[1:]]
    kit.slab(outline, -1.001, .105, "mint", .008, "卷草山墙")
    kit.box(0, -1.009, 1.054, 2.188, .155, .097, "cream", .018)
    trim = [(-x, z) for x, z in reversed(edge[1:])] + edge
    sections = []
    for i, (x, z) in enumerate(trim):
        x0, z0 = trim[max(0, i-1)]
        x1, z1 = trim[min(i+1, len(trim)-1)]
        a = atan2(z1-z0, x1-x0)
        sections.append([(x-.062*sin(a)*sin(tau*j/8), -1.067+.058*cos(tau*j/8),
                          z+.062*cos(a)*sin(tau*j/8)) for j in range(8)])
    kit.loft("象牙白山墙线", sections, "cream")
    for side in (-1, 1):
        kit.window(side*.637, -.899, .636, .308, .369)
        kit.box(side*.637, -.987, .274, .516, .172, .121, "oak", .012, "花箱")
        kit.flowerbed(side*.637, -1.008, .32, .199, .106, 4, "petal")
    kit.window(0, -1.057, 1.473, .333, .395)
    kit.entrance(0, -.891, .125, .421, .829)
    kit.box(0, -1.012, .094, .754, .252, .134, "stone", .012)
    kit.box(0, -1.197, .048, .689, .176, .09, "sand", .012)
    kit.oval(0, -1.077, 1.931, .045, .046, .058, "gold")


def barn_front():
    kit.box(0, -.905, .531, 1.116, .082, 1.079, "beam")
    for side in (-1, 1):
        kit.box(.269*side, -.954, .54, .512, .057, 1.033, "barn")
        for x in (.023, .534):
            kit.box(x*side, -.993, .548, .062, .062, 1.093, "cream", .008)
        for direction in (-1, 1):
            kit.beam((.041*side, -1.006, .54+direction*.441), (.519*side, -1.006, .54-direction*.441),
                     .057, .043, "cream", .005, "谷仓斜撑")
        kit.oval(side*.089, -1.047, .538, .029, .027, .031, "gold")
    kit.box(0, -.984, 1.126, 1.263, .125, .092, "cream", .012)
    kit.box(0, -.993, .05, 1.147, .078, .072, "cream", .009)
    kit.window(0, -.887, 1.473, .274, .296)



def home():
    gable(True)


def barn():
    gable(False)


def tulip():
    kit.pole(0, 0, .227, .018, .454, "leafDark", 5, "花茎")
    for side in (-1, 1):
        kit.leaf(0, 0, .015, .403, .084, (side+1)*pi*.5+.166, 1.038, "leafLight" if side<0 else "leaf")
    rings = []
    for z, radius, curl in ((.384, .046, 0), (.421, .112, 0), (.518, .125, .023), (.603, .096, .059),
                            (.597, .071, .057), (.538, .079, .02)):
        rings.append([(radius*cos(tau*i/9), radius*sin(tau*i/9), z-curl*(i % 3 == 0)) for i in range(9)])
    kit.loft("杯形郁金香", rings, "petal")


def tulips():
    kit.box(0, 0, .081, 1.163, .621, .15, "soil")
    for side in (-1, 1):
        kit.box(0, side*.311, .091, 1.214, .061, .178, "cedar", .013)
        kit.box(side*.578, 0, .091, .051, .607, .181, "oak", .011)
        for col in range(-2, 3):
            with kit.local(col*.221, side*.128, .146, kit.rng.uniform(-.5, .5), kit.rng.uniform(.667, .791)):
                tulip()


def hay():
    for i, (x, z) in enumerate(((-.399, .393), (.399, .393), (0, 1.073))):
        with kit.local(x, 0, z, pitch=pi/2, roll=.093*i):
            kit.lathe(0, 0, [(.336, -.486), (.397, -.423), (.394, .415), (.361, .482)], "straw", 14, "草捆")
            for side in (-1, 1):
                kit.lathe(0, 0, [(.411, side*.268-.023), (.411, side*.268+.023)], "timber", 12, "捆草绳")
                spiral = []
                faces = []
                for j in range(43):
                    a = tau*j/12
                    radius = .042 + .301*j/42
                    for sign in (-1, 1):
                        r = radius + .024*sign
                        spiral.append((r*cos(a), side*r*sin(a), side*(.489+.007*sign)))
                    if j:
                        k = j*2
                        faces.append((k-2, k-1, k+1, k))
                kit.mesh("草卷螺纹", spiral, faces, "sheaf")
            for j in range(10):
                a = j*tau/10
                kit.wire((.391*cos(a), .391*sin(a), -.401), (.391*cos(a+.139), .391*sin(a+.139), .431),
                         .011, "wheat" if j%3 else "husk", 4, "麦秆")
    kit.oval(0, 0, 1.435, .304, .446, .079, "snow")


def lift():
    def surface(x):
        return .677 - .037*x*x

    for board in range(-9, 10):
        x = board*.231
        with kit.local(x, 0, surface(x), roll=.074*x):
            kit.box(0, 0, 0, .225, 1.176, .121, "oak" if board%3 else "cedar", .013, "栎木桥板")
    for side in (-1, 1):
        for course in range(3):
            for half in (-1, 1):
                kit.box(side*1.761, half*.347, .092+.177*course, .691, .684, .178,
                        "stone" if (course+half+side)%3 else "cement", .021, "桥台")
        kit.box(side*1.113, 0, 2.253, .149, 1.397, .146, "blue", .012, "横担")
        kit.box(side*.109, 0, 2.657, .128, 1.348, .102, "blue", .011, "平衡梁")
        for bank in (-1, 1):
            y = bank*.599
            for i in range(4):
                x, u = side*.54*i, side*.54*(i+1)
                for rise, width, depth, mat in ((-.012, .192, .103, "timber"), (.248, .053, .052, "blue"),
                                                (.466, .071, .089, "cream"), (.508, .019, .076, "snow")):
                    kit.beam((x, y, surface(x)+rise), (u, y, surface(u)+rise), width, depth, mat,
                             .009 if rise==.466 else 0, "桥栏")
                kit.box(u, y, surface(u)+.247, .071, .088, .547, "cream", .009)
            kit.box(side*1.113, y, 1.302, .158, .153, 2.461, "cream", .012, "桥柱")
            kit.box(side*1.113, y, .519, .223, .216, 1.046, "blue", .019, "抱柱")
            kit.box(side*1.113, y, 1.127, .212, .191, .081, "slate")
            kit.beam((side*.043, y, 2.664), (side*2.046, y, 2.229), .154, .148, "cream", .021, "吊臂")
            kit.beam((side*1.116, y, 1.675), (side*1.718, y, 2.284), .077, .071, "blue")
            kit.wire((side*.159, y, 2.656), (side*.159, y, .703), .017, "beam")
            kit.wire((side*1.938, y, 2.245), (side*2.069, y, 1.021), .016, "beam")
            for x in (.181, 1.114, 1.933):
                kit.oval(side*x, y+bank*.081, 2.673-.217*x, .067, .045, .067, "gold", 7, 4, "铆栓")
            kit.oval(side*2.159, y, 1.073, .073, .073, .079, "cream")
    for side in (-1, 1):
        kit.box(0, side*.599, .909, .079, .093, .578, "cream", .008)


def grist():
    """可磨面的红顶小风车。齿轮和叶片单独建模并保留轮心原点。"""
    kit.lathe(0, 0, [(.591, 0), (.608, .055), (.607, .151), (.537, .201)], "stone", 18, "磨坊台基")
    kit.lathe(0, 0, [(.513, .123), (.498, .416), (.366, 1.459), (.357, 1.571)], "plaster", 20, "粉墙")
    kit.ring(0, 0, .189, .513, .034, .061, "sand")
    kit.ring(0, 0, 1.449, .382, .086, .079, "timber")
    with kit.local(0, -.49, .106, size=.657):
        kit.entrance(0, 0, 0, .457, .893)
    for side in (-1, 1):
        with kit.local(yaw=side*pi/2):
            kit.window(0, -.445, .704, .176, .263, True)
    with kit.local(yaw=pi):
        kit.window(0, -.399, 1.053, .178, .268, True)
    with kit.local(z=1.451, size=.521):
        dome(0, 1.013, .963, "coral", "brick", 7)
    kit.wire((0, -.257, 1.635), (0, -.752, 1.635), .074, "beam", 10)
    kit.wire((0, -.431, 1.049), (0, -.499, 1.049), .055, "beam", 8)
    kit.wire((.28, -.267, 1.049), (.28, -.499, 1.049), .054, "timber", 8)
    for side in (-1, 1):
        kit.flowerbed(side*.406, -.333, .134, .149, .143, 3, "ivory")


def fan():
    with kit.local(size=.412):
        sails(True)


def gear(teeth):
    radius = teeth*.014
    mat = "cedar" if teeth == 12 else "gold"
    points = []
    for i in range(teeth):
        for part, size in ((-.41, -.024), (-.204, .016), (.204, .016), (.41, -.024)):
            angle = tau*(i+part)/teeth+pi/2
            points.append(((radius+size)*cos(angle), (radius+size)*sin(angle)))
    kit.slab(points, 0, .046, mat, name="啮合齿轮")
    with kit.local(pitch=pi/2):
        kit.ring(0, 0, .027, radius*.645, .014, .019, "timber", 14)
        kit.lathe(0, 0, [(.048, .015), (.044, .041), (.026, .056)], "beam", 8)
        kit.pole(0, 0, .056, .021, .011, "gold", 7)


def wheel():
    gear(12)


def pinion():
    gear(8)


def beacon():
    # 红白航标采用连续锥度。灯室玻璃、塔身小窗在夜晚分别受光。
    for i in range(5):
        w = .454-i*.047
        z = .125+.415*i
        kit.lathe(0, 0, [(w, z), (w-.047, z+.415)], "plaster" if i%2==0 else "coral", 24, "塔节")
    kit.lathe(0, 0, [(.457, 0), (.477, .028), (.471, .113), (.447, .158)], "stone", 20, "石基")
    with kit.local(0, -.446, .024, size=.637):
        kit.entrance(0, 0, 0, .457, .946)
    kit.window(0, -.343, 1.169, .151, .221, True)
    for side in (-1, 1):
        with kit.local(yaw=side*pi/2):
            kit.window(0, -.327, 1.307, .12, .181, True)
    kit.lathe(0, 0, [(.223, 2.087), (.437, 2.202), (.468, 2.24), (.468, 2.296)], "brick", 22, "灯廊")
    kit.ring(0, 0, 2.527, .429, .038, .041, "ink")
    kit.ring(0, 0, 2.293, .457, .021, .043, "ink")
    for i in range(12):
        a = tau*i/12
        kit.pole(.427*cos(a), .427*sin(a), 2.394, .016, .257, "ink", 6)
    kit.pole(0, 0, 2.501, .257, .438, "glass.lantern", 14, "透镜")
    for i in range(8):
        a = tau*i/8
        kit.pole(.256*cos(a), .256*sin(a), 2.502, .016, .443, "gold", 6)
    kit.ring(0, 0, 2.49, .262, .018, .016, "gold", 16)
    with kit.local(z=2.715, size=.347):
        dome(0, 1, .831, "coral", "brick", 6)


def lamp():
    kit.lathe(0, 0, [(.128, 0), (.131, .044), (.093, .072), (.076, .178), (.058, .23),
                     (.051, .899), (.08, .986), (.164, 1.033)], "timber", 10, "木灯杆")
    for z in (.114, .243, .914):
        kit.pole(0, 0, z, .084, .044, "gold")
    kit.lantern(0, 0, 1.012, 1.086)
    with kit.local(0, 0, 1.547, pitch=pi/2):
        kit.ring(0, 0, 0, .056, .024, .019, "gold", 12)
    kit.lathe(0, 0, [(.194, 1.397), (.061, 1.474)], "snow", 4, "灯罩雪")


def coop():
    with kit.local(-.066, .151):
        for side in (-1, 1):
            for end in (-1, 1):
                kit.box(side*.309, end*.204, .116, .066, .066, .232, "timber", .008)
                kit.beam((side*.31, end*.201, .049), (side*.178, end*.201, .219), .04, .049, "cedar")
        kit.box(0, 0, .226, .829, .566, .073, "cream", .008)
        kit.slab([(-.356, .245), (.356, .245), (.356, .625), (0, .886), (-.356, .625)], 0, .489,
                 "barnShade", name="鸡舍")
        for i in range(-4, 5):
            h = .596-abs(i)*.053
            kit.box(i*.076, -.245, .239+h*.5, .071, .023, h, "barnLight" if i%2 else "barn")
        for side in (-1, 1):
            kit.box(side*.337, -.249, .443, .046, .048, .415, "cream", .005)
            with kit.local(yaw=pi/2*side):
                kit.window(0, -.356, .453, .137, .143)
            roof_segment((0, .896), (.429*side, .582), 0, .623, 5, 3, ("timber", "cedar"), False)
        kit.box(0, -.268, .41, .268, .038, .316, "beam")
        kit.box(0, -.287, .414, .197, .026, .253, "ink")
        for j in (-1, 0, 1):
            kit.box(j*.054, -.307, .438, .016, .013, .174, "cedar")
        kit.box(0, -.285, .566, .316, .057, .047, "cream", .005)
        kit.window(0, -.271, .691, .094, .083)
        for i in range(6):
            kit.box(0, -.311-i*.063, .232-i*.042, .221, .081, .047, "oak", .005, "木梯")
            kit.box(0, -.336-i*.063, .255-i*.042, .216, .026, .019, "cedar")


def hen():
    # 腿脚与鸡冠在俯视角均可见。鸡舍内和库存小像共用原点、造型。
    for side in (-1, 1):
        kit.pole(.057*side, -.002, .062, .014, .113, "husk", 6)
        for i in (-1, 0, 1):
            kit.wire((.057*side, 0, .017), (.057*side+i*.027, -.075+.017*abs(i), .013), .012, "sun", 5)
    kit.oval(0, 0, .206, .147, .164, .146, "cream", 11, 7, "羽身")
    kit.oval(0, -.093, .337, .112, .116, .114, "ivory", 11, 6, "鸡头")
    for side in (-1, 1):
        kit.oval(side*.069, -.182, .354, .016, .015, .019, "eye")
        kit.oval(side*.072, -.195, .361, .005, .005, .006, "ivory", 5, 3)
        with kit.local(side*.117, .015, .203, pitch=.341):
            kit.oval(0, 0, 0, .053, .128, .089, "ivory")
            for j in range(3):
                kit.oval(side*.033, .03+j*.032, -.023, .018, .041, .045, "cream", 6, 3)
        with kit.local(side*.038, .137, .293, pitch=-.627):
            kit.oval(0, 0, 0, .036, .051, .091, "ivory")
    for i in (-1, 0, 1):
        kit.oval(0, -.095+i*.044, .449-.012*abs(i), .027, .04, .054-.016*abs(i), "coral")
    kit.oval(0, -.201, .283, .021, .021, .043, "coral")
    with kit.local(0, -.201, .325, pitch=pi/2):
        kit.lathe(0, 0, [(.038, 0), (.008, .068)], "sun", 7, "鸡喙")


def glass():
    # 压低内侧玻璃背板，向外一侧留出花架的纵深，斜看可见花盆和叶丛。
    kit.box(0, 0, .069, .947, .939, .135, "cement", .012, "育苗室台基")
    kit.box(0, 0, .137, .979, .956, .056, "sand", .008, "门槛")
    kit.slab([(-.404, .147), (.404, .147), (.404, .689), (0, 1.013), (-.404, .689)],
             0, .704, "glass.greenhouse", name="育苗室玻璃")
    for side in (-1, 1):
        kit.box(side*.43, 0, .381, .095, .873, .036, "cedar")
        kit.box(side*.471, 0, .674, .046, .994, .051, "cream", .005)
        with kit.local(yaw=pi/2*side):
            for col in (-1, 0, 1):
                y = -.436
                x = col*.29
                pot(x, y, .401, .068)
        with kit.local(side*.242, 0, .859, roll=side*.628):
            kit.box(0, 0, -.01, .607, .973, .036, "glass.greenhouse", .006, "玻璃斜顶")
            for offset in (-.316, .144):
                kit.box(-side*.078, offset, .013, .309, .014, .008, "ivory")
        for y in (-.459, -.157, .157, .459):
            kit.box(side*.46, y, .414, .041, .043, .571, "cream", .005, "立梃")
            kit.beam((0, y, 1.059), (side*.514, y, .685), .047, .047, "cream", .005, "屋架")
        with kit.local(yaw=pi if side==1 else 0):
            kit.box(0, -.454, .669, .977, .044, .044, "cream", .005)
            kit.box(0, -.452, .851, .037, .039, .391, "cream")
            for end in (-1, 1):
                kit.box(end*.196, -.454, .404, .039, .037, .549, "cream")
                kit.box(end*.333, -.444, .358, .24, .092, .033, "oak")
                pot(end*.331, -.427, .379, .084)
                kit.box(end*.326, -.44, .204, .24, .079, .056, "pine")
                for i in range(3):
                    kit.leaf(end*.326, -.44, .218, .124, .039, tau*i/3, .914, "leafLight")
            kit.arch(0, -.451, .155, .393, .711, .037, "cream", .006)
            kit.arch(0, -.482, .161, .312, .641, .034, "glass")
            kit.box(0, -.506, .296, .296, .041, .288, "pine", .008)
            kit.box(0, -.531, .292, .208, .021, .216, "patina")
            kit.box(0, -.527, .543, .321, .031, .019, "cream")
            kit.box(0, -.527, .611, .026, .031, .351, "cream")
            kit.oval(.107, -.559, .419, .022, .023, .023, "gold")
    kit.box(0, 0, 1.053, .068, 1.036, .056, "cream", .009)
    for side in (-1, 1):
        kit.oval(0, .469*side, 1.107, .048, .047, .053, "gold")
    kit.box(0, -.52, .073, .398, .126, .126, "stone", .012)


def pot(x, y, z, size):
    with kit.local(x, y, z, size=size):
        kit.lathe(0, 0, [(.509, 0), (.661, .862), (.676, .976)], "tile", 7, "小陶盆")
        for j in range(4):
            kit.leaf(0, 0, .91, 1.267, .368, j*2.401, .787+j*.153,
                     "leaf" if j%2 else "leafLight")


def post():
    kit.box(0, 0, .247, .096, .096, .494, "cream", .009, "白栅柱")
    kit.box(0, 0, .476, .111, .11, .035, "sand", .004)
    kit.lathe(0, 0, [(.08, .492), (.053, .528), (.017, .545)], "ivory", 4, "木柱帽", False)
    for side in (-1, 1):
        for z in (.172, .346):
            kit.oval(0, side*.049, z, .014, .013, .014, "gold", 5, 3)


def rail():
    # 半格长的栅片从柱心伸出。由游戏根据相邻格位置拼出单行、转角、三岔和交叉口。
    for z in (.172, .346):
        kit.box(.25, 0, z, .5, .053, .064, "cream", .005)
    kit.box(.292, 0, .213, .061, .072, .423, "ivory", .007)


def hurdle():
    # 西南角谷仓旁的矮围栏。
    for side in (-1, 1):
        kit.box(side*.46, 0, .33, .124, .123, .667, "timber", .015)
        kit.box(side*.46, 0, .667, .125, .125, .035, "oak", .006)
        for z in (.226, .514):
            kit.oval(side*.46, -.071, z, .022, .021, .022, "gold", 5, 3)
    for z in (.226, .514):
        kit.box(0, 0, z, .929, .07, .083, "cedar", .009)


def path():
    kit.box(0, 0, .018, .994, .994, .036, "cement")
    for i in range(4):
        x, y = (i%2-.5)*.49, (i//2-.5)*.49
        kit.box(x, y, .059, .482, .481, .053, "sand" if i in (0, 3) else "stone", .019, "铺路石")


def paver():
    rings = []
    for radius, z in ((.916, 0), (1, .033), (.963, .096), (.822, .12)):
        ring = []
        for i in range(10):
            a = tau*i/10
            r = radius*(1+.079*sin(3*a))
            ring.append((r*cos(a), .848*r*sin(a), z))
        rings.append(ring)
    kit.loft("踏石", rings, "sand")
    kit.oval(-.471, .092, .119, .134, .079, .018, "stone", 6, 3)
    kit.oval(-.261, -.016, .119, .053, .046, .015, "stone", 5, 3)


# 成片播种的母件用封闭的菱形折叶与四棱麦穗，每格一次实例，不按单株建对象。
def blade(x, y, z, angle, length, width, rise, color, name="幼叶"):
    c, s = cos(angle), sin(angle)
    dx, dy = length*c, length*s
    points = [(x, y, z), (x+dx, y+dy, z+rise)]
    for i, j in ((1, 0), (0, .67), (-1, 0), (0, -.25)):
        points.append((x+.572*dx-i*s*width, y+.572*dy+i*c*width, z+rise*.667+j*width))
    faces = []
    for j in range(4):
        a, b = 2+j, 2+(j+1)%4
        faces.extend([(0, b, a), (1, a, b)])
    kit.mesh(name, points, faces, color, True)


def soil():
    kit.box(0, 0, .038, .986, .983, .071, "soil", .016, "种植土")
    for i in range(-2, 3):
        x = i*.191
        rings = [[(x+w, y, z) for w, z in ((-.095,.058), (.096,.058), (.074,.091), (.02,.109), (-.071,.094))]
                 for y in (.478, -.478)]
        kit.loft("垄土", rings, "furrow" if i%2 else "soil")
        kit.oval(x-.014, kit.rng.uniform(-.389,.395), .105, .047, .031, .016, "cement", 4, 2, "泥粒")


def seedlings():
    for i in range(3):
        for j in range(3):
            x, y = (i-1)*.297, (j-1)*.291
            angle = kit.rng.random()*tau
            blade(x, y, 0, angle, .114, .054, .161, "leaf")
            blade(x, y, 0, angle+pi, .103, .041, .093, "leafLight")


def carrot_patch(ripe):
    for i in range(2):
        for j in range(2):
            with kit.local((i-.5)*.422, (j-.5)*.392, 0, kit.rng.random()*tau, kit.rng.uniform(.846, 1)):
                if ripe:
                    kit.lathe(0, 0, [(.084, -.051), (.124, .038), (.116, .106), (.055, .146)],
                              "carrot", 8, "根肩")
                for leaf in range(7):
                    blade(0, 0, .116 if ripe else 0, leaf*2.401, .191-leaf*.021, .056, .221+leaf*.048,
                          ("leaf", "leafDark", "leafLight")[leaf%3], "胡萝卜羽叶")


def carrot():
    carrot_patch(True)


def tops():
    carrot_patch(False)


def ear():
    # z=0..1 的穗形供风场顶点动画使用。贴近地面处的位移为零。
    rings = []
    for z, r, bend in ((0, .069, 0), (.569, .044, -.016), (.696, .076, -.035),
                       (.747, .057, -.022), (.818, .083, -.009), (.863, .062, -.014),
                       (.923, .068, -.017), (1, .008, .027)):
        rings.append([(bend+r*cos(i*pi/2+z*1.75), r*sin(i*pi/2+z*1.75), z) for i in range(4)])
    kit.loft("麦田单穗", rings, "grain")
    blade(-.016, 0, .291, .364, .116, .044, .421, "grain")


def wheat():
    for j in range(4):
        for i in range(3):
            x = (i-1)*.292 + kit.rng.uniform(-.047,.047)
            y = (j-1.5)*.212 + kit.rng.uniform(-.044,.044)
            h = kit.rng.uniform(.473, .648)
            kit.wire((x, y, -.016), (x+.035, y, h+.028), .022, "husk", 3, "秆")
            tint = "wheat" if (i+j)%3 else "sheaf"
            angle = j*3.21+i*2.4
            kit.lathe(x+.035, y, [(.031, h-.136), (.064, h+.044), (.013, h+.172)], tint, 4, "穗")
            blade(x+.029, y, h-.127, angle, .078, .049, .144, "sheaf", "侧小穗")
            blade(x+.033, y, h-.059, angle+pi, .079, .051, .151, tint, "侧小穗")
            blade(x, y, h*.237, angle, .146, .041, .297, "straw", "旗叶")


def sunflower(ripe):
    for i, (x, y, size) in enumerate(((-.241, -.149, .871), (.238, -.134, .738), (.045,.221,1.062))):
        with kit.local(x, y, 0, .514-i*.374, size):
            kit.pole(0, 0, .356, .022, .734, "leafDark", 5, "向日葵花茎")
            for j in range(4):
                blade(0, 0, .19+.085*j, j*2.77, .244, .098, .081, "leaf" if j%2 else "leafLight")
            if ripe:
                with kit.local(z=.736, pitch=1.095):
                    for petal in range(11):
                        blade(0, 0, 0, petal*tau/11, .181, .053, -.014, "sun" if petal%2 else "pollen", "葵瓣")
                    kit.lathe(0, 0, [(.069,-.017), (.099,.031), (.078,.054)], "timber", 8, "花盘")
                    kit.lathe(0, 0, [(.074,.053), (.061,.067), (.024,.079)], "beam", 8, "葵籽")
            else:
                kit.oval(0, 0, .731, .072, .071, .091, "lime", 6, 3, "花苞")


def bloom():
    sunflower(True)


def bud():
    sunflower(False)


def stone():
    rings = []
    for r, lift in ((.856, -.516), (1, .019), (.811, .656), (.418, .903)):
        ring = []
        for i in range(8):
            angle = i*tau/8
            span = r*(1+.127*sin(angle*3+.177))
            ring.append((span*cos(angle)+lift*.162, span*sin(angle), lift+.121*sin(angle*2.179)))
        rings.append(ring)
    kit.loft("河岸卵石", rings, "cement")
    kit.oval(.1, 0, .879, .527, .476, .155, "snow")


def reeds():
    for j in range(11):
        x, y = (j-5)*.113, .194*sin(3.727*j)
        size = kit.rng.uniform(.683, 1.164)
        blade(x, y, -.114, .314+pi*(j%2), .032*j+.043, .107, size,
              "leafLight" if j%3 else "leaf", "芦叶")
        if j % 3 == 1:
            tip = x+.041*j-.072
            kit.wire((x, y, -.073), (tip, y, size+.149), .019, "leaf", 4, "芦茎")
            kit.oval(tip, y, size+.181, .069, .067, .219, "sheaf", 6, 4, "芦穗")


def daisy():
    for i in range(6):
        blade(0, 0, .119, tau*i/6, 1, .366, .163, "ivory", "雏菊花瓣")
    kit.oval(0, 0, .331, .37, .37, .201, "sun", 6, 3, "雏菊花心")


def clover():
    for i in range(3):
        blade(0, 0, 0, tau*i/3, 1.146, .56, .316, "leafLight" if i else "lime", "三叶草")


def trunk(width, height):
    kit.lathe(0, 0, [(width*1.35, 0), (width*1.22, .037), (width, .235),
                     (width*.934, height*.67), (width*.733, height)], "timber", 9, "树干")
    for i in range(5):
        a = i*tau/5
        with kit.local(yaw=a, size=width):
            kit.loft("盘根", [[(x+r*cos(j*tau/5), r*sin(j*tau/5), z) for j in range(5)]
                            for x, r, z in ((1.29, .624, 0), (1.17,.58,.425), (.8,.294,1.45))], "cedar")


def crown(x, y, z, w, h, grade, clusters=7):
    greens = ("treeLeaf.low", "treeLeaf.mid", "treeLeaf.light", "treeLeaf.tip")
    base = kit.rng.uniform(0, tau)
    kit.oval(x, y, z, w, w*.973, h, greens[grade], 8, 4, "层叶冠")
    for i in range(clusters):
        angle = tau*i/clusters + base
        radius = w*.612
        kit.leaf(x+cos(angle)*radius, y+sin(angle)*radius, z+h*.656, w*.963, w*.373,
                 angle, -.878+.154*sin(i*2.41), greens[min(grade+i%2, 3)], "覆叶")
    kit.oval(x, y, z+h*.694, w*.826, w*.778, h*.411, "snow", 6, 3, "树冠积雪")


def shrub():
    for i in range(5):
        angle = 2.401*i
        x, y = .391*cos(angle), .339*sin(angle)
        crown(x, y, .257, .331, .283, i%2, 4)
    crown(0, 0, .479, .391, .331, 2, 5)
    for i in range(5):
        a = 2.411*i
        with kit.local(.511*cos(a), .451*sin(a), .497, a, .143, pitch=.278):
            daisy()


def poplar():
    trunk(.103, 1.268)
    for layer in range(5):
        z = .989+.402*layer
        radius = (.328, .384, .357, .278, .177)[layer]
        for i in range(3):
            a = i*tau/3 + layer*.817
            x = cos(a)*radius*.576
            y = sin(a)*radius*.596
            kit.oval(x, y, z, radius, radius, .429, ("treeLeaf.low", "treeLeaf.mid", "treeLeaf.mid",
                     "treeLeaf.light", "treeLeaf.tip")[layer], 6, 4, "杨树枝群")
            for turn in (-.712, 0, .712):
                alpha = a+turn
                reach = radius*.596
                kit.leaf(x+reach*cos(alpha), y+reach*sin(alpha), z+.262, .441,
                         .142, alpha, -1.235, "treeLeaf.light" if layer>1 else "treeLeaf.mid", "银杨叶")
            if layer in (2, 4):
                kit.oval(x, y, z+.301, radius*.856, radius*.867, .168, "snow", 6, 3)
    crown(0, 0, 2.819, .225, .328, 3, 6)


def orchard():
    trunk(.171, 1.35)
    for i in range(5):
        a = tau*i/5+.416
        kit.wire((0, 0, .521), (.454*cos(a), .454*sin(a), 1.131), .073, "timber", 7, "果树枝")
        crown(.44*cos(a), .44*sin(a), 1.214, .437, .475, 0, 9)
    for i in range(4):
        a = tau*i/4+.132
        crown(.352*cos(a), .352*sin(a), 1.573, .411, .418, 1, 8)
    crown(0, 0, 1.861, .423, .389, 2, 9)
    for i in range(9):
        a = i*2.401-.771
        radius = .899 - (i%3)**2*.056
        x, y, z = radius*cos(a), radius*sin(a), 1.241 + .271*(i%3)
        kit.lathe(x, y, [(.034,z-.107), (.109,z-.078), (.135,z+.012), (.111,z+.101),
                         (.041,z+.114), (.013,z+.092)], "apple", 9, "红苹果")
        kit.wire((x,y,z+.086), (x+.014,y,z+.192), .014, "beam", 5)
        kit.leaf(x, y, z+.128, .124, .049, a+1.551, .248, "leafDark")


def spruce():
    trunk(.126, .934)
    for layer, (width, bottom) in enumerate(((.611,.452), (.517,.813), (.411,1.174), (.302,1.527))):
        mat = ("pine", "verdigris", "treeLeaf.low", "treeLeaf.mid")[layer]
        tip = bottom+.646
        def ring(r, z, drop):
            points = []
            for i in range(16):
                a = tau*i/16 + .491*layer
                radius = r*(1-.226*(i%2))
                points.append((radius*cos(a), radius*sin(a), z-drop*(i%2)))
            return points
        kit.loft("针叶枝轮", [ring(width*.866,bottom,.145), ring(width,bottom+.091,.122),
                           ring(width*.748,bottom+.256,.077), ring(.023,tip,0)], mat)
        # 针叶枝围着主干螺旋错开，从上层枝条底下伸出，打散裙边的直线轮廓。
        for i in range(8):
            angle = i*tau/8 + .491*layer
            radius = width*.417
            tint = ("pine", "pine", "treeLeaf.mid", "treeLeaf.light")[layer]
            root = bottom+.361+.052*cos(i*2.57)
            with kit.local(radius*cos(angle), radius*sin(angle), root, angle):
                length = width*(.702+.071*sin(i*1.411))
                kit.leaf(0, 0, 0, (length**2+.326**2)**.5, width*.276,
                         0, atan2(-.326,length), tint if i%3 else mat, "下垂针叶")
        kit.loft("枝头积雪", [ring(width*.799, bottom+.201,.106), ring(width*.805,bottom+.264,.121),
                           ring(.025, tip+.049,0)], "snow")


# 可从 Blender 直接打开脚本预览主件，批量导出时由 harbor_export 传入 ASSET_KIND。
asset = globals().get("ASSET_KIND", "valley_mill")
if asset not in ASSETS:
    raise ValueError(asset)
globals()[asset.removeprefix("valley_")]()
