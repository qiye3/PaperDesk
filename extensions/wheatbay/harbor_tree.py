"""纸帆港甜橘树。根颈为地面原点，正面朝 -Y。"""

import bpy
from math import cos, pi, sin, tau


def paint(name, rgb, roughness=0.75):
    def linear(value):
        value = int(value, 16) / 255
        return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4

    material = bpy.data.materials.new(name)
    material.diffuse_color = tuple(linear(rgb[i:i+2]) for i in (0, 2, 4)) + (1.0,)
    material.roughness = roughness
    return material


bark = paint("treeBark.栗木", "99552d")
roots = paint("treeRoot.根须", "ad6835")
twig = paint("treeTwig.短梗", "765028")
leaves = [paint(f"treeLeaf.{index}", color) for index, color in enumerate(
    ("396824", "4e8427", "65972a", "79a927", "90b82a", "afcf3b", "c9de50"))]
fruit = [paint("treeFruit.金橙", "ffa215", .32), paint("treeFruit.早橘", "ff7919", .35)]
snow = paint("snow.橘树积雪", "f1f9ff")
parts = []


def surface(name, rings, material):
    """依次缝合截面，两端封口，保留独立枝叶以便在 Blender 内微调。"""
    n = len(rings[0])
    vertices = [p for ring in rings for p in ring]
    faces = [tuple(reversed(range(n))), tuple(range(len(vertices)-n, len(vertices)))]
    for row in range(len(rings)-1):
        for step in range(n):
            a = row*n + step
            b = row*n + (step+1) % n
            faces.append((a, b, b+n, a+n))
    parts.append((name, vertices, faces, material))


def limb(name, path, material, n=8, flute=0):
    rings = []
    for x, y, z, radius in path:
        ring = []
        for j in range(n):
            angle = tau*j/n + z*.14
            span = radius * (1 + flute * cos(5*angle + z*.84))
            ring.append((x + span*cos(angle), y + span*sin(angle), z))
        rings.append(ring)
    surface(name, rings, material)


def outward(angle, distance, z, radius):
    return distance*cos(angle), distance*sin(angle), z, radius


limb("主干", [(0, 0, 0, .217), (.002, .003, .063, .216), (.007, 0, .148, .171),
              (.015, .003, .277, .142), (.005, .006, .483, .149), (-.029, 0, .645, .165),
              (-.045, 0, .801, .139), (.011, .013, 1.25, .071)], bark, 20, .086)
for i in range(6):
    a = i*tau/6 - 1.218 + .116*sin(i*2.38)
    tip = .296 + .039*sin(i*4.5)
    limb("盘根", [outward(a, tip, 0, .062), outward(a, tip-.008, .036, .069),
                 outward(a+.04, .192, .109, .092), outward(a+.09, .121, .217, .056),
                 outward(a+.124, .113, .32, .025)], roots if i % 2 else bark)
for i in range(5):
    a = .089 + tau*i/5
    limb("分枝", [outward(a, .035, .408, .076), outward(a, .149, .628, .097),
                 outward(a+.14, .349, .789, .081), outward(a+.217, .451, .999, .04)], bark)


def pillow(label, x, y, z, radius, height, material, phase):
    rings = []
    for layer in range(6):
        tilt = (layer - 2.5) * .543
        ring = []
        for side in range(10):
            angle = side*tau/10 + phase
            scallop = 1 + .076*cos(3*angle + phase) + .04*sin(5*angle)
            reach = radius*cos(tilt)*scallop
            ring.append((x + reach*cos(angle), y + reach*sin(angle),
                         z + height*(sin(tilt) + .045*cos(3*angle))))
        rings.append(ring)
    surface(label, rings, material)


def leaf(x, y, z, angle, length, width, fall, material):
    """叶片沿中脉向外翻卷，左右两翼合成鼓起的叶背。"""
    c, s = cos(angle), sin(angle)
    rings = []
    for t, span in ((0, .09), (.34, .913), (.68, 1), (.91, .55), (1, .039)):
        reach = length * t * cos(fall)
        lift = length * (.197*sin(pi*t) - t*sin(fall))
        bend = fall + (t-.5)*.959
        ring = []
        for lateral, up in ((1, 0), (0, .413), (-1, 0), (0, -.146)):
            dx = reach + up * width * span * sin(bend)
            dy = lateral * width * span
            ring.append((x+c*dx-s*dy, y+s*dx+c*dy, z+lift+up*width*span*cos(bend)))
        rings.append(ring)
    surface("折叶", rings, material)


# 低层树裙与上层树冠错开，叶簇从每个分枝的顶端向外披垂。
for count, offset, z, radius, height, hue, phase in (
        (8, .452, 1.047, .329, .326, 1, .134),
        (5, .291, 1.389, .343, .33, 3, .537),
        (1, .021, 1.632, .375, .277, 5, .11)):
    for i in range(count):
        a = phase + tau*i/count
        x, y = offset*cos(a), offset*sin(a)
        up = z + .044*sin(2.76*i)
        pillow("树冠", x, y, up, radius, height, leaves[hue], a)
        for tier in range(2):
            amount = 5 if count > 1 else 10
            for j in range(amount):
                turn = a + ((j-2)*.706 + tier*.29 if count > 1 else j*tau/amount)
                edge = radius * (.708 - tier*.451)
                base = up + height*(.684 + .273*tier)
                length = .327 + .025*cos(i*3.44 + j)
                slope = .918 - .551*tier + .104*sin(j*1.819 + phase)
                color = leaves[min(6, hue + tier + (j+i) % 2)]
                leaf(x+edge*cos(turn), y+edge*sin(turn), base, turn, length, .127, slope, color)
        if count < 8 or i % 2 == 0:
            pillow("冠雪", x, y, up+height*.953, radius*.806, .094, snow, a)


# 鲜橘果蒂中心内凹。短梗一端埋入树冠，两枚小叶盖住果梗交接处。
for j, (angle, reach, z, radius) in enumerate((
        (-2.194, .788, 1.12, .144), (-1.29, .759, 1.036, .148),
        (-.546, .682, 1.193, .132), (-1.786, .653, 1.571, .149),
        (-.93, .639, 1.499, .139), (.305, .757, 1.186, .142),
        (1.287, .711, 1.242, .149), (2.123, .627, 1.498, .141),
        (2.853, .754, 1.051, .142))):
    x, y = reach*cos(angle), reach*sin(angle)
    profile = ((.087, -.88), (.477, -.809), (.82, -.565), (1, -.103),
               (.946, .35), (.718, .689), (.413, .855), (.117, .798))
    limb("甜橘", [(x, y, z+radius*h, radius*r) for r, h in profile], fruit[j % 2], 12)
    top = z + radius*.828
    limb("果梗", [(x, y, top-.015, .021), (x, y, top+.049, .017),
                 (x-.144*cos(angle), y-.144*sin(angle), top+.135, .014)], twig, 6)
    for side in (-1, 1):
        leaf(x, y, top+.032, angle+side*1.252, .117 if side == 1 else .084,
             .041, -.177, leaves[3 if side == 1 else 5])


# 以常态树冠标定占地和高度，积雪跟随树冠缩放。
points = [p for _, vertices, _, mat in parts if mat != snow for p in vertices]
width = max(abs(p[0]) for p in points)
height = max(p[2] for p in points)
scale = .855 / width
for name, vertices, faces, material in parts:
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x*scale, y*scale, z*1.98/height) for x, y, z in vertices], [], faces)
    mesh.materials.append(material)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
