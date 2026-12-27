"""风车湾的四季花车、风筝、果林和田垄。"""

from math import cos, pi, sin, tau
from random import Random

from calendar_kit import blade, block, branch, hoop, oval, rod, skin

ASSETS = (
    "wind_petalcart", "wind_suncart", "wind_cidercart", "wind_snowcart",
    "wind_sunflower", "wind_kite", "wind_baykite", "wind_blossom", "wind_bare", "wind_berry", "wind_chaff",
)


def sunflower(x, y, top, size, heading, field=False):
    """葵盘略向上仰。田里远看保留两色舌状花，花车里多一圈葵籽。"""
    start = (x-.04*size, y+.018, .01 if field else .49)
    rod("葵茎", start, (x, y, top), .033*size, "618631", .022*size, 5)
    for side in (-1, 1):
        height = top - size*(.436+.093*side)
        blade("心形叶", (x-.019, y, height), (x+side*.255*size, y-.115*size, height+.072*size),
              .107*size, .082*size, "729d39" if side == 1 else "43853d")
    tilt = .52 + .12*sin(top*9)
    for i in range(12):
        angle = i*tau/12 + heading
        reach = size * (.186 + .009*cos(i*3.1))
        pos = (x + sin(angle)*reach, y + cos(angle)*reach*sin(tilt), top + cos(angle)*reach*cos(tilt))
        oval("舌状花", pos, (.061*size, .039*size, .103*size), ("ff990f", "ffcd17", "ffe044")[i % 3],
             (-tilt, angle, 0), n=4 if field else 6, rows=2 if field else 3)
    oval("花盘", (x,y,top), (.151*size, .078*size, .151*size), "75371c", (-tilt,0,0), n=10, rows=4)
    if field:
        return
    for i in range(13):
        angle = i*tau/13
        pos = (x+size*.096*sin(angle), y+size*(.096*cos(angle)*sin(tilt)-.051),
               top+size*(.096*cos(angle)*cos(tilt)+.031))
        oval("葵籽", pos, (.019*size,)*3, "bd6b26", n=5, rows=3)


def wagon(winter):
    block("车身", (0, 0, .38), (1.09, .63, .113), "9c542c", .029)
    for side in (-1,1):
        for row, tint in enumerate(("ce773e", "e9a457")):
            block("围板", (0, side*.31, .47+row*.136), (1.12, .057, .126), tint, .012)
            block("端板", (side*.511, 0, .47+row*.136), (.06, .568, .126), tint, .012)
        for sign in (-1,1):
            block("铜包角", (sign*.478, side*.347, .54), (.076, .046, .277), "794632", .011)
            oval("铜钉", (sign*.478, side*.373, .612), (.02, .013, .02), "ffce61", n=6, rows=3)
        if winter:
            block("橇板积雪", (0, side*.307, .664), (1.121, .092, .068), "edfaff", .032)
            branch("雪橇", [(-.769,side*.244,.225),(-.72,side*.244,.092),(-.59,side*.244,.042),
                         (.624,side*.244,.042)], [.045,.046,.041,.041], "b73732", 8)
            block("橇底", (0, side*.244, .199), (.913, .082, .27), "81432b", .021)
            continue
        axle = .394*side
        hoop("木轮", (.15,axle,.333), .287, .05, "913d2a", (pi/2,0,0), n=24)
        hoop("轮箍", (.15,axle,.333), .33, .017, "503832", (pi/2,0,0), n=24)
        for k in range(8):
            angle = k*tau/8
            rod("轮辐", (.15,axle,.333), (.15+.29*cos(angle),axle,.333+.29*sin(angle)), .024, "e9b061")
        rod("铜轴", (.15,axle*.72,.333), (.15,axle*1.22,.333), .076, "dda051", .062, 10)
        block("支脚", (-.408,side*.23,.183), (.064,.06,.36), "823e25", .012, (0,.143,0))
        block("车把", (-.671,side*.232,.469), (.68,.077,.079), "a55c32", .021, (0,.27,0))
        block("握把", (-.945,side*.232,.554), (.187,.096,.101), "683526", .03, (0,.27,0))


def petalcart():
    for i in range(14):
        angle = i*2.4
        x = .47*cos(angle)*(1-i/25)
        y = .23*sin(angle)
        height = .792+.022*i+.09*cos(angle*3)
        rod("花茎", (x*.8,y*.86,.47), (x,y,height), .017, "4d7f37")
        blade("郁金香叶", (x*.91,y,.561), (x+.128*cos(angle), y+.176*sin(angle), height-.044),
              .051, .044, "77ad49")
        for k in range(4):
            yaw = k*pi/2+i
            center = (x+.044*cos(yaw), y+.045*sin(yaw), height)
            oval("郁金香", center, (.043,.069,.112), ("ff536c","ffe5bd","ed3862","ff9da2")[i%4],
                 (0,.083,yaw), 6, 3)


def cidercart():
    for x,y,z,size,tint in ((-.305,-.071,.756,.207,"ff9625"),(.06,.109,.842,.27,"e95916"),
                            (.322,-.122,.734,.176,"ffb82d"),(-.29,.18,.786,.17,"e85d22")):
        for k in range(9):
            angle = k*tau/9
            pos = (x+.5*size*cos(angle), y+.5*size*sin(angle), z)
            oval("南瓜棱", pos, (.57*size,.33*size,.81*size), tint, (0,0,angle), 7, 4)
        rod("瓜蒂", (x,y,z+.57*size), (x+.24*size,y,z+1.09*size), .043, "598233", .031)
        blade("瓜叶", (x,y,z+.78*size), (x-.158,y-.074,z+.66*size), .066, .039, "78a641")
    for i in range(4):
        oval("红苹果", (-.095+i*.097,-.237,.681+.043*(i%2)), (.079,.08,.075), "d23325")


def snowcart():
    oval("雪团", (0,0,.662), (.546,.34,.14), "f8fbff", n=14)
    oval("雪人身体", (-.127,0,.92), (.303,.281,.3), "f7fbff", n=16, rows=9)
    oval("雪人脑袋", (-.127,0,1.329), (.225,.223,.217), "fffefa", n=16, rows=9)
    for side in (-1,1):
        oval("木钮眼睛", (-.127+.08*side,-.207,1.359), (.026,.02,.033), "37222c")
        oval("红脸颊", (-.127+.14*side,-.165,1.292), (.04,.019,.028), "fd9e89", (0,0,side*.65))
        rod("树枝手", (-.127+.21*side,0,.95), (-.127+.39*side,.03,1.161), .026, "805039", .018)
    rod("胡萝卜", (-.127,-.192,1.29), (-.172,-.374,1.31), .043, "f7771a", .005)
    hoop("红围巾", (-.127,0,1.139), .209, .063, "d92536")
    block("围巾下摆", (-.25,-.242,1.017), (.113,.065,.324), "d92536", .028, (-.324,.19,0))
    for height in (.865, .991):
        oval("煤球", (-.065,-.269,height), (.027,.021,.034), "332841")
    oval("绒线帽", (-.097,0,1.506), (.203,.2,.147), "cf182c", (0,.15,0), 14, 6)
    hoop("毛边", (-.108,0,1.438), .2, .041, "fff4d6", (0,.102,0))
    oval("绒球", (-.048,0,1.665), (.067,)*3, "fffaf0", n=10)
    rod("提灯", (.344,-.093,.732), (.344,-.093,.942), .096, "ffb245", n=10, group="glass")
    rod("灯帽", (.344,-.093,.94), (.344,-.093,1.026), .134, "385660", .04, 10)
    hoop("灯环", (.344,-.093,1.064), .049,.012, "b27b36", (pi/2,0,0))


def kite():
    # 四片拱起的纸面与竹骨，交点略高于几何中心。
    north = (0,0,.805)
    west = (-.745,0,.133)
    east = (.745,0,.133)
    south = (0,0,-.887)
    corners = (north, west, south, east, north)
    palette = ("ffb520", "f5583c", "ffe473", "ff852b")
    if ASSET_KIND == "wind_baykite":
        palette = ("2388bb", "ffad21", "47c2d9", "ffde4e")
    for i, hue in enumerate(palette):
        frame = [corners[i], corners[i+1], (0,-.176,.131)]
        back = [(x,y+.038,z) for x,y,z in frame]
        skin("纸面", [back, frame], hue, smooth=False)
        rod("镶边", corners[i], corners[i+1], .022, "ffedb0", n=6)
        rod("骨架", corners[i], (0,-.184,.131), .019, "bd5a2f", n=5)
    oval("风眼", (0,-.204,.13), (.172,.045,.172), "fff3dd", n=12)
    oval("铜扣", (0,-.249,.13), (.081,.035,.081), "e46729")
    for side in (-1,1):
        ribbons = []
        for i in range(27):
            u = i/26
            x = u*(side*.274-.934) + u*.313*sin(10*u+side*.557)
            y = .135*sin(7*u+.433*side)*u
            z = -.863 - 1.845*u + .18*u*sin(9*u)
            ribbons.append([(x+dx,y+dy,z) for dx,dy in ((-.047,-.011),(-.047,.011),(.047,.011),(.047,-.011))])
        skin("双飘带", ribbons, "ffe475" if side > 0 else "ff7032")
        oval("蝴蝶结", (side*.115,-.026,-.878), (.145,.045,.097), "f2363c", (0,side*.17,0))


def apple_tree(cold):
    rng = Random(2205)
    bark = "80513d"
    branch("主干", [(0,0,-.035),(.05,.05,.26),(-.026,-.017,.81),(.13,.03,1.32),(.055,0,1.94)],
           [.192,.125,.114,.075,.021], bark, 8)
    for i in range(11):
        angle = i*2.4
        radius = .731-.045*i
        height = .93 + .106*i
        x = radius*cos(angle)
        y = radius*sin(angle)
        mid = (x*.66,y*.61,height+.02)
        root = (x,y,height+.36)
        branch("果枝", [(.03,0,height*.692),mid,root,(x-.065,y,height+.609)],
               [.069,.054,.041,.01], bark)
        for side in (-1,1):
            fork = (x+side*.186,y-.117,height+.293)
            rod("分叉", mid, fork, .029, bark, .013, 5)
            rod("枝尖", fork, (fork[0]+side*.072,y-.117,height+.488), .013, bark, .003, 5)
        if cold:
            branch("枝上雪", [(.033,0,height*.692+.045),(mid[0],mid[1],height+.079),
                          (x,y,height+.402)], [.049,.064,.027], "eff8ff")
            oval("碎雪", (x+.048,y,height+.591), (.13,.093,.047), "f9fbff")
            continue
        oval("新叶", root, (.38,.32,.357), "739637", (0,.41,angle), 8, 5)
        for k in range(9):
            yaw = k*2.4
            span = rng.uniform(.193,.314)
            center = (x+.306*cos(yaw), y+.306*sin(yaw), height+.378+.22*cos(k*2.18))
            oval("花簇", center, (span,span*.963,span), ("ffccce","ffefde","ffb2bd")[k%3], n=7, rows=4)
            oval("蕾", (center[0],center[1]-.075,center[2]+span*.79), (.115,.105,.083), "fff4dd", n=6, rows=3)


def winter_berries():
    for i in range(6):
        x = .31*cos(i*2.4)
        y = .29*sin(i*2.4)
        z = .554+.134*cos(i*4.2)
        branch("冬青", [(0,0,0),(x,y,z*.71),(x-.064,y,z)], [.034,.021,.011], "865443")
        oval("红果", (x,y,z*.71), (.062,.061,.069), "b71b2e")
        oval("红果", (x-.064,y,z), (.058,.056,.062), "f03821")
        blade("冬青叶", (x,y,z*.64),(x+.124,y-.09,z*.8),.061,.036,"236b4f")
    oval("浮雪", (0,0,.053), (.41,.389,.127), "f9fcff")


if ASSET_KIND.endswith("cart"):
    wagon(ASSET_KIND == "wind_snowcart")
    if ASSET_KIND == "wind_petalcart":
        petalcart()
    elif ASSET_KIND == "wind_suncart":
        for x,y,z,size in ((-.321,.122,1.1,.82),(.014,.136,1.328,.87),(.314,.123,1.057,.79),
                           (-.064,-.125,.901,.783),(.303,-.144,.829,.526)):
            sunflower(x,y,z,size,x)
    elif ASSET_KIND == "wind_cidercart":
        cidercart()
    else:
        snowcart()
elif ASSET_KIND == "wind_sunflower":
    sunflower(.023,0,.914,1,.035,field=True)
elif ASSET_KIND in ("wind_kite", "wind_baykite"):
    kite()
elif ASSET_KIND == "wind_berry":
    winter_berries()
elif ASSET_KIND == "wind_chaff":
    oval("麦粒", (0,0,0), (.034,.025,.069), "ffb533", n=5, rows=3)
    rod("细芒", (0,0,.044), (.022,.009,.162), .012, "ffe99a", .002, 3)
else:
    apple_tree(ASSET_KIND == "wind_bare")
