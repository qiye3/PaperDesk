"""田园的可编辑单格模型，及两种野餐餐盘。"""
from math import sin, cos, pi
import bpy
from mathutils import Vector
from production_models import roundel, colour, box, white, cream, oak, wood, green, honey, ink, teal, iron

ASSETS = ('mallard', 'quail', 'goat', 'alpaca', 'bunny', 'silkworm', 'apiary', 'goose',
          'strawberry', 'pumpkin', 'cabbage', 'tomato', 'rice', 'mulberry', 'aubergine', 'potato',
          'roast', 'berryplate')
leaf = '80b343'
pine = '417638'
rose = 'f4a47a'
red = 'eb4132'
gold = 'f59520'
dark = '38252a'


# 关节名随材质进入合并副本，近景与减面版使用同一套分区。源文件仍可按对象修改。
joint = None


def bind(group):
    global joint
    joint = group


def rig(obj):
    if not joint:
        return obj
    source = obj.active_material
    label = 'joint_' + joint + '.' + source.name
    material = bpy.data.materials.get(label)
    if material is None:
        material = source.copy()
        material.name = label
    obj.data.materials[0] = material
    obj.name = joint
    return obj


def drum(at, radius, depth, color, top=None):
    # 圆柱保留平整端面，侧壁用连续法线。蜂巢和餐盘另做圆边。
    wide = radius >= .1
    bpy.ops.mesh.primitive_cone_add(vertices=24 if wide else 12, radius1=radius,
                                    radius2=radius if top is None else top, depth=depth, location=at)
    obj = colour(bpy.context.object, color)
    for face in obj.data.polygons:
        face.use_smooth = len(face.vertices) <= 4
    if wide:
        bevel = obj.modifiers.new('Rounded lip', 'BEVEL')
        bevel.width = min(.024, depth * .39)
        bevel.segments = 3
    return rig(obj)


def oval(x, y, z, a, b, c, color, tilt=0, yaw=0):
    # 轮廓最明显的大件增加经纬线，小件只平滑法线。
    size = max(a, b, c)
    if size >= .085:
        segments = 20 if size >= .15 else 14
        bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=segments//2 + 1,
                                            radius=1, location=(x, y, z))
        obj = colour(bpy.context.object, color)
        obj.scale = (a, b, c)
    else:
        obj = roundel((x, y, z), (a, b, c), color)
    for face in obj.data.polygons:
        face.use_smooth = True
    obj.rotation_euler = (0, tilt, yaw)
    return rig(obj)


def stem(p, q, radius, color, tip=None):
    v = Vector(q) - Vector(p)
    obj = drum((Vector(p) + Vector(q)) / 2, radius, v.length, color, tip)
    obj.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()


def eyes(y, z, w, radius=.026):
    bind("eyes")
    for i in (-1, 1):
        oval(i*w, y, z, radius, radius, radius*1.14, dark)
        oval(i*w-.006, y-radius*.88, z+.011, .009, .006, .009, white)


def bird(kind):
    small = kind == 'quail'
    tall = kind == 'goose'
    color = oak if small else white
    h = .75 if tall else .43 if small else .49
    y = -.12 if small else -.19
    b = ink if small else gold
    for i in (-1, 1):
        bind("left" if i<0 else "right")
        drum((i*.095, 0, .086), .027, .116, b)
        oval(i*.095, -.04, .036, .066, .104, .035, b)
    bind("body")
    oval(0, .055, .269, .228, .277, .201, color)
    oval(0, .271, .345, .114, .139, .06, wood if small else cream).rotation_euler.x = .52
    bind("head")
    if tall:
        stem((0, -.086, .31), (0, y, h), .12, white, .075)
    oval(0, y, h, .166, .162, .155, color)
    if small:
        bind("body")
        oval(0, -.158, .293, .14, .078, .162, cream)
        bind("head")
        stem((0, -.226, h), (0, -.35, h-.052), .057, ink, .006)
        oval(.035, y, h+.191, .028, .04, .08, dark, .53)
    else:
        oval(0, y-.145, h-.03, .093, .101, .039, b)
        oval(0, y-.151, h-.052, .088, .095, .018, 'd86d19')
        if tall:
            oval(0, y-.14, h+.007, .05, .04, .04, b)
    for i in (-1, 1):
        bind("wingL" if i<0 else "wingR")
        oval(i*.189, .087, .311, .062, .179, .113, wood if small else cream).rotation_euler.x = .34
        for j in range(3):
            oval(i*.233, j*.063+.03, .272+j*.019, .021, .089, .039, honey if small else white).rotation_euler.x = .36
        if small:
            bind("head")
            oval(i*.113, y-.073, h+.061, .033, .12, .028, cream, -.56*i, -.33*i)
            bind("body")
            for j in range(2):
                oval(i*(.041+.04*j), -.232+.012*j, .244+.044*j, .014, .009, .032, wood, i*.31)
    eyes(y-.136, h+.019, .092, .03)


def mammal(kind):
    lop = kind == 'bunny'
    wool = kind == 'alpaca'
    c = 'c3783d' if wool else white if lop else cream
    h = .421 if lop else .727 if wool else .514
    y = -.164 if lop else -.208
    for i in (-1, 1):
        for j in (-1, 1):
            bind("left" if i*j>0 else "right")
            x = i*.114
            foot = .13*j
            drum((x, foot, .154), .052, .236, c, .069)
            oval(x, foot-.019, .053, .061, .077, .053, white if lop else ink)
    bind("body")
    oval(0, .036, .287, .219, .259, .199, c)
    oval(0, .295, .351, .084, .079, .089, white if lop else c, .25)
    bind("head")
    stem((0, -.081, .27), (0, y, h), .157, c, .106)
    oval(0, y, h, .192, .166, .168, c)
    oval(0, y-.139, h-.048, .106, .086, .078, 'fff2d9')
    oval(0, y-.22, h-.029, .029, .013, .019, rose if lop else ink)
    for i in (-1, 1):
        bind("head")
        if lop:
            oval(.095*i, y-.102, h+.026, .069, .048, .084, iron, i*.29)
            bind("body")
            oval(.137*i, .114, .223, .093, .142, .144, iron)
        if lop or wool:
            bind("earL" if i<0 else "earR")
            long = .183 if lop else .086
            oval(i*.114, y+.02, h+.11+long*.69, .065,.049,long, iron if lop else c, i*.27)
            oval(i*.116, y-.017, h+.11+long*.69, .037,.016,long*.76, rose, i*.27)
        else:
            oval(.199*i, y, h+.054, .103, .049, .05, cream, .27*i)
            oval(.217*i, y-.038, h+.054, .067, .018, .029, rose, .27*i)
            stem((i*.079,y,h+.09),(i*.112,y+.059,h+.229),.044,oak,.033)
            stem((i*.112,y+.059,h+.229),(i*.128,y+.173,h+.227),.033,wood,.006)
            oval(i*.024,y-.148,h-.153,.033,.032,.08,white,i*.13)
        if wool:
            bind("body")
            for j in range(4):
                oval(i*.145, j*.102-.117, .323+.027*(j%2), .094,.09,.128,'d88c49')
    if wool:
        bind("head")
        for i in range(-2,3):
            oval(.061*i,y-.083,h+.145-.013*i*i,.066,.074,.056,'e49b57')
        bind("neck")
        for j in range(3):
            oval(0,-.157-j*.024,.391+j*.084,.138,.131,.108,'d88c49')
    eyes(y-.152 if lop else y-.141,h+.025,.095,.032)


def leaf_ring(x,y,z,n,r):
    for j in range(n):
        a = j*2*pi/n
        oval(x+r*cos(a), y+r*sin(a), z, r*1.12,r*.57,r*.225, (pine,leaf,green)[j%3],-.34,a)


def bugs(kind):
    bind('anchor')
    if kind == 'silkworm':
        oval(0,0,.068,.266,.387,.068,green)
        stem((0,-.37,.081),(0,.36,.11),.019,leaf)
        bind("body")
        for j in range(7):
            oval(.069*sin(j*.93),.248-.075*j,.195+.043*cos(j),.091,.086,.096,cream if j%2 else 'ffdf93')
        bind("head")
        oval(0,-.236,.255,.125,.114,.11,cream)
        eyes(-.328,.272,.069,.022)
        bind("head")
        for i in [-1,1]:
            stem((i*.048,-.232,.341),(i*.075,-.247,.403),.011,wood)
            oval(i*.075,-.247,.406,.018,.018,.018,wood)
    else:
        for j,r in enumerate([.27,.265,.24,.186,.114]):
            drum((0,0,.057+j*.096),r,.109,oak if j%2 else honey,r-.013)
        oval(0,-.26,.152,.092,.034,.103,wood)
        oval(0,-.278,.144,.067,.024,.078,ink)
        for i in [-1,1]:
            bind("beeL" if i<0 else "beeR")
            x,y,z=i*.231,-.128,.561+i*.066
            oval(x,y,z,.072,.107,.071,gold)
            oval(x,y,z,.075,.041,.074,ink)
            oval(x,y-.079,z,.06,.057,.061,ink)
            for j in [-1,1]:
                bind("flapL" if i<0 else "flapR")
                oval(x+j*.048,y,z+.07,.039,.038,.077,white,.72*j)


def crop(kind):
    if kind == 'rice':
        for j in range(5):
            a=2*pi*j/5
            x,y=.172*cos(a),.172*sin(a)
            h=.44+.065*(j%3)
            stem((x,y,0),(x,y,h),.016,green)
            oval(x*.68,y*.68,.174,.036,.022,.19,leaf,-.34,a)
            for k in range(4):
                oval(x*(1+k*.29),y*(1+k*.29),h+.041*sin(k)-.009*k,.044,.049,.068,honey if k%2 else gold,k*.54,a)
        return
    if kind == 'cabbage':
        for i in range(3):
            leaf_ring(0,0,.106+i*.062,8-i,.205-.031*i)
        oval(0,0,.222,.222,.218,.196,'c8df68')
        for j in range(5):
            a=2*pi*j/5
            oval(.156*cos(a),.156*sin(a),.243,.068,.155,.161,'a2cb4e',-.35,a)
        return
    if kind == 'pumpkin':
        for x,y,r in [(-.095,.06,.207),(.189,-.154,.135)]:
            for i in range(8):
                a=i*pi/4
                oval(x+.61*r*cos(a),y+.61*r*sin(a),r*.87,r*.57,r*.57,r*.864,gold if i%2 else 'e97b18')
            stem((x,y,r*1.52),(x+.041,y,r*2.06),.037,pine,.024)
            leaf_ring(x,y,r*1.7,3,.066)
        return
    tall=kind in ('tomato','mulberry','aubergine')
    if kind=='tomato':
        for i in [-1,1]:
            stem((i*.301,.122,0),(i*.27,.122,.77),.021,wood)
        for z in (.302,.647):
            box((0,.122,z),(.692,.044,.043),oak)
    height=.56 if tall else .256
    stem((0,0,0),(0,0,height),.031,wood if kind=='mulberry' else pine)
    leaf_ring(0,0,height*.55,6,.156)
    leaf_ring(0,0,height,5,.154)
    for i in [-1,0,1]:
        x,y=i*.207,-.23+.08*abs(i)
        z=height*(.51 if i else .74)
        stem((0,0,height),(x,y,z+.052),.012,green)
        if kind=='mulberry':
            for j in range(5):
                oval(x+.053*sin(j*2.4),y+.042*cos(j*2.4),z+j*.022,.055,.055,.061,'543571' if j%2 else '863d6e')
        elif kind=='potato':
            oval(x,y,.092,.116,.086,.093,'edb755',.28*i)
            oval(x,y-.08,.107,.014,.008,.012,oak)
        else:
            purple=kind=='aubergine'
            r=.166 if purple else .115
            oval(x,y,z,.103,.095,r,'743c87' if purple else red,i*.16)
            leaf_ring(x,y,z+r*.91,4,.049)
            if kind=='strawberry':
                for j in [-1,0,1]:
                    oval(x+j*.049,y-.09+.011*abs(j),z+.021*j,.009,.009,.014,honey)


def platter(kind):
    drum((0,0,.021),.141,.038,teal,.168)
    drum((0,0,.042),.158,.008,cream)
    for i in range(7):
        a=i*2*pi/7
        color=([red,'723c74',honey] if kind=='roast' else [red,red,cream])[i%3]
        oval(.093*cos(a),.093*sin(a),.076,.043,.037,.036,color,0,a)
    oval(0,0,.084,.065,.062,.042, gold if kind=='berryplate' else green)


def make(kind):
    bind(None)
    if kind in ASSETS[:2] or kind=='goose':
        bird(kind)
    elif kind in ('bunny','goat','alpaca'):
        mammal(kind)
    elif kind in ('apiary','silkworm'):
        bugs(kind)
    elif kind in ASSETS[-2:]:
        platter(kind)
    else:
        crop(kind)
    bind(None)


if 'ASSET_KIND' in globals():
    make(ASSET_KIND)
