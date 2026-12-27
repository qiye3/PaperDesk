"""风车湾北岸的常雪山脉。原点在山脚，X 向东，-Y 为临湖的南坡。"""

import bpy
from math import cos, sin, tau
from random import Random


def paint(label, hex_color, roughness=.83):
    def linear(value):
        c = int(value, 16) / 255
        return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4

    mat = bpy.data.materials.new("alpine." + label)
    mat.diffuse_color = tuple(linear(hex_color[i:i+2]) for i in (0, 2, 4)) + (1.0,)
    mat.roughness = roughness
    return mat


winter = globals().get("WINTER_RIDGE", False)
rock = [paint("花岗岩" + str(i), col) for i, col in enumerate(
    ("716d80", "908697", "a79598", "baa59d", "72697a"))]
powder = paint("万年雪", "fffaf4", .64)
firn = paint("积雪背光面", "c4ddf5", .72)
ice = [paint("冰瀑" + str(i), col, .42) for i, col in enumerate(
    ("449dc5", "75c6dc", "a4e0ef", "d5f6ff"))]
bark = paint("云杉树皮", "72492f")
fir = [paint("云杉" + str(i), col) for i, col in enumerate(("145245", "206653", "38815b"))]
moss = firn if winter else paint("苔坡", "728c47")
rng = Random(20813)


def piece(name, vertices, faces, material, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(material)
    if smooth:
        for face in mesh.polygons:
            face.use_smooth = True
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)


def loft(name, rings, material, smooth=True):
    count = len(rings[0])
    vertices = [point for ring in rings for point in ring]
    faces = [tuple(reversed(range(count))), tuple(range(len(vertices)-count, len(vertices)))]
    for row in range(len(rings)-1):
        for side in range(count):
            a = row*count + side
            b = row*count + (side+1) % count
            faces.append((a, b, b+count, a+count))
    piece(name, vertices, faces, material, smooth)


def pebble(name, x, y, z, w, d, h, material, n=8):
    phase = rng.random() * tau
    rings = []
    for up, span in ((-.94, .45), (-.38, 1), (.43, .87), (.92, .41)):
        ring = []
        for k in range(n):
            a = tau*k/n + phase + up*.16
            r = span * (1 + .096*cos(3*a + phase))
            ring.append((x+w*(r*cos(a)+.121*up), y+d*r*sin(a), z+h*(up+.059*sin(2*a))))
        rings.append(ring)
    loft(name, rings, material)


def summit(label, x, y, w, depth, height, lean, tone, snowline=.596, n=24, hook=0):
    """纵向棱脊贯通山体。积雪沿同一断面下垂，迎风面收尖，背风面形成悬檐。"""
    phase = rng.random()*tau
    flutes = []
    for j in range(n):
        a = (j+rng.uniform(-.18, .18))*tau/n
        spur = .117*cos(3*a+phase) + .087*sin(5*a-phase)
        rib = (1 if j % 2 else -1) * rng.uniform(.035, .126)
        line = (snowline * .581 if winter else snowline) + .091*cos(3*a+phase) + .065*sin(5*a-phase) + rng.uniform(-.057, .053)
        flutes.append((a, 1+spur+rib, line))

    def vertex(j, t, shell=0, extra=0):
        a, radius, _ = flutes[j]
        radius *= (1-t)**.803 * (1-.123*sin(t*6.25))
        radius += .01 + shell
        a += .143*t + .034*sin(8*t+phase)
        overhang = hook * max(0, t-.78)**2 / .0484
        east = x + w*radius*cos(a) + lean*t + overhang
        north = y + depth*radius*sin(a) + .13*sin(t*4.206)
        relief = .027*height*sin(3*a+phase+2*t)*sin(3.14159*t)
        return east, north, t*height + relief + extra

    levels = (0, .108, .24, .386, .521, .63, .769, .879, .972, 1)
    loft(label, [[vertex(j, t) for j in range(n)] for t in levels], rock[tone])

    # 第一圈雪缘向岩壁内部收进，第二圈反翘，形成被风吹厚的白色卷边。
    rings = []
    for fraction, shell, lift in ((0, -.012, -.048), (0, .012, -.071), (.056, .039, -.021),
                                  (.181, .048, .038), (.416, .045, .065), (.698, .04, .079),
                                  (.911, .039, .083), (.99, .027, .103), (1, .008, .12)):
        ring = []
        for j, (_, _, line) in enumerate(flutes):
            t = line + (1-line)*fraction
            ring.append(vertex(j, t, shell, lift))
        rings.append(ring)
    loft(label+"·雪檐", rings, powder)


# 左侧主峰的偏斜峰顶与两侧渐低的肩峰共同勾出天际线。
summit("风钩峰", -2.61, .435, 4.563, 2.391, 9.846, .579, 1, .597, 36, .765)
summit("西肩", -6.612, .667, 2.943, 2.217, 6.883, -.594, 2, .548, 28)
summit("西岬", -8.719, .243, 2.023, 2.023, 4.524, -.427, 1, .563, 20)
summit("大垭口", 1.702, .908, 3.208, 2.037, 6.956, .672, 1, .541, 28)
summit("冰斗后壁", 5.26, 1.96, 2.886, 1.356, 4.472, .537, 2, .364, 24)
summit("东岭", 8.349, .782, 2.469, 2.028, 5.838, -.376, 2, .561, 24)
summit("东岬", 9.684, .258, 1.432, 1.827, 3.517, .11, 1, .651, 20)
for x, y, w, depth, height, lean, tone in (
        (-8.254, -.823, 1.626, 1.173, 3.091, .431, 3),
        (-6.157, -.961, 2.128, 1.367, 4.376, .596, 1),
        (-4.392, -.609, 2.217, 1.419, 6.633, .927, 2),
        (-3.185, -1.581, 1.658, 1.134, 3.057, -.326, 3),
        (-1.358, -1.097, 1.918, 1.362, 5.349, -.927, 1),
        (.26, -1.751, 1.677, 1.114, 2.872, -.506, 2),
        (1.908, -.976, 2.493, 1.48, 4.504, -.668, 2),
        (3.491, -.598, 1.331, 1.336, 3.989, -.343, 1),
        (3.903, -1.945, 1.393, 1.129, 2.219, -.436, 2),
        (7.385, -.902, 1.573, 1.406, 3.662, .469, 1),
        (8.226, -1.942, 1.346, 1.033, 2.526, .403, 2),
        (9.676, -.943, 1.177, 1.086, 2.161, -.259, 3)):
    summit("支脊", x, y, w, depth, height, lean, tone, .654, 16)


# 冰瀑沿山坳转折三次，末端位于世界坐标 (6, -14.03)，与山前湖相接。
flow = [
    (5.448, 1.736, 4.497, 1.18), (5.346, 1.039, 4.095, 1.256),
    (5.254, .811, 3.846, 1.207), (5.04, .462, 3.164, 1.009),
    (5.086, .154, 2.963, .92), (5.293, -.347, 2.813, 1.052),
    (5.449, -.534, 2.607, .998), (5.824, -.977, 1.637, 1.124),
    (5.899, -1.371, 1.46, 1.271), (5.812, -1.668, 1.372, 1.326),
    (5.706, -1.988, 1.13, 1.241), (5.892, -2.542, .47, 1.206),
    (6.027, -3.022, .261, 1.061), (6.031, -3.565, .028, .876),
]
for channel in range(13):
    middle = (channel-6) / 6
    rings = []
    streak = rng.uniform(-.062, .068)
    for index, (x, y, z, width) in enumerate(flow):
        cx = x + width*middle + .057*cos(1.29*index + channel)
        cy = y + .043*sin(index + channel)
        cz = z + (.225*middle**2 + streak + .057*sin(index*.732 + channel)) * (1-index*.056)
        span = width*.116
        # 截面从下方向右、向上绕行，法线与冰川南行方向一致。
        rings.append([(cx+span*u, cy, -.154 if up is None else cz+up) for u, up in
                      ((-1, None), (1, None), (1, -.084), (.58, .023), (-.26, .069), (-.93, .008))])
    loft("蓝冰流纹", rings, ice[(1, 3, 2, 1, 2, 0, 2, 3, 2, 1, 2, 3, 1)[channel]])

for x, y, w, h in ((-7.964, -1.205, 2.77, .553), (-5.217, -1.75, 2.244, .755),
                   (-2.451, -1.934, 2.873, .426), (1.547, -1.993, 3.133, .613),
                   (8.898, -1.627, 2.087, .517)):
    pebble("松林草甸", x, y, .04, w, 1.35, h, moss, 14)


def spruce(x, y, size, snow):
    angle = rng.random()*tau
    n = 10

    def whorl(z, radius, drop=0):
        ring = []
        for i in range(n):
            a = tau*i/n + angle
            tip = i % 2
            r = radius * size * (.703 if tip else 1)
            ring.append((x+r*cos(a), y+r*sin(a), size*(z - (1-tip)*drop)))
        return ring

    loft("杉干", [whorl(0, .057), whorl(.781, .029)], bark)
    for tier in range(4):
        base = .243 + tier*.177
        span = .249 - tier*.039
        peak = base + .411 - tier*.026
        angle += .677
        loft("云杉枝轮", [whorl(base, span*.804, .061), whorl(base+.041, span, .092),
                          whorl(base+.113, span*.728, .041), whorl(peak, .009)], fir[min(2, tier)])
        if winter or (snow and tier >= 1):
            loft("枝上雪", [whorl(base+.094, span*.746, .063), whorl(base+.126, span*.805, .081),
                           whorl(base+.212, span*.535, .028), whorl(peak+.034, .012)], firn if tier == 1 else powder)


# 谷口留空，林线在两侧山肩处升高。
for x, y, size in (
        (-10.425, -.477, 1.927), (-9.94, -1.463, 2.448), (-9.149, -1.829, 1.628),
        (-8.627, -2.061, 2.938), (-7.776, -2.361, 1.973), (-6.141, -2.184, 2.691),
        (-5.437, -2.604, 1.842), (-4.459, -2.341, 2.321), (-3.692, -2.648, 1.581),
        (-2.027, -2.583, 2.298), (-1.047, -2.361, 3.217), (-.286, -2.732, 1.863),
        (.949, -2.774, 2.464), (1.734, -2.592, 1.627), (2.719, -2.476, 2.127),
        (3.468, -2.981, 1.317), (7.894, -2.735, 1.916), (8.977, -2.461, 2.619),
        (9.549, -2.654, 1.582), (10.056, -1.948, 2.127), (10.468, -.944, 2.434)):
    spruce(x, y, size, size > 1.738)

for cluster in range(28):
    x = -10.42 + cluster*.744
    if 4.761 < x < 7.274:
        continue
    y = -2.995 + .0118*x*x + rng.uniform(-.225, .159)
    r = rng.uniform(.316, .681)
    for j in range(3):
        radius = r*(1-.264*j)
        east = x+(j-1)*.325
        north = y-j*.193
        pebble("冰碛石", east, north, radius*.219, radius, radius*.798, radius*.879, rock[(cluster+j) % 4])
        if winter or (radius > .526 and j == 0):
            pebble("岩顶残雪", east, north, radius*.923, radius*.741, radius*.624, radius*.212, powder)
