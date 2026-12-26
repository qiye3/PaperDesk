"""双岛造型工具。使用 Blender 的右手坐标，-Y 为正面，Z 向上。"""
from contextlib import contextmanager
from math import cos, sin, pi, tau
from functools import lru_cache

import bpy
from mathutils import Vector, Matrix, Euler


@lru_cache(maxsize=None)
def paint(rgb, name=None):
    def channel(value):
        v = int(value, 16) / 255
        return v / 12.92 if v < .04045 else ((v + .055) / 1.055) ** 2.4

    mat = bpy.data.materials.new(name or "ocean." + rgb)
    mat.diffuse_color = tuple(channel(rgb[i:i + 2]) for i in (0, 2, 4)) + (1.0,)
    mat.roughness = .64
    return mat


frames = [Matrix.Identity(4)]


@contextmanager
def local(center=(0, 0, 0), angle=0, scale=1):
    rotation = Euler(angle).to_matrix().to_4x4() if isinstance(angle, tuple) else Matrix.Rotation(angle, 4, "Z")
    basis = Matrix.Translation(center) @ rotation @ Matrix.Scale(scale, 4)
    frames.append(frames[-1] @ basis)
    try:
        yield
    finally:
        frames.pop()


def part(title, points, faces, color, smooth=False, edge=0, segments=2):
    mesh = bpy.data.meshes.new(title)
    mesh.from_pydata(points, [], faces)
    mesh.materials.append(paint(color) if isinstance(color, str) else color)
    mesh.update()
    if smooth:
        for face in mesh.polygons:
            face.use_smooth = True
    obj = bpy.data.objects.new(title, mesh)
    bpy.context.scene.collection.objects.link(obj)
    center = Vector(tuple(sum(coord) / len(points) for coord in zip(*points)))
    mesh.transform(Matrix.Translation(-center))
    obj.matrix_world = frames[-1] @ Matrix.Translation(center)
    if edge:
        bevel = obj.modifiers.new("手工磨边", "BEVEL")
        bevel.width = edge
        bevel.segments = segments
        bevel.harden_normals = True
        bevel.limit_method = "ANGLE"
        bevel.angle_limit = .55
    return obj


def sweep(title, rows, color, smooth=True, closed=False, edge=0, segments=2):
    """按截面周长同一方向逐圈放样，截面取从终点回看为逆时针。"""
    n = len(rows[0])
    m = len(rows)
    points = [tuple(p) for row in rows for p in row]
    faces = []
    for r in range(m if closed else m - 1):
        a = r * n
        b = ((r + 1) % m) * n
        for i in range(n):
            j = (i + 1) % n
            faces.append((a + i, a + j, b + j, b + i))
    if not closed:
        faces.extend([tuple(reversed(range(n))), tuple(range((m - 1) * n, m * n))])
    return part(title, points, faces, color, smooth, edge, segments)


def prism(title, outline, base, top, color, edge=0, segments=2):
    area = sum(p[0] * q[1] - p[1] * q[0] for p, q in zip(outline, outline[1:] + outline[:1]))
    if area < 0:
        outline = outline[::-1]
    rows = [[(x, y, z) for x, y in outline] for z in [base, top]]
    return sweep(title, rows, color, False, False, edge, segments)


def box(title, center, dims, color, edge=0, angle=0, segments=2):
    w, d, h = (k / 2 for k in dims)
    with local(center, angle):
        return prism(title, [(-w, -d), (w, -d), (w, d), (-w, d)], -h, h, color, edge, segments)


def wheel(title, center, profile, color, sides=16, smooth=True, closed=False):
    x, y, z = center
    rows = [[(x + r * cos(i * tau / sides), y + r * sin(i * tau / sides), z + h)
             for i in range(sides)] for r, h in profile]
    return sweep(title, rows, color, smooth, closed)


def disc(title, center, r, h, color, n=16, edge=.01):
    d = min(h * .28, r * .2, edge)
    return wheel(title, center, [(r - d, -h / 2), (r, -h / 2 + d), (r, h / 2 - d), (r - d, h / 2)], color, n)


def pebble(title, center, radii, color, n=8, rings=5, angle=0):
    if isinstance(radii, (int, float)):
        radii = (radii,) * 3
    rx, ry, rz = radii
    with local(center, angle):
        rows = []
        for i in range(rings):
            a = pi * (.051 + .898 * i / (rings - 1) - .5)
            rows.append([(rx * cos(a) * cos(k * tau / n), ry * cos(a) * sin(k * tau / n), rz * sin(a))
                         for k in range(n)])
        return sweep(title, rows, color)


def pipe(title, points, radius, color, sides=7, closed=False):
    # 沿中心线平移截面基向量，避免藤蔓、鱼鳍与扶手在转弯处出现扭折。
    path = [Vector(p) for p in points]
    if isinstance(radius, (float, int)):
        radius = [radius] * len(path)
    rows = []
    normal = None
    for i, p in enumerate(path):
        before = path[i - 1] if i or closed else p
        after = path[(i + 1) % len(path)] if closed or i + 1 < len(path) else p
        heading = (after - before).normalized()
        if normal is None:
            normal = heading.orthogonal().normalized()
        tangent = heading.cross(normal).normalized()
        normal = tangent.cross(heading).normalized()
        rows.append([p + radius[i] * (normal * cos(tau * k / sides) + tangent * sin(tau * k / sides))
                     for k in range(sides)])
    return sweep(title, rows, color, closed=closed)


def ring(title, center, radius, thickness, color, n=20, sides=6, vertical=False):
    with local(center, (pi / 2, 0, 0) if vertical else 0):
        return pipe(title, [(radius * cos(tau * i / n), radius * sin(tau * i / n), 0)
                            for i in range(n)], thickness, color, sides, True)


def blade(title, start, end, width, bow, color, n=5, depth=.33):
    """叶柄和叶尖相对水平面的方向决定叶片展开方向。"""
    a, b = Vector(start), Vector(end)
    direction = (b - a).normalized()
    across = Vector((direction.y, -direction.x, 0))
    if across.length < .001:
        across = Vector((1, 0, 0))
    across.normalize()
    up = direction.cross(across).normalized()
    rows = []
    for t, w in [(0, .12), (.25, .76), (.57, 1), (.83, .71), (1, .076)]:
        p = a.lerp(b, t) + Vector((0, 0, bow * 4 * t * (1 - t)))
        rows.append([p + width * w * (across * cos(tau * k / n) + up * depth * sin(tau * k / n))
                     for k in range(n)])
    return sweep(title, rows, color)


def polyline(points, subdivisions=3):
    p = [Vector(x) for x in points]
    path = []
    for i in range(len(p) - 1):
        a, b = p[max(0, i - 1)], p[i]
        c, d = p[i + 1], p[min(i + 2, len(p) - 1)]
        for j in range(subdivisions):
            u = j / subdivisions
            path.append(b + .5 * u * ((c - a) + u * (2*a - 5*b + 4*c - d + u * (3*(b-c) + d-a))))
    return path + [p[-1]]


def arcblock(title, center, inner, outer, a0, a1, height, color, bevel=.012, count=4):
    angles = [a0 + (a1 - a0) * i / count for i in range(count + 1)]
    path = [(outer * cos(a), outer * sin(a)) for a in angles]
    path += [(inner * cos(a), inner * sin(a)) for a in reversed(angles)] if inner else [(0, 0)]
    with local(center):
        return prism(title, path, -height / 2, height / 2, color, bevel, 1)
