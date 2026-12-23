"""The hero. A telephone to real measures: a satin metal band, a real slab of glass, and the display lying under it. Local axes: x right, y up the body, z out of the screen."""
from lib import *
W, H, T, R = .0715, .1484, .0079, .0112


def outline(w, h, r, n=16, e=2.35):
    """Rounded rectangle whose corners ease in, as on a real body, counter-clockwise."""
    a = np.linspace(0, np.pi / 2, n)
    c, s = np.cos(a) ** (2 / e), np.sin(a) ** (2 / e)
    P = []
    for (sx, sy), (u, v) in zip(((1, 1), (-1, 1), (-1, -1), (1, -1)), ((c, s), (s, c), (c, s), (s, c))):
        P.append(np.stack([sx * (w / 2 - r + r * u), sy * (h / 2 - r + r * v)], 1))
    return np.concatenate(P)


def loft(prof, w=W, h=H, r=R, close0=False, close1=False):
    """prof: (inset, z) rings from back to front."""
    V = [np.c_[outline(w - 2 * i, h - 2 * i, max(r - i, .0008)), np.full(64, z)] for i, z in prof]
    F = [grid_faces(len(prof), 64, True)[:, ::-1]]
    caps = []
    if close1: caps.append(np.arange(64) + 64 * (len(prof) - 1))
    if close0: caps.append(np.arange(64)[::-1])
    return np.concatenate(V), F + ([np.array(caps)] if caps else [])


def metal():
    m, t = material('band')
    if t:
        n = t.noise(t.vm('MULTIPLY', t.local, (60, 60, 6000)), 1., 3)
        s = t.noise(t.local, 90, 4)
        t.out(t.principled((.50, .49, .475), t.m('ADD', .20, t.m('ADD', t.m('MULTIPLY', n, .06), t.m('MULTIPLY', s, .10))), t.bump(n, 2e-6, .4), Metallic=1.))
    return m


def glass():
    """Light goes in here once, meets the display, and comes back: the reflection of the room is the glass's own"""
    m, t = material('cover')
    if t:
        p = t.local
        a = t.rng(t.noise(p, 38, 6, .62, 1.4), .50, .78)                                # where a thumb has been
        b = t.rng(t.noise(t.vm('MULTIPLY', p, (1, .35, 1)), 260, 4, .6, .6), .35, .75)
        g = t.principled((1, 1, 1), .012, Transmission_Weight=1., IOR=1.5)
        o = t.n('ShaderNodeBsdfGlossy', {'Color': (1, 1, 1), 'Roughness': .26}).outputs[0]
        d = t.rng(t.white(t.vm('FLOOR', t.vm('MULTIPLY', p, (2600, 2600, 0)))), .9994, .9998, 0, .35, False)       # dust
        x = t.n('ShaderNodeMixShader', {0: t.m('MULTIPLY', t.m('MULTIPLY', a, b), .035), 1: g, 2: o}).outputs[0]
        t.out(t.n('ShaderNodeMixShader', {0: d, 1: x, 2: t.n('ShaderNodeBsdfDiffuse', {0: (.7, .68, .64)})}))
    return m


def display(path, k):
    m = bpy.data.materials.new('display'); m.use_nodes = True; t = NT(m.node_tree)
    im = t.n('ShaderNodeTexImage', interpolation='Cubic'); im.image = bpy.data.images.load(path)
    t.put(im.inputs[0], t.n('ShaderNodeUVMap').outputs[0])
    c = t.mix(1., im.outputs[0], (.94, .99, 1.04), 'MULTIPLY')
    e = t.n('ShaderNodeEmission', {0: t.mix(1., c, (.0045, .0045, .005), 'ADD'), 1: k})             # the lit black of a panel in a bright room
    t.out(e)
    return m, e


class Phone:
    def __init__(s, ui, k=1.):
        mm = .001
        dark = plain('inside', (.004, .004, .0045), .35)
        rubber = plain('gasket', (.008, .008, .008), .6)
        z = T / 2
        v, f = loft([(1.6 * mm, -z), (.55 * mm, -z + .12 * mm), (.15 * mm, -z + .55 * mm), (0, -z + 1.2 * mm), (0, z - 1.2 * mm), (.15 * mm, z - .5 * mm), (.42 * mm, z - .12 * mm), (.78 * mm, z), (1.02 * mm, z - .02 * mm), (1.08 * mm, z - 1.3 * mm)])
        s.o = [obj(mesh('band', v, f, [metal()], smooth=True))]
        v, f = loft([(1.0 * mm, z - .55 * mm), (1.35 * mm, z - .55 * mm)]); s.o.append(obj(mesh('gasket', v, f, [rubber])))
        g = 1.18 * mm; w, h, r = W - 2 * g, H - 2 * g, R - g
        v, f = loft([(0, z - .6 * mm), (0, z - .10 * mm), (.05 * mm, z + .04 * mm), (.18 * mm, z + .15 * mm), (.42 * mm, z + .235 * mm), (.8 * mm, z + .28 * mm), (1.3 * mm, z + .298 * mm), (1.7 * mm, z + .30 * mm), (3 * mm, z + .30 * mm)], w, h, r, close1=True)
        s.o.append(obj(mesh('cover', v, f, [glass()], smooth=True)))
        v, f = loft([(0, z - .58 * mm), (.01 * mm, z - .57 * mm)], w, h, r, close1=True); s.o.append(obj(mesh('mask', v, f, [dark])))
        b = 1.55 * mm; p = outline(w - 2 * b, h - 2 * b, r - b, 16); s.dw, s.dh = w - 2 * b, h - 2 * b
        M, s.e = display(ui, k)
        s.o.append(obj(mesh('panel', np.c_[p, np.full(64, z - .53 * mm)], np.arange(64)[None], [M], uv=np.c_[p[:, 0] / s.dw + .5, p[:, 1] / s.dh + .5])))
        B = Build(); y = s.dh / 2 - 3.6 * mm                                     # the eye of the front camera, under the glass
        B.lathe([(0.0001, z - .50 * mm), (.85 * mm, z - .50 * mm), (.95 * mm, z - .49 * mm), (1.75 * mm, z - .48 * mm), (1.8 * mm, z - .53 * mm)], 40, 0, (0, y)); s.o.append(obj(B.mesh('eye', [plain('eye', (.003, .003, .004), .12)], True)))
        B = Build()                                                              # ear slit, buttons, the insulating lines in the band
        for x, y0, y1 in ((1, .012, .030), (-1, .028, .041), (-1, .010, .023)):
            u = np.sin(np.linspace(-np.pi / 2, np.pi / 2, 25)); P_ = np.stack([np.full(25, x * (W / 2 - .0009)), (y0 + y1) / 2 + u * (y1 - y0) / 2, np.zeros(25)], 1); B.tube(P_, .0013 * np.maximum(1 - np.abs(u) ** 30, .02) ** .5, 20, 0)
        s.o.append(obj(B.mesh('keys', [metal()], True)))
        B = Build()
        for x, y in ((1, .052), (-1, .052), (1, -.052), (-1, -.052)): e = sorted((x * (W / 2 - .0006), x * (W / 2 + .00001))); B.box((e[0], y - .0006, -z + .0013), (e[1], y + .0006, z - .0013), 0)
        s.o.append(obj(B.mesh('lines', [plain('line', (.34, .335, .325), .5)])))
        v, f = loft([(1.5 * mm, -z - .05 * mm), (1.5 * mm, -z + .3 * mm)], close0=True); s.o.append(obj(mesh('back', v, f, [plain('back', (.055, .060, .066), .32, .03, 40)])))
        s.root = bpy.data.objects.new('phone', None); bpy.context.scene.collection.objects.link(s.root)
        for o in s.o: o.parent = s.root

    def lean(s, x, y, tilt, turn):
        """Standing on its lower edge at (x, y), leaning back by tilt degrees, turned about the vertical."""
        a, b = math.radians(90 - tilt), math.radians(turn)
        M = Matrix.Rotation(b, 4, 'Z') @ Matrix.Rotation(a, 4, 'X')
        z = max(-(M @ Vector((0, -H / 2, q)))[2] for q in (-T / 2 + .0008, T / 2 - .0008))
        s.root.matrix_world = Matrix.Translation((x, y, z)) @ M
