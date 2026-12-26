"""Editable, one-tile production models. Run through harbor_export.py."""
from math import pi, sin, cos
import bpy

# Colour swatches shared with the cottage, warm clay, whitewash and sea-green metal.
wood = '9d512d'
oak = 'd9944e'
honey = 'fabb54'
cream = 'fff0cf'
white = 'fff9e5'
iron = '44434b'
brick = 'cd5439'
teal = '348982'
green = '65993d'
stone = '94959b'
ink = '43312a'


def colour(obj, code, group='paint'):
    name = group + '.' + code
    material = bpy.data.materials.get(name)
    if material is None:
        material = bpy.data.materials.new(name)
        channels = [int(code[i:i+2], 16) / 255 for i in (0, 2, 4)]
        material.diffuse_color = tuple(value**2.2 for value in channels) + (1,)
        material.roughness = .82
    obj.name = group
    obj.data.materials.append(material)
    return obj


def box(at, size, code, edge=.006, group='timber'):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    obj = colour(bpy.context.object, code, group)
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if edge:
        bevel = obj.modifiers.new("Bevel", "BEVEL")
        bevel.width = edge
        bevel.segments = 1
    return obj


def roundel(at, radius, code, group='paint'):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=at)
    obj = colour(bpy.context.object, code, group)
    obj.scale = radius
    return obj


def drum(at, radius, depth, code, top=None, group='paint'):
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=radius,
                                    radius2=radius if top is None else top,
                                    depth=depth, location=at)
    return colour(bpy.context.object, code, group)


def tray():
    box((0, 0, .022), (.66, .24, .044), iron)
    box((0, -.11, .029), (.57, .04, .046), honey)
    for x in [-.17, 0, .17]:
        roundel((x, 0, .075), (.074, .097, .051), 'eaa14a')
        for i in [-1, 1]:
            box((x, i*.03, .12), (.066, .012, .011), cream, .002).rotation_euler.z = -.24


def sacks():
    for layer in [.055, .19]:
        box((0, 0, layer), (.42, .24, .04), wood)
    for x in [-.172, .172]:
        for y in [-.083, .083]:
            box((x, y, .114), (.035, .04, .228), oak)
    for x in [-.091, .091]:
        roundel((x, 0, .31), (.093, .103, .133), 'f3d19a')
        drum((x, 0, .432), .04, .058, 'f3d19a', .067)
        drum((x, 0, .406), .053, .022, wood)
        box((x, -.098, .304), (.061, .016, .072), cream)


def nest():
    for x in [-.101, .101]:
        box((x, 0, .097), (.185, .212, .192), wood)
        box((x, -.102, .106), (.141, .025, .138), ink)
        roundel((x, -.131, .06), (.096, .08, .033), honey)
        roundel((x, -.135, .094), (.033, .044, .05), white)
    box((0, 0, .196), (.437, .25, .04), brick).rotation_euler.x = .14
    box((0, -.19, .04), (.405, .039, .051), oak)


def tank():
    drum((0, 0, .2), .15, .4, teal)
    for z in [.042, .29, .39]:
        drum((0, 0, z), .16, .028, cream)
    drum((0, 0, .423), .157, .05, teal, .08)
    drum((0, 0, .46), .043, .03, iron)
    box((0, -.18, .16), (.051, .13, .051), honey)
    drum((0, -.23, .14), .03, .085, honey)


def crate():
    box((0, 0, .09), (.25, .217, .18), wood)
    for z in [.032, .102, .175]:
        box((0, 0, z), (.267, .235, .052), oak)
    for x in [-.105, .105]:
        box((x, -.12, .11), (.03, .022, .217), honey)
    for x in [-.076, 0, .076]:
        roundel((x, 0, .206), (.05, .09, .057), cream)
    box((0, -.121, .111), (.1, .015, .097), white)
    box((0, -.137, .112), (.062, .012, .023), teal)


models = {'tray': tray, 'nest': nest, 'sacks': sacks, 'tank': tank, 'crate': crate}


def gable(x, y, base, width, depth, height, code):
    verts = [(x+dx*width, y+dy*depth, base+dz*height)
             for dy in (-.5, .5) for dx, dz in [(-.5, 0), (.5, 0), (0, 1)]]
    faces = [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]
    mesh = bpy.data.meshes.new('gable')
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new('gable', mesh)
    bpy.context.collection.objects.link(obj)
    colour(obj, code)


def roof(x, y, z, width, depth, code):
    # 向前出挑的屋檐，分层瓦片在俯视时仍能读出轮廓。
    for sign in [-1, 1]:
        for row in range(3):
            dx = (.5+row)*width/6
            height = z + (.5*width - dx)*.62
            tile = box((x+dx*sign, y, height), (width*.218, depth, .058), code, .01)
            tile.rotation_euler.y = sign*.555
            snow = box((x+dx*sign, y+.012, height+.03), (width*.203, depth*.94, .027), white, .007, 'snow')
            snow.rotation_euler.y = sign*.555
        edge = box((x+sign*width*.25, y-depth*.5, z+width*.142),
                   (width*.611, .035, .047), cream)
        edge.rotation_euler.y = sign*.555
    box((x, y, z+width*.315), (.073, depth+.047, .055), code, .014)


def cottage(code, wall, x=0, y=.105, w=.77, d=.56, h=.54):
    box((x, y, .055), (w+.045, d+.055, .11), '978377', .014, 'masonry')
    box((x, y, h*.5+.04), (w, d, h), wall, .014)
    gable(x, y, h+.01, w, d, w*.31, wall)
    roof(x, y, h, w+.14, d+.16, code)
    f = y-d*.5
    for sign in [-1, 1]:
        box((x+sign*(w-.05)*.5, f, h*.54), (.047, .05, h), wood)
        box((x+sign*(w+.018)*.5, y, h*.52), (.032, d*.36, h*.33), wood)
        box((x+sign*(w+.033)*.5, y, h*.52), (.014, d*.29, h*.24), '92cfd3', .003, 'glass')
    box((x, f, h-.03), (w+.05, .061, .047), wood)
    drum((x, f-.023, h+.082), .078, .052, wood).rotation_euler.x = pi/2
    drum((x, f-.054, h+.082), .052, .02, 'ffd175', group='glass').rotation_euler.x = pi/2
    box((x-.14, f-.014, h*.335), (.218, .034, h*.59), wood, .016)
    box((x-.14, f-.034, h*.335), (.169, .023, h*.5), oak, .01)
    box((x-.14, f-.072, .058), (.278, .144, .081), cream)
    roundel((x-.09, f-.052, h*.32), (.017,)*3, ink)
    box((x+.153, f-.024, h*.544), (.215, .046, .208), wood)
    for i in [-1, 1]:
        box((x+.153+i*.044, f-.047, h*.544), (.073, .025, .153), '8accc4', .002, 'glass')
    box((x+.153, f-.065, h*.544-.108), (.26, .118, .035), cream)


def trough(x, y, z, code):
    box((x, y, z), (.297, .153, .114), wood)
    box((x, y, z+.047), (.318, .178, .047), oak)
    for i in [-1, 0, 1]:
        roundel((x+i*.086, y, z+.091), (.068, .074, .053), code)


def grinder():
    cottage('4a9483', 'ffe7ad', -.067, .106, .627)
    drum((.315, .121, .278), .145, .525, oak)
    for z in [.091, .386, .52]:
        drum((.315, .121, z), .153, .039, wood)
    drum((.315, .121, .619), .19, .176, teal, .036, 'roof')
    for z, radius in [(.068, .146), (.151, .134), (.207, .129)]:
        drum((-.19, -.344, z), radius, .068, stone if z > .08 else wood)
    box((-.239, -.344, .255), (.238, .053, .034), oak)
    drum((-.357, -.344, .29), .02, .114, wood)
    drum((.191, -.28, .204), .072, .267, honey, .151)
    drum((.191, -.28, .34), .141, .013, wood)
    roundel((.191, -.28, .35), (.12, .12, .038), 'ffcc42')


def barn(sheep):
    shade = '739344' if sheep else brick
    cottage(shade, 'f6d191' if sheep else 'de7453', -.014, .208, .768, .389, .466)
    # 院落和牲畜处在屋檐外，近景可以看到眼睛、耳朵、角和脚。
    for x in (-.413, .398):
        for y in (-.361, .066):
            box((x, y, .13), (.052, .05, .26), wood)
            box((x, y, .264), (.068, .067, .031), cream)
        for z in [.08, .187]:
            box((x, -.145, z), (.04, .478, .043), oak)
    for x in [-.125, .124]:
        for y in [-.3, -.13]:
            box((x, y, .088), (.056, .058, .17), cream)
            box((x, y, .025), (.061, .065, .049), ink)
    if sheep:
        for i in [-1, 0, 1]:
            for j in [-1, 1]:
                roundel((i*.117, -.204+j*.068, .26), (.129, .095, .135), white, 'fleece')
        roundel((-.17, -.325, .288), (.126, .109, .112), '85634d')
        roundel((-.17, -.32, .38), (.138, .116, .078), cream)
    else:
        box((0, -.217, .234), (.432, .243, .219), cream, .061)
        box((.123, -.219, .279), (.126, .25, .144), iron, .03)
        box((-.17, -.324, .3), (.239, .175, .217), white, .047)
        box((-.119, -.336, .355), (.097, .147, .118), iron, .027)
        for k in [-1, 1]:
            horn = drum((-.17+k*.082, -.3, .43), .026, .078, honey, .012)
            horn.rotation_euler.y = k*.32
        box((-.17, -.408, .247), (.168, .078, .092), 'ed9682', .021)
    for k in [-1, 1]:
        ear = roundel((-.17+k*.143, -.331, .338), (.063, .032, .028), iron)
        ear.rotation_euler.y = k*.37
        roundel((-.17+k*.052, -.414, .313), (.014, .013, .019), ink)
        if not sheep:
            roundel((-.17+k*.042, -.448, .248), (.01, .005, .012), wood)
    trough(.2, -.397, .079, 'b3bc41')


def sawmill():
    for x in [-.342, .342]:
        for y in [-.16, .36]:
            box((x, y, .268), (.076, .075, .543), wood)
            box((x, y, .055), (.107, .109, .109), stone)
        brace = box((x*.84, -.154, .441), (.041, .061, .244), oak)
        brace.rotation_euler.y = -.75 if x > 0 else .75
    roof(0, .103, .531, .922, .71, 'b96240')
    box((0, .36, .25), (.695, .047, .451), oak)
    for row in range(3):
        for i in range(3-row):
            x, z = -.266 + row*.081 + i*.16, .106 + row*.14
            for y, r, depth, color in [(.017, .082, .575, wood), (-.277, .065, .024, 'f2be79'), (-.289, .028, .01, oak)]:
                drum((x, y, z), r, depth, color).rotation_euler.x = pi/2
    for x in [.119, .328]:
        box((x, -.272, .097), (.042, .178, .187), wood)
    box((.218, -.271, .204), (.387, .234, .045), honey)
    for i in range(10):
        tooth = box((.215+.126*cos(i*pi/5), -.235, .228+.126*sin(i*pi/5)),
                    (.06, .03, .039), iron, .002)
        tooth.rotation_euler.y = -i*pi/5+.45
    drum((.215, -.235, .228), .122, .028, stone).rotation_euler.x = pi/2
    drum((.215, -.269, .228), .028, .05, wood).rotation_euler.x = pi/2


def quarry():
    for i in range(9):
        a = i*2*pi/9
        h = .22+.1*sin(a)
        rock = box((.315*cos(a), .273*sin(a), h*.45), (.281, .265, h), ['8c9091','a5a9ab','b7b6a2'][i%3], .062, 'stone')
        rock.rotation_euler.z = a
    drum((0, 0, .051), .349, .094, iron)
    for y in [-.1, .165]:
        box((-.275, y, .48), (.082, .081, .812), wood)
    beam = box((0, .037, .802), (.794, .098, .113), oak)
    beam.rotation_euler.y = -.224
    box((-.112, .037, .59), (.51, .058, .07), wood).rotation_euler.y = -.827
    drum((.277, .023, .878), .083, .165, iron).rotation_euler.x = pi/2
    drum((.278, .02, .694), .016, .401, ink)
    drum((.278, .022, .413), .098, .175, oak, .127)
    for z in [.35, .477]:
        drum((.278, .022, z), .129 if z > .46 else .112, .028, iron)
    for i in range(3):
        box((-.21+i*.172,-.327,.159),(.148,.17,.198),stone,.026)


def kiln():
    drum((0, .025, .234), .407, .459, 'bd4d35', .337)
    drum((0, .025, .579), .357, .278, 'e77b4d', .158)
    for z, r in [(.101, .414), (.45, .36), (.72, .193)]:
        drum((0, .025, z), r, .047, cream)
    drum((0, .025, .852), .125, .241, brick, .104)
    drum((0, .025, .955), .151, .061, wood)
    drum((0, .025, .99), .091, .026, ink)
    box((0, -.318, .217), (.287, .211, .303), ink, .064)
    for i in range(7):
        a = pi*(i+.5)/7
        piece = box((.173*cos(a), -.37, .228+.155*sin(a)), (.077, .087, .076), 'f4b575')
        piece.rotation_euler.y = pi/2-a
    for i in [-1, 0, 1]:
        roundel((i*.068, -.425, .192), (.047, .016, .117-abs(i)*.042), 'ffaa2a', 'glass')
    for row in range(3):
        for i in [-1, 1]:
            box((.312+i*.058, -.277, .033+row*.072), (.111, .218, .065), 'dd6f4e')


models.update(grinder=grinder, sawmill=sawmill, quarry=quarry, kiln=kiln,
              cowshed=lambda: barn(False), pen=lambda: barn(True))


def dairy():
    cottage('367ea0', cream, -.041, .128, .68, .542, .624)
    for i in range(3):
        strip = box((.108+(i-1)*.09, -.241, .455), (.093, .216, .052), teal if i%2==0 else white)
        strip.rotation_euler.x = .314
    for x in [-.331, .288]:
        drum((x, -.247, .14), .077, .245, 'b5ccd1', .071)
        drum((x, -.247, .252), .067, .068, 'dbe4de', .046)
        drum((x, -.247, .302), .053, .036, '6c8393')
    for i in range(2):
        z = .071+i*.088
        drum((-.057, -.36, z), .128, .086, honey)
        drum((-.057, -.36, z), .129, .039, cream)
    drum((.366, .19, .274), .096, .451, 'c7703c', .122)
    drum((.366, .19, .523), .12, .049, wood)


def loom():
    for side in [-1, 1]:
        box((side*.347, .03, .353), (.064, .622, .647), oak)
        box((side*.353, -.283, .359), (.081, .078, .696), wood)
    roof(0, .032, .647, .872, .792, '437f7a')
    box((0, .35, .318), (.73, .078, .616), wood)
    for z in [.19, .57]:
        drum((0, -.235, z), .045, .704, honey).rotation_euler.y = pi/2
    for i in range(14):
        box(((i-6.5)*.039, -.258, .38), (.027,.035,.37), cream if i%4 else brick, 0)
    box((0, -.271, .398), (.639, .05, .049), wood)
    for j in range(6):
        box((0,-.336,.311-.047*j),(.476,.091,.048),[teal,cream,'e78661',honey][j%4])
    for i in [-1, 1]:
        drum((i*.34,-.366,.115),.067,.215,cream)
        drum((i*.34,-.366,.105),.083,.117,teal if i==1 else brick)


def press():
    cottage('c38c38', 'ffe0a5', .113, .166, .549, .476)
    drum((-.302, -.039, .18), .161, .287, oak, .172)
    for z in [.089,.318]:
        drum((-.302, -.039, z), .18, .041, iron)
    for x in [-.435,-.169]:
        box((x,-.031,.316),(.056,.055,.607),wood)
    box((-.302, -.031, .597), (.356,.071,.073), oak)
    drum((-.302, -.031, .557), .03, .44, iron)
    for z in [.394,.451,.486,.521]:
        drum((-.302, -.031, z), .042, .018, honey)
    box((-.302, -.031, .76), (.337,.052,.034), wood)
    drum((-.302, -.29, .064), .085, .127, honey, .113)
    drum((-.302, -.29, .127), .098, .015, 'fce444')
    for x in [.042,.175,.306]:
        drum((x,-.305,.114),.062,.21,'848e42')
        drum((x,-.305,.219),.062,.066,'b8c54a',.031)
        drum((x,-.305,.277),.026,.086,wood)


def orange_tree():
    drum((0, 0, .36), .093, .72, wood, .052)
    for i in range(4):
        a = pi*i*.5+.34
        branch = drum((.14*cos(a), .14*sin(a), .475), .042, .409, wood, .027)
        branch.rotation_euler.y = .76
        branch.rotation_euler.z = a
        roundel((.211*cos(a), .211*sin(a), .736+i*.038), (.288,.283,.319), ['71a137','4f9737','619333','8ab73e'][i], 'treeLeaf')
    roundel((0,.01,1.074),(.342,.363,.301),'99ba3f','treeLeaf')
    for i in range(12):
        a, z = i*pi*2/12, .669 + .243*(i%2)
        roundel((.427*cos(a),.427*sin(a),z), (.073,.076,.079), 'ff9e1b', 'fruit')
    for i in range(5):
        a = i*pi*2/5
        roundel((.293*cos(a),.308*sin(a),1.168),(.077,.078,.078),'ffbd31','fruit')


def seat():
    for x in [-.293,.293]:
        for y in [-.201,.242]:
            box((x, y, .142), (.061, .062, .281), wood)
        box((x, .235, .478), (.061, .074, .426), oak)
        box((x, .014, .357), (.084, .662, .06), honey)
        box((x, -.201, .277), (.048, .057, .162), oak)
    box((0, .027, .21), (.664, .553, .071), wood)
    for i in range(3):
        box((0, .239, .387+i*.117), (.608, .068, .107), oak)
    box((0, .154, .45), (.506, .131, .373), teal, .049)
    box((0, -.047, .29), (.527, .45, .111), cream, .036)
    for i in range(8):
        x = -.148+i*.04
        box((x, -.229, .353), (.041, .19, .029), cream if i%3==1 else brick)
        box((x, -.312, .262), (.041, .037, .188), cream if i%3==1 else brick)


def swing():
    for x in [-.394,.394]:
        for side in [-1,1]:
            leg = box((x, side*.147,.42),(.057,.064,.902),wood)
            leg.rotation_euler.x = side*.327
        box((x,0,.168),(.051,.472,.051),oak)
    box((0,0,.815),(.896,.08,.081),honey)
    for i in range(9):
        color = '4e9e93' if i%2 else cream
        x = (i-4)*.104
        for side in [-1,1]:
            box((x,side*.141,.924),(.106,.338,.041),color).rotation_euler.x = -side*.422
            box((x,side*.293,.821),(.106,.045,.107),color,.017)


def hanging_seat():
    for side in [-1,1]:
        drum((side*.246,0,.286),.013,.572,'e6bf7a')
    box((0,0,.034),(.579,.219,.068),oak,.012)
    box((0,0,.073),(.46,.196,.035),brick)
    box((0,.087,.159),(.526,.043,.138),honey)


def pavilion():
    for z,r,shade in [(.044,.479,stone),(.108,.429,cream)]:
        drum((0,0,z),r,.082,shade)
    for i in range(6):
        a = i*pi/3
        x, y = .356*cos(a), .356*sin(a)
        box((x,y,.495),(.052,.052,.713),wood)
        box((x,y,.817),(.083,.083,.092),honey)
        box((x,y,.72),(.072,.072,.123),'84c5c2',.004,'glass')
        if i != 4:
            beam = box((.31*cos(a+pi/6), .31*sin(a+pi/6),.292), (.364,.035,.076), teal)
            beam.rotation_euler.z = a+2*pi/3
    for i in range(3):
        bpy.ops.mesh.primitive_cone_add(vertices=6,radius1=.546-i*.141,radius2=.376-i*.141,
                                        depth=.117,location=(0,0,.889+i*.107))
        colour(bpy.context.object,'2d796f' if i!=1 else '3b8f7d','roof')
    roundel((0,0,1.242),(.053,.053,.094),honey)
    drum((0,0,.234),.069,.194,wood)
    drum((0,0,.362),.146,.063,oak)
    drum((0,0,.419),.044,.05,white)


def field_plant(kind):
    if kind == 'log':
        drum((0,0,.457),.079,.907,wood,.037)
        for i, color in enumerate(['30765b','409160','6faa53','8abd4e']):
            drum((0,0,.455+i*.239),.397-i*.063,.535,color,.018,'needles')
        return
    if kind == 'cane':
        for stem in [-1,0,1]:
            x, y = stem*.136, abs(stem)*.087
            for i in range(4-abs(stem)):
                z = .137+i*.242
                drum((x,y,z), .054, .263, 'b3c847' if i%2 else '8ca636')
                drum((x,y,z+.105), .06, .044, 'e9da75')
            for side in [-1,1]:
                blade = roundel((x+side*.084,y,z+.205),(.044,.044,.241),green,'leaf')
                blade.rotation_euler.y = side*.68
        return
    drum((0,0,.452),.038,.905,green,.023)
    for i in range(7):
        a = i*2.4
        leaf = roundel((.147*cos(a), .147*sin(a), .228+i*.085), (.079,.048,.256),
                       '4a943f' if i%2 else '90bb39', 'leaf')
        leaf.rotation_euler.y = 1.01
        leaf.rotation_euler.z = a
    if kind == 'cotton':
        for i in range(5):
            a = i*2.4
            x, y, z = .226*cos(a), .226*sin(a), .462+i*.107
            for k in range(3):
                roundel((x+.059*cos(k*2.09), y+.059*sin(k*2.09), z),
                        (.088,.087,.104), cream if k==1 else white, 'harvest')
        return
    for k in [-1,1]:
        corn = drum((k*.122, -.063, .662+k*.096), .091, .308, 'ffbd24', .059, 'harvest')
        corn.rotation_euler.y = k*.387
        for i in range(5):
            grain = drum((k*(.078+i*.019), -.063,.569+i*.046+k*.096),
                         .092-i*.005, .032,'ffd04a', group='harvest')
            grain.rotation_euler.y = k*.387
    for k in [-1,0,1]:
        grain = roundel((k*.052, 0, .959),(.023,.023,.117),honey,'harvest')
        grain.rotation_euler.y = k*.54


models.update(citrus=orange_tree, dairy=dairy, loom=loom, press=press, seat=seat,
              swing=swing, swing_seat=hanging_seat, pavilion=pavilion)
for plant in ['corn', 'log', 'cotton', 'cane']:
    models[plant] = lambda plant=plant: field_plant(plant)


def picnic_food(kind):
    if kind == 'jam':
        drum((0,0,.093),.088,.176,'db5723')
        drum((0,0,.098),.091,.083,cream)
        drum((0,0,.185),.098,.042,teal)
        roundel((0,-.092,.103),(.037,.012,.031),'f89426')
        return
    drum((0,0,.028),.159,.042,cream,.18)
    if kind == 'cheese':
        box((-.036,0,.085),(.157,.158,.084),'ffc540',.014)
        for x in [-.078,-.039,.014]:
            drum((x,.033*sin(x*142),.127),.014,.009,'dd7b24')
        roundel((.086,-.023,.093),(.063,.065,.061),'ff831b')
        roundel((.104,-.017,.154),(.03,.017,.012),green)
    if kind == 'omelet':
        roundel((0,0,.061),(.154,.12,.043),'e39131')
        roundel((0,0,.087),(.14,.11,.033),'ffca41')
        for i in range(5):
            box((.072*cos(i*1.256),.051*sin(i*1.256),.118),(.03,.013,.01),
                green if i%2 else brick,.002).rotation_euler.z=i


for food in ['cheese','jam','omelet']:
    models[food] = lambda food=food: picnic_food(food)
