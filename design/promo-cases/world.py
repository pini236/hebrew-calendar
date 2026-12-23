"""The flat: a plaster wall and a white window over a table in Bnei Brak, and what lies on the table. Metres."""
from base import *

rn = random.Random(613)
plaster = Mat('plaster', srgb('#e9e4da'), .92); plaster.bump(plaster.noise(55, 8, .62, plaster.coord()), .22, .003); plaster.bump(plaster.noise(420, 3, .6, plaster.coord()), .12, .0008); plaster = plaster.m
paint = Mat('paint', srgb('#f1eee6'), .34, coat=.25); paint.bump(paint.noise(90, 4, .5, paint.coord((1, 1, .2))), .06, .0008); paint = paint.m
pane = Mat('pane', (1, 1, 1), 0.0, Transmission_Weight=1.0, IOR=1.02).m
marble = Mat('marble', rough=.22, coat=.3)
_n = marble.noise(5, 9, .62, marble.coord(), 1.6); marble.l(marble.ramp(_n, [(.40, srgb('#efece6')), (.50, srgb('#cfcac2')), (.53, srgb('#f3f0ea')), (.8, srgb('#e6e1d8'))]), marble.p.inputs['Base Color']); marble = marble.m

WY, X0, X1, Z0, Z1, TH = .34, -.30, .34, .045, .92, .16
def wall():
    for n, a, b, c_, d in (('wl', -2, X0, -.6, 2.2), ('wr', X1, 2, -.6, 2.2), ('wb', X0, X1, -.6, Z0), ('wt', X0, X1, Z1, 2.2)):
        box(n, (b - a, TH, d - c_), plaster, ((a + b) / 2, WY + TH / 2, (c_ + d) / 2), b=.003)
    box('msill', (X1 - X0 + .06, TH + .05, .022), marble, ((X0 + X1) / 2, WY + TH / 2 - .02, Z0 + .003), b=.004)
    gy = WY + .10; cx = (X0 + X1) / 2
    for x, w in ((X0 + .015, .030), (cx, .044), (X1 - .015, .030)): box('wf', (w, .034, Z1 - Z0), paint, (x, gy, (Z0 + Z1) / 2), b=.003)
    for z in (Z0 + .026, Z1 - .015): box('wf', (X1 - X0, .034, .030), paint, (cx, gy, z), b=.003)
    h = box('handle', (.010, .012, .072), chrome, (cx, gy - .030, .40), b=.003); box('hplate', (.016, .006, .04), chrome, (cx, gy - .020, .40), b=.002)

def blocks():
    """The neighbours across the street: flats with balconies, shutters, water tanks; windows light up with the evening"""
    wallm = []
    for i, k in enumerate(('#d9cfbd', '#cbbfa9', '#e0d8c8', '#bfb3a0')):
        m = Mat(f'fac{i}', srgb(k), .95); wallm.append(m.m)
    globals()['fac'] = wallm
    dk = Mat('dkwin', srgb('#2c343c'), .15).m; al = Mat('alu', srgb('#c9ccd0'), .4, .8).m; globals()['dkw'] = dk
    def block(x, y, w, nf, z0, m, seed):
        r = random.Random(seed); fh = 3.0; h = nf * fh + 1; d = 9
        b_ = box('bk', (w, d, h), m, (x, y + d / 2, z0 + h / 2), b=.04); b_.visible_shadow = False
        nb = max(2, int(w / 3.6))
        for f in range(nf):
            for i in range(nb):
                cx = x - w / 2 + (i + .5) * w / nb; z = z0 + f * fh + 1.6
                bal = r.random() < .42
                lit = r.random() < .30
                g = box('gw', (1.5 if not bal else 2.2, .06, 1.25 if not bal else 2.0), winm if lit else dk, (cx, y - .02, z + (.0 if not bal else -.25)), b=.01); g.visible_shadow = False
                if r.random() < .5: box('sh', (1.52, .10, .3 + .8 * r.random()), wallm[2], (cx, y - .05, z + .45), b=.01).visible_shadow = False
                if bal:
                    box('ba', (2.9, 1.3, .16), m, (cx, y - .6, z - 1.3), b=.02).visible_shadow = False
                    box('bf', (2.9, .08, .95), wallm[(seed + 1) % 4], (cx, y - 1.22, z - .85), b=.02).visible_shadow = False
                if r.random() < .3: box('ac', (.8, .35, .55), al, (cx + 1.25, y - .2, z - .5), b=.03).visible_shadow = False
        for i in range(nb):
            t = lathe('tank', [(0, 0), (.32, 0), (.32, 1.2), (0, 1.25)], al, (x - w / 2 + (i + .5) * w / nb, y + 2, z0 + h), 20); t.visible_shadow = False
    for i, (x, y, w, nf) in enumerate(((-13, 26, 14, 5), (5.5, 30, 12, 4), (18, 27, 10, 6), (-3.6, 44, 9, 7), (12, 52, 16, 6), (-20, 48, 14, 6), (30, 50, 14, 7))): block(x, y, w, nf, -11.5 if y < 40 else -10, wallm[i % 4], i)
    for h in hillm: pass

def tablecloth(col_='#ece6da', stripe='#3f5f86'):
    """Woven linen with a woven stripe near the edge, soft folds from the cupboard, a hanging front edge"""
    m = Mat('linen', srgb(col_), .88, Sheen_Weight=.35)
    co = m.coord((1, 1, 1)); wx = m.n('TexWave', wave_type='BANDS', bands_direction='X', Scale=520); wy = m.n('TexWave', wave_type='BANDS', bands_direction='Y', Scale=520)
    m.l(co, wx.inputs['Vector']); m.l(co, wy.inputs['Vector']); mm = m.n('Math', operation='MAXIMUM'); m.l(wx.outputs['Fac'], mm.inputs[0]); m.l(wy.outputs['Fac'], mm.inputs[1])
    m.bump(mm.outputs[0], .30, .0005); m.bump(m.noise(26, 5, .6, co), .18, .003)
    sp_ = m.n('SeparateXYZ'); m.l(co, sp_.inputs[0]); a = m.n('Math', operation='ABSOLUTE'); m.l(sp_.outputs['X'], a.inputs[0])
    c_ = m.ramp(a.outputs[0], [(0, srgb(col_)), (.2585, srgb(col_)), (.259, srgb(stripe)), (.264, srgb(stripe)), (.2645, srgb(col_)), (.268, srgb(col_)), (.2685, srgb(stripe)), (.2695, srgb(stripe)), (.270, srgb(col_))])
    m.l(m.mul(c_, m.ramp(m.noise(300, 3, .6, co), [(.3, .90), (.7, 1.0)])), m.p.inputs['Base Color'])
    bm = bmesh.new(); nx, ny = 220, 150; g = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            x = -.8 + 1.6 * i / nx; y_ = -.70 + 1.02 * j / ny
            z = .0010 * math.exp(-((x + .115) / .006) ** 2) + .0010 * math.exp(-((x - .235) / .006) ** 2) + .0011 * math.exp(-((y_ + .16) / .006) ** 2)
            z += .0011 * math.sin(x * 9 + y_ * 5) * math.sin(y_ * 7 + 1.3)
            row.append(bm.verts.new((x, y_, z - .0005)))
        g.append(row)
    for j in range(ny):
        for i in range(nx): bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
    return obj('cloth_', bm, m.m)

def woodtable():
    y = -.72; i = 0
    while y < .33: box(f'pl{i}', (1.9, .1385, .034), walnut, (rn.uniform(-.05, .05), y + .07, -.017), b=.0025); y += .14; i += 1

_ce = {}
def ceramic(name='cer', c='#f4f1ea', rough=.14):
    if name not in _ce: _ce[name] = Mat(name, srgb(c), rough, coat=.6, Coat_Roughness=.05); _ce[name].bump(_ce[name].noise(40, 3, .5, _ce[name].coord()), .05, .001)
    return _ce[name].m

def plate(loc, R=.105, rim='#2f4f7d'):
    m = Mat('plate', rough=.13, coat=.5, Coat_Roughness=.04); sp_ = m.n('SeparateXYZ'); co = m.coord(); ln = m.n('VectorMath', operation='LENGTH')
    fl = m.n('VectorMath', operation='MULTIPLY'); fl.inputs[1].default_value = (1, 1, 0); m.l(co, fl.inputs[0]); m.l(fl.outputs[0], ln.inputs[0])
    dv = m.n('Math', operation='DIVIDE'); m.l(ln.outputs['Value'], dv.inputs[0]); dv.inputs[1].default_value = R
    w, b_ = srgb('#f3f0e9'), srgb(rim); m.l(m.ramp(dv.outputs[0], [(0, w), (.880, w), (.886, b_), (.905, b_), (.911, w), (.955, w), (.960, b_), (1, b_)]), m.p.inputs['Base Color'])
    return lathe('plate', [(0, .0052), (R * .60, .0052), (R * .66, .0068), (R * .72, .0115), (R * .96, .0178), (R, .0192), (R * 1.004, .0184), (R * .99, .0168), (R * .72, .0082), (R * .62, .0012), (R * .55, 0), (R * .5, .0018), (0, .0018)], m.m, loc, 160)

def cutlery(kind, loc, rz):
    """A fork, a knife or a spoon: a ribbon of steel with a changing width, bowed as pressed cutlery is"""
    m = silver; L = .185; r = bpy.data.objects.new(kind, None); col.objects.link(r); r.location = loc; r.rotation_euler = (0, 0, rz)
    def strip(P, n, th=.0022, x0=0):   # P: (y, half width, z)
        bm = bmesh.new(); rows = []
        for y_, w, z in P: rows.append([bm.verts.new((x0 + w * k, y_, z - .10 * w * (1 - (k * k)))) for k in (-1, -.8, -.4, 0, .4, .8, 1)])
        for a, b_ in zip(rows, rows[1:]):
            for i in range(6): bm.faces.new((a[i], a[i + 1], b_[i + 1], b_[i]))
        o = obj(n, bm, m); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = th; su = o.modifiers.new('u', 'SUBSURF'); su.levels = su.render_levels = 2; o.parent = r
    H = [(-L / 2, .004, .0025), (-L / 2 + .004, .0085, .0028), (-L * .36, .0095, .0040), (-L * .15, .0050, .0090), (L * .08, .0034, .0110), (L * .17, .0036, .0095)]
    if kind == 'fork':
        strip(H + [(L * .22, .0075, .0075), (L * .27, .0118, .0052), (L * .31, .0122, .0040)], 'fk')
        for x in (-.0096, -.0032, .0032, .0096): strip([(L * .30, .0024, .0042), (L * .36, .0019, .0030), (L * .45, .0017, .0034), (L * .5, .0008, .0060)], 'tn', .0018, x)
    elif kind == 'knife':
        strip([(-L / 2, .004, .004), (-L / 2 + .004, .0085, .004), (-L * .3, .0090, .004), (-L * .02, .0072, .004), (L * .02, .0085, .004), (L * .25, .0100, .004), (L * .45, .0085, .004), (L * .56, .0010, .004)], 'kn', .0020)
    else:
        bm = bmesh.new(); rows = []; n = 16; strip(H + [(L * .20, .0050, .0080)], 'sp')
        for j in range(n + 1):
            u = j / n; y_ = L * .19 + .062 * u; w = .0205 * math.sin(math.pi * min(1, .08 + u * .92) ** .80) ** .62 if u < 1 else .001
            rows.append([bm.verts.new((w * k, y_, .0085 - .0072 * (1 - k * k) * math.sin(math.pi * min(1, max(.02, u))) - .003 * u * (1 - u) * 4 + .002 * u)) for k in [q / 8 - 1 for q in range(17)]])
        for a, b_ in zip(rows, rows[1:]):
            for i in range(16): bm.faces.new((a[i], a[i + 1], b_[i + 1], b_[i]))
        o = obj('bowl', bm, m); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .0014; su = o.modifiers.new('u', 'SUBSURF'); su.levels = su.render_levels = 2; o.parent = r
    return r

def cloth_over(name, hf, x0, x1, y0, y1, mat, nx=150, ny=110, uvs=False):
    """Cloth fallen over things: a height function, smoothed as cloth is, with folds where it hangs"""
    import numpy as np
    X, Y = np.meshgrid(np.linspace(x0, x1, nx + 1), np.linspace(y0, y1, ny + 1)); Z = np.array([[hf(a, b_) for a, b_ in zip(p, q)] for p, q in zip(X, Y)])
    for _ in range(26):
        P = np.pad(Z, 1, mode='edge'); S_ = (P[:-2, 1:-1] + P[2:, 1:-1] + P[1:-1, :-2] + P[1:-1, 2:]) / 4; Z = np.maximum(S_, Z * .985)
    bm = bmesh.new(); V = [[bm.verts.new((X[j, i], Y[j, i], Z[j, i])) for i in range(nx + 1)] for j in range(ny + 1)]; uv = bm.loops.layers.uv.new('UVMap')
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]))
            for l, (a, b_) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[uv].uv = (a / nx, b_ / ny)
    o = obj(name, bm, mat); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .0012; s.offset = 1; return o

def napkin(loc, rz, c='#3f5f86'):
    m = Mat('nap', srgb(c), .9, Sheen_Weight=.4); v = m.n('TexVoronoi', Scale=900); m.l(m.coord((1, .5, 1)), v.inputs['Vector']); m.bump(v.outputs['Distance'], .35, .0006); m.bump(m.noise(30, 5, .6, m.coord()), .4, .003)
    r = bpy.data.objects.new('nap', None); col.objects.link(r); r.location = loc; r.rotation_euler = (0, 0, rz)
    for i in range(3): o = box('np', (.082 - .002 * i, .165 - .003 * i, .0022), m.m, (.0008 * i, .001 * i, .0014 + .0023 * i), (0, 0, .012 * (i - 1)), b=.0010); o.parent = r
    return r

def tumbler(loc, fill_=0.0):
    r = bpy.data.objects.new('tum', None); col.objects.link(r); r.location = loc
    lathe('tm', [(0, .001), (.026, .001), (.029, .003), (.036, .092), (.0366, .0935), (.0352, .0935), (.0345, .092), (.0272, .012), (0, .010)], gl).parent = r
    if fill_: lathe('wt', [(0, .0102), (.0271, .0122), (.0271 + .0073 * fill_, .012 + .080 * fill_), (0, .012 + .080 * fill_)], m_glass('water', (.97, .99, 1), 1.33, .97)).parent = r
    return r

def pot(loc, c='#2f5d53', R=.098, h=.112):
    """An enamelled cast-iron pot, its lid a little open"""
    m = Mat('enamel', srgb(c), .16, coat=.8, Coat_Roughness=.04); n = m.noise(14, 5, .6, m.coord()); m.l(m.ramp(n, [(.3, tuple(x * .72 for x in srgb(c))), (.7, srgb(c))]), m.p.inputs['Base Color']); m.bump(m.noise(120, 3, .5, m.coord()), .06, .0008); m = m.m
    cream = ceramic('encream', '#efe7d6', .2); r = bpy.data.objects.new('pot', None); col.objects.link(r); r.location = loc
    lathe('pt', [(0, 0), (R * .86, 0), (R * .95, .006), (R, .02), (R * 1.01, h - .006), (R * 1.03, h - .003), (R * 1.03, h), (R * .97, h)], m, seg=128).parent = r
    lathe('pti', [(R * .97, h), (R * .95, h - .006), (R * .94, .02), (R * .85, .008), (0, .008)], cream, seg=128).parent = r
    l = bpy.data.objects.new('lid', None); col.objects.link(l); l.parent = r; l.location = (.012, .004, h + .003); l.rotation_euler = (.0, .055, 0)
    lathe('ld', [(R * 1.02, 0), (R * 1.03, .003), (R * .98, .008), (R * .70, .019), (R * .35, .025), (0, .027)], m, seg=128).parent = l
    lathe('kn', [(0, .026), (.009, .027), (.008, .033), (.013, .037), (.0175, .043), (.0165, .049), (.010, .053), (0, .054)], brass, seg=64).parent = l
    for s in (-1, 1):
        bm = bmesh.new(); rows = []
        for i in range(25):
            a = math.pi * i / 24; cx_, cy_ = .030 * math.cos(a), .024 * math.sin(a) ** .7
            rows.append([bm.verts.new((s * (R * .985 + cy_ + .006 * math.cos(p) * .6), cx_ * 1.0, h * .74 + .0065 * math.sin(p))) for p in [2 * math.pi * k / 14 for k in range(14)]])
        for a, b_ in zip(rows, rows[1:]):
            for k in range(14): bm.faces.new((a[k], a[(k + 1) % 14], b_[(k + 1) % 14], b_[k]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = obj('hd', bm, m); o.parent = r
    return r

def plant(loc, n=46, seed=3):
    """A basil in a clay pot"""
    q = random.Random(seed); clay = Mat('clay', srgb('#b5673f'), .85); clay.bump(clay.noise(120, 5, .6, clay.coord()), .3, .001); lf = Mat('leaf', srgb('#4f7d2f'), .45, Transmission_Weight=.0, Subsurface_Weight=.25, Subsurface_Scale=.004)
    lf.l(lf.ramp(lf.n('ObjectInfo').outputs['Random'], [(0, srgb('#355f22')), (1, srgb('#7da43c'))]), lf.p.inputs['Base Color'])
    r = bpy.data.objects.new('plant', None); col.objects.link(r); r.location = loc
    lathe('cp', [(0, 0), (.030, 0), (.040, .062), (.044, .063), (.045, .076), (.040, .076), (.037, .064), (0, .062)], clay.m).parent = r
    bm = bmesh.new(); rows = []
    for j in range(9):
        u = j / 8; w = .013 * math.sin(math.pi * u) ** .75; rows.append([bm.verts.new((w * k, .036 * u, .006 * math.sin(math.pi * u) - .010 * u * u + .004 * abs(k))) for k in (-1, -.5, 0, .5, 1)])
    for a, b_ in zip(rows, rows[1:]):
        for i in range(4): bm.faces.new((a[i], a[i + 1], b_[i + 1], b_[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); base_ = obj('lf', bm, lf.m); su = base_.modifiers.new('u', 'SUBSURF'); su.levels = su.render_levels = 1; base_.location = (0, 5, -5)
    for i in range(n):
        o = base_.copy(); col.objects.link(o); a = q.uniform(0, 6.28); d = .036 * math.sqrt(q.random()); z = .078 + .060 * q.random() * (1.2 - d / .04)
        o.location = (d * math.cos(a), d * math.sin(a), z); o.rotation_euler = (q.uniform(-.2, .7), q.uniform(-.4, .4), a - 1.57 + q.uniform(-.5, .5)); s = q.uniform(.7, 1.35); o.scale = (s, s, s); o.parent = r
    return r

def lean(tilt=-24, x=0, y=-.02, rz=0., z=0.):
    """The phone stands on its lower edge and leans back"""
    T_ = math.radians(tilt); root.rotation_euler = (T_, 0, rz); h = PH / 2
    root.location = (x, y, z + .0008 + h * math.cos(T_) + PD * math.sin(-T_) * 0)
