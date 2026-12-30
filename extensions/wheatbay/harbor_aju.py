"""沿用阿橘的脸、虎斑和铜铃。材质前缀供游戏识别关节，站姿和趴姿共用同一张网格。"""
from math import cos, pi, sin
from pathlib import Path
from runpy import run_path

import bpy

from garden_kit import arc
from quay_kit import loft, material, oval

friend = run_path(str(Path(__file__).with_name("harbor_friend.py")), init_globals={"ASSET_KIND": "friend_cat"})
joints = {
    "猫身": "body", "白胸": "chest", "虎斑": "body", "后腿": "hip", "后爪": "hind",
    "前腿": "arm", "前爪": "paw", "小趾": "paw", "猫耳": "ear", "耳内": "ear",
    "眼睛": "eye", "眼里高光": "eye", "项圈": "collar", "铃铛": "bell", "铃边": "bell",
    "铃孔": "bell", "铃口": "bell",
}
groups = {}
for obj in list(bpy.context.scene.objects):
    label = obj.name.split(".")[0]
    joint = joints.get(label, "head")
    original = obj.active_material
    key = joint + "." + original.name
    if key not in groups:
        surface = original.copy()
        surface.name = key
        groups[key] = surface
    obj.active_material = groups[key]

# 闭眼时以贴脸的弧线替换睁眼高光。舌尖只在舔爪时露出。
lashes = material("lid.闭眼", friend["iris"])
for side in (-1, 1):
    arc("弯眼睑", .078 * side, -.258, .435, .029, .012, pi, 2 * pi, .005, lashes, 8)
oval("粉舌尖", 0, -.29, .359, .022, .01, .031, material("tongue.舌尖", "ff827a"), 12, 7)

# 尾部按弧长展开，游戏中每个截面沿同一条三次曲线定向，尾纹随截面一起弯曲。
rings = []
sides = 12
for index in range(25):
    t = index / 24
    radius = .056 + .01 * sin(pi * t) ** 2
    if index >= 22:
        radius = (.053, .042, .016)[index - 22]
    rings.append([
        (radius * cos(angle * 2 * pi / sides), .64 * t, .1 - radius * sin(angle * 2 * pi / sides))
        for angle in range(sides)
    ])
tail = loft("软尾", rings, material("tail.橘毛", friend["orange"]), True)
tail.data.materials.append(material("tail.虎斑", friend["tabby"]))
for face in tail.data.polygons:
    if face.index // sides in (4, 5, 10, 11, 16, 17):
        face.material_index = 1
