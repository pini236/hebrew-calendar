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
    """screen: a picture, shown at strength k. The picture can be swapped from frame to frame: e['image'] names its node's material."""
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


def petal_mat(name, a, b):
    m, t = material(name)
    if t: k = t.attr('c'); w = t.attr('w'); q = t.mix(k, a, b); q = t.mix(t.rng(w, .25, .0), q, [min(1, x * 1.25 + .02) for x in b]); t.out(t.n('ShaderNodeMixShader', {0: .42, 1: t.principled(q, .55, t.bump(t.noise(t.local, 900, 2), .0002, .5), Sheen_Weight=.2), 2: t.n('ShaderNodeBsdfTranslucent', {0: q})}))
    return m


def geranium(at, seed=2, stems=34, flower=((.50, .012, .016), (.72, .05, .05)), bloom_every=6, leaf=(.016, .031)):
    g = np.random.default_rng(seed); m, t = material('geranium')
    if t:
        u, v, _ = t.xyz(t.attr('luv', True)); r, a = t.n('ShaderNodeVectorMath', {0: t.attr('luv', True)}, operation='LENGTH').outputs['Value'], t.m('ARCTAN2', v, u); ribs = t.rng(t.m('ABSOLUTE', t.m('SINE', t.m('MULTIPLY', a, 3.5))), .0, .10, 1, 0); zone = t.m('MULTIPLY', t.rng(r, .38, .52), t.rng(r, .72, .58)); k = t.attr('c')
        c = t.mix(k, (.028, .085, .016), (.095, .19, .035)); c = t.mix(t.m('MULTIPLY', zone, .55), c, (.05, .045, .018)); c = t.mix(t.m('MULTIPLY', ribs, .35), c, (.17, .25, .08)); n = t.bump(t.m('SUBTRACT', t.noise(t.local, 220, 4), ribs), .0006, .7)
        t.out(t.n('ShaderNodeMixShader', {0: .42, 1: t.principled(c, .55, n, Specular_IOR_Level=.3, Sheen_Weight=.15), 2: t.n('ShaderNodeBsdfTranslucent', {0: t.mix(.45, c, (.30, .48, .06))})}))
    na, nr = 71, 12; A, Q = np.meshgrid(np.linspace(-2.9, 2.9, na), np.linspace(0, 1, nr), indexing='ij'); V, F, C, UV, S, n = [], [], [], [], Build(), 0; PV, PF, PC_, PW, pn = [], [], [], [], 0
    pu, pv = np.meshgrid(np.linspace(0, 1, 6), np.linspace(-1, 1, 5), indexing='ij'); shape = np.sin(np.pi * np.clip(.08 + .80 * pu ** .8, 0, 1)) ** .75
    for i in range(stems):
        a = g.uniform(0, 6.28); bloom = bloom_every and i % bloom_every == 0; ln = g.uniform(.35, 1.) ** .7; L_ = g.uniform(.07, .13) * (1.2 if bloom else 1); q = np.linspace(0, 1, 12); el = 1.5 - ln * (.3 + 1.0 * q ** 1.5) * (.45 if bloom else 1); d = np.array([np.cos(a), np.sin(a), 0]); P = np.array(at) + d * .016 * ln + d * np.r_[0, np.cumsum(np.cos(el[1:]) * L_ / 11)][:, None] + np.array([0, 0, 1.]) * np.r_[0, np.cumsum(np.sin(el[1:]) * L_ / 11)][:, None]; S.tube(P, .0014 if bloom else .0011, 7, 0); tip = P[-1]
        if bloom:                                                       # an umbel: florets on their own little stalks, open to the air, buds hanging below
            nf = int(g.integers(13, 19))
            for j in range(nf):
                th = np.arccos(1 - 1.15 * (j + .5) / nf); ph = j * 2.39996 + g.normal(0, .2); N = unit(np.array([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)]) + g.normal(0, .10, 3)); o = tip + N * g.uniform(.021, .029); S.tube([tip, (tip + o) / 2 + [0, 0, .0012], o], .00055, 5, 1)
                face = unit(N + g.normal(0, .28, 3)); X = unit(np.cross(face, g.normal(0, 1, 3))); Y = np.cross(face, X); s_ = .0125 * g.uniform(.82, 1.12); cup = g.uniform(.10, .55); tone = g.random()
                for f_ in range(5):
                    b = f_ * 1.2566 + g.normal(0, .07) + (.10 if f_ in (0, 4) else 0) * (1 if f_ else -1); e1 = X * np.cos(b) + Y * np.sin(b); e2 = np.cross(face, e1); wd = .40 if f_ < 2 else .52; h = cup * pu ** 1.3 * .55 - .20 * pv ** 2 * shape * wd + .05 * np.sin(pv * 5 + f_) * pu ** 2 + .0 * pu
                    PV.append((o + s_ * ((.08 + pu)[..., None] * e1 + (pv * shape * wd)[..., None] * e2 + (h - .14 * np.maximum(pu - .7, 0))[..., None] * face)).reshape(-1, 3)); PF.append(grid_faces(6, 5) + pn); PC_.append(np.full(30, np.clip(tone + g.normal(0, .15), 0, 1))); PW.append(pu.ravel()); pn += 30
            for j in range(6):
                b = g.uniform(0, 6.28); o = tip + np.array([np.cos(b) * .014, np.sin(b) * .014, -.010 - .008 * g.random()]); S.tube([tip, (tip + o) / 2 + np.array([np.cos(b), np.sin(b), .6]) * .004, o], .0005, 5, 1); S.tube([o, o - [0, 0, .003], o - [0, 0, .0065]], [.0010, .0019, .0006], 7, 1)
            continue
        N = unit(d * .55 * ln + [0, 0, 1.] + g.normal(0, .22, 3)); X = unit(d - N * (d @ N)); Y = np.cross(N, X); s_ = g.uniform(*leaf); rad = s_ * Q * (1 + .055 * np.cos(A * 7) + .022 * np.cos(A * 31) + .012 * np.cos(A * 45 + i)); h = s_ * (.26 * Q ** 2 * (1 + .45 * np.sin(A * 2 + i)) + .035 * np.cos(A * 7) * Q ** 2 + .035 * np.sin(A * 13 + i) * Q ** 3); x, y = rad * np.cos(A), rad * np.sin(A)
        V.append((tip + x[..., None] * X + y[..., None] * Y + h[..., None] * N).reshape(-1, 3)); F.append(grid_faces(na, nr) + n); UV.append(np.stack([Q * np.cos(A), Q * np.sin(A), 0 * A], -1).reshape(-1, 3)); C.append(np.full(na * nr, g.random())); n += na * nr
    obj(mesh('leaves', np.concatenate(V), np.concatenate(F), [m], dict(luv=np.concatenate(UV), c=np.concatenate(C)), smooth=True)); obj(S.mesh('stalks', [plain('stalk', (.09, .13, .04), .5), plain('pedicel', (.14, .12, .035), .5)], True))
    if PV: obj(mesh('petals', np.concatenate(PV), np.concatenate(PF), [petal_mat('petal%d' % (flower[0][0] * 100), *flower)], dict(c=np.concatenate(PC_), w=np.concatenate(PW)), smooth=True))


def pot(c, r=.058, h=.098):
    m, t = material('terracotta')
    if t: n, z = t.noise(t.local, 42, 7, .7), t.xyz(t.local)[2]; salt = t.rng(t.m('ADD', t.noise(t.local, 16, 5, .7), t.m('MULTIPLY', z, -3.)), .48, .72); q = t.mix(n, (.30, .125, .065), (.52, .26, .15)); t.out(t.principled(t.mix(t.m('MULTIPLY', salt, .5), q, (.62, .55, .47)), .88, t.bump(n, .0012, .8)))
    B = Build(); B.lathe([(.001, 0), (r * .68, 0), (r * .70, .002), (r * .95, h * .74), (r * 1.10, h * .75), (r * 1.15, h * .78), (r * 1.16, h * .97), (r * 1.12, h), (r * 1.02, h * .99), (r * .98, h * .84), (.001, h * .84)], 80); obj(B.mesh('pot', [m], True), None, Matrix.Translation(c))


def cap(x0, x1, y, z, w=.34, side=-1):
    """The balcony's wall and its worn stone cap, chipped along the edge."""
    g = np.random.default_rng(5); n, k = int((x1 - x0) * 90), 34; x = np.linspace(x0, x1, n); a = np.linspace(0, 1, k); e = np.minimum(a, 1 - a) * w; prof_z = -.012 * (1 - np.clip(e / .012, 0, 1)) ** 2; Y = (a - .5) * w; X, A = np.meshgrid(x, Y, indexing='ij'); Z = z + prof_z[None] + .0012 * fbm(X * 9, A * 9, 3) - .010 * ss(.45, .8, vnoise(X * 14, A * 0 + np.sign(A) * 3, 7)) * np.exp(-e[None] / .010)
    V = np.stack([X, y + A, Z], -1); f = grid_faces(n, k); m, t = material('capstone')
    if t: p = t.pos; q, s = t.noise(p, 3.5, 8, .7), t.noise(p, 60, 6, .75); c = t.mix(t.rng(q, .3, .7), (.40, .335, .25), (.66, .585, .47)); c = t.mix(t.m('MULTIPLY', t.rng(s, .55, .7), .5), c, (.22, .19, .15)); t.out(t.principled(c, .82, t.bump(t.m('ADD', s, t.m('MULTIPLY', q, .4)), .0022, .8), Specular_IOR_Level=.3))
    obj(mesh('cap', V.reshape(-1, 3), f, [m], smooth=True)); B = Build(); B.box((x0, y - w / 2, z - .055), (x1, y + w / 2, z - .011), 0); [B.box((e - .004, y - w / 2 + .006, z - .054), (e + .004, y + w / 2 - .006, z - .003), 0) for e in (x0, x1)]; B.box((x0 + .155, y - .088, z - 1.05), (x1 - .155, y + .088, z - .05), 1); B.box((x0 - .01, min(y + side * 1.75, y - side * .10), z - 1.22), (x1 + .01, max(y + side * 1.75, y - side * .09), z - 1.05), 1); B.box((x0 + .02, min(y + side * 1.75, y - side * .09), z - 1.1), (x0 + .16, max(y + side * 1.75, y - side * .09), z - .012), 1); B.box((x1 - .16, min(y + side * 1.75, y - side * .09), z - 1.1), (x1, max(y + side * 1.75, y - side * .09), z - .012), 1); obj(B.mesh('balcony wall', [m, ir.render_('balcony', (.66, .61, .53))]))


def build(at, screen, k, case='fast', side=-1):
    """at: the point on the cap or the table under the dove. side: which side of the street the balcony is on."""
    import props
    x, y, z = at; w = side * -1.                                         # w: towards the street
    e = telephone(screen, k)
    if case in ('fast', 'quiet'):
        cap(x - .9, x + 2.6, y, z, side=side); pot((x + .585, y - .035 * w, z))
        if case == 'fast': geranium((x + .585, y - .035 * w, z + .084), 2)
        else: props.mint((x + .585, y - .035 * w, z + .080), 3, 26, .15); props.feather((x + .43, y + .075 * w, z + .001), 2.5 * w)
        stand(e, (x + .485, y + .012 * w, z), 15, 7 * w)
    elif case == 'friday':
        cap(x - .8, x + 1.9, y + .52 * w, z + .06, side=side); props.cloth_top((x, y, z), -.5, 1.15, .30); props.bottle((x + .570, y - .030 * w, z)); props.challah((x + .80, y + .150 * w, z + .001), .55 * w); props.challah((x + .98, y + .02 * w, z + .001), .30 * w, seed=4); stand(e, (x + .485, y + .012 * w, z), 15, 7 * w)
    else:
        cap(x - .8, x + 1.9, y + .52 * w, z + .06, side=side); B = Build(); B.box((x - .5, y - .32, z - .03), (x + 1.15, y + .32, z), 0); obj(B.mesh('table', [props.wood()])); props.tea((x + .556, y - .026 * w, z)); props.mint((x + .556, y - .026 * w, z + .055), 5, 4, .075); stand(e, (x + .485, y + .012 * w, z), 15, 7 * w)
    return e
