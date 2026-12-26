"""收藏与木作的共享单位件。用 harbor_export.py -- <目录> craft 输出整组。

收藏的长度参数是全宽，场景的圆件则以半径计量。统一保留原有局部坐标，
导出后由实例决定涂色、变形与运动。材质只供查看可编辑源件时辨认。
"""

from itertools import product
from math import cos, pi, sin, sqrt, tau

import bmesh
import bpy
from mathutils import Vector


ASSETS = (
    'craft_sphere', 'craft_box', 'craft_tube', 'craft_cone', 'craft_ring', 'craft_gem',
    'craft_block', 'craft_boulder', 'craft_rock', 'craft_round', 'craft_post', 'craft_spire',
    'craft_pot', 'craft_gable', 'craft_leaf', 'craft_fruit',
)


def carve(name, points, faces, tint, smooth=False, bevel=0, segments=1):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    if smooth:
        for face in mesh.polygons:
            face.use_smooth = True
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    mat = bpy.data.materials.new("craft." + ASSET_KIND.removeprefix("craft_"))
    mat.diffuse_color = (*tint, 1)
    mat.roughness = .54
    mesh.materials.append(mat)
    if bevel:
        edge = obj.modifiers.new("边角打磨", "BEVEL")
        edge.limit_method = "ANGLE"
        edge.angle_limit = .81
        edge.width = bevel
        edge.segments = segments
        edge.harden_normals = True
    return obj


def shell(name, rings, tint, smooth=False, bevel=0, segments=1):
    """逆时针的封闭截面，自下而上连成实体，允许端点收束为单顶点。"""
    vertices = []
    faces = []
    previous = []
    for row in rings:
        indices = list(range(len(vertices), len(vertices) + len(row)))
        vertices.extend(row)
        if not previous:
            if len(indices) >= 3:
                faces.append(tuple(reversed(indices)))
        else:
            for i in range(max(len(previous), len(indices))):
                if len(previous) == 1:
                    faces.append((previous[0], indices[i], indices[i-1]))
                elif len(indices) == 1:
                    faces.append((previous[i-1], previous[i], indices[0]))
                else:
                    faces.append((previous[i-1], previous[i], indices[i], indices[i-1]))
        previous = indices
    if len(previous) > 1:
        faces.append(tuple(previous))
    return carve(name, vertices, faces, tint, smooth, bevel, segments)


def circle(radius, z, count, yaw=0):
    return [(radius*cos(tau*i/count+yaw), radius*sin(tau*i/count+yaw), z) for i in range(count)]


def bead(name, radius, sides, bands, tint):
    rings = [[(0, 0, -radius)]]
    for j in range(1, bands):
        angle = j*pi/bands
        rings.append(circle(radius*sin(angle), -radius*cos(angle), sides))
    rings.append([(0, 0, radius)])
    return shell(name, rings, tint, True)


def wood(name, width, segments):
    rings = [[(u, v, z) for u, v in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))] for z in (-.5, .5)]
    return shell(name, rings, (.81, .496, .203), bevel=width, segments=segments)


def turn(name, profile, sides, tint):
    rings = [circle(r, z, sides, -pi/2) if r else [(0, 0, z)] for r, z in profile]
    obj = shell(name, rings, tint, True)
    # 端面保留平切的木纹，不把端面的法线带到圆周侧壁。
    for face in obj.data.polygons:
        if len(face.vertices) == sides:
            face.use_smooth = False
    return obj


def loop():
    # 旧环在游戏的 XY 面，局部 Z 厚度按一单位计。膨胀留在源件变换上，
    # 使导出时的法线按厚度逆变换，缩成细提梁后仍保留浑圆的截面。
    vertices = []
    faces = []
    for k in range(36):
        a = tau*k/36
        for i in range(10):
            b = tau*i/10
            r = .435 + .065*cos(b)
            vertices.append((r*cos(a), -.065*sin(b), r*sin(a)))
            left, right = 10*k, 10*((k+1) % 36)
            faces.append((left+i, right+i, right+(i+1)%10, left+(i+1)%10))
    obj = carve("黄铜提环", vertices, faces, (.84, .444, .088), True)
    obj.scale.y = 1/.13
    obj.active_material.metallic = .54
    obj.active_material.roughness = .35
    return obj


def jewel(gem=False, divisions=1):
    # 依局部轴构造黄金矩形，保持历史宝石的五边形切面朝向与幅宽。
    phi = (1 + sqrt(5)) / 2
    span = 1/phi if gem else 1
    source = list(product((-1, 1), repeat=3)) if gem else []
    for i, j in product((-span, span), (-phi, phi)):
        source.extend(((0, i, j), (i, j, 0), (j, 0, i)))
    scale = .5 if gem else 1
    bm = bmesh.new()
    for x, y, z in source:
        bm.verts.new(Vector((x, -z, y)).normalized()*scale)
    bmesh.ops.convex_hull(bm, input=list(bm.verts))
    if gem:
        bmesh.ops.dissolve_limit(bm, angle_limit=.01, verts=list(bm.verts), edges=list(bm.edges))
    if divisions > 1:
        bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=divisions-1, use_grid_fill=True)
        for vertex in bm.verts:
            vertex.co.normalize()
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.verts.index_update()
    points = [v.co.copy() for v in bm.verts]
    faces = [tuple(v.index for v in face.verts) for face in bm.faces]
    bm.free()
    return carve("十二面切珠" if gem else "石坯", points, faces, (.233, .292, .476), divisions > 1)


def gable():
    rings = [[(-.5, y, 0), (.5, y, 0), (0, y, 1)] for y in (.5, -.5)]
    return shell("三角山墙", rings, (.68, .274, .139))


def build():
    red = (.65, .185, .076)
    cedar = (.819, .431, .165)
    parts = {
        'craft_sphere': lambda: bead("青绿圆珠", .5, 20, 14, (.069, .37, .304)),
        'craft_box': lambda: wood("椴木方块", .031, 2),
        'craft_tube': lambda: turn("漆木圆柱", ((.484,-.5),(.496,-.496),(.5,-.484),
                                            (.5,.484),(.496,.496),(.484,.5)), 24, red),
        'craft_cone': lambda: turn("圆锥", ((.489,-.5),(.5,-.49),(.014,.473),(0,.5)), 18, cedar),
        'craft_ring': loop,
        'craft_gem': lambda: jewel(True),
        'craft_block': lambda: wood("岛景木块", .069, 1),
        'craft_boulder': jewel,
        'craft_rock': lambda: jewel(divisions=2),
        'craft_round': lambda: jewel(divisions=3),
        'craft_post': lambda: turn("立柱", ((.978,-.5),(1,-.481),(1,.481),(.978,.5)), 18, cedar),
        'craft_spire': lambda: turn("尖顶", ((1,-.5),(.01,.5)), 9, red),
        'craft_pot': lambda: turn("收口木桩", ((1,-.5),(.75,.5)), 12, cedar),
        'craft_gable': gable,
        'craft_leaf': lambda: bead("冠叶", 1, 10, 8, (.154, .351, .069)),
        'craft_fruit': lambda: bead("果实", 1, 16, 10, red),
    }
    parts[ASSET_KIND]()


build()
