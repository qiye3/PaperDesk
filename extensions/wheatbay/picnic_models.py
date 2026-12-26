"""Blender masters for the cottage oven, blanket and hand props."""
from math import pi, sin, cos
import bpy


def paint(obj, name, color):
    material = bpy.data.materials.get(name)
    if not material:
        material = bpy.data.materials.new(name)
        channels = [int(color[i:i+2], 16) / 255 for i in (0, 2, 4)]
        material.diffuse_color = tuple(v**2.2 for v in channels) + (1,)
        material.roughness = .83
    obj.data.materials.append(material)
    obj.name = name
    return obj


def block(center, size, material, radius=.008):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = paint(bpy.context.object, *material)
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if radius:
        bevel = obj.modifiers.new("Rolled edge", "BEVEL")
        bevel.width = radius
        bevel.segments = 2
    return obj


def oval(center, radius, material):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, location=center)
    obj = paint(bpy.context.object, *material)
    obj.scale = radius
    return obj


linen = ('linen', 'fff0c9')
clay = ('clay', 'cd5039')
wicker = ('wicker', 'df953f')
toast = ('toast', 'a95625')
coal = ('iron', '522e2a')
leaf = ('leaf', '78ab3c')


def picnic():
    shades = [linen, ('rose', 'ff9781'), clay]
    for column in range(8):
        for row in range(8):
            center = ((column-3.5)*.112, (row-3.5)*.112, .01)
            block(center, (.112, .112, .02), shades[column%2 + row%2], 0)
    for end in [-1, 1]:
        for knot in range(15):
            block(((knot-7)*.058, end*.463, .009), (.032,.043,.018), linen, 0)
    # Stitched basket at the back left leaves room for a keepsake on the right.
    block((-.304,.307,.112), (.25,.2,.182), toast, .033)
    for layer in range(3):
        block((-.304,.307,.075+layer*.051), (.263,.214,.034), wicker, .012)
    block((-.304,.307,.214), (.28,.23,.038), linen)
    for step in range(9):
        angle = pi*(step+.5)/9
        handle = block((-.304+.109*cos(angle),.307,.232+.109*sin(angle)),(.024,.028,.043),toast)
        handle.rotation_euler.y = -angle
    for index in range(3):
        oval((-.38+.07*index,.27,.239),(.045,.046,.045),clay if index%2 else leaf)


def oven():
    block((0,0,.18),(.85,.69,.36),('stone','e0a35d'),.066)
    block((0,0,.35),(.93,.77,.105),linen,.034)
    block((0,0,.54),(.86,.7,.49),clay,.182)
    block((.18,.1,.809),(.19,.21,.37),toast,.02)
    block((.18,.1,1),(.26,.27,.073),linen)
    block((.18,.1,1.04),(.168,.18,.02),coal)
    block((0,-.35,.44),(.51,.086,.36),coal,.04)
    for index in range(7):
        angle = pi*(index+.5)/7
        brick = block((.268*cos(angle),-.375,.48+.21*sin(angle)),(.105,.096,.105),wicker)
        brick.rotation_euler.y = pi/2-angle
    for index in range(3):
        oval(((index-1)*.088,-.405,.385),(.058,.028,.142 if index==1 else .086),('glass.fire','ffad33'))
    block((0,-.41,.265),(.68,.17,.055),toast)
    for offset in [-.17,0,.17]:
        oval((offset,-.34,.119),(.079,.086,.082),coal)
        oval((offset,-.377,.12),(.062,.067,.065),wicker)


def carrot():
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=.019, radius2=.079, depth=.227, location=(0,0,.114))
    paint(bpy.context.object, 'skin','ff7432')
    oval((0,0,.226),(.079,.079,.046),('skin','ff7432'))
    for offset in [-1,0,1]:
        sprig = oval((offset*.049,0,.305),(.029,.028,.085),leaf)
        sprig.rotation_euler.y = offset*.61


def biscuit():
    oval((0,0,.076),(.135,.105,.071),toast)
    oval((0,0,.10),(.13,.10,.062),('crumb','fcb954'))
    for index in [-1,0,1]:
        cut = oval((index*.057,0,.15-abs(index)*.01),(.013,.056,.012),linen)
        cut.rotation_euler.z = -.32


def sprig():
    block((0,0,.102),(.013,.013,.203),wicker,.004)
    for row in range(4):
        for side in [-1,1]:
            grain = oval((side*.023,0,.128+.041*row),(.019,.018,.039),('grain','ffc849'))
            grain.rotation_euler.y = side*.66
    oval((0,0,.292),(.018,.017,.039),linen)


def board():
    for side in [-1, 1]:
        block((.129*side,0,.056),(.051,.177,.112),toast,.009)
    block((0,0,.132),(.435,.23,.05),wicker,.015)
    oval((.082,0,.164),(.092,.083,.015),linen)
    oval((.082,0,.18),(.044,.042,.018),('yolk','ffb013'))
    oval((-.093,0,.18),(.069,.084,.043),toast)
    oval((-.093,0,.195),(.063,.074,.034),linen)
