"""沿用原雪山的岩层和水路，另做十二月至二月的冰瀑。"""

from math import sin
from pathlib import Path
from random import Random
from runpy import run_path

from calendar_kit import oval, rod

alpine = run_path(str(Path(__file__).with_name("harbor_alpine.py")), init_globals={"WINTER_RIDGE": True})
rng = Random(914)
for ledge in (2, 6, 10):
    x, y, z, width = alpine["flow"][ledge]
    for i in range(13):
        u = (i-6)/6
        east = x + u*width
        front = y - .27 + rng.uniform(-.085,.085)
        crest = z + .102*u*u
        length = min(crest, rng.uniform(.49,1.53))
        hue = ("95d1f3","c0e7ff","e4fbff")[i%3]
        oval("飞檐冰帽", (east,front+.051,crest), (.23,.289,.159), "f2fbff", n=7)
        rod("冰锥", (east,front-.134,crest), (east-.02,front-.35,crest-length), .166, hue,
            tip=.019, n=6, smooth=False)
        if i%2:
            rod("小冰凌", (east+.106,front-.177,crest), (east+.117,front-.31,crest-.58*length),
                .092, "f7fbff", .015, 5)
for i in range(14):
    oval("河口浮冰", (6+.169*(i-7), -3.44+.214*sin(i*3.8), .038),
         (.276,.282,.113), "d6f0ff", n=7)
