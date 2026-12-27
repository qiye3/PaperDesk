"""四季小景的 Blender 分件。用局部轴指定花瓣、枝条与贝壳的朝向。"""

from math import cos, pi, sin, tau

import bpy
from mathutils import Euler, Vector


def paint(color, group="enamel"):
    name = group + "." + color
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    pigment = bpy.data.materials.new(name)
    rgb = [int(color[i:i+2], 16) / 255 for i in (0, 2, 4)]
    linear = [c / 12.92 if c < .04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb]
    pigment.diffuse_color = (*linear, 1)
    pigment.roughness = .39 if group in ("glass", "pearl", "glow") else .76
    return pigment


def part(name, vertices, faces, color, group="enamel", smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(paint(color, group))
    if smooth:
        for face in mesh.polygons:
            face.use_smooth = True
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def skin(name, rings, color, group="enamel", smooth=True, closed=False):
    """相邻截面取相同绕序，首尾封口。闭环用于车轮、铃口等。"""
    count = len(rings[0])
    vertices = [vertex for ring in rings for vertex in ring]
    faces = []
    steps = len(rings) if closed else len(rings) - 1
    for row in range(steps):
        start = row * count
        after = (row + 1) * count % len(vertices)
        for i in range(count):
            j = (i + 1) % count
            faces.append((start + i, start + j, after + j, after + i))
    if not closed:
        faces.extend([tuple(reversed(range(count))), tuple(range(len(vertices) - count, len(vertices)))])
    return part(name, vertices, faces, color, group, smooth)


def turn(obj, at, rotation):
    obj.location = at
    obj.rotation_euler = Euler(rotation)
    return obj


def oval(name, at, radii, color, rotation=(0, 0, 0), n=8, rows=4, group="enamel"):
    width, depth, height = radii
    vertices = [(0, 0, -height)]
    for row in range(1, rows):
        angle = row * pi / rows
        for k in range(n):
            heading = tau * k / n
            vertices.append((width*sin(angle)*cos(heading), depth*sin(angle)*sin(heading), -height*cos(angle)))
    pole = len(vertices)
    vertices.append((0, 0, height))
    faces = []
    for k in range(n):
        left = 1 + k
        right = 1 + (k + 1) % n
        faces.append((0, right, left))
        for row in range(rows - 2):
            a, b = left + row*n, right + row*n
            faces.append((a, b, b+n, a+n))
        offset = (rows - 2) * n
        faces.append((left + offset, right + offset, pole))
    return turn(part(name, vertices, faces, color, group), at, rotation)


def block(name, at, spans, color, radius=.016, rotation=(0, 0, 0), group="timber"):
    half = Vector(spans) * .5
    rings = [[(half.x*x, half.y*y, half.z*z) for x, y in ((-1,-1),(1,-1),(1,1),(-1,1))] for z in (-1,1)]
    obj = skin(name, rings, color, group, smooth=False)
    if radius:
        bevel = obj.modifiers.new("圆边", "BEVEL")
        bevel.width = radius
        bevel.segments = 2
        bevel.harden_normals = True
    return turn(obj, at, rotation)


def branch(name, points, radii, color, n=6, group="timber", smooth=True):
    """沿中心线平行移动截面，避免弯曲处翻转。"""
    path = list(map(Vector, points))
    rings = []
    lateral = (path[1] - path[0]).orthogonal().normalized()
    for i, point in enumerate(path):
        tangent = (path[min(i+1, len(path)-1)] - path[max(0, i-1)]).normalized()
        vertical = tangent.cross(lateral).normalized()
        lateral = vertical.cross(tangent).normalized()
        ring = []
        for j in range(n):
            angle = j * tau / n
            ring.append(point + (lateral*cos(angle) + vertical*sin(angle))*radii[i])
        rings.append(ring)
    return skin(name, rings, color, group, smooth)


def rod(name, start, end, radius, color, tip=None, n=7, group="timber", smooth=True):
    return branch(name, (start, end), (radius, radius if tip is None else tip), color, n, group, smooth)


def hoop(name, at, radius, thickness, color, rotation=(0, 0, 0), n=16, sides=6, group="enamel"):
    rings = []
    for i in range(n):
        angle = i*tau/n
        ring = []
        for j in range(sides):
            tilt = j*tau/sides
            width = radius + thickness*cos(tilt)
            ring.append((width*cos(angle), width*sin(angle), -thickness*sin(tilt)))
        rings.append(ring)
    return turn(skin(name, rings, color, group, closed=True), at, rotation)


def blade(name, start, end, width, bend, color, group="leaf"):
    """向外弯曲的叶片，有厚度的中脊使叶缘在逆光时仍可见。"""
    root = Vector(start)
    delta = Vector(end) - root
    across = Vector((-delta.y, delta.x, 0)).normalized()
    ridge = delta.cross(across).normalized() * .24
    rings = []
    for fraction, span in ((0, .11), (.32, .89), (.57, 1), (.85, .56), (1, .025)):
        mid = root + fraction*delta + Vector((0, 0, sin(pi*fraction)*bend))
        rings.append([mid + axis*span*width for axis in (across, ridge, -across, -ridge)])
    return skin(name, rings, color, group)
