"""Transparent stock atlas. Run in Blender with --factory-startup -b -P meadow_icons.py."""
from pathlib import Path
import runpy
from math import pi, cos, sin
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parent
import sys
sys.path.insert(0, str(root))
sys.dont_write_bytecode = True
from harbor_meadow import ASSETS, make as model, drum
from production_models import honey, oak, cream

icons = [*ASSETS[:16], 'honey', 'roast']


def make(kind):
    if kind != 'honey':
        return model(kind)
    drum((0,0,.19),.171,.38,honey)
    drum((0,0,.19),.174,.138,cream)
    drum((0,0,.392),.154,.072,oak)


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
scene.render.filepath=str(root / 'meadow_icons.png')
bpy.ops.render.render(write_still=True)
