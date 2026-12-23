"""One frame of a scene. python shot.py --shot NAME --res 540x960 --samples 24 --out DIR   (PROMO_WORK set; screens from ui.cjs)"""
import world as WD
import sys; sys.dont_write_bytecode = True
from world import *
import man as mn, numpy as np
def see_screen():
    """In a still the camera sees the picture under the glass directly"""
    t = gm.node_tree; a = t.nodes.new('ShaderNodeAddShader'); t.links.new(gp.outputs[0], a.inputs[0]); t.links.new(ge.outputs[0], a.inputs[1]); t.links.new(a.outputs[0], gx.inputs[2])
def show(n, k=1.0): gi.image = bpy.data.images.load(f'{WORK}/c-ui/{n}.jpg'); ge.inputs[1].default_value = k
def lamp(loc, tgt, e, size, c, sy=None):
    l = bpy.data.lights.new('L', 'AREA'); l.energy = e; l.size = size; l.color = c
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = bpy.data.objects.new('L', l); col.objects.link(o); o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
OFF = np.array([0, .53, -.195])
def person(phone_at, to_face=(0, -.17, .78), pose=None, left='table', expr=None, hair=1.0, sim=20, side='R', elbow=(-.45, -.10, .15), vest=True):
    before = set(bpy.data.objects); M = mn.Man(expr=expr); b = M.b
    for k, v in {**{'neck01': (6, 0, 0), 'neck02': (4, 0, 0), 'head': (9, -3, -4), 'spine03': (6, 0, 0), 'spine01': (5, 0, 0)}, **(pose or {})}.items(): b.rot[k] = mn.deg(*v)
    P = mn.hold(M, side, phone_at, [0, -.6, .7], to_face, elbow)
    if left == 'table':
        b.reach('L', [.17, -.36, .222], [.42, -.10, .20]); mn.orient(b, 'L', [-.8, -.5, .02], [0, .06, -1])
        for f, c_ in ((2, (12, 20, 12)), (3, (14, 22, 12)), (4, (16, 24, 12)), (5, (16, 24, 14))): mn.curl(b, 'L', f, c_)
        mn.thumb(b, 'L', 10, -5, (10, 10))
    b.pose(); eye = (b.at('eye.L') + b.at('eye.R')) / 2; gz = np.asarray(phone_at) + [0, 0, .01] - eye; M.build(hair=hair, sub=2, gaze=gz); M.kippah(); mn.dress(M, sim); mn.tailor(M, vest='#0f0f11' if vest else None)
    e = bpy.data.objects.new('man', None); col.objects.link(e)
    for o in set(bpy.data.objects) - before - {e}:
        if o.parent is None: o.parent = e
    e.location = OFF; P = P.copy(); P[:3, 3] += OFF
    # the phone's own axes: x right, z up the long side, y into the back
    R = np.stack([P[:3, 0], -P[:3, 2], P[:3, 1]], 1); m = np.eye(4); m[:3, :3] = R; m[:3, 3] = P[:3, 3] + P[:3, 2] * PD / 2; root.rotation_mode = 'QUATERNION'; root.matrix_world = Matrix(m.tolist()); M.P = P; M.eye = eye + OFF; return M
def room(hour, far=True):
    if far: WD.WY, WD.X0, WD.X1, WD.Z0, WD.Z1 = 1.75, -.92, -.02, .10, 1.45
    WD.wall(); WD.blocks(); set_time(hour)
LOOKDOWN = {'eye-left-closure': .22, 'eye-right-closure': .22, 'eyebrows-left-inner-up': .25, 'eyebrows-right-inner-up': .25, 'eyebrows-left-down': .12, 'eyebrows-right-down': .12, 'mouth-depression': .12, 'mouth-compression': .15}
def table_fast():
    woodtable(); WD.napkin((.235, -.05, 0), .1); plate((.02, -.10, 0)); 
def look_up(loc, tgt, up, lens, focus, f):
    look(loc, tgt, lens, focus, f); z = (Vector(loc) - Vector(tgt)).normalized(); x = Vector(up).cross(z).normalized(); y = z.cross(x); cam.rotation_euler = Matrix(((x.x, y.x, z.x), (x.y, y.y, z.y), (x.z, y.z, z.z))).to_euler()
SH = {}
def sh(f): SH[f.__name__] = f; return f
@sh
def fast_man():
    room(15.95); M = person([-.03, -.40, .47], expr=LOOKDOWN); show('ad1', 1.6); table_fast(); WD.cutlery('spoon', (.150, -.10, 0), 0); WD.tumbler((-.20, -.08, 0)); WD.plant((-.62, .16, 0))
    f = Vector(M.eye); lamp((-1.25, -.15, .85), f, 30, .45, (.86, .92, 1.0), .9); lamp((1.0, 1.0, 1.0), f, 15, .25, (1, .72, .44)); lamp((1.0, -.7, .5), f, 1.3, .9, (1, .82, .64)); lamp(Vector(M.P[:3, 3]) + Vector(M.P[:3, 2]) * .02, f, .35, .07, (1, .84, .66), .14)
    look((.42, -.72, .46), (-.02, .36, .455), 55, f + Vector((0, -.03, 0)), 2.8)
@sh
def fast_hand():
    room(16.55); M = person([-.03, -.40, .47], expr=LOOKDOWN, hair=.5, sim=12, left=None); show('ad1', 1.0); see_screen(); table_fast(); WD.cutlery('spoon', (.150, -.10, 0), 0); WD.tumbler((-.20, -.08, 0), .0)
    p = Vector(M.P[:3, 3]); f = Vector(M.eye); lamp((-1.3, .2, 1.0), p, 20, .8, (.62, .76, 1.0), 1.1); lamp((.9, .7, 1.3), p, 16, .35, (1, .76, .5))
    n, u, x = (Vector(M.P[:3, i]) for i in (2, 1, 0)); look_up(p + n * .42 + u * -.05 + x * .12, p + u * -.006 + x * .004, u + x * .10, 50, p, 3.5)
def challah(loc, rz, L=.27, seed=1):
    """Six strands' worth of plait: three ropes woven, egg-washed, with sesame"""
    import man; q = np.random.default_rng(seed); r = bpy.data.objects.new('ch', None); col.objects.link(r); r.location = loc; r.rotation_euler = (0, 0, rz)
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
def linen_mat(c='#f4efe3', trim='#b89a55'):
    m = mn.N('cover'); uv = m.n('ShaderNodeUVMap').outputs[0]; sx = m.n('ShaderNodeSeparateXYZ'); m.l(uv, sx.inputs[0]); tc = m.n('ShaderNodeTexCoord').outputs['Object']
    def edge(i): a = m.n('ShaderNodeMath', operation='SUBTRACT'); m.l(sx.outputs[i], a.inputs[0]); a.inputs[1].default_value = .5; b_ = m.n('ShaderNodeMath', operation='ABSOLUTE'); m.l(a.outputs[0], b_.inputs[0]); return b_.outputs[0]
    mx = m.n('ShaderNodeMath', operation='MAXIMUM'); m.l(edge(0), mx.inputs[0]); m.l(edge(1), mx.inputs[1]); a, g = srgb(c), srgb(trim); m.l(m.ramp(mx.outputs[0], [(0, a), (.432, a), (.434, g), (.446, g), (.448, a), (.456, a), (.458, g), (.462, g), (.464, a)]), m.p.inputs['Base Color']); m.p.inputs['Roughness'].default_value = .5; m.p.inputs['Sheen Weight'].default_value = .5; m.p.inputs['Subsurface Weight'].default_value = .2; m.p.inputs['Subsurface Scale'].default_value = .004; m.bump(m.noise(900, 3, .6, tc), .25, .0004); m.bump(m.noise(40, 5, .6, tc), .4, .002); return m.m
@sh
def friday():
    """The table is laid, the candles are not lit yet; the phone leans on the wine bottle's coaster... and scrolls"""
    WD.wall(); WD.blocks(); set_time(15.0); tablecloth(); see_screen(); show('st_kugel', .95); lean(-20, -.045, -.150, .10, .001); box('prop', (.05, .030, .045), oak, (-.045, -.108, .023), b=.004)
    board = box('board', (.40, .19, .016), oak, (.02, .085, .0085), (0, 0, .03), b=.006); challah((-.005, .125, .0165), .05, .26, 1); challah((.035, .055, .0165), .01, .25, 2)
    import man
    for r, f, l in sticks: hide(r, False)
    for (r, f, l), x in zip(sticks, (-.235, -.150)): r.location = (x, .20, .0005)
    lathe('cup', [(0, .001), (.026, .001), (.027, .003), (.010, .008), (.0055, .016), (.0055, .030), (.011, .036), (.026, .046), (.031, .064), (.0322, .088), (.0330, .0895), (.0312, .0890), (.0300, .066), (.024, .049), (0, .042)], silver, (.095, -.075, .002), 128); lathe('sau', [(0, .0012), (.040, .0012), (.050, .0045), (.0515, .0042), (.040, 0), (0, 0)], silver, (.095, -.075, .0008), 128)
    lamp((-.5, .9, .9), (0, 0, .05), 5, .5, (1, .90, .74)); lamp((.6, -.8, .8), (0, 0, .05), 3.0, .6, (1, .95, .88))
    look((.045, -.70, .27), (-.004, .02, .083), 48, (-.045, -.15, .08), 4.0)
def flat(x, y, rz): root.rotation_mode = 'XYZ'; root.rotation_euler = (-math.pi / 2, 0, rz); root.location = (x, y, PD + .0004)
@sh
def omer_man():
    """Night: the group's light on his face"""
    room(21.2); M = person([-.03, -.40, .47], expr={**LOOKDOWN, 'eyebrows-left-down': .7, 'eyebrows-right-down': .7}); show('group', 1.6); woodtable(); tea.location = (.24, -.06, 0); hide(tea, False); flat
    f = Vector(M.eye); lamp(Vector(M.P[:3, 3]) + Vector(M.P[:3, 2]) * .02, f, 1.5, .07, (.92, .95, 1.0), .14); lamp((1.2, .75, 1.05), f, 16, .22, (1, .66, .36)); lamp((-1.2, 1.0, 1.0), f, 5, .6, (.45, .58, 1.0)); lamp((.6, -1.0, .8), f, .9, .8, (1, .8, .6))
    look((.40, -.70, .42), (-.02, .36, .455), 55, f + Vector((0, -.03, 0)), 2.4)
@sh
def omer_calls():
    """The phone alone on the table, buzzing"""
    WD.wall(); WD.blocks(); set_time(21.2); woodtable(); see_screen(); show('calls', .9); flat(-.005, -.17, .10); tea.location = (.13, .02, 0); hide(tea, False)
    lamp((.55, .05, .42), (0, -.1, 0), 5.0, .12, (1, .70, .42)).visible_glossy = False; lamp((-.75, .35, .30), (0, -.1, 0), .8, .3, (1, .75, .5)); lamp((-.7, .3, .6), (0, -.1, 0), 1.0, .5, (.45, .58, 1)).visible_glossy = False
    look((.03, -.50, .27), (.005, -.145, .0), 48, (-.005, -.20, .008), 4.0)
@sh
def quiet():
    """Evening at the window: one line on the lock screen"""
    WD.wall(); WD.blocks(); set_time(17.0); woodtable(); see_screen(); show('l_fast', .95); lean(-16, .0, -.10, -.08, .001); box('prop', (.05, .030, .055), oak, (.004, -.066, .028), b=.004); WD.plant((-.13, .10, 0)); WD.tumbler((.15, .06, 0), .7)
    lamp((-.6, .3, .6), (0, -.1, .05), 1.6, .4, (.65, .75, 1)); lamp((.7, -.4, .55), (0, -.1, .06), 3.0, .3, (1, .78, .52))
    look((.05, -.53, .15), (.002, -.08, .085), 52, (0, -.12, .08), 2.8)
SH[A.shot]()
if os.environ.get('CROP'): S.render.use_border = S.render.use_crop_to_border = True; S.render.border_min_x, S.render.border_max_x, S.render.border_min_y, S.render.border_max_y = map(float, os.environ['CROP'].split(','))
S.cycles.max_bounces = 7; S.cycles.transparent_max_bounces = 12
S.render.filepath = f'{OUT}/{A.shot}.png'; bpy.ops.render.render(write_still=True)
