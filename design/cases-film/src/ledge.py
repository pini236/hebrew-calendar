"""What the dove lands beside: the stone cap of a balcony over the street, a telephone somebody left leaning on a flower pot, and the town behind it."""
from lib import *
import ir
W, H, T, R = .0716, .1500, .0082, .0115


def ring(w, h, r, n=14):
    a = np.linspace(0, np.pi / 2, n); c, s = np.cos(a) ** .86, np.sin(a) ** .86
    return np.concatenate([np.stack([sx * (w / 2 - r + r * u), sy * (h / 2 - r + r * v)], 1) for (sx, sy), (u, v) in zip(((1, 1), (-1, 1), (-1, -1), (1, -1)), ((c, s), (s, c), (c, s), (s, c)))])


def skin(name, prof, mats, w=W, h=H, r=R, cap=False, uv=None):
    P = [np.c_[ring(w - 2 * i, h - 2 * i, max(r - i, .0006)), np.full(56, z)] for i, z in prof]; f = [grid_faces(len(prof), 56, True)[:, ::-1]] + ([np.arange(56)[None] + 56 * (len(prof) - 1)] if cap else []); v = np.concatenate(P)
    return obj(mesh(name, v, f, mats, uv=None if uv is None else np.c_[v[:, 0] / uv[0] + .5, v[:, 1] / uv[1] + .5], smooth=True))


def telephone(screen, k):
    mm = .001; z = T / 2
    band = skin('band', [(2.4 * mm, -z), (1.0 * mm, -z + .15 * mm), (.25 * mm, -z + .7 * mm), (0, -z + 1.6 * mm), (0, z - 1.6 * mm), (.25 * mm, z - .7 * mm), (.75 * mm, z - .15 * mm), (1.25 * mm, z)], [plain('titan', (.42, .40, .375), .30, .04, 300, Metallic=1.)])
    b = 1.25 * mm; edge = skin('rim', [(b, z), (b + .5 * mm, z + .02 * mm), (b + .6 * mm, z + .02 * mm)], [plain('black', (.004, .004, .005), .25)], cap=True)
    q = b + 1.75 * mm; w, h = W - 2 * q, H - 2 * q; m = bpy.data.materials.new('screen'); m.use_nodes = True; t = NT(m.node_tree); im = t.n('ShaderNodeTexImage', interpolation='Cubic'); im.image = bpy.data.images.load(screen); t.put(im.inputs[0], t.n('ShaderNodeUVMap').outputs[0]); t.out(t.n('ShaderNodeEmission', {0: t.mix(1., im.outputs[0], (.006, .006, .007), 'ADD'), 1: k}))
    lit = skin('lit', [(q, z + .05 * mm), (q + .01 * mm, z + .05 * mm)], [m], cap=True, uv=(w, h))
    B = Build(); B.lathe([(.0001, z + .07 * mm), (1.9 * mm, z + .07 * mm)], 30, 0, (0, h / 2 - 4.2 * mm)); eye = obj(B.mesh('lens', [plain('lens', (.002, .002, .003), .1)]))
    m, t = material('cover'); n = t.noise(t.local, 45, 6, .62, 1.2); smear = t.m('MULTIPLY', t.rng(n, .50, .75), .05); fr = t.n('ShaderNodeFresnel', {'IOR': 1.52}); g = t.n('ShaderNodeBsdfGlossy', {'Roughness': .015}); s = t.n('ShaderNodeBsdfGlossy', {'Roughness': .32})
    t.out(t.n('ShaderNodeMixShader', {0: smear, 1: t.n('ShaderNodeMixShader', {0: fr, 1: t.n('ShaderNodeBsdfTransparent'), 2: g}), 2: s}))
    cover = skin('cover', [(b, z - .1 * mm), (b + .06 * mm, z + .30 * mm), (b + .35 * mm, z + .52 * mm), (b + .9 * mm, z + .60 * mm), (b + 1.6 * mm, z + .62 * mm), (b + 3 * mm, z + .62 * mm)], [m], cap=True)
    B = Build(); B.box((W / 2 - .0008, .014, -.0012), (W / 2 + .00035, .031, .0012)); B.box((-W / 2 - .00035, .020, -.0012), (-W / 2 + .0008, .031, .0012)); B.box((-W / 2 - .00035, .006, -.0012), (-W / 2 + .0008, .017, .0012)); keys = obj(B.mesh('keys', [bpy.data.materials['titan']]))
    e = bpy.data.objects.new('telephone', None); bpy.context.scene.collection.objects.link(e)
    for o in (band, edge, lit, eye, cover, keys): o.parent = e
    e['h'] = H; return e


def stand(e, p, tilt, turn):
    """Facing -x, leaning back by tilt, turned a little."""
    M = Matrix.Rotation(math.radians(turn - 90), 4, 'Z') @ Matrix.Rotation(math.radians(90 - tilt), 4, 'X'); z = min((M @ Vector((0, -H / 2, q)))[2] for q in (-T / 2, T / 2)); e.matrix_world = Matrix.Translation((p[0], p[1], p[2] - z)) @ M


def geranium(at, seed=2, stems=34, flower=((.50, .012, .016), (.72, .05, .05))):
    g = np.random.default_rng(seed); m, t = material('geranium')
    if t:
        u, v, _ = t.xyz(t.attr('luv', True)); r, a = t.n('ShaderNodeVectorMath', {0: t.attr('luv', True)}, operation='LENGTH').outputs['Value'], t.m('ARCTAN2', v, u); ribs = t.rng(t.m('ABSOLUTE', t.m('SINE', t.m('MULTIPLY', a, 3.5))), .0, .10, 1, 0); zone = t.m('MULTIPLY', t.rng(r, .38, .52), t.rng(r, .72, .58)); k = t.attr('c')
        c = t.mix(k, (.028, .085, .016), (.095, .19, .035)); c = t.mix(t.m('MULTIPLY', zone, .55), c, (.05, .045, .018)); c = t.mix(t.m('MULTIPLY', ribs, .35), c, (.17, .25, .08)); n = t.bump(t.m('SUBTRACT', t.noise(t.local, 220, 4), ribs), .0006, .7)
        t.out(t.n('ShaderNodeMixShader', {0: .42, 1: t.principled(c, .55, n, Specular_IOR_Level=.3, Sheen_Weight=.15), 2: t.n('ShaderNodeBsdfTranslucent', {0: t.mix(.45, c, (.30, .48, .06))})}))
    p, t = material('petal')
    if t: q = t.mix(t.noise(t.local, 90, 3), *flower); t.out(t.n('ShaderNodeMixShader', {0: .45, 1: t.principled(q, .5), 2: t.n('ShaderNodeBsdfTranslucent', {0: q})}))
    na, nr = 29, 7; A, Q = np.meshgrid(np.linspace(-2.75, 2.75, na), np.linspace(0, 1, nr), indexing='ij'); V, F, C, UV, S, n = [], [], [], [], Build(), 0; PV, PF, pn = [], [], 0
    for i in range(stems):
        a = g.uniform(0, 6.28); bloom = i % 6 == 0; ln = g.uniform(.35, 1.) ** .7; L_ = g.uniform(.07, .13) * (1.25 if bloom else 1); q = np.linspace(0, 1, 12); el = 1.5 - ln * (.3 + 1.0 * q ** 1.5) * (.45 if bloom else 1); d = np.array([np.cos(a), np.sin(a), 0]); P = np.array(at) + d * .016 * ln + d * np.r_[0, np.cumsum(np.cos(el[1:]) * L_ / 11)][:, None] + np.array([0, 0, 1.]) * np.r_[0, np.cumsum(np.sin(el[1:]) * L_ / 11)][:, None]; S.tube(P, .0012, 6, 0); tip = P[-1]
        if bloom:
            for j in range(26):
                N = unit(g.normal(0, 1, 3) + [0, 0, .7]); o = tip + N * .017; X = unit(np.cross(N, g.normal(0, 1, 3))); Y = np.cross(N, X)
                for f_ in range(5):
                    b = f_ * 1.2566; e1 = X * np.cos(b) + Y * np.sin(b); e2 = np.cross(N, e1); s_ = .0085 * g.uniform(.85, 1.15); PV += [o, o + s_ * (.55 * e1 + .42 * e2 + .18 * N), o + s_ * (1.05 * e1 + .30 * e2 + .24 * N), o + s_ * (1.05 * e1 - .30 * e2 + .24 * N), o + s_ * (.55 * e1 - .42 * e2 + .18 * N)]; PF.append(np.arange(5) + pn); pn += 5
            continue
        N = unit(d * .55 * ln + [0, 0, 1.] + g.normal(0, .22, 3)); X = unit(d - N * (d @ N)); Y = np.cross(N, X); s_ = g.uniform(.015, .030); rad = s_ * Q * (1 + .07 * np.cos(A * 7) + .03 * np.cos(A * 23)); h = s_ * (.30 * Q ** 2 * (1 + .5 * np.sin(A * 3.5 + i)) + .06 * np.sin(A * 9 + i) * Q ** 3); x, y = rad * np.cos(A), rad * np.sin(A)
        V.append((tip + x[..., None] * X + y[..., None] * Y + h[..., None] * N).reshape(-1, 3)); F.append(grid_faces(na, nr) + n); UV.append(np.stack([Q * np.cos(A), Q * np.sin(A), 0 * A], -1).reshape(-1, 3)); C.append(np.full(na * nr, g.random())); n += na * nr
    obj(mesh('leaves', np.concatenate(V), np.concatenate(F), [m], dict(luv=np.concatenate(UV), c=np.concatenate(C)), smooth=True)); obj(S.mesh('stalks', [plain('stalk', (.09, .13, .04), .5)], True)); obj(mesh('petals', np.array(PV), np.array(PF), [p]))


def pot(c, r=.058, h=.098):
    m, t = material('terracotta')
    if t: n, z = t.noise(t.local, 42, 7, .7), t.xyz(t.local)[2]; salt = t.rng(t.m('ADD', t.noise(t.local, 16, 5, .7), t.m('MULTIPLY', z, -3.)), .48, .72); q = t.mix(n, (.30, .125, .065), (.52, .26, .15)); t.out(t.principled(t.mix(t.m('MULTIPLY', salt, .5), q, (.62, .55, .47)), .88, t.bump(n, .0012, .8)))
    B = Build(); B.lathe([(.001, 0), (r * .68, 0), (r * .70, .002), (r * .95, h * .74), (r * 1.10, h * .75), (r * 1.15, h * .78), (r * 1.16, h * .97), (r * 1.12, h), (r * 1.02, h * .99), (r * .98, h * .84), (.001, h * .84)], 80); obj(B.mesh('pot', [m], True), None, Matrix.Translation(c))


def cap(x0, x1, y, z, w=.34, white=False):
    """The balcony's wall and its worn stone cap, chipped along the edge."""
    g = np.random.default_rng(5); n, k = int((x1 - x0) * 90), 34; x = np.linspace(x0, x1, n); a = np.linspace(0, 1, k); e = np.minimum(a, 1 - a) * w; prof_z = -.012 * (1 - np.clip(e / .012, 0, 1)) ** 2; Y = (a - .5) * w; X, A = np.meshgrid(x, Y, indexing='ij'); Z = z + prof_z[None] + .0012 * fbm(X * 9, A * 9, 3) - .010 * ss(.45, .8, vnoise(X * 14, A * 0 + np.sign(A) * 3, 7)) * np.exp(-e[None] / .010)
    V = np.stack([X, y + A, Z], -1); lo = V.copy(); f = grid_faces(n, k); m, t = material('capstone')
    if t: p = t.pos; q, s = t.noise(p, 3.5, 8, .7), t.noise(p, 60, 6, .75); c = t.mix(t.rng(q, .3, .7), (.40, .335, .25), (.66, .585, .47)); c = t.mix(t.m('MULTIPLY', t.rng(s, .55, .7), .5), c, (.22, .19, .15)); t.out(t.principled(c, .82, t.bump(t.m('ADD', s, t.m('MULTIPLY', q, .4)), .0022, .8), Specular_IOR_Level=.3))
    obj(mesh('cap', V.reshape(-1, 3), f, [m], smooth=True)); B = Build(); B.box((x0, y - w / 2, z - .055), (x1, y + w / 2, z - .011), 0); B.box((x0, y - .09, z - 1.05), (x1, y + .09, z - .05), 1); B.box((x0, y - 1.75, z - 1.22), (x1, y + .09, z - 1.05), 1); obj(B.mesh('balcony wall', [m, ir.render_('balcony', (.66, .61, .53))]))


def build(at, screen, k, seed=2, flower=((.50, .012, .016), (.72, .05, .05))):
    x, y, z = at; cap(x - .8, x + 1.9, y, z); pot((x + .585, y - .035, z), ); geranium((x + .585, y - .035, z + .084), seed, flower=flower); e = telephone(screen, k); stand(e, (x + .485, y + .012, z), 15, 7); return e
