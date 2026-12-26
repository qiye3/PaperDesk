"""Run in background Blender with --factory-startup --python-exit-code 1 -P harbor_export.py -- OUTPUT_DIR."""
from pathlib import Path
import ast
import bpy
import sys
import runpy

root=Path(__file__).resolve().parent
sys.path.insert(0, str(root))
sys.dont_write_bytecode = True

def catalog():
    """分组导出保留独立源件。调用时可以传分组名，也可以只重做一个部件。"""
    groups = {}
    scripts = {}
    for script in sorted(root.glob('harbor_*.py')):
        key = script.stem.removeprefix('harbor_')
        if key == 'export':
            continue
        tree = ast.parse(script.read_text(encoding='utf-8'))
        kinds = (key,)
        for node in tree.body:
            if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == 'ASSETS' for t in node.targets):
                kinds = ast.literal_eval(node.value)
                break
        for kind in kinds:
            if kind in scripts or not kind.replace('_', '').isascii() or not kind.replace('_', '').isalpha() or not kind.islower():
                raise ValueError(f'Invalid asset id: {kind}')
            scripts[kind] = script
        groups[key] = kinds
    targets = sys.argv[sys.argv.index('--')+2:] or groups.keys()
    for key in targets:
        for kind in groups.get(key, (key,)):
            yield kind, scripts[kind]

def export_asset(kind, script, out=None):
    """仅近景保存可编辑源件。手工远景与近景共用导出坐标、材质处理和清理步骤。"""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    runpy.run_path(str(script), init_globals={'ASSET_KIND': kind, 'DISTANT': out is None})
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
    if out is not None:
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
    directory = root / 'lod' if out is None else root
    bpy.ops.export_scene.gltf(filepath=str(directory/f'harbor_{kind}.glb'),export_format='GLB',
                              use_selection=True,export_yup=True,export_texcoords=False,
                              export_animations=False,export_extras=False,export_cameras=False)

if __name__ == '__main__':
    output = Path(sys.argv[sys.argv.index('--')+1]).resolve()
    output.mkdir(parents=True,exist_ok=True)
    for name, source in catalog():
        export_asset(name, source, output)
