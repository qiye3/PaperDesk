"""纸帆港主宅。X 向右，正面朝 -Y，所有构件以落地位置为基准。"""

import bpy
from math import atan2, cos, pi, sin, sqrt


def paint(label, rgb, prefix="home"):
    def linear(channel):
        x = int(channel, 16) / 255
        return x / 12.92 if x < 0.04045 else ((x + 0.055) / 1.055) ** 2.4

    mat = bpy.data.materials.new(f"{prefix}.{label}")
    mat.diffuse_color = tuple(linear(rgb[k:k + 2]) for k in (0, 2, 4)) + (1.0,)
    mat.roughness = 0.71
    return mat


plaster = paint("杏仁灰泥", "fff0c9")
cream = paint("石灰线脚", "ffdfa2")
stone = paint("砂岩", "d99d65")
cedar = paint("樱桃木", "9e542a")
oak = paint("浅橡木", "d5954d")
shadow = paint("深檐", "673925")
clay = paint("红陶", "bf603a")
red = [paint(f"红瓦{i}", col) for i, col in enumerate(("d84b2d", "e65d35", "df502f", "ee6b42"))]
brass = paint("黄铜", "ffc45b")
brass.metallic = 0.32
glass = paint("琥珀窗", "448d99", "glass")
snow = paint("落雪", "eff8ff", "snow")
green = paint("百叶", "59865e")
sage = paint("鼠尾草", "83ad59")
forest = paint("深叶", "43844b")
bloom = paint("山茶", "f77975")


def component(label, vertices, faces, mat, bevel=0, turn=0, smooth=False):
    # 局部原点取零件中心，便于在 Blender 单独编辑和旋转。
    center = tuple(sum(axis) / len(vertices) for axis in zip(*vertices))
    local = [(x - center[0], y - center[1], z - center[2]) for x, y, z in vertices]
    mesh = bpy.data.meshes.new(label)
    mesh.from_pydata(local, [], faces)
    mesh.update()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(label, mesh)
    bpy.context.scene.collection.objects.link(obj)
    x, y, z = center
    obj.location = (x * cos(turn) - y * sin(turn), x * sin(turn) + y * cos(turn), z)
    obj.rotation_euler.z = turn
    if smooth:
        for poly in mesh.polygons:
            poly.use_smooth = True
    if bevel:
        edge = obj.modifiers.new("柔边", "BEVEL")
        edge.width = bevel
        edge.segments = 2 if bevel >= 0.009 else 1
        edge.harden_normals = True
        edge.limit_method = "ANGLE"
        edge.angle_limit = 0.57
    return obj


def slab(name, profile, y, depth, mat, bevel=0, turn=0):
    # 截面从正面看为逆时针，首尾两面分别朝向前后。
    n = len(profile)
    vertices = [(x, y + side * depth / 2, z) for side in (-1, 1) for x, z in profile]
    faces = [tuple(range(n)), tuple(reversed(range(n, n * 2)))]
    for a in range(n):
        b = (a + 1) % n
        faces.append((a, a + n, b + n, b))
    return component(name, vertices, faces, mat, bevel, turn)


def box(name, x, y, z, w, d, h, mat, bevel=0.004, turn=0):
    outline = [(x + i * w / 2, z + j * h / 2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return slab(name, outline, y, d, mat, bevel, turn)


def lathe(name, x, y, rings, mat, n=16, turn=0):
    vertices = [(x + radius * cos(i * 2 * pi / n), y + radius * sin(i * 2 * pi / n), z)
                for radius, z in rings for i in range(n)]
    faces = [tuple(reversed(range(n))), tuple(range(len(vertices) - n, len(vertices)))]
    for section in range(len(rings) - 1):
        for j in range(n):
            a, b = section * n + j, section * n + (j + 1) % n
            faces.append((a, b, b + n, a + n))
    return component(name, vertices, faces, mat, turn=turn, smooth=True)


def bud(label, x, y, z, w, d, h, mat, turn=0):
    vertices = []
    for j in range(1, 5):
        phi = j * pi / 5
        for i in range(8):
            angle = i * pi / 4
            vertices.append((x + w * sin(phi) * cos(angle), y + d * sin(phi) * sin(angle), z - h * cos(phi)))
    faces = [tuple(reversed(range(8))), tuple(range(24, 32))]
    for a in range(24):
        b = a - 7 if a % 8 == 7 else a + 1
        faces.append((a, b, b + 8, a + 8))
    return component(label, vertices, faces, mat, turn=turn, smooth=True)


def arch(name, x, y, base, rise, radius, depth, mat, turn=0):
    profile = [(x - radius, base), (x + radius, base)]
    profile.extend((x + radius * cos(i * pi / 12), rise + radius * sin(i * pi / 12)) for i in range(13))
    slab(name, profile, y, depth, mat, 0.005, turn)


def roof_height(x):
    return 1.063 + 0.265 * cos(x * pi / 0.732)


def roof_band(label, x, width, top, bottom, y, depth, mat):
    span = [x + width * (k / 10 - 1) for k in range(21)]
    outline = [(u, bottom(u - x)) for u in span]
    outline.extend((u, top(u - x)) for u in reversed(span))
    return slab(label, outline, y, depth, mat, 0.006)


wall = [(-0.611, 0.04), (0.611, 0.04)]
wall.extend((i * 0.0611, roof_height(i * 0.0611)) for i in range(10, -11, -1))
slab("主屋灰泥墙", wall, 0, 0.876, plaster, 0.023)
box("基础", 0, 0, 0.064, 1.266, 0.921, 0.128, stone, 0.021)
box("勒脚", 0, 0, 0.14, 1.249, 0.909, 0.044, cream, 0.008)
for side in (-1, 1):
    for end in (-1, 1):
        box("墙角线脚", side * 0.58, end * 0.416, 0.487, 0.078, 0.064, 0.653, cream, 0.012)
    box("檐下横梁", side * 0.611, 0, 0.767, 0.043, 0.939, 0.061, cedar, 0.008)
    for beam_y in (-0.378, 0, 0.378):
        box("椽头", side * 0.651, beam_y, 0.744, 0.112, 0.056, 0.068, oak, 0.011)
roof_band("弧形望板", 0, 0.727, roof_height, lambda x: roof_height(x) - 0.051, 0, 1.094, shadow)
for side in (-1, 1):
    roof_band("山墙封檐", 0, 0.729, lambda x: roof_height(x) + 0.013,
              lambda x: roof_height(x) - 0.056, side * 0.547, 0.045, cedar)


def canopy(x):
    return 0.642 + 0.123 * cos(x * pi / 0.367)


def tile(name, cx, cy, start, stop, breadth, height, mat, thickness, crown):
    # 每片瓦沿屋顶曲面铺展，横向拱起，瓦当露出半圆边。
    vertices = []
    rows = 4
    columns = 6
    for bottom in (False, True):
        for j in range(rows):
            t = j / (rows - 1)
            for i in range(columns):
                v = 2 * i / (columns - 1) - 1
                dome = sqrt(max(0, 1 - v * v))
                dx = start + (stop - start) * (t + 0.103 * t * t * dome)
                z = height(dx) + thickness * (0.54 + 0.84 * t) + dome * crown
                if bottom:
                    z -= thickness
                vertices.append((cx + dx, cy + v * breadth / 2, z))
    count = columns * rows
    faces = []
    for j in range(rows - 1):
        for i in range(columns - 1):
            a = j * columns + i
            quad = (a, a + columns, a + columns + 1, a + 1)
            faces.extend((quad, tuple(v + count for v in reversed(quad))))
    rim = list(range(0, count, columns)) + list(range(count - columns + 1, count))
    rim.extend(range(count - columns - 1, 0, -columns))
    rim.extend(range(columns - 2, 0, -1))
    for a, b in zip(rim, rim[1:] + rim[:1]):
        faces.append((a, a + count, b + count, b))
    if stop < start:
        faces = [tuple(reversed(face)) for face in faces]
    component(name, vertices, faces, mat, smooth=True)


def roof_tiles(cx, cy, half, length, height, courses, rows, gauge):
    for side in (-1, 1):
        for course in range(courses):
            u = half * course / courses
            v = half * (course + 1) / courses
            for j in range(rows):
                center = cy + length * ((j + 0.5) / rows - 0.5)
                tint = red[(j * 3 + course * 5 + side + j * course) % 4]
                tile("弧面红瓦", cx, center, side * u, side * v, length * 1.024 / rows,
                     height, tint, gauge, gauge * 0.73)
    for j in range(rows):
        center = cy + length * ((j + 0.5) / rows - 0.5)
        r = gauge * 2.21
        z = height(0) + gauge * 0.54
        outline = [(cx + r * cos(i * pi / 10), z + 0.79 * r * sin(i * pi / 10)) for i in range(11)]
        outline.extend(((cx - r, z - gauge / 2), (cx + r, z - gauge / 2)))
        slab("脊瓦", outline, center, length * 1.016 / rows, red[j % 3], 0.007)
    roof_band("积雪", cx, half * 0.956, lambda x: height(x) + gauge * 2.85,
              lambda x: height(x) + gauge * 0.67, cy, length * 0.974, snow)


roof_tiles(0, 0, 0.716, 1.146, roof_height, 5, 7, 0.043)
lathe("陶烟囱", -0.381, 0.185,
      [(0.11, 0.954), (0.094, 1.207), (0.086, 1.501), (0.092, 1.562)], clay, 24)
lathe("烟囱压顶", -0.381, 0.185,
      [(0.091, 1.525), (0.115, 1.544), (0.116, 1.616), (0.102, 1.636), (0.074, 1.636)], stone, 24)
lathe("烟道", -0.381, 0.185, [(0.074, 1.634), (0.073, 1.637)], shadow, 24)


def window(x, y, z, radius, turn=0, shutters=False):
    rise = z + radius * 1.45
    arch("窗套", x, y, z, rise, radius + 0.04, 0.045, cream, turn)
    arch("弧形窗框", x, y - 0.022, z, rise, radius + 0.023, 0.032, cedar, turn)
    arch("玻璃", x, y - 0.039, z + 0.014, rise, radius, 0.019, glass, turn)
    box("竖窗棂", x, y - 0.051, z + radius * 1.24, 0.015, 0.017, radius * 2.43, oak, 0.002, turn)
    box("横窗棂", x, y - 0.053, rise - 0.026, radius * 2, 0.019, 0.016, oak, 0.002, turn)
    box("窗台", x, y - 0.044, z, radius * 2 + 0.111, 0.101, 0.04, stone, 0.007, turn)
    if not shutters:
        return
    for side in (-1, 1):
        u = x + side * (radius + 0.078)
        box("百叶框", u, y - 0.014, z + 0.134, 0.091, 0.038, 0.268, green, 0.006, turn)
        for i in range(5):
            box("百叶板", u, y - 0.037, z + 0.05 + i * 0.043, 0.074, 0.023, 0.032, sage, 0.004, turn)
        for level in (0.023, 0.243):
            box("黄铜铰链", u - side * 0.028, y - 0.043, z + level, 0.052, 0.012, 0.013, brass, 0.002, turn)


for turn in (0, pi):
    window(0, -0.442, 0.901, 0.092, turn)
    window(0.317, -0.442, 0.306, 0.103, turn, True)
window(-0.271, -0.442, 0.306, 0.103, pi, True)
for turn in (-pi / 2, pi / 2):
    window(0, -0.611, 0.278, 0.133, turn, True)

# 山墙门廊和铜质门锁。
door = -0.166
arch("拱门套", door, -0.452, 0.079, 0.438, 0.189, 0.081, cedar)
arch("木门", door, -0.496, 0.078, 0.435, 0.156, 0.032, oak)
arch("门窗框", door, -0.517, 0.351, 0.443, 0.111, 0.021, cedar)
arch("门玻璃", door, -0.531, 0.366, 0.443, 0.091, 0.012, glass)
box("窗芯", door, -0.54, 0.446, 0.016, 0.013, 0.173, oak, 0.002)
box("窗芯", door, -0.54, 0.439, 0.194, 0.013, 0.016, oak, 0.002)
for side in (-1, 1):
    x = door + side * 0.068
    box("门芯框", x, -0.517, 0.216, 0.119, 0.022, 0.188, cedar)
    box("门芯", x, -0.529, 0.216, 0.098, 0.013, 0.163, clay)
    post = door + side * 0.222
    box("门廊柱", post, -0.612, 0.343, 0.057, 0.065, 0.601, cedar, 0.008)
    for h, m in ((0.097, stone), (0.588, oak)):
        box("柱头", post, -0.612, h, 0.081, 0.093, 0.094, m, 0.007)
box("门锁", door + 0.113, -0.54, 0.289, 0.04, 0.017, 0.079, shadow)
bud("球形把手", door + 0.113, -0.559, 0.302, 0.024, 0.022, 0.024, brass)
box("第一级台阶", door, -0.612, 0.028, 0.542, 0.292, 0.056, stone, 0.013)
box("第二级台阶", door, -0.567, 0.071, 0.514, 0.222, 0.047, cream, 0.009)
roof_band("玄关山墙", door, 0.301, canopy, lambda x: 0.602, -0.546, 0.212, plaster)
roof_band("门廊檐口", door, 0.311, canopy, lambda x: canopy(x) - 0.04, -0.572, 0.305, cedar)
roof_tiles(door, -0.579, 0.306, 0.312, canopy, 3, 3, 0.027)
box("壁灯托", -0.504, -0.491, 0.491, 0.039, 0.113, 0.027, shadow)
lathe("灯罩", -0.504, -0.544, [(0.049, 0.454), (0.018, 0.5)], brass, 8)
lathe("灯芯", -0.504, -0.544, [(0.025, 0.372), (0.036, 0.449), (0.031, 0.457)], glass, 8)
lathe("灯座", -0.504, -0.544, [(0.026, 0.359), (0.034, 0.375)], shadow, 8)


def flowers(x, y, size, color):
    lathe("陶盆", x, y, [(0.061, 0), (0.083, 0.109), (0.089, 0.116), (0.089, 0.149), (0.072, 0.15)], clay)
    lathe("盆沿", x, y, [(0.089, 0.118), (0.091, 0.134)], stone)
    for i in range(6):
        a = i * 2 * pi / 6
        u, v = x + 0.063 * cos(a), y + 0.063 * sin(a)
        z = 0.177 + size * 0.018 * sin(a * 2)
        bud("盆栽叶", u, v, z, 0.049, 0.046, 0.048, sage if i % 2 else forest)
        bud("花簇", u, v, z + 0.044, 0.032, 0.033, 0.024, color if i % 3 else plaster)
        bud("花蕊", u, v, z + 0.063, 0.012, 0.012, 0.01, brass)
    bud("嫩叶", x, y, 0.212, 0.047, 0.046, 0.05, forest)


flowers(0.209, -0.559, 1, bloom)
flowers(0.426, -0.551, 0.64, brass)
