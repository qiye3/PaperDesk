"""纸帆港 · 双帆艇。艏向 +X，甲板朝 +Z，水线 Z=0。"""

from math import cos, pi, sin
import bpy
from mathutils import Vector


def paint(label, hex_code, metal=0):
    def linear(value):
        n = int(value, 16) / 255
        return n / 12.92 if n < 0.04045 else ((n + 0.055) / 1.055) ** 2.4

    mat = bpy.data.materials.new("sail." + label)
    mat.diffuse_color = tuple(linear(hex_code[k:k + 2]) for k in (0, 2, 4)) + (1,)
    mat.roughness = 0.61
    mat.metallic = metal
    return mat


ivory = paint("奶油漆", "fff1ce")
canvas = paint("帆布", "fffaf0")
canvas_gold = paint("杏黄前帆", "ffbf5e")
hemp = paint("帆索", "dba966")
teak = paint("柚木", "c78343")
oak = paint("甲板", "eca95a")
walnut = paint("桅杆", "94522c")
brass = paint("黄铜", "f5b04c", 0.37)
red = paint("朱漆", "dc5136")
coral = paint("三角旗", "f05b37")
ink = paint("海军蓝", "17445b")
aqua = paint("舷窗", "357e90")


def part(name, verts, faces, material, smooth=False, bevel=0, thickness=0):
    center = sum((Vector(p) for p in verts), Vector((0, 0, 0))) / len(verts)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([Vector(p) - center for p in verts], [], faces)
    mesh.update()
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = center
    bpy.context.scene.collection.objects.link(obj)
    if smooth:
        for face in mesh.polygons:
            face.use_smooth = True
    if thickness:
        cloth = obj.modifiers.new("帆布双层", "SOLIDIFY")
        cloth.thickness = thickness
        cloth.offset = 0
    if bevel:
        edge = obj.modifiers.new("圆角", "BEVEL")
        edge.width = bevel
        edge.segments = 2
        edge.harden_normals = True
    return obj


def tube(name, start, end, radius, mat, n=8):
    axis = (Vector(end) - Vector(start)).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    points = []
    for center in (start, end):
        for i in range(n):
            a = 2 * pi * i / n
            points.append(Vector(center) + radius * (u * cos(a) + v * sin(a)))
    faces = [list(reversed(range(n))), list(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    return part(name, points, faces, mat)


def beam(name, center, dimensions, color):
    x, y, z = center
    a, b, c = (s / 2 for s in dimensions)
    points = [(x + i * a, y + j * b, z + k * c) for k in (-1, 1)
              for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    faces = [(3, 2, 1, 0), (4, 5, 6, 7)]
    faces.extend((i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4))
    part(name, points, faces, color, bevel=min(a, b, c) * 0.43)


# 从宽船尾至尖船艏的横剖面，艏部干舷略向上翘。
stations = [
    (-1.263, 0.218), (-1.23, 0.304), (-1.156, 0.366), (-0.925, 0.432),
    (-0.614, 0.477), (-0.296, 0.499), (0.014, 0.501), (0.328, 0.463),
    (0.631, 0.389), (0.886, 0.286), (1.118, 0.155), (1.311, 0.012)
]


def sheer(x):
    return 0.057 * x ** 2 + 0.024 * x


def hull(name, rings, material, bevel=0):
    contours = [(x, -w) for x, w in stations] + list(reversed(stations))
    n = len(contours)
    verts = [(x * length, y * width, z + rise * sheer(x))
             for z, length, width, rise in rings for x, y in contours]
    # 甲板随船艏抬升，每两道肋骨之间单独跨接，避免整面三角化时穿透舷边。
    faces = []
    for i in range(len(stations) - 1):
        deck = (i, i + 1, n - 2 - i, n - 1 - i)
        faces.append(tuple(reversed(deck)))
        faces.append(tuple(len(verts) - n + index for index in deck))
    for layer in range(len(rings) - 1):
        for i in range(n):
            a, b = layer * n + i, layer * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    obj = part(name, verts, faces, material, bevel=bevel)
    for face in list(obj.data.polygons)[2 * (len(stations) - 1):]:
        face.use_smooth = True


hull("吃水线以下", [(-0.082, 0.768, 0.57, 0), (-0.015, 0.818, 0.731, 0),
                (0.052, 0.861, 0.813, 0.097)], ink)
hull("朱红船腹", [(0.043, 0.86, 0.812, 0.09), (0.109, 0.907, 0.871, 0.31),
              (0.202, 0.954, 0.937, 0.64)], red)
hull("奶油白干舷", [(0.19, 0.953, 0.936, 0.617), (0.319, 0.979, 0.978, 0.88),
                (0.367, 0.994, 0.989, 0.963)], ivory)
hull("深蓝防撞条", [(0.322, 0.991, 1.008, 0.894), (0.362, 1.009, 1.021, 0.976)], ink, 0.007)
hull("柚木舷缘", [(0.358, 1.006, 1.015, 0.971), (0.397, 1.003, 1.02, 1)], teak, 0.009)
hull("木甲板", [(0.371, 0.978, 0.928, 1), (0.404, 0.968, 0.917, 1)], oak)
for i in range(-5, 6):
    y = i * 0.071
    for (x, w), (xx, ww) in zip(stations, stations[1:]):
        if min(w, ww) * 0.905 > abs(y):
            tube("甲板拼缝", (x * 0.963, y, 0.406 + sheer(x)),
                 (xx * 0.963, y, 0.406 + sheer(xx)), 0.004, teak, 5)

for sign in (-1, 1):
    previous = None
    for i, (x, w) in enumerate(stations):
        z = 0.381 + sheer(x)
        point = (x * 0.99, sign * w * 0.962, z + 0.125)
        if i not in (1, 3, 5, 7, 9):
            tube("护栏柱", (point[0], point[1], z), point, 0.014, brass)
        if previous:
            tube("舷边缆", previous, point, 0.011, brass)
        previous = point
    for i in (3, 5, 7):
        x, w = stations[i]
        z = 0.268 + sheer(x)
        for radius, offset, mat in ((0.054, 0.014, brass), (0.041, 0.019, ink), (0.032, 0.022, aqua)):
            tube("圆舷窗", (x * 0.967, sign * w * 0.85, z), (x * 0.967, sign * (w * 0.974 + offset), z), radius, mat, 16)
    beam("尾部围板", (-0.799, sign * 0.261, 0.482), (0.596, 0.113, 0.127), teak)
    beam("坐垫", (-0.799, sign * 0.261, 0.561), (0.624, 0.128, 0.056), ivory)
beam("尾座", (-1.098, 0, 0.526), (0.141, 0.555, 0.089), ivory)
beam("舱盖", (0.49, 0, 0.458), (0.441, 0.386, 0.078), teak)
beam("天窗", (0.49, 0, 0.501), (0.391, 0.332, 0.034), aqua)
beam("天窗隔条", (0.49, 0, 0.521), (0.028, 0.348, 0.025), brass)

tube("主桅", (0, 0, 0.392), (0, 0, 2.325), 0.032, walnut, 16)
for z, radius, length in ((0.445, 0.079, 0.093), (0.641, 0.053, 0.041),
                          (2.116, 0.041, 0.037), (2.317, 0.045, 0.048)):
    tube("桅箍", (0, 0, z - length / 2), (0, 0, z + length / 2), radius, brass, 16)
tube("帆桁", (-1.111, 0, 0.692), (0, 0, 0.649), 0.022, teak, 12)
tube("前支索", (0, 0, 2.108), (1.291, 0, 0.589), 0.009, hemp)
tube("后支索", (0, 0, 2.108), (-1.197, 0, 0.513), 0.008, hemp)


def fabric(name, point, material, columns=12, rows=16):
    vertices = [point(i / columns, j / rows) for j in range(rows + 1) for i in range(columns + 1)]
    faces = []
    for j in range(rows):
        for i in range(columns):
            k = j * (columns + 1) + i
            faces.append((k, k + 1, k + columns + 2, k + columns + 1))
    part(name, vertices, faces, material, smooth=True, thickness=0.012)


def sail(side, mat):
    def sheet(u, v):
        width = (1.031 if side < 0 else 1.105) * (1 - v) + 0.022
        foot = 0.668 + 0.046 * u if side < 0 else 0.674 - 0.025 * u
        head = 2.131 if side < 0 else 1.999
        belly = -0.163 * sin(pi * u) * (1 - v) ** 0.75 * (0.62 + sin(v * pi))
        return side * (0.042 + u * width), belly, foot + v * (head - foot)

    fabric("弧形主帆" if side < 0 else "弧形前帆", sheet, mat)
    for v in (0, 0.29, 0.56, 0.799):
        for i in range(10):
            tube("横向缝线", sheet(i / 10, v), sheet((i + 1) / 10, v), 0.008, ivory if v else hemp, 6)
    for u in (0, 1):
        tube("帆边包绳", sheet(u, 0), sheet(u, 1), 0.012, hemp)
    for i in range(4):
        v = i / 3
        eye = sheet(0, v)
        tube("捆帆环", (0, 0, eye[2]), eye, 0.012, brass)
    tube("系索", sheet(1, 0), (side * 1.202, 0, 0.512), 0.012, hemp)


sail(-1, ivory)
sail(1, canvas_gold)


def pennant(u, v):
    return (-0.023 - u * 0.394, 0.051 * sin(6.66 * u),
            2.224 + (v - 0.5) * (0.176 - 0.141 * u) - 0.027 * sin(u * pi))


fabric("三角红旗", lambda u, v: pennant(0.13 + u * 0.87, v), coral, 16, 4)
fabric("旗缘", lambda u, v: pennant(u * 0.13, v), canvas, 2, 4)
