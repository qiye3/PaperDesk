"""潮汐岛和珊瑚深湾。由 harbor_export.py 按 ASSET_KIND 独立导出。"""
from math import atan2, cos, sin, sqrt, pi, tau
from random import Random

from ocean_kit import (
    arcblock, blade, box, disc, local, paint, part, pebble, pipe,
    polyline, prism, ring, sweep, wheel,
)

ASSETS = (
    "ocean_cottage", "ocean_moon", "ocean_hut", "ocean_vine", "ocean_bridge",
    "ocean_pool", "ocean_basalt", "ocean_shell", "ocean_pine", "ocean_tree",
    "ocean_hydrangea", "ocean_lupines", "ocean_daisy", "ocean_sprig", "ocean_jelly",
    "ocean_cliff", "ocean_stone", "ocean_paver", "ocean_lamp", "ocean_board",
    "ocean_post", "ocean_rope", "ocean_dome", "ocean_wreck", "ocean_gate",
    "ocean_pillar", "ocean_sponge", "ocean_shelf", "ocean_anemone", "ocean_star",
    "ocean_reef", "ocean_pebbles", "ocean_kelp", "ocean_butterfly", "ocean_tang",
    "ocean_clown", "ocean_yellowtail", "ocean_clowntail", "ocean_turtle",
    "ocean_flipper", "ocean_flipper_far",
)

# 每件导出前 Blender 都从空场景启动，不能复用上一场景的材质句柄。
paint.cache_clear()
rng = Random(ASSET_KIND)
brass = paint("e69643", "ocean.brass")
brass.metallic = .38
gold = "ffce70"
wood = "966343"
dark = "624035"
oak = "d79963"
ivory = "ffedcf"
mint = "558e83"
glass = paint("ffce73", "glass.honey")
snow = paint("eef5ff", "snow.bough")
pearl = paint("ffe8ec", "glass.pearl")
glint = paint("fff9ed", "glow.glint")
petals = [paint("a673cb", "petalBase"), paint("d8a5f6", "petal"), paint("f5c7ff", "petalTip")]
leaves = ["679445", "96bb46", "b7d65b"]
rock_colors = ["9584ae", "baa8bf", "ab9abe", "a9a0bf"]
greenrock = ["447e92", "639fa5", "669398"]
creamstone = ["e8cdbd", "f7dcc8", "dfc2bb"]


def boulder(x, y, z, width, depth, height, color, n=10, moss=False):
    seed = rng.random() * tau
    rows = []
    for h, r in [(0, .88), (.23, 1), (.61, .932), (.87, .753), (.974, .49), (1, .24)]:
        row = []
        for k in range(n):
            a = k * tau / n
            span = r * (1 + .073*cos(3*a + seed) + .049*sin(4*a + seed*2))
            row.append((x+width*(span*cos(a)+.106*h*cos(seed)), y+depth*span*sin(a),
                        z+height*h*(1+.067*sin(a+seed)*r)))
        rows.append(row)
    sweep("水磨石", rows, color)
    if moss:
        for i in range(6):
            a = i * 2.4
            d = sqrt(i) * .241
            pebble("苔垫", (x+width*d*sin(a), y+depth*d*cos(a), z+height*(.984-.239*d*d)),
                   (.399*width, .421*depth, .097*height), leaves[i % 2], 6, 4)


def flowers(x, y, z, scale, tint=ivory):
    with local((x, y, z), rng.random() * tau, scale):
        for i in range(5):
            a = i * tau / 5
            blade("花瓣", (0, 0, 0), (.196*cos(a), .196*sin(a), .063), .071, .012, tint, 4)
        pebble("花心", (0, 0, .038), (.069, .069, .054), gold, 5, 3)


def rosette(x, y, z, size, count=7, tint=None):
    for i in range(count):
        a = i * 2.4 + x
        reach = size * (.83 + .18 * sin(i*1.31))
        blade("叶片", (x, y, z), (x+reach*cos(a), y+reach*sin(a), z+size*(.19+.13*cos(i))),
              size*.236, size*(.34 + .135*sin(i)), tint or leaves[i % 3])


def sprig():
    rosette(0, 0, 0, .36, 5)


def daisy():
    sprig()
    for i in range(3):
        flowers(.141*cos(i*2.4), .14*sin(i*2.4), .203, .82)


def lupines():
    for i in range(5):
        a = i * 2.4
        x, y = .227 * sqrt(i) * cos(a), .164 * sqrt(i) * sin(a)
        height = .894 - .069*i
        rosette(x, y, 0, .31, 4)
        pipe("花茎", [(x, y, 0), (x, y, height)], .014, leaves[0], 5)
        for k in range(7):
            w = .101 - .008*k
            pebble("羽扇豆", (x+w*.64*cos(k*2.4), y+w*.64*sin(k*2.4), height*(.45+k*.091)),
                   (w, w, w*1.29), petals[2 if k == 6 else (i+k) % 2], 5, 4)


def hydrangea():
    rosette(0, 0, 0, .844, 12)
    for i, (x, y, z, r) in enumerate([(-.326, -.168, .357, .31), (.303, -.174, .337, .313), (0, .108, .622, .334)]):
        pebble("绣球花序", (x, y, z), (r, r, r*.819), petals[0], 9, 5)
        # 四裂花冠向花球表面法线展开，轮廓在远景仍保持紧凑。
        for k in range(12):
            a = k * 2.4
            h = 1 - k / 10.8
            span = sqrt(1-h*h)
            base = (x+r*span*cos(a), y+r*span*sin(a), z+h*r*.819)
            with local(base, (0, atan2(span*.819, h), a), 1-.087*cos(i+k)):
                rows = []
                for reach, lift in [(.61, -.079), (1, .045), (.56, .064)]:
                    row = []
                    for j in range(12):
                        angle = j*tau/12+.513*k
                        radius = reach*(.069 if j%3==0 else .166)
                        row.append((radius*cos(angle), radius*sin(angle), lift))
                    rows.append(row)
                sweep("四瓣绣球", rows, petals[1+(i+k)%2])
                pebble("花蕊", (0, 0, .065), (.026, .026, .018), ivory, 4, 3)


def tassel(x, y, z, size, count=11):
    for i in range(count):
        a = i * 2.4
        f = i / count
        w = (.129 - .083*f) * size
        p = (x + size*.039*sin(f*4), y, z - f*size)
        blade("下垂蝶花", p, (p[0]+1.44*w*cos(a), y+1.44*w*sin(a), p[2]-w*1.94),
              w*.96, .026*size, petals[1 + (i % 3 == 0)], 5, .68)


def vine():
    # 两条扭转主干向不同方向出枝，外缘花穗长于后方，使枝下仍有透光缝隙。
    spine = polyline([(0, 0, -.047), (-.127, .02, .35), (.093, -.018, .751),
                      (-.12, 0, 1.066), (-.029, .048, 1.374), (.342, .078, 1.711)], 4)
    for strand in range(3):
        path, radii = [], []
        for i, (x, y, z) in enumerate(spine):
            t = i / (len(spine)-1)
            a = t * 6.41 + strand * tau / 3
            d = .109 - .067*t
            path.append((x+d*cos(a), y+d*sin(a), z))
            radii.append(.142 - t*.093)
        pipe("绞缠藤干", path, radii, ["935d3c", "b78050", "a87146"][strand], 8)
    for i in range(6):
        a = i*tau/6
        pipe("板根", [(-.081, 0, .375), (.199*cos(a), .19*sin(a), .12),
                      (.396*cos(a+.23), .39*sin(a+.23), .046), (.609*cos(a), .613*sin(a), 0)],
             [.098, .092, .057, .012], wood, 6)
    crowns = [(-.742, .036, 1.497, .461), (.716, .064, 1.58, .502), (-.336, -.277, 1.719, .472),
              (.29, -.301, 1.831, .462), (-.104, .213, 1.875, .474), (.049, -.016, 2.006, .45)]
    for i, (x, y, z, r) in enumerate(crowns):
        path = polyline([(-.097, 0, 1.039), (x*.46, y*.45, 1.285), (x*.96, y, z-.17), (x, y, z)], 2)
        pipe("曲枝", path, [.094 - .011*k for k in range(len(path))], wood, 7)
        pebble("花冠底层", (x, y, z), (r, .9*r, .392*r), petals[0], 10, 6)
        for j in range(23):
            a = j * 2.4 + i
            d = sqrt(j / 23)
            u, v = r*d*cos(a), r*d*sin(a)
            tip = (x+u*1.31, y+v*1.21, z+r*(.49-.724*d*d))
            base = (x+.483*u, y+.371*v, z+r*(.479-.325*d*d))
            color = petals[2 if j < 8 else 1] if j != 21 else leaves[2]
            blade("层叠花苞", base, tip, r*(.236-.06*d), r*.138, color, 5, .57)
            if j >= 18 and i < 5:
                tassel(x+1.103*u, y+v, z-.072, .424+.499*rng.random())
        pebble("薄雪", (x, y, z+.17), (r*.81, r*.784, .111), snow, 8, 4)
    for i in range(4):
        a = i*1.73
        rosette(.409*cos(a), .349*sin(a), .006, .274, 5)
    for i in (-1, 1):
        boulder(i*.433, -.181, -.042, .166, .154, .172, rock_colors[i], 8)


def tree():
    pipe("花树", [(0, 0, 0), (-.083, 0, .32), (.125, .041, .61), (-.067, 0, .941), (0, 0, 1.3)],
         [.11, .097, .081, .064, .033], wood, 8)
    for i in range(5):
        a = i * 2.4
        x, y, z = .194*sqrt(i)*cos(a), .194*sqrt(i)*sin(a), 1.524-.091*i
        pipe("细枝", [(0, 0, .768), (x*.81, y*.836, .962), (x, y, z)], [.049, .042, .019], wood, 5)
        pebble("花云", (x, y, z), (.369, .344, .302), petals[0], 8, 5)
        for j in range(11):
            b = j * 2.4
            d = sqrt(j) * .086
            pebble("花叶", (x+d*cos(b), y+d*sin(b), z+.28-d*.89), (.169, .164, .151),
                   petals[1+j%2], 6, 4)
    rosette(-.133, -.033, 0, .28)


def pine():
    pipe("杉树干", [(0, 0, 0), (0, 0, 1.79)], [.107, .047], wood)
    for tier in range(4):
        r = .628-.096*tier
        z = .282+tier*.351
        color = ["296d63", "398274", "409583", "58ab95"][tier]
        pebble("松冠", (0, 0, z+.253), (r*.719, r*.716, .383), color, 8, 5)
        for k in range(9):
            a = k*tau/9+tier*.63
            blade("垂枝", (0, 0, z+.603), (r*cos(a), r*sin(a), z), .297*r, .132, color, 6, .821)
        if tier >= 2:
            pebble("松雪", (0, 0, z+.478), (r*.609, r*.622, .191), snow, 7, 5)
    rosette(.143, -.124, 0, .228)


def cliff():
    boulder(0, 0, 0, .978, .972, .947, paint("a99cbd", "lilacRock"), 10)
    pebble("草甸", (0, 0, .927), (.821, .805, .139), "91be54", 9, 5)
    for i in range(9):
        a = i*tau/9
        x, y = .624*cos(a), .613*sin(a)
        pebble("苔衣", (x, y, .909), (.251, .214, .122), leaves[1+i%2], 6, 4)
        if i % 3 == 1:
            rosette(x, y, .987, .237, 5)
    pebble("积雪", (0, 0, .981), (.853, .824, .135), snow, 10, 5)


def stone():
    boulder(0, 0, 0, 1, 1, 1, paint("ab9cbb", "lilacRock"))


def paver():
    boulder(0, 0, 0, 1, 1, 1, paint("dec6ae", "paver"), 8)


def basalt():
    for i, (x, y, r, h) in enumerate([(0, .18, .671, 1.46), (-.774, .256, .452, .85),
                                        (.685, -.11, .64, .66), (-.416, -.498, .53, .46), (.032, -.912, .31, .236)]):
        boulder(x, y, -.259, r, r*.953, h+.259, rock_colors[i%4], 6, i < 2)
    rosette(.387, -.482, .49, .287)
    flowers(.384, -.516, .637, .558)



def lamp():
    wheel("灯座", (0, 0, 0), [(.079, 0), (.095, .014), (.117, .049), (.081, .083)], brass, 14)
    pebble("烛灯", (0, 0, .159), (.105, .105, .119), glass, 12, 7)
    for a in [.51, 2.62, 3.65, 5.75]:
        pipe("铜笼", [(.091*cos(a), .091*sin(a), .057), (.114*cos(a), .114*sin(a), .167),
                    (.089*cos(a), .089*sin(a), .26)], .008, brass, 5)
    wheel("灯檐", (0, 0, 0), [(.096, .245), (.136, .262), (.131, .281), (.071, .311), (.041, .335)], brass, 12)
    pebble("灯钮", (0, 0, .345), (.039, .039, .031), gold, 8, 4)


def bracket(x, y, z, scale):
    with local((x, y, z), 0, scale):
        pipe("卷钩", polyline([(0, .234, .271), (0, .182, .449), (0, .065, .497),
                            (0, -.043, .482), (0, -.059, .383), (0, 0, .332)], 2), .018, wood)
        lamp()


def arch(x, y, base, r, h, door=False, frame=wood):
    # 门板与木框分层，门把和横向合页都随拱顶高度定位。
    with local((x, y, base)):
        for k, (size, color) in enumerate([(r*1.257, frame), (r, mint if door else glass)]):
            outline = [(-size, 0), (size, 0)]
            outline.extend((size*cos(i*pi/14), h+size*sin(i*pi/14)) for i in range(15))
            with local((0, -.046*k, 0), (pi/2, 0, 0)):
                prism("门窗", outline, -.029, .029, color, .012)
        if door:
            for i in range(-3, 4):
                dx = i*r*.26
                height = h+sqrt(r*r-dx*dx)-.015
                box("门板", (dx, -.083, height*.5), (.261*r, .026, height), mint if i%2 else "487e7d", .006, segments=1)
            for z in (.24*h, .79*h):
                box("横闩", (.583*r, -.104, z), (.851*r, .026, .144*r), dark, .008)
                pebble("帽钉", (.314*r, -.123, z), .062*r, gold, 6, 4)
            pebble("门扣", (-.647*r, -.143, h*.54), .14*r, brass, 8, 5)
            ring("铜环", (-.647*r, -.156, h*.54-.164*r), .157*r, .035*r, gold, 12, 5, True)
        else:
            box("窗台", (0, -.051, 0), (r*2.784, r*.817, r*.289), oak, .012)
            box("窗棂", (0, -.08, h*.84), (2*r, .031, .135*r), frame, .005, segments=1)
            box("中梃", (0, -.08, .5*(h+r)), (.121*r, .031, h+r), frame, .005, segments=1)


def cottage():
    outline = [(-.93, .036), (.93, .036), (.93, 1.093), (.63, 1.247), (.421, 1.551),
               (.16, 1.736), (-.16, 1.736), (-.421, 1.551), (-.63, 1.247), (-.93, 1.093)]
    with local((0, 0, 0), (pi/2, 0, 0)):
        prism("石灰墙", outline, -.671, .671, ivory, .061, 3)
    for i in range(8):
        for end in [-1, 1]:
            box("勒脚石", ((i-3.5)*.231, end*.662, .123), (.238, .107, .241), creamstone[(i+1)%3], .025, segments=1)
    for side in (-1, 1):
        for k in range(6):
            box("勒脚石", (side*.928, (k-2.5)*.208, .119), (.094, .218, .237), creamstone[k%3], .034, segments=1)
        arch(side*.607, -.664, .334, .161, .169)
        with local(angle=side*pi/2):
            arch(0, -.93, .321, .241, .291)
    arch(0, -.657, .116, .233, .492, True, "deb278")
    arch(0, -.664, 1.141, .148, .126)
    with local(angle=pi):
        arch(0, -.664, .353, .27, .249)
    for i in range(2):
        wheel("门阶", (0, -.936+i*.109, .057*i), [(.397-.043*i, 0), (.397-.043*i, .048), (.374-.043*i, .066)],
              creamstone[i], 24)
    # 单独铺设两侧鱼鳞瓦。斜率按屋脊曲线求出，靠近檐口重新放平。
    path = []
    for i in range(-12, 13):
        t = abs(i)/12
        path.append((1.162*i/12, 0, 1.18+.641*(1-t*t*(3-2*t))))
    for y in (-.783, .774):
        pipe("包檐", [(x, y, z-.096) for x, _, z in path], .084, "397763", 9)
    for side in [-1, 1]:
        for row in range(5):
            t = (row+.423)/5
            x = side*t*1.16
            z = 1.168+.641*(1-t*t*(3-2*t))
            angle = side*atan2(3.88*t*(1-t), 1.16)
            for i in range(6):
                y = (i-2.5)*.286
                c = ["589e87", "61ab92", "70b79a"][(i+row)%3]
                box("琉璃瓦", (x, y, z), (.496, .307, .159), c, .073, (0, angle, 0), 2)
                if row in (0, 1, 2):
                    box("瓦上雪", (x, y, z+.086), (.416, .297, .107), snow, .051, (0, angle, 0), 1)
    for i in range(4):
        box("烟囱砖", (.628, .236, 1.478+i*.154), (.327, .336, .163), creamstone[i%3], .025)
    box("砖帽", (.628, .236, 2.048), (.407, .412, .129), ivory, .032)
    wheel("烟管", (.628, .236, 2.103), [(.114, 0), (.134, .129), (.145, .157), (.111, .157), (.096, 0)],
          "b76a42", 14, closed=True)
    disc("烟道", (.628, .236, 2.113), .097, .013, dark)
    bracket(.683, -.926, .691, .844)
    pipe("墙藤", [(-.587, -.683, 1.282), (-.513, -.819, 1.157),
               (-.639, -.842, 1.096), (-.764, -.837, 1.019)], .023, leaves[0])
    rosette(-.668, -.811, 1.106, .215, 6)
    for i in range(3):
        tassel(-.514-.123*i, -.828, 1.143-.061*i, .449-.064*i, 9)
    with local((-.872, -.681, 0), .414, .507):
        hydrangea()
    with local((.862, -.709, 0)):
        daisy()


def moon():
    for i, (x, y, r, h) in enumerate([(0, .219, 1.65, 1.81), (-1.497, .139, .926, 1.752),
                                        (1.436, .224, 1.057, 1.746), (-1.393, -.762, .842, 1.43),
                                        (1.624, -.574, .827, 1.129), (-1.768, -1.306, .585, .807),
                                        (1.877, -1.214, .529, .754)]):
        boulder(x, y, -.133, r, r*.89, h+.127, rock_colors[i % 4], 9, True)
    disc("月台基石", (0, .123, 1.816), 1.479, .231, creamstone[2], 36, .037)
    for i in range(14):
        arcblock("圆台拼石", (0, .123, 1.963), .763, 1.471, i*tau/14, (i+1)*tau/14-.003,
                 .119, creamstone[i%3], .016)
    disc("台心", (0, .123, 1.94), .782, .159, creamstone[1], 32)
    for level in range(8):
        top = .137 + .235*level
        reach = 3.133-.244*level
        span = .663+.043*level
        arcblock("台阶衬底", (0, .112, top-.144), 0, reach-.026, -pi/2-span, -pi/2+span,
                 .272, "c4a4ab", .022, 16)
        count = 7-level//3
        for i in range(count):
            a = -pi/2-span+i*2*span/count
            arcblock("石阶", (0, .112, top-.044), reach-.332, reach, a, a+2*span/count-.003,
                     .125, creamstone[(level+i)%3], .018, 3)
    for sign in (-1, 1):
        spiral = []
        for k in range(24):
            r = .024+.0081*k
            a = k*.436
            spiral.append((sign*(.746+r*cos(a)), -.086, 2.176+r*sin(a)))
        pipe("月座卷纹", spiral, .059, "e6aa64", 8)
    pebble("金托", (0, .191, 2.115), (.947, .331, .127), "dea366", 18, 7)
    for i in range(6):
        with local((.985, .19, 5.191-i*.087), i*pi/2):
            ring("吊坠链环", (0, 0, 0), .054, .012, brass, 10, 5, True)
    disc("珠冠", (.985, .19, 4.628), .11, .114, brass)
    jewel(.985, .19, 4.298, .319)
    for sign in [-1, 1]:
        with local((sign*1.619, -.836, 1.454 if sign < 0 else 1.147), sign, .586):
            lupines()
        with local((sign*1.614, .016, 1.825), sign, .934):
            daisy()


def jewel(x, y, z, r):
    pebble("珠母", (x, y, z), r, pearl, 18, 11)
    pebble("珠光", (x-r*.385, y-r*.786, z+r*.432), (r*.194, r*.119, r*.183), glint, 8, 5)


def board():
    box("栈板", (0, 0, 0), (1, 1, 1), paint("de9e6e", "board"), .063, segments=1)
    for x in (-.397, .397):
        pebble("钉", (x, 0, .493), (.014, .088, .047), wood, 6, 3)


def post():
    disc("桩柱", (0, 0, 0), .075, 1, wood, 10)
    disc("桩帽", (0, 0, .496), .092, .062, oak, 10)


def rope():
    pipe("麻绳", [(0, 0, -.497), (0, 0, .497)], .022, "efd8ae", 6)


def bridge():
    for i in range(-9, 10):
        x = i*.227
        z = .526+.458*(1-(i/9)**2)
        box("桥板", (x, 0, z), (.223, 1.16, .129), ["cc885d", "dfa270", "edb489"][i%3], .017, (0, .048*i, 0), 1)
    for side in (-1, 1):
        def at(t, lift=0):
            return (t*2.043, side*.538, .526+.458*(1-t*t)+lift)
        pipe("桥侧梁", [at(i/14, -.073) for i in range(-14, 15)], .085, "a44c4c", 8)
        pipe("桥扶手", [at(i/14, .508) for i in range(-14, 15)], .044, "bf5265", 8)
        for i in range(7):
            t = i/3-1
            x, y, z = at(t)
            if i in (0, 6):
                box("石脚", (x, y, .172), (.276, .284, .34), creamstone[2], .024)
                disc("桥桩", (x, y, .679), .105, .822, "a84849", 10)
                disc("柱头", (x, y, 1.086), .127, .067, oak, 12)
                with local((x, y, 1.102), 0, 1.025):
                    lamp()
            else:
                pipe("珊瑚柱", [at(t), at(t, .512)], [.039, .023], "b64f62", 6)
            if i < 6:
                for sign in [-1, 1]:
                    u = t if sign == 1 else t+1/3
                    pipe("珊瑚分枝", [at(u, .09), at(u+.031*sign, .304), at(u+.104*sign, .403),
                                     at(u+.164*sign, .504)], [.039, .031, .027, .021], "ce5e6a", 6)



def hut():
    roof = paint("89bbef", "shellRoof")
    band = paint("aeccf7", "shellBand")
    # 屋顶由渐缩的螺旋脊和起伏的十瓣檐口组成，底边有一圈细白镶条。
    def cap(profile, material):
        rows = []
        for reach, height in profile:
            row = []
            for i in range(80):
                a = i*tau/80
                wave = cos(10*a - height*height*5.61)
                r = reach * (1+.023*wave)
                row.append((r*cos(a)+height*.119, r*sin(a), 1.901+height+.049*reach*wave))
            rows.append(row)
        sweep("扇贝檐口", rows, material)
    cap([(1, -.102), (1.22, -.095), (1.277, -.045), (1.28, .04), (1.212, .093)], "fff4df")
    cap([(1.21, .029), (1.267, .052), (1.239, .164), (1.131, .341), (.963, .488),
         (.722, .719), (.494, .836), (.257, .893), (.096, .912)], roof)
    spiral, radii = [], []
    for i in range(61):
        t = i/60
        a = t*tau*1.757
        r = .995-.869*t
        spiral.append((r*sin(a)+.092, -r*cos(a), 1.901+.427+.564*t))
        radii.append(min(.162-.078*t, .021+2.43*t))
    pipe("螺旋隆起", spiral, radii, band, 10)
    pebble("螺尖", (.153, -.411, 2.781), (.387, .423, .366), roof, 18, 10)
    whorl = []
    for i in range(51):
        t = i/50
        a = t*11.67+.433
        radius = .028+.365*t
        whorl.append((.153+radius*cos(a), -.711+.131*sin(a)*t, 2.892+.973*radius*sin(a)))
    pipe("卷贝脊", whorl, [.027+.081*i/50 for i in range(51)], "fff1d9", 9)
    disc("灰泥墙", (0, 0, 1.336), 1.041, 1.173, ivory, 40, .042)
    disc("木墙脚", (0, 0, .846), 1.065, .117, oak, 32)
    arch(0, -1.016, .791, .247, .543, True, "cf844b")
    bracket(-.439, -1.137, 1.259, .876)
    for a in [-2.271, -.943, .943, 2.271]:
        with local(angle=a):
            arch(0, -1.031, 1.063, .239, .262)
    disc("圆木台", (0, 0, .651), 1.408, .156, wood, 36, .026)
    for i in range(36):
        arcblock("辐射栈板", (0, 0, .748), .937, 1.412, i*tau/36, (i+1)*tau/36-.002, .092,
                 oak if i%3 else "edb481", .011, 2)
        if i % 4:
            continue
        with local(angle=i*tau/36):
            disc("支撑桩", (0, -1.212, .269), .094, .829, wood, 12)
            disc("桩箍", (0, -1.212, .074), .102, .086, brass, 12)
            pipe("斜撑", [(0, -1.2, .178), (.462, -1.028, .603)], .046, wood)
        if i not in (4, 8, 12, 16, 20):
            continue
        with local(angle=i*tau/36):
            disc("栏杆", (0, -1.34, .972), .054, .408, wood, 10)
            disc("帽檐", (0, -1.34, 1.175), .073, .051, gold, 10)
            if i != 20:
                pipe("护绳", [(1.34*sin(k*tau/54), -1.34*cos(k*tau/54), 1.103-.107*sin(k*pi/6))
                             for k in range(7)], .019, ivory, 6)


def shell():
    for lid in [0, 1]:
        # 围绕水平铰链向外展开，下瓣的内壁朝上，放射纹由扇面本身形成。
        def surface(t, u, d):
            a = u*2.314-1.157
            rib = cos(10*tau*u)
            r = (.995-.161*a*a-.019*rib)*t
            bend = r*(.324*(r-.81)-.027*rib+.171*sin(a)**2) + d
            if lid:
                return sin(a)*r, .209+cos(a)*r*.324-bend, .143+cos(a)*r
            return sin(a)*r, .215-cos(a)*r, .172+cos(a)*r*.139+bend
        points = [surface(i/9, j/60, d) for d in [0, -.039] for i in range(1, 10) for j in range(61)]
        faces = []
        for k in range(2):
            for row in range(8):
                for column in range(60):
                    a = k*549 + row*61 + column
                    face = (a, a+1, a+62, a+61)
                    faces.append(face if k == (1-lid) else face[::-1])
        # 扇面法线由下壳向上、上壳朝 -Y，有厚度的口缘将两面封住。
        for row in range(8):
            a = row*61
            faces.extend([(a, a+61, a+610, a+549), (a+60, a+609, a+670, a+121)])
        for j in range(60):
            a = 488+j
            faces.extend([(a, a+549, a+550, a+1), (j, j+1, j+550, j+549)])
        part("粉紫珠母贝", points, faces, "ffd9e5" if lid else "ffd5c9", True)
        pipe("贝唇", [surface(1, i/80, -.012) for i in range(81)], .029, "ffebbd", 6)
    pebble("贝铰", (0, .217, .119), (.366, .159, .131), "ffc6b0", 10, 5)
    jewel(0, -.289, .435, .257)


def starfish():
    rows = []
    for r, h in [(.75, -.012), (.965, .005), (1, .039), (.78, .068), (.448, .093), (.237, .105)]:
        row = []
        for i in range(60):
            a = i*tau/60
            d = (.136+.169*(.5+.5*cos(5*a))**2.34)*r
            row.append((d*cos(a), d*sin(a), h))
        rows.append(row)
    sweep("五腕海星", rows, "ff8043")
    for i in range(5):
        a = i*tau/5
        for j in range(4):
            r = .065+.048*j
            pebble("浅色棘粒", (r*cos(a), r*sin(a), .101-.049*j/4), .024-.003*j, "ffd796", 5, 3)
    pebble("中盘", (0, 0, .101), (.043, .042, .027), gold, 7, 4)


def star():
    starfish()
    boulder(-.211, -.179, -.014, .083, .074, .071, "f2bb8c", 6)


def pool():
    disc("海水", (0, 0, .058), .965, .123, "269fae", 32)
    disc("水面", (0, 0, .127), .947, .03, "64d5d7", 32)
    for i in range(15):
        a = i*tau/15
        h = .284+.148*sin(a)+.121*rng.random()
        x, y = 1.018*cos(a), .963*sin(a)
        boulder(x, y, -.069, .381, .335, .077+h, rock_colors[i%4], 8, i in (1, 3, 6, 8))
        if i in (1, 6):
            with local((x, y, h+.014), a, .671):
                daisy()
    with local((.678, -.717, .264), -.463, .934):
        starfish()
    for x, y, r in [(.318, -.152, .291), (-.271, .261, .196)]:
        ring("涟漪", (x, y, .143), r, .008, "aff0ea", 20, 4)
    jewel(-.692, -.571, .337, .154)
    for sign in (-1, 1):
        pipe("珊瑚枝", [(-.862, .223, .35), (-.86, .236, .553),
                       (-.861+sign*.19, .236, .713), (-.862+sign*.213, .231, .828)],
             [.062, .052, .044, .041], "ff766a")
        pebble("珊瑚芽", (-.862+sign*.213, .231, .828), .042, "ff9182", 7, 4)


def jelly():
    bell = paint("be91ff", "glow.bell")
    edge = paint("fbe4ff", "glow.fringe")
    rows = []
    for r, z in [(.325, .58), (.432, .559), (.448, .619), (.419, .716), (.296, .828), (.181, .871), (.058, .897)]:
        row = []
        for i in range(40):
            a = tau*i/40
            d = r*(1-.044*cos(10*a))
            row.append((d*cos(a), d*sin(a), z+.026*cos(a*10)*r/.448))
        rows.append(row)
    sweep("水母伞", rows, bell)
    pipe("发光伞缘", rows[1], .016, edge, 5, True)
    for i in range(7):
        a = i*tau/7
        length = .426+.154*sin(3*a)
        path = [(.263*cos(a)+.043*sin(j*.933+i), .267*sin(a)+.032*cos(j*.731+i), .607-length*j/9)
                for j in range(10)]
        pipe("飘带", path, [.03-.018*j/9 for j in range(10)], edge if i%2 else bell, 5)
    for i in range(4):
        a = i*tau/4
        pebble("伞冠荧光", (.126*cos(a), .126*sin(a), .875), (.089, .049, .022), edge, 7, 4, a)



def barnacles(x, y, z, size):
    for i, (dx, dz, r) in enumerate([(0, 0, 1), (1.52, .89, .77), (-.79, 1.47, .63)]):
        with local((x+dx*size, y, z+dz*size), (1.19+.23*i, 0, 0), size*r):
            wheel("藤壶", (0, 0, 0), [(.96, -.44), (1, .124), (.807, .644), (.586, .819),
                                     (.358, .76), (.342, .48)], ivory, 8)
            disc("藤壶口", (0, 0, .528), .353, .066, "75544a", 7)


def reef():
    boulder(0, 0, -.213, 1.221, 1.117, 1.176, paint("598ead", "reefStone"))
    pebble("海藓", (-.069, 0, .902), (.929, .756, .169), "77ac6b", 10, 5)
    for i in range(5):
        a = 2.4*i
        pebble("藻斑", (.77*cos(a), .613*sin(a), .813), (.286, .352, .111),
               ["80b278", "80ac6c"][i%2], 6, 4)
    barnacles(-.09, -1.03, .211, .103)
    boulder(.659, -.839, -.144, .418, .308, .519, "70acaf", 7)


def pebbles():
    for x, y, r, color in [(-.201, 0, .289, "d7b89a"), (.19, -.245, .234, "ffebc1"),
                           (.213, .166, .179, "f4bb9d"), (.488, -.151, .103, ivory)]:
        boulder(x, y, -.019, r, .853*r, r*.679, color, 7)


def sponge():
    for i, (x, y, r, h, tilt) in enumerate([(-.282, .073, .18, .836, -.231), (.063, .181, .206, 1.127, .049),
                                            (.284, -.077, .171, .761, .274), (-.191, -.171, .164, .502, -.128),
                                            (.083, -.228, .128, .524, .095), (.42, .153, .111, .533, .341)]):
        with local((x, y, 0), (0, tilt, 0)):
            wheel("紫管海绵", (0, 0, 0), [(r*.535, 0), (r*.901, h*.431), (r*1.021, h*.9),
                                      (r, h), (r*.695, h), (r*.54, h*.756)], ["a557a6", "c17bcb"][i%2], 12, closed=True)
            ring("孔口", (0, 0, h), .843*r, .161*r, "ec9bdb", 12, 5)
            disc("内腔", (0, 0, h*.916), .67*r, .021, "642b79", 11)
            for k in range(3):
                pebble("海绵斑点", (r*.321*sin(k*2.49), -r*.901, h*(.391+k*.189)),
                       (.021, .017, .037), "dc89d2", 5, 3)


def shelf():
    for i in range(5):
        a = i*2.4
        d = .418-.081*i
        x, y = d*cos(a), d*sin(a)
        h = .205+i*.122
        r = .399-.021*i
        rows = []
        for radius, level in [(.31, -.174), (.49, -.091), (.87, -.044), (1, .022), (.857, .023),
                              (.68, -.009), (.25, -.041)]:
            row = []
            for k in range(22):
                angle = k*tau/22
                r1 = radius*r*(1+.067*cos(angle*5+i))
                row.append((x+r1*cos(angle), y+r1*.883*sin(angle), h+level+.029*radius*sin(3*angle+i)))
            rows.append(row)
        sweep("橙色层板", rows, "f29627")
        pipe("奶黄色瓣缘", rows[3], .026, "ffd963", 5, True)
        if i < 3:
            pipe("骨枝", [(x*.384, y*.396, 0), (x, y, h-.082)], [.144, .116], "c27030", 7)


def anemone():
    wheel("海葵足盘", (0, 0, 0), [(.268, 0), (.221, .091), (.209, .198), (.303, .291)], "b94785", 14)
    tip = paint("ffcada", "glass.anemone")
    for i in range(18):
        a = i*2.4
        r = .428 if i%2 else .261
        h = .537+.063*cos(i*.731)-.124*(i%2)
        points = []
        for j in range(6):
            t = j/5
            d = r*(.322+.678*t)
            angle = a+.296*sin(4.71*t)
            points.append((d*cos(angle), d*sin(angle), .183+(h-.183)*t+.041*sin(t*5.497)))
        pipe("卷曲触腕", points, [.044, .056, .063, .052, .053, .042],
             ["df659b", "f086b3", "d775b9"][i%3], 6)
        pebble("感光触头", points[-1], .074, tip, 8, 5)
    pebble("蕊盘", (0, 0, .321), (.159, .159, .103), "ffd178", 9, 5)


def kelp():
    # 底部扎在一处，薄叶逐渐旋转。顶点高度留给运行时水流着色器做权重。
    for i in range(-2, 3):
        rows = []
        for j in range(13):
            t = j/12
            a = i*.471+.998*t + .361*sin(t*5)
            span = (.082+.111*sin(t*pi)**.671) * (1-.942*t**6)
            x = .161*i+.177*sin(t*6.82+i*.716)*t+.188*i*t
            y = .077*i+.081*sin(i*2.1+t*4.19)
            z = t*(1-.152*abs(i))-.036
            rows.append([(x+span*cos(a)*cos(k*tau/6)-span*.167*sin(a)*sin(k*tau/6),
                          y+span*sin(a)*cos(k*tau/6)+span*.167*cos(a)*sin(k*tau/6), z)
                         for k in range(6)])
        sweep("波形海带", rows, ["389d75", "70bc45", "a9cc41", "31a47e", "7dbc39"][i+2])


sandstone = ["e4bc85", "edc690", "ffdda4", "e9b57d"]


def garland(x, y, z, length):
    pipe("攀缘海藻", [(x, y, z), (x+.1, y-.067, z-.373*length), (x-.097, y-.117, z-length)],
         [.034, .027, .016], leaves[0], 6)
    for i in range(8):
        t = i/8
        p = (x+.116*sin(t*5), y-.079*t, z-length*t)
        q = (p[0]+(.224-.119*t)*(-1)**i, p[1]-.109, p[2]-.251+.068*t)
        blade("垂叶", p, q, .098-.041*t, .021, leaves[i%3], 6, .454)


def pillar():
    box("方基", (0, 0, .123), (.992, .991, .246), sandstone[0], .049)
    disc("柱础", (0, 0, .295), .503, .118, sandstone[2], 18)
    disc("底座压线", (0, 0, .391), .433, .085, sandstone[3], 18)
    rows = []
    for r, h in [(.369, .39), (.371, .512), (.318, 2.427), (.354, 2.491)]:
        rows.append([((r+.022*cos(k*pi/2))*cos(k*tau/48), (r+.022*cos(k*pi/2))*sin(k*tau/48), h)
                     for k in range(48)])
    sweep("十二道凹槽", rows, sandstone[1], False)
    disc("柱颈", (0, 0, 2.498), .392, .085, sandstone[3], 18)
    wheel("圆形柱头", (0, 0, 0), [(.371, 2.52), (.473, 2.632), (.486, 2.714)], sandstone[2], 18)
    box("方柱顶", (0, 0, 2.788), (1.023, 1.018, .192), sandstone[1], .046)
    garland(-.148, -.431, 2.834, .693)
    barnacles(-.134, -.341, .824, .057)


def gate():
    for step in range(4):
        width = 5.416-step*.337
        box("遗迹台阶", (0, -.48+.19*step, .109+step*.2), (width, 2.73-.376*step, .221), sandstone[step], .06)
        for i in range(6):
            box("阶沿分块", ((i-2.5)*width/6, -1.601+step*.378, .195+step*.201),
                (width/6-.005, .432, .109), sandstone[(i+step)%4], .028, segments=1)
    for side in [-1, 1]:
        x = side*2.051
        box("柱脚", (x, 0, .849), (1.195, 1.193, .668), sandstone[0], .088, segments=3)
        for k in range(4):
            box("拱墩", (x, 0, 1.319+k*.449), (.913, .906, .454), sandstone[(k+side)%4], .066, .016*cos(k), 3)
        box("檐石", (x, 0, 2.879), (1.051, 1.027, .241), sandstone[2], .041)
        for k in range(4):
            dx = x+side*(k-.678)*.378
            r = .586-.088*k
            boulder(dx, -.851, .051, r, r*.926, r*1.287, greenrock[k%3], 8)
        barnacles(x, -1.268, .277, .084)
        garland(x, -.449, 3.019, .789)
        garland(side*1.65, -.438, 4.441, .852)
        garland(side*1.308, -.442, 4.728, .586)
        with local((x+side*.687, .126, .042), .337, 1.581):
            kelp()
    with local((0, 0, 2.932), (pi/2, 0, 0)):
        for k in range(11):
            arcblock("放射拱石", (0, 0, 0), 1.594, 2.534, k*pi/11, (k+1)*pi/11-.012, .889,
                     sandstone[(k+1)%4], .081, 6)
        for side in (-1, 1):
            with local((0, 2.102, side*.456)):
                disc("螺纹拱心石", (0, 0, 0), .641, .309, sandstone[1], 24, .071)
                ring("浮雕边饰", (0, 0, side*.161), .509, .042, sandstone[2], 24, 7)
                spiral = [(.0077*j*cos(.235*j), .0077*j*sin(.235*j), .147*side) for j in range(61)]
                pipe("菊石纹", spiral, .048, "c88c55", 7)


def scallop(x, y, z, scale):
    with local((x, y, z), 0, scale):
        for i in range(-3, 4):
            with local(angle=(0, i*.274, 0)):
                pebble("贝瓣", (0, 0, .499), (.203, .241, .501-.016*abs(i)), "ffba8a" if i%2 else "f39b72", 8, 5)
        pebble("铰合部", (0, -.024, 0), (.352, .271, .166), "ec9059", 9, 4)


def porthole(x, y, z, r, lit=True, rim=brass, detail=True):
    with local((x, y, z), (pi/2, 0, 0), r):
        disc("舷窗框", (0, 0, -.121), 1, .576, rim, 18, .061)
        disc("玻璃", (0, 0, .171), .816, .087, glass if lit else "26323e", 18)
        ring("窗缘", (0, 0, .216), .855, .124, "d7844f" if lit else "f5af43", 22, 6)
        if lit:
            box("窗格", (0, 0, .246), (1.603, .114, .18), wood)
            box("窗格", (0, 0, .246), (.117, 1.598, .176), wood)
        if detail:
            for i in range(6):
                a = i*tau/6+.416
                pebble("铜铆钉", (.891*cos(a), .891*sin(a), .323), .079, gold, 6, 3)


def dome():
    copper = paint("cf7e4d", "ocean.copper")
    disc("防水底圈", (0, 0, .102), .761, .207, copper, 32, .039)
    disc("压条", (0, 0, .201), .768, .041, "efac67", 32)
    profile = [(.749*cos(a*.097-.221), .341+.712*sin(a*.097-.221)) for a in range(19)]
    wheel("蓝绿色球舱", (0, 0, 0), profile, "34baba", 42)
    for i in range(8):
        a = (i+.5)*tau/8
        pipe("穹肋", [(r*cos(a), r*sin(a), z) for r, z in profile], .024, copper, 8)
        for k in (0, 5, 10):
            r, z = profile[k]
            pebble("穹顶铆钉", ((r+.015)*cos(a), (r+.015)*sin(a), z), .016, gold, 6, 3)
    for side in (-1, 1):
        for angle in (.941, 2.284):
            with local(angle=side*angle):
                porthole(0, -.729, .521, .182, True, copper)
    for k in range(10):
        a = k*tau/10
        pebble("穹顶扇瓦", (.179*cos(a), .179*sin(a), 1.028), (.162, .096, .067),
               "ffac83" if k%2 else "e7916c", 9, 5, (0, .223, a))
    scallop(0, 0, 1.096, .277)
    arch(0, -.725, .096, .16, .327, True, copper)
    scallop(0, -.852, .366, .086)
    for k in range(8):
        a = k*pi/7
        pebble("拱门铜钉", (.18*cos(a), -.764, .423+.18*sin(a)), .011, gold, 6, 3)
    for i in range(2):
        disc("贝砂门阶", (0, -.876+.059*i, .031+.063*i), .289-.032*i, .071, creamstone[i], 21)
    bracket(-.369, -.863, .438, .664)
    disc("信箱木桩", (.521, -.756, .206), .034, .413, wood, 10)
    box("贝壳信箱", (.521, -.778, .392), (.283, .298, .132), "f1a077", .034)
    pebble("信箱穹壳", (.521, -.782, .454), (.153, .156, .123), "ffceb1", 13, 7)
    for j in range(3):
        pipe("信箱贝肋", [(.521+.147*cos(k*pi/12), -.849+.061*j, .437+.137*sin(k*pi/12))
                        for k in range(13)], .011, "ffe6c8", 6)
    box("投信口", (.521, -.931, .405), (.214, .02, .037), dark, .006)
    box("信封", (.505, -.954, .395), (.133, .082, .008), "ffe7cd", 0, (.226, 0, .11))
    for side in (-1, 1):
        for i in range(3):
            boulder((.65+.091*i)*side, -.409+.24*i, -.016, .142, .137, .128, greenrock[i], 7)
        with local((side*.716, .329, 0), .28, .361):
            kelp()



def wreck():
    # 按船肋放样每层船壳，船尾抬起，艏部收窄成尖。留出断口以看到内层肋板。
    hulls = ["985530", "ac623e", "904d35", "b56e42", "9e5c3a", "be7546", "8a5334"]

    def station(t, v, sign):
        x = t*(2.656+.526*v)
        w = (.542+.425*v)*(1-.63*t**4-.217*t)
        h = -.169+1.682*v+.693*t*t+.238*t**4
        return (x, w*sign, h)

    def plank(t0, t1, v, side, color, width=.138, depth=.152):
        rows = []
        for k in range(15):
            t = t0+(t1-t0)*k/14
            x, y, z = station(t, v, side)
            row = []
            for angle in range(6):
                c = cos((angle+.5)*tau/6)
                s = sin((angle+.5)*tau/6)
                row.append((x, y+depth*.61*c, z+width*1.111*s))
            rows.append(row)
        sweep("弯曲船板", rows, color)

    for side in (-1, 1):
        for k, color in enumerate(hulls):
            v = (k+.5)/7
            if k < 2 and side == -1:
                plank(-1, -.434+.051*k, v, side, color)
                plank(-.327+.121*k, 1, v, side, color)
            else:
                plank(-1, 1, v, side, color)
        plank(-1, 1, 1.004, side, "d49757", .076, .212)
        plank(-1, 1, .682, side, "d09058", .064, .196)
        for i in range(13):
            if i in (4, 5, 8):
                continue
            t = i/6-1
            x, y, z = station(t, 1, side)
            pipe("栏柱", [(x, y, z-.069), (x, y, z+.387)], [.077, .061], "905135", 7)
        for a, b in [(-1, -.498), (-.031, .207), (.498, 1)]:
            pipe("残栏", [(x, y, z+.399) for x, y, z in
                         [station(a+(b-a)*i/8, 1, side) for i in range(9)]], .075, "cf8b56")
        for t in (-.513, -.136, .266, .593):
            x, y, z = station(t, .516, side)
            with local((x, y+side*.134, z), pi if side == 1 else 0):
                porthole(0, 0, 0, .202, False, detail=False)
        for t in (-.641, .154, .542):
            x, y, z = station(t, 1, side)
            garland(x, y+side*.037, z, .533)

    for j in range(19):
        t = j/9-1
        x, y, z = station(t, .953, 1)
        angle = -atan2(1.39*t+.932*t**3, 3.18)
        box("甲板", (x, 0, z-.056), (.352, y*2, .115), hulls[j%4], .019, (0, angle, 0), 1)
    for end in (-1, 1):
        for i in range(7):
            x, y, z = station(end, (i+.5)/7, 1)
            box("艏艉封板", (x, 0, z), (.187, max(.229, 2*y+.051), .296), hulls[i], .019, (0, end*.278, 0), 1)
    with local((-2.451, .062, 2.236), (0, .148, .014)):
        box("船尾舱", (0, 0, .244), (1.067, 1.23, .918), "7d482b", .039)
        for side in (-1, 1):
            for x in (-.239, .239):
                box("暗舱窗", (x, side*.627, .291), (.352, .041, .468), "382623", .013)
                for h in (.037, .253, .542):
                    box("窗框", (x, side*.673, h), (.421, .064, .049), oak)
                box("竖框", (x, side*.675, .286), (.047, .069, .463), oak)
        for i in range(6):
            box("舱顶板", ((i-2.5)*.218, 0, .772), (.217, 1.432, .127), hulls[(i+2)%5], .032)
        rosette(.121, -.236, .856, .443)

    # 破洞留在帆面网格内部，正反两侧由窄埋边相连，帆腹向前鼓起。
    mast = [(.017, 0, 1.254), (-1.219, 0, 5.421)]
    pipe("倾斜桅杆", mast, [.153, .11], "824224", 12)
    pipe("横桁", [(-1.924, -.115, 4.258), (1.237, -.115, 4.943)], .096, "ad6a3c", 12)
    for j in range(5):
        ring("桅绳", (-.916-j*.014, 0, 4.386+j*.047), .141, .026, "cf9659", 14, 5)
    points = []
    nx, ny = 26, 18
    for j in range(ny+1):
        v = j/ny
        for i in range(nx+1):
            u = i/nx
            fray = .19*cos(u*18)*sin(u*9)+.171*cos(u*29)+.097*sin(i*3.61)
            x = -1.663 + 2.658*u + v*.617 + .167*sin(v*pi)
            y = -.148 - .496*sin(v*pi)*(.393+.607*sin(u*pi))-.046*cos(u*33)*v
            z = 4.312+.576*u-v*2.072+.216*v*sin(u*9.17)+fray*v**6
            points.append((x, y, z))
    faces = []
    for j in range(ny):
        for i in range(nx):
            if any((i-x)**2+(j-y)**2 < r for x, y, r in [(5, 10, 4.2), (19, 4, 1.15), (16, 14, 3.36),
                                                            (10, 17, 5.25), (23, 17, 4.68), (1, 3, .9)]):
                continue
            a = j*(nx+1)+i
            faces.append((a, a+nx+1, a+nx+2, a+1))
    canvas = part("残帆", points, faces, "ffe4b3", True)
    canvas.modifiers.new("帆布厚度", "SOLIDIFY").thickness = .012
    for i in range(0, nx+1, 4):
        x, y, z = points[i]
        with local((x, y, z), (0, pi/2, 0)):
            ring("帆扣", (0, 0, 0), .121, .021, "e4bc80", 11, 5)
    for a, b in [((-1.113, 0, 5.14), (-2.795, -.43, 2.586)), ((-1.843, -.113, 4.287), (-1.532, -.901, 1.762)),
                 ((1.193, -.113, 4.924), (2.486, -.621, 2.273)), ((-1.169, 0, 5.319), (.179, .894, 1.573))]:
        pipe("缆索", [a, b], .021, "edc98a", 6)

    path = polyline([(2.782, 0, 1.176), (3.16, 0, 1.828), (3.412, 0, 2.269), (3.223, 0, 2.611),
                     (3.334, 0, 2.98), (3.59, 0, 3.124)], 3)
    pipe("鎏金海马", path, [.179-.048*j/15 for j in range(16)], "ee9a2f", 9)
    pebble("海马头", (3.619, 0, 3.086), (.277, .194, .206), gold, 12, 7)
    pipe("口吻", [(3.714, 0, 3.052), (4.019, 0, 2.932)], [.137, .096], "f4a234", 9)
    for side in (-1, 1):
        pebble("海马眼", (3.719, side*.178, 3.129), .047, "423334", 8, 5)
    for i in range(4):
        blade("背鳍", (3.543-.087*i, 0, 3.199-i*.063), (3.591-.136*i, .01, 3.451-i*.057),
              .083, 0, "f59d42", 6, .92)
    for x, r in [(-2.61, .544), (-2.14, .339), (1.694, .381), (2.381, .592)]:
        boulder(x, -.704, -.119, r, .86*r, r+.126, greenrock[0], 8)
    barnacles(-.627, -.993, 1.138, .083)
    barnacles(1.377, -.833, .567, .099)
    with local((2.128, -.869, .026), .361, .75):
        sponge()



def eye(x, y, z, r, sign, detail=1):
    for offset, radius, color in [(0, 1, "ffeec2"), (.173, .772, "122234")]:
        pebble("眼眶", (x, y+sign*r*offset, z), (r*radius, r*.329, r*radius), color, 8+2*detail, 4+detail)
    pebble("高光", (x+r*.284, y+sign*r*.481, z+r*.28), r*.191, glint, 5, 3)


def fish(kind):
    # 各色带共享鱼身顶点，直接在截面间分出材质。+X 朝前，尾柄在 x=-.477。
    cobalt = kind == "tang"
    clownfish = kind == "clown"
    base = "186ce1" if cobalt else "f1762a" if clownfish else "ffbf23"
    fin = "ffd132" if cobalt else base
    dark_mask = "12316b" if cobalt else "422531"
    height = .313 if cobalt else .288 if clownfish else .366
    positions = [-.517, -.428, -.346, -.326, -.256, -.236, -.102, -.081, .024, .042,
                 .202, .218, .291, .308, .397, .481, .537, .573]
    rows = []
    n = 12
    for x in positions:
        scale = sqrt(max(.021, 1-((x+.008)/.567)**2))
        if x < -.41:
            scale *= .721
        row = []
        for k in range(n):
            a = k*tau/n
            y = .178*scale*cos(a)
            z = height*scale*sin(a)
            warp = .041*cos(4*z)*(1-abs(x)*1.72) + (.036*sin(9*z) if clownfish else -.146*z)
            row.append((x+warp, y, z))
        rows.append(row)
    body = sweep("鱼身", rows, base)
    for color in ("fff4df", dark_mask):
        body.data.materials.append(paint(color))
    for index, face in enumerate(body.data.polygons[:len(positions)*n-12]):
        band = index // n
        face.material_index = 0 if cobalt else 1 if band in (3, 7, 11) else 2 if band in (2, 4, 6, 8, 10, 12) else 0
    for sign in [-1, 1]:
        if cobalt:
            pebble("侧线", (-.104, sign*.131, .063), (.359, .046, .099), dark_mask, 8, 4, (0, -.231, 0))
            pebble("尾斑", (-.154, sign*.164, .092), (.164, .02, .044), "368ef4", 7, 4, (0, -.231, 0))
        blade("胸鳍", (.108, sign*.15, -.059), (-.13, sign*.235, -.133), .066, .036, fin, 5, .523)
        eye(.391, sign*.123, .044, .078, sign, 0)
    pebble("上鳍", (-.091, 0, height*.871), (.264, .042, .127), dark_mask if cobalt else base, 9, 4, (0, -.11, 0))
    pebble("腹鳍", (-.146, 0, -height*.895), (.209, .038, .072), base, 8, 4)
    pebble("吻部", (.533, 0, -.038), (.052, .061, .039), base, 6, 4)


def butterfly():
    fish("butterfly")


def tang():
    fish("tang")


def clown():
    fish("clown")


def tailfin(color, striped):
    rows = []
    for x, h, r in [(-.362, .142, .019), (-.323, .194, .038), (-.268, .195, .056),
                     (-.147, .119, .067), (-.041, .083, .067), (.081, .101, .064)]:
        rows.append([(x, r*cos(k*tau/10), h*sin(k*tau/10)) for k in range(10)])
    obj = sweep("扇形尾鳍", rows, color)
    if striped:
        obj.data.materials.append(paint("4d2a2c"))
        for face in obj.data.polygons[:10]:
            face.material_index = 1


def yellowtail():
    tailfin("ffd038", False)


def clowntail():
    tailfin("ff812b", True)


def turtle():
    pebble("腹甲", (0, 0, .04), (.886, .674, .291), "f3d78e", 21, 8)
    pebble("背甲", (0, 0, .156), (.862, .659, .431), "f8c165", 24, 10)
    # 盾片的弧面由同一个甲壳方程取得，片间自然露出一圈浅色边。
    def shield(coords, color):
        def surface(x, y, lift):
            return (x, y, .148+lift+.438*sqrt(max(0, 1-(x/.88)**2-(y/.682)**2)))
        x = sum(c[0] for c in coords)/len(coords)
        y = sum(c[1] for c in coords)/len(coords)
        rows = [[surface(x+r*(u-x), y+r*(v-y), delta) for u, v in coords]
                for r, delta in [(1, -.071), (.956, .005), (.782, .046), (.216, .068)]]
        sweep("盾片", rows, color)
    center = [(-.392, 0), (-.253, -.313), (.271, -.313), (.396, 0), (.271, .313), (-.253, .313)]
    shield(center, "cb7037")
    for k in range(12):
        def point(i, f):
            a = i*tau/12
            return (.865*f*cos(a), .665*f*sin(a))
        shield([point(k, .462), point(k, .965), point(k+.5, .96), point(k+1, .965), point(k+1, .462)],
               ["ba6531", "d48543", "bf7636"][k%3])
    for k in range(16):
        a = k*tau/16
        pebble("甲缘", (.806*cos(a), .613*sin(a), .149), (.107, .166, .068), "d39347", 8, 4, a)
    pipe("颈", [(.483, 0, .046), (.825, 0, .153), (1.072, 0, .231)], [.212, .164, .178], "85ac4f", 9)
    pebble("龟首", (1.048, 0, .237), (.342, .283, .258), "95c05d", 16, 9)
    pebble("下颌", (1.157, 0, .147), (.24, .24, .112), "f1d892", 12, 6)
    for side in [-1, 1]:
        eye(1.169, .251*side, .313, .094, side, 1)
        for j in range(3):
            pebble("面斑", (.932-.072*j, side*(.253-.027*j), .275+.037*sin(j)), .058-.009*j, "569452", 7, 4)
        pebble("鼻孔", (1.371, .067*side, .244), .021, "475f39", 6, 3)
        pebble("后鳍", (-.69, side*.583, -.102), (.163, .344, .067), "7fb350", 9, 5, .733*side)
        for i in range(3):
            pebble("趾斑", (-.58-.112*i, side*(.514+.078*i), -.043),
                   (.063, .081, .018), "588b47", 6, 3, .733*side)
    pipe("龟尾", [(-.738, 0, -.064), (-1.013, 0, -.074)], [.081, .018], "78a551", 7)


def flipper_piece(side):
    rows = []
    for x, y, w, h in [(0, -.065, .118, .091), (.04, .176, .182, .106), (.058, .361, .224, .093),
                       (-.042, .596, .199, .076), (-.174, .827, .138, .049), (-.326, .987, .035, .019)]:
        rows.append([(x + w*cos(k*tau/9), side*y, -side*h*sin(k*tau/9)) for k in range(9)])
    sweep("前鳍", rows, "b9ce70")
    # 每行鳞斑贴在同一截面的上弧面，末端随鳍面同步收窄。
    for i, (cx, y, w, z) in enumerate([(.04, .179, .182, .089), (.052, .339, .213, .079),
                                       (0, .491, .213, .071), (-.069, .648, .188, .059),
                                       (-.157, .797, .139, .04)]):
        for j in [-1, 1]:
            pebble("鳞斑", (cx+j*w*.354, side*y, z), (w*.312, .081, .022),
                   "639b47" if j == 1 else "79af4c", 6, 4, .194*i*side)


def flipper():
    flipper_piece(-1)


def flipper_far():
    flipper_piece(1)


globals()[ASSET_KIND.removeprefix("ocean_")]()
