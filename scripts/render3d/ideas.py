"""3D pictures of ideas rather than objects: a loss valley, a map of words, a table worked on in tiles.

Same rules as scenes.py, which runs these too. A function with an argument t (0 to 1) is one the reader can step through."""
import math, random
import numpy as np
from lib import ball, box, grid, many, rod, slab, tube


def chip(x, y, z=0, w=3.4, d=3.0, m='compute'):
    """A small GPU: board, processor and two memory towers."""
    slab(x, y, w, d, z, .25, 'board', .06); slab(x, y, w * .42, d * .62, z + .25, .3, m, .05)
    for s in (-1, 1): slab(x + s * w * .34, y, w * .17, d * .62, z + .25, .3, 'memory', .04)


def by_colour(boxes):
    """Draws (material, box) pairs, one joined object for each material."""
    for m in sorted({m for m, _ in boxes}): many([b for n, b in boxes if n == m], m)


def landscape(t=.35):
    """The error of a network as a landscape. Training lets a ball roll to the lowest place."""
    g = lambda x, y: .4 + .042 * ((x - 2.5) ** 2 + 1.5 * (y + 1) ** 2) + 1.1 * math.exp(-((x + 4) ** 2 + (y + 3) ** 2) / 7) + .9 * math.sin(.55 * x) * math.cos(.5 * y)
    n, p = 30, .72; o = -n * p / 2; f = lambda x, y: 5 * (1 - math.exp(-g(x, y) / 5)); hs = [(i, j, f(o + (i + .5) * p, o + (j + .5) * p)) for i in range(n) for j in range(n)]; lo = min(h for *_, h in hs); B = []
    for i, j, h in hs: k = h - lo; B.append((('memory', 'sage', 'logic', 'compute')[min(3, int(k / 1.05))], (o + i * p, o + (i + .94) * p, o + j * p, o + (j + .94) * p, 0, .5 + k)))
    by_colour(B); x, y = -8.6, 6.4; path = [(x, y)]
    for _ in range(900):
        gx, gy = (f(x + .01, y) - f(x - .01, y)) / .02, (f(x, y + .01) - f(x, y - .01)) / .02; x, y = x - .15 * gx, y - .15 * gy; path.append((x, y))
    d = [0]
    for a, b in zip(path, path[1:]): d.append(d[-1] + math.dist(a, b))
    at = lambda s: path[min(range(len(d)), key=lambda i: abs(d[i] - s * d[-1]))]; up = lambda q, e: (*q, f(*q) - lo + .5 + e)
    for s in np.linspace(0, t, 1 + round(t * 24))[:-1]: ball(*up(at(s), .32), .16, 'dark')
    ball(*up(at(t), .75), .62, 'light'); e = at(1)
    return (-16, -27, 27), (0, -.9, .8), 41, 23, dict(start=up(path[0], 1.5), ball=up(at(t), 1.5), slope=up((-7.5, -8), .3), low=up((e[0] + .9, e[1] - 1.6), .3)), 0


WORDS = dict(animals=((-5, -3, 4.2), 'sage'), food=((5.2, -2.6, 7.4), 'logic'), places=((3.4, 4.6, 2.9), 'cache'), verbs=((-4.2, 4.6, 8.8), 'plum'))


def wordmap():
    """Tokens as points in space. Words used in similar ways end up close together."""
    slab(0, 0, 17, 17, -.3, .3, 'paper', .1); many([(-8 + i * 2, -7.96 + i * 2, -8, 8, 0, .02) for i in range(9)] + [(-8, 8, -8 + i * 2, -7.96 + i * 2, 0, .02) for i in range(9)], 'blank'); rnd = random.Random(4); P = {}
    for k, ((x, y, z), m) in WORDS.items():
        for i in range(9): q = (x + rnd.gauss(0, 1.1), y + rnd.gauss(0, 1.1), z + rnd.gauss(0, 1)); ball(*q, .42, m); rod((q[0], q[1], .02), (*q[:2], q[2]), .025, 'blank')
        P[k] = (x + (1.8 if k == 'places' else 0), y, z)
    a, b = P['animals'], (-3.3, -4.6, 5.6); ball(*b, .55, 'light'); rod((*b[:2], .02), b, .025, 'blank'); P['new'] = (b[0], b[1] - .4, b[2] + .4)
    return (-15, -31, 17), (0, -.2, 4.7), 43, 23, P, -.3


def heads():
    """Four attention heads reading the same six words. Taller means more attention."""
    n = 6; R = {}
    def score(k, r, c): return {0: 1 if c == max(r - 1, 0) else .08, 1: 1 if c == 0 else .1, 2: 1 / (r + 1), 3: 1 if (r, c) in ((5, 2), (4, 1), (3, 1), (2, 1), (1, 0), (0, 0)) else .08}[k]
    for k, (X, Y, m, name) in enumerate(((-6.2, 5, 'cache', 'before'), (6.2, 5, 'logic', 'first'), (-6.2, -5.6, 'sage', 'spread'), (6.2, -5.6, 'plum', 'topic'))):
        slab(X, Y, 10, 9, 0, .3, 'dark', .1); B = []; best = (0,)
        for r in range(n):
            for c in range(n):
                x, y = X - 4.5 + c * 1.55, Y + 3.0 - r * 1.42
                if c > r: B.append(('silicon', (x, x + 1.2, y, y + 1.1, .3, .34))); continue
                s = score(k, r, c); h = .15 + 2.9 * s; B.append((m if s > .15 else 'blank', (x, x + 1.2, y, y + 1.1, .3, .3 + h)))
                if r == n - 1 and s >= best[0]: best = (s, (x + .6, y + .3, .3 + h))
        by_colour(B); R[name] = best[1]
        if k == 1: R['hidden'] = (X + 3.9, Y + 3.4, .4)
    return (-14, -33, 27), (0, -.7, .3), 45, 27, R, 0


def sharing():
    """Eight query heads, and three choices for how many sets of keys and values they share."""
    P = {}
    for row, (kv, name) in enumerate(((8, 'mha'), (2, 'gqa'), (1, 'mqa'))):
        y = 6 - row * 6; slab(0, y, 22, 4, 0, .3, 'dark', .1); X = lambda i, n: (i - (n - 1) / 2) * 21 / n
        for i in range(kv): x = X(i, kv); slab(x, y - .5, 1.7, 1.7, .3, .85, 'logic', .06); slab(x, y - .5, 1.7, 1.7, 1.2, .85, 'plum', .06)
        for i in range(8): x, k = X(i, 8), X(i * kv // 8, kv); ball(x, y + .2, 4.6, .55, 'cache'); rod((k, y - .5, 2.0), (x, y + .2, 4.2), .07, 'steel')
        P[name] = (X(0, kv), y - 1.35, 1.3)
    P['query'] = (X(6, 8), 6.2 - .4, 4.8)
    return (-11, -31, 21), (0, -.4, 1.6), 43, 26, P, 0


EXPERTS = ((1, 6), (3, 4), (0, 6), (2, 7), (4, 5))


def experts(t=.25):
    """A mixture of experts. A small router sends each token to two of the eight experts."""
    k = round(t * 4); pick = EXPERTS[k]; slab(0, 2.6, 25, 5, 0, .3, 'dark', .1); slab(0, -4.4, 6, 2.6, 0, .9, 'plum', .1); X = [(i - 3.5) * 3 for i in range(8)]
    for i, x in enumerate(X):
        on = i in pick
        for l in range(5): slab(x, 2.6, 2.2, 2.6, .3 + l * .95, .75, 'compute' if on else 'blank', .06)
        if on: tube([(0, -3.1, .5), (0, -1.6, .5), (x, -1.6, .5), (x, 1.4, .5)], .14, 'light')
        else: rod((x, 1.2, .1), (x, -1.6, .1), .04, 'blank')
    slab(0, -8.2, 1.3, 1.3, 0, 1.3, 'light', .08); rod((0, -7.5, .5), (0, -5.7, .5), .14, 'light')
    for i in range(5):
        if i != k: slab((i - k) * 2.4, -8.2, 1.3, 1.3, 0, 1.3, 'sage', .08)
    off = next(i for i in (7, 5, 0) if i not in pick)
    return (-9, -29, 19), (0, -1.2, 1.4), 41, 25, dict(token=(0, -8.4, 1.4), router=(1.7, -4.6, .95), on=(X[pick[0]], 1.3, 3.6), off=(X[off], 1.3, 2.6)), 0


def tiers():
    """Three places for a cache to wait: small and quick, or large and slow."""
    P = {}
    for i, (n, m, name, z) in enumerate(((3, 'memory', 'hbm', 5.0), (6, 'cache', 'dram', 2.5), (10, 'blank', 'ssd', 0))):
        w = n * 2.1 + .6; y = 5 - (2 - i) * -5; y = 5.5 - i * 5; slab(0, y, w, 4.2, 0, z + .4, 'dark', .1)
        for a in range(n):
            for b in range(2): full = (a * 2 + b) < (5, 8, 11)[i]; slab((a - (n - 1) / 2) * 2.1, y + (b - .5) * 1.9, 1.6, 1.5, z + .4, 1.1 if full else .08, m if full else 'silicon', .06)
        P[name] = ((1 - (n - 1) / 2) * 2.1, y - 1.2, z + 1.5)
    for x, a, b, m in ((3.4, 0, 1, 'wire'), (7.4, 1, 2, 'wire')): ya, yb = 5.5 - a * 5 - 1.2, 5.5 - b * 5 + 1; za, zb = (5.4, 2.9, .4)[a], (5.4, 2.9, .4)[b]; tube([(x - 1.2, ya, za + .3), (x, ya - .4, za + 1.8), (x + .2, yb - .6, zb + 2.6), (x, yb - 1.2, zb + .2)], .13, m, True)
    P['move'] = (3.35, 2.6, 6.2)
    return (-14, -30, 21), (0, .2, 2.2), 45, 25, P, 0


def tiling(t=.43):
    """A big multiplication cut into eight smaller boxes, done one after another."""
    k = round(t * 7); S, n = 6.0, 3; order = [(x, y, z) for z in (1, 0) for y in (0, 1) for x in (0, 1)]; slab(.1, .1, 13, 13, 0, .3, 'dark', .1); P = {}
    for i, (a, b, c) in enumerate(order):
        m = 'glass' if i < k else 'light' if i == k else 'blank'; ox, oy, oz = (a - 1) * S + .3 - a * .1, (b - 1) * S + .3 - b * .1, .9 + c * S; gap = .2
        many([(ox + u * 1.6, ox + u * 1.6 + 1.6 - gap, oy + v * 1.6, oy + v * 1.6 + 1.6 - gap, oz + w * 1.6, oz + w * 1.6 + 1.6 - gap) for u in range(n) for v in range(n) for w in range(n)], m)
        if i == k: P['now'] = (ox + 2.4, oy, oz + 2.4)
    slab(-12, -3, 5.6, 5.6, 0, .4, 'memorybase', .1); [slab(-12 + (u - 1) * 1.6, -3 + (v - 1) * 1.6, 1.3, 1.3, .4, .5, 'light', .06) for u in range(3) for v in range(3)]
    P.update(buffer=(-12, -4.8, .95), next=(4.4, -5.7, 2.6))
    return (-19, -31, 24), (-2.4, -.4, 5.0), 40, 26, P, 0


def tradeoff():
    """Many designs, each a point with three costs. The bright ones are not beaten on all three."""
    rnd = random.Random(11); S = 11.; o = -S / 2; many([(o, o + S, o + i * S / 5 - .03, o + i * S / 5 + .03, 0, .04) for i in range(6)] + [(o + i * S / 5 - .03, o + i * S / 5 + .03, o, o + S, 0, .04) for i in range(6)], 'blank')
    pts = []
    while len(pts) < 62:
        q = [rnd.uniform(.04, 1) for _ in range(3)]; v = sum(a ** .5 for a in q)
        if (abs(v - 1.5) < .03 and max(q) < .85) if len(pts) < 14 else v > 1.95: pts.append(q)
    front = [p for p in pts if not any(all(a <= b for a, b in zip(q, p)) and q != p for q in pts)]; to = lambda q: (o + q[0] * S, o + q[1] * S, .4 + q[2] * 9.5)
    for q in pts: f = q in front; p = to(q); ball(*p, .5 if f else .3, 'compute' if f else 'blank'); rod((*p[:2], .02), p, .03 if f else .015, 'compute' if f else 'blank')
    for a, b, m in (((o, o, .05), (o + S + 1, o, .05), 'cache'), ((o, o, .05), (o, o + S + 1, .05), 'sage'), ((o, o, .05), (o, o, 10.8), 'logic')): rod(a, b, .1, m)
    best = lambda i: to(min(front, key=lambda q: q[i])); mid = min(front, key=lambda q: sum((v - .3) ** 2 for v in q)); bad = max((p for p in pts if p not in front), key=lambda q: sum(q) - abs(q[1] - .4))
    return (-14, -28, 17), (0, 0, 4.4), 43, 22, dict(x=(o + S + .6, o, .3), y=(o, o + S + .8, .3), z=(o, o, 10.4), front=to(mid), beaten=to(bad)), 0


def convolution(t=.5):
    """A small filter sliding over a picture. Each stop writes one number above."""
    k = round(t * 8); N, p = 8, 1.5; o = -N * p / 2; stops = [(0, 0), (2, 0), (5, 0), (0, 2), (3, 2), (5, 2), (0, 5), (3, 5), (5, 5)]; cx, cy = stops[k]; B = []
    shape = lambda i, j: abs(math.hypot(i - 3.5, j - 3.5) - 2.6) < .75
    for i in range(N):
        for j in range(N): on = cx <= i < cx + 3 and cy <= j < cy + 3; B.append(('light' if on else 'dark' if shape(i, j) else 'paper', (o + i * p, o + (i + .92) * p, -o - (j + .92) * p, -o - j * p, 0, .7 if on else .35)))
    Z = 6.2; q = -6 * p / 2; done = cy * 6 + cx
    for j in range(6):
        for i in range(6):
            n = j * 6 + i; h = sum(shape(i + a, j + b) for a in range(3) for b in range(3)) / 6; x0, y1 = q + i * p, -q - j * p
            B.append(('light' if n == done else 'cache' if n < done else 'glass', (x0, x0 + .92 * p, y1 - .92 * p, y1, Z, Z + (.15 + 1.5 * h if n <= done else .1))))
    by_colour(B); x, y = q + (cx + .46) * p, -q - (cy + .46) * p
    for a in (0, 3):
        for b in (0, 3): rod((o + (cx + a) * p, -o - (cy + b) * p, .7), (x, y, Z), .045, 'hot')
    return (-15, -30, 19), (0, -.4, 3.3), 43, 23, dict(picture=(o + .5 * p, o + .5, .4), window=(o + (cx + 1.5) * p, -o - (cy + 2.6) * p, .75), out=(x, y, Z + 1.9), map=(-q - .5, 0, Z + .2)), 0


def pairs():
    """2:4 sparsity. From every four weights the two largest stay, and small tags say which."""
    rnd = random.Random(6); R = {}
    for r in range(4):
        y = 4.8 - r * 3.1
        for g in range(3):
            v = [rnd.uniform(.4, 3.2) for _ in range(4)]; keep = sorted(range(4), key=lambda i: -v[i])[:2]; X = -14.5 + g * 5.4
            if not r: slab(X + 2.05, .15, 4.7, 12.6, -.3, .3, 'dark', .1); slab(6.0 + g * 3.7, .15, 3.2, 12.6, -.3, .3, 'dark', .1)
            for i in range(4): on = i in keep; slab(X + .5 + i * 1.05, y, .8, 1.8, 0, v[i], 'compute' if on else 'glass', .05)
            for a, i in enumerate(sorted(keep)):
                x = 5.35 + g * 3.7 + a * 1.3; slab(x, y + .2, 1.0, 1.4, 0, v[i], 'compute', .05); slab(x, y - .95, 1.0, .5, 0, .3, 'logic', .04)
                if r == 3 and g == 0 and a == 0: R['kept'] = (x, y - .5, v[i] * .6); R['tag'] = (5.35 + 3.7 + 1.3, y - 1.0, .35)
            if r == 3 and g == 0: R['four'] = (X + 2.05, y - 1.3, .1)
            if r == 3 and g == 1: i = next(i for i in range(4) if i not in keep); R['gone'] = (-14.5 + 5.4 + .5 + i * 1.05, y - .9, v[i] * .7)
    return (-11, -32, 24), (-.4, -.4, .5), 42, 27, R, -.3


def sockets():
    """A server board with two CPUs, each with its own memory."""
    slab(0, 0, 30, 18, -.4, .4, 'board', .1)
    for s in (-1, 1):
        X = s * 7.4; slab(X, 0, 6.6, 6.6, 0, .4, 'steel', .08); slab(X, 0, 5.8, 5.8, .4, .3, 'silicon', .05); grid(X - 2.7, X + 2.7, .75, 2.7, .7, 6, 2, 'compute', .3); grid(X - 2.7, X + 2.7, -2.7, -.75, .7, 6, 2, 'compute', .3); grid(X - 2.7, X + 2.7, -.6, .6, .7, 6, 1, 'cache', .3, .1)
        for side in (-1, 1):
            for i in range(4):
                x = X + side * (4.2 + i * .75) if side == s else X + side * (4.2 + i * .0); 
                if side != s: continue
                box(x - .12, x + .12, -7, 7, 0, 2.3, 'memorybase', .03); many([(x - .26, x - .12, -6.3 + j * 1.6, -5.1 + j * 1.6, .7, 1.9) for j in range(8)] + [(x + .12, x + .26, -6.3 + j * 1.6, -5.1 + j * 1.6, .7, 1.9) for j in range(8)], 'memory')
    for y in (-1, 0, 1): rod((-4.0, y, .25), (4.0, y, .25), .16, 'light' if y == 0 else 'copper')
    return (-15, -32, 25), (0, -.6, .3), 43, 27, dict(core=(-9.6, -1.9, 1.05), cache=(-6.5, 0, 1.05), local=(-13.1, -3, 2.3), link=(0, 0, .5), far=(13.1, -3, 2.3)), -.4


def split():
    """One weight matrix cut into four upright strips, one for each GPU."""
    R = {}; M = ('compute', 'logic', 'sage', 'plum')
    for g in range(4):
        X = (g - 1.5) * 6.6; chip(X, 0, 0, 5.4, 4.6, M[g]); many([(X - 2 + i * 1.02, X - 2 + i * 1.02 + .88, -.35, .35, 3.4 + j * .98, 3.4 + j * .98 + .84) for i in range(4) for j in range(6)], M[g])
        for a in (-1.7, 1.7): rod((X + a, 0, .55), (X + a, 0, 3.4), .04, 'steel')
        slab(X, -4.4, 4.0, 1.1, 0, .7, M[g], .06); rod((X, -2.3, .15), (X, -3.8, .15), .08, 'steel')
    tube([(-1.5 * 6.6, -5.4, .3), (-1.5 * 6.6, -6.8, .3), (1.5 * 6.6, -6.8, .3), (1.5 * 6.6, -5.4, .3)], .13, 'light'); [rod(((g - 1.5) * 6.6, -5, .3), ((g - 1.5) * 6.6, -6.8, .3), .13, 'light') for g in (1, 2)]
    return (-10, -33, 19), (0, -.8, 3.4), 42, 27, dict(strip=(-1.5 * 6.6, -.35, 6.9), gpu=(-.5 * 6.6, -1.5, .6), part=(.5 * 6.6, -4.9, .75), join=(1.0 * 6.6, -6.8, .5)), 0


def stages(t=.5):
    """A model cut into four groups of layers. Batches move from GPU to GPU like cars on an assembly line."""
    s = round(t * 6); V = ('light', 'logic', 'sage', 'cache'); X = lambda i: (i - 1.5) * 6.4
    for g in range(4):
        busy = 0 <= s - g < 4; chip(X(g), 0, 0, 4.8, 4.4, 'compute' if busy else 'blank')
        for l in range(6): slab(X(g), 0, 3.6, 3.0, 1.6 + l * .8, .5, V[s - g] if busy else 'blank', .06)
        if g < 3: rod((X(g) + 2.4, -.2, .3), (X(g + 1) - 2.4, -.2, .3), .1, 'steel')
    for b in range(4):
        g = s - b
        if g < 0: ball(X(0) - 4.4 - (-g - 1) * 1.5, -3.6, .7, .7, V[b])
        elif g > 3: ball(X(3) + 4.2 + (g - 4) * 1.5, -3.6, .7, .7, V[b])
        else: ball(X(g), -3.6, .7, .7, V[b]); rod((X(g), -3.0, .5), (X(g), -2.2, .3), .07, 'steel')
    f = min(max(s - 0, 0), 3); idle = next((g for g in range(4) if not 0 <= s - g < 4), 0)
    return (-10, -32, 18), (0, -.8, 2.4), 37, 27, dict(first=(X(0) + (s if s < 4 else 3) * 6.4 + (4.2 + (s - 4) * 1.5 if s > 3 else 0), -4.1, 1.0), layers=(X(1), -1.5, 4.0), link=(X(2) - 3.2, -.3, .4), gpu=(X(idle), -1.7, .5)), 0


def launch():
    """A CUDA launch: a grid of blocks, each made of threads. One block is lifted out."""
    B = []; P = 4.6; hot = (2, 0)
    for i in range(5):
        for j in range(3):
            X, Y = -13 + i * P, -4.6 + j * P; up = (i, j) == hot
            if up: slab(X + 1.9, Y + 1.9, 4.1, 4.1, 0, .12, 'glass', .03); continue
            slab(X + 1.9, Y + 1.9, 4.1, 4.1, 0, .25, 'dark', .06); B += [('cache', (X + u * .95 + .05, X + u * .95 + .82, Y + v * .95 + .05, Y + v * .95 + .82, .25, 1.0)) for u in range(4) for v in range(4)]
    s = 1.55; X, Y, Z = 5.2, -11.2, 1.0; slab(X + 3.1, Y + 3.1, 6.9, 6.9, Z - .3, .3, 'dark', .08)
    B += [('light' if (u, v) == (1, 0) else 'logic' if v == 1 else 'cache', (X + u * s + .1, X + u * s + 1.4, Y + v * s + .1, Y + v * s + 1.4, Z, Z + 1.3)) for u in range(4) for v in range(4)]; by_colour(B)
    a = (-13 + 2 * P, -4.6)
    for dx, dy, ex, ey in ((0, 0, -.35, 0), (3.9, 3.9, 6.5, 6.5)): rod((a[0] + dx, a[1] + dy, .15), (X + ex, Y + ey, Z - .1), .045, 'hot')
    return (-13, -33, 27), (.2, -1.6, .2), 43, 27, dict(grid=(-13 + 1.9, -4.6 + 2 * P + 1.9, 1.1), block=(X + 5.8, Y + .3, Z + 1.4), thread=(X + s + .75, Y + .2, Z + 1.35), warp=(X + .7, Y + s + .8, Z + 1.4)), 0


def turning():
    """Rotary positions. Each step along the text turns a pair of numbers a little further."""
    R = {}
    for y, z, step, m, name in ((2.6, 9.2, .62, 'compute', 'fast'), (-1.6, 3.2, .16, 'cache', 'slow')):
        rod((-13, y, z), (13, y, z), .12, 'steel'); tips = []
        for i in range(25):
            x, a = -12 + i, i * step; q = (x, y + 2.3 * math.sin(a), z + 2.3 * math.cos(a)); tips.append(q); rod((x, y, z), q, .07, m); ball(*q, .24, 'light' if i in (8, 12) else m)
        tube(tips, .05, m, True); R[name] = tips[-3]
        if name == 'fast': R['a'], R['b'] = tips[8], tips[12]
    R['axis'] = (-12.8, -1.6, 3.3)
    return (-11, -34, 13), (0, 0, 5.7), 43, 26, R, 0


def patches(t=.6):
    """An image cut into patches that become a row of tokens."""
    N, s = 4, 3; p = .95; Z = 1.0
    def colour(i, j):
        if math.hypot(i - 8.6, j - 9) < 1.9: return 'logic'
        return 'sage' if j < 3.2 + 1.8 * math.sin(i * .62) else 'cache' if j < 5.2 + 1.2 * math.cos(i * .5) else 'paper'
    B = []; e = t * t * (3 - 2 * t); w = s * p; pos = []
    for n in range(N * N):
        r, c = divmod(n, N); a = ((c - 1.5) * w * 1.06, 4, Z + (3 - r) * w * 1.06); b = ((n % 8 - 3.5) * 3.05, -5.0 if n < 8 else -9.2, .1); q = [u + (v - u) * e for u, v in zip(a, b)]; q[2] += 2.2 * math.sin(math.pi * e) * (.4 + .6 * (n % 3) / 2); q[1] -= .5 * n * math.sin(math.pi * e) / 4; pos.append(q)
        for i in range(s):
            for j in range(s): x = q[0] - w / 2 + i * p; z = q[2] + j * p; B.append((colour(c * s + i, (3 - r) * s + j), (x + .02, x + p - .02, q[1] - .2, q[1] + .2, z, z + p - .04)))
    by_colour(B); top = lambda n: (pos[n][0], pos[n][1] - .25, pos[n][2] + 1.5)
    return (-10, -36, 14), (0, -1, 5.0), 38, 26, dict(patch=top(12), sun=top(2), order=top(15)), 0


def denoise(t=.5):
    """Diffusion. Every step removes some noise until a picture is left."""
    n = 22; p = .78; o = -n * p / 2; rnd = np.random.RandomState(2); G = rnd.rand(n, n); B = []; slab(0, 0, n * p + .8, n * p + .8, -.3, .3, 'dark', .1)
    def heart(i, j): x, y = (i - 10.5) / 7.2, (j - 9.6) / 7.2; return (x * x + y * y - 1) ** 3 - x * x * y ** 3 * 1.6 < 0
    for i in range(n):
        for j in range(n):
            v = (1 - t) * G[i, j] + t * (.85 if heart(i, j) else .06); m = 'compute' if v > .62 else 'logic' if v > .42 and t < .95 else 'blank'; B.append((m, (o + i * p, o + (i + .93) * p, o + j * p, o + (j + .93) * p, 0, .15 + 3.6 * v)))
    by_colour(B)
    return (-13, -25, 25), (0, -.5, .7), 45, 22, dict(on=(0, -1.6, 3.6), off=(o + 1.9, o + 1.2, 1.2), edge=(o + 17.4 * p, .8, 2.2)), -.3


def scoretiles(t=.5):
    """Attention scores made one tile at a time in fast memory, and never stored as a whole table."""
    T, s, p = 5, 3, 1.02; k = round(t * 8); tiles = [(r, c) for r in range(T) for c in range(r + 1)]; k = round(t * (len(tiles) - 1)); o = -6.5; B = []; slab(1.4, 1, 16.6, 16.6, -.2, .2, 'dark', .1); r0, c0 = tiles[k]
    org = lambda r, c: (o + c * 3.2, 8.7 - (r + 1) * 3.2 + .2)
    for r in range(T):
        for c in range(T):
            x, y = org(r, c); q = (r, c) in tiles; done = q and tiles.index((r, c)) < k; now = (r, c) == (r0, c0)
            B += [('light' if now else 'glass' if done else 'silicon', (x + a * p, x + a * p + .9, y + b * p, y + b * p + .9, 0, .9 if now else .05)) for a in range(s) for b in range(s) if q or True]
    for r in range(T): x, y = org(r, 0); on = r == r0; B.append(('cache' if on else 'cache', (x - 2.2, x - 1.1, y, y + 2.95, 0, 1.0 if on else .35))); B.append(('sage' if tiles.index((r, r)) < k else 'light' if on else 'blank', (o + 5 * 3.2 + .9, o + 5 * 3.2 + 2.0, y, y + 2.95, 0, .2 + .8 * min(1, max(0, (k + 1 - tiles.index((r, 0))) / (r + 1))))))
    for c in range(T): x, y = org(0, c); on = c == c0; B.append(('logic', (x, x + 2.95, y + 4.2, y + 5.3, 0, 1.0 if on else .35)))
    by_colour(B); slab(-13.4, -4.8, 4.4, 4.4, 0, .4, 'memorybase', .08); [slab(-13.4 + (a - 1) * 1.2, -4.8 + (b - 1) * 1.2, 1.0, 1.0, .4, .8, 'light', .05) for a in range(3) for b in range(3)]
    x, y = org(r0, c0)
    return (-13, -30, 28), (-.6, .4, 0), 44, 26, dict(tile=(x + 1.5, y + .4, 1.0), sram=(-13.4, -6.0, 1.25), q=(o - 1.65, org(r0, 0)[1] + .5, 1.05), k=(org(0, c0)[0] + 1.5, 10.6, 1.05), out=(o + 17.5, org(r0, 0)[1] + .5, 1.1), never=(org(1, 4)[0] + 1.5, org(1, 4)[1] + 1, .1)), -.2


def threeways():
    """Training on 24 GPUs that are split in three directions at once."""
    nx, ny, nz = 4, 2, 3; px, py, pz = 4.6, 7.4, 4.4; at = lambda i, j, k: ((i - 1.5) * px, (j - .5) * py, .3 + k * pz)
    for k in range(nz):
        for j in range(ny):
            x0, y, z = at(0, j, k); slab(0, y, nx * px + .4, 3.7, z - .15, .12, 'glass', .02); [chip(*at(i, j, k), 3.4, 2.8, 'light' if (i, j, k) == (0, 0, 2) else 'compute') for i in range(nx)]; rod((x0 + .2, y, z + .75), (at(3, j, k)[0], y, z + .75), .12, 'cache')
    for i in range(nx):
        for j in range(ny): rod(at(i, j, 0), at(i, j, 2), .1, 'plum')
        for k in range(nz): x, _, z = at(i, 0, k); rod((x + .9, at(i, 0, k)[1], z + .5), (x + .9, at(i, 1, k)[1], z + .5), .09, 'logic')
    return (-20, -30, 20), (0, -.3, 4.9), 43, 26, dict(tensor=(at(1, 0, 2)[0] + 2.3, at(1, 0, 2)[1], at(1, 0, 2)[2] + .9), pipe=(at(1, 0, 1)[0], at(1, 0, 1)[1] - .1, at(1, 0, 1)[2] - 2.0), data=(at(3, 0, 2)[0] + .9, 0, at(3, 0, 2)[2] + .6), one=(at(0, 0, 2)[0], at(0, 0, 2)[1] - .8, at(0, 0, 2)[2] + .5)), 0


def devices():
    """A phone, a laptop, a graphics card and an eight-GPU server at about the same scale (1 unit = 4 cm)."""
    slab(-14.5, -4, 1.85, 3.9, 0, .2, 'black', .1); slab(-14.5, -4, 1.65, 3.6, .2, .03, 'cache', .02)
    slab(-7.6, -2.4, 7.8, 5.4, 0, .3, 'steel', .1); grid(-10.9, -4.3, -2.6, -.4, .3, 13, 5, 'dark', .06); slab(-7.6, -4.1, 2.8, 1.5, .3, .02, 'silicon', .01); o = box(-11.5, -3.7, .15, .35, .2, 5.4, 'steel', .08); box(-11.2, -4.0, .1, .16, .5, 5.1, 'cache', .02)
    slab(2.6, -2.6, 7.0, 2.8, 0, .25, 'board', .05); slab(2.6, -2.6, 6.8, 2.7, .25, .85, 'dark', .08)
    for x in (.9, 4.3): rod((x, -2.6, 1.05), (x, -2.6, 1.14), 1.12, 'black'); [box(x - .06 + .55 * math.cos(a) - .4, x + .06 + .55 * math.cos(a) + .1, -2.6 + .55 * math.sin(a) - .06, -2.6 + .55 * math.sin(a) + .06, 1.13, 1.2, 'steel', .02) for a in np.linspace(0, 2 * math.pi, 9)[:-1]]
    X = 14; slab(X, 7, 12, 22, 0, 8.9, 'steel', .15); box(X - 5.7, X + 5.7, -4.3, -3.95, .4, 5.4, 'black', .05); many([(X - 5.4 + i * 1.12, X - 5.4 + i * 1.12 + .9, -4.42, -4.3, .7 + j * 1.15, .7 + j * 1.15 + .9) for i in range(10) for j in range(4)], 'dark'); box(X - 5.7, X + 5.7, -4.3, -3.95, 5.7, 8.5, 'dark', .05); grid(X - 5, X + 5, -4.29, -4.28, 6, 2, 1, 'dark'); many([(X - 5.2 + i * 1.32, X - 5.2 + i * 1.32 + 1.1, -4.42, -4.3, 6.1, 8.1) for i in range(8)], 'memory')
    return (-13, -42, 19), (1.6, 0, 3.0), 42, 30, dict(phone=(-14.5, -4.6, .3), laptop=(-7.6, .1, 3.4), card=(2.6, -3.9, .8), server=(X - 2.5, -4.4, 4.6)), 0


def spikes():
    """A brain-like chip. Most of its cores rest, and short pulses travel only where something happened."""
    n, P = 7, 3.0; o = -(n - 1) / 2 * P; slab(0, 0, n * P + .4, n * P + .4, 0, .3, 'silicon', .1); on = {(1, 5), (5, 4), (2, 1), (4, 1)}
    for i in range(n):
        for j in range(n): x, y = o + i * P, o + j * P; slab(x, y, 2.0, 2.0, .3, .5, 'compute' if (i, j) in on else 'blank', .06); grid(x - .9, x + .9, y - .9, y + .9, .8, 4, 4, 'light' if (i, j) in on else 'blank', .12)
    for k in range(n): v = o + k * P; rod((o - 1.4, v - 1.25, .4), (-o + 1.4, v - 1.25, .4), .06, 'steel'); rod((v - 1.25, o - 1.4, .4), (v - 1.25, -o + 1.4, .4), .06, 'steel')
    def route(a, b):
        (i, j), (k, l) = a, b; x, y, X, Y = o + i * P, o + j * P - 1.25, o + k * P - 1.25, o + l * P; pts = [(x, y + .4, .9), (x, y, .75), (X, y, .75), (X, Y, .75)]; tube(pts, .09, 'light'); m = ((x + X) / 2, y, .8); ball(*m, .3, 'hot'); return m
    m = route((1, 5), (5, 4)); route((2, 1), (4, 1)); q = lambda i, j, z: (o + i * P, o + j * P - .6, z)
    return (-15, -28, 25), (0, -.9, .3), 41, 25, dict(awake=q(1, 5, 1.0), asleep=q(0, 1, 1.0), pulse=(m[0], m[1] - .2, 1.2), wire=(o + 5.5 * P - 1.2, o + 0 * P - 1.25, .5)), 0


def addertree():
    """Digital computing in memory: the weights stay in their cells, and adders beside them sum the products."""
    slab(0, 0, 25, 19, 0, .3, 'silicon', .1); X = [(i - 3.5) * 2.8 for i in range(8)]
    for i, x in enumerate(X):
        for j in range(6): on = (i * 5 + j * 3) % 7 < 3; y = 7.8 - j * 1.75; slab(x, y, 1.9, 1.2, .3, .55, 'memory' if on else 'memorybase', .05); slab(x + .62, y - .32, .55, .5, .85, .2, 'light' if on and j % 2 == 0 else 'compute', .03)
    for j in range(6): rod((-12, 7.8 - j * 1.75 + .85, .45), (11.4, 7.8 - j * 1.75 + .85, .45), .06, 'cache')
    lv = X; y = -1.95
    for l, (h, w) in enumerate(((.5, 1.7), (.7, 2.2), (.9, 2.8), (1.1, 3.6))):
        y2 = y - 1.85; nx = lv if l == 0 else [(a + b) / 2 for a, b in zip(lv[::2], lv[1::2])]
        for i, x in enumerate(nx):
            slab(x, y2, w, 1.05, .3, h, 'logic' if l else 'plum', .06)
            for a in ([x] if l == 0 else lv[2 * i:2 * i + 2]): tube([(a, y + .4, .45), (a, y - .75, .45), (x, y - .75, .45), (x, y2 + .4, .45)], .07, 'steel')
        lv = nx; y = y2
        if l == 1: mid = (nx[0], y2 - .3, .3 + h)
    return (-12, -30, 25), (0, -1.1, .4), 41, 26, dict(cell=(X[1], 7.8 - 2 * 1.75, .95), gate=(X[4] + .62, 7.8 - 4 * 1.75 - .4, 1.15), row=(-11.8, 7.8 + .85, .6), tree=mid, sum=(0, y - .3, 1.5)), 0


def ringsum(t=.5):
    """All-reduce on a ring. After six steps every GPU holds the full total."""
    n = 4; s = round(t * 6); H = [[{g} for _ in range(n)] for g in range(n)]; sent = []
    for k in range(s):
        mv = [(g, (g - k) % n if k < 3 else (g + 1 - (k - 3)) % n) for g in range(n)]; old = [[set(c) for c in r] for r in H]; sent = mv
        for g, c in mv: H[(g + 1) % n][c] = (old[(g + 1) % n][c] | old[g][c]) if k < 3 else set(old[g][c])
    pos = [(-7, 4.4), (7, 4.4), (7, -4.6), (-7, -4.6)]; M = ('cache', 'logic', 'sage', 'plum'); P = {}
    for g, (x, y) in enumerate(pos):
        slab(x, y, 7.4, 4.4, 0, .35, 'board', .08)
        for c in range(n):
            h = len(H[g][c]); X = x - 2.55 + c * 1.7
            for q in range(4): slab(X, y, 1.25, 2.0, .35 + q * .72, .64 if q < h else .02, M[c] if q < h else 'silicon', .05) if q < h or q == 0 else None
            if g == 3 and c == 0: P['piece'] = (X, y - 1.0, .8)
            if h == 4 and 'full' not in P: P['full'] = (X, y - 1.0, 3.0)
    for g in range(n):
        (a, b), (c, d) = pos[g], pos[(g + 1) % n]; u = (np.sign(c - a), np.sign(d - b)); p, q = (a + u[0] * 3.7, b + u[1] * 2.2, .2), (c - u[0] * 3.7, d - u[1] * 2.2, .2); rod(p, q, .13, 'light' if s else 'steel')
        ball(*[v + (w - v) * .78 for v, w in zip(p, q)], .34, 'light' if s else 'steel')
    P['ring'] = (0, 4.4, .5); P.setdefault('full', (60, 0, 0)); P['gpu'] = (9.9, -6.4, .4)
    return (-10, -29, 23), (0, -.7, .6), 42, 25, P, 0


def handover():
    """Two groups of GPUs. One reads prompts, the other writes answers, and the cache travels between them."""
    slab(-8.6, 0, 11, 13, 0, .25, 'dark', .1); slab(8.6, 0, 11, 13, 0, .25, 'dark', .1)
    for s, m in ((-1, 'light'), (1, 'cache')):
        for i in (-1, 1):
            for j in (-1, 1): chip(s * 8.6 + i * 2.6, j * 3.1, .25, 4.4, 4.6, 'compute' if s < 0 else 'cache')
    def cols(x, y, k, z=.8): [slab(x + a * .62, y, .5, 1.7, z, .55, 'logic', .04) for a in range(k)]; [slab(x + a * .62, y, .5, 1.7, z + .6, .55, 'plum', .04) for a in range(k)]
    cols(-7.2, -3.1, 3, .85); cols(-1.4, -3.1, 5, 1.7); cols(5.0, -3.1, 4, .85); cols(10.2, 3.1, 4, .85)
    tube([(-4.0, -3.1, .9), (-2.5, -3.1, 1.3), (2.5, -3.1, 1.3), (4.4, -3.1, .9)], .13, 'light', True)
    for k in range(6): slab(-15.6 - .0, -5 + k * 1.1, .8, .8, 0, .8, 'sage', .05)
    for k in range(2): slab(15.8, -3.6 + k * 1.3, .8, .8, 0, .8, 'sage', .05)
    return (-12, -31, 20), (-.4, -.6, .8), 36.5, 27, dict(prompt=(-15.6, -5.2, .9), prefill=(-11.2, -4.0, .9), cache=(-.2, -3.9, 2.9), decode=(11.2, -4.0, .9), out=(15.8, -3.9, .9)), 0


IDEAS = [landscape, wordmap, heads, sharing, experts, tiers, tiling, tradeoff, convolution, pairs, sockets, split, stages, launch, turning, patches, denoise, scoretiles, threeways, devices, spikes, addertree, ringsum, handover]
IDEA_MOVES = dict(landscape=('slide', 9, 3), wordmap=('turn', 13, 6, 50), experts=('slide', 5, 1), tiling=('slide', 8, 3), tradeoff=('turn', 13, 6, 45), convolution=('slide', 9, 4), stages=('slide', 7, 3),
                  turning=('turn', 13, 6, 45), patches=('slide', 6, 3), denoise=('slide', 9, 4), scoretiles=('slide', 15, 7), ringsum=('slide', 7, 3))
