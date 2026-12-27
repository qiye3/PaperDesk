"""珊瑚深湾四季。蝠鲼、鱼和水母保留完整体表，弯曲轴与游戏中的游姿对应。"""

from math import cos, pi, sin, tau
from random import Random

from calendar_kit import blade, branch, hoop, oval, part, rod, skin

ASSETS = (
    "reef_manta", "reef_medusa", "reef_goldfish", "reef_fan", "reef_feather",
    "reef_bud", "reef_conch", "reef_fire", "reef_lace", "reef_rose",
)


def manta():
    # 正面朝 -Y。全翼用同一组横截面，从头鳍向翼尖收薄；腹面另留浅色包边。
    profile = [
        (0, -.579, .731, .183, 0), (.14, -.591, .712, .168, .003),
        (.263, -.566, .659, .145, .003), (.386, -.473, .601, .133, .019),
        (.473, -.364, .497, .104, .027), (.597, -.299, .427, .08, .04),
        (.791, -.253, .343, .056, .062), (.963, -.234, .266, .038, .112),
        (1.138, -.196, .196, .028, .193), (1.271, -.146, .124, .017, .226),
        (1.395, .043, .076, .009, .237),
    ]
    sections = [(-x,front,back,h,z) for x,front,back,h,z in reversed(profile[1:])] + profile
    for side, color in ((1,"2960a4"), (-1,"e8f8ff")):
        vertices = []
        faces = []
        resolution = 14
        for x,front,back,height,base in sections:
            for j in range(resolution+1):
                angle = j*pi/resolution
                u = .5-.5*cos(angle)
                vertex_z = base + height*sin(angle)*side*(1.127-u*.347)
                vertices.append((x, front+u*(back-front), vertex_z))
        for i in range(len(sections)-1):
            for j in range(resolution):
                index = i*(resolution+1)+j
                right = index+resolution+1
                face = (index,right,right+1,index+1)
                faces.append(face if side > 0 else face[::-1])
        part("蓝背" if side>0 else "白腹", vertices, faces, color)
    for side in (-1,1):
        for i, (x,front,back,height,base) in enumerate(profile[1:9]):
            for j in range(2 + i%2):
                u = .22+.244*j+.057*sin(i*5)
                width = .019+.014*sin(i*3-j*1.4)**2
                depth = base+height*2*(u*(1-u))**.5*(1.127-u*.347)
                oval("星点", (side*x, front+(back-front)*u, depth), (width,width,.011), "97d6fe", n=6,rows=3)
        branch("头鳍", [(.32*side,-.373,-.028),(.366*side,-.531,.014),
                       (.333*side,-.669,.052),(.276*side,-.71,.099)],
               [.119,.107,.068,.023], "4285bd", n=9)
        oval("眼眶", (.36*side,-.456,.017), (.075,.11,.084), "6da8d8")
        oval("眼睛", (.399*side,-.514,.045), (.048,.056,.048), "102643", n=10)
        oval("眼神光", (.415*side,-.551,.066), (.013,)*3, "fbffff", n=6,rows=3)
        for i in range(4):
            rod("鳃裂", (.111*side,-.318+.107*i,-.158), (.28*side,-.348+.099*i,-.131),
                .011,"80abc6", .007, n=5)
    branch("嘴角", [(-.232,-.586,.019),(-.092,-.594,-.03),(.092,-.594,-.03),(.232,-.586,.019)],
           [.016,.028,.028,.016], "163556", n=7)
    branch("尾鞭", [(0,.556,0),(0,.749,.046),(.031,1.067,.037),(.022,1.438,-.061),
                  (-.129,1.83,-.074),(-.228,2.268,.032)],
           [.079,.055,.034,.029,.021,.007], "203f72",n=8)
    oval("背鳍", (0,.543,.168), (.046,.127,.154), "164986", (-.72,0,0))


def medusa():
    # 半透钟罩的内外两圈裙边保留波纹，触腕从内缘向下生长。
    rings = []
    for j in range(10):
        elevation = j*pi/19
        ring = []
        for i in range(32):
            angle = i*tau/32
            radius = .64*cos(elevation)*(1+.046*sin(8*angle))
            height = .449*sin(elevation) + .047*sin(angle*8)*cos(elevation)**8
            ring.append((radius*cos(angle),radius*sin(angle),height))
        rings.append(ring)
    skin("钟罩", rings, "80bdff", group="pearl")
    for j in range(12):
        yaw = j*tau/12
        rib = [(.647*cos(yaw)*sin(i*.254), .647*sin(yaw)*sin(i*.254), .448*cos(i*.254)) for i in range(7)]
        branch("放射管", rib, [.013]*7,"c3fdff",5)
        for k in (2,4,6):
            radius = .044 if k==6 else .023
            oval("伞缘珠", rib[k], (radius,)*3, "e0ffff",n=6,rows=3)
        arm = []
        for k in range(12):
            u = k/11
            length = 1.16+.37*cos(j*2.6)
            span = .474*(1-.37*u)+.073*sin(u*9.8+j)
            arm.append((span*cos(yaw),span*sin(yaw),.054-u*length))
        branch("触须", arm, [.028-.00172*k for k in range(12)],
               ("94ebff","bda3ff","efffff")[j%3], n=4)
    hoop("发光带", (0,0,.034), .615,.036,"acf6ff", n=32)
    for j in range(4):
        yaw = j*pi/2
        oval("口腕", (.179*cos(yaw),.179*sin(yaw),-.103), (.089,.112,.393),
             "b1a0ff", (.09,.11,yaw), n=7)


def goldfish():
    oval("鱼身", (0,-.032,0), (.127,.442,.204), "ee531b", n=11, rows=6)
    oval("金背", (0,-.031,.095), (.102,.338,.141), "ff9625", n=9, rows=4)
    oval("白腹", (0,-.038,-.103), (.101,.36,.111), "ffe8ac")
    for side in (-1,1):
        oval("尾鳍", (0,.457,side*.091), (.034,.177,.076), "ff8034", (side*.687,0,0), n=7)
        oval("胸鳍", (.12*side,.014,-.067), (.056,.137,.067), "ffbc4c", (-.577,0,-side*.48))
        oval("眼圈", (.103*side,-.276,.024), (.035,.066,.069), "ffc75b")
        oval("鱼眼", (.125*side,-.288,.028), (.025,.043,.046), "301935")
        oval("高光", (.14*side,-.306,.049), (.012,)*3, "ffffff", n=5, rows=3)


def sea_fan(mini):
    rng = Random(6614)
    height = .88 if mini else 1.693
    fan_width = .644 if mini else 1.258
    trunk = (.027,0,height*.24)
    rod("柳珊瑚主轴", (0,0,.016), trunk, .089, "b93926", .062)
    count = 14 if mini else 23
    previous = None
    for i in range(count):
        angle = (i/(count-1)-.5)*2.726
        radius = .906+.101*sin(i*3.11)+rng.random()*.093
        x = radius*sin(angle)*fan_width
        y = rng.uniform(-.103,.103)
        z = radius*height*(.57+.47*cos(angle))
        base = (.117*x,y*.36,height*.288+.063*cos(i))
        mid = (.639*x,y+.046,height*.324+(z-.347*height)*.57)
        tip = (x,y,z)
        edge = (x*.935,y+.073,z*.933)
        if previous:
            # 相邻枝之间织出网眼。外沿有几处低缺口，避免整株变成规则半圆。
            for j in range(5):
                u = .33+.138*j
                start = (x*u,y*u,z*u+height*.271*(1-u))
                end = (previous[0]*u,previous[1]*u,previous[2]*u+height*.271*(1-u))
                knot = ((start[0]+end[0])*.5,y+.064,start[2]+.056)
                thickness = .022 if mini else .034
                branch("交织网脉", [start,knot,end], [thickness*.88,thickness,thickness],
                       ("fc972b","ff781b","ffd24d")[j%3], n=4)
            rod("金边", edge, previous, .035 if mini else .048, "ffc84f", n=6)
        previous = tip
        branch("向光枝", [trunk,base,mid,tip],[.066,.067,.053,.027],
               ("ec5926","ff7833","fb8b20")[i%3], n=5)
        for j in range(2 if mini else 4):
            u = j*.217
            px = mid[0]*(1-u)+x*u
            pz = mid[2]*(1-u)+z*u
            direction = -1 if j%2 else 1
            end = (px+.092*direction+.09*x,y,pz+.122+.071*rng.random())
            branch("珊瑚小枝", [(px,y+.046*(1-u),pz),(px+.083*direction,y,pz+.074),end],
                   [.041,.034,.014],"ffab25", n=5)
            oval("金尖", end, (.023,.021,.026),"ffdc6e", n=5, rows=3,group="glass")
        oval("生长端", tip, (.027,)*3,"fff4b2",n=6,rows=3)


def polyp(x, y, z, size, cold=False):
    petals = ("669cef","b598ff","dfd4ff") if cold else ("ec678e","ff9aa8","ffe2c9")
    for i in range(19):
        yaw = i*2.4
        span = size*(.14+.267*i/19)
        top = z+size*(.31+.16*cos(2.71*i))
        tip = (x+span*cos(yaw), y+span*sin(yaw), top)
        mid = (x+span*.44*cos(yaw+.384), y+span*.44*sin(yaw+.384), z+.189*size)
        branch("触手", [(x,y,z),mid,tip], [.069*size,.062*size,.036*size], petals[i%3],n=6)
        oval("末端珠", tip, (.058*size,)*3, "d2ffff" if cold else "ffedb6",n=6,rows=3,group="glow")
    oval("花心", (x,y,z+.244*size), (.167*size,.167*size,.136*size), "ffde6c")


def feather():
    for i in range(19):
        yaw = i*2.4
        reach = .18+.034*i
        high = 1.035-.042*i+.136*sin(i*2.7)
        end = (reach*cos(yaw),reach*sin(yaw),high)
        root = (.068*cos(yaw),.068*sin(yaw),.035)
        blade("羽冠", root, end, .073,.173, ("acd6fd","e0ffff","dddeff")[i%3])
        oval("羽冠光点", end, (.022,)*3, "c1f9ff", n=5,rows=3,group="glow")


def sponges():
    for i in range(7):
        yaw = i*2.4
        width = .134+.023*cos(i)
        reach = .071*i
        height = 1.157-.114*i
        rings = []
        for rise, size in ((0,.69),(.47,.81),(.84,1),(.98,1.081),(1.01,.93),(1,.732),(.72,.551)):
            x = reach*rise*cos(yaw)
            y = reach*rise*sin(yaw)
            ring = [(x+width*size*cos(tau*j/12),y+width*size*sin(tau*j/12),rise*height) for j in range(12)]
            rings.append(ring)
        skin("海绵管", rings, ("3d91bc","4168bd","56b0df")[i%3])
        hoop("浅色管唇", (reach*cos(yaw),reach*sin(yaw),height),width*.911,.019,"9eeaff",n=12)
        oval("管腔", (reach*.92*cos(yaw),reach*.92*sin(yaw),height*.917),
             (width*.793,width*.779,.018),"24477f")
    for i in range(9):
        yaw = i*2.4
        tip = (.59*cos(yaw),.59*sin(yaw),.251+.226*sin(yaw*2))
        blade("裙带菜", (0,0,.066),tip,.107,.236, ("54b466","9acb42")[i%2])


def coral_branch(cold):
    colors = ("795bd3","a988ff","c4deff") if cold else ("fb6780","ff92a6","ffcfbb")
    for i in range(10):
        yaw = i*2.4
        x = (.204+.094*i)*cos(yaw)
        y = (.051+.041*i)*sin(yaw)
        height = 1.781-.126*i
        mid = (x*.61,y*.79,height*.52)
        bend = (x,y,.84*height)
        top = (x-.022,y+.067,height)
        branch("石珊瑚", [(0,0,.031),mid,bend,top], [.159,.121,.095,.068], colors[i%2],n=7)
        oval("生长帽", top, (.074,)*3,colors[-1], n=7, group="glass")
        for side in (-1,1):
            tip = (x+side*.184,y-.112,height*.851+.073*side)
            base = (x+.174*side,y-.075,height*.733)
            branch("分枝", [mid,base,tip], [.093,.068,.043],colors[1], n=6)
            oval("珊瑚芽", tip, (.058,.063,.071),colors[-1], n=6,rows=3,group="glow")


def nursery(kind):
    # 平底礁石让四种造型的落点相同，换季无需移动周围摆件。
    oval("礁盘", (0,0,.082),(.72,.568,.164),"45778b",n=14)
    for i in range(14):
        angle = tau*i/14
        oval("碎礁", (.564*cos(angle),.427*sin(angle),.138), (.189,.136,.127),
             ("77989f","a5c5bf","7ea0b5")[i%3],(0,.217,angle))
    if kind == "reef_bud":
        polyp(0,.115,.169,1.44)
        polyp(-.318,-.199,.154,.764)
        polyp(.332,-.227,.154,.734)
    elif kind == "reef_conch":
        sponges()
    elif kind == "reef_fire":
        sea_fan(mini=True)
        polyp(.217,-.204,.145,.774)
    else:
        coral_branch(cold=True)
        polyp(-.344,-.269,.134,.804,cold=True)


if ASSET_KIND == "reef_manta":
    manta()
elif ASSET_KIND == "reef_medusa":
    medusa()
elif ASSET_KIND == "reef_goldfish":
    goldfish()
elif ASSET_KIND == "reef_fan":
    sea_fan(mini=False)
elif ASSET_KIND == "reef_feather":
    feather()
elif ASSET_KIND == "reef_rose":
    coral_branch(cold=False)
else:
    nursery(ASSET_KIND)
