"""Transparent stock atlas. Run in Blender with --factory-startup -b -P production_icons.py."""
from pathlib import Path
import runpy
from math import pi, cos, sin
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parent
kit = runpy.run_path(str(root / 'production_models.py'))
box, drum, oval = (kit[name] for name in ('box', 'drum', 'roundel'))
white, cream, wood, oak, green, teal = (kit[name] for name in ('white', 'cream', 'wood', 'oak', 'green', 'teal'))

# 每件先在原点建好，再按相机空间包围盒对齐。顺序与岛上仓库图标一致。
icons = ['corn', 'feed', 'milk', 'cheese', 'wool', 'cotton',
         'cloth', 'blanket', 'log', 'plank', 'stone', 'brick',
         'orange', 'cane', 'sugar', 'jam', 'oil', 'omelet']


def make(kind):
    if kind in ['cheese', 'jam', 'omelet']:
        kit['picnic_food'](kind)
    if kind == 'corn':
        for row in range(6):
            for i in range(8):
                a = i*pi/4+.12*row
                r = .19-.009*row
                oval((r*cos(a),r*sin(a),.13*row),(.086,.086,.082),'f5a719' if row%2 else 'ffcc22')
        for i in [-1, 1]:
            oval((i*.236,-.13,.151),(.087,.127,.373),green).rotation_euler.y = i*.57
    if kind == 'orange':
        oval((0,0,0),(.43,.434,.392),'ff8f22')
        oval((.119,0,.414),(.204,.102,.06), green).rotation_euler.y = -.46
        drum((0,0,.386),.033,.16,wood)
    if kind == 'feed':
        drum((0,0,0),.29,.548,oak,.351)
        drum((0,0,.249),.368,.084,wood)
        for i in range(17):
            r = .262*(i/17)**.5
            oval((r*sin(i*2.4),r*cos(i*2.4),.386-r*.32),(.086,.089,.076),'f9bf32')
        box((0,-.31,.01),(.256,.061,.203),cream)
        oval((0,-.343,.013),(.061,.019,.073),green)
    if kind in ['milk','oil']:
        color = white if kind=='milk' else 'f8b119'
        band = '4f9cbb' if kind=='milk' else green
        drum((0,0,.271),.253,.542,color)
        drum((0,0,.611),.253,.158,color,.134)
        drum((0,0,.75),.134,.15,color)
        drum((0,0,.836),.148,.081,band)
        drum((0,0,.288),.257,.223,band)
        box((0,-.261,.289),(.179,.027,.108),cream,.009)
    if kind == 'wool':
        for i in range(9):
            oval((.25*sin(i*2.4),.19*cos(i*2.4),.11*cos(i*1.3)),(.229,.221,.199),'f9e4ba')
        for i in range(3):
            oval((0,-.311,.025),(.277-i*.079,.106,.248-i*.066),white if i%2==0 else 'cca271')
    if kind == 'cotton':
        for i in range(3):
            leaf=oval((.24*cos(i*2.094),.24*sin(i*2.094),-.193),(.112,.311,.07),green)
            leaf.rotation_euler.z = i*2.094-pi/2
            oval((.198*cos(i*2.094),.198*sin(i*2.094),.029),(.259,.256,.273), white)
        drum((0,0,-.321),.05,.318,wood)
    if kind in ['log','cloth']:
        color = wood if kind=='log' else teal
        for i in [-1,1]:
            for y,r,length,c in [(.03,.183,.93,color), (-.45,.146,.042,cream),(-.482,.078,.021,oak if kind=='log' else teal)]:
                drum((i*.188,y,.042*i),r,length,c).rotation_euler.x = pi/2
        box((0,0,.016),(.771,.177,.471),oak if kind=='log' else cream,.084)
    if kind == 'cane':
        for i in [-1,0,1]:
            for level in range(3):
                drum((i*.209,.077*abs(i),level*.299),.104,.312,'94ae41')
                drum((i*.209,.077*abs(i),level*.299+.151),.118,.054,'ecdc81')
    if kind in ['brick','stone','plank','blanket']:
        tints = {'brick':('be482f','e7784f'),'stone':('8e9296','aeb9b7'),
                 'plank':('af662d','eba755'),'blanket':('cb5340','f58d69')}
        for i in range(3):
            ob = box((0,0,.155*i),(1.18,.38,.151) if kind=='plank' else (.811,.532,.184),
                     tints[kind][i%2],.051 if kind in ['stone','blanket'] else .017)
            ob.rotation_euler.z = (i-1)*.211
        if kind=='blanket':
            for i in [-1,1]:
                bar = box((i*.211,i*.045,.4),(.074,.493,.033),cream)
                bar.rotation_euler.z=.211
    if kind == 'sugar':
        for i in [-1,1]:
            for j in [-1,1]:
                box((i*.175,j*.175,0),(.332,.33,.333),white,.038)
        box((0,0,.33),(.345,.342,.335),cream,.035).rotation_euler.z=.435


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.object.camera_add(location=(0,-10,0))
camera = bpy.context.object
camera.rotation_euler = (pi/2,0,0)
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 6
scene.camera = camera
for i, kind in enumerate(icons):
    before = set(scene.objects)
    make(kind)
    pivot = bpy.data.objects.new(kind,None)
    children = set(scene.objects)-before
    scene.collection.objects.link(pivot)
    for child in children:
        child.parent = pivot
    pivot.rotation_euler = (.51, -.38 if kind in ['corn','cane'] else .07, -.432)
    bpy.context.view_layer.update()
    points = [obj.matrix_world @ Vector(point) for obj in children for point in obj.bound_box]
    left, right = min(p.x for p in points), max(p.x for p in points)
    bottom, top = min(p.z for p in points), max(p.z for p in points)
    scale = .892 / max(right-left, top-bottom)
    pivot.scale = (scale,)*3
    pivot.location = (i%6-2.5-(left+right)*scale/2,0,1-i//6-(top+bottom)*scale/2)
scene.render.engine='BLENDER_WORKBENCH'
scene.display.shading.color_type='MATERIAL'
scene.display.shading.show_cavity=True
scene.display.shading.light='STUDIO'
scene.view_settings.view_transform='Standard'
scene.view_settings.exposure=.32
scene.render.resolution_x=768
scene.render.resolution_y=384
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.color_mode='RGBA'
scene.render.filepath=str(root / 'production_icons.png')
bpy.ops.render.render(write_still=True)
