"""雨线、雪花与海雪共享的相机朝向面片。湿度和亮度由游戏时钟驱动。"""

from calendar_kit import part

part("天气粒子", [(-1,0,-1),(1,0,-1),(1,0,1),(-1,0,1)], [(0,1,2,3)], "ffffff", smooth=False)
