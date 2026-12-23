"""The scenes, made of photographed rooms and scanned objects (Poly Haven, CC0: fetch.py). real.py --shot NAME --res WxH --samples N --out DIR"""
import sys; sys.dont_write_bytecode = True
from base import *
import numpy as np, glob
PH = os.environ['PROMO_WORK'] + '/ph/'
for o in list(bpy.data.objects):
    if o.type == 'LIGHT' or o.name.split('.')[0] in ('card', 'hill', 'sky'): bpy.data.objects.remove(o)
def room(name, u, k=1.0, tint=(1, 1, 1), up=0.):
    """A photographed room all round: the picture's column u (0..1) goes behind the table"""
    nt = world.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputWorld'); b = nt.nodes.new('ShaderNodeBackground'); e = nt.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(f'{PH}h/{name}.hdr'); mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
    mp.inputs['Rotation'].default_value = (up, 0, -math.pi / 2 - 2 * math.pi * (u - .5)); nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*tint, 1); nt.links.new(mx.outputs[2], b.inputs[0]); b.inputs[1].default_value = k; nt.links.new(b.outputs[0], out.inputs[0])
def photo(name, size=1.0, bump=.0012, tint=None, rough=(0, 1), grey=0):
    """A photographed material, laid on in metres"""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / size,) * 3; t.links.new(tc.outputs['Object'], mp.inputs[0])
    def im(n, raw):
        i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f'{PH}t/{name}/{n}.jpg'); i.projection = 'BOX'; i.projection_blend = .1; t.links.new(mp.outputs[0], i.inputs[0])
        if raw: i.image.colorspace_settings.name = 'Non-Color'
        return i.outputs[0]
    c = im('col', False)
    if grey: hs = t.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = 0; hs.inputs['Value'].default_value = grey; t.links.new(c, hs.inputs['Color']); c = hs.outputs[0]
    if tint: x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; t.links.new(c, x.inputs[6]); x.inputs[7].default_value = (*tint, 1); c = x.outputs[2]
    t.links.new(c, p.inputs['Base Color']); r = t.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value, r.inputs[4].default_value = rough; t.links.new(im('rough', True), r.inputs[0]); t.links.new(r.outputs[0], p.inputs['Roughness'])
    b = t.nodes.new('ShaderNodeBump'); b.inputs['Distance'].default_value = bump; b.inputs['Strength'].default_value = 1; t.links.new(im('disp', True), b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal']); return m
_lib = {}
def scan(name, pick=None):
    """Load a scanned object once; returns {part name: object}, each with its foot at its own origin"""
    if name not in _lib:
        old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}m/{name}/{name}.gltf'); new = [o for o in bpy.data.objects if o not in old]; _lib[name] = {}
        bpy.context.view_layer.update()
        for o in new:
            if o.type == 'MESH':
                fl = {i for i, q in enumerate(o.data.materials) if 'flame' in q.name}
                if fl: bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in fl], context='FACES'); bm.to_mesh(o.data); bm.free()   # nothing is lit before its time
                M = o.matrix_world.copy(); o.parent = None; o.data.transform(M); o.matrix_world = Matrix(); v = np.array([x.co for x in o.data.vertices]); lo, hi = v.min(0), v.max(0); o.data.transform(Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))); o['size'] = [float(x) for x in hi - lo]; o['at'] = [float((lo[0] + hi[0]) / 2), float((lo[1] + hi[1]) / 2), float(lo[2])]; o.hide_render = True; _lib[name][o.name] = o
    return _lib[name]
def put(o, loc, rz=0., s=1.0): c = o.copy(); col.objects.link(c); c.hide_render = False; c.location = loc; c.rotation_mode = 'XYZ'; c.rotation_euler = (0, 0, rz); c.scale = (s,) * 3; return c
def lamp(loc, tgt, e, size, c, spread=180):
    l = bpy.data.lights.new('L', 'AREA'); l.energy = e; l.size = size; l.color = c; l.spread = math.radians(spread); o = bpy.data.objects.new('L', l); col.objects.link(o); o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
import phone; PHONE = phone.build(globals())
def screen_on(n, k): PHONE['show'](f'{WORK}/c-ui/{n}.jpg', k)
def table(name='wood_table_001', w=1.7, d=.95, y=.12, size=1.0, **k):
    m = photo(name, size, **k); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', Vector((v.co.x * w, v.co.y * d, v.co.z * .036))) for v in bm.verts]; o = obj('tabletop', bm, m); o.location = (0, y, -.018); bev(o, .004, 4, 50); return o
def rest(x, y, tilt, rz):
    """Lean the phone back by tilt degrees with its lower edge on the table"""
    a = math.radians(tilt); root.rotation_mode = 'XYZ'; root.rotation_euler = (-a, 0, rz); root.location = (x, y, PHONE['H'] / 2 * math.cos(a) + PHONE['D'] * math.sin(a) + .0001)

def group(name, keys, loc, rz=0., s=1.0):
    """Several parts of one scan, kept as they stood together"""
    L = scan(name); K = [k for k in L if any(q in k for q in keys)]; a = np.array(L[K[0]]['at']); a[2] = min(L[k]['at'][2] for k in K); e = bpy.data.objects.new('grp', None); col.objects.link(e)
    for k in K: c = put(L[k], [(x - y) for x, y in zip(L[k]['at'], a)]); c.parent = e
    e.location = loc; e.rotation_euler = (0, 0, rz); e.scale = (s,) * 3; return e
def glasses(loc, rz):
    """Reading glasses: the scan has dark lenses, these are clear"""
    e = group('round_spectacles', [''], loc, rz)
    for c in e.children:
        for i, sl in enumerate(c.material_slots):
            if 'lens' in sl.material.name.lower() or 'glass' in sl.material.name.lower():
                g = bpy.data.materials.new('clear'); g.use_nodes = True; t = g.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); m = t.nodes.new('ShaderNodeMixShader'); f = t.nodes.new('ShaderNodeFresnel'); f.inputs[0].default_value = 1.35; a = t.nodes.new('ShaderNodeBsdfTransparent'); a.inputs[0].default_value = (.96, .97, .96, 1); b = t.nodes.new('ShaderNodeBsdfGlossy'); b.inputs['Roughness'].default_value = .01; t.links.new(f.outputs[0], m.inputs[0]); t.links.new(a.outputs[0], m.inputs[1]); t.links.new(b.outputs[0], m.inputs[2]); t.links.new(m.outputs[0], o.inputs[0]); sl.link = 'OBJECT'; sl.material = g
    return e
import man as mn, bmesh
def challah(loc, rz, L=.27, seed=1):
    """Six strands' worth of plait: three ropes woven, egg-washed, with sesame"""
    q = np.random.default_rng(seed); r = bpy.data.objects.new('ch', None); col.objects.link(r); r.location = loc; r.rotation_euler = (0, 0, rz)
    m = mn.N('challah'); tc = m.n('ShaderNodeTexCoord').outputs['Object']; geo = m.n('ShaderNodeNewGeometry'); pt = m.n('ShaderNodeAttribute', attribute_name='low')
    c = m.ramp(m.noise(28, 6, .6, tc), [(.30, srgb('#5d2a0e')), (.52, srgb('#94501c')), (.72, srgb('#b9712d'))]); m.l(m.mix(pt.outputs['Fac'], c, srgb('#dfb06a')), m.p.inputs['Base Color']); m.p.inputs['Roughness'].default_value = .30; m.p.inputs['Coat Weight'].default_value = .6; m.p.inputs['Coat Roughness'].default_value = .16; m.p.inputs['Subsurface Weight'].default_value = .15; m.p.inputs['Subsurface Scale'].default_value = .004; m.bump(m.noise(120, 6, .65, tc), .30, .0012); m.bump(m.noise(26, 4, .6, tc), .3, .004)
    seeds = []
    for k in range(3):
        ph = 2 * math.pi * k / 3; K, J = 260, 28; rows = []; lows = []; C = []
        for i in range(K):
            u = i / (K - 1); e = math.sin(math.pi * min(1, max(0, u * .94 + .03))) ** .55; a = 2 * math.pi * 3.1 * u + ph; C.append(np.array([(u - .5) * L, .033 * e * math.sin(a), .030 * e + .0165 * e * math.sin(2 * a) + .008])); 
        C = np.array(C); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
        for i in range(K):
            u = i / (K - 1); e = math.sin(math.pi * min(1, max(.0, u * .96 + .02))) ** .6; R = .0255 * e * (1 + .10 * abs(math.sin((2 * math.pi * 3.1 * u + ph)))); n1 = np.cross(T[i], [0, 0, 1.]); n1 /= np.linalg.norm(n1); n2 = np.cross(n1, T[i]); row = []
            for j in range(J): b_ = 2 * math.pi * j / J; p = C[i] + (n1 * math.cos(b_) * 1.05 + n2 * math.sin(b_)) * R; p[2] = max(p[2], .0008 + .002 * q.random() * 0); row.append(p); lows.append(max(0, min(1, (.022 - p[2]) / .02)) * .8 + .5 * max(0, -math.sin(b_)) ** 2)
            rows.append(row)
            if i % 2 == 0 and .06 < u < .94:
                for _ in range(3): b_ = q.uniform(.5, 2.64); seeds.append((C[i] + (n1 * math.cos(b_) * 1.05 + n2 * math.sin(b_)) * (R + .0003), n1 * math.cos(b_) + n2 * math.sin(b_)))
        o = mn.loft('rope', rows, m.m, 0, 1, closed=True); o.parent = r; o.data.attributes.new('low', 'FLOAT', 'POINT').data.foreach_set('value', np.array(lows, np.float32))
    sm = mn.N('sesame'); sm.p.inputs['Base Color'].default_value = (*srgb('#ead2a0'), 1); sm.p.inputs['Roughness'].default_value = .45; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
    for v in bm.verts: v.co = Vector((v.co.x * .0017 * (1 - .35 * v.co.x), v.co.y * .0010, v.co.z * .0006))
    b0 = obj('ses', bm, sm.m); b0.location = (0, 0, -4)
    for p, n in seeds: o = b0.copy(); col.objects.link(o); o.parent = r; o.location = p; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(n).to_track_quat('Z', 'X') @ Euler((0, 0, q.uniform(0, 6.28))).to_quaternion()
    return r
def flat(x, y, rz): root.rotation_mode = 'XYZ'; root.rotation_euler = (-math.pi / 2, 0, rz); root.location = (x, y, PHONE['D'] + .0018)
def in_glass(dx, dz, w, h, k, rz=0., d=1.9, tint=(1, .95, .88)):
    """The room behind the camera, as the screen mirrors it: a curtained window, placed where the reflection of the lens goes"""
    bpy.context.view_layer.update(); M = root.matrix_world.to_3x3(); n = (M @ Vector((0, -1, 0))).normalized(); p = root.matrix_world.translation; v = (p - cam.location).normalized(); q = v - 2 * v.dot(n) * n; q.normalize(); x = q.cross(Vector((0, 0, 1))).normalized(); y = x.cross(q)
    m = bpy.data.materials.new('winref'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); e = t.nodes.new('ShaderNodeEmission'); u = t.nodes.new('ShaderNodeTexCoord'); wv = t.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 2.2; wv.inputs['Distortion'].default_value = 3; wv.inputs['Detail'].default_value = 3; r = t.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value, r.inputs[4].default_value = k * .45, k * 1.2; t.links.new(u.outputs['Object'], wv.inputs[0]); t.links.new(wv.outputs['Fac'], r.inputs[0]); t.links.new(r.outputs[0], e.inputs[1]); e.inputs[0].default_value = (*tint, 1); t.links.new(e.outputs[0], o.inputs[0])
    c = p + q * d + x * dx + y * dz; ca, sa = math.cos(rz), math.sin(rz); X, Y = x * ca + y * sa, y * ca - x * sa
    for a, b in ((-.5, -.02), (.02, .5)):
        for f, g in ((-.5, .12), (.16, .5)):
            me = bpy.data.meshes.new('wr'); me.from_pydata([X * w * i + Y * h * j for i, j in ((a, f), (b, f), (b, g), (a, g))], [], [(0, 1, 2, 3)]); me.materials.append(m); ob = bpy.data.objects.new('wr', me); col.objects.link(ob); ob.location = c; ob.visible_camera = ob.visible_diffuse = ob.visible_shadow = False
SH = {}
def sh(f): SH[f.__name__] = f; return f
@sh
def fast():
    """An hour before the fast ends. Somebody put down his glasses beside an empty plate; the phone shows him cholent"""
    R, u, k = os.environ.get('ROOM', 'reading_room,.59,.8').split(','); room(R, float(u), float(k), (1.0, .86, .70)); table('wood_table_001', size=1.2, bump=.0005)
    screen_on('ad1', float(os.environ.get('K', .8))); rest(-.045, -.10, 24, .16); group('potted_plant_04', [''], (-.072, .034, 0), .4, .82)
    P = scan('tea_set_01'); q = [k_ for k_ in P if 'plate' in k_ or 'saucer' in k_][0]; put(P[q], (.112, -.030, 0), .5, 1.0); glasses((.085, -.205, 0), -.45)
    lamp((-.9, 1.3, .62), (0, -.05, .03), 26, .16, (1, .66, .36)); lamp((1.2, -.5, .9), (0, -.05, .05), 2, .8, (.80, .88, 1))
    look((.030, -.490, .195), (.004, -.03, .080), 38, (-.045, -.10, .09), 5.0)
    in_glass(.20, .22, .55, .85, float(os.environ.get('W', 3)), .22)
@sh
def friday():
    """Friday afternoon: the table is laid, the candles wait, and the status shows a kugel"""
    room('combination_room', .605, .75, (1.0, .93, .82)); table('rough_linen', size=.45, bump=.0006, grey=2.1, tint=(1, .965, .90), rough=(.6, 1)); screen_on('st_kugel', 1.25)
    group('wooden_cutting_board', [''], (.075, .115, 0), .06); challah((.07, .150, .041), .10, .27, 1); challah((.09, .080, .041), .04, .26, 2)
    C = scan('brass_candleholders'); c = [k_ for k_ in C if '01' in k_][0]
    for x, y in ((-.215, .27), (-.120, .30)): put(C[c], (x, y, 0), x * 9, .82)
    G_ = scan('brass_goblets'); put(G_['brass_goblet_01'], (.118, -.085, 0), .4, .46)
    rest(-.045, -.105, 21, .14); o = box('prop', (.06, .035, .09), oak, (-.052, -.034, .045), (0, 0, .14), b=.004)
    lamp((-.9, 1.2, .75), (0, 0, .05), 18, .22, (1, .80, .56)); look((.030, -.520, .215), (.006, -.02, .082), 38, (-.045, -.10, .09), 5.0)
@sh
def omer():
    """Night, a lamp, a glass of tea, and the group does not stop"""
    room('lythwood_room', .355, .34, (1.0, .80, .58)); table('wood_table_001', size=1.2, bump=.0005); screen_on('group', .62); rest(-.040, -.105, 24, .14); group('potted_plant_04', [''], (-.066, .029, 0), 2.2, .82)
    hide(tea, False); tea.location = (.110, -.030, 0); glasses((.080, -.215, 0), -.45)
    lamp((.75, .75, .50), (0, -.05, .04), 5, .16, (1, .62, .32)); look((.030, -.490, .195), (.004, -.03, .080), 38, (-.040, -.105, .09), 4.0)
@sh
def calls():
    """Later: the phone on the table, and somebody who would not give up"""
    room('lythwood_room', .355, .30, (1.0, .80, .58)); table('wood_table_001', size=1.2, bump=.0005); screen_on('calls', .75); flat(-.012, -.115, .14); hide(tea, False); tea.location = (.092, .055, 0)
    lamp((.75, .75, .50), (0, -.05, .0), 9, .16, (1, .62, .32)); look((.020, -.330, .285), (.002, -.085, .0), 38, (-.012, -.13, .01), 6.0)
@sh
def quiet():
    """The answer: a still room, and one line that came by itself"""
    room('reading_room', .59, .5, (1.0, .74, .56)); table('wood_table_001', size=1.2, bump=.0005); screen_on('l_fast', .85); rest(-.004, -.110, 22, -.10); group('potted_plant_04', [''], (.012, .024, 0), .4, .82)
    lamp((-.9, 1.3, .62), (0, -.05, .03), 14, .16, (1, .60, .34)); look((.028, -.445, .165), (-.002, -.05, .088), 38, (-.004, -.11, .08), 4.5)
if A.shot in SH:
    SH[A.shot](); S.cycles.max_bounces = 8; S.cycles.transparent_max_bounces = 12; f = f'{OUT}/{A.shot}'
    if os.environ.get('CROP'): S.render.use_border = S.render.use_crop_to_border = True; S.render.border_min_x, S.render.border_max_x, S.render.border_min_y, S.render.border_max_y = map(float, os.environ['CROP'].split(','))
    S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '16'; S.render.filepath = f + '.exr'; bpy.ops.render.render(write_still=True)
    import finish; finish.run(f + '.exr', f + '.png')
