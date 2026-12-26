"""Generate lightweight distance meshes in Blender from exported masters.

blender --background --factory-startup --python-exit-code 1 -P scripts/harbor-lod.py [-- tree magnolia ...]
Only the derived GLBs in extensions/wheatbay/lod are written. Originals stay editable.
"""
import json
import struct
import sys
from pathlib import Path

import bmesh
import bpy

root = Path(__file__).resolve().parents[1] / 'extensions/wheatbay'
lod = root / 'lod'
lod.mkdir(exist_ok=True)
sys.dont_write_bytecode = True
sys.path.insert(0, str(root))
from harbor_export import export_asset
targets = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def triangles(path):
    with path.open('rb') as stream:
        stream.seek(12)
        length = struct.unpack('<I', stream.read(4))[0]
        stream.seek(20)
        gltf = json.loads(stream.read(length))
    return sum(gltf['accessors'][p['indices']]['count'] // 3 for p in gltf['meshes'][0]['primitives'])


def reduce_asset(path):
    before = triangles(path)
    name = path.stem.removeprefix('harbor_')
    if name in ('grove_cedar','grove_oak','grove_birch','grove_bush'):
        export_asset(name, root / 'harbor_grove.py')
        print('LOD', name, before, triangles(lod/path.name))
        return
    if before < 900 or name.startswith(('friend_', 'craft_')):
        return
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path), merge_vertices=False)
    obj = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
    bpy.context.view_layer.objects.active = obj
    # 每件 GLB 只有一个网格。还原因 glTF 分裂的锐边顶点，保留不同部件和材质。
    mesh = bmesh.new()
    mesh.from_mesh(obj.data)
    bmesh.ops.remove_doubles(mesh, verts=list(mesh.verts), dist=0.000005)
    mesh.to_mesh(obj.data)
    mesh.free()
    obj.data.update()
    if obj.data.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    mod = obj.modifiers.new('远景轮廓', 'DECIMATE')
    mod.decimate_type = 'COLLAPSE'
    dense = name in ('tree', 'magnolia', 'shore', 'coral') or name.startswith('grove_')
    dense = dense or name in ('mallard', 'quail', 'goat', 'alpaca', 'bunny', 'silkworm', 'apiary', 'goose',
                              'strawberry', 'pumpkin', 'cabbage', 'tomato', 'rice', 'mulberry', 'aubergine', 'potato')
    mod.ratio = max(0.065 if dense else 0.12, min(0.36, (690 if dense else 1400)/before))
    mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # 消去减面后极小部件留下的重复面和孤立边，防止 glTF 法线分裂。
    obj.data.validate(clean_customdata=True)
    obj.data.update()
    obj.data.calc_loop_triangles()
    after = len(obj.data.loop_triangles)
    if not after or after >= before * .78:
        print(name, 'keep', before)
        return
    dest = lod / path.name
    bpy.ops.export_scene.gltf(filepath=str(dest), export_format='GLB', use_selection=True,
                             export_yup=True, export_texcoords=False, export_animations=False,
                             export_extras=False, export_cameras=False)
    print('LOD', name, before, after)


paths = [root / f'harbor_{name}.glb' for name in targets] if targets else sorted(root.glob('harbor_*.glb'))
for source in paths:
    reduce_asset(source)
