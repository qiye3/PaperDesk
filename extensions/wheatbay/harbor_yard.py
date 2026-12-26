"""纸帆港庭院。拼接件宽一格，所有木作按部件保存在源文件。"""

from math import atan2, cos, pi, sin, tau
from random import Random

from garden_kit import (arc, blossom, brass, bronze, cedar, china, honey, iron, leaf, leafy,
                        oak, pebble, red, sandstone, sea, snow, tuft, walnut)
from quay_kit import (arch, box, frame, lathe, loft, material, oval, part, plate, pole, ring, rod, rope)

ASSETS = (
    'yard_boxmail', 'yard_bench', 'yard_drying', 'yard_well', 'yard_cart', 'yard_trellis',
    'yard_pot', 'yard_stones', 'yard_basket', 'yard_cobble', 'yard_planks', 'yard_wall',
    'yard_picket', 'yard_hedge', 'yard_waypost', 'yard_streetlight', 'yard_pergola', 'yard_sunshade',
    'yard_chair', 'yard_bridge',
)


def boxmail():
    lathe('立柱', 0, .018, [(0, .083), (.043, .091), (.078, .071), (.58, .061), (.637, .084)], oak, 10)
    box('托板', 0, 0, .616, .404, .426, .051, cedar, .01)
    arch('搪瓷箱', 0, 0, .642, .831, .187, .392, red, .018)
    arch('门边', 0, -.204, .634, .829, .186, .028, brass, .008)
    arch('投递口', 0, -.223, .664, .828, .16, .022, 'af3525', .005)
    box('信口', 0, -.239, .783, .252, .019, .123, walnut, .004)
    box('来信', 0, -.252, .779, .213, .016, .104, china, .004)
    plate('信舌', [(-.106, .831), (0, .77), (.106, .831)], -.264, .013, 'ffdc94', .003)
    box('雨檐', 0, -.242, .852, .291, .065, .037, red, .008)
    rod('黄铜铰链', (-.162,-.239,.669), (.162,-.239,.669), .015, brass)
    oval('门扣', 0, -.246, .691, .023, .014, .023, brass, 8)
    for y in [-.156, .134]:
        arc('压边', 0, y, .828, .186, .187, 0, pi, .012, brass)
    box('旗杆', .195, -.04, .953, .033, .035, .321, brass, .006)
    box('小旗', .195, -.104, 1.071, .041, .162, .101, sea, .012)
    rod('转轴', (.178, -.039, .813), (.219, -.039, .813), .036, bronze, 9)
    tuft(-.053, -.048, 0, .164, 2, True)
    tuft(.057, -.027, 0, .102, 3)


def bench():
    metal = '285760'
    for side in [-1,1]:
        x = side*.404
        with frame(x):
            for s in [-1, 1]:
                rope('弯铸支脚', [(0, .142*s, .038), (0, .113*s, .076), (0, .088*s, .191),
                                  (0, .126*s, .267)], (1,0,0), .035, metal, 8)
                box('脚垫', 0, .142*s, .026, .106, .097, .052, metal, .013)
            box('底梁', 0, 0, .27, .079, .41, .052, metal, .01)
            rod('背柱', (0,.138,.246), (0,.241,.642), .036, metal, 8)
            with frame(.025*side, 0, turn=pi/2):
                points = [(-.13,0,.304), (-.17,0,.407), (-.146,0,.444), (-.09,0,.451),
                          (.08,0,.451), (.112,0,.468), (.154,0,.499)]
                rope('卷曲扶手', points, (0,1,0), .025, metal, 8)
                arc('小涡卷', -.113, 0, .397, .046, .049, -.2*pi, .89*pi, .017, metal)
                oval('铜铆钉', -.116, .029, .398, .017, .009, .017, brass)
    for k in [-1,0,1]:
        box('座板', 0, k*.124, .316, 1.053, .117, .046, [cedar, honey, 'c97c39'][k], .011)
        for side in [-1,1]:
            pole('钉头', side*.396, k*.124, .337, .342, .014, bronze, 7)
    for k in range(2):
        with frame(0, .121+.051*k, .475+.114*k, rx=-.23):
            box('靠背', 0, 0, 0, 1.051, .052, .106, 'd38c49' if k else cedar, .012)
            for side in [-1,1]:
                oval('铜铆钉', side*.445, -.029, 0, .014, .008, .014, brass)
    box('座面积雪', .022, .02, .344, .993, .311, .036, snow(), .016)


def canvas(label, width, height, point, tint, rows=8, cols=5):
    """一层连续柔曲帆布。正反两面共用边界，条纹随布面一起弯曲。"""
    vertices = []
    faces = []
    for j in range(rows+1):
        for i in range(cols+1):
            vertices.append(point((i/cols-.5)*width, j/rows*height))
    for j in range(rows):
        for i in range(cols):
            a = j*(cols+1)+i
            faces.append((a, a+cols+1, a+cols+2, a+1))
    obj = part(label, vertices, faces, tint, smooth=True)
    shell = obj.modifiers.new('帆布厚度', 'SOLIDIFY')
    shell.thickness = .006
    shell.offset = 0
    return obj


def drying():
    for side in [-1,1]:
        x = side*.886
        lathe('晾衣杆', x, 0, [(0,.061), (.133,.068), (.162,.052), (1.329,.047), (1.355,.036)], oak, 10)
        for i in range(3):
            ring('绳结', x, 0, 1.209+.023*i, .053, .013, 'edd5a4', 12, 5)
        tuft(x, -.033, 0, .151, 8+side, side>0)
    def line(x):
        return 1.167+.083*x*x
    rope('麻绳', [(i*.11, 0, line(i*.11)) for i in range(-8,9)], (0,1,0), .012, 'efc78c')
    for k in range(4):
        x = (k-1.5)*.416
        color = [china, '56a7ae', 'fff4df', 'e0614f'][k]
        contrast = [sea, china, 'd9503b', china][k]
        def drape(u, v, offset=0):
            return (x+u+.049*sin(4*v), .035*sin(24*u+k+v)+.107*v+.063*sin(10*v)*v+offset,
                    line(x+u)-v+.043*v*sin(17*u+k))
        canvas('风干棉巾', .367, .504, drape, color)
        for edge in [-1,1]:
            box('木夹', x+.134*edge, -.002, line(x+.134*edge), .034, .064, .105, cedar, .007)
        for j in [.382, .426]:
            canvas('色织边', .367, .018, lambda u,v: drape(u, j+v, -.007), contrast, 1)
            canvas('背面织边', .367, .018, lambda u,v: drape(u, j+v, .007), contrast, 1)


def well():
    for layer in range(4):
        for j in range(12):
            angle = tau*(j+.5*(layer%2))/12
            with frame(turn=angle):
                top = layer == 3
                box('井沿' if top else '井壁', 0, -.411, .058+layer*.112,
                    .224 if top else .217, .152 if top else .132, .11,
                    sandstone[(layer*4+j*3)%5], .018)
    pole('清水', 0, 0, .19, .204, .371, '3b8590', 20)
    for s in [-1,1]:
        box('井柱', .399*s, 0, .796, .091, .105, .764, oak, .012)
        box('柱箍', .399*s, 0, .513, .104, .119, .05, iron, .009)
        rod('斜撑', (.397*s,0,.914), (.211*s,0,1.206), .032, cedar)
        with frame(0, .207*s, 1.189, rx=-s*.536):
            box('檐板', 0, 0, 0, 1.095, .51, .06, walnut, .008)
            for row in range(2):
                for col in range(7):
                    with frame((col-3)*.164, s*(.138-.229*row), .035+row*.019):
                        lathe('弧瓦钉', 0, 0, [(0,.018), (.038,.018)], 'aa3929', 6)
                        box('陶瓦', 0, 0, 0, .161, .282, .056, [red,'e6703e','d7592e'][(row+col)%3], .02)
            box('檐雪', 0, 0, .074, 1.082, .459, .049, snow(), .021)
    rod('脊筒', (-.603,0,1.366), (.603,0,1.366), .049, 'd45d37', 10)
    rod('辘轳轴', (-.536,0,.874), (.56,0,.874), .051, walnut, 12)
    for i in range(-4,5):
        with frame(i*.028,0,.874,ry=pi/2):
            ring('绕绳',0,0,0,.059,.016,honey,12,5)
    rod('吊绳', (0,-.063,.862), (0,-.063,.724), .012, cedar)
    arc('提环',0,-.063,.6,.113,.127,0,pi,.012,iron,10)
    lathe('铜箍桶',0,-.063,[(.448,.086),(.459,.097),(.614,.116),(.614,.097),(.462,.079)],cedar,13)
    for z,r in [(.491,.102),(.593,.114)]:
        ring('箍',0,-.063,z,r,.01,iron,13,5)
    rod('摇柄',(.548,0,.874),(.549,-.034,.709),.022,iron)
    rod('握把',(.532,-.034,.709),(.645,-.034,.709),.031,cedar)
    tuft(-.299,-.309,0,.17,4,True)
    tuft(.401,-.259,0,.145,2)

def cart():
    box('厢底', -.135, 0, .293, .732, .488, .064, walnut, .012)
    rod('轮轴', (-.117,-.397,.249), (-.117,.397,.249), .038, iron, 10)
    for side in [-1,1]:
        y = side*.318
        with frame(-.117, y, .249, rx=pi/2):
            for j in range(10):
                a = tau*j/10
                rod('车辐',(0,0,0),(.219*cos(a),.219*sin(a),0),.014,cedar)
            ring('木轮',0,0,0,.213,.032,oak,24,7)
            ring('铁箍',0,0,0,.237,.013,iron,24,5)
            pole('轮毂', 0,0,-.054,.054,.056,cedar)
            pole('轮钉', 0,0,-.063,.063,.035,brass,8)
        for i in range(2):
            box('木帮',-.132,side*(.23+i*.011),.369+.116*i,.757,.045,.108,cedar if i else oak,.012)
            box('挡板', -.132+side*(.335+.012*i),0,.369+.116*i,.047,.433,.106,'bc7440',.01)
        for x in [-.447,.174]:
            box('角铁',x,side*.268,.419,.049,.018,.259,iron,.005)
            for z in [.327,.503]:
                oval('铆钉',x,side*.283,z,.012,.009,.012,brass)
        rod('推把',(.092,.164*side,.293),(.62,.16*side,.182),.022,oak)
        rod('把手',(.486,.16*side,.212),(.622,.16*side,.184),.032,cedar)
        rod('支脚',(.456,.15*side,.021),(.501,.16*side,.209),.023,walnut)
    for i in range(11):
        x=-.347+.148*(i%4)
        y=-.138+.143*(i//4)
        z=.534+.027*sin(i*12.364)
        oval('苹果',x,y,z,.086,.082,.091,['c32e20','f2a126','ea5430'][i%3],9,6)
        rod('果柄',(x,y,z+.074),(x+.013,y,z+.114),.009,walnut,5)
        leaf(x,y,z+.093,.08,leafy[1],i,.52)


def trellis():
    for s in [-1,1]:
        for back in [-1,1]:
            box('漆柱', s*.506,back*.142,.578,.072,.07,1.148,china,.009)
            box('柱座',s*.506,back*.142,.097,.095,.095,.19,cedar,.012)
        for i in range(4):
            box('横档',s*.506,0,.276+.249*i,.046,.35,.039,china,.006)
        arc('门拱',0,s*.142,1.114,.505,.452,0,pi,.041,china,18)
        arc('内拱',0,s*.142,1.109,.464,.378,0,pi,.017,cedar,16)
    for i in range(9):
        a = pi*i/8
        rod('花架横撑', (.509*cos(a),-.192,1.124+.461*sin(a)),(.509*cos(a),.192,1.124+.461*sin(a)),.026,china)
    rng=Random(20)
    for s in [-1,1]:
        trail=[]
        for k in range(19):
            t=k/18
            a=max(0,t-.579)*3.84
            x=s*.51*cos(a)+.045*sin(k*1.47)
            y=-.139+.084*cos(k*1.41)
            z=.058+min(1,t/.579)*1.077+.457*sin(a)
            trail.append((x,y,z))
            for j in range(3):
                leaf(x,y,z,rng.uniform(.084,.163),leafy[(j+k)%4],j*2.4+k,rng.uniform(.14,1.17))
            if k%2 and k>2:
                with frame(x,-.201,z+.048,turn=s*.26,rx=1.19):
                    tone=['eb6a74','ffabb0','fc785d'][k%3]
                    oval('蔷薇',0,0,.004,.076,.071,.061,tone)
                    for j in range(6):
                        with frame(turn=j*tau/6):
                            oval('外花瓣',.052,0,.028,.033,.048,.037,'ffbfaa' if k%3 else 'ffa4a5',6,3)
                    oval('花心',0,0,.054,.029,.029,.028,'d65146')
        rope('绕柱长藤',trail,(0,1,0),.018,leafy[0],5)


def basket():
    lathe('柳筐',0,0,[(.016,.157),(.049,.179),(.232,.231),(.236,.21),(.036,.134)],cedar)
    for j in range(5):
        for k in range(16):
            with frame(turn=k*tau/16+j*pi/16):
                r=.168+j*.011
                box('编柳片',0,-r,.047+.038*j,r*.383,.026,.041,honey if (k+j)%2 else cedar,.007)
    ring('篮口',0,0,.226,.226,.022,oak)
    arc('提梁',0,0,.219,.225,.311,0,pi,.019,cedar,15)
    bouquet(.224, False)


def pot():
    lathe('红陶',0,0,[(.008,.158),(.03,.16),(.044,.147),(.283,.207),
                     (.287,.237),(.344,.233),(.355,.213),(.355,.187),(.058,.135)],'c4683f',18)
    ring('釉边',0,0,.309,.232,.009,'ffd481',18,5)
    pole('盆土',0,0,.301,.329,.187,walnut)
    bouquet(.332, True)


def bouquet(z, sun):
    for k in range(16):
        a=k*2.4
        x=.121*cos(a)
        y=.121*sin(a)
        leaf(x,y,z,.172,leafy[k%4],a,.49+k%3*.325)
    for i in range(3 if sun else 9):
        a = 2.4*i+.209
        x = (.141 if sun else .19)*sin(a)
        y = (.123 if sun else .159)*cos(a)
        h = z+(.351 if sun else .128)+.064*cos(11*i)
        rod('茎',(x*.7,y*.7,z),(x,y,h),.011,leafy[0],5)
        if sun:
            leaf(x,y,h-.143,.12,leafy[2],a,.431)
        blossom(x,y,h,.127 if sun else .078,'ffc333' if sun else [red,'fff0da','ffb32f'][i%3],
                x*2.22,1.13 if sun else .665+y,12 if sun else 6,walnut if sun else honey)


def stones():
    for i in [-1,0,1]:
        pebble(i*.039, .317*i, .022, .22,.133,.037, sandstone[2+i], i, 11, True)
    tuft(-.197,-.228,.01,.073,3,True)
    tuft(.196,.172,.01,.079,7)


def bridge():
    def lift(x):
        return .89-.377*(x/1.87)**2
    for side in [-1,1]:
        for i in range(-8,9):
            x=i*.231
            z=lift(x)
            if side>0:
                with frame(x,0,z,ry=x*.218):
                    box('桥板',0,0,0,.226,1.161,.096, cedar if i%2 else 'df9f55',.012)
                    box('桥板雪',0,0,.043,.22,1.056,.035,snow(),.012)
                    for y in [-.417,.417]:
                        pole('桥钉',0,y,.043,.052,.02,walnut,7)
            if abs(i)==8:
                with frame(x,side*.509,0):
                    for row in [0,1,2]:
                        box('石桥墩',0,0,.084+row*.166,.338,.322,.179,sandstone[(row+i)%5],.021)
                    tuft(.088*side,-.104,.458,.183,i,True)
            if i%4 == 0:
                with frame(x,side*.516,z):
                    box('桥栏柱',0,0,.212,.121,.127,.721,oak,.014)
                    box('托座',0,0,.045,.151,.146,.164,walnut,.014)
                    box('铜饰帽',0,0,.541,.157,.154,.081,brass,.018)
                    box('雪帽',0,0,.581,.139,.141,.041,snow(),.016)
            else:
                box('栏芯',x,side*.516,z+.193,.046,.053,.316,cedar,.008)
            if i!=8:
                with frame(x+.115,side*.516,lift(x+.115),ry=(x+.115)*.212):
                    box('扶栏',0,0,.397,.278,.096,.091,honey,.012)
        for level in [-.088,-.197]:
            rope('拱梁',[(i*.122, side*.467, lift(i*.122)+level) for i in range(-15,16)],
                 (0,1,0), .079, walnut if level<-.11 else oak,8)


def coursed_stone(name, x, y, z, width, depth, height, tint, seed):
    """只切掉砖的四角，保留沿拼接边的一段直线，避免整排墙体漏光。"""
    rng = Random(seed)
    hx, hy = width / 2, depth / 2
    cuts = [rng.uniform(.083, .156) * min(width, depth) for _ in range(4)]
    a, b, c, d = cuts
    points = [(-hx+a, -hy), (hx-b, -hy), (hx, -hy+b), (hx, hy-c),
              (hx-c, hy), (-hx+d, hy), (-hx, hy-d), (-hx, -hy+a)]
    edge = min(height * .209, .013)
    levels = [(0, edge), (edge, 0), (height-edge, 0), (height, edge)]
    loft(name, [[(x + u * (1-r/hx), y + v * (1-r/hy), z + h)
                for u, v in points] for h, r in levels], tint)


def cobble():
    # 一格宽的灰浆在格线边闭合，外圈半缝与相邻格组成正常砖缝。
    box('灰浆', 0, 0, .004, 1, 1, .012, '978777')
    tones = ['ded1b8', 'b6b4a7', 'afa99b', 'd7c5aa', 'd9c9b2', 'bdb8a9']
    for row, seam in enumerate([-.135, .174, -.135]):
        y = (row-1) / 3
        for side in [-1, 1]:
            index = 2*row + (side+1)//2
            x = (seam + .5*side)/2
            coursed_stone('凿面石', x, y, .007, .489 - side*seam, .322, .027, tones[index], index)
            if index in (1, 2, 5):
                for k in range(2):
                    with frame(x+.171-.04*k, y+.079+.021*k, .034, turn=.43):
                        oval('矿斑', 0, 0, 0, .019-.006*k, .009, .001, 'd8d1be', 5, 3)


def planks():
    for side in [-1, 1]:
        box('龙骨', side*.396, 0, .005, .078, 1, .021, walnut)
    for index in range(6):
        y = (index-2.5)/6
        box('松木', 0, y, .03, 1, .158, .047, [cedar, 'd99655', 'd4914f'][index%3], .007)
        for side in [-1, 1]:
            pole('铜钉', side*.396, y, .053, .059, .015, bronze, 6)
        x = .237*cos(2.73*index)
        oval('木纹', x, y+.034, .053, .102, .004, .0015, 'af6a37', 6, 3)
        if index in (0, 2, 5):
            oval('节疤', x-.039, y+.031, .053, .031, .012, .0017, oak, 7, 3)


def wall():
    box('墙心', 0, 0, .227, .993, .21, .446, '8a7967')
    for j, seams in enumerate([[-.172, .231], [-.271, .064], [-.159, .169], [-.029]]):
        cap = j == 3
        base, height = (.443, .082) if cap else (.002+.147*j, .148)
        for i, (a, b) in enumerate(zip([-.5]+seams, seams+[.5])):
            hue = ['90938b', '868e88'][i] if cap else ['b7ab9a', 'c3b69f', 'ac9f8f', 'bba48e'][(i+3*j)%4]
            width = b-a-.003
            depth = .338 if cap else .279+.012*sin(i+3*j)
            coursed_stone('压顶' if cap else '垒石', (a+b)/2, 0, base, width, depth, height, hue, 3*j+i)
            if cap:
                coursed_stone('压顶雪', (a+b)/2, 0, .521, width-.025, .312, .034, snow(), 7+i)
    for x, y, z in [(-.276, -.111, .516), (-.227, -.144, .498), (.317, .107, .515)]:
        for i in range(3):
            oval('苔斑', x+i*.031, y, z+.008*sin(2*i), .051, .044, .027, leafy[i+1], 6, 3)
    tuft(.327, -.131, 0, .102, 4, True)
    tuft(-.399, .131, 0, .081, 3)


def picket():
    for h in [.127, .311]:
        box('横档', 0, .054, h, 1, .059, .071, oak, .007)
    for i in range(-2, 3):
        x = .2*i
        end = abs(i) == 2
        r = .065 if end else .061
        thick = .079 if end else .06
        plate('白蜡木', [(x-r, 0), (x+r, 0), (x+r, .445), (x, .521), (x-r, .445)],
              0, thick, china if i%2 else 'fff7df', .007)
        for h in [.127, .311]:
            rod('圆头钉', (x, -.025, h), (x, -thick/2-.006, h), .012, brass, 8)
        if end:
            box('柱脚', x, 0, .034, .145, .109, .065, 'eec995', .009)
            box('柱帽', x, 0, .434, .146, .102, .029, 'fbe2b5', .006)
    tuft(-.327, -.044, .003, .071, 11, True)
    tuft(.316, -.041, .003, .059, 7)


def hedge_leaf(x, y, z, length, tint, angle, down):
    # 圆肩尖叶的中脉略微向外，叶尖比叶肩下垂得更多。
    rim = [(0,0,0), (.203,-.297,0), (.572,-.319,-.031), (1,0,-.178),
           (.572,.319,-.031), (.203,.297,0)]
    vertices = rim + [(.452,0,.146), (.415,0,-.092)]
    faces = [(i,(i+1)%6,6) for i in range(6)] + [((i+1)%6,i,7) for i in range(6)]
    with frame(x,y,z,turn=angle,ry=down,scale=length):
        part('篱叶', vertices, faces, tint, smooth=True)


def hedge():
    tones = [material('treeLeaf.hedge'+str(i), tone) for i, tone in
             enumerate(('4a773c', '659039', '88ac3d', 'acc741'))]
    rng = Random(241)
    box('篱心',0,0,.211,.985,.323,.387,tones[0],.065)
    for i in range(-3, 4):
        x = i*.14
        oval('新梢', x, 0, .333, .122, .18, .119, tones[1], 8)
        for j in range(5):
            a = j*2.4+i*.51
            hedge_leaf(x, .022*sin(a), .442, .148, tones[2+j%2], a, rng.uniform(-.153,.144))
        oval('篱顶雪', x, .02*cos(i), .459, .142, .144, .05, snow(), 8)
    for side in [-1, 1]:
        for j in range(4):
            for i in range(11):
                x = .088*(i-5) + rng.uniform(-.031,.031)
                y = side*(.141+rng.uniform(-.011,.026))
                z = .157+.084*j+rng.uniform(-.021,.025)
                angle = side*pi/2+rng.uniform(-.627,.627)
                tint = tones[rng.choice([1,2,3])] if j>1 else tones[rng.choice([0,1,2])]
                hedge_leaf(x,y,z,rng.uniform(.122,.153),tint,angle,rng.uniform(.714,1.194))
        for j in range(3):
            for k in [-1,0,1]:
                hedge_leaf(.481*side,.101*k,.168+.111*j,.132,tones[j+1],
                           (0 if side>0 else pi)+k*.207,1.141)
        for i,(x,z) in enumerate([(-.376,.286),(-.287,.365),(.057,.381),(.265,.253),(.365,.331)]):
            blossom(side*x,side*.211,z,.057-.009*(i%2),
                    'ff9183' if i%2 else 'ffe4ab', (pi if side>0 else 0)+x,1.057)


def waypost():
    lathe('栗木杆', 0, 0, [(0,.079), (.116,.084), (.175,.067), (1.317,.062)], oak, 10)
    for z in [.109, 1.271]:
        pole('铜箍', 0, 0, z, z+.047, .079, bronze, 10)
    oval('顶饰', 0, 0, 1.35, .076, .076, .081, brass, 10, 5)
    for side in [-1, 1]:
        with frame(0, -.087, 1.023+.125*side):
            border = [(-.219,-.092), (.417,-.092), (.524,0), (.417,.092),
                      (-.219,.092), (-.236,.065), (-.213,0), (-.236,-.065)]
            plate('木箭牌', [(side*x, z) for x,z in border], 0, .066, cedar, .009)
            for face in [-1, 1]:
                plate('彩漆', [(side*x*.929, z*.823) for x,z in border],
                      .033*face, .012, red if side > 0 else sea, .004)
                arrow = [(.111,-.012), (.326,-.012), (.306,-.054), (.408,0),
                         (.306,.054), (.326,.012), (.111,.012)]
                plate('浮雕箭头', [(side*x, z) for x,z in arrow], .041*face, .009, china, .002)
            for z in (-.042, .042):
                rod('固定钉', (0,-.04,z), (0,-.048,z), .013, brass, 8)
    tuft(-.069,-.018,0,.136,8,True)
    tuft(.071,-.038,0,.104,7)


def streetlight():
    metal = material('yard.铸铁', '28404b', .33)
    gilt = material('yard.鎏金', 'f1b147', .46)
    glass = material('glass.港灯', 'fff0cb')
    lathe('铸铁灯座', 0, 0, [(0,.151), (.041,.152), (.06,.132), (.091,.118),
                          (.211,.084), (.289,.071), (.309,.089), (.338,.089), (.365,.056)], metal, 12)
    lathe('灯杆', 0, 0, [(.34,.057), (.957,.046), (1.107,.052), (1.747,.049)], metal, 12)
    for z, r in [(.067,.133), (.304,.087), (1.107,.069), (1.733,.067)]:
        pole('金箍', 0, 0, z, z+.028, r, gilt, 12)
    oval('顶饰',0,0,1.816,.079,.079,.084,gilt,10,5)
    for s in (-1, 1):
        x = .374*s
        arc('弯臂', s*.204, 0, 1.548, .17, .153, 0, pi, .026, metal, 12)
        brace = [(s*u, 0, h) for u,h in [(.035,1.566), (.041,1.529), (.061,1.495),
                                       (.102,1.497), (.124,1.523), (.119,1.551), (.093,1.559)]]
        rope('卷草', brace, (0,1,0), .018, metal)
        oval('吊环扣', x, 0, 1.541, .042, .042, .042, gilt, 8, 4)
        with frame(x, 0):
            pole('灯颈',0,0,1.472,1.55,.024,metal,8)
            lathe('青铜罩', 0, 0, [(1.377,.169), (1.406,.176), (1.471,.069),
                                  (1.505,.063)], '256772', 8, False)
            lathe('灯罩雪', 0, 0, [(1.426,.158), (1.501,.078)], snow(), 8, False)
            pole('帽沿', 0, 0, 1.369, 1.396, .177, metal, 8)
            lathe('六棱灯罩', 0, 0, [(1.128,.089), (1.371,.138)], glass, 6, False)
            for i in range(6):
                with frame(turn=i*pi/3):
                    rod('护栏', (.091,0,1.113), (.139,0,1.38), .011, metal, 5)
            lathe('灯盏', 0, 0, [(1.057,.027), (1.101,.102), (1.127,.113)], metal, 8)
            pole('包边',0,0,1.122,1.14,.112,gilt,8)
            oval('坠珠',0,0,1.05,.033,.033,.041,gilt,8,4)


def wisteria(x, y, length, seed):
    """由深到浅的下垂花序，末端散开，沿细梗螺旋分布。"""
    offset = .071*cos(seed*2.71)
    z = 2.031
    rod('花梗', (x,y,z), (x+offset,y,z-length), .011, leafy[0], 5)
    for j in range(13):
        t = j/12
        angle = j*2.398 + seed
        h = z-length*t
        r = .072-.038*t
        hue = ('8551a1', 'a16bc0', 'bb89da', 'd4a7ed')[j//4]
        with frame(x+t*offset,y,h,turn=angle, ry=.606):
            oval('紫藤花瓣', .54*r, 0, 0, 1.061*r, .728*r, .802*r, hue, 6, 3)


def pergola():
    # 廊架两侧对称，四根立柱之间留出供通行的净空。
    for s in [-1, 1]:
        for t in [-1, 1]:
            x, y = .911*s, .613*t
            box('石础', x, y, .133, .154, .154, .266, 'baa78c', .014)
            box('础顶', x, y, .283, .176, .176, .061, 'e5bf8e', .011)
            box('立柱', x, y, 1.066, .123, .123, 1.531, oak, .012)
            box('托木', x, y, 1.791, .186, .174, .091, walnut, .009)
            with frame(.742*s,y,1.649,ry=-s*.796):
                box('托檐斜撑', 0, 0, 0, .081, .086, .524, cedar, .007)
            with frame(x,.472*t,1.681,rx=t*.669):
                box('侧斜撑', 0, 0, 0, .082, .076, .529, cedar, .008)
            rod('梁钉', (x,y,1.864), (x,y+.083*t,1.864), .022, bronze)
            tuft(x+.045*s,y+.047*t,.008,.153,8+s+t,s*t<0)
            if s*t < 0:
                path = []
                for k in range(21):
                    a = k*.723
                    point = (x+.091*cos(a),y+.089*sin(a),.21+k*.089)
                    path.append(point)
                    if k%3 == 0:
                        for p in [-1, 1]:
                            leaf(*point, .149, leafy[1+k%3], a+p*.481, .687)
                rope('绕柱紫藤', path, (0,1,0), .026, bronze, 5)
        plate('额枋', [(-1.118,1.929), (1.118,1.929), (1.106,1.872),
                    (1.03,1.797), (-1.03,1.797), (-1.106,1.872)], .614*s, .134, oak, .013)
    rng = Random(817)
    for k in range(-5,6):
        x = k*.207
        with frame(x, 0, turn=pi/2):
            plate('花格椽', [(-.835,2.004), (.835,2.004), (.785,1.916),
                          (-.785,1.916)], 0, .086, cedar, .008)
        for j in range(-2,3):
            if (k+j)%2 or (abs(k)<2 and j==0):
                continue
            y = .313*j + rng.uniform(-.054, .054)
            height = 2.032+.029*cos(3.23*k+j)
            oval('叶团', x, y, height, .224, .181, .098, leafy[1], 7, 3)
            for i in range(5):
                a = i*2.4+.713*k
                leaf(x+.028*cos(a), y+.028*sin(a), height+.063, rng.uniform(.193,.256),
                     leafy[1+(k+i)%3], a, rng.uniform(-.24,.17), .351)
            oval('叶上雪', x, y, height+.082, .184, .139, .049, snow(), 7, 3)
    blooms = [(-.92,-.725,.572), (-.692,-.741,.382), (-.257,-.692,.491), (.03,-.681,.306),
              (.662,-.762,.572), (1.022,-.747,.417), (1.107,-.124,.432), (.793,.721,.621),
              (.213,.684,.483), (-.428,.706,.312), (-.818,.716,.477), (-1.116,.098,.536)]
    rope('牵藤', [(x,y,2.031) for x,y,_ in blooms], (0,0,1), .022, leafy[0], 5, True)
    for i, (x, y, length) in enumerate(blooms):
        wisteria(x,y,length,i)


def sunshade():
    pole('伞座',0,0,.007,.106,.189,iron,16)
    lathe('箍座', 0, 0, [(.099,.137),(.117,.137),(.127,.071),(.183,.058)], cedar, 14)
    pole('伞杆',0,0,.149,1.47,.038,oak,10)
    for h in [.466,.511,.556,.976]:
        pole('防滑绳',0,0,h,h+.033,.048,honey,10)
    lathe('撑骨环',0,0,[(.989,.057),(1.03,.078),(1.078,.077)],bronze,10)
    top = [(0,1.462), (.172,1.451), (.373,1.402), (.576,1.332),
           (.761,1.239), (.922,1.119)]
    half = pi/10
    for i in range(10):
        with frame(turn=i*tau/10):
            tint = 'd54d39' if i%2 else china

            def panel(u, v):
                angle = u*half
                r, height = top[round(v)]
                r = max(.031,r)
                lift = .017*r*(1-u*u)
                return (r*cos(angle), r*sin(angle), height+lift)

            def fringe(u, v):
                x,y,z = panel(u,5)
                r = 1-.029*v*v
                return (x*r, y*r, z-v*(.067+.102*(1-u*u)))

            canvas('弧面伞布', 2, 5, panel, tint, 5, 6)
            canvas('波浪垂边', 2, 1, fringe, tint, 2, 6)
            rope('滚边', [fringe(j/3, 1) for j in range(-3,4)], (1,0,0), .009, 'f5c988', 5)
            with frame(turn=half):
                rope('伞骨', [(r,0,h-.015) for r,h in top], (0,1,0), .012, honey, 5)
                rod('撑骨', (0,0,1.055), (.578,0,1.321), .012, cedar, 5)
    pole('铜帽',0,0,1.448,1.493,.086,bronze,12)
    oval('伞珠',0,0,1.531,.062,.062,.064,brass,10,5)


def chair():
    # 两副木框相互错开，帆布从膝下的横杆绕至椅背，在坐面处自然下垂。
    for side in [-1, 1]:
        for x, y1, z1, y2, z2, tint in [
            (.316,-.395,.029,.416,1.026,cedar),
            (.378,.373,.029,-.396,.342,oak),
            (.378,.337,.044,.112,.659,cedar),
        ]:
            run, rise = y2-y1, z2-z1
            with frame(side*x,(y1+y2)/2,(z1+z2)/2, rx=atan2(rise,run)):
                box('折叠椅架',0,0,0,.059,(run*run+rise*rise)**.5+.024,.059,tint,.011)
        for y,z in [(-.204,.264), (.112,.659), (.337,.044)]:
            rod('折叠轴', (side*.288,y,z), (side*.418,y,z), .019,bronze)
            rod('铜铆钉', (side*.401,y,z), (side*.421,y,z), .031,brass,10)
    for y,z,span in [(-.394,.348,.413),(.416,1.023,.359),(-.386,.042,.339),(.337,.043,.396)]:
        rod('横梁', (-span,y,z), (span,y,z), .041, oak, 10)
        for s in [-1,1]:
            rod('轴头', (s*span,y,z), (s*(span+.012),y,z), .026,brass,8)
    curve = [(-.394+.046*cos(a),.348+.046*sin(a)) for a in (-1.03,-1.59,-2.15,-2.71,-3.27,-3.83,-4.39)]
    curve.extend([(-.306,.359), (-.199,.332), (-.114,.327), (-.052,.343),
                  (.021,.399), (.108,.519), (.231,.738)])
    curve.extend([(.416+.046*cos(a),1.023+.046*sin(a)) for a in (2.711,2.18,1.65,1.12,.59,.06,-.47)])
    width = .569

    def sling(x, v):
        index = round(v)
        y,z = curve[index]
        return (x,y,z-.036*(1-(2*x/width)**2)*max(0,1-abs(index-9)/4))

    cloth = canvas('间色帆布',width,len(curve)-1,sling,'438a9b',len(curve)-1,7)
    cloth.data.materials.append(material('yard.米白帆布', china))
    for face in cloth.data.polygons:
        face.material_index = face.index%7%2


globals()[ASSET_KIND.removeprefix('yard_')]()
