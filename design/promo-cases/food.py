"""The food in the adverts and the statuses. usage: food.py cholent|kugel|pizza OUT.jpg [res%] [samples]"""
import sys, math, random; import numpy as np; import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
from man import N, srgb, curves
import bmesh; from mathutils import Vector, noise as nz
what, out = sys.argv[1:3]; pc = int((sys.argv + [0, 0, 100])[3] if len(sys.argv) > 3 else 100); spp = int(sys.argv[4]) if len(sys.argv) > 4 else 40
rnd = random.Random(7); rng = np.random.default_rng(7); sc = bpy.context.scene; col = sc.collection
def obj(n, bm, m, smooth=True): bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(n); bm.to_mesh(me); me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons)); me.materials.append(m); o = bpy.data.objects.new(n, me); col.objects.link(o); return o
def lathe(n, P, m, loc=(0, 0, 0), k=160):
    bm = bmesh.new(); R = [[bm.verts.new((r * math.cos(6.283185 * i / k), r * math.sin(6.283185 * i / k), z)) for i in range(k)] for r, z in P]
    for a, b in zip(R, R[1:]):
        for i in range(k): bm.faces.new((a[i], a[(i + 1) % k], b[(i + 1) % k], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); o = obj(n, bm, m); o.location = loc; return o
def mat(n, st, sc_=60, rough=.3, sss=.0, coat=.5, bump=(200, .3, .0008), det=5):
    m = N(n); tc = m.n('ShaderNodeTexCoord').outputs['Object']; oi = m.n('ShaderNodeObjectInfo'); add = m.n('ShaderNodeVectorMath', operation='ADD'); m.l(tc, add.inputs[0]); m.l(oi.outputs['Random'], add.inputs[1]); v = add.outputs[0]
    m.l(m.ramp(m.noise(sc_, det, .6, v), st), m.p.inputs['Base Color']); m.p.inputs['Roughness'].default_value = rough; m.p.inputs['Coat Weight'].default_value = coat; m.p.inputs['Coat Roughness'].default_value = .12
    if sss: m.p.inputs['Subsurface Weight'].default_value = sss; m.p.inputs['Subsurface Scale'].default_value = .004; m.p.inputs['Subsurface Radius'].default_value = (1, .6, .3)
    m.bump(m.noise(bump[0], 4, .6, v), bump[1], bump[2]); return m
def lump(n, m, r, amp, f, seed, sub=4, sq=(1, 1, 1), box=0):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        p = v.co.copy()
        if box: q = max(abs(p.x), abs(p.y), abs(p.z)); p = p.lerp(p / q * .82, box)
        p *= 1 + amp * nz.fractal(p * f + Vector((seed, 0, 0)), 1, 2, 4); v.co = Vector((p.x * r * sq[0], p.y * r * sq[1], p.z * r * sq[2]))
    return obj(n, bm, m)
wood = N('wood'); tc = wood.n('ShaderNodeTexCoord'); mp = wood.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (3, 34, 3); wood.l(tc.outputs['Object'], mp.inputs[0]); g = wood.noise(2.2, 9, .62, mp.outputs[0], 1.6); wood.l(wood.ramp(g, [(.3, srgb('#2a170c')), (.5, srgb('#55321b')), (.72, srgb('#7a4d2b'))]), wood.p.inputs['Base Color']); wood.p.inputs['Roughness'].default_value = .5; wood.bump(g, .3, .001)
for i in range(-4, 6): bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', Vector((v.co.x * 1.6, v.co.y * .118, v.co.z * .03))) for v in bm.verts]; bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.002, segments=2, affect='EDGES'); o = obj('pl', bm, wood.m, False); o.location = (rnd.uniform(-.2, .2), i * .12, -.015)
def parsley(n, R, z):
    lf = mat('pars', [(.3, srgb('#2c5a17')), (.7, srgb('#5c8d2c'))], 200, .45, .2, .2)
    for i in range(n):
        bm = bmesh.new(); c = bm.verts.new((0, 0, 0)); k = 11; pts = []
        for j in range(k): a = 6.28 * j / k; r = .0052 * (1 if j % 2 else .55) * rnd.uniform(.7, 1.2); pts.append(bm.verts.new((r * math.cos(a), r * math.sin(a), rnd.uniform(-.0009, .0016))))
        for j in range(k): bm.faces.new((c, pts[j], pts[(j + 1) % k]))
        o = obj('pr', bm, lf.m, False); a = rnd.uniform(0, 6.28); d = R * math.sqrt(rnd.random()); x, y = d * math.cos(a), d * math.sin(a); h = drop(x, y); o.location = (x, y, h + .0012); o.rotation_euler = (rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), a); s = rnd.uniform(.6, 1.2); o.scale = (s,) * 3
def drop(x, y):
    bpy.context.view_layer.update(); h = sc.ray_cast(bpy.context.evaluated_depsgraph_get(), Vector((x, y, .5)), Vector((0, 0, -1))); return h[1].z if h[0] else 0
tgt, camp, lens, fs = Vector((0, 0, .03)), Vector((0, -.42, .40)), 62, 5.6
if what == 'cholent':
    bowlm = mat('stoneware', [(.3, srgb('#24282c')), (.7, srgb('#3a4147'))], 40, .28, 0, .5, (300, .1, .0004)); R = .098
    bowl = lathe('bowl', [(0, .006), (.045, .006), (.075, .020), (.092, .042), (R, .066), (R + .003, .0685), (R + .006, .066), (.099, .040), (.080, .012), (.050, .001), (0, .001)], bowlm.m)
    kinds = [mat('kidney', [(.3, srgb('#3d0f0b')), (.7, srgb('#6a2116'))], 90, .22, .15), mat('white', [(.3, srgb('#a77b46')), (.7, srgb('#cda56a'))], 90, .28, .3), mat('brown', [(.3, srgb('#5a2f16')), (.7, srgb('#86502a'))], 90, .24, .2)]
    pot = mat('potato', [(.3, srgb('#a8692a')), (.55, srgb('#cd9444')), (.75, srgb('#dcae62'))], 45, .5, .4, .15, (120, .6, .0016)); meat = mat('meat', [(.3, srgb('#2f150c')), (.5, srgb('#552a18')), (.72, srgb('#7d482c'))], 30, .34, .1, .6, (90, 1.0, .004), 8); barley = mat('barley', [(.3, srgb('#b58849')), (.7, srgb('#d8b375'))], 90, .3, .4)
    def bean(m, L):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=7, radius=1)
        for v in bm.verts: x, y, z = v.co; v.co = Vector((x * L, (y * .56 + .22 * x * x - .1) * L, z * .46 * L))
        o = obj('bean', bm, m); u = o.modifiers.new('u', 'SUBSURF'); u.levels = 0; u.render_levels = 2; return o
    base = [bean(k.m, l) for k, l in zip(kinds, (.0088, .0074, .0080))]; bar = lump('barley', barley.m, .0036, .06, 2, 1, 2, (1.35, .85, .8)); its = []
    for i in range(14): its.append((lump('p', pot.m, .0175 * rnd.uniform(.8, 1.15), .10, 1.3, i * 9., 3, (1.15, .9, .8), .55), 1))
    for i in range(7): its.append((lump('m', meat.m, .021 * rnd.uniform(.85, 1.2), .30, 1.8, i * 7. + 3, 3, (1.25, .85, .7), .45), 1))
    for i in range(520): s = rnd.choices(base, (4, 3, 4))[0]; o = s.copy(); col.objects.link(o); s_ = rnd.uniform(.88, 1.12); o.scale = (s_,) * 3; its.append((o, 0))
    for i in range(240): o = bar.copy(); col.objects.link(o); its.append((o, 0))
    for o in base + [bar]: o.location = (0, 3, -3)
    # heaped by hand: each piece settles on what already lies under it
    G = 160; gx_ = np.linspace(-.1, .1, G); XX, YY = np.meshgrid(gx_, gx_); RR = np.hypot(XX, YY); Hm = np.interp(RR, [0, .045, .075, .092, .1], [.006, .006, .020, .042, .3]); rnd.shuffle(its); mw = {}
    its.sort(key=lambda q: 0 if q[1] and rnd.random() < .35 else 1)
    for o, big in its:
        d_ = o.dimensions if o.dimensions.x else o.data.vertices[0].co; rx = max(o.dimensions) / 2 if big else .0068; hz = min(o.dimensions) / 2 if big else .0034; best = None
        for _ in range(14):
            a = rnd.uniform(0, 6.283); d = (.070 if big else .080) * math.sqrt(rnd.random()); x, y = d * math.cos(a), d * math.sin(a); m_ = np.hypot(XX - x, YY - y) < rx * .75; z = np.percentile(Hm[m_], 78) + .10 * d
            if best is None or z < best[0]: best = (z, x, y, m_)
        z, x, y, m_ = best; z -= .10 * math.hypot(x, y); e = 4; ix = lambda v: int((v + .1) / .2 * (G - 1)); gx1 = (Hm[ix(y), min(G - 1, ix(x) + e)] - Hm[ix(y), max(0, ix(x) - e)]) / (.2 * 2 * e / G); gy1 = (Hm[min(G - 1, ix(y) + e), ix(x)] - Hm[max(0, ix(y) - e), ix(x)]) / (.2 * 2 * e / G)
        o.location = (x, y, z + hz * .80); o.rotation_euler = (max(-.7, min(.7, gy1)) + rnd.uniform(-.35, .35), max(-.7, min(.7, -gx1)) + rnd.uniform(-.35, .35), rnd.uniform(0, 6.283)); q_ = np.hypot(XX - x, YY - y) / rx; dome = z + hz * 1.7 * np.sqrt(np.clip(1 - q_ ** 2, 0, 1)); Hm = np.where(q_ < 1, np.maximum(Hm, dome), Hm)
    bpy.context.view_layer.update(); mw = {o: o.matrix_world.copy() for o, _ in its}
    for o, b in its:
        if b: u = o.modifiers.new('u', 'SUBSURF'); u.levels = u.render_levels = 2
    gr = N('gravy'); gr.p.inputs['Base Color'].default_value = (*srgb('#6b3514'), 1); gr.p.inputs['Roughness'].default_value = .09; gr.p.inputs['Subsurface Weight'].default_value = .3; gr.p.inputs['Subsurface Scale'].default_value = .004; gr.p.inputs['Coat Weight'].default_value = 1; tcg = gr.n('ShaderNodeTexCoord').outputs['Object']; gr.bump(gr.noise(70, 4, .5, tcg), .3, .002); gr.l(gr.ramp(gr.noise(55, 6, .6, tcg), [(.35, srgb('#4a200b')), (.65, srgb('#8a4a1c'))]), gr.p.inputs['Base Color'])
    z = float(np.percentile([m.translation.z for m in mw.values()], 62)); lathe('gravy', [(0, z), (.03, z), (.06, z), (.0935 if z < .06 else .097, z + .0006)], gr.m, k=96); parsley(46, .075, 0); tgt = Vector((0, .0, .050)); camp = Vector((.03, -.30, .33)); lens = 58
elif what == 'kugel':
    pl = mat('plate', [(.3, srgb('#e9e5da')), (.7, srgb('#f3f0e8'))], 30, .18, 0, .6, (200, .05, .0003)); lathe('plate', [(0, .006), (.10, .006), (.118, .010), (.142, .019), (.145, .0185), (.12, .006), (.09, 0), (0, 0)], pl.m)
    inner = mat('in', [(.35, srgb('#5d2c0e')), (.7, srgb('#9b5a22'))], 60, .4, .2); H, R = .062, .088; cut = math.radians(62)
    ins = lambda a: not (-math.pi / 2 - cut / 2 < ((a + math.pi) % (2 * math.pi) - math.pi) < -math.pi / 2 + cut / 2)
    bm = bmesh.new(); a0 = -math.pi / 2 + cut / 2; A = [a0 + (2 * math.pi - cut) * i / 90 for i in range(91)]; lay = []
    for z_, r_ in ((.007, R - .006), (.010, R - .002), (H - .010, R - .002), (H - .001, R - .008)): lay.append([bm.verts.new((r_ * math.cos(a), r_ * math.sin(a), z_)) for a in A] + [bm.verts.new((0, 0, z_))])
    for p, q in zip(lay, lay[1:]):
        for i in range(92): bm.faces.new((p[i], p[(i + 1) % 92], q[(i + 1) % 92], q[i]))
    bm.faces.new(lay[0]); bm.faces.new(lay[-1]); obj('core', bm, inner.m, False)
    nm = N('noodle'); hi = nm.n('ShaderNodeAttribute', attribute_name='mel'); nm.l(nm.ramp(hi.outputs['Fac'], [(0, srgb('#3a1806')), (.35, srgb('#7a3f12')), (.7, srgb('#b87428')), (1, srgb('#d9a24c'))]), nm.p.inputs['Base Color']); nm.p.inputs['Roughness'].default_value = .30; nm.p.inputs['Coat Weight'].default_value = .5; nm.p.inputs['Subsurface Weight'].default_value = .2; nm.p.inputs['Subsurface Scale'].default_value = .002
    def lay_(n, K, L, place):
        S_ = []; 
        for i in range(n): S_.append(place(K, L * rnd.uniform(.5, 1.3)))
        return [s for s in S_ if s is not None]
    def topn(K, L):
        a, r = rnd.uniform(0, 6.283), R * math.sqrt(rnd.random()) * .97; p = np.array([r * math.cos(a), r * math.sin(a)]); t = rnd.uniform(0, 6.283); w1, w2, ph = rnd.uniform(-30, 30), rnd.uniform(8, 26), rnd.uniform(0, 6.28); z0 = rnd.uniform(-.003, .0018); P = []
        for j in range(K):
            rr = np.hypot(*p); aa = math.atan2(p[1], p[0])
            if rr > R - .002 or not ins(aa): break
            P.append((p[0], p[1], H + z0 + .0012 * math.sin(j * .9 + ph) - max(0, (rr - R + .012) / .012) ** 2 * .008)); t += (w1 * .02 + .35 * math.sin(j * .55 + ph)) * .5; p = p + np.array([math.cos(t), math.sin(t)]) * L / K
        return P if len(P) > 6 else None
    def sidn(K, L):
        a = rnd.uniform(a0, a0 + 2 * math.pi - cut); z = rnd.uniform(.009, H - .004); ph = rnd.uniform(0, 6.28); sl = rnd.uniform(-.35, .35); r0 = R - rnd.uniform(-.0008, .002); P = []
        for j in range(K):
            if not a0 < a < a0 + 2 * math.pi - cut or not .008 < z < H: break
            P.append((r0 * math.cos(a), r0 * math.sin(a), z)); a += L / K / R; z += (sl + .5 * math.sin(j * .6 + ph)) * L / K
        return P if len(P) > 6 else None
    def cutn(K, L):
        s = rnd.choice((0, 1)); an = a0 if s == 0 else a0 - cut; d = np.array([math.cos(an), math.sin(an)]); nr = np.array([-d[1], d[0]]) * (1 if s == 1 else -1); u, z = rnd.uniform(.004, R - .004), rnd.uniform(.009, H - .002); t = rnd.gauss(0, .5) + rnd.choice((0, math.pi)); ph = rnd.uniform(0, 6.28); o_ = rnd.uniform(-.0012, .0010); P = []
        for j in range(K):
            if not .001 < u < R - .001 or not .008 < z < H: break
            q = d * u + nr * o_; P.append((q[0], q[1], z)); t += .28 * math.sin(j * .5 + ph); u += math.cos(t) * L / K; z += math.sin(t) * L / K
        return P if len(P) > 4 else None
    def put(name, L_, rad, mel):
        k = 24
        def rs(P): P = np.array(P); t = np.linspace(0, len(P) - 1, k); return np.stack([np.interp(t, range(len(P)), P[:, i]) for i in range(3)], 1)
        curves(name, np.stack([rs(p) for p in L_]), np.full(len(L_), rad) * rng.uniform(.8, 1.15, len(L_)), mel(len(L_)), nm.m, .95)
    put('t', lay_(2600, 40, .055, topn), .00085, lambda n: np.clip(rng.normal(.40, .17, n), .05, 1)); put('s', lay_(2600, 40, .05, sidn), .00085, lambda n: np.clip(rng.normal(.34, .16, n), .03, 1)); put('c', lay_(2600, 30, .03, cutn), .00085, lambda n: np.clip(rng.normal(.74, .13, n), .2, 1))
    tgt = Vector((0, 0, .032)); camp = Vector((.10, -.40, .27)); lens = 58
else:
    crust = N('crust'); tc = crust.n('ShaderNodeTexCoord').outputs['Object']; crust.l(crust.ramp(crust.noise(24, 7, .62, tc), [(.30, srgb('#5d2c10')), (.42, srgb('#b56d2c')), (.60, srgb('#dca863')), (.75, srgb('#ecc88c'))]), crust.p.inputs['Base Color']); crust.p.inputs['Roughness'].default_value = .7; crust.p.inputs['Subsurface Weight'].default_value = .2; crust.p.inputs['Subsurface Scale'].default_value = .004; crust.bump(crust.noise(150, 6, .65, tc), .5, .0014)
    ch = N('cheese'); tc = ch.n('ShaderNodeTexCoord').outputs['Object']; n1 = ch.noise(17, 6, .6, tc, .6); c = ch.ramp(n1, [(.34, srgb('#b03512')), (.42, srgb('#d8772a')), (.50, srgb('#f0c46a')), (.66, srgb('#f8e3ab'))]); br = ch.ramp(ch.noise(48, 6, .65, tc), [(.60, 0.0), (.72, .85)]); ch.l(ch.mix(br, c, srgb('#a5571c')), ch.p.inputs['Base Color']); ch.p.inputs['Roughness'].default_value = .26; ch.p.inputs['Coat Weight'].default_value = .5; ch.p.inputs['Subsurface Weight'].default_value = .5; ch.p.inputs['Subsurface Scale'].default_value = .004; ch.bump(ch.noise(90, 5, .6, tc), .4, .0016)
    def disc(n, Rz, m, amp, f, seed, k=300, j=110):
        bm = bmesh.new(); R_ = []
        for q in range(j + 1):
            r, z = Rz(q / j); row = []
            for i in range(k): a = 6.283185 * i / k; e = 1 + .022 * nz.noise(Vector((math.cos(a) * 2.2, math.sin(a) * 2.2, seed))) * min(1, r / .1); x, y = r * e * math.cos(a), r * e * math.sin(a); row.append(bm.verts.new((x, y, z + amp * nz.fractal(Vector((x * f, y * f, seed)), 1, 2, 5) * min(1, z / .008))))
            R_.append(row)
        for a, b in zip(R_, R_[1:]):
            for i in range(k): bm.faces.new((a[i], a[(i + 1) % k], b[(i + 1) % k], b[i]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); return obj(n, bm, m)
    R = .155; disc('crust', lambda u: (R * u * 1.0 / .86, .008) if u < .74 else (R * .86 + .024 * math.sin((u - .74) / .26 * math.pi * .5) ** 1 * 1.0, .008 + .013 * math.sin((u - .74) / .26 * math.pi)), crust.m, .004, 26, 3.)
    disc('cheese', lambda u: (R * .895 * u, .0118 - .004 * u ** 12), ch.m, .0042, 34, 9.); lathe('board', [(0, -.0005), (.20, -.0005), (.204, .002), (.204, .004), (.2, .0062), (0, .0062)], mat('bd', [(.3, srgb('#8a5c34')), (.7, srgb('#b98753'))], 12, .5, 0, .1).m)
    ol = mat('olive', [(.3, srgb('#17130f')), (.7, srgb('#2c241c'))], 90, .22, 0, .5); mu = mat('mush', [(.3, srgb('#b48c5c')), (.7, srgb('#dcc098'))], 90, .4, .4); pp = mat('pep', [(.3, srgb('#1f5a1c')), (.7, srgb('#3f8a2b'))], 90, .22, .3)
    for i in range(34):
        a = rnd.uniform(0, 6.28); d = R * .80 * math.sqrt(rnd.random()); x, y = d * math.cos(a), d * math.sin(a); z = drop(x, y); bm = bmesh.new(); k = 28; r1, r2, t = .0072, .0036, .0024; rows = []
        for q in range(12): an = 6.283185 * q / 12; rr = (r1 + r2) / 2 + (r1 - r2) / 2 * math.cos(an); rows.append([bm.verts.new((rr * math.cos(6.283185 * v / k), rr * math.sin(6.283185 * v / k), t * math.sin(an))) for v in range(k)])
        for q in range(12):
            for v in range(k): bm.faces.new((rows[q][v], rows[q][(v + 1) % k], rows[(q + 1) % 12][(v + 1) % k], rows[(q + 1) % 12][v]))
        o = obj('ol', bm, ol.m); o.location = (x, y, z + .0008); o.rotation_euler = (rnd.uniform(-.25, .25), rnd.uniform(-.25, .25), 0)
    for i in range(26):
        a = rnd.uniform(0, 6.28); d = R * .78 * math.sqrt(rnd.random()); x, y = d * math.cos(a), d * math.sin(a); z = drop(x, y); bm = bmesh.new(); L = rnd.uniform(1.6, 2.6); rows = []
        for q in range(22): an = L * (q / 21 - .5); w = .0021; rows.append([bm.verts.new(((.015 + dx) * math.cos(an) - .015, (.015 + dx) * math.sin(an), dz)) for dx, dz in ((-.0012, 0), (.0012, 0), (.0012, .0036), (-.0012, .0036))])
        for p, q in zip(rows, rows[1:]):
            for v in range(4): bm.faces.new((p[v], p[(v + 1) % 4], q[(v + 1) % 4], q[v]))
        bm.faces.new(rows[0]); bm.faces.new(rows[-1]); o = obj('pp', bm, pp.m); o.modifiers.new('b', 'BEVEL').width = .0005; o.location = (x, y, z - .0010); o.rotation_euler = (0, 0, rnd.uniform(0, 6.28))
    tgt = Vector((0, -.012, .010)); camp = Vector((.0, -.40, .43)); lens = 52
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.9, .8, .7, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .10
def lamp(p, e, sz, c): l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = sz; l.color = c; o = bpy.data.objects.new('l', l); col.objects.link(o); o.location = p; o.rotation_euler = (tgt - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
lamp((-.45, .55, .55), 11, .35, (1, .86, .68)); lamp((.7, .1, .45), 3.2, .5, (1, .93, .85)); lamp((0, -.7, .7), 1.6, .8, (.85, .92, 1))
c = bpy.data.cameras.new('c'); c.lens = lens; c.dof.use_dof = True; c.dof.aperture_fstop = fs; c.dof.focus_distance = (tgt - camp).length - .02; co = bpy.data.objects.new('c', c); col.objects.link(co); sc.camera = co; co.location = camp; co.rotation_euler = (tgt - camp).to_track_quat('-Z', 'Y').to_euler()
sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 780, 1688; c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 24; sc.render.resolution_percentage = pc; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .3
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 94; sc.render.filepath = out; bpy.ops.render.render(write_still=True)
