"""鹿角珊瑚，贝塞尔枝条保留在母版，体素融合仅在导出时执行。"""
import bpy
from math import sin,cos

def paint(name,rgb):
    material=bpy.data.materials.new(name)
    material.diffuse_color=[((x/255+.055)/1.055)**2.4 for x in rgb]+[1]
    material.roughness=.66
    return material

stem=paint("coral.main",(252,104,92))
base=paint("coral.rock",(73,124,138))
pearl=paint("coral.tips",(255,185,148))
curve=bpy.data.curves.new("鹿角珊瑚枝",'CURVE')
curve.dimensions='3D'
curve.resolution_u=4
curve.bevel_depth=.095
curve.bevel_resolution=2
curve.use_fill_caps=True
curve.materials.append(stem)

def branch(side,coords,twist=0):
    spline=curve.splines.new("BEZIER")
    spline.bezier_points.add(len(coords)-1)
    for point,(x,z,r) in zip(spline.bezier_points,coords):
        point.co=(x*side,twist*x+.059*sin(4*z+side)*x,z)
        point.radius=r
        point.handle_left_type=point.handle_right_type='AUTO'
    end=spline.bezier_points[-1]
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.094*r,location=end.co)
    bud=bpy.context.object
    bud.name="生长点"
    bud.data.materials.append(pearl)
    for f in bud.data.polygons:f.use_smooth=True

branch(1,[(0,0,1.49),(.03,.43,1.19),(-.03,.84,.958),(.05,1.21,.616)])
for s in (-1,1):
    t=s*.19
    branch(s,[(0,.25,1.074),(.38,.451,.93),(.51,.719,.757),(.49,1.04+s*.062,.58)],t)
    branch(s,[(.38,.45,.77),(.714,.57,.618),(.829,.81,.47)],t)
    branch(s,[(.51,.73,.63),(.67,.821,.55),(.71,.965,.44)],t)
    branch(s,[(0,.57,.763),(.229,.763,.714),(.258,1.132-s*.047,.535)],-.455)
    branch(s,[(.25,.89,.46),(.37,1.06,.35)],-.455)
    branch(s,[(0,.21,.69),(.166,.361,.596),(.225,.57,.456)],.935)
    branch(s,[(0,.876,.49),(.121,1.04,.371)],.051)
obj=bpy.data.objects.new("鹿角珊瑚",curve)
bpy.context.scene.collection.objects.link(obj)
smooth=obj.modifiers.new("圆润枝杈","REMESH")
smooth.mode='VOXEL'
smooth.voxel_size=.029
smooth.use_smooth_shade=True
relax=obj.modifiers.new("软化","SMOOTH")
relax.factor=.671
relax.iterations=4
decimate=obj.modifiers.new("游戏网格","DECIMATE")
decimate.ratio=.244
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=(0,0,.075))
foot=bpy.context.object
foot.name="礁座"
foot.scale=(.42,.325,.138)
foot.data.materials.append(base)
for f in foot.data.polygons:f.use_smooth=True
