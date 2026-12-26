"""纸帆港林木、岸边和庭园。树根位于地面原点，枝叶按受光与季节分色。"""
from math import cos, pi, sin, tau
from random import Random

from garden_kit import (blossom, branch, buds, china, leaf, leafy, pebble, sandstone,
                        snow, tuft)
from quay_kit import box, frame, lathe, loft, material, oval, part, pole, rod, rope

ASSETS = (
    'grove_oak', 'grove_cedar', 'grove_birch', 'grove_shrub', 'grove_bush', 'grove_flowerbed',
    'grove_rockery', 'grove_bank', 'grove_lip', 'grove_pebbles', 'grove_reeds', 'grove_lotus',
    'grove_pad', 'grove_gravel', 'grove_sand', 'grove_wall', 'grove_stairs', 'grove_corner',
    'grove_post', 'grove_link', 'grove_paver', 'grove_step',
)

wood = ['754027', '945633', 'b77844', 'd1945b']
pine = ['1b5647', '286a50', '438755', '70a65d']
birch_bark = 'f9e4c7'
seeds = ['f4bd42', 'ed7343', 'fff2cd', 'f5f1d2', 'ec6282']


def greens(palette):
    return [material('foliage.' + str(i), color) for i, color in enumerate(palette)]


def drip(x, y, z, w, d, h):
    oval('枝梢积雪', x, y, z, w, d, h, snow(), 8, 4)


def roots(size, birch=False):
    rng = Random(11)
    for i in range(6):
        with frame(turn=i*1.047 + .071, scale=size*rng.uniform(.81, 1.18)):
            bark = 'af9274' if birch else wood[i % 2]
            branch('露在苔上的根', [(.052, 0, .285, .081), (.127, -.012, .167, .083),
                   (.188, .01, .08, .075), (.283, .055, .051, .043), (.36, .07, .002, .011)], bark, 7)
            if i % 2 == 0:
                tuft(.31, -.07, .004, .089, i)
            else:
                pebble(.27, -.09, .029, .08, .067, .053, sandstone[i % 5], i, 6)
                pebble(.35, -.12, .018, .05, .04, .027, 'd9c09d', i+1, 5)


def canopy(x, y, z, diameter, palette, turn=0):
    """每簇的底面、冠心和新梢分别着色。冠顶轮廓略起伏，不做满天碎叶。"""
    with frame(x, y, z, turn, diameter):
        oval('冠底', 0, 0, -.055, .485, .441, .343, palette[0], 10, 6)
        for k in range(8):
            a = k * tau/8
            r = .312 + .043*sin(a*3)
            lift = .065 + .074*sin(k*2.33)
            with frame(r*cos(a), r*sin(a), lift, turn=a):
                oval('云簇', 0, 0, 0, .237, .242, .217, palette[1], 7, 4)
                oval('亮叶团', .043, .013, .181, .171, .18, .15, palette[2], 6, 4)
                if k % 3 != 1:
                    leaf(.144, 0, -.021, .257, palette[3], .09, .61)
                    leaf(.131, 0, -.021, .201, palette[2], -.57, .45)
                    leaf(.135, 0, -.028, .211, palette[1], .81, .12)
        oval('蓬松冠顶', -.018, 0, .163, .392, .373, .255, palette[2], 9, 5)
        for k in range(5):
            a = k*2.4
            with frame(.209*cos(a), .21*sin(a), .319, turn=a):
                oval('顶芽', 0, 0, 0, .157, .143, .097, palette[3 if k % 2 else 2], 6, 3)
                leaf(.04, 0, .052, .132, palette[3], .26, .64)
        drip(0, 0, .366, .411, .389, .12)
        drip(.29, -.204, .194, .211, .227, .113)


def oak():
    colors = greens(['477534', '689837', '8abc3e', 'c4d949'])
    roots(1)
    branch('老橡树主干', [(0, 0, -.02, .202), (-.025, 0, .21, .15), (.059, .023, .475, .132),
           (.037, .018, .645, .118), (-.078, .042, .872, .108), (-.046, .033, 1.28, .089),
           (.058, .078, 1.62, .048)], wood[1], 11)
    for i in range(6):
        with frame(turn=i*tau/6):
            branch('纵向细纹', [(.158, -.012, .017, .028), (.116, .004, .22, .024),
                   (.108+.047*cos(i*tau/6), -.01, .404, .019), (.117, .008, .637, .012),
                   (.071, .017, .82, .004)], wood[2 if i % 2 else 0], 5)
    # 枝条在树冠内相交，透过下部留白能看到两级分叉。
    for j, (a, rise, extent, width) in enumerate([
        (-2.8, .89, .681, .632), (-.1, .918, .613, .594), (1.62, 1.145, .56, .779),
        (-1.38, 1.211, .458, .772), (2.77, 1.378, .472, .908), (.287, 1.449, .438, .851),
    ]):
        with frame(turn=a):
            branch('分叉', [(0, .025, rise-.471, .095), (.194, .023, rise-.344, .079),
                   (extent*.613, -.068, rise-.264, .071), (extent*.854, -.052, rise-.135, .049), (extent, 0, rise+.046, .031)], wood[j%2], 8)
            branch('侧枝', [(extent*.66, -.042, rise-.209, .045), (extent*.79, .087, rise-.112, .035),
                   (extent*.86, .19, rise+.061, .023)], wood[1], 7)
            canopy(extent, 0, rise+.111, width, colors, a*3)
    canopy(-.064, -.012, 1.719, 1.018, colors, .37)
    with frame(.062, -.089, .525, rx=1.33):
        oval('树瘤', 0, 0, 0, .071, .118, .05, wood[2], 8, 4)
        oval('年轮', 0, 0, .031, .047, .079, .024, wood[0], 8, 4)
    tuft(-.21, -.156, 0, .115, 7, True)


def birch():
    rng = Random(36)
    colors = greens(['577c30', '86a739', 'aec440', 'd9df65'])
    roots(.638, True)
    branch('白桦树干', [(0, 0, -.02, .125), (-.043, .023, .24, .082),
           (.03, -.006, .76, .063), (-.043, 0, 1.198, .058), (.06, .017, 1.682, .046),
           (-.052, -.015, 2.03, .024), (.047, 0, 2.219, .011)], birch_bark, 11)
    for k in range(14):
        z = .139 + .107*k
        x = .037*sin(7.8*z+2.01)
        with frame(x, 0, z, turn=k*2.364):
            b = max(.052, .095-z*.031)
            with frame(.0, -b*.76, 0, ry=.232*sin(k)):
                oval('桦皮横斑', 0, 0, 0, b*.821, b*.312, .018, '69462f', 8, 3)
                oval('桦皮小斑', -.013, .001, .032, b*.46, b*.29, .008, 'aa8058', 6, 3)
    for j in range(8):
        a = j * 2.4
        with frame(0, 0, 1.04 + j*.102, turn=a):
            r = .464 - .022*j
            branch('伸展的白枝', [(0, 0, 0, .043), (.126, -.028, .203, .032),
                   (.24, .012, .342, .025), (r, 0, .416, .013)], birch_bark, 7)
            for b in range(3):
                with frame(r-.063, 0, .404, turn=(b-1)*1.559, scale=1 if b==1 else .81):
                    branch('下垂嫩枝', [(0, 0, 0, .015), (.143, -.012, .032, .011),
                           (.256, .025, -.104, .009), (.319, .012, -.29, .004)], '8d733c', 5)
                    for k in range(9):
                        u = k/8
                        xx = .051+.288*u**.71
                        zz = .068-.312*u**2
                        size = rng.uniform(.147,.244)*(1-.31*u)
                        leaf(xx, 0, zz, size, colors[(j+b+k)%3+1], (-1)**k*1.033,
                             up=rng.uniform(-1.22,-.345), width=.37, drop=.055)
                    oval('叶心', .133, 0, -.002, .151, .093, .06, colors[1], 7, 3)
                    drip(.117, 0, .063, .143, .088, .037)
    tuft(-.168, -.111, 0, .162, 9)


def cedar_bough(length, lift, tint, bend, spread):
    """薄片下弯、叶尖上卷，横截面处保留一道中脊。"""
    def limb(t, width, h, weight):
        r = length * spread * width
        x = length * t
        z = lift + h*bend
        return [(x, r*cos(a*tau/8), z+weight*(sin(a*tau/8)+.14*cos(4*a*tau/8))) for a in range(8)]
    loft('松针羽片', [limb(.08, .081, .514, .022), limb(.31, .16, .338, .056),
         limb(.61, .213, .143, .064), limb(.823, .181, .065, .048),
         limb(.952, .114, .059, .037), limb(1, .028, .104, .017)], tint, True)
    for j in (-1, 1):
        with frame(length*.49, j*length*.07, lift+.21*bend, turn=j*.281):
            leaf(0, 0, 0, length*.416, tint, 0, -.201, .207, .29)


def cedar():
    colors = [material('fir.'+str(i), c) for i, c in enumerate(pine)]
    roots(.8)
    branch('赤松主干', [(0, 0, -.025, .154), (-.005, .012, .226, .097),
           (0, 0, .674, .083), (0, 0, 1.936, .024)], wood[1], 9)
    for k in range(5):
        width = .733 - k*.109
        bottom = .368+k*.291
        count = 14-k
        tint = colors[min(3, k)]
        lathe('松枝内层', 0, 0, [(bottom+.006, .13*width), (bottom+.112, .642*width),
              (bottom+.22, .431*width), (bottom+.445, .128*width), (bottom+.537, .021)],
              tint, count)
        for i in range(count):
            a = tau*i/count + k*.709
            with frame(turn=a):
                cedar_bough(width*(1+.071*sin(4*a)), bottom+.034*sin(3.2*a), tint, 1+.11*cos(a*3), 1+k*.12)
        lathe('积雪苫帽', 0, 0, [(bottom+.168, .39*width), (bottom+.135, .76*width),
              (bottom+.221, .691*width), (bottom+.478, .164*width), (bottom+.567, .027)],
              snow(), count)
    lathe('松针顶梢', 0, 0, [(1.769, .077), (1.808, .082), (1.931, .056),
          (2.094, .024), (2.133, .011)], colors[3], 9)
    for x,y,size in [(-.165, -.174, .114), (-.254, -.14, .076)]:
        lathe('蘑菇柄', x, y, [(0, .23*size), (size, .18*size)], 'fff1c7', 6)
        oval('栗色菇盖', x, y, size, .619*size, .62*size, .363*size, 'd68b42', 8, 4)


def thicket(sphere):
    for i in range(6):
        a = tau*i/6 + .1
        length = (.478 if sphere else .562) * (1 + .09*cos(3*a))
        with frame(turn=a):
            oval('枝叶团', .55*length, 0, .206, length*.51, length*.53, .19, leafy[i%2], 8, 4)
            for k in range(4):
                leaf(length*.627, 0, .067+k*.053, .241, leafy[1+(i+k)%3],
                     (-1)**k*.418, .58+k*.194, .39, .16)
            drip(.35*length, 0, .436, .192, .148, .083)
    oval('叶丛', 0, 0, .313, .338, .319, .142, '619a35', 8, 4)


def shrub():
    thicket(True)
    for i in range(5):
        with frame(turn=i*2.399):
            buds(.239, 0, .393 + .07*sin(2*i), .176, ['7a8dcd', '8fc7ea', 'a8b7f8'][i%3], 7)
    buds(0, .028, .538, .172, '819be7', 9)
    tuft(-.3, -.29, 0, .119, 4, True)


def bush():
    thicket(False)
    bloom = material('petal', 'fff4c5')
    for k in range(7):
        with frame(turn=k*2.39):
            r = (.333+.018*cos(k)) if k else 0
            h = .437+.06*sin(k) if k else .546
            rod('花柄', (.15, 0, .206), (r, 0, h), .012, leafy[1], 5)
            blossom(r, 0, h, .143 if k%2 else .132, bloom, pi*.5, .6 if k else .19, 6)


def flowerbed():
    rng = Random(613)
    for k in range(15):
        with frame(turn=k*2.39996):
            r = .38*(k/15)**.5
            h = .186 + (.233 if k < 5 else .166)*rng.random()
            tuft(r, 0, 0, .115 if k%2 else .136, k)
            branch('小花茎', [(r, 0, 0, .014), (r, -.02, .139, .012),
                   (r+.037, .02, h, .01)], '548334', 5)
            leaf(r, 0, .085, .149, '78ad35', 1.188, .77)
            leaf(r, 0, .139, .134, '659938', -1.631, .691)
            blossom(r+.037, .02, h, .088 if k % 3 else .103, seeds[k%5], pi*.5, .42, 7 if k%2 else 4)
            if k%3==0:
                drip(r, 0, .137, .113, .1, .056)


def rockery():
    for k, (x, y, w, d, h, tint) in enumerate([
        (.056, .097, .301, .32, .312, '938474'), (.32, -.067, .246, .193, .15, 'b09f8f'),
        (-.269, -.052, .166, .21, .15, 'baaa94'), (-.105, -.249, .166, .113, .063, 'd3bf9e'),
        (.203, -.281, .094, .087, .056, 'b29c83')]):
        pebble(x, y, h*.69, w, d, h, tint, 8+k, 8)
        pebble(x, y, h*1.401, w*.74, d*.66, h*.346, ['9eaf4b','7f9c40'][k%2], 8+k, 8)
        drip(x, y, h*1.701, w*.69, d*.621, h*.169)
        if k==0:
            for i in range(7):
                with frame(x, y, .369, turn=i*2.411):
                    oval('青苔', .197, 0, .059+.053*sin(i), .091, .087, .043, leafy[i%3+1], 6, 3)
    for k in range(7):
        a = k*1.419
        tuft(-.239+.117*cos(a), -.212+.073*sin(a), .018, .079+.051*(k%2), k, k%3==0)
    for i in (-1,0,1):
        with frame(-.298, .088, 0, turn=i*1.13):
            rod('高草', (0,0,0), (.067, 0, .365), .008, leafy[0], 5)
            leaf(.027, 0, .121, .149, leafy[2], .51, .75)
            leaf(.044, 0, .191, .124, leafy[3], 1.93, .71)
            blossom(.067, 0, .365, .053, 'f3bf37', -.311, .91)


def ledge(profile, soil):
    # 与河口和地标共用的岸坡。两种剖面同相位，压扁后也可做步道的踏石。
    n = 64 if soil else 40
    loops = []
    for r, h in profile:
        ring = []
        for k in range(n):
            a = k*tau/n
            ripples = 1 + .056*sin(a*3+.5) + .032*cos(a*5-.3) + .022*sin(a*8)
            groove = .017*cos(a*16+sin(a*5)+h*.31) if soil else 0
            d = r*(ripples+groove)
            ring.append((d*sin(a), -d*cos(a), h))
        loops.append(ring)
    loft('泥岩层' if soil else '草坡', loops, 'd89455' if soil else '93c14d', True)


def bank():
    ledge([(.867, 0), (.94, .029), (.984, .116), (1, .296),
           (.966, .853), (.918, .96), (.784, 1)], True)


def lip():
    ledge([(.86, 0), (.953, .044), (.997, .25), (1, .463), (.967, .741),
           (.891, .941), (.76, 1), (.51, 1)], False)


def pebbles():
    pebble(0, 0, .039, .171, .166, .12, '919981', 47, 7)
    pebble(.114, -.11, .021, .088, .091, .088, 'c1b89a', 33, 6)
    pebble(-.112, -.1, .011, .071, .062, .057, 'd4c5a3', 64, 7)


def reeds():
    pebbles()
    for i in range(3):
        x, y = .129*(i-1), .054*cos(i*3.114)
        for j in range(6):
            with frame(x, y, .016, turn=j*2.399+i*5):
                h = .265 + .081*cos(i+j*2)
                branch('香蒲长叶', [(0,0,0,.021), (.03, .012, h*.661, .032),
                       (.112, 0, h*1.151, .019), (.172,.017,h*1.182,.003)], leafy[(i+j)%4], 4)
        h = [.438,.607,.532][i]
        with frame(x, y, .026, ry=(i-1)*.162,rx=i*.049):
            pole('细茎', 0, 0, 0, h+.201, .012, '7d9f3f', 5)
            lathe('绒穗', 0, 0, [(h, .016), (h+.021, .038), (h+.158, .038), (h+.183, .014)],
                  ['a45a25','9c4927','c47936'][i], 7)
            drip(.008, 0, h+.187, .035, .031, .029)


def pad():
    n=18
    points = []
    for k in range(n):
        a = .191 + (tau-.433)*k/(n-1)
        r = .358 * (1+.045*cos(5*a))
        points.append((r*cos(a), r*sin(a), .041+.015*cos(4*a)))
    path = [(0,0,.021)]+points
    length = len(path)
    bottom = [(x,y,z-.017) for x,y,z in path]
    faces = []
    for i in range(1, n):
        faces.extend([(0,i,i+1),(length,length+i+1,length+i)])
    for i in range(length):
        j = (i+1)%length
        faces.append((j,i,i+length,j+length))
    part('缺口荷叶', path+bottom, faces, '67a647', smooth=True)
    for k in range(1,n,3):
        x,y,z = points[k]
        rod('叶脉', (0,0,.023), (.89*x,.89*y,z+.001), .0047, '96c55a', 4)


def lotus():
    pad()
    for n, lift, color, spread in [(9,.361,'ffd9d2',.182), (7,.827,'ff9fb7',.163), (5,1.174,'fff4e0',.123)]:
        for k in range(n):
            with frame(turn=k*tau/n+.218*n):
                leaf(.017,0,.042,spread,color,0,lift,.32,-.024)
    oval('莲蓬', 0,0,.157,.041,.041,.033,'ffc948',7,4)


def gravel():
    box('细碎石底', 0, 0, .017, 1,1,.035,'b8af98',.006)
    for k in range(8):
        a = k*2.4
        r = .329 if k else 0
        with frame(r*cos(a), r*sin(a), .032, turn=.463+a):
            pebble(0, 0, .002, .159, .128, .043, ['d7d2bd','f5e7d3','f3dcba'][k%3], k*19, 7, True)


def sand():
    box('沙地', 0, 0, .017, 1,1,.035,'f2d28e',.004)
    for i in range(6):
        a=i*2.399
        r=.261+.169*sin(i*.367)
        oval('沙砾', r*cos(a), r*sin(a), .034, .033, .024, .016, ['e0b36b','ffebbe'][i%2], 5, 3)


def wall():
    box('岸基', 0, .366, .15, 1.051, 1.226, .603, 'ccac85', .015)
    box('挡水条石', 0, -.252, .106, .987, .177, .244, 'c39872', .011)
    box('石檐', 0, -.268, .313, .981, .149, .186, material('quayStone','e4bb89'), .014)
    box('砌顶石', 0, -.071, .451, 1.006, .557, .148, 'f8d8a6', .018)


def stairs():
    box('石阶背墙', 0, .366, .15, 1.051, 1.226, .603, 'ccac85', .015)
    for n in range(5):
        box('临水石阶', 0, -.258-n*.227, .424-n*.117, 1.041, .252, .137, 'ffe0af', .017)


def corner():
    wall()
    box('石栏', 0, -.772, .254, 1, .714, .428, 'e5be8f', .029)
    box('石栏末端', 0, -1.262, .179, 1, .377, .309, 'd9a876', .028)
    box('石栏盖板', 0, -.762, .457, 1.019, .737, .066, 'f0d09d', .014)


def post():
    lathe('系缆柱', 0,0,[(0,.131), (.034,.138), (.085,.132), (.103,.083),
          (.342,.085), (.39,.096), (.42,.092)],'a66736',9)
    lathe('铸铁箍', 0,0,[(.018,.133), (.038,.142), (.061,.138), (.079,.115)],'544437',9)
    metal = material('mooring.brass','df9b36',.42)
    lathe('黄铜柱头', 0,0,[(.354,.095),(.387,.118),(.413,.116),(.427,.079)],metal,10)
    oval('铜球', 0,0,.478,.107,.106,.094,metal,10,6)
    drip(0,0,.562,.098,.099,.028)


def link():
    path = [(j/16,0,-.246*sin(j*pi/16)) for j in range(17)]
    rope('下垂的麻绳', path, (0,1,0), .0277, 'bc8747', 6)


def paver():
    box('广场地基',0,0,.186,1.007,.471,.512,'bc946f')
    box('磨圆砖面',0,0,.447,.981,.452,.054,material('tile','f5d9ac'),.012)


def step():
    loops=[]
    for r,h in [(.878,0), (1,.014), (.972,.037), (.91,.049)]:
        loops.append([((r+.053*sin(3*k*tau/14))*cos(k*tau/14),
                       (r+.06*sin(5*k*tau/14))*sin(k*tau/14),h) for k in range(14)])
    loft('踏脚石',loops,material('tile','ffda94'),True)


def distant_cedar():
    colors = [material('fir.'+str(i), c) for i, c in enumerate(pine)]
    lathe('树干', 0, 0, [(0,.147),(.611,.082)], wood[1], 7)
    for k in range(5):
        radius = .737 - k*.11
        z = .368 + k*.291
        n = 18 - 2*k
        loops = []
        for r, h in [(.91,.025), (1,.112), (.533,.233), (.103,.526)]:
            ring=[]
            for i in range(n):
                angle = tau*i/n + k*.709
                scallop = (1-.147*(i%2))*(1+.041*cos(5*angle))
                ring.append((r*radius*scallop*cos(angle), r*radius*scallop*sin(angle), z+h+.043*(i%2)))
            loops.append(ring)
        loft('远景枝叶',loops,colors[min(3,k)],True)
        lathe('积雪',0,0,[(z+.155,.826*radius),(z+.251,.611*radius),(z+.57,.021)],snow(),7)


def distant_oak():
    colors = greens(['477534','689837','8abc3e','c4d949'])
    branch('树干',[(0,0,.002,.163),(.04,.02,.688,.132),(-.052,.026,1.28,.08)],wood[1],7)
    for k,(a,h,r,w) in enumerate([(-2.8,.998,.681,.349),(-.1,1.02,.613,.324),(1.62,1.24,.56,.438),
                                  (-1.38,1.32,.458,.449),(2.77,1.489,.472,.503),(.287,1.56,.438,.482),
                                  (3.02,1.719,.064,.543)]):
        with frame(turn=a):
            if k<4:
                branch('侧枝',[(0,0,h-.56,.083),(r*.68,0,h-.303,.056),(r,0,h,.035)],wood[k%2],5)
            oval('树冠',r,0,h,w,w*.982,w*.761,colors[1],8,4)
            oval('嫩芽',r,0,h+w*.416,w*.9,w*.871,w*.611,colors[3 if k==6 else 2],7,4)
            oval('积雪',r,0,h+w*.69,w*.714,w*.67,w*.357,snow(),7,3)


def distant_birch():
    colors = greens(['577c30','86a739','aec440','d9df65'])
    branch('白桦',[(0,0,0,.109),(.03,0,.746,.068),(-.041,0,1.214,.046),
           (.023,.018,2.218,.022)],birch_bark,7)
    for i in range(8):
        with frame(0,0,1.04 + i*.102,turn=i*2.4):
            r=.481-i*.022
            rod('白枝',(0,0,0),(r,0,.423),.026,birch_bark,5)
            oval('叶梢',r+.069,0,.376,.246,.281,.117,colors[2],7,4)
            for side in (-1,1):
                leaf(r+.201,0,.373,.337,colors[1 if side==1 else 3],side*1.18,-.856,.471,.083)
            oval('积雪',r+.075,0,.462,.191,.201,.061,snow(),6,3)


def distant_bush():
    bloom = material('petal','fff4c5')
    for i in range(7):
        a=i*2.39
        r=.279 if i else 0
        h=.22 if i else .333
        x,y = r*cos(a),r*sin(a)
        oval('矮丛',x,y,h,.287,.302,.207,leafy[1+i%2],7,4)
        oval('花',x,y,h+.21,.133,.117,.072,bloom,7,3)
        oval('积雪',x,y,h+.224,.214,.202,.092,snow(),6,3)


def build():
    kind = ASSET_KIND.removeprefix('grove_')
    globals()[('distant_' if DISTANT else '') + kind]()


build()
