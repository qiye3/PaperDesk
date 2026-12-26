"""散养动物的归巢标记、喂食时的谷粒和接触阴影。"""
import bpy
from math import cos, sin, pi
from production_models import colour
from harbor_meadow import oval, honey, oak, wood, cream

ASSETS = ('pasture_bed', 'pasture_food', 'pasture_shade')


def disc(name, where, radius, size, color):
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=radius, depth=.012, location=where)
    obj = colour(bpy.context.object, color, name)
    obj.scale = (1, size, 1)


if ASSET_KIND == 'pasture_bed':
    # 草窝前方留下半格，低头时嘴正对浅碗。
    disc('hay', (0,.065,.008), .301, .8, 'd6a248')
    for i in range(9):
        t = i*2.4
        x = .19*cos(t)
        y = .065+.16*sin(t)
        oval(x,y,.018,.102,.021,.018,cream if i%3==0 else honey,0,t+1.16)
    disc('bowl', (0,-.355,.041), .127, .88, wood)
    bpy.ops.mesh.primitive_torus_add(major_radius=.116, minor_radius=.029, major_segments=20,
                                   minor_segments=6, location=(0,-.355,.062))
    rim = colour(bpy.context.object, oak)
    rim.scale.y = .88
    for face in rim.data.polygons:
        face.use_smooth = True
elif ASSET_KIND == 'pasture_food':
    for i in range(6):
        t = i * pi/3
        oval(.066*cos(t),-.355+.057*sin(t),.081,.034,.027,.022,honey if i%2 else cream,0,t)
    oval(0,-.355,.089,.052,.042,.03,honey)
else:
    disc('shadow',(0,0,0),1,1,'ffffff')
