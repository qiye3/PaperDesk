"""玉兰花树。保留树干与根系，展开枝条，并分别制作花苞与外层花瓣。"""
from pathlib import Path
import runpy

kit = runpy.run_path(str(Path(__file__).with_name("harbor_tree.py")))
bpy = kit["bpy"]
for obj in list(bpy.context.scene.objects):
    bpy.data.objects.remove(obj,do_unlink=True)
parts=kit["parts"]
parts[:]=[entry for entry in parts if entry[0] in ("主干","盘根","分枝")]
from math import tau, sin, cos
paint,limb,pillow,leaf=[kit[name] for name in ("paint","limb","pillow","leaf")]
colors=[paint("petals."+str(i),rgb) for i,rgb in enumerate(["cd5474","ee8097","ffafbc","ffdbcf","fff0de"])]
for i in range(8):
    angle=tau*i/8
    d=.657 if i%2==0 else .526
    x,y=d*cos(angle),d*sin(angle)
    z=1.124+.29*(i%2)+.092*cos(i*4.32)
    limb("花枝",[(0,0,.431,.095),(x*.354,y*.354,.681,.092),(x*.879,y*.879,z-.315,.056),(x,y,z,.034)],kit["bark"])
    for j in range(4):
        a=angle+tau*j/4
        cx,cy=x+.175*cos(a),y+.175*sin(a)
        h=z+.085*sin(a*3)
        pillow("花团",cx,cy,h,.235,.191,colors[1+j%2],a)
        for k in range(7):
            turn=a+tau*k/7
            leaf(cx,cy,h+.039,turn,.313,.114,-.675-.21*sin(k),colors[2+(j+k)%3])
        pillow("落雪",cx,cy,h+.224,.237,.086,kit["snow"],a)
pillow("花冠",0,0,1.401,.456,.321,colors[2],0)
for k in range(18):
    a=k*2.4
    leaf(.187*cos(a),.187*sin(a),1.583,a,.316,.138,-.803,colors[2+k%3])
pillow("落雪",0,0,1.781,.41,.098,kit["snow"],0)
for name,vertices,faces,material in parts:
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.materials.append(material)
    for face in mesh.polygons:
        face.use_smooth=True
    mesh.update()
    bpy.context.scene.collection.objects.link(bpy.data.objects.new(name,mesh))
