"""Sliced-open AI chip package (H100 style), rendered with Cycles. Usage: chip.py <hero|close> <width> <samples>
x = across, y = depth (cut plane at y = CUT, viewer in front), z = up. Millimetres; heights are stretched."""
import bpy, sys, json, math, random
import numpy as np
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
view, W, SPP = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
random.seed(3); rng = np.random.default_rng(3)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; CUT = -11.0

def lin(h):
    c = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]
    return [(v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4) for v in c] + [1]
def mat(name, col, metal=0., rough=.5, emit=0., coat=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = lin(col); b.inputs['Emission Strength'].default_value = emit
    return m
COP = mat('copper', '#d08a55', 1, .28); SOL = mat('solder', '#d9dbe0', 1, .22); GOLD = mat('gold', '#e3b866', 1, .3)
MASK = mat('mask', '#1f4a3c', 0, .38, coat=.4); FR4 = mat('fr4', '#b9b184', 0, .7)
INT = mat('interposer', '#8f97a8', .55, .3); INTC = mat('interposer cut', '#c3c9d6', .1, .55)
MEM = mat('mem', '#1f8a80', .3, .42, coat=.15); MEMC = mat('mem cut', '#5fb9ae', .05, .5)
BASE = mat('base', '#104a4c', .4, .3); BASEC = mat('base cut', '#1d6f72', .05, .5)
SI = mat('silicon', '#4a4e5c', .6, .35, coat=.2); SIC = mat('silicon cut', '#70768a', .15, .5)
LOGIC = mat('logic', '#e0a03a', .3, .4); BLANK = mat('blank', '#a9a7a2', .2, .5); STEEL = mat('steel', '#c4c6ca', 1, .33)
CAP = mat('cap', '#a98b6a', 0, .5); HOT = mat('path', '#ff3d0a', 0, .5, emit=.9)

meshes = {}
def link(me, loc, m, scale=(1, 1, 1)):
    o = bpy.data.objects.new('o', me); o.location = loc; o.scale = scale; sc.collection.objects.link(o)
    o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = m; return o
def prim(kind):
    if kind not in meshes:
        if kind == 'ball': bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=1)
        else: bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=1, depth=1)
        o = bpy.context.object; bpy.ops.object.shade_smooth(); meshes[kind] = o.data; o.data.materials.append(COP); bpy.data.objects.remove(o)
    return meshes[kind]
def box(x0, x1, y0, y1, z0, z1, m, bev=0.):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0+x1)/2, (y0+y1)/2, (z0+z1)/2)); o = bpy.context.object
    o.scale = (x1-x0, y1-y0, z1-z0); bpy.ops.object.transform_apply(location=False, scale=True); o.data.materials.append(m)
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3; b.limit_method = 'ANGLE'
    return o
def many(boxes, m):
    """Join lots of plain boxes into one mesh."""
    v, f = [], []
    for x0, x1, y0, y1, z0, z1 in boxes:
        n = len(v); v += [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        f += [[n+i for i in q] for q in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
    me = bpy.data.meshes.new('many'); me.from_pydata(v, [], f); me.materials.append(m); o = bpy.data.objects.new('many', me); sc.collection.objects.link(o); return o
def face(x0, x1, z0, z1, m, d=.02): return (x0, x1, CUT-d, CUT+.05, z0, z1)
def balls(xs, ys, z, r, m, sz=1.):
    for x in xs:
        for y in ys: link(prim('ball'), (x, y, z), m, (r, r, r*sz))

# --- heights
Z = dict(sub=(0, 2.6), c4=(2.6, 3.3), inter=(3.3, 4.5), ub=(4.5, 4.8)); D0 = 4.8; BASE_T = .7; LAY, GAP = .42, .14; TOP = D0+BASE_T+8*(LAY+GAP)
BACK = 26
# --- circuit board of the package
box(-31, 31, CUT, BACK, *Z['sub'], MASK, .12); many([face(-30.95, 30.95, .1, 2.5, FR4)], FR4)
lines = [.32, .72, 1.12, 1.52, 1.92, 2.3]; seg = []
for z in lines:
    x = -30.8
    while x < 30.6: L = random.uniform(1.5, 7); seg.append(face(x, min(30.8, x+L), z-.045, z+.045, COP, .05)); x += L+random.uniform(.2, .6)
for x in np.arange(-30, 30, .55):  # vias, spaced so that no two overlap
    x += random.uniform(-.15, .15); i = random.randrange(0, 5); seg.append(face(x-.09, x+.09, lines[i], lines[min(5, i+random.choice([1, 1, 2]))], COP, .08))
many(seg, COP)
balls(np.arange(-29.5, 30, 2.03), [CUT+.9, CUT+2.9, CUT+4.9], -.75, .82, SOL, .9); balls([-29.5, 29.5], np.arange(CUT+6.9, BACK-1, 2), -.75, .82, SOL, .9)
# stiffener ring and small parts on the board
for a in ((-31, -28.8, CUT, BACK), (28.8, 31, CUT, BACK), (-28.8, 28.8, BACK-2.2, BACK)): box(*a, 2.6, 4.1, STEEL, .1)
for x in np.arange(-26, 26.1, 1.7):
    for y in (20.3, 22.2):
        if random.random() < .9: box(x-.55, x+.55, y-.32, y+.32, 2.6, 3.15, CAP, .05); many([(x-.6, x-.36, y-.35, y+.35, 2.6, 3.19), (x+.36, x+.6, y-.35, y+.35, 2.6, 3.19)], SOL)
# --- solder bumps, interposer with its wires
IX = 26.4; IY = 18.2
balls(np.arange(-25.8, 26, 1.12), [CUT+.42, CUT+1.6, CUT+2.8, CUT+4], 2.95, .4, SOL, .95); balls([-25.8, 25.8], np.arange(CUT+5, IY, 1.2), 2.95, .4, SOL, .95)
box(-IX, IX, CUT, IY, *Z['inter'], INT, .04); many([face(-IX+.02, IX-.02, 3.32, 4.48, INTC)], INTC)
many([face(x-.07, x+.07, 3.34, 4.0, COP, .05) for x in np.arange(-25.8, 26, .56)], COP)
w = []
for s in (-1, 1):
    for k, z in enumerate((4.07, 4.17, 4.27, 4.37)):
        a, b = sorted((s*(9.2-k*.5), s*(17.6+k*.7))); w.append(face(a, b, z-.022, z+.022, COP, .06))
for z in (4.12, 4.3):
    x = -25
    while x < 25:
        L = random.uniform(.6, 2.2)
        if abs(x) < 8 or abs(x) > 20: w.append(face(x, x+L, z-.02, z+.02, COP, .05))
        x += L+.25
many(w, COP)
# --- the processor: silicon with its working layer underneath, and the floor plan drawn on top
GX, GY = 12.6, 16.3
gpu = box(-GX, GX, CUT, GY, D0, TOP, SI, .05); many([face(-GX+.02, GX-.02, D0+.02, TOP-.02, SIC)], SIC)
many([face(-GX+.02, GX-.02, D0+.02, D0+.62, LOGIC, .04)], LOGIC)
bars = []
for i, z in enumerate((.12, .24, .36, .5)):
    x = -GX+.1
    while x < GX-.3: L = random.uniform(.15, .5+i*.25); bars.append(face(x, min(GX-.05, x+L), D0+z-.03, D0+z+.03, COP, .07)); x += L+.12
many(bars, mat('metal lines', '#7a3f14', .8, .35))
balls(np.arange(-GX+.3, GX, .46), [CUT+.18, CUT+.66, CUT+1.14], 4.65, .17, SOL, .9)

N = 220  # texture pixels per 1/8 of the die width
def plan():
    w, h = 2520, int(2520*(GY*2)/(GX*2)); a = np.zeros((h, w, 3)); a[:] = (.16, .17, .21)
    def r(x0, y0, x1, y1, c): a[int(y0*h):int(y1*h), int(x0*w):int(x1*w)] = c
    teal, core, sram, ctl, link_, cache = (.20, .62, .60), (.78, .52, .22), (.93, .76, .45), (.45, .30, .20), (.55, .38, .60), (.36, .46, .72)
    def cells(x0, y0, x1, y1, nx, ny, c, j=.10, g=.12):
        dx, dy = (x1-x0)/nx, (y1-y0)/ny
        for i in range(nx):
            for k in range(ny): r(x0+(i+g/2)*dx, y0+(k+g/2)*dy, x0+(i+1-g/2)*dx, y0+(k+1-g/2)*dy, np.array(c)*(1+rng.uniform(-j, j)))
    for sx in (0.008, .952):
        for k in range(3): cells(sx, .035+k*.315, sx+.04, .335+k*.315, 3, 44, teal)
    cells(.07, .006, .93, .026, 60, 2, link_); cells(.07, .974, .93, .994, 60, 2, link_)
    cells(.065, .468, .935, .532, 48, 6, cache)
    X0, X1 = .065, .935; gw = (X1-X0)/4
    for gx in range(4):
        for gy in range(2):
            bx, by = X0+gx*gw+.006, .035+gy*.503; bw, bh = gw-.012, .425
            r(bx, by, bx+bw, by+bh, (.24, .22, .22)); 
            for c in range(3):
                for q in range(6):
                    cx, cy = bx+.006+c*(bw-.008)/3, by+.006+q*(bh-.008)/6; cw, ch = (bw-.008)/3-.005, (bh-.008)/6-.006
                    r(cx, cy, cx+cw, cy+ch, ctl)
                    for hx in (0, 1): cells(cx+.002+hx*cw*.5, cy+.003, cx+cw*.5*(hx+1)-.002, cy+ch*.62, 5, 9, core, .14, .2)
                    cells(cx+.002, cy+ch*.67, cx+cw-.002, cy+ch-.003, 14, 3, sram, .08, .2)
    a *= 1+rng.normal(0, .025, (h, w, 1)); return np.clip(a, 0, 1)
P = plan(); h_, w_ = P.shape[:2]; img = bpy.data.images.new('plan', w_, h_); buf = np.ones((h_, w_, 4), np.float32); buf[..., :3] = P; img.pixels.foreach_set(buf.ravel()); img.update()
# the visible part of the plan starts at the cut
me = bpy.data.meshes.new('plan'); e = .25; me.from_pydata([(-GX+e, CUT+.03, 0), (GX-e, CUT+.03, 0), (GX-e, GY-e, 0), (-GX+e, GY-e, 0)], [], [(0, 1, 2, 3)])
v0 = (CUT+GY)/(2*GY); uv = me.uv_layers.new()
for i, c in enumerate(((0, v0), (1, v0), (1, 1), (0, 1))): uv.data[i].uv = c
o = bpy.data.objects.new('plan', me); o.location.z = TOP+.012; sc.collection.objects.link(o)
m = mat('plan', '#ffffff', .4, .4, coat=.15); t = m.node_tree; tx = t.nodes.new('ShaderNodeTexImage'); tx.image = img; b = t.nodes['Principled BSDF']; t.links.new(tx.outputs[0], b.inputs['Base Color'])
bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .25; bp.inputs['Distance'].default_value = .05; t.links.new(tx.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal']); me.materials.append(m)

# --- memory towers
def tower(cx, cy):
    x0, x1, y0, y1 = cx-5.4, cx+5.4, max(CUT, cy-5), cy+5; cut = cy-5 < CUT < cy+5
    box(x0, x1, y0, y1, D0, D0+BASE_T, BASE, .03); z = D0+BASE_T
    for l in range(8):
        z += GAP; box(x0+.12, x1-.12, y0, y1-.12, z, z+LAY, MEM, .025)
        rows = [y0+.1, y0+.34, y0+.58] if cut else [y0+.12]
        balls(np.arange(x0+.3, x1-.15, .34), rows, z-GAP/2, .085, SOL, .95)
        side = x1-.25 if cx < 0 else x0+.25; balls([x0+.25, x1-.25], np.arange(y0+.8, y1-.2, .36), z-GAP/2, .085, SOL, .95)
        if cut:
            many([face(x0+.13, x1-.13, z+.01, z+LAY-.01, MEMC)], MEMC)
            many([face(x-.055, x+.055, z, z+LAY, COP, .05) for x in np.arange(cx-2.1, cx+2.11, .3)], COP)
            many([face(a, a+.5, z+.05, z+.11, None, .045) for a in list(np.arange(x0+.35, cx-2.8, .62))+list(np.arange(cx+2.5, x1-.7, .62))], BASEC)
        z += LAY
    if cut:
        many([face(x0+.02, x1-.02, D0+.02, D0+BASE_T-.02, BASEC)], BASEC); many([face(x-.055, x+.055, D0, D0+BASE_T, COP, .05) for x in np.arange(cx-2.1, cx+2.11, .3)], COP)
    balls(np.arange(x0+.25, x1, .46), [y0+.18, y0+.66], 4.65, .17, SOL, .9)
for s in (-1, 1):
    for cy in (-11, 0, 11):
        if s == 1 and cy == 11: box(s*19.6-5.4, s*19.6+5.4, cy-5, cy+5, D0, TOP, BLANK, .05)
        else: tower(s*19.6, cy)
# --- one weight's trip on the cut face
f = lambda x0, x1, z0, z1: (x0, x1, CUT-.13, CUT+.02, z0, z1); lz = D0+BASE_T+5*(LAY+GAP)+GAP+LAY/2; px, gx = -17.5, -10.3; wz = 4.22; t_ = .075
many([f(px-1.6, px, lz-t_, lz+t_), f(px-t_, px+t_, wz, lz+t_), f(px-t_, gx+t_, wz-t_, wz+t_), f(gx-t_, gx+t_, wz, D0+.42)], HOT)
for x, z in ((px-1.6, lz), (gx, D0+.42)): link(prim('ball'), (x, CUT-.1, z), HOT, (.2, .12, .2))

# --- studio
fl = box(-400, 400, -400, 400, -1.7, -1.55, mat('floor', '#fbf6ec', 0, .9))
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = lin('#fbf5ea'); wd.node_tree.nodes['Background'].inputs[1].default_value = .8
def area(loc, tgt, size, power, col='#ffffff'):
    l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = power; l.color = lin(col)[:3]; o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = (Vector(tgt)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
area((-45, -40, 60), (0, 0, 4), 28, 42000, '#fff3e0'); area((55, 10, 45), (0, 2, 5), 30, 20000, '#e8f0ff'); area((0, 75, 38), (0, 0, 6), 50, 3500); area((-6, -75, 12), (0, CUT, 5), 30, 13000)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
if view == 'hero': loc, tgt, cam.data.lens, H = (-34, -92, 62), (0, 1.2, 3.4), 60, .60
else: loc, tgt, cam.data.lens, H = (-24.5, -58, 17), (-14.6, CUT, 5.0), 88, .62
cam.location = loc; cam.rotation_euler = (Vector(tgt)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); cam.data.clip_end = 1000
sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'; sc.cycles.max_bounces = 6
sc.render.resolution_x = W; sc.render.resolution_y = int(W*H); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .1
sc.render.film_transparent = True; fl.is_shadow_catcher = True; sc.view_settings.exposure = .25
sc.render.filepath = f'/tmp/w/r3/{view}.png'
bpy.context.view_layer.update()
pts = dict(gpu=(1, 5, TOP), cache=(3, 0, TOP), tower=(-19.6, 0, TOP), tower2=(19.6, 0, TOP), blank=(19.6, 11, TOP), layers=(-23.4, CUT, D0+BASE_T+3.6*(LAY+GAP)), tsv=(-19.9, CUT, D0+BASE_T+6*(LAY+GAP)), base=(-24, CUT, D0+.35), logic=(-3, CUT, D0+.35), si=(-4, CUT, 7.6), inter=(3, CUT, 3.7), wires=(-13.4, CUT, 4.22), c4=(-8.35, CUT, 2.95), sub=(9, CUT, 1.3), bga=(-9.2, CUT+.1, -.7), start=(px-1.6, CUT, lz), down=(px, CUT, 6.4), end=(gx, CUT, D0+.42), ring=(30, 4, 4.1), ubump=(-7, CUT, 4.65))
json.dump({k: [(q := world_to_camera_view(sc, cam, Vector(v)))[0], 1-q[1]] for k, v in pts.items()}, open(f'/tmp/w/r3/{view}.json', 'w'))
bpy.ops.render.render(write_still=True)
