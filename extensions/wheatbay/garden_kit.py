"""岛上园艺、家具和居民的共同部件。坐标为 Blender 的右手系，正面在 -Y。"""

from math import cos, pi, sin, tau
from random import Random

from mathutils import Vector
from quay_kit import frame, loft, material, oval, part, pole, ring, rod, rope

oak = 'aa6536'
cedar = 'c68649'
honey = 'e6a554'
walnut = '72402a'
iron = '294653'
brass = 'e4a743'
bronze = '9c5b2f'
china = 'fff2d6'
red = 'cb4433'
sea = '247e85'
leafy = ['3e743d', '699837', '94ba48', 'b0cc46']
sandstone = ['a38e79', 'cfb797', 'ac9985', 'c0a68e', 'decca6']


def snow():
    return material('snow.绒面', 'ecf5ef')


def arc(label, x, y, z, rx, rz, a, b, radius, tint, count=12):
    path = [(x + rx * cos(a + (b - a)*i/count), y, z + rz * sin(a + (b - a)*i/count))
            for i in range(count + 1)]
    return rope(label, path, (0, 1, 0), radius, tint)


def branch(label, path, tint, sides=7):
    """在路径切线的垂面上逐段收窄，枝干末端插入叶团内部。"""
    pts = [Vector(v[:3]) for v in path]
    loops = []
    u = None
    for i, p in enumerate(pts):
        axis = (pts[min(len(pts)-1, i+1)] - pts[max(0, i-1)]).normalized()
        if u is None:
            u = axis.orthogonal().normalized()
        v = axis.cross(u).normalized()
        u = v.cross(axis)
        loops.append([p + path[i][3] * (u*cos(tau*a/sides) + v*sin(tau*a/sides)) for a in range(sides)])
    return loft(label, loops, tint, True)


def leaf(x, y, z, length, tint, angle, up=.4, width=.32, drop=.18):
    """一片有隆起中肋、尖端略下垂的实心叶片。"""
    with frame(x, y, z, turn=angle, ry=-up):
        points = [(0, 0, 0), (1, 0, -drop), (.43, width, .02), (.43, -width, .02),
                  (.4, 0, .135), (.4, 0, -.052)]
        faces = [(0, 3, 4), (3, 1, 4), (1, 2, 4), (2, 0, 4),
                 (0, 5, 3), (3, 5, 1), (1, 5, 2), (2, 5, 0)]
        part('尖叶', [tuple(a * length for a in p) for p in points], faces, tint, smooth=True)


def blossom(x, y, z, size, tint, turn=0, pitch=1.16, count=5, heart='fbb636'):
    with frame(x, y, z, turn=turn, scale=size, rx=pitch):
        for i in range(count):
            with frame(turn=tau*i/count):
                leaf(.035, 0, 0, .98, tint, 0, .21, .38 if count < 8 else .23, .025)
        oval('花蕊', 0, 0, .097, .34, .34, .241, heart, 6, 3)


def tuft(x, y, z, size, seed=0, daisies=False):
    rng = Random(seed)
    with frame(x, y, z, scale=size):
        for k in range(8):
            leaf(0, 0, .02, rng.uniform(.55, 1.14), leafy[(k + seed) % 4],
                 k*2.4, rng.uniform(.44, 1.48), .19, .31)
        if daisies:
            rod('雏菊茎', (0, 0, 0), (.12, -.061, .96), .047, leafy[0], 5)
            blossom(.12, -.061, .96, .42, 'fffadb', .08, .97, 7)


def pebble(x, y, z, w, d, h, color, seed=7, n=9, flat=False):
    rng = Random(seed)
    phase = rng.random() * tau
    curve = [(cos(a*tau/n + phase)*rng.uniform(.90, 1.10), sin(a*tau/n + phase)*rng.uniform(.86, 1.09))
             for a in range(n)]
    profile = [(-.81, .74), (-.27, 1), (.52, .95), (.84, .74)] if flat else [
        (-.82, .58), (-.16, 1), (.53, .87), (.92, .47)]
    loops = [[(x+w*u*r, y+d*v*r, z+h*(t + .056*v + .037*u)) for u, v in curve] for t, r in profile]
    return loft('手凿块石', loops, color, True)


def buds(x, y, z, r, color, density=8):
    oval('簇花', x, y, z, r*.85, r*.85, r*.69, color, 8, 4)
    for i in range(density):
        h = i / density
        a = i * 2.39996
        spread = r*.8*(1-h*h)**.5
        blossom(x + cos(a)*spread, y + sin(a)*spread, z + h*r*.7, r*.43,
                color, a+pi/2, 1.37*(1-h)+.16, 4, china)
