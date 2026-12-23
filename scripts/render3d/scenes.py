"""The course's 3D images, one function each.

    pip install bpy            (Python 3.13)
    python scripts/render3d/scenes.py <name|all> [width] [samples] [folder]
    python scripts/render3d/scenes.py <name> 1200 24 public/3d frames     (pictures the reader can move)

Each function builds one scene and returns (camera position, point to look at, lens, scene size, markers, floor height).
Shapes are simplified for teaching. The words for each marker live in src/components/kit/scenes.ts."""
import math, os, random, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from ideas import IDEAS, IDEA_MOVES
from lib import ball, box, grid, many, render, rod, slab, tube


def package(cx, cy, z, s=1., towers=3, lid=False):
    """A small AI chip package: board, silicon sheet, processor and memory towers."""
    slab(cx, cy, 6 * s, 5.2 * s, z, .22 * s, 'board'); slab(cx, cy, 5.1 * s, 3.9 * s, z + .22 * s, .1 * s, 'interposer'); t = z + .32 * s
    slab(cx, cy, 2.5 * s, 3.3 * s, t, .34 * s, 'silicon')
    for k in (-1, 1): grid(cx - 1.15 * s, cx + 1.15 * s, cy + (.12 if k > 0 else -1.55) * s, cy + (1.55 if k > 0 else -.12) * s, t + .34 * s, 8, 5, 'compute', .03 * s)
    for sx in (-1, 1):
        for j in range(towers): slab(cx + sx * 1.92 * s, cy + (j - (towers - 1) / 2) * 1.14 * s, 1.05 * s, 1.0 * s, t, .34 * s, 'memory')


def fins(x0, x1, y0, y1, z0, z1, n, m='steel', t=.35):
    p = (x1 - x0) / n
    many([(x0 + i * p, x0 + (i + t) * p, y0, y1, z0, z1) for i in range(n)], m)


def computer():
    """The parts of a desktop computer, laid out on the main board."""
    slab(0, 0, 24, 19, 0, .3, 'board', .1)
    many([(x, x + random.uniform(.8, 4), y, y + .05, .3, .32) for x, y in ((random.uniform(-11.5, 7), random.uniform(-9, 9)) for _ in range(150))], 'copper')
    slab(-3.5, 3.6, 5.2, 5.2, .3, .35, 'steel'); slab(-3.5, 3.6, 4.4, 4.4, .65, .16, 'board'); slab(-3.5, 3.6, 3.7, 3.7, .81, .32, 'steel', .2); slab(-3.5, 3.6, 2.6, 2.6, 1.13, .03, 'dark')
    for i in range(4):
        x = 2.1 + i * 1.15; slab(x, 3.6, .5, 9.4, .3, .45, 'black')
        if i % 2: box(x - .1, x + .1, -.9, 8.1, .6, 3.6, 'board'); [box(x - .28, x + .28, -.6 + k * 1.07, .3 + k * 1.07, 1.2, 2.9, 'black') for k in range(8)]; many([(x - .12, x + .12, -.8 + k * .3, -.65 + k * .3, .62, .85) for k in range(29)], 'gold')
    for i in range(7): slab(-9.4, .2 + i * 1.15, 1.0, .95, .3, 1.0, 'dark')
    for i in range(7): rod((-7.6, .2 + i * 1.15, .3), (-7.6, .2 + i * 1.15, 1.3), .4, 'solder')
    # the graphics card, standing in its slot
    slab(-1.5, -4.2, 15, .6, .3, .55, 'black'); box(-10.2, 9.6, -4.3, -4.1, .8, 6.2, 'board'); box(-9.4, 9.4, -6.1, -4.35, 1.2, 6.3, 'dark', .25); fins(-9.1, 9.1, -6.0, -4.5, 6.2, 6.42, 70)
    for x in (-5.4, 0, 5.4):
        o = rod((x, -6.32, 3.75), (x, -6.08, 3.75), 2.25, 'black'); rod((x, -6.42, 3.75), (x, -6.3, 3.75), .7, 'steel')
        for k in range(9): a = k * 2 * math.pi / 9; rod((x + .6 * math.cos(a), -6.4, 3.75 + .6 * math.sin(a)), (x + 2.05 * math.cos(a + .35), -6.38, 3.75 + 2.05 * math.sin(a + .35)), .17, 'steel')
    box(-10.4, -10.15, -6.2, -3.6, .5, 6.6, 'steel')
    slab(3.4, -8, 7.4, 2.0, .32, .16, 'board'); [slab(x, -8, 1.7, 1.5, .48, .16, 'black') for x in (1.3, 3.4, 5.5)]
    return (-15, -29, 34), (0, -.3, 1.2), 51, 25, dict(cpu=(-3.5, 3.6, 1.2), ram=(5.55, 2, 3.6), gpu=(0, -5.2, 6.4), ssd=(3.4, -8, .66), board=(-5.5, -8, .32), power=(-9.4, 4, 1.3)), 0


def transistors():
    """Three generations of transistor: flat, fin and stacked sheets."""
    for k, X in enumerate((-9, 0, 9)):
        box(X - 3.6, X + 3.6, -3.6, 3.6, 0, 1.3, 'siliconcut', .06)
        if k == 0:
            box(X - 3.6, X - 1.3, -3.6, 3.6, 1.3, 1.65, 'oxide'); box(X + 1.3, X + 3.6, -3.6, 3.6, 1.3, 1.65, 'oxide')
            box(X - 1.3, X + 1.3, -3.6, 3.6, 1.2, 1.66, 'cache', .02); box(X - 2.6, X + 2.6, -.75, .75, 1.72, 3.5, 'logic', .08); box(X - 1.4, X + 1.4, -.78, .78, 1.66, 1.74, 'paper', 0)
        elif k == 1:
            box(X - 3.6, X + 3.6, -3.6, 3.6, 1.3, 1.65, 'oxide')
            for x in (-1.6, 0, 1.6): box(X + x - .3, X + x + .3, -3.6, 3.6, 1.3, 3.9, 'cache', .06); box(X + x - .37, X + x + .37, -.78, .78, 1.6, 3.98, 'paper', .06)
            box(X - 2.7, X + 2.7, -.75, .75, 1.65, 4.6, 'logic', .08)
        else:
            box(X - 3.6, X + 3.6, -3.6, 3.6, 1.3, 1.65, 'oxide')
            for z in (1.95, 2.85, 3.75): box(X - 1.5, X + 1.5, -2.6, 2.6, z, z + .36, 'cache', .08); box(X - 1.57, X + 1.57, -.78, .78, z - .07, z + .43, 'paper', .08)
            for s in (-1, 1): box(X - 1.6, X + 1.6, *sorted((s * 2.5, s * 3.5)), 1.65, 4.3, 'plum', .1)
            box(X - 2.7, X + 2.7, -.75, .75, 1.65, 4.75, 'logic', .08)
    return (-11, -34, 21), (0, .2, 1.9), 53, 24, dict(gate1=(-9, -.75, 3), channel1=(-9, -2.6, 1.66), fin=(-1.6, -2.6, 3.9), gate2=(1.4, -.75, 4.5), sheets=(9, -2.62, 3.05), gate3=(9.8, -.75, 4.6)), 0


def server():
    """An eight-GPU board with its switch chips."""
    slab(0, -.2, 30, 24.6, 0, .35, 'board', .1)
    for i in range(8):
        x, y = -10.8 + (i % 4) * 7.2, (5.2 if i < 4 else -5.2) + .7
        slab(x, y, 6.2, 8.2, .7, .25, 'board'); [rod((x + a * 2.7, y + b * 3.7, .35), (x + a * 2.7, y + b * 3.7, 1), .2, 'solder') for a in (-1, 1) for b in (-1, 1)]
        if i == 4: package(x, y, .95, .95)
        else: slab(x, y, 5.6, 7.4, .95, .5, 'steel'); fins(x - 2.75, x + 2.75, y - 3.6, y + 3.6, 1.45, 5.2, 24)
    for i in range(4):
        x = -9 + i * 6; slab(x, -10.6, 3.2, 2.6, .35, .3, 'board'); slab(x, -10.6, 2.5, 2.0, .65, .5, 'plum', .1); fins(x - 1.25, x + 1.25, -11.6, -9.6, 1.15, 1.7, 12, 'plum')
    for x in np.arange(-13, 13.1, 3.7): slab(x, 11.2, 2.6, .8, .35, .8, 'black')
    return (-19, -40, 35), (0, -.9, 1.4), 49, 31, dict(bare=(-10.8, -4.5, 1.7), sink=(3.6, -4.5, 5.2), switch=(-3, -10.6, 1.75), board=(6.2, -11.6, .36)), 0


def rack(t=1):
    """A rack that works as one big GPU, with one compute tray pulled out."""
    W, D, H, u = 6, 10, 16.9, .44
    for x in (-W / 2 - .3, W / 2 + .3):
        for y in (-D / 2, D / 2): slab(x, y, .4, .4, 0, H, 'dark')
    slab(0, 0, W + 1, D + .4, H, .3, 'dark'); slab(0, 0, W + 1, D + .4, -.1, .3, 'dark'); box(W / 2 + .45, W / 2 + .5, -D / 2, D / 2, 0, H, 'dark'); box(-W / 2, W / 2, D / 2 - .1, D / 2, .3, H, 'black')
    def tray(z, m, pull=0, k=0):
        box(-W / 2, W / 2, -D / 2 - pull, D / 2 - 1.6 - pull, z, z + u - .06, 'steel' if m != 'plum' else 'plum', .03); y = -D / 2 - pull
        if m == 'compute': many([(-2.8 + i * .72, -2.25 + i * .72, y - .05, y, z + .06, z + .32) for i in range(4)] , 'black'); many([(.3 + i * .16, .4 + i * .16, y - .04, y, z + .08, z + .3) for i in range(14)], 'black'); [ball(2.75, y - .03, z + .2, .05, 'light')]
        elif m == 'plum': many([(-2.7 + i * .3, -2.52 + i * .3, y - .05, y, z + .08, z + .3) for i in range(18)], 'black')
        else: many([(-2.8 + i * .95, -1.95 + i * .95, y - .05, y, z + .05, z + .33) for i in range(6)], 'black')
    z = .7
    for _ in range(4): tray(z, 'power'); z += u
    z += .1
    for _ in range(8): tray(z, 'compute'); z += u
    lo = z
    for _ in range(9): tray(z, 'plum'); z += u
    hi = z
    for i in range(10):
        if i == 3:
            p = 5.2 * t; tray(z, 'compute', p); y0 = -D / 2 - p; t = z + u - .06; box(-2.9, 2.9, y0 + .2, y0 + 5.0, t, t + .02, 'board', 0)
            for x in (-1.5, 1.5): slab(x, y0 + 1.0, 1.0, 1.0, t, .16, 'cache'); [slab(x + a, y0 + 2.9, 1.0, 1.5, t, .16, 'compute') for a in (-.62, .62)]
            for x in (-1.5, 1.5): tube([(x - .3, y0 + 4.9, t + .1), (x - .3, y0 + 3.9, t + .25), (x - .3, y0 + 1.0, t + .25)], .07, 'water'); tube([(x + .3, y0 + 4.9, t + .1), (x + .3, y0 + 3.9, t + .25), (x + .3, y0 + 1.0, t + .25)], .07, 'warm')
            pt = (z, y0)
        else: tray(z, 'compute')
        z += u
    top = z
    for _ in range(4): tray(z + .1, 'power'); z += u
    rod((-W / 2 - .75, -D / 2 + .4, .4), (-W / 2 - .75, -D / 2 + .4, H - .4), .16, 'water'); rod((-W / 2 - .75, -D / 2 + 1, .4), (-W / 2 - .75, -D / 2 + 1, H - .4), .16, 'warm')
    return (-19, -33, 20), (0, -2.2, 7.9), 50, 22, dict(tray=(.9, pt[1] + 2.9, pt[0] + .55), compute=(1.4, -D / 2, lo - 1.5), switch=(1.4, -D / 2, (lo + hi) / 2), power=(1.4, -D / 2, 1.4), pipes=(-W / 2 - .75, -D / 2 + .3, 6)), 0


def hall():
    """A row-by-row view of a datacenter hall."""
    slab(0, 0, 46, 34, -.4, .4, 'paper')
    def cab(x, y, m, lights=True):
        slab(x, y, 1.7, 3, 0, 5.4, m, .05)
        many([(x - .75, x + .75, y - 1.54, y - 1.5, .3 + k * .3, .52 + k * .3) for k in range(16)], 'black')
        if lights: many([(x + .5, x + .6, y - 1.57, y - 1.53, .38 + k * .3, .44 + k * .3) for k in range(0, 16)], 'light' if m == 'plum' else 'wire')
    for r, y in enumerate((-9, -1, 7)):
        for i in range(16):
            x = -17 + i * 1.85
            cab(x, y, 'plum' if i in (7, 8) else 'dark')
        box(-18, 11.9, y - .9, y - .3, 6.3, 6.5, 'steel'); [tube([(-17 + i * 1.85, y - .6, 5.4), (-17 + i * 1.85, y - .6, 6.55), (-3.2, y - .6, 6.55 + .02 * i)], .06, 'wire') for i in range(0, 16)]
        box(-18, 11.9, y + .5, y + .75, 6.15, 6.4, 'water', .1); box(-18, 11.9, y + .95, y + 1.2, 6.15, 6.4, 'warm', .1)
    box(-3.5, -2.9, -11, 12, 6.8, 7, 'steel'); [tube([(-3.35 + k * .1, -10, 7.05), (-3.35 + k * .1, 12, 7.05)], .05, 'wire') for k in range(5)]
    for i in range(4): slab(16.5, -10.5 + i * 6.2, 3.4, 4.6, 0, 4, 'steel', .1); rod((16.5, -10.5 + i * 6.2, 4), (16.5, -10.5 + i * 6.2, 4.3), 1.3, 'dark')
    tube([(11.9, -8.4, 6.27), (14, -8.4, 6.27), (14, 9, 6.27)], .16, 'water'); tube([(11.9, -7.9, 6.27), (13.4, -7.9, 6.27), (13.4, 9, 6.27)], .16, 'warm')
    return (-32, -46, 38), (-.5, -1, 1.6), 53, 42, dict(rack=(-11.5, -10.5, 3.6), net=(-3.2, -10.5, 3.6), cable=(-9, -9.6, 6.6), pipe=(6, -8, 6.4), cool=(16.5, -10.5, 4.2)), -.4


def coldplate():
    """A water-cooled chip, cut open to show the channels."""
    C = -3.2
    box(-9, 9, C, 8, 0, .7, 'board', .06); many([(-8.95, 8.95, C - .02, C + .02, .05, .65)], 'boardcut'); [ball(x, C + .3, -.28, .3, 'solder') for x in np.arange(-8.5, 8.6, .85)]
    box(-6.4, 6.4, C, 6, .7, 1.05, 'interposer'); box(-3, 3, C, 4.8, 1.05, 2.0, 'silicon'); many([(-2.98, 2.98, C - .02, C + .02, 1.07, 1.3)], 'light')
    for s in (-1, 1):
        for y0, y1 in ((C, -.6), (-.3, 2.4), (2.7, 5.4)): box(*sorted((s * 3.3, s * 6)), y0, y1, 1.05, 2.0, 'memory')
    box(-6.4, 6.4, C, 6, 2.0, 2.16, 'blank', .02)
    box(-8, 8, C, 7, 2.16, 2.8, 'copper', .03); fins(-7, 7, C, 6.2, 2.8, 4.3, 46, 'copper', .45)
    many([(-7, 7, C + .03, 6.2, 2.8, 4.05)], 'water'); box(-8, -7, C, 7, 2.8, 4.4, 'copper', .03); box(7, 8, C, 7, 2.8, 4.4, 'copper', .03); box(-8, 8, C, 7, 4.4, 5.1, 'steel', .1); box(-8, 8, 6.2, 7, 2.8, 4.4, 'copper', .03)
    tube([(-5, 3, 5), (-5, 3, 7.4), (-6.2, 4.4, 8.6), (-9.5, 8, 9)], .75, 'water', True); tube([(5, 3, 5), (5, 3, 7.4), (6.2, 4.4, 8.6), (9.5, 8, 9)], .75, 'warm', True)
    for x in (-5, 5): rod((x, 3, 5), (x, 3, 5.7), 1.0, 'steel')
    return (-9, -31, 15), (0, 0, 3.6), 50, 20, dict(chip=(0, C, 1.2), paste=(4.2, C, 2.08), plate=(-7.5, C, 2.5), channels=(-1, C, 3.6), cold=(-5, 2.4, 6.6), hot=(5, 2.4, 6.6)), -.58


def mi300x(t=1):
    """A GPU built from stacked pieces. t = 0 is closed, t = 1 is pulled apart."""
    at = lambda shut, wide: shut + (wide - shut) * t
    slab(0, 0, 22, 19, 0, .6, 'board', .1); [ball(x, y, -.25, .3, 'solder') for x in np.arange(-10.5, 10.6, 1) for y in (-9, -8)]
    zs, zi, zx, zh = at(.6, 1.3), at(.95, 2.6), at(1.6, 5.6), at(.95, 2.3); slab(0, 0, 19, 16.5, zs, .35, 'interposer')
    for i in range(4):
        x, y = (-1, 1)[i % 2] * 3.05, (-1, 1)[i // 2] * 3.75
        slab(x, y, 5.9, 7.3, zi, .6, 'cache'); grid(x - 2.7, x + 2.7, y - 3.4, y + 3.4, zi + .6, 8, 10, 'cache', .04)
        for k in (-1, 1):
            slab(x, y + k * 1.75, 5.3, 3.2, zx, .6, 'compute'); grid(x - 2.5, x + 2.5, y + k * 1.75 - 1.45, y + k * 1.75 + 1.45, zx + .6, 10, 4, 'computecut', .05)
            if t > .05: [rod((x + a, y + k * 1.75 - 1.3, zi + .6), (x + a, y + k * 1.75 - 1.3, zx), .035, 'copper') for a in (-2.4, 2.4)]
    for s in (-1, 1):
        for j in range(4):
            y = -5.85 + j * 3.9; slab(s * 7.85, y, 2.8, 3.5, zh, .25, 'memorybase'); [slab(s * 7.85, y, 2.7, 3.4, zh + .3 + l * .14, .1, 'memory', .02) for l in range(12)]
    return (-19, -31, 25), (0, -.2, 2.6), 50, 25, dict(xcd=(3, -5.5, zx + .65), iod=(-5.6, -7.35, zi + .35), link=(-.65, -6.8, (zi + zx) / 2 + .3), hbm=(-7.85, -1.95, zh + 1.8), sheet=(8.9, -7.9, zs + .35), board=(4, -9.0, .62)), -.55


def wafer():
    """One wafer-sized chip beside a normal GPU die and a coin."""
    rod((0, 0, 0), (0, 0, .12), 15, 'silicon'); box(-10.75, 10.75, -10.75, 10.75, .12, .3, 'compute', .06)
    grid(-10.6, 10.6, -10.6, 10.6, .3, 12, 7, 'computecut', .04, .06); many([(-10.6 + i * .3533, -10.58 + i * .3533, -10.6, 10.6, .34, .345) for i in range(60)], 'compute')
    x, y = 19.5, -6; slab(x, y, 2.55, 3.2, 0, .15, 'silicon', .02); [grid(x - 1.2, x + 1.2, y + a, y + a + 1.35, .15, 6, 3, 'computecut', .03) for a in (-1.45, .1)]
    rod((19.5, -11.5, 0), (19.5, -11.5, .2), 1.21, 'gold'); rod((19.5, -11.5, .2), (19.5, -11.5, .22), 1.0, 'wire')
    return (-15, -39, 32), (4.6, -1.2, 0), 44, 34, dict(wse=(-3, -3, .35), piece=(6.2, -9.1, .35), edge=(-12.9, 5.5, .13), gpu=(19.5, -6, .2), coin=(19.5, -11.5, .25)), 0


def soc():
    """A laptop chip with every engine sharing one memory."""
    slab(0, 0, 20, 14, 0, .7, 'board', .1); [ball(x, -6.4, -.28, .3, 'solder') for x in np.arange(-9.4, 9.5, .85)]
    slab(-2.5, 0, 11.5, 11.5, .7, .7, 'silicon'); z = 1.4
    def block(x0, x1, y0, y1, m, nx, ny, h=.28): box(x0, x1, y0, y1, z, z + .08, 'dark', .02); grid(x0 + .1, x1 - .1, y0 + .1, y1 - .1, z + .08, nx, ny, m, h)
    block(-7.9, -3.6, 1.2, 5.4, 'cache', 4, 2); block(-7.9, -3.6, -1.3, .9, 'cache', 4, 1, .2); block(-3.3, 2.9, -.9, 5.4, 'compute', 5, 4); block(-7.9, -3.6, -5.4, -1.6, 'plum', 8, 4); block(-3.3, 1.0, -5.4, -1.2, 'silicon', 5, 4, .15); block(1.3, 2.9, -5.4, -1.2, 'sage', 1, 9, .2)
    for y in (3.3, -3.3): slab(6.9, y, 5.0, 5.6, .7, .3, 'memorybase'); [slab(6.9, y, 4.7, 5.3, 1.05 + k * .3, .24, 'memory') for k in range(4)]
    many([(3.25, 4.4, -5.2 + i * .33, -5.1 + i * .33, .7, .78) for i in range(32)], 'copper')
    return (-12, -26, 20), (0, -.2, .9), 46, 20, dict(cpu=(-5.8, 3.4, 1.8), gpu=(-.2, 2.4, 1.8), npu=(-5.8, -3.5, 1.8), cache=(-1.2, -3.3, 1.65), port=(2.1, -3.3, 1.7), memory=(6.9, -3.3, 2.3)), -.56


def dram():
    """A few cells of ordinary memory: one tiny bucket and one switch for each bit."""
    P, n, m_ = 2.6, 5, 4; box(-7.6, 7.6, -5.8, 5.8, -.8, 0, 'siliconcut', .06)
    X = [(i - (n - 1) / 2) * P for i in range(n)]; Y = [(j - (m_ - 1) / 2) * P for j in range(m_)]
    for j, y in enumerate(Y): rod((-7.4, y, .95), (7.4, y, .95), .3, 'light' if j == 1 else 'logic')
    for x in X: rod((x + .75, -5.7, .3), (x + .75, 5.7, .3), .2, 'cache')
    for i, x in enumerate(X):
        for j, y in enumerate(Y):
            rod((x, y, 0), (x, y, 2.1), .42, 'silicon'); on = (i * 3 + j * 5 + i * j) % 2; h = 5.2
            rod((x, y, 2.1), (x, y, 2.1 + h), .82, 'glass'); rod((x, y, 2.12), (x, y, 2.12 + (h * .93 if on else .25)), .7, 'water'); rod((x, y, 2.1 + h), (x, y, 2.2 + h), .86, 'steel')
    many([(-7.4, 7.4, -7.6, -6.1, -.8, .6)], 'plum'); [slab(x + .75, -6.85, 1.3, 1.1, .6, .2, 'cache') for x in X]
    return (-14, -27, 15.5), (0, -.8, 2.9), 47, 20, dict(cap=(X[1], Y[0] - .8, 5.2), empty=(X[2], Y[0] - .8, 5.2) if (2 * 3) % 2 == 0 else (X[0], Y[0] - .8, 5.2), switch=(X[3], Y[0] - .42, 1.6), word=(-7.2, Y[1], 1.25), bit=(X[4] + .75, -5.4, .5), sense=(X[2] + .75, -7.4, .8)), -.8


def crossbar():
    """Weights stored in a grid of wires, so that currents do the sums."""
    n, P = 6, 2.2; c = [(i - (n - 1) / 2) * P for i in range(n)]
    box(-9.2, 8, -8, 8, -.5, 0, 'siliconcut', .06)
    for v in c: rod((v, -7.2, .55), (v, 6.8, .55), .32, 'cache'); rod((-7.6, v, 3.3), (6.8, v, 3.3), .32, 'logic')
    for i, x in enumerate(c):
        for j, y in enumerate(c):
            g = ((i * 37 + j * 61 + 11) % 10) / 10; rod((x, y, .8), (x, y, 1.0), .52, 'steel'); rod((x, y, 1.0), (x, y, 2.85), .5, 'glass'); rod((x, y, 1.0), (x, y, 1.15 + 1.7 * g), .36, 'compute'); rod((x, y, 2.85), (x, y, 3.05), .52, 'steel')
    for v in c: slab(-8.2, v, 1.3, 1.3, 0, 3.7, 'sage', .1); slab(v, -7.3, 1.3, 1.1, 0, 1.1, 'plum', .1)
    return (-17, -25, 19), (-.4, -.4, 1.1), 48, 20, dict(input=(-8.2, c[2], 3.7), row=(-6.4, c[0], 3.62), cell=(c[2], c[0] - .4, 1.7), col=(c[4], -6.3, .85), adc=(c[3], -7.8, 1.0)), -.5


def photonic():
    """Light split, delayed and joined again on a chip."""
    box(-13, 13, -6, 6, -1, 0, 'siliconcut', .06); box(-13, 13, -6, 6, 0, .35, 'oxide', .03); z = .6
    def wave(y0, s): return [(x, y0 + s * d, z) for x, d in ((-13, 1.8), (-10.5, 1.8), (-9, 1.8), (-8, .3), (-7, .3), (-6, .3), (-5, 2.4), (-3.5, 2.4), (0, 2.4), (3.5, 2.4), (5, 2.4), (6, .3), (7, .3), (8, .3), (9, 1.8), (10.5, 1.8), (13, 1.8))]
    tube(wave(0, 1), .22, 'light', True); tube(wave(0, -1), .22, 'cache', True)
    box(-3.4, 3.4, 1.9, 2.9, 1.0, 1.25, 'gold', .05); [box(a, b, 2.9, 5.3, 1.0, 1.2, 'gold', .05) for a, b in ((-3.4, -2.4), (2.4, 3.4))]; [box(a - .8, a + .8, 4.2, 5.6, 1.0, 1.3, 'gold', .08) for a in (-2.9, 2.9)]
    for y in (1.8, -1.8): slab(12, y, 1.7, 1.5, .35, .8, 'plum', .1)
    rod((-17, 1.8, z), (-13, 1.8, z), .55, 'glass'); rod((-17, 1.8, z), (-13, 1.8, z), .16, 'light')
    return (-10, -23, 15), (-1.9, 0, .2), 33, 22, dict(fibre=(-15.2, 1.4, 1.0), split=(-7, 0, .85), heater=(0, 1.95, 1.27), arm=(0, -2.4, .82), join=(7, 0, .85), detect=(12, -1.8, 1.15)), -1


def optics():
    """A switch chip with its optical engines right beside it."""
    slab(0, 0, 24, 20, 0, .6, 'board', .1); slab(0, 0, 9, 9, .6, .8, 'silicon'); grid(-4.2, 4.2, -4.2, 4.2, 1.4, 10, 10, 'plum', .08)
    def engine(x, y, turn, i):
        w, d = (2.0, 2.6) if turn else (2.6, 2.0); slab(x, y, w, d, .6, .35, 'cache'); slab(x, y, w * .75, d * .75, .95, .3, 'silicon')
        dx, dy = (math.copysign(1, x), 0) if turn else (0, math.copysign(1, y))
        for k in np.linspace(-.7, .7, 5):
            a = (x + dx * .8 + (0 if turn else k), y + dy * .8 + (k if turn else 0), 1.05); s = 1 + .12 * i
            tube([a, (a[0] + dx * 1.6, a[1] + dy * 1.6, 1.3), (a[0] + dx * 4, a[1] + dy * 4, 2.0 * s), (a[0] + dx * 7, a[1] + dy * 7, .8)], .09, 'light' if k == 0 else 'wire', True)
        n = 9; many([((x - dx * (1 + .03)) - (1.6 if dx > 0 else -0) * abs(dx) + (0 if turn else -.8 + j * .2), (x - dx * 1.03) + (1.6 if dx < 0 else 0) * abs(dx) + (0 if turn else -.74 + j * .2), y - .8 + j * .2, y - .74 + j * .2, .6, .66) if turn else (x - .8 + j * .2, x - .74 + j * .2, *sorted((y - dy * 1.0, y - dy * 2.7)), .6, .66) for j in range(n)], 'copper')
    for i, a in enumerate((-3.2, 0, 3.2)): [engine(s * 7.4, a, True, i) for s in (-1, 1)]; [engine(a, s * 7.2, False, i) for s in (-1, 1)]
    return (-20, -31, 25), (0, -.3, .6), 46, 27, dict(chip=(0, 0, 1.5), engine=(-3.2, -7.2, 1.3), copper=(3.2, -5.3, .7), fibre=(-11.6, -3.2, 2.0), board=(10.8, -9, .6)), 0


def torus():
    """64 chips joined in a cube, where every line wraps around."""
    P = 4.2; c = [(i - 1.5) * P for i in range(4)]
    for x in c:
        for y in c:
            for z in c: slab(x, y, 1.7, 1.7, z + 8 - .3, .22, 'board'); slab(x, y, 1.0, 1.0, z + 8 - .08, .3, 'compute' if (x, y, z) != (c[0], c[0], c[3]) else 'light')
    for a in c:
        for b in c: rod((c[0], a, b + 8), (c[3], a, b + 8), .09, 'cache'); rod((a, c[0], b + 8), (a, c[3], b + 8), .09, 'plum'); rod((a, b, c[0] + 8), (a, b, c[3] + 8), .09, 'steel')
    e = c[3]
    for b in c: tube([(-e, -e, b + 8), (-e - 1.6, -e - .4, b + 8.3), (-e - 1.2, -e - 2.0, b + 8.7), (0, -e - 2.6, b + 8.9), (e + 1.2, -e - 2.0, b + 8.7), (e + 1.6, -e - .4, b + 8.3), (e, -e, b + 8)], .08, 'wire', True)
    return (-24, -36, 25), (0, -.6, 7.3), 45, 25, dict(chip=(c[0], c[0], c[3] + 8.2), x=(0, c[0], c[2] + 8), y=(c[3], 0, c[3] + 8), wrap=(0, -e - 2.35, c[0] + 8.85)), 0


def kvcache(t=.5):
    """The saved keys and values: one column of blocks for each token, one row for each layer."""
    n, layers, x0 = 4 + round(t * 10), 6, -9.4; box(x0 - .5, x0 + 14 * 1.35 + .3, -4.6, 4.6, -.35, 0, 'dark', .1)
    for i in range(14):
        for l in range(layers):
            x, y = x0 + i * 1.35, -4.1 + l * 1.4; new = i == n - 1
            if i < n: box(x, x + 1.05, y, y + 1.1, .02, 1.05, 'light' if new else 'logic', .06); box(x, x + 1.05, y, y + 1.1, 1.15, 2.18, 'light' if new else 'plum', .06)
            else: box(x, x + 1.05, y, y + 1.1, .01, .06, 'silicon', .01)
    X = lambda i: x0 + i * 1.35 + .5
    return (-13, -26, 19), (0, -.2, .6), 50, 22, dict(prompt=(X(2), .1, 2.2), new=(X(n - 1), -3.6, 2.2), key=(X(0), -4.1, .5), value=(X(3), -4.1, 1.65), layer=(X(0), 2.9, 2.2), free=(X(13), -3.6, .1)), -.35


def rounding(t=.5):
    """The same weights, stored exactly and then rounded to fewer and fewer levels."""
    bits = (16, 8, 4, 3, 2)[round(t * 4)]; nx, ny, H = 9, 6, 5.0; rnd = random.Random(8)
    v = [[min(.97, max(.03, rnd.gauss(.5, .2))) for _ in range(ny)] for _ in range(nx)]; q = (1 << bits) - 1
    for side, X in ((0, -11.5), (1, 1.5)):
        box(X - .4, X + nx * 1.1 + .3, -3.8, 3.4, -.3, 0, 'dark', .1)
        for m, pick in (('cache', 0), ('compute', 1)):
            if side == pick: many([(X + i * 1.1, X + i * 1.1 + .85, -3.4 + j * 1.1, -2.55 + j * 1.1, 0, .12 + H * (round(v[i][j] * q) / q if side else v[i][j])) for i in range(nx) for j in range(ny)], m)
        if side:
            box(X - .4, X + nx * 1.1 + .3, 3.4, 3.6, -.3, H + .5, 'paper', .04)
            if bits <= 4: many([(X - .3, X + nx * 1.1 + .2, 3.32, 3.41, .12 + H * k / q - .035, .12 + H * k / q + .035) for k in range(q + 1)], 'dark')
    return (-9, -28, 17), (0, -.2, 1.8), 42, 23, dict(exact=(-11.5 + 3.7, -3.4, .9), rounded=(1.5 + 3.7, -3.4, .9), levels=(9.7, 3.3, .12 + H * (1 if bits > 4 else round(q * .75) / q)), one=(1.5 + .4, -3.4, .9)), -.3


def systolic(t=.4):
    """A 4 by 4 grid of multiply-add cells. Weights stay, inputs move right, sums move down."""
    s, n, P, V = round(t * 10), 4, 3.0, ('cache', 'plum', 'sage'); pos = lambda r, c: ((c - 1.5) * P + 1.5, (1.5 - r) * P + .8)
    slab(1.5, .8, n * P + .3, n * P + .3, 0, .3, 'silicon', .1)
    for r in range(n):
        for c in range(n):
            x, y = pos(r, c); k = s - r - c; on = 0 <= k < 3
            slab(x, y, 2.3, 2.3, .3, .45, 'compute' if on else 'blank', .1); slab(x + .5, y + .5, .8, .8, .75, .3 + .22 * ((r * 5 + c * 3) % 6), 'logic', .05)
    for k in range(3):
        for r in range(n):
            c = s - r - k
            if -5 <= c < n: x, y = pos(r, c); ball(x - .55 - (.3 if c < 0 else 0), y + .35, 1.25, .48, V[k])
        for c in range(n):
            r = s - c - k
            if 0 <= r < 6: x, y = pos(r, c); h = .35 * (min(r, 3) + 1); box(x - .3, x + .5, y - .95, y - .35, .76 if r < 4 else 0, (.76 if r < 4 else 0) + h, V[k], .05)
    a, b, w = pos(1, 3), pos(3, 0), pos(0, 0)
    return (-13, -27, 24), (-1.2, -1.1, .3), 50, 23, dict(cell=(a[0] - .3, a[1] - .6, .8), weight=(w[0] + .5, w[1] + .5, 1.4), input=(pos(3, min(3, s - 5))[0] - .6 - (.3 if s < 5 else 0), pos(3, 0)[1] + .35, 1.7), sum=(pos(2, 1)[0] + .1, pos(2, 1)[1] - .8, 1.6), out=(b[0], b[1] - P * 1.2, .3)), 0


def matcube():
    """A matrix multiplication as a cube: every small block is one multiply-add."""
    n = 5; P = 1.5; o = -n * P / 2
    for i in range(n):
        for j in range(n):
            for k in range(n):
                x, y, z = o + j * P, o + k * P, 2.4 + i * P; lit = (j, i) == (1, 3); tile = j >= 3 and k <= 1 and i <= 1
                slab(x + P / 2, y + P / 2, 1.0, 1.0, z, 1.0, 'light' if lit else 'compute' if tile else 'blank', .08)
    X = o - 2.6
    for a in range(n):
        for b in range(n):
            box(X, X + .35, o + a * P + .1, o + a * P + 1.4, 2.2 + b * P + .05, 2.2 + b * P + 1.4, 'light' if b == 3 else 'cache', .05)
            slab(o + a * P + P / 2, o + b * P + P / 2, 1.3, 1.3, 0, .35, 'light' if a == 1 else 'sage', .05)
            box(o + a * P + .1, o + a * P + 1.4, -o + 1.9, -o + 2.25, 2.2 + b * P + .05, 2.2 + b * P + 1.4, 'light' if (a, b) == (1, 3) else 'logic', .05)
    return (-20, -27, 21), (-.6, .3, 4.6), 50, 23, dict(a=(X, -.3, 5.8), b=(2.6, o + .5, .36), c=(3.0, -o + 1.9, 9.2), one=(o + 2.2, o + .2, 7.4), tile=(o + 4.6 * P, o + .2, 3.6)), 0


def core():
    """One GPU core (an SM), with its working parts laid open."""
    slab(0, 0, 25, 17, 0, .6, 'silicon', .1); z = .6
    for i in range(4):
        X = -9 + i * 6; box(X - 2.8, X + 2.8, -3.6, 8, z, z + .12, 'dark', .03); a = z + .12
        box(X - 2.6, X + 2.6, 6.8, 7.8, a, a + .5, 'plum', .06); box(X - 2.6, X + 2.6, 4.5, 6.5, a, a + .15, 'logic', .03); grid(X - 2.55, X + 2.55, 4.55, 6.45, a + .15, 16, 5, 'logic', .28)
        grid(X - 2.6, X + .3, -1.2, 4.3, a, 4, 8, 'cache', .5); box(X + .6, X + 2.6, -1.1, 4.2, a, a + .3, 'compute', .05); grid(X + .65, X + 2.55, -1.05, 4.15, a + .3, 4, 10, 'compute', .5); grid(X - 2.6, X + 2.6, -3.4, -1.5, a, 8, 2, 'blank', .3)
    box(-11.8, 11.8, -7.8, -4.1, z, z + .3, 'memorybase', .05); grid(-11.7, 11.7, -7.7, -4.2, z + .3, 32, 5, 'memory', .4)
    return (-13, -29, 24), (.6, -.6, .6), 43, 25, dict(quarter=(-9, 7.3, 1.25), regs=(-3, 5.5, 1.2), lanes=(-10.2, 1.6, 1.3), tensor=(4.6, 1.6, 1.6), loads=(3, -2.4, 1.1), shared=(-3, -6, 1.35)), 0


def layers():
    """Token vectors rising through a stack of transformer layers."""
    n = 5; X = [(i - 2) * 3.6 for i in range(n)]; z = 2.9
    for x in X: slab(x, 0, 2.2, 2.2, 0, 1.0, 'sage', .08)
    for l in range(4):
        slab(0, 0, 19, 5.4, z, .55, 'cache', .1); slab(0, 0, 19, 5.4, z + 1.1, .9, 'compute', .1)
        if l == 0: za, zm = z, z + 1.1
        if l == 3: top = z + 2
        for x in X: rod((x, -2.75, z + .27), (x, -2.9, z + .27), .3, 'light' if x == X[-1] else 'paper')
        z += 3.0
    for x in X: rod((x, 0, .9), (x, 0, z + .1), .42, 'light' if x == X[-1] else 'logic'); 
    for i, h in enumerate((.5, .9, 2.9, .4, 1.2, .3)): box(X[-1] - 1.7 + i * .6, X[-1] - 1.25 + i * .6, -.3, .3, z + .1, z + .1 + h, 'plum', .04)
    return (-17, -36, 15), (0, -.3, 8.3), 43, 26, dict(tokens=(X[3], -1.1, .5), attn=(X[1], -2.7, za + .3), mlp=(X[2], -2.7, zm + .45), stream=(X[1], 0, top + .55), last=(X[-1], -.42, za + 2.4), out=(X[-1] - .3, -.3, z + 1.5)), 0


def sizes():
    """Three kinds of memory on an H100, each drawn as a cube with the right volume."""
    b = 11.6; k = b / 80000 ** (1 / 3); l2, sm = k * 50 ** (1 / 3), k * .25 ** (1 / 3)
    slab(4, 3, b, b, 0, b, 'memorybase', .1)
    n = 8; p = b / n; many([(4 - b / 2 + i * p + .06, 4 - b / 2 + (i + 1) * p - .06, 3 - b / 2 - .1, 3 - b / 2, j * p + .06, (j + 1) * p - .06) for i in range(n) for j in range(n)], 'memory'); many([(4 - b / 2 - .1, 4 - b / 2, 3 - b / 2 + i * p + .06, 3 - b / 2 + (i + 1) * p - .06, j * p + .06, (j + 1) * p - .06) for i in range(n) for j in range(n)], 'memory'); grid(4 - b / 2, 4 + b / 2, 3 - b / 2, 3 + b / 2, b, n, n, 'memory', .1, .08)
    slab(-4.6, -5.2, l2, l2, 0, l2, 'cache', .05); slab(-2.2, -7, sm, sm, 0, sm, 'light', .01)
    return (-16, -29, 15), (1, 0, 5.2), 41, 23, dict(hbm=(4, 3 - b / 2 - .1, 7.5), l2=(-4.6, -5.2, l2 + .9), sm=(-2.2, -7, sm + .8)), 0


def defects():
    """Two wafers with the same specks of dust: one cut into large chips, one into small ones."""
    rnd = random.Random(5); D = [(9.6 * math.sqrt(rnd.random()), rnd.random() * 2 * math.pi) for _ in range(15)]; D = [(a * math.cos(b), a * math.sin(b)) for a, b in D]; big = small = None
    for X, w, d in ((-12, 3.7, 4.6), (12, 1.85, 2.3)):
        rod((X, 0, 0), (X, 0, .3), 11.4, 'silicon'); good, bad = [], []
        for i in range(-8, 8):
            for j in range(-8, 8):
                x0, x1, y0, y1 = i * w, (i + 1) * w, j * d, (j + 1) * d
                if max(math.hypot(x, y) for x in (x0, x1) for y in (y0, y1)) > 11: continue
                hit = any(x0 <= x < x1 and y0 <= y < y1 for x, y in D); (bad if hit else good).append((X + x0 + .09, X + x1 - .09, y0 + .09, y1 - .09, .3, .5 if hit else .8))
        many(good, 'sage'); many(bad, 'dark'); [ball(X + x, y, .62, .24, 'hot') for x, y in D if math.hypot(x, y) < 11]
        g = min(good, key=lambda q: abs(q[0] - X + (5 if X > 0 else 1)) + abs(q[2] + (-2 if X > 0 else 5))); f = min(bad, key=lambda q: abs(q[0] - X - 2) + abs(q[2] + 3)); c = lambda q, z: ((q[0] + q[1]) / 2, (q[2] + q[3]) / 2, z)
        if X < 0: big = c(g, .8), c(f, .7)
        else: small = c(g, .8), c(f, .7)
    return (-8, -44, 38), (0, -.6, 0), 40, 40, dict(big=big[0], bigbad=big[1], small=small[0], smallbad=small[1]), 0


SCENES = [computer, transistors, server, rack, hall, coldplate, mi300x, wafer, soc, dram, crossbar, photonic, optics, torus,
          kvcache, rounding, systolic, matcube, core, layers, sizes, defects] + IDEAS
# Pictures the reader can move: (how, number of frames, frame shown first, degrees each way for a turn)
MOVES = dict(torus=('turn', 17, 8, 60), transistors=('turn', 13, 6, 42), matcube=('turn', 13, 6, 42), mi300x=('slide', 11, 10), rack=('slide', 9, 8),
             kvcache=('slide', 11, 5), rounding=('slide', 5, 2), systolic=('slide', 11, 4)) | IDEA_MOVES


def frames(s, out, width, samples):
    """Renders every frame of a movable picture into out/<name>/ and its marker positions into src/figures."""
    how, n, first, *deg = MOVES[s.__name__]; folder = f'{out}/{s.__name__}'; os.makedirs(folder, exist_ok=True); marks = []
    for i in range(n):
        lib.reset(); eye, look, lens, size, parts, floor = s(i / (n - 1)) if how == 'slide' else s()
        if how == 'turn':
            a = math.radians(deg[0] * (2 * i / (n - 1) - 1)); x, y = eye[0] - look[0], eye[1] - look[1]; eye = (look[0] + x * math.cos(a) - y * math.sin(a), look[1] + x * math.sin(a) + y * math.cos(a), eye[2])
        render(str(i), folder, eye, look, lens, size, parts, floor, width, samples, .95 if s.__name__ == 'rack' else .62)
        marks.append(lib.json.load(open(f'{folder}/{i}.json'))); os.remove(f'{folder}/{i}.json')
    lib.json.dump(marks, open(f'src/figures/{s.__name__}.frames.json', 'w')); print('done frames', s.__name__, flush=True)


if __name__ == '__main__':
    want = sys.argv[1]; width = int(sys.argv[2]) if len(sys.argv) > 2 else 1600; samples = int(sys.argv[3]) if len(sys.argv) > 3 else 32
    out = os.path.abspath(sys.argv[4] if len(sys.argv) > 4 else 'src/figures'); os.makedirs(out, exist_ok=True)
    for s in SCENES:
        if want != 'all' and s.__name__ not in want.split(','): continue
        if 'frames' in sys.argv: frames(s, out, width, samples); continue
        lib.reset(); eye, look, lens, size, parts, floor = s()
        render(s.__name__, out, eye, look, lens, size, parts, floor, width, samples, .95 if s.__name__ == 'rack' else .62)
        print('done', s.__name__, flush=True)
