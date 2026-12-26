"""港口模型的共用木作、旋转体与曲面工具。以 -Y 为正面、Z 为上。"""

from contextlib import contextmanager
from math import cos, pi, sin

import bpy
from mathutils import Euler, Matrix, Vector

_frame = Matrix.Identity(4)


def material(name, color, metal=0):
    """色板输入为 sRGB，向 GLB 输出线性颜色。"""
    existing = bpy.data.materials.get(name)
    if existing:
        return existing

    def linear(pair):
        value = int(pair, 16) / 255
        return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4

    mat = bpy.data.materials.new(name)
    mat.diffuse_color = tuple(linear(color[start:start + 2]) for start in (0, 2, 4)) + (1,)
    mat.roughness = 0.73 - metal * 0.36
    mat.metallic = metal
    return mat


@contextmanager
def frame(x=0, y=0, z=0, turn=0, scale=1, rx=0, ry=0):
    global _frame
    before = _frame
    pose = Euler((rx, ry, turn)).to_matrix().to_4x4()
    _frame = before @ Matrix.Translation((x, y, z)) @ pose @ Matrix.Scale(scale, 4)
    try:
        yield
    finally:
        _frame = before


def part(name, vertices, faces, tint, bevel=0, smooth=False):
    origin = sum((Vector(point) for point in vertices), Vector((0, 0, 0))) / len(vertices)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([Vector(point) - origin for point in vertices], [], faces)
    mesh.update()
    mesh.materials.append(material("quay." + tint, tint) if isinstance(tint, str) else tint)
    obj = bpy.data.objects.new(name, mesh)
    obj.matrix_world = _frame @ Matrix.Translation(origin)
    bpy.context.scene.collection.objects.link(obj)
    if smooth:
        for face in mesh.polygons:
            face.use_smooth = True
    if bevel:
        edge = obj.modifiers.new("边角打磨", "BEVEL")
        edge.width = bevel
        edge.segments = 1
        edge.harden_normals = True
        edge.angle_limit = 0.54
    return obj


def plate(label, profile, y, depth, tint, bevel=0):
    """从正面轮廓挤出，按轮廓的有向面积统一法线。"""
    n = len(profile)
    if sum(x * v - u * z for (x, z), (u, v) in zip(profile, profile[1:] + profile[:1])) < 0:
        profile = list(reversed(profile))
    verts = [(x, y + sign * depth / 2, z) for sign in (-1, 1) for x, z in profile]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, i + n, j + n, j))
    return part(label, verts, faces, tint, bevel)


def box(label, x, y, z, width, depth, height, tint, bevel=0):
    outline = [(x + a * width / 2, z + b * height / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return plate(label, outline, y, depth, tint, bevel)


def loft(label, loops, tint, smooth=False, bevel=0, closed=False):
    """横截面从下到上依次相连，可用于船舱、窗台、钟顶、瓦片。"""
    vertices = [point for loop in loops for point in loop]
    n = len(loops[0])
    faces = []
    for ring in range(len(loops) if closed else len(loops) - 1):
        for i in range(n):
            a, b = ring * n + i, ring * n + (i + 1) % n
            faces.append((a, b, (b + n) % len(vertices), (a + n) % len(vertices)))
    if not closed:
        faces.extend((tuple(reversed(range(n))), tuple(range(len(vertices) - n, len(vertices)))))
    obj = part(label, vertices, faces, tint, bevel, smooth)
    if smooth and not closed:
        obj.data.polygons[-1].use_smooth = False
        obj.data.polygons[-2].use_smooth = False
    return obj


def lathe(label, x, y, profile, tint, n=16, smooth=True):
    loops = [[(x + r * cos(i * 2 * pi / n), y + r * sin(i * 2 * pi / n), z)
              for i in range(n)] for z, r in profile]
    return loft(label, loops, tint, smooth)


def pole(label, x, y, low, high, radius, tint, n=12):
    return lathe(label, x, y, [(low, radius), (high, radius)], tint, n)


def rod(label, start, end, radius, tint, n=7):
    direction = Vector(end) - Vector(start)
    u = direction.orthogonal().normalized()
    v = direction.cross(u).normalized()
    loops = [[Vector(point) + radius * (cos(i * 2 * pi / n) * u + sin(i * 2 * pi / n) * v)
              for i in range(n)] for point in (start, end)]
    return loft(label, loops, tint, True)


def rope(label, path, normal, radius, tint, sides=6, loop=False):
    path = [Vector(point) for point in path]
    sections = []
    for i, point in enumerate(path):
        prev = path[i - 1] if i or loop else point
        after = path[(i + 1) % len(path)] if loop or i + 1 < len(path) else point
        axis = (after - prev).normalized()
        v = axis.cross(Vector(normal)).normalized()
        u = v.cross(axis)
        sections.append([point + radius * (cos(i * 2 * pi / sides) * u + sin(i * 2 * pi / sides) * v)
                         for i in range(sides)])
    return loft(label, sections, tint, True, closed=loop)


def ring(label, x, y, z, radius, width, tint, count=20, sides=6):
    path = [(x + cos(i * 2 * pi / count) * radius, y + sin(i * 2 * pi / count) * radius, z) for i in range(count)]
    return rope(label, path, (0, 0, 1), width, tint, sides, True)


def oval(label, x, y, z, w, d, h, tint, n=7, rows=4):
    if rows == 3:
        # 小花、铆钉、嫩叶使用共享两极，避免在只有数个像素宽的顶部加两圈顶点。
        verts = [(x + w * cos(2 * i * pi / n), y + d * sin(2 * i * pi / n), z) for i in range(n)]
        verts += [(x, y, z - h), (x, y, z + h)]
        faces = [(i, (i + 1) % n, n + 1) for i in range(n)]
        faces += [((i + 1) % n, i, n) for i in range(n)]
        return part(label, verts, faces, tint, smooth=True)
    loops = []
    for j in range(rows):
        angle = -pi / 2 + 0.27 + (pi - 0.54) * j / (rows - 1)
        loops.append([(x + w * cos(angle) * cos(2 * i * pi / n),
                       y + d * cos(angle) * sin(2 * i * pi / n), z + h * sin(angle)) for i in range(n)])
    return loft(label, loops, tint, True)


def arch(label, x, y, z, top, radius, thick, tint, bevel=0):
    profile = [(x - radius, z), (x + radius, z)]
    profile += [(x + radius * cos(i * pi / 10), top + radius * sin(i * pi / 10)) for i in range(11)]
    plate(label, profile, y, thick, tint, bevel)


def pennant(label, x, y, z, length, height, tint):
    loops = []
    for i in range(8):
        t = i / 7
        u = x + t * length
        v = y + 0.103 * length * sin(6.5 * t)
        w = z - height * 0.16 * sin(6.5 * t)
        half = height * (0.5 - 0.26 * t)
        loops.append([(u, v + a * 0.05 * height, w + b * half) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    loft(label, loops, tint, True)
