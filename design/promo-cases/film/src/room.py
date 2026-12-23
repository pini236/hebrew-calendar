"""One room, one table by a window, true scale in metres. The table top is z = 0, the window wall is at y = WY, the garden is beyond it and two floors down."""
from lib import *
import plants
WY, X0, X1, Z0, Z1 = 1.25, -.78, .86, .10, 1.62


def linen(name='linen', c=(.70, .665, .60)):
    m, t = material(name)
    if t:
        p = t.local; x, y, _ = t.xyz(p)
        w = t.vec(t.m('ADD', x, t.m('MULTIPLY', t.noise(p, 30, 3), .004)), t.m('ADD', y, t.m('MULTIPLY', t.noise(t.vm('ADD', p, (5, 3, 1)), 30, 3), .004)))
        u, v, _ = t.xyz(w); K = 2 * math.pi / .00082
        a, b = (t.m('MULTIPLY_ADD', t.m('SINE', t.m('MULTIPLY', q, K)), .5, .5) for q in (u, v))
        slub = t.m('ADD', t.noise(t.vm('MULTIPLY', p, (18, 900, 1)), 1., 4, .7), t.noise(t.vm('MULTIPLY', p, (900, 18, 1)), 1., 4, .7))        # threads are thicker here and there
        h = t.m('ADD', t.m('MULTIPLY', a, b), t.m('MULTIPLY', slub, .9))
        k = t.mix(t.rng(slub, .75, 1.25), [q * .80 for q in c], [min(1, q * 1.08) for q in c])
        k = t.mix(t.rng(t.noise(p, 5, 5), .3, .75), k, t.mix(1., k, (.93, .92, .90), 'MULTIPLY'))
        t.out(t.principled(k, .88, t.bump(h, .00016, .55), Sheen_Weight=.25, Sheen_Roughness=.4, Specular_IOR_Level=.2))
    return m


def plaster(c=(.66, .63, .575)):
    m, t = material('plaster')
    if t:
        n = t.noise(t.pos, 2.2, 7, .62); f = t.noise(t.pos, 60, 5, .7)
        t.out(t.principled(t.mix(t.rng(n, .3, .7), [q * .9 for q in c], c), .93, t.bump(t.m('ADD', n, t.m('MULTIPLY', f, .18)), .006, .5)))
    return m


def paint():
    m, t = material('frame paint')
    if t:
        n = t.noise(t.vm('MULTIPLY', t.pos, (40, 40, 5)), 3, 6, .6); w = t.noise(t.pos, 7, 6, .65)
        t.out(t.principled(t.mix(t.rng(w, .35, .75), (.50, .475, .43), (.64, .62, .575)), t.m('ADD', .30, t.m('MULTIPLY', w, .3)), t.bump(n, .0008, .5)))
    return m


def pane():
    m, t = material('pane')
    if t:
        n = t.bump(t.noise(t.pos, 2.2, 3), .02, .25)
        f = t.n('ShaderNodeFresnel', {'IOR': 1.5, 'Normal': n}); d = t.rng(t.noise(t.pos, 5, 8, .72), .42, .9, 0, .055)              # a little dust, seen only against the sun
        a = t.n('ShaderNodeMixShader', {0: f, 1: t.n('ShaderNodeBsdfTransparent', {0: (.96, .975, .965)}), 2: t.n('ShaderNodeBsdfGlossy', {'Roughness': .0, 'Normal': n})})
        t.out(t.n('ShaderNodeMixShader', {0: d, 1: a, 2: t.n('ShaderNodeBsdfTranslucent', {0: (.8, .8, .8)})}))
    return m


def sheer():
    m, t = material('sheer')
    if t:
        x, y, z = t.xyz(t.n('ShaderNodeUVMap').outputs[0]); K = 2 * math.pi / .0011
        n = t.noise(t.vec(t.m('MULTIPLY', x, 700), t.m('MULTIPLY', z, 14), 0), 1, 4, .7)
        c = t.mix(n, (.74, .71, .65), (.86, .84, .79))
        s = t.n('ShaderNodeMixShader', {0: .62, 1: t.n('ShaderNodeBsdfDiffuse', {0: c}), 2: t.n('ShaderNodeBsdfTranslucent', {0: c})})
        t.out(t.n('ShaderNodeMixShader', {0: t.m('ADD', .66, t.m('MULTIPLY', n, .22)), 1: t.n('ShaderNodeBsdfTransparent'), 2: s}))
    return m


def curtain(xa, xb, y, za, zb, folds, seed):
    g = np.random.default_rng(seed); n, k = 420, 60
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, k), indexing='ij'); ph = np.cumsum(g.uniform(.6, 1.5, folds + 2)); ph = np.interp(u * folds, np.arange(folds + 2), ph)
    a = .030 * (.55 + .6 * v) * (1 + .4 * vnoise(u * 9, v * 1.5, seed))
    x = xa + (xb - xa) * (u + .012 * np.sin(ph * 6.28 + 1) * v) + .03 * vnoise(u * 3, v * 2, seed + 3) * v
    Y = y + a * np.sin(ph * 6.28) + .02 * fbm(u * 6, v * 2.5, seed + 1) * v
    me = mesh('curtain', np.stack([x, Y, zb + (za - zb) * v], -1).reshape(-1, 3), grid_faces(n, k), [sheer()], uv=np.stack([u * 1.7, v * (zb - za)], -1).reshape(-1, 2), smooth=True)
    return obj(me)


def cloth(seed=4):
    """The table under its cloth: the creases of folding, and soft swells where it was pulled straight."""
    x, y = np.meshgrid(np.linspace(-1.1, 1.1, 720), np.linspace(-.95, .72, 560), indexing='ij')
    z = .0016 * fbm(x * 4, y * 4, seed, 4) + .0011 * fbm(x * 3 + y * 7, y * 2.5 - x, seed + 9, 3, True) - .0016
    for q, a, p in ((x, .0016, -.21), (x, -.0014, .235), (y, .0013, .20)): z += a * np.exp(-np.abs(q - p + .004 * vnoise((y if q is x else x) * 6, 0 * x, seed)) / .008)
    e = np.maximum(y - .62, 0); z = np.where(y > .62, z - e * 3.5, z); y = np.where(y > .62, .62 + e * .15, y)
    return obj(mesh('cloth', np.stack([x, y, np.minimum(z, .0012)], -1).reshape(-1, 3), grid_faces(720, 560), [linen()], smooth=True))


def shell():
    B = Build(); P, F, C = 0, 1, 2; D = .34
    B.boxes([(-3.2, WY, -.9), (X1, WY, -.9), (X0, WY, -.9), (X0, WY, Z1)], [(X0, WY + D, 2.1), (3.2, WY + D, 2.1), (X1, WY + D, Z0), (X1, WY + D, 2.1)], P)
    B.box((-3.2, -3.6, -.9), (-3.15, WY, 2.1), P); B.box((3.15, -3.6, -.9), (3.2, WY, 2.1), P); B.box((-3.2, -3.65, -.9), (3.2, -3.6, 2.1), P); B.box((-3.2, -3.6, 2.1), (3.2, WY, 2.15), P); B.box((-3.2, -3.6, -.95), (3.2, WY, -.9), C)
    o = B.mesh('shell', [plaster(), paint(), plain('floor', (.36, .32, .27), .4, .15, 6)]); obj(o)
    B = Build(); y = WY + .16; w = .034                                           # the wooden window: outer frame, two sashes, bars, a handle
    B.box((X0 - .04, WY - .05, Z0 - .035), (X1 + .04, WY + .12, Z0), 0)
    for a, b in (((X0, y, Z0), (X0 + w, y + .06, Z1)), ((X1 - w, y, Z0), (X1, y + .06, Z1)), ((X0, y, Z0), (X1, y + .06, Z0 + w)), ((X0, y, Z1 - w), (X1, y + .06, Z1))): B.box(a, b)
    m = (X0 + X1) / 2
    for a, b in ((X0 + w, m), (m, X1 - w)):
        q = .046
        for lo, hi in (((a, Z0 + w), (a + q, Z1 - w)), ((b - q, Z0 + w), (b, Z1 - w)), ((a, Z0 + w), (b, Z0 + w + q * 1.3)), ((a, Z1 - w - q), (b, Z1 - w))): B.box((lo[0], y - .02, lo[1]), (hi[0], y + .025, hi[1]))
        for z in (.62, 1.12): B.box((a + q, y - .008, z), (b - q, y + .014, z + .022))
    o = obj(B.mesh('window', [paint()])); b = o.modifiers.new('b', 'BEVEL'); b.width, b.segments = .003, 2
    g = np.random.default_rng(3); V, Fc = [], []
    for a, b in ((X0 + w + .046, m - .046), (m + .046, X1 - w - .046)):
        for lo, hi in ((Z0 + .09, .62), (.642, 1.12), (1.142, Z1 - .08)):
            t = g.normal(0, .0016, 4); Fc.append(np.arange(4) + len(V) * 4); V.append([(a, y + t[0], lo), (b, y + t[1], lo), (b, y + t[2], hi), (a, y + t[3], hi)])
    obj(mesh('panes', np.reshape(V, (-1, 3)), np.array(Fc), [pane()]))


def shelf():
    """What the glass of the telephone sees behind the lens: a wall of books and a lamp."""
    g = np.random.default_rng(12); B = Build(); y = -3.3
    for z in np.arange(-.85, 2.0, .36): B.box((-1.9, y, z), (1.6, y + .30, z + .024), 0)
    for x in (-1.9, -.75, .42, 1.576): B.box((x, y, -.9), (x + .024, y + .30, 2.05), 0)
    lo, hi, m = [], [], []
    for z in np.arange(-.85, 1.9, .36):
        x = -1.86
        while x < 1.54:
            n = g.integers(3, 12); w = g.uniform(.026, .055); c = g.integers(1, 7); h = g.uniform(.24, .31)
            for _ in range(n):
                if x + w > 1.55: break
                lo.append((x, y + .03, z + .024)); hi.append((x + w - .002, y + .25 + g.normal(0, .004), z + .024 + h)); m.append(c); x += w
            x += g.choice([0, .01, .06])
    for c in range(1, 7):
        k = [i for i in range(len(m)) if m[i] == c]
        if k: B.boxes(np.array(lo)[k], np.array(hi)[k], c)
    cols = [(.10, .012, .012), (.02, .045, .03), (.015, .025, .06), (.16, .10, .045), (.05, .028, .018), (.28, .24, .17)]
    obj(B.mesh('books', [plain('shelfwood', (.17, .095, .05), .5, .2, 9)] + [plain('book%d' % i, c, .45, .2, 14) for i, c in enumerate(cols)]))


def garden(seed=6):
    """Carob and olive crowns between the window and the sun, and a stone house behind them."""
    g = np.random.default_rng(seed)
    L = [plants.leaf_mat('leafA', (.035, .075, .018), (.12, .19, .045), .5), plants.leaf_mat('leafB', (.075, .095, .055), (.20, .23, .14), .45)]
    T = [plants.tree(20 + i, 8.5, 7000, .19, L[i % 2]) for i in range(4)]
    P = np.array([(-3.6, 8.5), (-.6, 12.5), (3.6, 9.5), (6.5, 14.), (-7.5, 14.), (1.8, 19.), (-4.5, 21.), (9, 22), (-11, 23)], float)
    scatter('trees', T, np.c_[P, np.full(len(P), -5.6)], g.uniform(0, 6.28, len(P)), g.uniform(.85, 1.15, len(P)), np.arange(len(P)) % 4)
    B = Build(); B.box((-60, 6, -7.1), (60, 120, -7), 0); obj(B.mesh('ground', [plain('ground', (.16, .15, .09), .95, .3, .8)]))
    m, t = material('stone')
    if t:
        b = t.n('ShaderNodeTexBrick', {'Vector': t.vec(t.xyz(t.pos)[0], t.xyz(t.pos)[2]), 'Color1': (.62, .52, .38, 1), 'Color2': (.50, .42, .31, 1), 'Mortar': (.33, .29, .23, 1), 'Scale': 1., 'Mortar Size': .012, 'Brick Width': .62, 'Row Height': .29})
        n = t.noise(t.pos, 7, 7, .65); t.out(t.principled(t.mix(n, t.mix(1., b.outputs[0], (.7, .7, .7), 'MULTIPLY'), b.outputs[0]), .92, t.bump(n, .03, .6)))
    B = Build(); g = np.random.default_rng(2)
    for x0, x1, y, h in ((-16, -3.5, 30, 6.5), (-1.5, 12, 34, 4.2), (14, 26, 31, 7.5)):
        B.box((x0, y, -7), (x1, y + 9, h), 0); B.box((x0 - .2, y - .2, h), (x1 + .2, y + 9, h + .25), 0)
        for z in np.arange(-5.6, h - 1.8, 3.1):
            for x in np.arange(x0 + 1.3, x1 - 1.6, 2.7): B.box((x, y - .02, z), (x + 1.05, y + .3, z + 1.45), 1); B.box((x - .1, y - .12, z - .12), (x + 1.15, y + .02, z), 0)
    obj(B.mesh('houses', [m, plain('dark window', (.02, .025, .03), .15)]))


def pot(x, y, seed=5, r=.043, h=.080):
    """A hand-thrown pot and a small plant in it: what the telephone leans on."""
    m, t = material('clay')
    if t:
        n = t.noise(t.local, 55, 7, .68); z = t.xyz(t.local)[2]; ring = t.m('SINE', t.m('ADD', t.m('MULTIPLY', z, 1500), t.m('MULTIPLY', t.noise(t.local, 25, 2), 5)))
        t.out(t.principled(t.mix(t.rng(n, .3, .72), (.36, .20, .125), (.56, .36, .245)), .82, t.bump(t.m('ADD', n, t.m('MULTIPLY', ring, .10)), .0011, .8), Specular_IOR_Level=.3))
    B = Build(); q = r * .70
    B.lathe([(.001, 0), (q - .002, 0), (q, .002), (r * .94, h * .76), (r * .955, h * .775), (r * 1.09, h * .78), (r * 1.115, h * .80), (r * 1.13, h * .975), (r * 1.115, h), (r * 1.05, h), (r * 1.0, h * .97), (r * .93, h * .80), (r * .90, h * .72)], 96, 0, (0, 0))
    o = obj(B.mesh('pot', [m], True)); o.location = (x, y, 0)
    a, d = np.meshgrid(np.linspace(0, 6.2832, 90), np.linspace(0, r * .97, 34), indexing='ij'); X, Y = d * np.cos(a), d * np.sin(a)
    s = obj(mesh('soil', np.stack([X, Y, h * .86 + .004 * fbm(X * 110, Y * 110, 3)], -1).reshape(-1, 3), grid_faces(90, 34), [plain('soil', (.035, .022, .014), .95, .4, 300, .002)], smooth=True)); s.location = (x, y, 0)
    herb(x, y, h * .84, seed); return o


def herb(x, y, z, seed, stems=22):
    """Stems that rise and arch, leaves in pairs, each a cupped oval with a sunk midrib and its own twist."""
    g = np.random.default_rng(seed); m, t = material('herb')
    if t:
        u, v, _ = t.xyz(t.n('ShaderNodeUVMap').outputs[0]); q = t.m('ABSOLUTE', t.m('SUBTRACT', v, .5)); rib = t.rng(q, .0, .035, 1, 0); side = t.m('SINE', t.m('MULTIPLY', t.m('SUBTRACT', u, t.m('MULTIPLY', q, .55)), 58.)); vein = t.m('MAXIMUM', rib, t.m('MULTIPLY', t.rng(side, .86, 1.), .45)); k = t.attr('c')
        c = t.mix(t.m('ADD', t.m('MULTIPLY', k, .7), t.m('MULTIPLY', t.noise(t.local, 120, 4), .3)), (.022, .062, .014), (.085, .155, .030)); c = t.mix(t.m('MULTIPLY', vein, .55), c, (.20, .27, .10))
        p = t.principled(c, t.m('ADD', .30, t.m('MULTIPLY', t.noise(t.local, 300, 3), .25)), t.bump(t.m('SUBTRACT', t.noise(t.local, 160, 3), t.m('MULTIPLY', vein, .8)), .0006, .7), Specular_IOR_Level=.42)
        t.out(t.n('ShaderNodeMixShader', {0: .38, 1: p, 2: t.n('ShaderNodeBsdfTranslucent', {0: t.mix(.4, c, (.30, .46, .06))})}))
    U, W_ = np.meshgrid(np.linspace(0, 1, 15), np.linspace(-1, 1, 9), indexing='ij'); half = .40 * np.sin(np.pi * U ** .82) ** .8 * (1 - .25 * U) + .004
    V, F, UV, C, B = [], [], [], [], Build(); n = 0
    for s in range(stems):
        a = g.uniform(0, 6.28); lean = g.uniform(.15, 1.) ** .8; lean *= .30 if np.sin(a) < -.25 else 1;                          # nothing grows through the telephone
        L = g.uniform(.06, .125); q = np.linspace(0, 1, 14); d = np.array([np.cos(a), np.sin(a), 0]); el = 1.45 - lean * (.35 + .95 * q ** 1.4); st = L / 13
        P = np.array([x, y, z]) + d * .012 * lean + d * np.r_[0, np.cumsum(np.cos(el[:-1]) * st)][:, None] + np.array([0, 0, 1.]) * np.r_[0, np.cumsum(np.sin(el[:-1]) * st)][:, None]
        B.tube(P, .0009 * (1 - .6 * q), 7, 0)
        for i in np.linspace(.22, 1, int(L / .0115)):
            for sd in (0, 1):
                o = np.array([np.interp(i, q, P[:, k]) for k in range(3)]); az = a + (np.pi if sd else 0) + i * 9.4 + g.normal(0, .35); e = g.normal(.38, .28) - .25 * lean; f = np.array([np.cos(az) * np.cos(e), np.sin(az) * np.cos(e), np.sin(e)])
                side = unit(np.cross([0, 0, 1.], f)); up = np.cross(f, side); tw = g.normal(0, .35); side, up = side * np.cos(tw) + up * np.sin(tw), up * np.cos(tw) - side * np.sin(tw); ln = g.uniform(.013, .025) * (1.1 - .45 * i)
                if min(o[1], o[1] + ln * f[1]) < y - .046: continue
                w = U * 0 + W_ * half; h = .30 * np.abs(W_) ** 1.6 * half - g.uniform(.10, .42) * U ** 2 + .012 * np.sin(U * 19 + g.uniform(0, 6)) * np.abs(W_)
                V.append((o + ln * (U[..., None] * f + w[..., None] * side + h[..., None] * up)).reshape(-1, 3)); F.append(grid_faces(15, 9) + n); UV.append(np.stack([U, W_ * .5 + .5], -1).reshape(-1, 2)); C.append(np.full(135, g.random() * .7 + .3 * i)); n += 135
    obj(mesh('herb', np.concatenate(V), np.concatenate(F), [m], {'c': np.concatenate(C)}, np.concatenate(UV), smooth=True)); obj(B.mesh('stems', [plain('stem', (.07, .10, .03), .5)], True))


def glint(cam, root, dx, dz, w=.62, h=1.05, d=2.3, k=2.2, rz=.0):
    """The other window of the room, behind the camera: set where the screen mirrors it, so its cold light lies across a corner of the glass."""
    bpy.context.view_layer.update(); n = (root.matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized(); p = root.matrix_world.translation; v = (p - cam.location).normalized(); q = (v - 2 * v.dot(n) * n).normalized(); x = q.cross(Vector((0, 0, 1))).normalized(); y = x.cross(q); c = p + q * d + x * dx + y * dz; a, b = math.cos(rz), math.sin(rz); x, y = x * a + y * b, y * a - x * b
    m, t = material('other window')
    if t: z = t.noise(t.pos, 3.2, 5, .6); t.out(t.n('ShaderNodeEmission', {0: t.mix(z, (.62, .74, 1.), (1., .95, .86)), 1: t.m('MULTIPLY', t.rng(z, .3, .7, .55, 1.25), k)}))
    V, F = [], []
    for i, (u0, u1) in enumerate(((-.5, -.03), (.03, .5))):
        for j, (v0, v1) in enumerate(((-.5, -.19), (-.16, .15), (.18, .5))): F.append(np.arange(4) + len(V) * 4); V.append([tuple(c + x * w * r + y * h * s) for r, s in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))])
    o = obj(mesh('other', np.reshape(V, (-1, 3)), np.array(F), [m])); o.visible_camera = False; return o


def build(phone, spp, w, h, az, el, sun, sky_k, col, haze, fill=0.):
    sc = reset(spp, w, h); sc.cycles.device = 'CPU'; sc.cycles.denoising_use_gpu = False; sc.cycles.transparent_max_bounces = 14; sc.cycles.transmission_bounces = 6; sc.cycles.max_bounces = 9; sc.cycles.diffuse_bounces = 4
    sky(math.radians(az), math.radians(el), sun, sky_k, col, haze, .6)
    sc.world.mist_settings.depth = 60.
    shell(); cloth(); shelf(); garden()
    A = bpy.data.lights.new('portal', 'AREA'); A.shape, A.size, A.size_y = 'RECTANGLE', X1 - X0, Z1 - Z0; A.cycles.is_portal = True; o = obj(A, 'portal'); o.location = ((X0 + X1) / 2, WY + .36, (Z0 + Z1) / 2); o.rotation_euler = (-math.pi / 2, 0, 0)
    A = bpy.data.lights.new('fill', 'AREA'); A.size, A.energy, A.color = 2.4, fill, (.86, .92, 1.); o = obj(A, 'fill'); o.location = (-1.5, -2.2, 1.7); o.rotation_euler = (Vector((0, 0, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler(); o.visible_glossy = False
    return sc
