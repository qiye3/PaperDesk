"""潮汐岛的悬铃、岸草、冰晶和可漂流的莲灯。悬铃的转轴位于系绳顶端。"""

from math import cos, pi, sin, tau

from calendar_kit import blade, block, branch, hoop, oval, rod, skin

ASSETS = (
    "tide_frame", "tide_fanbell", "tide_azurebell", "tide_redbell", "tide_moonbell",
    "tide_pampas", "tide_quartz", "tide_lotus", "tide_frost", "tide_moonlight",
)


def frame():
    for side in (-1, 1):
        x = side*.562
        block("横足", (x,0,.06), (.235,.748,.117), "6e4844", .032)
        rod("海松立柱", (x,0,.075), (x,0,1.726), .069, "9e5951", .055, n=10)
        for z in (.145,1.327,1.644):
            rod("鎏金箍", (x,0,z), (x,0,z+.078), .075, "ecaf53", n=10)
        oval("柱顶螺珠", (x,0,1.787), (.093,.091,.098), "ffe7b8", group="pearl")
        for face in (-1,1):
            rod("斜撑", (x,.276*face,.072), (x,0,.396), .03, "895055")
        for i in range(4):
            yaw = i*2.4
            origin = (x-.099*side,-.116,.052)
            blade("岸叶", origin, (x+.21*cos(yaw),-.135+.171*sin(yaw),.23+.051*i),.074,.086,"458178")
    branch("飞檐", [(-.834,0,1.71),(-.701,0,1.614),(-.464,0,1.558),(0,0,1.528),
                  (.464,0,1.558),(.701,0,1.614),(.834,0,1.71)],
           [.047,.08,.08,.081,.08,.08,.047], "28787d", n=10)
    for side in (-1,1):
        oval("飞檐金托", (side*.81,0,1.695), (.087,.086,.09), "f9c259")
        rod("侧系绳", (side*.419,0,1.526), (side*.419,0,.914), .01, "c5814c")
        for i in range(4):
            width = .041+i*.006
            oval("串珠", (side*.419,0,1.261-i*.117), (width,width,width), ("8cd9ce","ffe8a2")[i%2], group="pearl")
        oval("水滴", (side*.419,0,.773), (.068,.065,.125), "7edcde", group="glass")
    hoop("吊环", (0,0,1.428), .069,.013, "d89549", (pi/2,0,0))


def moon(center, scale):
    x,y,z = center
    rings = []
    for i in range(19):
        u = i/18
        angle = .695+u*4.893
        width = scale * (.006+.089*sin(u*pi)**1.3)
        radial = scale*.217
        ring = []
        for j in range(8):
            tilt = j*tau/8
            distance = radial+width*cos(tilt)
            ring.append((x+distance*cos(angle), y+width*sin(tilt), z+distance*sin(angle)))
        rings.append(ring)
    skin("冰月", rings, "fff2af", group="glow")
    oval("月心珠", (x+.137*scale,y,z+.051*scale), (.056*scale,)*3, "91efff", n=10, group="glow")
    hoop("冰蓝月环", center, .314*scale,.016*scale,"94deff", (pi/2,0,0), n=24)


def fan():
    for i in range(11):
        angle = (i-5)*.21
        height = .234 + .048*cos(angle*2)
        pin = (sin(angle)*height, .029*cos(angle*2), -.631+cos(angle)*height)
        oval("贝壳棱", pin, (.061,.065,height), ("ffbacb","fff2ce")[i%2],
             (.14,angle,0), n=8, rows=6)
    oval("南珠", (0,-.102,-.453), (.116,)*3, "fff2cd", n=14, rows=8, group="glass")
    oval("珠光", (-.036,-.201,-.404), (.025,)*3, "ffffff", group="glow")


def bell(red):
    rings = []
    outline = ((-.673,.211),(-.633,.22),(-.484,.25),(-.359,.23),(-.263,.172),(-.212,.064))
    for height, radius in outline:
        ring = []
        for i in range(24):
            yaw = i*tau/24
            width = radius*(1+.046*sin(yaw*8))
            ring.append((width*cos(yaw),width*sin(yaw),height))
        rings.append(ring)
    skin("纸灯" if red else "琉璃钟", rings, "fa6034" if red else "38becd")
    for height,radius in ((-.672,.215),(-.596,.237),(-.237,.123)):
        hoop("金边", (0,0,height), radius,.016,"ffbf59" if red else "fff3bf",n=24)
    for i in range(8):
        yaw = i*tau/8
        oval("镶片", (.247*cos(yaw),.247*sin(yaw),-.445), (.067,.022,.105),
             "ffcf4e" if red else "d2fffe", (0,0,yaw+pi/2), n=7, group="glass")


def charm(kind):
    rod("朱绳", (0,0,.01), (0,0,-.921), .011, "a84b3c")
    for height in (-.065,-.163,-.72,-.827):
        oval("结珠", (0,0,height), (.048,)*3, "ffb83e")
    if kind == "tide_moonbell":
        moon((.02,0,-.416), .917)
    elif kind == "tide_fanbell":
        fan()
    else:
        bell(kind == "tide_redbell")
    shades = {"tide_fanbell":"ee839f", "tide_azurebell":"298fac",
              "tide_redbell":"c83337", "tide_moonbell":"7fa3dd"}
    block("短册", (0,0,-1.017), (.149,.029,.314), shades[kind], .012)
    block("金菱纹", (0,-.016,-1.051), (.079,.012,.079), "ffe0a1", .005, (0,pi/4,0))


def pampas():
    for i in range(15):
        angle = 2.4*i
        span = .484+.189*cos(i*3.3)
        tip = (.11+span*cos(angle),span*sin(angle),.227+.197*sin(angle*1.81))
        blade("蒲苇叶", (0,0,.01), tip, .073,.271, ("bb642f","d9933b","f0c455")[i%3])
    for i in range(11):
        x = .257+.446*cos(i*2.4)
        y = .311*sin(i*2.4)
        z = .961+.246*cos(i*4.1)
        branch("弓形茎", [(0,0,0),(x*.4-.116,y*.6,.553*z),(x,y,z)],
               [.026,.021,.014], "b66e2f", n=5)
        for k in range(5):
            offset = .047*sin(k*2.4)
            pos = (x+.041*k+offset,y+.061*cos(k*2.4),z+.067*k)
            oval("芒穗", pos, (.081-k*.007,.066,.178), ("ffdf98","fff0c6","ffe1b0")[k%3],
                 (offset*5,.51+offset*4,0), n=6, rows=4)


def quartz():
    for i in range(9):
        angle = 2.4*i
        span = .152+.038*i
        x = span*cos(angle)
        y = span*sin(angle)
        z = .274 + .791*(1-i/10)
        branch("六棱晶", [(x*.478,y*.478,.019),(x,y,z*.743),(x*1.148,y*1.148,z)],
               [.105,.113,.006], ("78c4ee","b1edff","9eaff9")[i%3], 6, group="pearl", smooth=False)
        oval("霜珠", (x,y,.128), (.129,.124,.083), "f6ffff", n=7)
        if i%2:
            oval("晶光", (x*1.125,y*1.125,z*.96), (.033,)*3, "bfffff", group="glow")


def frost():
    for i in range(23):
        x = -1.124+.102*i
        y = -.107-.382*(1-x*x)-.127*cos(i*4.11)
        top = 1.83 - .204*x*x
        length = .576+.297*sin(i*1.76)+.114*cos(i*.8)
        branch("冰挂", [(x,y,top),(x-.031,y-.077,top-.276),(x-.043,y-.113,top-length-.275)],
               [.056,.047,.005], ("b2ddff","e2faff","93cbfb")[i%3], 5, group="pearl", smooth=False)
        if i%5 == 1:
            oval("冻珠", (x-.04,y-.113,top-length-.29), (.029,.029,.038), "b4eeff", group="glow")


def lotus():
    oval("莲座", (0,0,.061), (.394,.383,.063), "9e3932", n=12)
    for i in range(14):
        angle = i*tau/14
        height = .176 if i%2 else .107
        center = (.25*cos(angle),.25*sin(angle),height)
        oval("莲瓣", center, (.173,.096,.057), ("ffc354","ed511e")[i%2], (0,-.44,angle), 6, 4)
    rod("灯芯", (0,0,.081), (0,0,.303), .149, "ffac36", .141, n=12, group="glow")
    oval("焰心", (0,0,.369), (.093,.085,.175), "fff5a5", (0,-.17,0), group="glow")


if ASSET_KIND.endswith("bell"):
    charm(ASSET_KIND)
elif ASSET_KIND == "tide_frame":
    frame()
elif ASSET_KIND == "tide_quartz":
    quartz()
elif ASSET_KIND == "tide_pampas":
    pampas()
elif ASSET_KIND == "tide_lotus":
    lotus()
elif ASSET_KIND == "tide_frost":
    frost()
else:
    oval("冰台", (0,0,.109), (.427,.381,.117), "99cfff", n=12)
    moon((.077,0,.543),1.58)
