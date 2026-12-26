"""Run in background Blender with --factory-startup --python-exit-code 1 -P harbor_export.py -- OUTPUT_DIR."""
from pathlib import Path
import bpy
import sys
import runpy

root=Path(__file__).resolve().parent
out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True,exist_ok=True)
for kind in sys.argv[sys.argv.index('--')+2:] or ('shore','home','tree','magnolia','alpine','moon','sail','coral',
                                               'oven','picnic','carrot','biscuit','board','sprig'):
    script=root/f'harbor_{kind}.py'
    if not script.exists():
        raise FileNotFoundError(script)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    runpy.run_path(str(script))
    for material in bpy.data.materials:
        color=tuple(material.diffuse_color)
        material.use_nodes=True
        shader=next(node for node in material.node_tree.nodes if node.type=='BSDF_PRINCIPLED')
        shader.inputs['Base Color'].default_value=color
        shader.inputs['Roughness'].default_value=material.roughness
        shader.inputs['Metallic'].default_value=material.metallic
    bpy.context.view_layer.update()
    for obj in bpy.context.scene.objects:
        obj.select_set(False)
        if obj.type=='MESH' and obj.active_material and obj.active_material.name.startswith("snow"):
            obj.hide_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out/f'{kind}.blend'),compress=True)
    # Flatten only in memory. The saved master retains modifiers and separate parts.
    for obj in bpy.context.scene.objects:
        obj.hide_set(False)
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active=next(obj for obj in bpy.context.selected_objects if obj.type=='MESH')
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    obj=bpy.context.object
    obj.name=kind
    obj.data.calc_loop_triangles()
    print(kind,len(obj.data.loop_triangles),'triangles',tuple(obj.dimensions))
    bpy.ops.export_scene.gltf(filepath=str(root/f'harbor_{kind}.glb'),export_format='GLB',
                              use_selection=True,export_yup=True,export_texcoords=False,
                              export_animations=False,export_extras=False,export_cameras=False)
