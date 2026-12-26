"""风车湾木作与园艺母件。坐标采用 Blender 的 Z 向上，门面朝 -Y。"""

from contextlib import contextmanager
from math import cos, sin, pi, tau
from random import Random

import bpy
from mathutils import Euler, Matrix, Vector


PAINT = {
    "cream": "fff0c8", "ivory": "fffbdf", "plaster": "f8e7bf", "cement": "ab8f74",
    "stone": "c7ad8d", "sand": "e1c79c", "cedar": "b7753c", "oak": "d4934e",
    "timber": "8d512a", "beam": "653920", "ink": "2c4850", "gold": "f2ae43",
    "pine": "488378", "verdigris": "2e7571", "patina": "539587", "mint": "7bb283",
    "mintLight": "8abe87", "mintShade": "548965", "blue": "4d979f", "slate": "365f70",
    "brick": "b5492e", "coral": "e5603c", "tile": "d46b37", "terra": "b3542f",
    "clay": "e38245", "barn": "b8422b", "barnLight": "ce5433", "barnShade": "89311d",
    "glass": "31585b", "glass.lantern": "ffcd68", "glass.greenhouse": "8ccdc8",
    "snow": "f1f8ff", "snow.shadow": "d3eaf2", "soil": "75422b", "furrow": "95532e",
    "husk": "c58332", "straw": "e9a739", "wheat": "ffce54", "sheaf": "ffde7e",
    "leaf": "64962c", "leafLight": "97bd34", "leafDark": "46772d", "lime": "c0d543",
    "treeLeaf.low": "437e33", "treeLeaf.mid": "699731", "treeLeaf.light": "90b83a",
    "treeLeaf.tip": "b5d339", "apple": "ee4d26", "petal": "fb806c", "sun": "ffbe24",
    "pollen": "ffdd46", "eye": "231918", "carrot": "ff7920", "grain": "ffffff",
}


class Kit:
    """每次导出使用独立的材质和局部坐标，源文件中保留零件及倒角修改器。"""

    def __init__(self):
        self.materials = {}
        self.frame = Matrix.Identity(4)
        self.rng = Random(417)

    def paint(self, name):
        if name not in self.materials:
            rgb = PAINT[name]
            def linear(pair):
                c = int(pair, 16) / 255
                return c / 12.92 if c <= .04045 else ((c+.055)/1.055)**2.4

            mat = bpy.data.materials.new(name)
            mat.diffuse_color = tuple(linear(rgb[k:k+2]) for k in (0, 2, 4)) + (1.0,)
            mat.roughness = .36 if name.startswith("glass") or name in ("gold", "apple") else .74
            if name == "gold":
                mat.metallic = .37
            self.materials[name] = mat
        return self.materials[name]

    @contextmanager
    def local(self, x=0, y=0, z=0, yaw=0, size=1, pitch=0, roll=0):
        prior = self.frame
        rotation = Euler((pitch, roll, yaw), "XYZ").to_matrix().to_4x4()
        self.frame = prior @ Matrix.Translation((x, y, z)) @ rotation @ Matrix.Scale(size, 4)
        try:
            yield self
        finally:
            self.frame = prior

    def mesh(self, name, points, faces, color, smooth=False, bevel=0):
        world = [self.frame @ Vector(point) for point in points]
        center = sum(world, Vector()) / len(world)
        data = bpy.data.meshes.new(name)
        data.from_pydata([v-center for v in world], [], faces)
        data.materials.append(self.paint(color))
        if smooth:
            for polygon in data.polygons:
                polygon.use_smooth = True
        data.update()
        obj = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(obj)
        obj.location = center
        if bevel:
            edge = obj.modifiers.new("手工磨边", "BEVEL")
            edge.width = bevel * self.frame.to_scale().x
            edge.segments = 1
            edge.limit_method = 'ANGLE'
            edge.angle_limit = .64
            edge.harden_normals = True
        return obj

    def loft(self, name, rings, mat, smooth=True, bevel=0):
        n = len(rings[0])
        vertices = [p for ring in rings for p in ring]
        faces = [tuple(reversed(range(n))), tuple(range(len(vertices)-n, len(vertices)))]
        for row in range(len(rings)-1):
            for side in range(n):
                a = row*n + side
                b = row*n + (side + 1) % n
                faces.append((a, b, b+n, a+n))
        return self.mesh(name, vertices, faces, mat, smooth, bevel)

    def box(self, x, y, z, w, d, h, mat, bevel=0, name="木板"):
        ring = [(x+a*w*.5, y+b*d*.5) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        rings = [[(u, v, z+s*h*.5) for u, v in ring] for s in (-1, 1)]
        return self.loft(name, rings, mat, False, bevel)

    def slab(self, profile, y, d, mat, bevel=0, name="立面"):
        # 从正面看截面按逆时针绘制。+Y 后面在前一圈，-Y 正面在后一圈。
        rings = [[(x, y+side*d/2, z) for x, z in profile] for side in (1, -1)]
        return self.loft(name, rings, mat, False, bevel)

    def lathe(self, x, y, profile, mat, n=12, name="旋木", smooth=True):
        rings = [[(x+r*cos(tau*i/n), y+r*sin(tau*i/n), z) for i in range(n)] for r, z in profile]
        return self.loft(name, rings, mat, smooth)

    def pole(self, x, y, z, r, h, mat, n=10, name="圆柱"):
        return self.lathe(x, y, [(r, z-h/2), (r, z+h/2)], mat, n, name)

    def oval(self, x, y, z, w, d, h, mat, n=7, bands=4, name="圆雕"):
        rings = []
        for row in range(bands):
            a = ((row+.31) / (bands-.38) - .5) * pi
            rings.append([(x+w*cos(a)*cos(tau*i/n), y+d*cos(a)*sin(tau*i/n), z+h*sin(a)) for i in range(n)])
        return self.loft(name, rings, mat)

    def beam(self, p, q, w, d, mat, bevel=0, name="横梁"):
        # 锁定木方的一条轴，保证坡顶梁、斜撑和门框的外表面共面。
        a, b = Vector(p), Vector(q)
        direction = (b-a).normalized()
        up = Vector((0, 1, 0)) if abs(direction.y) < .999 else Vector((0, 0, 1))
        lateral = up.cross(direction).normalized()*w*.5
        outward = direction.cross(lateral).normalized()*d*.5
        rings = [[origin + i*lateral + j*outward for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                 for origin in (a, b)]
        return self.loft(name, rings, mat, False, bevel)

    def wire(self, p, q, r, mat, n=6, name="拉索"):
        a, b = Vector(p), Vector(q)
        direction = (b-a).normalized()
        edge = direction.orthogonal().normalized()*r
        face = direction.cross(edge)
        rings = [[v + edge*cos(i*tau/n) + face*sin(i*tau/n) for i in range(n)] for v in (a, b)]
        return self.loft(name, rings, mat)

    def rim(self, x, y, z, radius, profile, mat, n=24, name="环檐"):
        # profile 是闭合环剖面的半径偏移、高度偏移，顺序为外下、外上、内上、内下。
        points = []
        faces = []
        sides = len(profile)
        for i in range(n):
            angle = tau*i/n
            for j, (r, rise) in enumerate(profile):
                points.append((x+(radius+r)*cos(angle), y+(radius+r)*sin(angle), z+rise))
                a, b = i*sides+j, i*sides+(j+1) % sides
                faces.append((a, (a+sides) % (n*sides), (b+sides) % (n*sides), b))
        self.mesh(name, points, faces, mat)

    def ring(self, x, y, z, r, thickness, h, mat, n=24):
        profile = [(thickness/2, -h/2), (thickness/2, h/2), (-thickness/2, h/2), (-thickness/2, -h/2)]
        self.rim(x, y, z, r, profile, mat, n)

    def arch(self, x, y, base, w, h, depth, mat, bevel=0):
        r = w/2
        points = [(x-r, base), (x+r, base)]
        points.extend((x+r*cos(pi*i/10), base+h-r+r*sin(pi*i/10)) for i in range(11))
        self.slab(points, y, depth, mat, bevel, "拱面")

    def window(self, x, y, z, w, h, arched=False):
        with self.local(x, y, z):
            if arched:
                self.arch(0, 0, -h/2-.031, w+.084, h+.079, .056, "cream", .009)
                self.arch(0, -.034, -h/2, w, h, .02, "glass")
            else:
                self.box(0, 0, 0, w+.077, .051, h+.071, "cream", .008, "窗框")
                self.box(0, -.032, 0, w, .024, h, "glass")
            self.box(0, -.052, 0, w*.077, .02, h, "cream")
            self.box(0, -.052, 0, w, .021, w*.071, "cream")
            self.box(0, -.027, -h/2-.029, w+.117, .119, .051, "sand", .008, "窗台")

    def entrance(self, x, y, z, w, h):
        with self.local(x, y, z):
            self.arch(0, 0, 0, w*1.217, h+.069, .079, "cream", .013)
            self.arch(0, -.041, 0, w, h, .039, "beam")
            self.arch(0, -.064, .017, w*.896, h-.051, .021, "verdigris")
            for side in (-1, 1):
                self.box(side*w*.212, -.086, h*.297, w*.339, .022, h*.421, "patina", .009)
                self.box(side*w*.212, -.101, h*.297, w*.258, .015, h*.346, "pine")
            self.arch(0, -.081, h*.594, w*.702, h*.321, .018, "glass")
            self.box(0, -.105, h*.749, .026, .025, h*.343, "patina")
            self.box(0, -.104, h*.703, w*.711, .021, .022, "patina")
            self.oval(w*.347, -.123, h*.501, .033, .035, .033, "gold")
            self.box(0, -.106, .018, w*1.231, .211, .057, "sand", .012, "踏石")

    def leaf(self, x, y, z, length, width, turn, tilt, color="leaf", name="折叶"):
        # 叶背沿中脉拱起。由根到尖的横截面始终闭合，转动镜头时叶片双面可见。
        rings = []
        for t, span in ((0, .081), (.392, .861), (.719, 1), (1, .036)):
            a = turn + .094*t
            distance = length*cos(tilt)*t
            up = length*(sin(tilt)*t + .151*sin(pi*t))
            ring = []
            for i, j in ((1, 0), (0, .411), (-1, 0), (0, -.149)):
                dx = distance - j*width*span*sin(tilt)
                dy = i*width*span
                ring.append((x+dx*cos(a)-dy*sin(a), y+dx*sin(a)+dy*cos(a), z+up+j*span*width*cos(tilt)))
            rings.append(ring)
        self.loft(name, rings, color)

    def daisy(self, x, y, z, size, petal="ivory"):
        for i in range(5):
            a = tau*i/5
            self.leaf(x, y, z, size, size*.384, a, .141, petal, "花瓣")
        self.oval(x, y, z+size*.207, size*.32, size*.32, size*.237, "sun", 5, 3, "花蕊")

    def flowerbed(self, x, y, z, w, d, qty, flower):
        for j in range(qty):
            angle = j*2.401
            east = x + w*cos(angle)*.72
            north = y + d*sin(angle)*.79
            lift = z + w*(.4+.113*sin(2.17*j))
            self.oval(east, north, lift, w*.564, d*.611, w*.547, "leafLight" if j % 3 else "leaf", 6, 4, "叶团")
            if j % 2 == 0:
                self.daisy(east, north, lift+w*.442, w*.428, flower)

    def lantern(self, x, y, z, size):
        with self.local(x, y, z, size=size):
            self.box(0, 0, .018, .241, .241, .046, "beam", .007)
            self.box(0, 0, .061, .216, .216, .043, "gold")
            self.box(0, 0, .185, .194, .194, .239, "glass.lantern")
            for side in (-1, 1):
                for end in (-1, 1):
                    self.box(side*.097, end*.097, .181, .024, .024, .266, "timber")
                self.beam((side*.097, -.109, .059), (-side*.097, -.109, .307), .014, .016, "timber")
            self.lathe(0, 0, [(.192, .294), (.184, .324), (.066, .416)], "timber", 4, "铜灯罩", False)
            self.oval(0, 0, .429, .051, .051, .048, "gold")
