"""四季的近景母件与时令作物。用 harbor_export.py -- <目录> seasons 导出。"""
from math import sin, cos, pi, tau
import bpy
from mathutils import Vector
from production_models import colour, box, wood, oak, honey, cream
from harbor_meadow import stem, crop

ASSETS = ('spring_bough', 'winter_bough', 'blue_hydrangea', 'autumn_sheaf',
          'cherry_petal', 'maple_leaf', 'butterfly_wing', 'winter_shelter', 'porch_seat',
          'blush_berry', 'sun_tomato', 'cream_pumpkin', 'violet_cabbage')
frost = 'f3f9ff'
bark = '84472c'


def bud(x, y, z, a, b, c, tint, tilt=0, turn=0, group='bud'):
    # 小花和枝梢共用平滑的二十面体，圆冠和大块积雪增加一层细分。
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2 if max(a,b,c)>.12 else 1, radius=1, location=(x,y,z))
    obj = colour(bpy.context.object, tint, group)
    obj.scale = a,b,c
    obj.rotation_euler = 0,tilt,turn
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def floret(x, y, z, r, turn, tint, count=5):
    for i in range(count):
        angle = turn+i*tau/count
        bud(x+.56*r*cos(angle),y+.56*r*sin(angle),z,.64*r,.45*r,.29*r,tint,-.32,angle)
    bud(x,y,z+r*.24,r*.3,r*.3,r*.3,'ffba46')


def bough(winter):
    stem((0,0,0),(.04,0,.7),.177,bark,.104)
    stem((.04,0,.64),(-.097,0,1.47),.114,'925030',.059)
    for i in range(5):
        a = i*tau/5
        stem((0,0,.18),(.28*cos(a),.28*sin(a),.034),.097,bark,.036)
    for i in range(8):
        a = i*2.4
        r = .6-.042*i
        z = .79+.103*i
        x,y = r*cos(a),r*sin(a)
        fork = (x,y,z+.23)
        stem((.04-.018*i,0,z-.18), fork, .077,bark,.046)
        if winter:
            bud(x*.61,y*.61,z+.177,r*.63,.082,.086,frost,-.49,a,'snow')
        for j in [-1,1]:
            t=a+j*.74
            tip = x+.268*cos(t),y+.268*sin(t),z+.51
            stem(fork,tip,.049,'965132',.023)
            stem(tip,(tip[0],tip[1],tip[2]+.146),.028,bark,.01)
            if winter:
                bud(x+.13*cos(t),y+.13*sin(t),z+.439,.205,.067,.076,frost,-.78,t,'snow')
                bud(*tip,.051,.049,.044,frost,group='snow')
                if (i+j)%3:
                    for k in [-1,1]:
                        bud(x+k*.047,y-.043,z+.161,.052,.053,.058,'d5422a')
        if winter:
            continue
        shades = ('ef8392','ff9fad','ffb4bc','ffd2c5')
        for j in range(4):
            t=j*2.4+i
            bud(x+.157*cos(t), y+.157*sin(t),z+.433+.056*j,.307,.292,.238,shades[(j+i)%3])
        for j in range(11):
            t = j*2.4
            d = .393-.021*j
            floret(x+d*cos(t),y+d*sin(t),z+.604+.026*j,.099,t,('ffe2db','ffbcca','fff2e5')[j%3])


def hydrangea():
    for i in range(9):
        t = i*2.4
        bud(.215*cos(t),.215*sin(t),.13,.224,.125,.065,('49804c','87bb48')[i%2],-.45,t)
    for j in range(4):
        x,y,h = .2*cos(j*2.4),.2*sin(j*2.4),.28+.045*j
        bud(x,y,h,.198,.194,.153,'557cc9')
        for i in range(12):
            a = i*2.4
            d = .164-.011*i
            floret(x+d*cos(a),y+d*sin(a),h+.056+.009*i,.063,a,('7bccf7','ada5ef','85a3ef')[i%3],4)


def sheaf():
    for i in range(16):
        t = i*2.4
        x,y=.157*cos(t),.157*sin(t)
        h=.48+.047*(i%5)
        stem((x*.68,y*.68,0),(x,y,h),.018,'e49b2c')
        for j in range(4):
            bud(x+.028*cos(t+j*pi),y+.028*sin(t+j*pi),h+.043*j,.04,.037,.067,('ffca4c','ffdf80')[i%2],.57,t+j*pi)
    for z in [.2,.245]:
        bpy.ops.mesh.primitive_torus_add(major_segments=12,minor_segments=5,major_radius=.139,minor_radius=.027, location=(0,0,z))
        colour(bpy.context.object,'b45022')
    for i in range(8):
        bud(.206+.112*cos(i*pi/4),-.145+.112*sin(i*pi/4),.154,.092,.095,.147,('f48b1e','ffad29')[i%2])
    stem((.206,-.145,.221),(.161,-.145,.394),.033,'5f7330')


def shelter():
    # 屋顶只盖住后侧，保留俯视时动物脸部和前方食盆的可见性。
    for side in [-1,1]:
        box((side*.405,.286,.388),(.081,.077,.776),wood,.012)
        box((side*.413,-.067,.391),(.062,.062,.78),oak,.008)
        box((side*.412,.196,.131),(.05,.39,.067),oak)
        box((side*.412,.196,.272),(.05,.39,.067),wood)
    for i in range(6):
        box((0,.351,.062+i*.124),(.844,.059,.115),('b56632','c9803c')[i%2])
    box((0,-.092,.765),(.936,.081,.091),wood,.01)
    for i in range(11):
        x = (i-5)*.084
        box((x,.163,.824),(.09,.59,.092),('e2a248','ffca72','f2bd5f')[i%3],.022).rotation_euler.x=.2
        bud(x,.152,.909,.091,.36,.091,frost,group='snow').rotation_euler.x=.2
    for i in range(18):
        a=i*2.4
        bud(.317*cos(a),.199*sin(a),.052,.137,.044,.047,('ffce63','eeb451')[i%2],.12,a+pi/2)
    box((-.38,-.103,.591),(.087,.07,.128),'ffbe59',.009,'glass')
    box((-.38,-.103,.676),(.114,.108,.046),wood)


def variety(kind):
    source, palette = {
        'blush_berry': ('strawberry',{'eb4132':'ff8998','fabb54':'fff7c2'}),
        'sun_tomato': ('tomato',{'eb4132':'ffb60d'}),
        'cream_pumpkin': ('pumpkin',{'e97b18':'ffcc80','f59520':'fff2c3'}),
        'violet_cabbage': ('cabbage',{'417638':'4a5965','80b343':'83659c','65993d':'5a6487','c8df68':'ebbbd9','a2cb4e':'bb82b2'}),
    }[kind]
    crop(source)
    for obj in list(bpy.context.scene.objects):
        code=obj.active_material.name.split('.')[-1]
        if code in palette and (source != 'pumpkin' or obj.location.y < -.025):
            obj.data.materials.clear()
            colour(obj,palette[code],'variety')
            if source == 'tomato':
                obj.scale.z *= 1.28
    if source=='strawberry':
        for sign in [-1,1]:
            floret(sign*.137,.042,.351,.082,0,'fff6e8')
    if source=='tomato':
        for sign in [-1,1]:
            bud(.149*sign,-.119,.424,.095,.084,.119,'ff9e20')
    if source=='cabbage':
        for i in range(6):
            a = i*pi/3
            bud(.16*cos(a),.16*sin(a),.342,.083,.105,.036,'edc7e2',.6,a)


def build(kind):
    if kind in ('spring_bough','winter_bough'):
        bough(kind=='winter_bough')
    elif kind=='blue_hydrangea':
        hydrangea()
    elif kind=='autumn_sheaf':
        sheaf()
    elif kind=='winter_shelter':
        shelter()
    elif kind=='porch_seat':
        for sign in [-1,1]:
            box((sign*.224,0,.08),(.063,.27,.16),wood,.009)
        for i in range(-1,2):
            box((0,i*.108,.173),(.684,.104,.054),oak,.009)
    elif kind=='cherry_petal':
        for i in [-1,1]:
            bud(.076,i*.026,.015,.096,.048,.018,'ffbbcc',-.18,i*.235)
    elif kind=='maple_leaf':
        for i in range(-2,3):
            t=i*.667
            bud(.082*cos(t),.082*sin(t),.014,.122-.02*abs(i),.049,.022,('e66320','ffb326')[i%2],-.18,t)
        stem((.069,0,.015),(-.082,0,.02),.01,wood)
    elif kind=='butterfly_wing':
        bud(.016,0,0,.018,.095,.021,'693a2d')
        for sign in [-1,1]:
            bud(.11,sign*.056,0,.125,.073,.021,'6a3426',0,sign*.48)
            bud(.098,sign*.056,.008,.104,.066,.023,'ffba35',0,sign*.48)
            bud(.166,.078*sign,.024,.028,.023,.01,cream)
    else:
        variety(kind)


build(ASSET_KIND)
