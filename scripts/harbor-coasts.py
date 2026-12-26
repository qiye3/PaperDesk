"""Use Blender to produce editable island bases. Run after harbor-coasts.cjs with the same directory."""
import sys
from pathlib import Path
import struct
import bpy
import numpy as np

work = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
assets = Path(__file__).resolve().parents[1] / 'extensions/wheatbay/coasts'
assets.mkdir(exist_ok=True)


def ease(values, low, high):
    x = np.clip((values - low) / (high - low), 0, 1)
    return x * x * (3 - 2 * x)


def coast(name, title):
    data = bytearray((work / f'{name}.grid').read_bytes())
    width, rows, seed = struct.unpack_from('<HHI', data)
    count = (width + 1) * (rows + 1)
    samples = np.frombuffer(data, dtype=np.dtype([('height','<i2'),('tint','u1',3),('stripe','u1')]),
                            offset=8, count=count)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    # 第一个顶点在西北角。保存为四边形控制网，游戏沿同一条对角线拆成三角形。
    grid = np.arange(count, dtype=np.int32).reshape(rows + 1, width + 1)
    points = np.zeros((count, 3), dtype=np.float32)
    points[:, 0] = np.tile(np.linspace(-28, 28, width + 1), rows + 1)
    points[:, 1] = np.repeat(np.linspace(25, -25, rows + 1), width + 1)
    points[:, 2] = samples['height'] / 32000
    faces = np.stack([grid[:-1, :-1], grid[1:, :-1], grid[1:, 1:], grid[:-1, 1:]], axis=-1)
    mesh = bpy.data.meshes.new(title + ' · 地表')
    mesh.vertices.add(count)
    mesh.vertices.foreach_set('co', points.ravel())
    mesh.loops.add(faces.size)
    mesh.loops.foreach_set('vertex_index', faces.ravel())
    mesh.polygons.add(rows * width)
    mesh.polygons.foreach_set('loop_start', np.arange(0, faces.size, 4, dtype=np.int32))
    mesh.update(calc_edges=True)
    if mesh.validate():
        raise ValueError('Unexpected topology ' + name)
    island = bpy.data.objects.new(title, mesh)
    bpy.context.scene.collection.objects.link(island)
    bpy.context.view_layer.objects.active = island
    attr = mesh.color_attributes.new(name='岸色', type='FLOAT_COLOR', domain='POINT')
    colors = np.ones((count, 4), dtype=np.float32)
    colors[:, :3] = samples['tint'] / 220
    attr.data.foreach_set('color', colors.ravel())
    mat = bpy.data.materials.new('草地 · 沙岸')
    mat.use_nodes = True
    node = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name = attr.name
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value = .98
    mat.node_tree.links.new(node.outputs['Color'], shader.inputs['Base Color'])
    mesh.materials.append(mat)
    # 岛上经营格和玩家开凿的池塘在游戏中叠加，源文件的形态键只表示默认水道。
    if name != 'reef':
        island.shape_key_add(name='地形基底')
        key = island.shape_key_add(name='默认河湖')
        offset = 8 + 6 * count + 65536
        flow = (np.frombuffer(data, dtype=np.uint8, count=count, offset=offset).astype(np.float32) - 1) / 88 - .56
        river = points.copy()
        channel = .445 - .232 * ease(flow, -.54, -.19) - .64 * ease(flow, -.12, .29)
        river[:, 2] = np.minimum(river[:, 2], np.where(flow <= -.54, .5, channel))
        key.data.foreach_set('co', river.ravel())
        key.value = 1
    bpy.ops.wm.save_as_mainfile(filepath=str(work / f'coast_{name}.blend'), compress=True)
    mesh.vertices.foreach_get('co', points.ravel())
    mesh.color_attributes['岸色'].data.foreach_get('color', colors.ravel())
    samples['height'][:] = np.rint(points[:, 2] * 32000).astype('<i2')
    samples['tint'][:] = np.rint(colors[:, :3] * 220).astype('u1')
    (assets / f'{name}.bin').write_bytes(data)


for key, title in [('port','纸帆港'), ('wind','风车湾'), ('tide','潮汐岛'), ('reef','珊瑚深湾')]:
    coast(key, title)
