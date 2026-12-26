"""A shallow granite outcrop with strata, barnacles and a five-armed sea star."""
import bpy
import math
import random

rng = random.Random(631)

def pigment(name, rgb):
    material = bpy.data.materials.new(name)
    material.diffuse_color = [((value/255+.055)/1.055)**2.4 for value in rgb] + [1]
    return material

rock = pigment("shoreGranite", (133,143,146))
edge = pigment("shoreSandstone", (205,172,135))
wet = pigment("shoreWet", (80,110,114))
shell = pigment("shorePearl", (255,234,188))
coral = pigment("shoreStar", (244,98,61))
sand = pigment("shoreSand", (233,202,158))

def pebble(name, location, radii, material, steps=2, roughness=.08):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=steps,location=location)
    obj=bpy.context.object
    obj.name=name
    obj.data.materials.append(material)
    for v in obj.data.vertices:
        for i in range(3):
            value=v.co[i]
            v.co[i]=math.copysign(abs(value)**.77,value)*radii[i]*rng.uniform(1-roughness,1+roughness)
    for face in obj.data.polygons:
        face.use_smooth=True
    return obj

for i,(x,y,h,w,d) in enumerate([(-.26,.09,.69,.58,.45),(.42,.17,.46,.37,.38),(.14,-.33,.245,.405,.25),(-.68,-.23,.18,.31,.22),(.76,-.18,.16,.28,.23)]):
    obj=pebble("花岗岩", (x,y,.05),(w,d,h),rock if i<2 else edge,3)
    obj.data.materials.append(wet)
    for f in obj.data.polygons:
        if f.center.z < .095: f.material_index=1
    obj.rotation_euler=(.11,-.13,.25*i)
    for j in range(3):
        a=2*math.pi*rng.random()
        size=rng.uniform(.055,.15)
        pebble("潮石",(x+w*math.cos(a),y+d*math.sin(a),.035),(size,size*.83,size*.61),[edge,sand,wet][j])
for i in range(9):
    x=-.46+rng.uniform(-.15,.13)
    z=.18+rng.uniform(.0,.15)
    pebble("藤壶",(x,-.32,z),(.042,.034,.053),shell)
for i in range(5):
    a=i*math.tau/5+.17
    dx,dy=math.cos(a),math.sin(a)
    obj=pebble("海星腕",(.18+dx*.079,-.374+dy*.079,.298),(.114,.048,.033),coral)
    obj.rotation_euler.z=a
    for r in [.066,.114]:
        pebble("星点",(.18+dx*r,-.374+dy*r,.33),(.012,)*3,shell,1)
pebble("海星",(.18,-.374,.30),(.081,.08,.047),coral)
