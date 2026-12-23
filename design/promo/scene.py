"""
The promo film's 3D set, built and rendered with Blender (bpy, Cycles on the CPU).

A wooden table at the window of a Jerusalem stone house: a phone on an oak stand, a tear-off calendar,
a siddur and a glass of tea; on Friday, two silver candlesticks. The sky in the window and the light in the
room follow the same colour stops as the app's own live sky (src/lib/sky.ts), at the same hour as the screen.

  python scene.py --shot s2 --frames 0-149 [--step 1] [--res 720x1280] [--samples 40]

Writes $PROMO_WORK/r/<shot>/NNNN.png and corners.json (where the phone's screen is in each frame, in 0..1),
so that comp.py can lay the recorded app over it.
"""
import argparse, json, math, os, random, sys
import bpy  # noqa
import bmesh
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector, Matrix, Euler

ap = argparse.ArgumentParser()
ap.add_argument('--shot', required=True)
ap.add_argument('--frames', default='0-0')
ap.add_argument('--step', type=int, default=1)
ap.add_argument('--res', default='720x1280')
ap.add_argument('--samples', type=int, default=24)
ap.add_argument('--out', default='')
A = ap.parse_args()
WORK = os.environ['PROMO_WORK']
TEX = WORK + '/tex/'
OUT = A.out or f'{WORK}/r/{A.shot}'
os.makedirs(OUT, exist_ok=True)
rnd = random.Random(5787)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = 'CYCLES'
c = S.cycles
c.device = 'CPU'; c.samples = A.samples; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'ACCURATE'; c.denoising_quality = 'BALANCED'
c.use_light_tree = True; c.caustics_reflective = c.caustics_refractive = False; c.blur_glossy = 1.0
c.max_bounces = 6; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.transmission_bounces = 6; c.transparent_max_bounces = 10
c.sample_clamp_indirect = 4.0; c.seed = 7
S.render.use_persistent_data = True
W, H = map(int, A.res.split('x'))
S.render.resolution_x, S.render.resolution_y = W, H
S.view_settings.view_transform = 'AgX'
S.view_settings.look = 'AgX - Medium High Contrast'
S.render.image_settings.file_format = 'PNG'
col = bpy.context.collection


# ------------------------------------------------------------------ materials
def srgb(h):
    h = h.lstrip('#')
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v)


class Mat:
    def __init__(s, name, base=(.8, .8, .8), rough=.5, metal=0., coat=0., **kw):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True
        s.t = s.m.node_tree; s.p = s.t.nodes['Principled BSDF']
        s.p.inputs['Base Color'].default_value = (*base, 1)
        s.p.inputs['Roughness'].default_value = rough
        s.p.inputs['Metallic'].default_value = metal
        s.p.inputs['Coat Weight'].default_value = coat
        for k, v in kw.items(): s.p.inputs[k.replace('_', ' ')].default_value = v

    def n(s, kind, **kw):
        x = s.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items():
            if k in ('operation', 'blend_type', 'data_type', 'feature', 'wave_type', 'bands_direction', 'image', 'attribute_name'): setattr(x, k, v)
            else: x.inputs[k].default_value = v
        return x

    def l(s, a, b): s.t.links.new(a, b)

    def coord(s, scale=(1, 1, 1), kind='Object'):
        tc = s.n('TexCoord'); mp = s.n('Mapping'); mp.inputs['Scale'].default_value = scale
        s.l(tc.outputs[kind], mp.inputs['Vector']); return mp.outputs[0]

    def noise(s, scale, detail=6, rough=.55, co=None, dist=0.):
        x = s.n('TexNoise', Scale=scale, Detail=detail, Roughness=rough, Distortion=dist)
        if co: s.l(co, x.inputs['Vector'])
        return x.outputs['Fac']

    def ramp(s, src, stops):
        r = s.n('ValToRGB'); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for q, (p, k) in zip(e, stops): q.position = p; q.color = (*(k if hasattr(k, '__len__') else (k,) * 3), 1)
        s.l(src, r.inputs['Fac']); return r.outputs['Color']

    def mul(s, a, b):
        x = s.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); x.inputs['Factor'].default_value = 1
        s.l(a, x.inputs[6]); s.l(b, x.inputs[7]); return x.outputs[2]

    def bump(s, h, k=.3, d=.002):
        b = s.n('Bump', Strength=k, Distance=d); s.l(h, b.inputs['Height'])
        prev = s.p.inputs['Normal'].links
        if prev: s.l(prev[0].from_socket, b.inputs['Normal'])
        s.l(b.outputs[0], s.p.inputs['Normal']); return s


def m_stone():
    m = Mat('stone', rough=.93)
    co = m.coord()
    oi = m.n('ObjectInfo')
    c0 = m.ramp(oi.outputs['Random'], [(0, srgb('#cdb48a')), (.35, srgb('#e0cba4')), (.7, srgb('#d6bb90')), (1, srgb('#eadbbd'))])
    st = m.ramp(m.noise(9, 5, .6, co), [(.3, (.70, .64, .56)), (.65, (1, 1, 1))])
    gr = m.ramp(m.noise(260, 3, .6, co), [(.35, .84), (.65, 1.05)])
    m.l(m.mul(m.mul(c0, st), gr), m.p.inputs['Base Color'])
    m.bump(m.noise(38, 9, .68, co), .85, .010)
    v = m.n('TexVoronoi', feature='SMOOTH_F1', Scale=150); m.l(co, v.inputs['Vector'])
    m.bump(v.outputs['Distance'], .45, .004)
    return m.m


def m_wood(name, dark, light, gloss=.42, scale=1.0, axis=0):
    m = Mat(name, coat=.18, Coat_Roughness=.25)
    sc = [16 * scale] * 3; sc[axis] = 1.3 * scale
    oi = m.n('ObjectInfo'); tc = m.n('TexCoord'); add = m.n('VectorMath', operation='ADD')
    sh = m.n('CombineXYZ'); k = m.n('Math', operation='MULTIPLY'); k.inputs[1].default_value = 7.0
    m.l(oi.outputs['Random'], k.inputs[0]); m.l(k.outputs[0], sh.inputs[0]); m.l(k.outputs[0], sh.inputs[1])
    m.l(tc.outputs['Object'], add.inputs[0]); m.l(sh.outputs[0], add.inputs[1])
    mp = m.n('Mapping'); mp.inputs['Scale'].default_value = sc; m.l(add.outputs[0], mp.inputs['Vector'])
    co = mp.outputs[0]
    g = m.noise(1.6, 8, .62, co, 1.4)
    f = m.noise(9, 4, .7, co, .3)
    base = m.ramp(g, [(.28, dark), (.5, tuple((a + b) / 2 for a, b in zip(dark, light))), (.72, light)])
    pores = m.ramp(f, [(.36, .55), (.5, 1.0)])
    m.l(m.mul(base, pores), m.p.inputs['Base Color'])
    m.l(m.ramp(g, [(.3, gloss + .16), (.7, gloss - .04)]), m.p.inputs['Roughness'])
    m.bump(f, .22, .0012)
    return m.m


def m_brass(name='brass', base='#c99a4a', rough=.24):
    m = Mat(name, srgb(base), rough, 1.0)
    co = m.coord()
    n = m.noise(24, 6, .6, co)
    m.l(m.ramp(n, [(.3, srgb('#8a6228')), (.6, srgb(base)), (.8, srgb('#ecc887'))]), m.p.inputs['Base Color'])
    m.l(m.ramp(n, [(.3, rough + .16), (.7, rough - .06)]), m.p.inputs['Roughness'])
    return m.m


def m_glass(name, color=(1, 1, 1), ior=1.45, shadow=.9):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    o = t.nodes.new('ShaderNodeOutputMaterial'); g = t.nodes.new('ShaderNodeBsdfGlass'); tr = t.nodes.new('ShaderNodeBsdfTransparent')
    g.inputs['Color'].default_value = (*color, 1); g.inputs['IOR'].default_value = ior; g.inputs['Roughness'].default_value = 0
    tr.inputs['Color'].default_value = (*[x * shadow for x in color], 1)
    lp = t.nodes.new('ShaderNodeLightPath'); mx = t.nodes.new('ShaderNodeMixShader')
    t.links.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); t.links.new(g.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2])
    t.links.new(mx.outputs[0], o.inputs[0]); return m


def m_image(name, img, rough=.75, **kw):
    m = Mat(name, rough=rough, **kw)
    i = m.n('TexImage', image=bpy.data.images.load(img)); uv = m.n('UVMap'); m.l(uv.outputs[0], i.inputs['Vector'])
    m.l(i.outputs['Color'], m.p.inputs['Base Color'])
    m.bump(m.noise(900, 3, .6, m.coord()), .10, .0004)
    return m.m


def emit(name, color, k):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    o = t.nodes.new('ShaderNodeOutputMaterial'); e = t.nodes.new('ShaderNodeEmission')
    e.inputs[0].default_value = (*color, 1); e.inputs[1].default_value = k; t.links.new(e.outputs[0], o.inputs[0])
    m.cycles.emission_sampling = 'NONE'; m['e'] = e.name; return m


# ------------------------------------------------------------------ geometry
def obj(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); col.objects.link(o); o.location = loc; o.rotation_euler = rot
    if mat: me.materials.append(mat)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    return o


def bev(o, w, seg=3, ang=35):
    b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(ang)
    b.harden_normals = False
    n = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); n.keep_sharp = True
    return o


def box(name, size, mat, loc=(0, 0, 0), rot=(0, 0, 0), b=.002, seg=3):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    return bev(obj(name, bm, mat, loc, rot), b, seg)


def lathe(name, prof, mat, loc=(0, 0, 0), seg=72):
    bm = bmesh.new(); rows = []
    for r, z in prof: rows.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
    for a, b in zip(rows, rows[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj(name, bm, mat, loc)
    e = o.modifiers.new('es', 'EDGE_SPLIT'); e.split_angle = math.radians(50)
    return o


def rrect(w, h, r, seg=10):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def slab(name, w, h, r, y0, y1, mat, parent=None, b=0):
    """A rounded rectangle in the XZ plane (centre at 0), from y0 (front) to y1 (back)"""
    bm = bmesh.new(); P = rrect(w, h, r)
    f = [bm.verts.new((x, y0, z)) for x, z in P]; k = [bm.verts.new((x, y1, z)) for x, z in P]
    bm.faces.new(f); bm.faces.new(k[::-1])
    for i in range(len(P)): j = (i + 1) % len(P); bm.faces.new((f[i], k[i], k[j], f[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv = bm.loops.layers.uv.new('UVMap')
    for fc in bm.faces:
        for lp in fc.loops: lp[uv].uv = (lp.vert.co.x / w + .5, lp.vert.co.z / h + .5)
    o = obj(name, bm, mat)
    if b: bev(o, b, 4, 50)
    else:
        e = o.modifiers.new('es', 'EDGE_SPLIT'); e.split_angle = math.radians(40)
    if parent: o.parent = parent
    return o


# ------------------------------------------------------------------ the room
stone = m_stone()
walnut = m_wood('table', srgb('#3a2110'), srgb('#8a5a30'), .40, 1.0, 0)
oak = m_wood('oak', srgb('#8a6236'), srgb('#c99f66'), .45, 2.2, 0)
frame_m = Mat('frame', srgb('#2c4a3c'), .5, coat=.2); frame_m.bump(frame_m.noise(60, 6, .6, frame_m.coord()), .25, .002); frame_m = frame_m.m

# the table: planks across the picture
y = -.62; i = 0
while y < .27:
    w = .118
    box(f'plank{i}', (1.7, w - .0015, .034), walnut, (rnd.uniform(-.05, .05), y + w / 2, -.017), b=.0025); y += w; i += 1

# the window: an arch in a thick stone wall
WY, OX, SPR, TH = .30, .215, .47, .24   # the wall's inner face, half the opening, where the arch springs, thickness
SILL = -.03
def stoneblock(x0, x1, z0, z1, y0=WY, y1=WY + TH, j=.004):
    box('st', (x1 - x0 - .005, y1 - y0, z1 - z0 - .005), stone, ((x0 + x1) / 2, (y0 + y1) / 2 + rnd.uniform(-j, j), (z0 + z1) / 2), (0, 0, rnd.uniform(-.006, .006)), b=.006, seg=3)
z = -.4
row = 0
while z < SPR:
    h = [.135, .115, .15, .125, .14, .12, .13, .14][row % 8]; h = min(h, SPR - z) if SPR - z < h * 1.4 else h
    for s in (-1, 1):
        cut = OX + rnd.uniform(.13, .24)
        a, b = sorted((s * OX, s * cut)); stoneblock(a, b, z, z + h)
        a, b = sorted((s * cut, s * (cut + .34))); stoneblock(a, b, z, z + h)
        a, b = sorted((s * (cut + .34), s * 1.2)); stoneblock(a, b, z, z + h)
    z += h; row += 1
N = 9  # the arch's stones
for k in range(N):
    a0, a1 = math.pi * k / N, math.pi * (k + 1) / N; r0, r1 = OX, OX + .15
    bm = bmesh.new(); g = .006
    pts = []
    for yy in (WY - (.012 if k == N // 2 else 0), WY + TH):
        ring = [(r0, a0 + g), (r1, a0 + g * .6), (r1, a1 - g * .6), (r0, a1 - g)]
        mid = [(r0, (a0 + a1) / 2)]
        pts.append([bm.verts.new((r * math.cos(a), yy, SPR + r * math.sin(a))) for r, a in ring + mid])
    f, b = pts; q = [0, 1, 2, 3, 4]
    bm.faces.new([f[t] for t in q]); bm.faces.new([b[t] for t in q[::-1]])
    for t in range(5): u = (t + 1) % 5; bm.faces.new((f[t], b[t], b[u], f[u]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bev(obj('v', bm, stone, smooth=True), .005)
box('above', (3, TH, 1.0), stone, (0, WY + TH / 2 + .02, SPR + OX + .15 + .44), b=.004)
for s in (-1, 1): box('spandrel', (1.0, TH, .5), stone, (s * (OX + .15 + .44), WY + TH / 2 + .015, SPR + .2), b=.004)
box('sill', (OX * 2 + .1, TH + .05, .05), stone, (0, WY + TH / 2 - .02, SILL - .025), b=.006)
# iron casement
GY = WY + .17
for x in (-OX + .008, 0, OX - .008): box('fr', (.014, .016, SPR + .25 - SILL), frame_m, (x, GY, (SPR + .25 + SILL) / 2), b=.002)
for zz in (SILL + .008, .20, SPR): box('fr', (OX * 2, .016, .012), frame_m, (0, GY, zz), b=.002)

# outside: the sky (the app's colour stops), hills, and the city on them
sky = bpy.data.materials.new('sky'); sky.use_nodes = True; t = sky.node_tree; t.nodes.clear()
o_ = t.nodes.new('ShaderNodeOutputMaterial'); e_ = t.nodes.new('ShaderNodeEmission'); r_ = t.nodes.new('ShaderNodeValToRGB')
tc = t.nodes.new('ShaderNodeTexCoord'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'], sp.inputs[0])

cn = t.nodes.new('ShaderNodeTexNoise'); cm = t.nodes.new('ShaderNodeMapping'); cm.inputs['Scale'].default_value = (3.2, 1, 17); cn.inputs['Detail'].default_value = 5; cn.inputs['Roughness'].default_value = .6; cn.inputs['Distortion'].default_value = .5
t.links.new(tc.outputs['Generated'], cm.inputs['Vector']); t.links.new(cm.outputs[0], cn.inputs['Vector'])
cr = t.nodes.new('ShaderNodeMapRange'); cr.inputs['From Min'].default_value = .50; cr.inputs['From Max'].default_value = .78; cr.inputs['To Max'].default_value = .20; t.links.new(cn.outputs['Fac'], cr.inputs['Value'])
cs = t.nodes.new('ShaderNodeMath'); cs.operation = 'SUBTRACT'; t.links.new(sp.outputs['Z'], cs.inputs[0]); t.links.new(cr.outputs[0], cs.inputs[1])  # a cloud takes the light of the sky lower down
t.links.new(cs.outputs[0], r_.inputs[0]); t.links.new(r_.outputs[0], e_.inputs[0]); t.links.new(e_.outputs[0], o_.inputs[0])
r_.color_ramp.elements.new(.5)
bm = bmesh.new(); vs = [bm.verts.new(p) for p in ((-40, 60, -8), (40, 60, -8), (40, 60, 42), (-40, 60, 42))]; bm.faces.new(vs)
skyo = obj('sky', bm, sky, smooth=False); skyo.visible_shadow = False; skyo.visible_diffuse = False
hillm = [Mat(f'hill{i}', (.1, .1, .1), 1.0) for i in range(3)]
citym = Mat('city', srgb('#c9b28a'), 1.0).m
winm = emit('win', srgb('#ffc877'), 0.0)
for k, (yy, base, amp, mm) in enumerate(((50, 3.6, 1.6, hillm[0]), (38, 1.5, 1.3, hillm[1]), (24, -1.6, .8, hillm[2]))):
    bm = bmesh.new(); prev = None
    for i in range(121):
        x = -30 + i * .5; hz = base + amp * (math.sin(x * .16 + k * 2.1) + .5 * math.sin(x * .37 + k)) + rnd.uniform(-.05, .05)
        a, b = bm.verts.new((x, yy, -14)), bm.verts.new((x, yy, hz))
        if prev: bm.faces.new((prev[0], a, b, prev[1]))
        prev = (a, b)
    ob = obj('hill', bm, mm.m, smooth=False); ob.visible_shadow = False
def city(yy, zf, n, lo, hi, xr):
    for _ in range(n):
        x = rnd.uniform(-xr, xr); w = rnd.uniform(.5, 1.3); h = rnd.uniform(lo, hi); z0 = zf(x)
        o = box('ct', (w, .8, h + 2), citym, (x, yy, z0 + h / 2 - 1), b=.01); o.visible_shadow = False
        for _ in range(3):
            if rnd.random() < .75:
                bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=.5)
                obj('wn', bm, winm, (x + rnd.uniform(-w * .35, w * .35), yy - .42, z0 + rnd.uniform(.1, h * .85)), (math.pi / 2, 0, 0), False).scale = (.17, .24, 1)
city(36.5, lambda x: 1.6 + 1.3 * (math.sin(x * .16 + 2.1) + .5 * math.sin(x * .37 + 1)) - .2, 46, .5, 1.5, 13)
city(22.5, lambda x: -2.3 + .8 * (math.sin(x * .16 + 4.2) + .5 * math.sin(x * .37 + 2)), 22, .4, 1.2, 8)
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=1.0)
obj('dome', bm, citym, (3.0, 36, 3.6)).visible_shadow = False

# lights
def light(name, kind, loc=(0, 0, 0), target=None, size=1., energy=1., color=(1, 1, 1)):
    d = bpy.data.lights.new(name, kind); d.energy = energy; d.color = color
    if kind == 'AREA': d.shape = 'DISK'; d.size = size
    if kind == 'SUN': d.angle = size
    if kind == 'POINT': d.shadow_soft_size = size
    o = bpy.data.objects.new(name, d); col.objects.link(o); o.location = loc
    if target is not None: o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o
cardm = bpy.data.materials.new('card'); cardm.use_nodes = True; t = cardm.node_tree; t.nodes.clear()
ko = t.nodes.new('ShaderNodeOutputMaterial'); ke = t.nodes.new('ShaderNodeEmission'); kc = t.nodes.new('ShaderNodeTexCoord'); kg = t.nodes.new('ShaderNodeTexGradient'); kg.gradient_type = 'SPHERICAL'
km = t.nodes.new('ShaderNodeMapping'); km.inputs['Location'].default_value = (.35, -.25, 0); km.inputs['Scale'].default_value = (.85, .7, 1); kr = t.nodes.new('ShaderNodeValToRGB')
kr.color_ramp.elements[0].color = (.015, .015, .018, 1); kr.color_ramp.elements[1].position = .62; kr.color_ramp.elements[0].position = .10; kr.color_ramp.elements[1].color = (1, 1, 1, 1)
t.links.new(kc.outputs['Object'], km.inputs[0]); t.links.new(km.outputs[0], kg.inputs[0]); t.links.new(kg.outputs['Fac'], kr.inputs[0]); t.links.new(kr.outputs[0], ke.inputs[0]); t.links.new(ke.outputs[0], ko.inputs[0])
cardm.cycles.emission_sampling = 'NONE'
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1.6)
card = obj('card', bm, cardm, (0, -1.9, .7), (math.pi / 2, 0, 0), False)
for q in ('visible_camera', 'visible_diffuse', 'visible_shadow', 'visible_transmission'): setattr(card, q, False)
sun = light('sun', 'SUN', size=math.radians(1.6))
portal = light('win', 'AREA', (0, WY + TH + .12, .38), (0, -.1, .1), .75); portal.visible_camera = False
fill = light('fill', 'AREA', (-.55, -1.15, .75), (0, .05, .12), 1.1); fill.visible_camera = False; fill.visible_glossy = False
key = light('key', 'AREA', (.75, -.75, .85), (0, .0, .1), .5); key.visible_camera = False; key.visible_glossy = False
world = bpy.data.worlds.new('w'); S.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']


# time of day: the app's colour stops, and the room's light at each
def stop(h, a, b, d, sunc, sune, az, el, port, fillk, amb, citylit):
    return (h, [*srgb(a), *srgb(b), *srgb(d), *srgb(sunc), sune, az, el, port, fillk, *srgb(amb), citylit])
import re
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/lib/sky.ts')).read()
def appstop(n):
    return re.findall(r'#[0-9a-fA-F]{6}', re.search(r'const ' + n + r' = S\((.*?)\)', _src).group(1))
AS = {n: appstop(n) for n in ('NIGHT', 'DAWN', 'SUNRISE', 'MORNING', 'AFTERNOON', 'SUNSET', 'DUSK')}
T = [
    #    hour     sky                 sun colour  power  az   el   window fill  ambient  city lights
    stop(15.5, *AS['AFTERNOON'], '#ffd9a0', 5.6, -17, 17, 5.0, 3.4, '#8fa0b8', .0),
    stop(16.45, *AS['SUNSET'], '#ffac60', 7.5, -15, 12, 3.6, 3.4, '#8a7a90', .15),
    stop(16.74, *AS['SUNSET'], '#ff8a48', 4.6, -13, 8.5, 3.0, 2.9, '#75688a', .4),
    stop(16.95, *AS['DUSK'], '#ff6030', .0, -12, 6, 2.0, 2.3, '#4a4a78', 1.0),
    stop(17.6, *AS['NIGHT'], '#8fa8e0', .0, 10, 40, .7, 1.2, '#1c2448', 1.6),
    stop(18.2, *AS['NIGHT'], '#9ab4f0', .35, -20, 38, .6, 1.1, '#182042', 1.6),
    stop(27.0, *AS['NIGHT'], '#9ab4f0', .35, 25, 34, .6, 1.0, '#182042', .7),
    stop(29.4, *AS['NIGHT'], '#9ab4f0', .0, 30, 20, .7, 1.1, '#1c2448', .8),
    stop(30.1, *AS['DAWN'], '#ff9a5a', .0, 12, 7, 1.8, 1.6, '#50506e', .4),
    stop(30.65, *AS['SUNRISE'], '#ff9c50', 3.6, 13, 9, 3.4, 2.4, '#8a7a88', .0),
    stop(31.4, *AS['SUNRISE'], '#ffc07a', 6.5, 15, 14, 4.6, 3.0, '#93a0b8', .0),
    stop(32.4, *AS['MORNING'], '#ffe2b4', 7.0, 18, 23, 6.0, 3.8, '#a4b8d4', .0),
]
BASE = {k: AS[k] for k in AS}


def at(h, table=T):
    if h <= table[0][0]: return table[0][1]
    for (a, x), (b, y_) in zip(table, table[1:]):
        if a <= h <= b:
            f = (h - a) / (b - a); return [p + (q - p) * f for p, q in zip(x, y_)]
    return table[-1][1]


CARD = .75
def set_time(h, fillmul=1.0, lampwarm=0.0):
    v = at(h)
    top, mid, bot, sc = v[0:3], v[3:6], v[6:9], v[9:12]; pw, az, el, port, fk = v[12:17]; amb = v[17:20]; cl = v[20]
    el3 = r_.color_ramp.elements
    el3[0].position, el3[1].position, el3[2].position = .25, .42, .74
    for q, k in zip(el3, (bot, mid, top)): q.color = (*k, 1)
    e_.inputs[1].default_value = 1.5
    lum = sum(bot) / 3
    for m, a in zip(hillm, (.62, .36, .16)):
        m.p.inputs['Base Color'].default_value = (0, 0, 0, 1); m.p.inputs['Specular IOR Level'].default_value = 0
        k = [a * (.55 * b_ + .45 * mm) for b_, mm in zip(bot, mid)]; g = srgb('#2a5a48')
        k = [x * .8 + .25 * g_ * lum for x, g_ in zip(k, g)]
        m.p.inputs['Emission Color'].default_value = (*k, 1); m.p.inputs['Emission Strength'].default_value = 1.3
    cp = citym.node_tree.nodes['Principled BSDF']
    cp.inputs['Base Color'].default_value = (0, 0, 0, 1); cp.inputs['Emission Color'].default_value = (*[.30 * b_ + .06 * s_ * min(1, pw) for b_, s_ in zip(bot, sc)], 1); cp.inputs['Emission Strength'].default_value = 1.2
    winm.node_tree.nodes[winm['e']].inputs[1].default_value = cl * 3.2
    sun.data.energy = pw * 1.5; sun.data.color = sc
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
    sun.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    portal.data.energy = port * 2.1; portal.data.color = [.35 + .65 * x / max(max(mid), 1e-4) for x in mid]
    wm = srgb('#ffb060'); f = min(1, cl * .7 + lampwarm)
    fill.data.energy = fk * 1.5 * fillmul; fill.data.color = [a_ * (1 - f) + b_ * f for a_, b_ in zip((.92, .95, 1.0), wm)]
    key.data.energy = fk * .8 * fillmul; key.data.color = [a_ * (1 - f) + b_ * f for a_, b_ in zip((1, .95, .88), wm)]
    ke.inputs[1].default_value = fk * .30 * fillmul * CARD
    bg.inputs[0].default_value = (*amb, 1); bg.inputs[1].default_value = .22


# ------------------------------------------------------------------ the phone, on its stand
SW, SH = .0700, .0700 * 844 / 390
PW, PH, PD = SW + .0046, SH + .0046, .0079
SR_ = .0092  # the screen's corner radius; the glass and the frame are concentric with it
root = bpy.data.objects.new('phone', None); col.objects.link(root)
steel = Mat('steel', srgb('#8d8a84'), .30, 1.0, Anisotropic=.4); steel.bump(steel.noise(1400, 2, .5, steel.coord((1, 1, .02))), .04, .0002); steel = steel.m
chrome = Mat('chrome', srgb('#c9c6c0'), .12, 1.0).m
dark = Mat('dark', (.002, .002, .002), .6).m
slab('body', PW, PH, SR_ + .0023, .0006, PD, steel, root, .0022)
slab('chamfer', PW - .0008, PH - .0008, SR_ + .0019, .0002, .0012, chrome, root, .0004)
slab('gap', PW - .0016, PH - .0016, SR_ + .0015, .00005, .0008, dark, root)
# One sheet of glass over the whole face. The camera sees only what it reflects, over black: the app is added
# underneath in comp.py, so the room's reflections run on, unbroken, from the bezel over the picture. Every other
# ray sees the app itself (this frame's picture), so its light falls on the stand and the table.
gm = bpy.data.materials.new('face'); gm.use_nodes = True; t = gm.node_tree
gp = t.nodes['Principled BSDF']; gp.inputs['Base Color'].default_value = (.0015, .0015, .0018, 1); gp.inputs['Roughness'].default_value = .045; gp.inputs['IOR'].default_value = 1.5
go = [n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'][0]
gi = t.nodes.new('ShaderNodeTexImage'); gu = t.nodes.new('ShaderNodeUVMap'); ge = t.nodes.new('ShaderNodeEmission'); gx = t.nodes.new('ShaderNodeMixShader'); gl_ = t.nodes.new('ShaderNodeLightPath')
gi.extension = 'CLIP'; t.links.new(gu.outputs[0], gi.inputs[0]); t.links.new(gi.outputs[0], ge.inputs[0]); ge.inputs[1].default_value = 1.0
t.links.new(gl_.outputs['Is Camera Ray'], gx.inputs[0]); t.links.new(ge.outputs[0], gx.inputs[1]); t.links.new(gp.outputs[0], gx.inputs[2]); t.links.new(gx.outputs[0], go.inputs[0])
slab('face', PW - .0020, PH - .0020, SR_ + .0013, -.0005, .0006, gm, root, .00045)
for zz, hh in ((.030, .011), (.012, .019)):  # the side buttons
    o = box('btn', (.0011, .0026, hh), steel, (PW / 2 + .0002, PD * .55, zz), b=.0005); o.parent = root
_ui = {}
def screen(shot, i, k=1.0):
    """The app's frame i as the light of the screen"""
    import glob as g
    n = len(g.glob(f'{WORK}/ui/{shot}/*.jpg'))
    p = f'{WORK}/ui/{shot}/{max(0, min(n - 1, int(round(i)))):04d}.jpg'
    old = gi.image; gi.image = bpy.data.images.load(p)
    if old: bpy.data.images.remove(old)
    ge.inputs[1].default_value = .85 * k
TILT = math.radians(-13)
root.rotation_euler = (TILT, 0, 0); root.location = (0, -.012, .021 + PH / 2 * math.cos(TILT))
box('stand', (.092, .070, .016), oak, (0, .012, .008), b=.004, seg=4)
box('lip', (.092, .008, .010), oak, (0, -.0385, .020), b=.003, seg=4)
box('back', (.050, .009, .095), oak, (0, .024, .058), (TILT, 0, 0), b=.004, seg=4)


def corners(cam):
    bpy.context.view_layer.update()
    out = []
    for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1)):
        p = root.matrix_world @ Vector((x * SW / 2, -.0006, z * SH / 2)); q = world_to_camera_view(S, cam, p); out.append((q.x, 1 - q.y))
    ax = cam.matrix_world.to_quaternion() @ Vector((0, 0, -1)); L = cd.lens / 1000; fd = cd.dof.focus_distance; coc = []
    for z in (1, 0, -1):   # the circle of confusion at the screen's top, middle and foot, in heights of the picture
        d = (root.matrix_world @ Vector((0, -.0006, z * SH / 2)) - cam.location).dot(ax); coc.append(abs(d - fd) / d * L * L / (cd.dof.aperture_fstop * (fd - L)) / .036)
    return out + [coc[:2], [coc[2], 0]]


# ------------------------------------------------------------------ the tear-off calendar
CW, CH_ = .086, .1016
cal = bpy.data.objects.new('cal', None); col.objects.link(cal)
_d = 18 if A.shot in ('s1', 's2') else 19   # Tuesday's page is torn to in the opening; from the night on it is Wednesday
paper19, paper20 = m_image('pa', TEX + f'p{_d}.png'), m_image('pb', TEX + f'p{_d + 1}.png')
for m in (paper19,):  # light through the lifted page
    m.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value = 0
edge = Mat('edge', srgb('#e9dfc6'), .9); ew = edge.n('TexWave', wave_type='BANDS', bands_direction='Y', Scale=900); edge.l(edge.coord(), ew.inputs['Vector'])
edge.l(edge.ramp(ew.outputs['Fac'], [(0, srgb('#b9a985')), (.5, srgb('#efe6cf'))]), edge.p.inputs['Base Color']); edge = edge.m
green = Mat('cloth', srgb('#1e5a45'), .62, Sheen_Weight=.3)
gv = green.n('TexVoronoi', Scale=1500); green.l(green.coord((1, .4, 1)), gv.inputs['Vector']); green.bump(gv.outputs['Distance'], .35, .0006); green = green.m
brass = m_brass()
padd = .016
o = box('pad', (CW, padd, CH_), edge, (0, padd / 2 + .0004, 0), b=.0004, seg=1); o.parent = cal
def sheet(name, mat, yy):
    bm = bmesh.new(); nx, nz = 36, 44; uv = bm.loops.layers.uv.new('UVMap')
    g = [[bm.verts.new((CW * (i / nx - .5), yy, CH_ * (j / nz - .5))) for i in range(nx + 1)] for j in range(nz + 1)]
    for j in range(nz):
        for i in range(nx):
            f = bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
            for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[uv].uv = (a / nx, b / nz)
    o = obj(name, bm, mat); o.parent = cal; return o
pg20 = sheet('pg20', paper20, 0)
pg19 = sheet('pg19', paper19, -.0004)
rest = [v.co.copy() for v in pg19.data.vertices]
o = box('head', (CW + .006, padd + .007, .024), green, (0, padd / 2 - .001, CH_ / 2 + .008), b=.003, seg=4); o.parent = cal
o = box('board', (CW + .006, .004, CH_ + .036), green, (0, padd + .003, .002), b=.0015); o.parent = cal
for s in (-1, 1):  # the icon's two rings
    bm = bmesh.new(); rows = []
    R, r = .0095, .0021
    for a in range(48):
        th = 2 * math.pi * a / 48; rows.append([bm.verts.new((r * math.cos(p), (R + r * math.sin(p)) * math.cos(th), (R + r * math.sin(p)) * math.sin(th))) for p in [2 * math.pi * k / 16 for k in range(16)]])
    for a in range(48):
        for k in range(16): bm.faces.new((rows[a][k], rows[a][(k + 1) % 16], rows[(a + 1) % 48][(k + 1) % 16], rows[(a + 1) % 48][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj('ring', bm, brass, (s * .021, padd / 2 - .001, CH_ / 2 + .020)); o.parent = cal
cal_foot = box('calstand', (CW + .012, .044, .014), oak, (0, .010, -CH_ / 2 - .020), b=.004); cal_foot.parent = cal
cal.rotation_euler = (math.radians(-8), 0, 0)
CALZ = CH_ / 2 + .028


def tear(p):
    """p 0..1: the page curls up from its lower corner, rips along the top, and flies off to the upper right"""
    ss = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(max(0, min(1, (x - a) / (b - a))))
    lift = ss(0, .55, p) ; rip = ss(.42, .66, p); fly = max(0, (p - .60) / .40)
    th = math.radians(62 - 30 * lift)            # the axis of the roll
    d = Vector((math.cos(th), 0, math.sin(th)))  # the direction the roll travels in (from the lower left up)
    lo = min(v.dot(d) for v in rest); hi = max(v.dot(d) for v in rest)
    front = lo + (hi - lo) * (lift * .80); R = .016 + .026 * lift
    out = []
    for v in rest:
        s = v.dot(d); q = v.copy()
        if s < front:   # this part of the page is already on the roll
            a = min((front - s) / R, 2.5); rem = (front - s) - a * R
            pos = front - R * math.sin(a) - rem * math.cos(a); dep = R * (1 - math.cos(a)) + rem * math.sin(a)
            q = v + d * (pos - s); q.y = v.y - dep
        if rip > 0:     # torn free from left to right, along the perforation
            u = v.x / CW + .5; k = ss(u * .7, u * .7 + .3, rip)
            q.y -= .004 * k; q.z -= .003 * k
            q.z += .0007 * math.sin(v.x * 2600) * (1 if v.z > CH_ / 2 - .0025 else 0) * k
        out.append(q)
    if fly:
        c0 = sum(out, Vector()) / len(out)
        rot = Euler((-1.5 * fly, .9 * fly, .8 * fly)).to_matrix(); mv = Vector((.15 * fly + .10 * fly ** 2, -.10 * fly - .16 * fly ** 2, .05 * fly + .16 * fly ** 2))
        out = [rot @ (q - c0) + c0 + mv for q in out]
    pg19.data.vertices.foreach_set('co', [x for q in out for x in q]); pg19.data.update()
    pg19.hide_render = p >= 1


# ------------------------------------------------------------------ the siddur and the glass of tea
leather = Mat('leather', srgb('#4a1f18'), .5, coat=.12, Coat_Roughness=.4)
im = leather.n('TexImage', image=bpy.data.images.load(TEX + 'siddur.png')); im.image.colorspace_settings.name = 'Non-Color'
leather.l(leather.n('UVMap').outputs[0], im.inputs['Vector'])
mx = leather.n('Mix', data_type='RGBA'); leather.l(im.outputs['Color'], mx.inputs['Factor']); mx.inputs[6].default_value = (*srgb('#4a1f18'), 1); mx.inputs[7].default_value = (*srgb('#d9ac58'), 1)
leather.l(mx.outputs[2], leather.p.inputs['Base Color']); leather.l(im.outputs['Color'], leather.p.inputs['Metallic'])
leather.bump(leather.noise(420, 4, .6, leather.coord()), .3, .0008); leather = leather.m
sid = bpy.data.objects.new('sid', None); col.objects.link(sid)
BW, BH, BT = .098, .140, .032
for zz in (BT - .0015, .0015):
    o = box('cover', (BW, BH, .003), None, (0, 0, zz), b=.001); o.data.materials.append(leather); o.parent = sid
    uv = o.data.uv_layers.new(name='UVMap')
    for l in o.data.loops: v = o.data.vertices[l.vertex_index].co; uv.data[l.index].uv = (v.x / BW + .5, v.y / BH + .5)
gilt = Mat('gilt', srgb('#d8b878'), .5, .35); gw = gilt.n('TexWave', wave_type='BANDS', bands_direction='Z', Scale=700); gilt.l(gilt.coord(), gw.inputs['Vector']); gilt.bump(gw.outputs['Fac'], .3, .0006)
o = box('pages', (BW - .006, BH - .006, BT - .006), gilt.m, (-.0015, 0, BT / 2), b=.0005); o.parent = sid
o = box('spine', (.005, BH, BT), leather, (BW / 2 - .001, 0, BT / 2), b=.002); o.parent = sid

tea = bpy.data.objects.new('tea', None); col.objects.link(tea)
gl = m_glass('glass'); tm = m_glass('teaL', (.86, .36, .08), 1.33, .95)
o = lathe('gls', [(0, .001), (.024, .001), (.026, .003), (.031, .085), (.0318, .0855), (.0322, .085), (.0296, .085), (.0245, .008), (0, .007)], gl); o.parent = tea
o = lathe('liq', [(0, .0068), (.0247, .0078), (.0287, .066), (0, .066)], tm); o.parent = tea
o = lathe('saucer', [(0, -.004), (.030, -.004), (.050, .003), (.052, .0045), (.050, .0052), (.030, -.0015), (0, -.0015)], brass); o.parent = tea
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=.019, radius2=.019, depth=.004)
lem = Mat('lemon', srgb('#f0c53a'), .4, Transmission_Weight=.25); o = obj('lemon', bm, lem.m, (.004, 0, .064), (.5, .35, 0)); o.parent = tea; bev(o, .001)

# ------------------------------------------------------------------ the candlesticks
silver = Mat('silver', srgb('#d8d6d2'), .16, 1.0); sn = silver.noise(30, 6, .6, silver.coord()); silver.l(silver.ramp(sn, [(.3, .30), (.7, .12)]), silver.p.inputs['Roughness']); silver = silver.m
wax = Mat('wax', srgb('#f6ecd4'), .45, Subsurface_Weight=.5, Subsurface_Scale=.01).m; wax.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value = (1, .5, .25)
wick = Mat('wick', (.02, .015, .01), .9).m
flm = bpy.data.materials.new('flame'); flm.use_nodes = True; t = flm.node_tree; t.nodes.clear()
fo = t.nodes.new('ShaderNodeOutputMaterial'); fe = t.nodes.new('ShaderNodeEmission'); ft = t.nodes.new('ShaderNodeBsdfTransparent'); fm = t.nodes.new('ShaderNodeMixShader')
fc = t.nodes.new('ShaderNodeTexCoord'); fs = t.nodes.new('ShaderNodeSeparateXYZ'); fr = t.nodes.new('ShaderNodeValToRGB'); lw = t.nodes.new('ShaderNodeLayerWeight'); lr = t.nodes.new('ShaderNodeValToRGB')
t.links.new(fc.outputs['Generated'], fs.inputs[0]); t.links.new(fs.outputs['Z'], fr.inputs[0]); t.links.new(fr.outputs[0], fe.inputs[0]); fe.inputs[1].default_value = 6.5
for q, (p, k) in zip((fr.color_ramp.elements[0], fr.color_ramp.elements[1], fr.color_ramp.elements.new(.22), fr.color_ramp.elements.new(.6)), ((0, (.10, .12, .5)), (1, (1, .36, .06)), (.22, (1, .50, .14)), (.6, (1, .72, .34)))): q.position = p; q.color = (*k, 1)
els = sorted(fr.color_ramp.elements, key=lambda q: q.position)
lw.inputs[0].default_value = .5; t.links.new(lw.outputs['Facing'], lr.inputs[0]); lr.color_ramp.elements[0].color = (1, 1, 1, 1); lr.color_ramp.elements[0].position = .35; lr.color_ramp.elements[1].color = (0, 0, 0, 1); lr.color_ramp.elements[1].position = .95
t.links.new(lr.outputs[0], fm.inputs[0]); t.links.new(ft.outputs[0], fm.inputs[1]); t.links.new(fe.outputs[0], fm.inputs[2]); t.links.new(fm.outputs[0], fo.inputs[0])
sticks = []
CZ = .118
def stick(x, yy):
    r = bpy.data.objects.new('stick', None); col.objects.link(r); r.location = (x, yy, 0)
    P = [(0, 0), (.034, 0), (.035, .003), (.030, .007), (.020, .011), (.011, .016), (.0075, .024), (.0085, .030), (.013, .036), (.0145, .042), (.011, .049), (.0062, .056), (.0055, .070), (.0072, .076), (.0105, .081), (.0072, .086), (.0058, .094), (.0075, .100), (.016, .106), (.0175, .109), (.0165, .110), (.0118, .109), (.0118, .118), (.0125, .1195), (.0105, .1195), (.0100, .112), (0, .112)]
    lathe('stk', P, silver).parent = r
    lathe('cnd', [(0, .110), (.0098, .110), (.0097, CZ + .058), (.0088, CZ + .0605), (.005, CZ + .0590), (0, CZ + .0585)], wax).parent = r
    lathe('wck', [(0, CZ + .058), (.0007, CZ + .058), (.0006, CZ + .0665), (0, CZ + .067)], wick, seg=10).parent = r
    f = lathe('flm', [(0, 0), (.0022, .0010), (.0040, .0045), (.0046, .0085), (.0042, .0130), (.0029, .0190), (.0013, .0250), (0, .0295)], flm, (0, 0, CZ + .0605), 32); f.parent = r; f.visible_shadow = False; f.visible_diffuse = False
    l = light('cl', 'POINT', (0, 0, CZ + .073), size=.006, energy=0, color=srgb('#ff9c48')); l.parent = r
    sticks.append((r, f, l)); return r
stick(-.088, .105); stick(.088, .105)


def flames(k, fr_):
    """k: 0..1 for each candle; a slow breathing flicker"""
    for i, ((r, f, l), on) in enumerate(zip(sticks, k)):
        n = 1 + .07 * math.sin(fr_ * .31 + i * 2) + .05 * math.sin(fr_ * .73 + i * 4.1) + .03 * math.sin(fr_ * 1.37 + i)
        f.hide_render = on <= .02; f.scale = (.6 + .4 * on, .6 + .4 * on, max(.05, on) * n)
        f.rotation_euler = (.05 * math.sin(fr_ * .17 + i), .07 * math.sin(fr_ * .21 + i * 1.7), 0)
        l.data.energy = 1.15 * on * n


# ------------------------------------------------------------------ the camera
cd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cd); col.objects.link(cam); S.camera = cam
cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 36; cd.dof.use_dof = True; cd.clip_start = .01; cd.clip_end = 200
def look(loc, tgt, lens, focus=None, f=4.0, roll=0):
    cam.location = loc; q = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y'); cam.rotation_euler = (q @ Euler((0, 0, roll)).to_quaternion()).to_euler()
    cd.lens = lens; cd.dof.focus_distance = (Vector(focus if focus is not None else tgt) - Vector(loc)).dot(q @ Vector((0, 0, -1))); cd.dof.aperture_fstop = f
def ease(x): x = max(0, min(1, x)); return x * x * (3 - 2 * x)
def lerp(a, b, f): return tuple(p + (q - p) * f for p, q in zip(a, b)) if hasattr(a, '__len__') else a + (b - a) * f
def hide(e, on=True):
    for o in [e, *e.children_recursive]: o.hide_render = on
def place(cal_=None, sid_=None, tea_=None, candles=False, phone=True):
    hide_phone(not phone)
    for e, v in ((cal, cal_), (sid, sid_), (tea, tea_)):
        hide(e, v is None)
        if v: e.location = v[0]; e.rotation_euler = (e.rotation_euler[0], 0, v[1])
    for r, f, l in sticks: hide(r, not candles)
def hide_phone(on=True):
    hide(root, on)
    for n in ('stand', 'lip', 'back'): bpy.data.objects[n].hide_render = on

SET = dict(cal_=((-.098, .085, CALZ), .30), sid_=((.112, .012, 0), -.28), tea_=((.090, .150, .004), 0))


def s1(f):
    place(phone=False, cal_=((0, 0, CALZ), .06), sid_=((.135, .13, 0), -.35), tea_=((-.105, .13, .004), 0))
    set_time(31.15 + .45 * f / 149, 1.3); flames((0, 0), f)
    tear((f - 34) / 44 if f >= 34 else .10 * ease(f / 34) * .9)
    k = ease(f / 150); look(lerp((.035, -.43, .135), (.012, -.375, .118), k), lerp((0, 0, .098), (0, 0, .096), k), 46, (0, -.004, .08), 5.0)


def s2(f):
    screen('s2', f); place(**SET); tear(1); set_time(15.2 + 1.45 * f / 149, 1.2); flames((0, 0), f)
    k = ease(f / 149); look(lerp((-.055, -.56, .185), (-.004, -.312, .150), k), lerp((0, .02, .150), (0, 0, .143), k), lerp(46, 62, k), (0, -.012, .1), lerp(4.5, 10, k))


def s3(f):
    screen('s3', f); place(**SET); tear(1); flames((0, 0), f)
    u = f / 149; set_time(31 - 6.95 * (1 - u) ** 2.2)
    k = ease(u); look(lerp((-.004, -.312, .150), (.045, -.50, .160), k), lerp((0, 0, .143), (0, 0, .140), k), lerp(62, 50, k), (0, -.012, .1), lerp(10, 5.0, k))


def s4(f):
    screen('s4', f); place(**SET); tear(1); set_time(32.35); flames((0, 0), f)
    k = f / 149; look(lerp((.030, -.345, .165), (.004, -.318, .152), k), lerp((0, 0, .142), (0, 0, .141), k), 58, (0, -.012, .1), 9.0)


def close(ui, f, l0, l1, tgt, h=32.4, lens=64, fs=10, roll=0, fm=1.0):
    k = f / 74; screen(ui, f); place(**SET); tear(1); set_time(h, fm); flames((0, 0), 0); look(lerp(l0, l1, k), tgt, lens, (0, -.012, .11), fs, roll)
def s5a(f): close('s5a', f, (-.100, -.312, .170), (-.066, -.300, .166), (.002, 0, .139), roll=.012)
def s5b(f): close('s5b', f, (.100, -.312, .160), (.068, -.298, .158), (-.002, 0, .139), 32.0, roll=-.012)
def s5c(f): close('s5c', f, (.030, -.305, .200), (.004, -.295, .190), (0, 0, .137), 32.4, 62)
def s5d(f): close('s5d', f, (-.085, -.315, .135), (-.050, -.302, .140), (.001, 0, .140), 16.40, fm=1.5)


def s6(f):
    """The brass astrolabe on the table: the shot about accuracy"""
    global astro
    if 'astro' not in globals(): astro = build_astrolabe()
    place(phone=False, sid_=((.150, .16, 0), -.35), tea_=((-.12, .17, .004), 0)); tear(1); set_time(31.6); flames((0, 0), f)
    k = f / 119; astro.rotation_euler = (0, 0, .30 - .42 * k)
    look(lerp((-.07, -.215, .270), (.05, -.190, .245), ease(k)), (0, .030, .004), 46, (0, -.01, .006), 4.5)


def build_astrolabe():
    g = {}
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../icon-3d/astrolabe.py')).read()
    a = src.index('# ---------- materials'); b = src.index('# ---------- backdrop')
    src = src[a:b].replace("'כ״ה', 0.80", "'כ׳', 0.86").replace("gold if i == 0", "gold if i == 1")
    before = set(bpy.data.objects); os.environ['ICON_FONT_DIR'] = WORK + '/tex'
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../icon-3d'))
    exec('from lib3d import *\nimport math, bpy\n' + src, g)
    root_ = bpy.data.objects.new('astro', None); col.objects.link(root_)
    for o in set(bpy.data.objects) - before - {root_}:
        if not o.parent: o.parent = root_
    root_.scale = (.062,) * 3; root_.location = (0, 0, .0062); return root_


def s7(f):
    """Friday: the light goes down, the screen goes dark, the candles are lit"""
    place(sid_=((.150, .20, 0), -.35), candles=True); tear(1); hide(cal)
    set_time(lerp(16.05, 17.05, ease((f - 20) / 130)), 1 - .55 * ease((f - 60) / 70), .5 * ease((f - 60) / 60))
    screen('s7', f, 1 - ease((f - 66) / 14)); flames((ease((f - 92) / 16), ease((f - 106) / 16)), f)
    k = ease(f / 209); look(lerp((.0, -.385, .155), (0, -.60, .165), k), lerp((0, 0, .138), (0, .03, .148), k), lerp(52, 46, k), lerp((0, -.012, .1), (0, .09, .19), ease((f - 88) / 26)), lerp(7.0, 4.0, ease((f - 60) / 40)))


def s8(f):
    """The end card: the app's icon as an object, on brand green"""
    global icon
    if 'icon' not in globals():
        for o in list(bpy.data.objects):
            if o.type in ('MESH', 'LIGHT'): o.hide_render = True
        icon = build_icon()
    k = f / 119
    look(lerp((-.12, -.70, .16), (.02, -.67, .09), ease(k)), (0, 0, -.128), 46, (0, -.02, -.05), 9)


def build_icon():
    g = Mat('green_bg', srgb('#154437'), .7).m
    cream = Mat('cream', srgb('#F6EFE2'), .42, coat=.25); cream.bump(cream.noise(700, 3, .6, cream.coord()), .06, .0004); cream = cream.m
    tan = Mat('tan', srgb('#E0D3B4'), .5, coat=.2).m
    ink = Mat('ink', srgb('#17513c'), .4, coat=.3).m
    silk = Mat('silk', srgb('#E2A436'), .38, Sheen_Weight=.5, Anisotropic=.6); sw = silk.n('TexWave', wave_type='BANDS', bands_direction='Z', Scale=420); silk.l(silk.coord(), sw.inputs['Vector']); silk.bump(sw.outputs['Fac'], .12, .0004); silk = silk.m
    # a seamless wall and floor
    bm = bmesh.new(); prof = [(-2, -.13), (.10, -.13)] + [(.10 + .3 * math.sin(a_), .17 - .3 * math.cos(a_)) for a_ in [math.pi / 2 * i / 16 for i in range(17)]] + [(.40, 3)]
    rows = [[bm.verts.new((x, yy, zz)) for yy, zz in prof] for x in (-3, 3)]
    for i in range(len(prof) - 1): bm.faces.new((rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]))
    obj('cyc', bm, g)
    r = bpy.data.objects.new('icon', None); col.objects.link(r)
    W_, H_ = .152, .139
    slab('ib', W_, H_, .018, 0, .030, cream, r, .0035)
    # the header: the same rounded block, kept above a line
    bm = bmesh.new(); R = .018; zc = H_ / 2 - .036
    P = [q for q in rrect(W_ + .0008, H_ + .0008, R) if q[1] > zc] ; P = P + [(-W_ / 2 - .0004, zc), (W_ / 2 + .0004, zc)]
    f = [bm.verts.new((x, -.0016, zz)) for x, zz in P]; k = [bm.verts.new((x, .0306, zz)) for x, zz in P]; bm.faces.new(f); bm.faces.new(k[::-1])
    for i in range(len(P)): j = (i + 1) % len(P); bm.faces.new((f[i], k[i], k[j], f[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = obj('ih', bm, tan); bev(o, .0016, 3, 50); o.parent = r
    for x in (-.0318, .0355):
        bm = bmesh.new(); rows = []; path_ = []
        for i in range(33): th = math.pi * 2 * i / 32; path_.append((.012 - .0185 * math.cos(th), H_ / 2 + .0035 + .0165 * math.sin(th)))
        for i, (yy, zz) in enumerate(path_[:-1]):
            th = math.pi * 2 * i / 32; rows.append([bm.verts.new((x + .0050 * math.cos(p_), yy - .0050 * math.sin(p_) * math.cos(th), zz + .0050 * math.sin(p_) * math.sin(th))) for p_ in [2 * math.pi * q / 20 for q in range(20)]])
        for i in range(32):
            for q in range(20): bm.faces.new((rows[i][q], rows[i][(q + 1) % 20], rows[(i + 1) % 32][(q + 1) % 20], rows[(i + 1) % 32][q]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); obj('ir', bm, cream).parent = r
    # the ribbon: silk, over the top edge and down the front
    bm = bmesh.new(); xa, xb = .049, .066; pts = [(.022, H_ / 2 + .0022), (.004, H_ / 2 + .0030), (-.002, H_ / 2 + .0008)] + [(-.0040 - .0022 * math.sin(i / 14 * 5) - .003 * i / 14, H_ / 2 - .004 - .074 * i / 14) for i in range(15)]
    L = [(bm.verts.new((xa, yy, zz)), bm.verts.new(((xa + xb) / 2, yy - .0004, zz)), bm.verts.new((xb, yy, zz))) for yy, zz in pts]
    for q in (0, 2): L[-1][q].co.z -= .0075
    for u, v in zip(L, L[1:]):
        bm.faces.new((u[0], u[1], v[1], v[0])); bm.faces.new((u[1], u[2], v[2], v[1]))
    o = obj('ribbon', bm, silk); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .0009; su = o.modifiers.new('u', 'SUBSURF'); su.levels = su.render_levels = 2; o.parent = r
    for e_ in bpy.data.meshes['ribbon'].edges: pass
    # the date, raised from the page
    cu = bpy.data.curves.new('d', 'FONT'); cu.body = '\u05d5\u05f4\u05d8'; cu.font = bpy.data.fonts.load(TEX + 'frank-900.ttf'); cu.size = .072; cu.extrude = .0016; cu.bevel_depth = .0004; cu.align_x = 'CENTER'
    t_ = bpy.data.objects.new('d', cu); col.objects.link(t_); cu.materials.append(ink); t_.rotation_euler = (math.pi / 2, 0, 0); t_.location = (-.012, -.0014, -.043); t_.parent = r
    r.location = (0, 0, -.13 + H_ / 2); r.rotation_euler = (0, 0, -.16)
    light('k', 'AREA', (-.45, -.55, .62), (0, 0, 0), .30, 8, (1, .90, .76))
    light('rm', 'AREA', (.55, .10, .55), (0, 0, 0), .25, 7, (1, .82, .58)); light('fl', 'AREA', (.5, -.9, .3), (0, 0, 0), .9, 2.2, (.85, .95, 1)); light('bgl', 'AREA', (0, -.2, 1.1), (0, .4, .25), .5, 3.5, (1, .95, .85))
    bg.inputs[0].default_value = (*srgb('#2a6e56'), 1); bg.inputs[1].default_value = .25
    return r


if A.shot == 'none': raise SystemExit
fn = globals()[A.shot]
F = []
for q in A.frames.split(','):
    q, _, st = q.partition(':'); a, _, b = q.partition('-'); F += range(int(a), int(b or a) + 1, int(st or A.step))
C = {}
for f in F:
    fn(f); C[f] = corners(cam)
    json.dump(C, open(f'{OUT}/corners.json', 'w'))
    p = f'{OUT}/{f:04d}.png'
    if os.path.exists(p): continue
    S.render.filepath = p; bpy.ops.render.render(write_still=True)
