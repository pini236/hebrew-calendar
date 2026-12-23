"""The things that stand beside the telephone, one set for every case, so that each balcony is somebody's own."""
from lib import *
import ledge, ir
import bird as BD


def grid_surface(name, x0, x1, y0, y1, n, m, fz, mat):
    X, Y = np.meshgrid(np.linspace(x0, x1, n), np.linspace(y0, y1, m), indexing='ij'); return obj(mesh(name, np.stack(fz(X, Y), -1).reshape(-1, 3), grid_faces(n, m), [mat], smooth=True))


def linen(name='linen', c=(.72, .70, .66)):
    m, t = material(name)
    if t:
        x, y, z = t.xyz(t.pos); w = t.m('MULTIPLY', t.m('SINE', t.m('MULTIPLY', x, 5200.)), t.m('SINE', t.m('MULTIPLY', t.m('ADD', y, z), 5200.))); f = t.noise(t.pos, 90, 5); q = t.mix(f, [k * .92 for k in c], c)
        t.out(t.n('ShaderNodeMixShader', {0: .18, 1: t.principled(q, .85, t.bump(t.m('ADD', t.m('MULTIPLY', w, .25), f), .0006, .5), Sheen_Weight=.3), 2: t.n('ShaderNodeBsdfTranslucent', {0: q})}))
    return m


def cloth_top(at, x0, x1, half, drop=.22):
    """A white cloth on a small table: ironed creases, soft waves where it hangs."""
    x, y, z = at; sx = np.r_[np.linspace(-1, 1, 260)]
    def f(X, Y):
        o = np.maximum(np.abs(Y) - half, 0); hang = np.minimum(o / .012, 1); r = .012; s = np.sign(Y); wave = .016 * np.sin(X * 26 + 1.3 * np.sin(X * 7)) * ss(.0, .16, o)
        yy = np.where(o > 0, s * (half + r * np.sin(np.minimum(o / r, 1.57)) + wave), Y); zz = np.where(o > 0, -r * (1 - np.cos(np.minimum(o / r, 1.57))) - np.maximum(o - r * 1.57, 0), 0.)
        crease = .0016 * np.exp(-np.abs(((X - x) % .27) - .135) / .004) + .0013 * np.exp(-np.abs(Y + .02) / .004); wr = .0016 * fbm(X * 5, Y * 5, 3) + .0008 * fbm(X * 17, Y * 9, 8)
        return X, y + yy, z + zz + (crease + wr) * (o == 0)
    return grid_surface('cloth', x + x0, x + x1, -half - drop, half + drop, 420, 260, f, linen())


def challah(at, turn=0., L=.30, seed=1):
    """Three strands, plaited, egg-washed and strewn with sesame."""
    g = np.random.default_rng(seed); m, t = material('crust')
    if t:
        n, f = t.noise(t.local, 26, 6, .65), t.noise(t.local, 160, 4, .7); k = t.attr('k'); c = t.mix(t.rng(t.m('ADD', k, t.m('MULTIPLY', n, .5)), .35, 1.15), (.50, .25, .075), (.20, .062, .014)); c = t.mix(t.m('MULTIPLY', t.rng(f, .55, .75), .3), c, (.42, .19, .05)); t.out(t.principled(c, .33, t.bump(t.m('ADD', f, n), .0012, .5), Coat_Weight=.35, Coat_Roughness=.22, Subsurface_Weight=.12, Subsurface_Scale=.004))
    n, sd = 200, 30; u = np.linspace(0, 1, n); taper = np.sin(np.pi * np.clip(.045 + .91 * u, 0, 1)) ** .62; V, F, K_ = [], [], []; M = np.array(Matrix.Translation(at) @ Matrix.Rotation(turn, 4, 'Z')); top = []
    for s in range(3):
        a = 2 * np.pi * (3.1 * u + s / 3); C = np.stack([(u - .5) * L, .036 * taper * np.sin(a), .041 * taper + .017 * taper * np.sin(2 * a)], 1); T = unit(np.gradient(C, axis=0)); X = unit(np.cross([0, 0, 1.], T)); Y = np.cross(T, X); th = np.arange(sd) / sd * 2 * np.pi; r = (.0285 * taper + .002) * np.sqrt(np.clip(np.minimum(u, 1 - u) / .022, .0004, 1))
        lump = 1 + .06 * vnoise(u[:, None] * 22 + s * 9, th[None] * 1.2, seed); P = C[:, None] + (r[:, None] * lump)[..., None] * (X[:, None] * np.cos(th)[None, :, None] * 1.12 + Y[:, None] * np.sin(th)[None, :, None]); P[..., 2] = np.maximum(P[..., 2], .001); N = unit(P - C[:, None]); F.append(grid_faces(n, sd, True)[:, ::-1] + n * sd * s); V.append(P.reshape(-1, 3)); K_.append(np.clip(P[..., 2] / .085, 0, 1).ravel()); top.append((P, N))
    V = np.concatenate(V); obj(mesh('challah', V, np.concatenate(F), [m], dict(k=np.concatenate(K_)), smooth=True), None, Matrix(M))
    B = Build(); B.tube([(-.0015, 0, 0), (-.0007, 0, .0001), (.0005, 0, 0), (.0015, 0, 0)], [.0002, .0008, .00095, .0002], 7, 0); se = B.mesh(f'sesame{seed}', [plain('sesame', (.62, .47, .28), .5)], True); pts, eu = [], []
    P = np.concatenate([p.reshape(-1, 3) for p, _ in top]); N = np.concatenate([q.reshape(-1, 3) for _, q in top]); i = np.flatnonzero((N[:, 2] > .35) & (P[:, 2] > .045)); from_ = P[i]; keep = [j for j, p in zip(i, from_) if True]; i = g.choice(i, 1500); p, q = P[i], N[i]; Q = P[None, ::37] if False else None
    p = p + q * .0004; w = p @ M[:3, :3].T + M[:3, 3]; tilt = np.stack([-np.arcsin(q[:, 1].clip(-1, 1)), np.arcsin(q[:, 0].clip(-1, 1)), 0 * p[:, 0]], 1); scatter(f'sesame{seed}s', [se], w, turn + g.uniform(0, 6.28, len(w)), g.uniform(.8, 1.15, len(w)), None, tilt * .7)


def bottle(at, r=.0375, h=.30):
    """A bottle of wine: dark green glass, full, a plain paper label, foil at the neck."""
    m, t = material('bottleglass')
    if t: t.out(t.principled((.004, .010, .004), .04, None, Specular_IOR_Level=.6, Coat_Weight=.5, Coat_Roughness=.02))
    p, t = material('winelabel')
    if t:
        x, y, z = t.xyz(t.local); q = t.mix(t.noise(t.local, 300, 3), (.66, .60, .47), (.74, .69, .57)); line = t.m('MAXIMUM', t.rng(t.m('ABSOLUTE', t.m('SUBTRACT', z, .148)), .0011, .0007), t.rng(t.m('ABSOLUTE', t.m('SUBTRACT', z, .072)), .0011, .0007)); q = t.mix(line, q, (.30, .18, .05)); t.out(t.principled(q, .6, t.bump(t.noise(t.local, 500, 3), .0002, .5)))
    B = Build(); B.lathe([(.001, .001), (r * .9, .0), (r, .005), (r, h * .60), (r * .97, h * .635), (r * .80, h * .685), (r * .50, h * .735), (r * .385, h * .78), (.0138, h * .84), (.0135, h * .93), (.0155, h * .935), (.0155, h * .965), (.0138, h * .97), (.0138, h * .999), (.001, h)], 72, 0); a = np.linspace(-1.9, 1.9, 60) + np.pi; B.add(np.concatenate([np.stack([(r + .0003) * np.cos(a), (r + .0003) * np.sin(a), 0 * a + z], 1) for z in (.060, .160)]), grid_faces(2, 60), 1); B.lathe([(.0145, h * .80), (.0143, h * .93), (.0160, h * .934), (.0160, h * .966), (.0144, h * .971), (.0144, h * 1.001), (.001, h * 1.002)], 48, 2)
    obj(B.mesh('bottle', [m, p, plain('foil', (.20, .035, .03), .32, .08, 120, Metallic=.7)], True), None, Matrix.Translation(at))


def lets_light(t, shader, c):
    """Light on its way to a lamp goes straight through the glass, tinted; otherwise what stands inside a glass stays black."""
    return t.n('ShaderNodeMixShader', {0: t.n('ShaderNodeLightPath').outputs['Is Shadow Ray'], 1: shader, 2: t.n('ShaderNodeBsdfTransparent', {0: c})})


def tea(at, r=.036, h=.098):
    """A glass of tea with mint, still hot."""
    g, t = material('teaglass')
    if t: t.out(lets_light(t, t.n('ShaderNodeBsdfGlass', {'Color': (.995, .998, .996), 'IOR': 1.45, 'Roughness': .0}), (.95, .96, .95)))
    q, t = material('teawater')
    if t: t.out(lets_light(t, t.n('ShaderNodeMixShader', {0: .5, 1: t.n('ShaderNodeBsdfGlass', {'Color': (.985, .84, .56), 'IOR': 1.05, 'Roughness': .0}), 2: t.n('ShaderNodeAddShader', {0: t.n('ShaderNodeBsdfTranslucent', {0: (.95, .42, .08)}), 1: t.n('ShaderNodeBsdfDiffuse', {0: (.55, .22, .04)})})}), (.95, .70, .35)))
    B = Build(); w = .0022; B.lathe([(.001, 0), (r * .80, 0), (r * .84, .003), (r * .90, .02), (r, h - .002), (r - .0006, h), (r - w + .0006, h), (r - w, h - .002), (r * .90 - w, .02), (r * .82 - w, .010), (.001, .009)], 80, 0); B.lathe([(.001, .0096), (r * .82 - w - .0004, .0106), (r * .90 - w - .0004, .02), (r * .975 - w - .0004, h * .80), (.001, h * .80)], 80, 1); obj(B.mesh('tea', [g, q], True), None, Matrix.Translation(at))


def mint(at, seed=3, n=11, tall=.10):
    """Sprigs with toothed leaves in pairs."""
    g = np.random.default_rng(seed); m, t = material('mint')
    if t: k = t.attr('c'); u, v, _ = t.xyz(t.attr('luv', True)); vein = t.m('MAXIMUM', t.rng(t.m('ABSOLUTE', v), .07, .0), t.m('MULTIPLY', t.rng(t.m('SINE', t.m('MULTIPLY', t.m('SUBTRACT', u, t.m('MULTIPLY', t.m('ABSOLUTE', v), .28)), 46.)), .75, 1.), .7)); c = t.mix(k, (.030, .105, .022), (.10, .24, .05)); c = t.mix(t.m('MULTIPLY', vein, .4), c, (.20, .32, .10)); t.out(t.n('ShaderNodeMixShader', {0: .4, 1: t.principled(c, .5, t.bump(t.m('SUBTRACT', t.noise(t.local, 300, 3), vein), .0007, .8), Specular_IOR_Level=.35), 2: t.n('ShaderNodeBsdfTranslucent', {0: t.mix(.4, c, (.32, .52, .08))})}))
    pu, pv = np.meshgrid(np.linspace(0, 1, 26), np.linspace(-1, 1, 9), indexing='ij'); wd = np.sin(np.pi * pu ** .80) ** .8 * (.30 + .016 * np.sin(pu * 75)); V, F, C, U, k, S = [], [], [], [], 0, Build()
    for i in range(n):
        a = g.uniform(0, 6.28); ln = g.uniform(.2, 1.); H = tall * g.uniform(.6, 1.15); q = np.linspace(0, 1, 14); P = np.array(at) + np.stack([np.cos(a) * ln * (.012 + H * .55 * q ** 1.6), np.sin(a) * ln * (.012 + H * .55 * q ** 1.6), H * q * (1 - .22 * ln * q)], 1); S.tube(P, np.linspace(.0013, .0007, 14), 6, 0)
        for j in range(3, 14):
            T = unit(P[min(j + 1, 13)] - P[j - 1]); size = .031 * np.interp(j, [3, 7, 11, 13], [.75, 1, .72, .36]) * g.uniform(.85, 1.15)
            for sd in (0, np.pi):
                b = j * 1.571 + sd + a; X0 = unit(np.cross(T, [.3, .1, 1.])); Y0 = np.cross(T, X0); out = X0 * np.cos(b) + Y0 * np.sin(b); X = unit(out + T * g.uniform(.1, .7) * (1 if j < 12 else 2.4)); Y = unit(np.cross(T, X)); N = np.cross(X, Y); h = -.22 * pu ** 2 * g.uniform(.3, 1.3) + .30 * np.abs(pv) * wd + .012 * np.sin(pu * 40) * np.abs(pv)
                V.append((P[j] + size * (pu[..., None] * X + (pv * wd)[..., None] * Y + h[..., None] * N)).reshape(-1, 3)); F.append(grid_faces(26, 9) + k); k += 26 * 9; C.append(np.full(26 * 9, g.random())); U.append(np.stack([pu, pv, 0 * pu], -1).reshape(-1, 3))
    obj(mesh('mintleaves', np.concatenate(V), np.concatenate(F), [m], dict(c=np.concatenate(C), luv=np.concatenate(U)), smooth=True)); obj(S.mesh('mintstalks', [plain('mintstalk', (.10, .15, .05), .5)], True))


def wood(name='tablewood', a=(.15, .075, .034), b=(.30, .165, .08)):
    m, t = material(name)
    if t:
        p = t.pos; v = t.vm('MULTIPLY', p, (3., 46., 46.)); n = t.noise(v, 1., 7, .65, 1.4); f = t.noise(t.vm('MULTIPLY', p, (24, 900, 900)), 1., 3, .7); y = t.xyz(p)[1]; gap = t.rng(t.m('PINGPONG', t.m('ADD', y, 100.), .048), .0011, .0006); c = t.mix(n, a, b); c = t.mix(t.m('MULTIPLY', f, .3), c, [k * .5 for k in a]); c = t.mix(gap, c, (.006, .004, .003))
        t.out(t.principled(c, t.rng(n, .3, .7, .38, .55), t.bump(t.m('SUBTRACT', t.m('ADD', t.m('MULTIPLY', n, .5), f), t.m('MULTIPLY', gap, 3.)), .0007, .7), Coat_Weight=.15, Coat_Roughness=.3))
    return m


def feather(at, turn, length=.105):
    """One white feather, left on the stone. She has been here."""
    import logan
    v, uv = BD.feather(length, .030, .32, 77, 1); v = v * [1, 1, 1.]; v[:, 2] += .006 + .10 * (v[:, 0] - length * .4) ** 2 / length; q = grid_faces(BD.NU, BD.NV); o = obj(mesh('lostfeather', v, q, [logan.feather_mat()], dict(fuv=np.column_stack([uv, 0 * uv[:, 0]]), kind=np.zeros(len(v)), seed=np.full(len(v), .4)), smooth=True)); B = Build(); B.tube([(-.018, 0, .006), (0, 0, .0062), (length * .5, -.05 * length * .25, .0066), (length * .95, -.05 * length * .9, .0050)], [.0009, .0010, .0006, .0002], 7, 0); s = obj(B.mesh('quill', [plain('quill', (.66, .60, .50), .4)], True)); M = Matrix.Translation(at) @ Matrix.Rotation(turn, 4, 'Z')
    o.matrix_world = s.matrix_world = M


def bench(what, look):
    if what == 'flower': ledge.cap(-1, 1, 0, 0); ledge.pot((0, 0, 0)); ledge.geranium((0, 0, .084)); look((-.55, -.12, .30), (0, 0, .15), 60, 8)
    elif what == 'table': cloth_top((0, 0, 0), -.8, 1.4, .30); bottle((.05, .02, 0)); challah((.17, -.17, .001), .5); look((-.62, -.10, .30), (.09, -.05, .07), 50, 11)
    elif what == 'night': obj(mesh('t', [(-1, -.4, 0), (1.5, -.4, 0), (1.5, .4, 0), (-1, .4, 0)], np.array([[0, 1, 2, 3]]), [wood()])); tea((0, 0, 0)); mint((.0, 0, .055), 5, 4, .075); look((-.45, -.10, .20), (0, 0, .055), 60, 11)
    elif what == 'mint': ledge.cap(-1, 1, 0, 0); ledge.pot((0, 0, 0)); mint((0, 0, .08), 3, 26, .15); feather((-.16, .06, .001), 2.4); look((-.55, -.12, .30), (0, 0, .10), 55, 9)
