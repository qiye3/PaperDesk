"""潮汐岛弦月。月心为局部原点，正面朝 -Y，上下两角与悬珠及台座对齐。"""

from math import atan2, cos, hypot, pi, sin
import bpy


def enamel(name, hex_rgb, luminous=False):
    def linear(channel):
        c = int(channel, 16) / 255
        return c / 12.92 if c < 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    prefix = "glass.moon" if luminous else "moon"
    material = bpy.data.materials.new(f"{prefix}.{name}")
    material.diffuse_color = tuple(linear(hex_rgb[i:i + 2]) for i in (0, 2, 4)) + (1.0,)
    material.metallic = 0.05 if luminous else 0.24
    material.roughness = 0.45
    return material


honey = enamel("蜂蜜金侧壁", "efa44d")
gold = enamel("浅金收边", "ffcc66")
light = enamel("奶油镶边", "fff1be")
body = enamel("琥珀透光面", "ffe397", True)
stars = enamel("星芒嵌金", "f4a044")
pearl = enamel("珍珠白", "fff9de")


def part(name, points, faces, palette, indices, smooth):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    for material in palette:
        mesh.materials.append(material)
    for poly, index in zip(mesh.polygons, indices):
        poly.material_index = index
        poly.use_smooth = smooth
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)


# 两段圆弧共用上下端点，内外弧之间的截面从中央向两端逐渐收薄。
tilt = 0.055
opening = 0.922
radius = 1.018
shift = 0.445
tip_x = radius * cos(opening)
tip_z = radius * sin(opening)
inner_radius = hypot(tip_x - shift, tip_z)
inner_angle = atan2(tip_z, tip_x - shift)


def section(t, u, depth):
    a = opening + (2 * pi - 2 * opening) * t
    b = inner_angle + (2 * pi - 2 * inner_angle) * t
    x = radius * cos(a) * (1 - u) + (shift + inner_radius * cos(b)) * u
    z = radius * sin(a) * (1 - u) + inner_radius * sin(b) * u
    return x * cos(tilt) - z * sin(tilt), -depth * sin(pi * t) ** 0.51, z * cos(tilt) + x * sin(tilt)


# 横向截面压出内外两道浅金圆边。正反两面共用截面，旋转镜头时可见琥珀色侧壁。
front = [
    (0.0, 0.0), (0.004, 0.058), (0.021, 0.103), (0.046, 0.135),
    (0.077, 0.153), (0.109, 0.159), (0.128, 0.155), (0.15, 0.161),
    (0.235, 0.18), (0.36, 0.194), (0.5, 0.198),
]
front += [(1 - u, d) for u, d in reversed(front[:-1])]
profile = front + [(u, -d) for u, d in reversed(front[1:-1])]
bands = [0, 0, 1, 2, 2, 1, 1, 3, 3, 3]
bands += bands[::-1]
bands += bands[::-1]
count = len(profile)
slices = 84
vertices = [section(0, 0, 0)]
faces = []
colors = []
for row in range(1, slices):
    start = len(vertices)
    vertices.extend(section(row / slices, u, d) for u, d in profile)
    for i in range(count):
        a = start + i
        b = start + (i + 1) % count
        faces.append((0, a, b) if row == 1 else (a - count, a, b, b - count))
        colors.append(bands[i])

end = len(vertices)
vertices.append(section(1, 0, 0))
for i in range(count):
    faces.append((start + i, end, start + (i + 1) % count))
    colors.append(bands[i])
part("弦月 · 透光珐琅", vertices, faces, [honey, gold, light, body], colors, True)


def sparkle(t, width, side, twist):
    x, y, z = section(t, 0.5, 0.198)
    points = [(x, side * (y - 0.035), z)]
    for i in range(16):
        angle = i * pi / 8 + twist
        r = width * (0.26 if i % 2 else 0.56 if i % 4 else 1)
        points.append((x + r * cos(angle), side * (y - 0.006), z + r * sin(angle)))
    points.append((x, side * (y + 0.046), z))
    triangles = []
    for i in range(16):
        a, b = i + 1, (i + 1) % 16 + 1
        triangles.extend([(0, a, b), (17, b, a)])
    if side == -1:
        triangles = [face[::-1] for face in triangles]
    part("星芒浮雕", points, triangles, [stars, gold], [i // 4 % 2 for i in range(32)], False)


for side in (1, -1):
    for index, width in enumerate((0.042, 0.079, 0.037, 0.12, 0.039, 0.089, 0.043)):
        sparkle(0.26 + index * 0.08, width, side, 0.19 - 0.086 * index)
    for i in range(6):
        x, y, z = section(0.3 + i * 0.08, 0.58 if i % 2 else 0.42, 0.199)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.019, location=(x, side * y, z))
        obj = bpy.context.object
        obj.name = "珍珠镶钉"
        obj.data.materials.append(pearl)
        for poly in obj.data.polygons:
            poly.use_smooth = True
