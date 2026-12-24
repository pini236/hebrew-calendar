"""The town: a street of stone and plaster houses with balconies, shutters, washing and solar boilers. x runs along the street towards the low sun; the road is y = 0."""
from lib import *
from hawaii import glass_mat
import nykit as K, plants as PL
SUN = (math.radians(4.), math.radians(9.))
FH, Z0 = 3.1, 3.7


def shade(t, c):
    """No two houses were built, or have weathered, alike."""
    r = t.n('ShaderNodeObjectInfo').outputs['Random']; return t.mix(1., c, t.mix(t.rng(t.m('FRACT', t.m('MULTIPLY', r, 7.13)), 0, 1), t.mix(r, (.66, .60, .52), (.98, .86, .70)), (1.12, 1.10, 1.08)), 'MULTIPLY')


def ashlar(name, tint):
    """Jerusalem stone in courses, every block its own shade, rain streaks under the sills."""
    m, t = material(name)
    if t:
        x, y, z = t.xyz(t.local); u = t.m('ADD', x, y)
        b = t.n('ShaderNodeTexBrick', {'Vector': t.vec(u, z, 0), 'Color1': (*tint, 1), 'Color2': (*[q * .74 for q in tint], 1), 'Mortar': (*[q * .45 for q in tint], 1), 'Scale': 1., 'Mortar Size': .009, 'Mortar Smooth': .4, 'Brick Width': .52, 'Row Height': .26})
        n, f = t.noise(t.vm('MULTIPLY', t.local, (1, 1, .22)), .8, 7, .7), t.noise(t.local, 9., 6, .7)
        c = t.mix(t.rng(n, .46, .80), b.outputs[0], [q * .50 for q in tint]); c = t.mix(t.m('MULTIPLY', f, .35), c, [min(1, q * 1.15) for q in tint])
        c = shade(t, c); t.out(t.principled(c, .88, t.bump(t.m('SUBTRACT', t.m('MULTIPLY', f, .6), t.m('MULTIPLY', b.outputs[1], .9)), .018, .7), Specular_IOR_Level=.25))
    return m


def render_(name, tint):
    m, t = material(name)
    if t:
        n, f = t.noise(t.vm('MULTIPLY', t.local, (1, 1, .14)), .9, 8, .72), t.noise(t.local, 14., 6, .7)
        c = t.mix(t.rng(n, .42, .78), tint, [q * .48 for q in tint]); c = t.mix(t.m('MULTIPLY', t.rng(f, .4, .7), .3), c, [q * .7 for q in tint])
        c = shade(t, c); t.out(t.principled(c, .92, t.bump(f, .012, .6), Specular_IOR_Level=.2))
    return m


def slats():
    m, t = material('slats')
    if t:
        z = t.xyz(t.local)[2]; s = t.m('MULTIPLY_ADD', t.m('SINE', t.m('MULTIPLY', z, 2 * math.pi / .055)), .5, .5); c = t.mix(t.noise(t.local, .7, 4), (.62, .60, .55), (.80, .79, .75))
        t.out(t.principled(t.mix(t.rng(s, .0, .25), [.16, .155, .145], c), .5, t.bump(s, .012, .8)))
    return m


STONES = [(.66, .56, .42), (.72, .63, .50), (.60, .50, .37)]
PLAST = [(.70, .66, .58), (.62, .57, .48), (.74, .71, .66), (.58, .55, .50)]


def shirt(seed):
    """Washing: shirts, towels and trousers pegged by the hem, hanging in the wind."""
    g = np.random.default_rng(seed); k = seed % 5; w, h = [(.52, .72), (.55, .95), (.36, .98), (.52, .70), (.9, 1.25)][k]
    u, v = np.meshgrid(np.linspace(-.5, .5, 13), np.linspace(0, 1, 15), indexing='ij'); W_ = np.full_like(v, w)
    if k in (0, 3): W_ = w * (1 + .62 * ss(.60, .74, v) * (1 - ss(.96, 1., v) * .5))
    if k == 2: W_ = w * (.8 + .3 * v)
    y = .05 * np.sin(u * 9 + seed) * v + .05 * vnoise(u * 3, v * 3, seed) * (.3 + v) + .10 * v * v * g.normal(0, .6)
    col = [(.80, .80, .79), (.74, .76, .78), (.022, .022, .026), (.82, .81, .78), (.60, .64, .70)][k]
    return mesh(f'wash{seed}', np.stack([u * W_, y, -v * h], -1).reshape(-1, 3), grid_faces(13, 15), [cloth(f'cloth{k}', col)], smooth=True)


def cloth(name, c):
    m, t = material(name)
    if t:
        n = t.noise(t.local, 8, 5); q = t.mix(n, [k * .85 for k in c], c); t.out(t.n('ShaderNodeMixShader', {0: .45, 1: t.principled(q, .9, t.bump(n, .02, .6)), 2: t.n('ShaderNodeBsdfTranslucent', {0: q})}))
    return m


def house(seed, w, d, floors):
    """Walls with real holes: a glass core behind piers and bands, sills, shutters at every height, two columns of balconies."""
    g = np.random.default_rng(seed); B = Build(); H = Z0 + floors * FH; n = max(3, int(w / 3.3)); b = w / n; ww = g.choice([1.3, 1.45, 1.6]); r = .24
    B.box((-w / 2 + r, -d / 2 + r, 0), (w / 2 - r, d / 2 - r, H - .2), 1)
    x = -w / 2 + b * np.arange(n + 1); half = (b - ww) / 2; z = Z0 + FH * np.arange(floors + 1)
    bal = sorted(g.choice(n, max(1, n // 2), replace=False)); solid = g.random() < .6
    for s, f in ((-1, -d / 2), (1, d / 2)):
        y0, y1 = (f, f + r) if s < 0 else (f - r, f); o = 0 * x
        B.boxes(np.stack([np.maximum(x - half, -w / 2), o + y0, o], 1), np.stack([np.minimum(x + half, w / 2), o + y1, o + H], 1), 0)
        o = 0 * z; B.boxes(np.stack([o - w / 2 + .012, o + y0 + .012, z - .50], 1), np.stack([o + w / 2 - .012, o + y1 - .012, np.minimum(z + .95, H)], 1), 0)
        for k in range(floors):
            for i in range(n):
                cx, zz = x[i] + b / 2, z[k]; out = lambda a: f + s * a; Y = lambda a, c: (min(out(a), out(c)), max(out(a), out(c)))
                a, c = Y(-.02, .09); B.box((cx - ww / 2 - .09, a, zz + .88), (cx + ww / 2 + .09, c, zz + .96), 3)
                dr = g.choice([.10, .10, .35, .55, .8, 1.]); a, c = Y(-.13, -.09); B.box((cx - ww / 2, a, zz + .95 + 1.65 * (1 - dr)), (cx + ww / 2, c, zz + 2.6), 4)
                if i in bal:
                    dp = 1.35; a, c = Y(0, dp); B.box((cx - b * .47, a, zz - .17), (cx + b * .47, c, zz), 6)
                    if solid or k % 3 == seed % 3:
                        a, c = Y(dp - .10, dp); B.box((cx - b * .47, a, zz), (cx + b * .47, c, zz + .92), 6); a, c = Y(0, dp - .1)
                        for q in (-1, 1): B.box((cx + q * b * .47 - (.10 if q > 0 else 0), a, zz), (cx + q * b * .47 + (.10 if q < 0 else 0), c, zz + .92), 6)
                        a, c = Y(dp - .13, dp + .03); B.box((cx - b * .48, a, zz + .92), (cx + b * .48, c, zz + .98), 3)
                    else:
                        q = np.arange(cx - b * .46, cx + b * .46, .115); a, c = Y(dp - .045, dp - .02); B.boxes(np.stack([q, 0 * q + a, 0 * q + zz], 1), np.stack([q + .016, 0 * q + c, 0 * q + zz + 1.02], 1), 5)
                        a, c = Y(dp - .06, dp - .0); B.box((cx - b * .47, a, zz + 1.02), (cx + b * .47, c, zz + 1.06), 5)
                    if g.random() < .4:                                     # a panel of cloth or board for privacy
                        a, c = Y(dp - .03, dp + .01); B.box((cx - b * .4, a, zz + .1), (cx + b * .1, c, zz + .95), 4)
                elif g.random() < .30:
                    a, c = Y(.02, .36); B.box((cx - .42, a, zz + .12), (cx + .42, c, zz + .70), 7); a, c = Y(.36, .37); B.box((cx - .34, a, zz + .18), (cx + .12, c, zz + .64), 5)
    for sx in (-1, 1): B.box((min(sx * w / 2, sx * (w / 2 - r)), -d / 2 + r, 0), (max(sx * w / 2, sx * (w / 2 - r)), d / 2 - r, H - .01), 0)
    B.box((-w / 2 + .02, -d / 2 + .02, H - .2), (w / 2 - .02, d / 2 - .02, H + .01), 2)
    for lo, hi in (((-w / 2, -d / 2), (w / 2, -d / 2 + .18)), ((-w / 2, d / 2 - .18), (w / 2, d / 2)), ((-w / 2, -d / 2 + .18), (-w / 2 + .18, d / 2 - .18)), ((w / 2 - .18, -d / 2 + .18), (w / 2, d / 2 - .18))): B.box((*lo, H), (*hi, H + .85), 0); B.box((lo[0] - .04, lo[1] - .04 * (hi[1] - lo[1] < 1), H + .85), (hi[0] + .04, hi[1] + .04 * (hi[1] - lo[1] < 1), H + .92), 3)
    cx = g.uniform(-w * .2, w * .2); B.box((cx - 1.6, -1.5, H), (cx + 1.6, 2.6, H + 2.5), 0); B.box((cx - 1.8, -1.7, H + 2.5), (cx + 1.8, 2.8, H + 2.65), 3)
    q = seed % 7; wall = ashlar(f'ashlar{q % 3}', STONES[q % 3]) if q < 4 else render_(f'render{q % 4}', PLAST[q % 4])
    M = [wall, glass_mat('irglass', (.012, .015, .018), LIT[1], fh=FH, z0=Z0, bay=1.1, room=3.3, share=LIT[0], day=LIT[2]), plain('tar', (.55, .54, .52), .8, .25, .7), plain('trim', (.68, .62, .52), .8, .2, 2), slats(), plain('iron', (.035, .036, .038), .5), render_('balcony', (.66, .61, .53)), plain('ac', (.66, .66, .63), .5, .1, 3)]
    return B.mesh(f'house{seed}', M), H


def boiler():
    """The mark of every roof here: a white tank lying over a tilted black panel."""
    B = Build(); a = np.arange(24) / 24 * 2 * np.pi
    B.add(np.concatenate([np.stack([0 * a + x, .29 * r * np.cos(a), 1.62 + .29 * r * np.sin(a)], 1) for x, r in ((-.66, .01), (-.66, .9), (-.62, 1), (.62, 1), (.66, .9), (.66, .01))]), grid_faces(6, 24, True), 0)
    p = np.array([(-.5, -1.55, .28), (.5, -1.55, .28), (.5, .12, 1.22), (-.5, .12, 1.22)]); n = np.array([0, -.49, .87]) * .07; B.add(np.concatenate([p, p + n]), Build.BOX, 2); q = p * [.93, .97, 1] + n * 1.06 + [0, -.03, 0]; B.add(q, np.array([[0, 1, 2, 3]]), 1)
    for x in (-.5, .5):
        for P in ([(x, .28, 0), (x, .28, 1.4)], [(x, -.25, 0), (x, -.25, 1.4)], [(x, -1.5, 0), (x, -1.5, .3)], [(x, -.25, .1), (x, .28, 1.3)]): B.tube(P, .022, 5, 2)
    B.tube([(.55, .1, 1.5), (.72, 0, 1.2), (.70, -.9, .8), (.5, -1.4, .4)], .025, 6, 2)
    return B.mesh('boiler', [plain('tank', (.76, .76, .74), .35, .08, 3), plain('absorber', (.006, .008, .014), .06, .0, 1, Specular_IOR_Level=.8), plain('galv', (.34, .35, .36), .45, .1, 8, Metallic=.6)], False)


def man(seed, phase=.0):
    """Far away on the pavement: a long dark coat and a brimmed hat."""
    g = np.random.default_rng(seed); B = Build(); s = .30 * math.cos(2 * math.pi * phase)
    lift = lambda k: .10 * max(0., k * math.sin(-2 * math.pi * phase))                 # the foot that swings forward leaves the ground
    for k in (-1, 1): B.tube([(0, k * .09, .75), (k * s * .5 + lift(k) * .6, k * .09, .42 + lift(k) * .4), (k * s, k * .09, .05 + lift(k)), (k * s + .16, k * .09, .035 + lift(k))], [.09, .07, .055, .05], 7, 0); B.tube([(0, k * .20, 1.42), (-k * s * .5, k * .25, 1.15), (-k * s * .4 + .12, k * .23, .92)], [.075, .062, .045], 6, 0)
    B.lathe([(.23, .52), (.215, .9), (.19, 1.12), (.215, 1.40), (.10, 1.50), (.06, 1.54)], 12, 0); B.lathe([(.04, 1.52), (.095, 1.62), (.10, 1.70), (.085, 1.74)], 10, 1); B.lathe([(.001, 1.735), (.175, 1.725), (.178, 1.735), (.108, 1.75), (.10, 1.86), (.07, 1.875), (.001, 1.86)], 14, 0)
    return B.mesh(f'man{seed}_{phase:.2f}', [plain('frock', (.012, .012, .014), .8), plain('face', (.42, .27, .20), .6)], True)


LIVE = {}


def live(t):
    """Everything in the street that moves: walkers step, cars roll, washing swings, trees stir."""
    q = LIVE['people']; o = q['o']; n = len(q['x']); x = (q['x'] + q['d'] * q['v'] * t + 140) % 560 - 140; co = np.stack([x, q['y'], np.full(n, .15)], 1).astype(np.float32); o.data.vertices.foreach_set('co', co.ravel())
    k = np.floor(((q['ph'] + q['v'] * t / 1.20) % 1) * 8).astype(np.int32) % 8 + 8 * q['kind']; o.data.attributes['idx'].data.foreach_set('value', k); o.data.update()
    for ob, x, v in LIVE['cars']:
        for p in ob: p.location.x = x + v * t
    for key, amp, f in (('washing', .16, .55), ('streettrees', .012, .30)):
        o = bpy.data.objects.get(key)
        if o:
            a = o.data.attributes['rot'].data; m = len(a); e = np.zeros(m * 3, np.float32); a.foreach_get('vector', e); e = e.reshape(-1, 3); i = np.arange(m); gust = .6 + .4 * np.sin(.7 * t + i * .11); e[:, 0] = amp * gust * np.sin(2 * np.pi * f * t + i * 1.7) + amp * .5; e[:, 1] = amp * .3 * np.sin(2 * np.pi * f * 1.3 * t + i * 2.9); a.foreach_set('vector', e.ravel()); o.data.update()


def sun(az, el, k, col):
    """Move the sun while the film runs."""
    o, s = LIVE['sun']; o.rotation_quaternion = Vector(sun_vec(az, el)).to_track_quat('Z', 'Y'); o.data.energy, o.data.color = k, col; s.sun_elevation = el


def shops(face):
    """The ground floor: a window, a striped awning, and an upright board that sticks out over the pavement."""
    import os
    g = np.random.default_rng(77); m = bpy.data.materials.new('boards'); m.use_nodes = True; t = NT(m.node_tree); im = t.n('ShaderNodeTexImage'); im.image = bpy.data.images.load(os.environ['BD'] + '/signs.png'); t.put(im.inputs[0], t.n('ShaderNodeUVMap').outputs[0]); t.out(t.principled(im.outputs[0], .55, None, Emission_Color=im.outputs[0], Emission_Strength=LAMP[0] * .012))
    V, UV, B = [], [], Build(); C = [(.42, .10, .07), (.07, .22, .14), (.08, .16, .30), (.45, .30, .08)]
    for s, x, w, f in face:
        for q in np.arange(x + 2.6, x + w - 2.4, 5.2):
            if g.random() < .22: continue
            Y = lambda a, c: (min(s * (f - a), s * (f - c)), max(s * (f - a), s * (f - c))); a, c = Y(-.06, .05); B.box((q - 1.9, a, .45), (q + 1.9, c, 2.6), 5); a, c = Y(0, .07); B.box((q - 2.05, a, 2.6), (q + 2.05, c, 3.05), int(g.integers(0, 4)))
            if g.random() < .6:
                k = int(g.integers(0, 4)); d = g.uniform(1.0, 1.6)
                for i in range(12):
                    u, v = q - 2. + i / 3., q - 2. + (i + 1) / 3.; p = np.array([(u, s * f, 2.62), (v, s * f, 2.62), (v, s * (f - d), 2.12), (u, s * (f - d), 2.12), (u, s * (f - d), 1.92), (v, s * (f - d), 1.92)]); B.add(p, np.array([[0, 1, 2, 3], [3, 2, 5, 4]]), k if i % 2 else 4)
            if g.random() < .62:
                j = int(g.integers(0, 16)); zz = g.uniform(3.1, 3.5); n = f - .25; h, b = 1.9, .95; xx = q + g.uniform(-1.6, 1.6); B.box((xx - .05, min(s * n, s * (n - b)), zz), (xx + .05, max(s * n, s * (n - b)), zz + h), 6); B.box((xx - .02, min(s * n, s * (f + .05)), zz + h * .8), (xx + .02, max(s * n, s * (f + .05)), zz + h * .8 + .04), 6)
                for side in (-1, 1):                                       # read from both ways along the street
                    l, r = (n, n - b) if s * side < 0 else (n - b, n); l, r = s * l, s * r; X = xx + side * .056; V += [(X, l, zz + .03), (X, r, zz + .03), (X, r, zz + h - .03), (X, l, zz + h - .03)]; u0, v0 = (j % 4) / 4, 1 - (j // 4 + 1) / 4; UV += [(u0, v0), (u0 + .25, v0), (u0 + .25, v0 + .25), (u0, v0 + .25)]
    obj(B.mesh('shops', [plain(f'awning{i}', c, .8, .2, 4) for i, c in enumerate(C)] + [plain('canvas', (.74, .71, .64), .85, .2, 4), plain('shopglass', (.02, .022, .025), .08, .05, 1, Emission_Color=(1., .74, .45), Emission_Strength=LAMP[0] * .05), plain('post', (.05, .05, .055), .5)])); V = np.array(V); obj(mesh('boards', V, np.arange(len(V)).reshape(-1, 4), [m], uv=np.array(UV)))


def road():
    m, t = material('road')
    if t:
        p = t.pos; x, y, _ = t.xyz(p); n, f = t.noise(p, .4, 7, .7), t.noise(p, 45., 3, .7); c = t.mix(n, (.035, .035, .036), (.085, .082, .078)); c = t.mix(t.m('MULTIPLY', f, .4), c, (.13, .125, .118))
        patch_ = t.rng(t.noise(p, .22, 2, .3), .60, .605); c = t.mix(t.m('MULTIPLY', patch_, .6), c, (.022, .022, .023))
        zeb = t.m('MULTIPLY', t.m('LESS_THAN', t.m('ABSOLUTE', t.m('SUBTRACT', t.m('PINGPONG', x, 45.), 40.)), 1.6), t.m('LESS_THAN', t.m('FRACT', t.m('DIVIDE', y, 1.0)), .5)); c = t.mix(t.m('MULTIPLY', zeb, t.rng(n, .3, .5, 0, .85)), c, (.62, .61, .57))
        t.out(t.principled(c, t.rng(n, .3, .7, .42, .62), t.bump(f, .008, .5), Specular_IOR_Level=.5))
    return m


def quad(name, x0, x1, y0, y1, z, m): return obj(mesh(name, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], np.array([[0, 1, 2, 3]]), [m]))


def hill(x, y): return -1.5 + 95 * ss(500, 2300, np.hypot(x - 150, y * .9)) * (.55 + .45 * fbm(np.asarray(x) / 900, np.asarray(y) / 900, 8, 3))


LAMP = [0.]
LIT = [.16, 1.6, .07]


def town(seed=11, light=None):
    az, el, k, sk, col, hz, cl, cc = light or (*SUN, 6.0, .20, (1., .80, .58), 1.5, .8, (4.6, 4.0, 3.5)); LIVE['sun'] = sky(az, el, k, sk, col, hz, cl, cc); g = np.random.default_rng(seed); W = 8.6
    quad('road', -300, 700, -5.2, 5.2, 0, road()); P = Build()
    for s in (-1, 1): P.box((-300, min(s * 5.2, s * 9), -.1), (700, max(s * 5.2, s * 9), .15), 0)
    obj(P.mesh('pavement', [plain('paving', (.42, .39, .34), .85, .2, .8, .01)])); roofs, wash, L, face = [], [], [], []
    for s in (-1, 1):
        x = -160.; k = 0
        while x < 560:
            w, d, fl = g.uniform(15, 25), 15., int(g.integers(3, 6)); me, H = house(100 * (s + 2) + k, w, d, fl); y = s * (W + d / 2 + g.uniform(0, 1.2)); obj(me, None, Matrix.Translation((x + w / 2, y, 0)))
            face.append((s, x, w, abs(y) - d / 2))
            for _ in range(int(w * .42)): roofs.append((x + g.uniform(1.5, w - 1.5), y + g.uniform(-d / 2 + 2.4, d / 2 - 1.4), H))
            if g.random() < .85:
                for z in Z0 + FH * np.arange(fl):
                    if g.random() < .45:
                        q = x + g.uniform(1, w - 6); yy = s * (abs(y) - d / 2 - .62)
                        for j in range(int(g.integers(3, 8))): wash.append((q + j * .72, yy, z + .55, int(g.integers(0, 10))))
                        L.append([(q - .5, yy, z + .57), (q + 5.4, yy, z + .57)])
            x += w + g.choice([0, 0, 2.6, 4.]); k += 1
    r = np.array(roofs); scatter('boilers', [boiler()], r, g.normal(0, .06, len(r)) + math.pi / 2, g.uniform(.9, 1.08, len(r)))
    w = np.array(wash); scatter('washing', [shirt(i) for i in range(10)], w[:, :3], g.normal(0, .08, len(w)), 1., w[:, 3].astype(int))
    B = Build()
    for p in L: B.tube(p, .006, 4, 0)
    for x in np.arange(-150, 560, 27.):                                       # cables that sag from house to house
        for j in range(int(g.integers(1, 4))):
            q = np.linspace(-1, 1, 15); z = g.uniform(8.0, 10.3); dx = g.uniform(-9, 9); B.tube(np.stack([x + dx * q, q * W, z + g.uniform(.4, 1.1) * (q * q - 1)], 1), .013, 4, 0)
    for x in np.arange(-150, 560, 24.):
        for s in (-1, 1): X = x + 12 * (s > 0); B.tube([(X, s * 5.7, 0), (X, s * 5.7, 7.0), (X, s * 5.2, 7.8), (X, s * 3.6, 8.0)], [.085, .06, .05, .04], 8, 0); B.box((X - .13, min(s * 3.5, s * 2.9), 7.95), (X + .13, max(s * 3.5, s * 2.9), 8.08), 1)
    for _ in range(120):
        a = r[g.integers(0, len(r))]; h = g.uniform(1.5, 3.5); c = a + [g.uniform(-2, 2), g.uniform(-2, 2), 0]; B.tube([c, c + [0, 0, h]], .018, 4, 0); q = np.arange(5) * .16
        for u in q: B.tube([c + [u - .3, -.3 + u * .2, h - .1], c + [u - .3, .3 - u * .2, h - .1]], .007, 4, 0)
    obj(B.mesh('lines', [plain('wire', (.03, .03, .032), .6), plain('lampglass', (.7, .7, .66), .3, Emission_Color=(1., .72, .42), Emission_Strength=LAMP[0])]))
    shops(face)
    import vehicle
    KC = [('hatch', 0), ('hatch', 1), ('van', 2), ('hatch', 2), ('van', 1), ('hatch', 6), ('hatch', 4), ('van', 6), ('hatch', 7), ('hatch', 5)]; C = [vehicle.car(*q) for q in KC]; p, a, ix = [], [], []
    for s in (-1, 1):
        x = -150.
        while x < 560: p.append((x, s * 4.25 + g.normal(0, .06), 0)); a.append(math.pi * (g.random() < (.88 if s > 0 else .06)) + g.normal(0, .012)); ix.append(int(g.choice(10, p=[.21, .15, .08, .11, .12, .10, .08, .07, .05, .03]))); x += g.uniform(4.9, 6.6) + (5.5 if g.random() < .10 else 0)
    for q in (0, 1): scatter(f'cars{q}', [c[q] for c in C], p, a, 1., ix)
    LIVE['cars'] = []
    for x, v, kc in ((-75, 7, ('hatch', 3)), (-18, 7.5, ('van', 0)), (52, 7, ('hatch', 1)), (118, 8, ('hatch', 6)), (196, 7, ('van', 1))):
        o = [obj(m) for m in vehicle.car(*kc, 1)]; LIVE['cars'].append((o, x, v))
        for q in o: q.location = (x, -1.5 + .1 * v % .3, 0)
    n = 210; s = np.where(g.random(n) < .5, 1, -1); d = np.where(g.random(n) < .5, 1, -1); LIVE['people'] = dict(x=g.uniform(-140, 420, n), y=s * g.uniform(6.0, 8.1, n), d=d, v=g.uniform(1.0, 1.6, n), ph=g.random(n), kind=g.integers(0, 2, n))
    LIVE['people']['o'] = scatter('people', [man(k, q / 8) for k in range(2) for q in range(8)], np.stack([LIVE['people']['x'], LIVE['people']['y'], np.full(n, .15)], 1), np.where(d > 0, 0, math.pi) + g.normal(0, .12, n), g.uniform(.93, 1.05, n), np.zeros(n)); live(0.)
    lf = PL.leaf_mat('ficus', (.018, .055, .010), (.075, .135, .022), .42, .32); T = [PL.tree(60 + i, 7.4, 8000, .15, lf, .42) for i in range(4)]
    x = np.arange(-140, 540, 11.5); k = g.random(len(x)) < .72; x = x[k]; s = np.where(g.random(len(x)) < .5, 1, -1); scatter('streettrees', T, np.stack([x + g.uniform(-3, 3, len(x)), s * 5.9, 0 * x + .1], 1), g.uniform(0, 6.28, len(x)), g.uniform(.7, 1.15, len(x)), g.integers(0, 4, len(x)))
    M = [house(900 + i, *q)[0] for i, q in enumerate([(18, 15, 4), (24, 15, 5), (16, 14, 3), (28, 15, 4), (20, 16, 6), (17, 15, 5)])]
    pt = []
    for i in range(-13, 40):
        for j in range(-34, 35):
            y = j * 31 + 14; x = i * 27 - 40 + 9 * math.sin(j)
            if abs(y) < 26 and -200 < x < 590: continue
            pt.append((x + g.uniform(-3, 3), y + g.uniform(-4, 4)))
    n = 4200; q = np.stack([g.uniform(560, 5200, n), g.uniform(-3300, 3300, n)], 1); pt = np.concatenate([pt, q]); z = hill(pt[:, 0], pt[:, 1])
    scatter('blocks', M, np.c_[pt, np.where(np.hypot(*pt.T) < 520, 0, z)], np.where(g.random(len(pt)) < .5, 0, math.pi / 2) + np.where(np.hypot(*pt.T) > 700, g.uniform(-.5, .5, len(pt)), 0), np.c_[np.ones((len(pt), 2)), g.uniform(.8, 1.2, len(pt))], g.integers(0, 6, len(pt)))
    n = len(pt); k = g.integers(0, n, 9000); scatter('greens', T, np.c_[pt[k] + g.choice([-1, 1], (9000, 2)) * g.uniform(10, 14, (9000, 2)), np.where(np.hypot(*pt[k].T) < 520, 0, z[k])][np.abs((pt[k])[:, 1]) > 30], None, 1., None) if False else None
    k = g.integers(0, n, 1500); scatter('boilers2', [bpy.data.meshes['boiler']], np.c_[pt[k] + g.uniform(-6, 6, (1500, 2)), np.where(np.hypot(*pt[k].T) < 520, 0, z[k]) + 16.5], None, 1.) if False else None
    u, v = np.meshgrid(np.linspace(-900, 9000, 160), np.linspace(-5500, 5500, 160), indexing='ij'); obj(mesh('land', np.stack([u, v, np.where(np.hypot(u, v) < 520, -.12, hill(u, v) - .2)], -1).reshape(-1, 3), grid_faces(160, 160), [plain('land', (.20, .175, .12), .95, .35, .02)], smooth=True))
