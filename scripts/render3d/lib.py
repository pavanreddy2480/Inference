"""Shared look for the course's 3D images: materials, simple shapes, studio light and rendering (Blender's Cycles engine)."""
import json, math, random
import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sc = None
_meshes, _mats = {}, {}


def reset():
    global sc
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    _meshes.clear(); _mats.clear(); random.seed(3)


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in c] + [1]


# name: (colour, metal, roughness, coat, glow, see-through)
LOOK = dict(
    copper=('#d08a55', 1, .3), solder=('#d9dbe0', 1, .24), gold=('#e3b866', 1, .32), steel=('#c4c6ca', 1, .36), dark=('#34363d', .3, .45),
    board=('#1f4a3c', 0, .4, .3), boardcut=('#b9b184', 0, .7), silicon=('#5b6070', .5, .34, .2), siliconcut=('#8d94a8', .1, .5), interposer=('#a9b0c0', .4, .35),
    memory=('#1f8a80', .3, .42, .15), memorycut=('#5fb9ae', .05, .5), memorybase=('#104a4c', .4, .35), compute=('#c4603f', .15, .42, .15), computecut=('#e08a63', .05, .5),
    cache=('#4a78b0', .2, .42, .15), logic=('#e0a03a', .3, .4), plum=('#8a5a90', .15, .45, .1), blank=('#a9a7a2', .2, .5), paper=('#efe7d6', 0, .7), black=('#17181b', .1, .4, .2),
    rubber=('#25262a', 0, .7), hot=('#e02b12', 0, .5, 0, .8), light=('#ff4a2a', 0, .5, 0, 2.2), water=('#4f9fd6', 0, .2, .2), warm=('#e0563a', 0, .3, .2), oxide=('#cfe0ea', 0, .25, .3, 0, .55),
    glass=('#dfeaf0', 0, .1, .3, 0, .75), sage=('#5b8a5e', .1, .45), wire=('#e0a544', 1, .3))


def mat(n):
    if n in _mats: return _mats[n]
    col, metal, rough, coat, glow, clear = (LOOK[n] + (0, 0, 0))[:6]
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col); b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat
    if glow: b.inputs['Emission Color'].default_value = lin(col); b.inputs['Emission Strength'].default_value = glow
    if clear: b.inputs['Alpha'].default_value = 1 - clear
    _mats[n] = m
    return m


def box(x0, x1, y0, y1, z0, z1, m, bev=.04):
    """A box from corner to corner, with softly rounded edges."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); o = bpy.context.object
    o.scale = (x1 - x0, y1 - y0, z1 - z0); bpy.ops.object.transform_apply(location=False, scale=True); o.data.materials.append(mat(m))
    if bev:
        b = o.modifiers.new('b', 'BEVEL'); b.width = min(bev, .3 * min(x1 - x0, y1 - y0, z1 - z0)); b.segments = 3
    return o


def slab(cx, cy, w, d, z, h, m, bev=.04):
    return box(cx - w / 2, cx + w / 2, cy - d / 2, cy + d / 2, z, z + h, m, bev)


def many(boxes, m):
    """Many plain boxes joined into one object. Each is (x0, x1, y0, y1, z0, z1)."""
    v, f = [], []
    for x0, x1, y0, y1, z0, z1 in boxes:
        n = len(v); v += [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        f += [[n + i for i in q] for q in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
    me = bpy.data.meshes.new('many'); me.from_pydata(v, [], f); me.materials.append(mat(m))
    o = bpy.data.objects.new('many', me); sc.collection.objects.link(o)
    return o


def _prim(kind):
    if kind not in _meshes:
        if kind == 'ball': bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=1)
        else: bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=1, depth=1)
        o = bpy.context.object; bpy.ops.object.shade_auto_smooth() if kind == 'rod' else bpy.ops.object.shade_smooth()
        _meshes[kind] = o.data; o.data.materials.append(mat('copper')); bpy.data.objects.remove(o)
    return _meshes[kind]


def _put(kind, loc, m, scale):
    o = bpy.data.objects.new(kind, _prim(kind)); o.location = loc; o.scale = scale; sc.collection.objects.link(o)
    o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = mat(m)
    return o


def ball(x, y, z, r, m): return _put('ball', (x, y, z), m, (r, r, r))


def rod(a, b, r, m):
    """A round bar from point a to point b."""
    a, b = Vector(a), Vector(b); o = _put('rod', (a + b) / 2, m, (r, r, (b - a).length))
    o.rotation_euler = (b - a).to_track_quat('Z', 'Y').to_euler()
    return o


def tube(points, r, m, smooth=False):
    """A bent wire, pipe or light path through the points."""
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 5; c.use_fill_caps = True
    s = c.splines.new('NURBS' if smooth else 'POLY'); s.points.add(len(points) - 1)
    for p, q in zip(s.points, points): p.co = (*q, 1)
    if smooth: s.use_endpoint_u = True; s.order_u = 4; c.resolution_u = 16
    c.materials.append(mat(m)); o = bpy.data.objects.new('t', c); sc.collection.objects.link(o)
    return o


def grid(x0, x1, y0, y1, z, nx, ny, m, h=.05, gap=.18):
    """Raised tiles on a surface, like the blocks of a chip seen from above."""
    dx, dy = (x1 - x0) / nx, (y1 - y0) / ny
    return many([(x0 + (i + gap / 2) * dx, x0 + (i + 1 - gap / 2) * dx, y0 + (j + gap / 2) * dy, y0 + (j + 1 - gap / 2) * dy, z, z + h) for i in range(nx) for j in range(ny)], m)


def render(name, out, eye, look, lens, size, parts, floor=0, width=1800, samples=40, ratio=.62):
    """Lights the scene, renders it on a clear background and saves where each part's marker belongs (0 to 1)."""
    fl = box(-60 * size, 60 * size, -60 * size, 60 * size, floor - .2, floor, 'paper', 0); fl.is_shadow_catcher = True
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = lin('#fbf5ea'); bg.inputs[1].default_value = .8
    L = Vector(look)
    for loc, s, p, col in (((-1.5, -1.35, 2), .95, 47, '#fff3e0'), ((1.85, .35, 1.5), 1, 22, '#e8f0ff'), ((0, 2.5, 1.3), 1.6, 5, '#ffffff'), ((-.2, -2.5, .45), 1, 14, '#ffffff')):
        l = bpy.data.lights.new('l', 'AREA'); l.size = s * size; l.energy = p * size * size; l.color = lin(col)[:3]
        o = bpy.data.objects.new('l', l); o.location = L + Vector(loc) * size; o.rotation_euler = (L - o.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = eye; cam.rotation_euler = (L - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; cam.data.clip_end = 1e4
    r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6; sc.cycles.transparent_max_bounces = 16
    r.resolution_x = width; r.resolution_y = int(width * ratio); r.film_transparent = True
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .25
    r.image_settings.file_format = 'WEBP'; r.image_settings.color_mode = 'RGBA'; r.image_settings.quality = 88
    r.filepath = f'{out}/{name}.webp'
    bpy.context.view_layer.update()
    pts = {}
    for k, v in parts.items():
        q = world_to_camera_view(sc, cam, Vector(v)); pts[k] = [round(q[0], 4), round(1 - q[1], 4)]
    json.dump(pts, open(f'{out}/{name}.json', 'w'))
    if samples: bpy.ops.render.render(write_still=True)  # samples = 0 only works out the marker positions
