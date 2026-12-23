"""The man in the film. Shape: the MakeHuman base mesh (CC0, makehumancommunity/mpfb2), morphed and posed here with numpy.
Everything on it is made in code: skin, eyes, beard and hair (one curve per hair), clothes, kippah."""
import gzip, json, math, os, random
import numpy as np, bpy, bmesh
from mathutils import Matrix, Vector
MH = os.environ.get('MPFB', '/home/user/makehumancommunity/mpfb2/src/mpfb/data') + '/'

def srgb(h): h = h.lstrip('#'); return tuple(((c / 12.92) if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)))
def z_up(a): a = np.asarray(a, float); return np.stack([a[..., 0], -a[..., 2], a[..., 1]], -1) * .1

class Body:
    def __init__(s, macro, targets):
        V, UV, F, FU, G = [], [], [], [], []; g = ''
        for l in open(MH + '3dobjs/base.obj'):
            p = l.split()
            if not p: continue
            if p[0] == 'v': V.append([float(x) for x in p[1:4]])
            elif p[0] == 'vt': UV.append([float(x) for x in p[1:3]])
            elif p[0] == 'g': g = p[1]
            elif p[0] == 'f': F.append([int(q.split('/')[0]) - 1 for q in p[1:]]); FU.append([int(q.split('/')[1]) - 1 for q in p[1:]]); G.append(g)
        V = np.array(V)
        for t, w in {**macro, **targets}.items():
            if not w: continue
            for l in gzip.open(MH + 'targets/' + t + '.target.gz', 'rt'):
                p = l.split()
                if len(p) == 4 and p[0][0] != '#': V[int(p[0])] += w * np.array([float(x) for x in p[1:]])
        s.rest = z_up(V); s.V = s.rest.copy(); s.UV = np.array(UV); s.F, s.FU, s.G = F, FU, np.array(G)
        vg = json.load(open(MH + 'mesh_metadata/basemesh_vertex_groups.json')); s.vg = vg
        s.idx = lambda n: np.concatenate([np.arange(a, b + 1) for a, b in vg[n]])
        R = json.load(open(MH + 'rigs/standard/rig.default.json')); s.bones = {}
        def pos(d):
            if d['strategy'] == 'CUBE': return s.rest[s.idx(d['cube_name'])].mean(0)
            if d['strategy'] == 'VERTEX': return s.rest[d['vertex_index']]
            return s.rest[d['vertex_indices']].mean(0)
        for k, b in R.items(): s.bones[k] = (pos(b['head']), pos(b['tail']), b['parent'])
        W = json.load(open(MH + 'rigs/standard/weights.default.json'))['weights']; s.names = [k for k in s.bones if k in W]
        s.W = np.zeros((len(V), len(s.names)))
        for j, k in enumerate(s.names):
            for i, w in W[k]: s.W[i, j] = w
        t = s.W.sum(1, keepdims=True); s.W /= np.where(t > 0, t, 1); s.rot = {}
    def M(s, k):
        """World matrix of a bone: its own turn about its head (in rest axes), then the parents'"""
        if not k: return np.eye(4)
        if k in s._m: return s._m[k]
        h, _, par = s.bones[k]; m = np.eye(4); R = s.rot.get(k)
        if R is not None: m[:3, :3] = R; m[:3, 3] = h - R @ h
        s._m[k] = s.M(par) @ m; return s._m[k]
    def pose(s):
        s._m = {}; T = np.stack([s.M(k) for k in s.names]); H = np.c_[s.rest, np.ones(len(s.rest))]
        B = np.einsum('vj,jab->vab', s.W, T); un = s.W.sum(1) == 0; B[un] = np.eye(4); s.V = np.einsum('vab,vb->va', B, H)[:, :3]; return s
    def at(s, k, tail=False): s._m = {}; return (s.M(k) @ np.r_[s.bones[k][1 if tail else 0], 1])[:3]
    def aim(s, k, end, d, bend=None):
        """Turn bone k so that the line from its head to the head of `end` points along d"""
        s.rot.pop(k, None); s._m = {}; P = s.M(s.bones[k][2])[:3, :3]; a = s.bones[end][0] - s.bones[k][0]; a = a / np.linalg.norm(a)
        s.rot[k] = between(a, P.T @ (np.asarray(d, float) / np.linalg.norm(d)))
    def reach(s, side, target, elbow):
        """Two-bone IK: the wrist to target, the elbow towards a hint"""
        u, l, w = f'upperarm01.{side}', f'lowerarm01.{side}', f'wrist.{side}'; s.rot.pop(u, 0); s.rot.pop(l, 0)
        S = s.at(u); T = np.asarray(target, float); a = np.linalg.norm(s.bones[l][0] - s.bones[u][0]); b = np.linalg.norm(s.bones[w][0] - s.bones[l][0])
        d = T - S; D = min(np.linalg.norm(d), (a + b) * .995); d /= np.linalg.norm(d); c = (a * a + D * D - b * b) / (2 * a * D); h = np.asarray(elbow, float) - S; h -= d * (h @ d); h /= np.linalg.norm(h)
        E = S + d * a * c + h * a * math.sqrt(max(0, 1 - c * c)); s.aim(u, l, E - S); s.aim(l, w, T - E)
    def twist(s, k, end, ang):
        a = s.bones[end][0] - s.bones[k][0]; s.rot[k] = s.rot.get(k, np.eye(3)) @ rod(a / np.linalg.norm(a), ang)
    def mesh(s, name, faces, mat, smooth=True, sub=1):
        used = sorted({i for f in faces for i in s.F[f]}); mp = {v: i for i, v in enumerate(used)}
        me = bpy.data.meshes.new(name); me.from_pydata(s.V[used].tolist(), [], [[mp[i] for i in s.F[f]] for f in faces]); uv = me.uv_layers.new(name='UVMap')
        uv.data.foreach_set('uv', s.UV[[i for f in faces for i in s.FU[f]]].astype(np.float32).ravel())
        at_ = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); at_.data.foreach_set('vector', s.rest[used].astype(np.float32).ravel())
        me.polygons.foreach_set('use_smooth', [smooth] * len(faces)); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat); o['used'] = used
        if sub: m = o.modifiers.new('u', 'SUBSURF'); m.levels = m.render_levels = sub
        return o

def rod(a, t):
    a = np.asarray(a, float); a = a / np.linalg.norm(a); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K
def between(a, b):
    c = np.cross(a, b); n = np.linalg.norm(c); return np.eye(3) if n < 1e-9 else rod(c / n, math.atan2(n, a @ b))
def deg(x, y, z): return rod((0, 0, 1), math.radians(z)) @ rod((0, 1, 0), math.radians(y)) @ rod((1, 0, 0), math.radians(x))

def grown(age=.42, **kw):
    y, o = 1 - age, age; q = 'macrodetails/'
    m = {q + 'caucasian-male-young': y, q + 'caucasian-male-old': o}
    fat = kw.pop('fat', .25)
    for w, n in ((y, 'young'), (o, 'old')): m[q + f'universal-male-{n}-averagemuscle-averageweight'] = w * (1 - fat); m[q + f'universal-male-{n}-averagemuscle-maxweight'] = w * fat
    return m

# ---------- materials ----------
class N:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.o = s.n('ShaderNodeOutputMaterial'); s.p = s.n('ShaderNodeBsdfPrincipled'); s.l(s.p.outputs[0], s.o.inputs['Surface'])
    def n(s, ty, **k):
        x = s.t.nodes.new(ty)
        for a, b in k.items():
            if a in x.inputs: x.inputs[a].default_value = b
            else: setattr(x, a, b)
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def rest(s, scale=(1, 1, 1)):
        a = s.n('ShaderNodeAttribute', attribute_name='rest'); m = s.n('ShaderNodeMapping'); m.inputs['Scale'].default_value = scale; s.l(a.outputs['Vector'], m.inputs[0]); return m.outputs[0]
    def noise(s, sc, det=5, ro=.55, v=None, dist=0):
        x = s.n('ShaderNodeTexNoise', Scale=sc, Detail=det, Roughness=ro, Distortion=dist)
        if v is not None: s.l(v, x.inputs['Vector'])
        return x.outputs['Fac']
    def ramp(s, f, st):
        r = s.n('ShaderNodeValToRGB'); e = r.color_ramp.elements
        while len(e) < len(st): e.new(.5)
        for x, (p, c) in zip(e, st): x.position = p; x.color = (*c, 1) if isinstance(c, tuple) else (c, c, c, 1)
        s.l(f, r.inputs[0]); return r.outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        x = s.n('ShaderNodeMix', data_type='RGBA', blend_type=mode)
        for v, i in ((f, 0), (a, 6), (b, 7)):
            if hasattr(v, 'links') or hasattr(v, 'is_output'): s.l(v, x.inputs[i])
            else: x.inputs[i].default_value = (*v, 1) if isinstance(v, tuple) else v
        return x.outputs[2]
    def bump(s, h, st, d, into=None):
        b = s.n('ShaderNodeBump'); b.inputs['Strength'].default_value = st; b.inputs['Distance'].default_value = d; s.l(h, b.inputs['Height']); into = into or s.p
        if into.inputs['Normal'].links: s.l(into.inputs['Normal'].links[0].from_socket, b.inputs['Normal'])
        s.l(b.outputs[0], into.inputs['Normal'])
    def img(s, path, data=True, v=None):
        i = s.n('ShaderNodeTexImage'); i.image = bpy.data.images.load(path, check_existing=True); i.image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
        if v is not None: s.l(v, i.inputs[0])
        return i.outputs[0]

def skin_mat(tone='#c98f6e'):
    m = N('skin'); T = MH + 'textures/mpfb_'; base = srgb(tone); r = m.rest()
    red = tuple(a * b for a, b in zip(base, (1.02, .62, .56))); yel = tuple(a * b for a, b in zip(base, (1.02, 1.03, .88))); dk = tuple(a * .72 for a in base)
    c = m.ramp(m.noise(26, 6, .62, r), [(.30, tuple(a * .80 for a in base)), (.5, base), (.72, tuple(a * 1.12 for a in yel))])
    at_ = m.n('ShaderNodeAttribute', attribute_name='red'); mo = m.ramp(m.noise(90, 5, .7, r), [(.30, .25), (.72, 1.0)]); mu = m.n('ShaderNodeMath', operation='MULTIPLY'); m.l(at_.outputs['Fac'], mu.inputs[0]); m.l(mo, mu.inputs[1])
    c = m.mix(mu.outputs[0], c, red)
    at2 = m.n('ShaderNodeAttribute', attribute_name='dark'); c = m.mix(at2.outputs['Fac'], c, tuple(a * b for a, b in zip(base, (.50, .40, .42))))
    sp = m.ramp(m.noise(310, 2, .5, r), [(.66, 0.0), (.76, .30)]); c = m.mix(sp, c, dk)
    c = m.mix(m.img(T + 'lips.jpg'), c, tuple(a * b for a, b in zip(base, (.90, .56, .54)))); c = m.mix(m.img(T + 'fingernails.jpg'), c, tuple(a * b for a, b in zip(base, (1.08, .88, .85))))
    m.l(c, m.p.inputs['Base Color'])
    m.p.inputs['Subsurface Weight'].default_value = .75; m.p.inputs['Subsurface Scale'].default_value = .0020; m.p.inputs['Subsurface Radius'].default_value = (1, .42, .25); m.p.subsurface_method = 'BURLEY'
    ro = m.ramp(m.noise(60, 4, .6, r), [(.3, .34), (.7, .52)]); oi = m.n('ShaderNodeAttribute', attribute_name='oil'); ro = m.mix(oi.outputs['Fac'], ro, (.30, .30, .30)); nl = m.mix(m.img(T + 'fingernails.jpg'), ro, (.24, .24, .24)); m.l(nl, m.p.inputs['Roughness']); m.p.inputs['IOR'].default_value = 1.42
    v = m.n('ShaderNodeTexVoronoi', Scale=1150, Randomness=1.0); v.feature = 'F1'; m.l(r, v.inputs['Vector']); po = m.ramp(v.outputs['Distance'], [(.0, 0.0), (.42, 1.0)])
    m.bump(po, .75, .00055); v2 = m.n('ShaderNodeTexVoronoi', Scale=620); v2.feature = 'DISTANCE_TO_EDGE'; m.l(r, v2.inputs['Vector']); m.bump(m.ramp(v2.outputs['Distance'], [(0, 0.0), (.18, 1.0)]), .35, .00034)
    m.bump(m.noise(230, 6, .65, r), .60, .0012)
    w = m.n('ShaderNodeAttribute', attribute_name='crease'); m.bump(w.outputs['Fac'], 1.0, .0011)
    return m.m

SKIN = os.environ.get('PROMO_WORK', '') + '/skin/'   # made by skin.py from MakeHuman's photographic skins (CC0)
def skin_mat(tone=None):
    """Real skin: colour and wrinkles from photographs, pores on top, light scattering underneath"""
    m = N('skin'); r = m.rest(); c = m.img(SKIN + 'col.png', False); hs = m.n('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = 1.12; hs.inputs['Value'].default_value = .90; m.l(c, hs.inputs['Color']); c = hs.outputs[0]
    at_ = m.n('ShaderNodeAttribute', attribute_name='red'); mo = m.ramp(m.noise(75, 6, .7, r), [(.35, .1), (.70, .75)]); mu = m.n('ShaderNodeMath', operation='MULTIPLY'); m.l(at_.outputs['Fac'], mu.inputs[0]); m.l(mo, mu.inputs[1]); c = m.mix(mu.outputs[0], c, (.92, .62, .56), 'MULTIPLY'); dk = m.n('ShaderNodeAttribute', attribute_name='dark'); c = m.mix(dk.outputs['Fac'], c, (.46, .38, .38), 'MULTIPLY')
    c = m.mix(1.0, c, m.ramp(m.noise(34, 7, .68, r), [(.30, (.80, .76, .74)), (.55, (1., 1., 1.)), (.75, (1.08, 1.04, .98))]), 'MULTIPLY'); sp = m.ramp(m.noise(260, 2, .5, r), [(.67, 0.0), (.74, .35)]); c = m.mix(sp, c, (.55, .42, .36), 'MULTIPLY'); m.l(c, m.p.inputs['Base Color'])
    p = m.p.inputs; p['Subsurface Weight'].default_value = 1; p['Subsurface Scale'].default_value = .0022; p['Subsurface Radius'].default_value = (1, .38, .22); m.p.subsurface_method = 'RANDOM_WALK_SKIN'; p['IOR'].default_value = 1.4
    oi = m.n('ShaderNodeAttribute', attribute_name='oil'); ro = m.mix(oi.outputs['Fac'], m.ramp(m.noise(110, 5, .65, r), [(.3, .36), (.7, .60)]), (.27, .27, .27)); m.l(ro, p['Roughness']); p['Coat Weight'].default_value = .08; p['Coat Roughness'].default_value = .25
    m.bump(m.img(SKIN + 'h.png'), .7, .0011)
    v = m.n('ShaderNodeTexVoronoi', Scale=980, Randomness=1.0); m.l(r, v.inputs['Vector']); m.bump(m.ramp(v.outputs['Distance'], [(0, 0.0), (.40, 1.0)]), .55, .00045)
    v2 = m.n('ShaderNodeTexVoronoi', Scale=560); v2.feature = 'DISTANCE_TO_EDGE'; m.l(r, v2.inputs['Vector']); m.bump(m.ramp(v2.outputs['Distance'], [(0, 0.0), (.16, 1.0)]), .5, .00035); m.bump(m.noise(210, 6, .68, r), .35, .0008)
    w = m.n('ShaderNodeAttribute', attribute_name='crease'); m.bump(w.outputs['Fac'], .7, .0009); return m.m

def eye_objs(b, side, look=(0, -1, 0)):
    """Sclera with veins, iris as fibres, a clear cornea bulging over it"""
    head = b.at(f'eye.{side}'); hv = b.V[b.idx(f"helper-{side.lower()}-eye")]; c = (hv.max(0) + hv.min(0)) / 2; R = float(np.median(np.linalg.norm(hv - c, axis=1))) * 1.0
    d = np.asarray(look, float); d /= np.linalg.norm(d); rot = between(np.array([0, 0, 1.]), d)
    m = N('eye'); tc = m.n('ShaderNodeTexCoord'); sx = m.n('ShaderNodeSeparateXYZ'); m.l(tc.outputs['Object'], sx.inputs[0])
    cx = m.n('ShaderNodeCombineXYZ'); m.l(sx.outputs[0], cx.inputs[0]); m.l(sx.outputs[1], cx.inputs[1]); ln = m.n('ShaderNodeVectorMath', operation='LENGTH'); m.l(cx.outputs[0], ln.inputs[0]); dv = m.n('ShaderNodeMath', operation='DIVIDE'); m.l(ln.outputs['Value'], dv.inputs[0]); dv.inputs[1].default_value = R
    an = m.n('ShaderNodeMath', operation='ARCTAN2'); m.l(sx.outputs[1], an.inputs[0]); m.l(sx.outputs[0], an.inputs[1]); po = m.n('ShaderNodeCombineXYZ'); m.l(an.outputs[0], po.inputs[0]); m.l(dv.outputs[0], po.inputs[1])
    mp = m.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (9, 2.2, 1); m.l(po.outputs[0], mp.inputs[0]); fib = m.noise(1.8, 6, .7, mp.outputs[0], .6)
    iris = m.ramp(fib, [(.30, srgb('#2a1608')), (.52, srgb('#5b3517')), (.72, srgb('#8d5a2a'))])
    I = .485; ring = m.ramp(dv.outputs[0], [(I * .36, 0.0), (I * .40, 1.0), (I * .84, 1.0), (I * .985, .22), (I * 1.0, .2)]); iris = m.mix(1.0, iris, ring, 'MULTIPLY')
    scl = m.ramp(m.noise(900, 6, .7, tc.outputs['Object'], 2.5), [(.50, srgb('#ddd3c8')), (.66, srgb('#d3b3a6'))]); lim = m.ramp(dv.outputs[0], [(I * .97, 0.0), (I * 1.05, 1.0)]); scl = m.mix(1.0, scl, m.ramp(dv.outputs[0], [(I, (.80, .78, .77)), (.95, (.46, .38, .36))]), 'MULTIPLY'); m.l(m.mix(lim, iris, scl), m.p.inputs['Base Color']); m.p.inputs['Roughness'].default_value = .35; m.p.inputs['Subsurface Weight'].default_value = .25; m.p.inputs['Subsurface Scale'].default_value = .002
    def ball(name, prof, mat):
        bm = bmesh.new(); rows = []
        for r, z in prof: rows.append([bm.verts.new((r * math.cos(6.28318 * k / 64), r * math.sin(6.28318 * k / 64), z)) for k in range(64)])
        for p, q in zip(rows, rows[1:]):
            for k in range(64): bm.faces.new((p[k], p[(k + 1) % 64], q[(k + 1) % 64], q[k]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.materials.append(mat)
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); M = np.eye(4); M[:3, :3] = rot; M[:3, 3] = c; o.matrix_world = Matrix(M.tolist()); return o
    A0 = math.asin(I)
    P = [(R * math.sin(t), R * math.cos(t)) for t in np.linspace(math.pi, A0, 48)]; zi = R * math.cos(A0)
    ball('eyeball', P + [(R * I * u, zi - R * .10 * (1 - u) ** .5 * (u > 0) - R * .02) for u in np.linspace(1, 0, 24)], m.m)
    g = N('cornea'); g.p.inputs['Transmission Weight'].default_value = 1; g.p.inputs['Roughness'].default_value = .0; g.p.inputs['IOR'].default_value = 1.33
    lp = g.n('ShaderNodeLightPath'); tr = g.n('ShaderNodeBsdfTransparent'); mx = g.n('ShaderNodeMixShader'); g.l(lp.outputs['Is Shadow Ray'], mx.inputs[0]); g.l(g.p.outputs[0], mx.inputs[1]); g.l(tr.outputs[0], mx.inputs[2]); g.l(mx.outputs[0], g.o.inputs['Surface'])
    q = [(R * 1.006 * math.sin(t), R * 1.006 * math.cos(t)) for t in np.linspace(2.0, A0 * 1.08, 40)]; r0, z0 = q[-1]
    ball('cornea', q + [(r0 * u, z0 + R * .165 * (1 - u ** 2.2)) for u in np.linspace(1, 0, 24)][1:], g.m); return c, R

# ---------- hair ----------
def hair_mat(name, col, melanin=None, rough=.32):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); h = t.nodes.new('ShaderNodeBsdfHairPrincipled'); h.model = 'CHIANG'; h.parametrization = 'MELANIN'
    a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'mel'; t.links.new(a.outputs['Fac'], h.inputs['Melanin']); h.inputs['Melanin Redness'].default_value = .14; h.inputs['Roughness'].default_value = rough; h.inputs['Radial Roughness'].default_value = .5; h.inputs['Random Roughness'].default_value = .3
    t.links.new(h.outputs[0], o.inputs['Surface']); return m

def curves(name, S, rad, mel, mat, tip=.25):
    """S: (hairs, points, 3)"""
    n, k, _ = S.shape; c = bpy.data.hair_curves.new(name); c.add_curves([k] * n); c.position_data.foreach_set('vector', S.astype(np.float32).ravel())
    r = c.attributes.get('radius') or c.attributes.new('radius', 'FLOAT', 'POINT'); r.data.foreach_set('value', (np.asarray(rad)[:, None] * np.linspace(1, tip, k)[None]).astype(np.float32).ravel())
    a = c.attributes.new('mel', 'FLOAT', 'CURVE'); a.data.foreach_set('value', np.asarray(mel, np.float32)); c.materials.append(mat); o = bpy.data.objects.new(name, c); bpy.context.scene.collection.objects.link(o); return o

def scatter(P, T, dens, rng, n):
    """n random points on triangles, weighted by area x density at the corners. Returns points, normals"""
    a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; nr = np.cross(b - a, c - a); ar = np.linalg.norm(nr, axis=1); w = ar * dens[T].mean(1); i = rng.choice(len(T), n, p=w / w.sum()); u, v = rng.random(n), rng.random(n); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]
    p = a[i] + (b[i] - a[i]) * u[:, None] + (c[i] - a[i]) * v[:, None]; d = (dens[T[i, 0]] * (1 - u - v) + dens[T[i, 1]] * u + dens[T[i, 2]] * v); return p, nr[i] / ar[i][:, None], d, i, u, v

# ---------- the man ----------
FACE = {**{f'eyes/{s}-eye-bag-incr': .35 for s in 'lr'}, **{f'eyes/{s}-eye-scale-incr': .30 for s in 'lr'}, **{f'eyes/{s}-eye-height2-incr': .25 for s in 'lr'}, 'nose/nose-hump-incr': .30, 'nose/nose-scale-vert-incr': .15, 'nose/nose-width2-decr': .15, 'nose/nose-point-down': .15,
        'head/head-oval': .35, 'head/head-fat-incr': .12, 'mouth/mouth-lowerlip-volume-incr': .35, 'mouth/mouth-upperlip-volume-incr': .15, 'mouth/mouth-angles-up': .25, **{f'cheek/{s}-cheek-bones-incr': .25 for s in 'lr'}, **{f'ears/{s}-ear-scale-decr': .25 for s in 'lr'}, **{f'ears/{s}-ear-wing-decr': .3 for s in 'lr'}}
ASYM = {'eyes/l-eye-trans-up': .10, 'nose/nose-trans-in': .06, 'cheek/l-cheek-volume-incr': .15, 'ears/r-ear-trans-up': .12, 'mouth/mouth-trans-out': .04}

def blob(R, c, r): d = np.linalg.norm((R - np.asarray(c)) / np.asarray(r), axis=1); return np.exp(-d ** 2 * 1.6)
def smooth(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

class Man:
    def __init__(s, expr=None, tone='#c98f6e', seed=5, age=.42, look=(0, -1, 0)):
        s.b = Body(grown(age), {**FACE, **ASYM, **{'expression/units/caucasian/' + k: v for k, v in (expr or {}).items()}}); s.rng = np.random.default_rng(seed); s.tone = tone; s.look = look
        b = s.b; s.E = {q: b.bones[f'eye.{q}'][0] for q in 'LR'}; s.ey = (s.E['L'] + s.E['R']) / 2; s.nm = {}
        body = [f for f, g in enumerate(b.G) if g == 'body']; s.body = body; V = b.rest; T = []
        for f in body: q = b.F[f]; T += [(q[0], q[1], q[2])] + ([(q[0], q[2], q[3])] if len(q) > 3 else [])
        s.T = np.array(T); n = np.zeros_like(V); fn = np.cross(V[s.T[:, 1]] - V[s.T[:, 0]], V[s.T[:, 2]] - V[s.T[:, 0]])
        for k in range(3): np.add.at(n, s.T[:, k], fn)
        s.N0 = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
        # landmarks on the skin at rest
        x = V; mid = np.abs(x[:, 0]) < .004; bodyi = np.zeros(len(V), bool); bodyi[np.unique(s.T)] = True; s.bodyi = bodyi
        nose = np.where(bodyi & mid & (np.abs(x[:, 2] - (s.ey[2] - .040)) < .025))[0]; s.tip = x[nose[np.argmin(x[nose, 1])]]
        lo = np.where(bodyi & mid & (x[:, 2] < s.tip[2] - .045) & (x[:, 2] > s.tip[2] - .085) & (x[:, 1] < -.09))[0]; s.chin = x[lo[np.argmin(x[lo, 1])]]
        s.mouth = np.array([0, s.tip[1] + .018, s.tip[2] - .031])
        top = np.where(bodyi & mid)[0]; s.top = x[top[np.argmax(x[top, 2])]]
    # rest-pose masks
    def off_ear(s, P):
        r = P - s.ey; return ~((np.abs(r[:, 0]) > .0752) & (r[:, 1] > .060) & (r[:, 1] < .108) & (r[:, 2] > -.055) & (r[:, 2] < .026))
    def beard_d(s, P):
        """How densely the beard grows at a point of the face (rest coordinates relative to eyes, chin, ears)"""
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; e, m, c = s.ey, s.mouth, s.chin; back = e[1] + .098
        line = np.interp(x, [0, .018, .030, .045, .060, .075, .09], [m[2] + .017, m[2] + .017, m[2] + .006, m[2] + .010, m[2] + .026, e[2] - .004, e[2] + .01])
        up = 1 - smooth(z, line - .006, line + .005); low = smooth(z, c[2] - .045, c[2] - .020); bk = 1 - smooth(y, back - .012, back)
        lip = 1 - np.exp(-(np.maximum(0, np.hypot(x / .0285, (z - m[2]) / .0085)) ** 6) * .8); lip = np.where(y < m[1] + .03, 1 - np.exp(-np.hypot(x / .029, (z - m[2]) / .0095) ** 6), 1)
        nose = 1 - smooth(z, m[2] + .017, m[2] + .021) * (x < .02); mo = (np.abs(P[:, 0]) < .032) & (z > m[2] + .004); return np.clip(up * low * bk * lip * nose * np.where(mo, 1.0, .62) * s.off_ear(P), 0, 1)
    def scalp_d(s, P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; e = s.ey; hl = np.interp(y - e[1], [-.05, .02, .05, .075, .09, .2], [e[2] + .076, e[2] + .070, e[2] + .046, e[2] + .012, e[2] - .012, e[2] - .062]); hl = np.where((x > .05) & (y - e[1] > .055) & (y - e[1] < .085), e[2] - .008, hl)
        return smooth(z, hl - .004 - .003 * np.sin(P[:, 0] * 310) * np.sin(P[:, 1] * 270 + 1), hl + .006) * s.off_ear(P)
    def follow(s, S, i, u, v):
        """Carry strands built in the rest pose with the skin they grow from"""
        b = s.b; f = s.T[i]; w = np.stack([1 - u - v, u, v], 1); W = np.einsum('nk,nkj->nj', w, b.W[f]); b._m = {}; T = np.stack([b.M(k) for k in b.names]); B = np.einsum('nj,jab->nab', W, T); return np.einsum('nab,npb->npa', B[:, :3, :3], S) + B[:, None, :3, 3]
    def strands(s, name, dens, n, make, mat, rad, mel, tip=.25):
        d = np.where(s.bodyi, dens(s.b.rest), 0); f = np.where(d[s.T].max(1) > 0, 1, 0) * (s.b.rest[s.T].mean(1)[:, 2] > s.chin[2] - .06); T = s.T[f > 0]; ix = np.where(f > 0)[0]
        p, nr, dd, i, u, v = scatter(s.b.rest, T, d, s.rng, n); keep = s.rng.random(n) < dens(p) * 1.0 + .0; p, nr, i, u, v = p[keep], nr[keep], i[keep], u[keep], v[keep]
        S = make(p, nr); S = s.follow(S, ix[i], u, v); m = len(p); return curves(name, S, rad * s.rng.uniform(.7, 1.2, m), mel(m, p), mat, tip)
    def build(s, hair=1.0, sub=2, gaze=None):
        b = s.b; V = b.rest; e = s.ey; o = b.mesh('skin', s.body, skin_mat(s.tone), sub=sub); s.skin = o; used = np.array(o['used']); P = V[used]; X = P.copy(); X[:, 0] = np.abs(X[:, 0])
        red = .8 * blob(X, (.043, e[1] + .010, e[2] - .038), (.026, .04, .022)) + .9 * blob(P, s.tip, (.016, .02, .017)) + .55 * blob(X, (.030, e[1], e[2] - .012), (.02, .03, .008)) + .8 * smooth(X[:, 0], .068, .080) * (np.abs(P[:, 2] - e[2] + .02) < .05) + .25 * blob(P, (0, e[1] - .02, e[2] + .045), (.05, .04, .03))
        hand = smooth(np.abs(P[:, 0]), b.bones['wrist.L'][0][0] - .01, b.bones['wrist.L'][0][0] + .02); 
        for q in 'LR':
            for a in range(1, 6):
                for k in (1, 2, 3): red += .55 * blob(P, b.bones[f'finger{a}-{k}.{q}'][0 if k > 1 else 0], (.011,) * 3)
                red += .6 * blob(P, b.bones[f'finger{a}-3.{q}'][1], (.013,) * 3)
        dark = .55 * blob(X, (.027, e[1] + .002, e[2] - .017), (.017, .03, .007)) + .35 * blob(X, (.013, e[1] + .002, e[2] - .002), (.007, .03, .012)) + .35 * s.beard_d(P) + .85 * s.scalp_d(P)
        oil = .8 * blob(P, s.tip, (.018, .03, .03)) + .6 * blob(P, (0, e[1] - .02, e[2] + .045), (.04, .05, .022)) + .4 * blob(X, (.043, e[1], e[2] - .024), (.02, .04, .012))
        # creases: forehead, crow's feet, between the brows, under the eyes
        r = P - e; ax_ = np.abs(r[:, 0]); wv = .0022 * np.sin(r[:, 0] * 95 + 1) + .0012 * np.sin(r[:, 0] * 210); cr = sum(k_ * np.exp(-((r[:, 2] - h_ - wv * s_) / .0011) ** 2) * (1 - smooth(ax_, .022, .045)) * (r[:, 1] < .03) for h_, k_, s_ in ((.036, .8, 1), (.0445, 1., 1.3), (.053, .7, .8)))
        cr = 1 - .85 * np.clip(cr, 0, 1)
        self_n = lambda n, v: (o.data.attributes.new(n, 'FLOAT', 'POINT').data.foreach_set('value', np.clip(v, 0, 1).astype(np.float32)))
        self_n('red', red); self_n('dark', dark); self_n('oil', oil); self_n('crease', cr)
        lk = gaze if gaze is not None else s.look
        for q in 'LR': eye_objs(b, q, lk)
        s.hair(hair); s.glasses(); return o
    def glasses(s):
        """Thin metal frame, sitting on the nose and on the ears; the lenses only reflect"""
        b = s.b; e = s.ey; H = Matrix(b.M('head').tolist()); y = e[1] - .0245; hw, hh, cx = .0255, .0170, .0332; zc = e[2] - .004
        fm = N('frame'); fm.p.inputs['Base Color'].default_value = (.10, .09, .085, 1); fm.p.inputs['Metallic'].default_value = 1; fm.p.inputs['Roughness'].default_value = .24
        lm = bpy.data.materials.new('lens'); lm.use_nodes = True; t = lm.node_tree; t.nodes.clear(); out = t.nodes.new('ShaderNodeOutputMaterial'); mx = t.nodes.new('ShaderNodeMixShader'); fr = t.nodes.new('ShaderNodeFresnel'); fr.inputs['IOR'].default_value = 1.22; tr = t.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (.965, .98, .97, 1); gl = t.nodes.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .01
        hf = t.nodes.new('ShaderNodeMath'); hf.operation = 'MULTIPLY'; hf.inputs[1].default_value = .45; t.links.new(fr.outputs[0], hf.inputs[0]); t.links.new(hf.outputs[0], mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(gl.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs[0])
        bend = lambda x: 1.6 * max(0, abs(x) - .012) ** 2 * 1.6
        def wire(pts, r, closed=False):
            c = bpy.data.curves.new('wire', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; sp = c.splines.new('POLY'); sp.points.add(len(pts) - 1)
            for q, p in zip(sp.points, pts): q.co = (*(H @ Vector(p)), 1)
            sp.use_cyclic_u = closed; sp.use_smooth = True; c.materials.append(fm.m); o = bpy.data.objects.new('wire', c); bpy.context.scene.collection.objects.link(o)
        for sg in (1, -1):
            R = []
            for a in np.linspace(0, 2 * math.pi, 72, endpoint=False):
                c_, s_ = math.cos(a), math.sin(a); ex = .62; x = cx + hw * abs(c_) ** ex * np.sign(c_); z = zc + hh * abs(s_) ** ex * np.sign(s_) * (1 - .10 * (c_ < 0) * abs(c_)); R.append((sg * x, y + bend(x) - .10 * (z - zc) * -1, z))
            wire(R, .00065, True); me = bpy.data.meshes.new('lens'); me.from_pydata([H @ Vector(p) for p in R], [], [list(range(72))]); me.materials.append(lm); lo = bpy.data.objects.new('lens', me); bpy.context.scene.collection.objects.link(lo); lo.visible_shadow = False
            xo = cx + hw; ear = np.array([.0795, e[1] + .076, e[2] + .014]); hinge = np.array([xo + .0075, y + bend(xo) + .003, zc + .009])
            wire([(sg * xo, y + bend(xo), zc + .008), (sg * hinge[0], hinge[1], hinge[2])], .0010)
            skin_x = lambda y_: np.interp(y_ - e[1], [0, .02, .04, .05, .06, .076], [.0600, .0672, .0716, .0736, .0762, .0785]) + .0016
            wire([(sg * max(hinge[0] + (ear[0] - hinge[0]) * u ** .7, skin_x(hinge[1] + (ear[1] - hinge[1]) * u)), hinge[1] + (ear[1] - hinge[1]) * u, hinge[2] + (ear[2] - hinge[2]) * u) for u in np.linspace(0, 1, 16)] + [(sg * (ear[0] - .001), ear[1] + .012, ear[2] - .012), (sg * (ear[0] - .003), ear[1] + .017, ear[2] - .028)], .00095)
            wire([(sg * (cx - hw + .001), y, zc + .001), (sg * .0085, y + .006, zc - .002), (sg * .0095, y + .011, zc - .006)], .00045)
        wire([(x, y - .0012 * math.cos(x / .0085 * 1.5), zc + .0055 + .0022 * math.cos(x / .0085 * 1.5)) for x in np.linspace(-.0088, .0088, 12)], .0009)
    def hair(s, k=1.0):
        rng = s.rng; e, m, c = s.ey, s.mouth, s.chin; bm = hair_mat('beard', None, rough=.34); hm = hair_mat('hair', None, rough=.30); n_ = lambda a: int(a * k)
        def field(P, f, seed):   # smooth random directions, so that hairs clump and wander together
            r = np.random.default_rng(seed); W = r.normal(size=(10, 3)) * f; ph = r.uniform(0, 6.28, (10, 3)); return np.stack([np.sin(P @ W.T + ph[:, j]).sum(1) for j in range(3)], 1) / 3.2
        def beard(P, Nn):
            n = len(P); K = 20; x = P[:, 0]; ax = np.abs(x); front = np.exp(-(ax / .045) ** 2); must = (P[:, 2] > m[2] + .002) & (ax < .034); side = smooth(ax, .050, .068)
            L = (.034 + .062 * front * smooth(m[2] + .01 - P[:, 2], 0, .035) + .010 * (1 - side)) * rng.uniform(.45, 1.15, n); L = np.where(must, .021 * rng.uniform(.7, 1.1, n) + .010 * np.clip(ax / .03, 0, 1), L); L *= 1 - .55 * side * smooth(P[:, 2], m[2], e[2] - .01)
            down = np.stack([-.10 * x / .05, -.22 - .55 * smooth(m[2] - P[:, 2], .0, .05), np.full(n, -1.)], 1); down[must] = np.stack([np.sign(x) * (.55 + 10 * ax), np.full(n, -.22), np.full(n, -.75)], 1)[must]; down /= np.linalg.norm(down, axis=1, keepdims=True)
            cl = np.round(P / .0042) * .0042 + 0; rc = field(cl * 1.0, 700, 3); rf = field(P, 160, 4); rs = rng.normal(size=(n, 3)); S = np.zeros((n, K, 3)); p = P.copy(); d = Nn * .75 + down * .65 + rs * .10; d /= np.linalg.norm(d, axis=1, keepdims=True); ph = rng.uniform(0, 6.28, n); ph2 = np.sin(cl @ np.array([900., 700., 1100.])) * 3; st = L / (K - 1)
            wav = np.where(must, .22, .62)
            for j in range(K):
                S[:, j] = p; u = j / (K - 1); tgt = down + .30 * rf + .26 * rc + .17 * rs + (wav * np.sin(u * 15 + ph2 + .55 * ph))[:, None] * np.stack([np.cos(ph2), np.sin(ph2), 0 * ph], 1); g = .10 + .34 * min(1, u * 2.4); d = d * (1 - g) + tgt * g; d /= np.linalg.norm(d, axis=1, keepdims=True); p = p + d * st[:, None]
                # stay outside the face and chest
            return S
        def mel_b(n, P): g = .86 + .09 * rng.random(n); gray = rng.random(n) < .14 + .24 * np.exp(-((np.abs(P[:, 0]) - .018) / .014) ** 2) * (P[:, 2] < m[2]); g[gray] = rng.uniform(.03, .16, gray.sum()); return g
        s.strands('beard', s.beard_d, n_(78000), beard, bm, .000058, mel_b, .35)
        s.strands('stubble', lambda P: s.beard_d(P + np.array([0, 0, -.004])), n_(9000), lambda P, Nn: np.stack([P + (Nn * .5 + np.array([0, -.2, -.8])) * t for t in np.linspace(0, .0045, 4)], 1), bm, .000038, mel_b, .5)
        def short(P, Nn):
            n = len(P); K = 7; L = .011 * rng.uniform(.75, 1.15, n) * np.interp(P[:, 2], [e[2] - .05, e[2] + .06], [.6, 1.7]); fl = np.stack([.0 * P[:, 0], np.full(n, .55), np.full(n, -.70)], 1); r = rng.normal(size=(n, 3)) * .12 + .08 * field(P, 120, 8); S = np.zeros((n, K, 3)); p = P.copy(); d = Nn * .8 + fl * .5 + r
            for j in range(K): S[:, j] = p; d = d * .8 + (fl + r) * .3; d /= np.linalg.norm(d, axis=1, keepdims=True); p = p + d * (L / (K - 1))[:, None]
            return S
        s.strands('hair', s.scalp_d, n_(115000), short, hm, .000050, lambda n, P: np.where(rng.random(n) < .10, .1, .87 + .08 * rng.random(n)), .4)
        # brows
        eb = lambda P: s.brow_d(P)
        def brow(P, Nn):
            n = len(P); K = 7; sg = np.sign(P[:, 0]); ax = np.abs(P[:, 0]); L = .0100 * rng.uniform(.5, 1.15, n); t = smooth(ax, .010, .045); d0 = np.stack([sg * (.35 + .65 * t), np.full(n, -.05), .85 - 1.15 * t], 1) + rng.normal(size=(n, 3)) * .22; S = np.zeros((n, K, 3)); p = P.copy()
            for j in range(K): S[:, j] = p; d = d0 + Nn * (.55 - .75 * j / K); d /= np.linalg.norm(d, axis=1, keepdims=True); p = p + d * (L / (K - 1))[:, None]
            return S
        s.strands('brows', eb, n_(4200), brow, hm, .000058, lambda n, P: .84 + .10 * rng.random(n), .3); s.lashes(hm)
    def brow_d(s, P):
        x, z = np.abs(P[:, 0]), P[:, 2]; e = s.ey; c = e[2] + np.interp(x, [.010, .025, .040, .052], [.0165, .0215, .0225, .0150]); w = np.interp(x, [.008, .016, .034, .055], [.0048, .0056, .0042, .0010]); return np.exp(-np.abs((z - c) / w) ** 3) * smooth(x, .008, .013) * (1 - smooth(x, .050, .056)) * (P[:, 1] < e[1] + .03)
    def lashes(s, mat):
        """Along the free edge of each lid"""
        b = s.b; rng = s.rng; S = []
        for q in 'lr':
            for k, up in ((1, 1), (2, -1)):
                pass
        for q in 'LR':
            hv = b.V[b.idx(f'helper-{q.lower()}-eye')]; c = (hv.max(0) + hv.min(0)) / 2; R = np.median(np.linalg.norm(hv - c, axis=1)); Hd = s.b.M('head')[:3, :3]; f, up, sd = Hd @ [0, -1, 0], Hd @ [0, 0, 1], Hd @ [1, 0, 0]
            for lid, n, L, sg in (('1', 130, .0085, 1), ('2', 70, .0050, -1)):
                ids = np.unique(b.idx(f'helper-{q.lower()}-eyelashes-{lid}')); Q = b.V[ids]; dd = np.linalg.norm(Q - c, axis=1); root = Q[dd < np.percentile(dd, 45)]; o_ = np.argsort(root @ sd); root = root[o_]; t = np.sort(rng.random(n)) * (len(root) - 1); i = t.astype(int).clip(0, len(root) - 2); p = root[i] + (root[i + 1] - root[i]) * (t - i)[:, None]
                sg = 1 if (Q @ up).mean() > c @ up else -1; L = .0085 if sg > 0 else .005
                d = f * .9 + up * sg * .15 + ((p - c) @ sd / R)[:, None] * sd * .7 + rng.normal(size=(n, 3)) * .10; l = L * rng.uniform(.6, 1.1, n); T = []
                for u in np.linspace(0, 1, 7): T.append(p + d * (l * u)[:, None] + up * sg * (l * .55 * u * u)[:, None])
                S.append(np.stack(T, 1))
        S = np.concatenate(S); curves('lashes', S, np.full(len(S), .00005), np.full(len(S), .93), mat, .2)
    def kippah(s, back=.030, size=.083):
        """Black velvet, four gores, a stitched hem"""
        b = s.b; from mathutils import Vector; from mathutils.bvhtree import BVHTree
        used = np.array(s.skin['used']); H = used[(b.rest[used][:, 2] > s.ey[2] + .01)]; I = np.linalg.inv(b.M('head')); ax = np.array([0, .30, 1.]); ax /= np.linalg.norm(ax); ctr = np.array([0, s.top[1] + back * .15, s.ey[2] + .020]); bv = BVHTree.FromPolygons(b.rest.tolist(), [b.F[f] for f in s.body]); u_ = np.array([1., 0, 0]); v_ = np.cross(ax, u_); bm = bmesh.new(); rows = []; Hm = b.M('head')
        for j in range(31):
            row = []
            for i in range(144):
                a = 2 * math.pi * i / 144; th = size / .098 * 1.02 * j / 30; d = ax * math.cos(th) + (u_ * math.cos(a) + v_ * math.sin(a)) * math.sin(th); h = bv.ray_cast(Vector(ctr + d * .3), Vector(-d)); r = (.3 - h[3]) if h[0] else .1; seam = min(abs(((a - math.pi / 4) % (math.pi / 2)) - 0), abs(((a - math.pi / 4) % (math.pi / 2)) - math.pi / 2)); r += .0062 + .0030 * math.sin(math.pi * min(1, j / 30)) - .0012 * math.exp(-(seam / .035) ** 2) * min(1, j / 4) + (.0010 if j in (27, 28) else 0); p = ctr + d * r; row.append(p)
            rows.append(row)
        A_ = np.array(rows)
        for _ in range(8): A_[1:-1] = (A_[1:-1] + A_[:-2] + A_[2:]) / 3; A_ = (A_ + np.roll(A_, 1, 1) + np.roll(A_, -1, 1)) / 3 if _ < 3 else A_
        g = [[bm.verts.new((Hm @ np.r_[p, 1])[:3]) for p in row] for row in A_]
        for p, q in zip(g, g[1:]):
            for i in range(144): bm.faces.new((p[i], p[(i + 1) % 144], q[(i + 1) % 144], q[i]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('kippah'); bm.to_mesh(me); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); m = N('velvet'); m.p.inputs['Base Color'].default_value = (*srgb('#0c0c0e'), 1); m.p.inputs['Roughness'].default_value = .95; m.p.inputs['Sheen Weight'].default_value = .9; m.p.inputs['Sheen Roughness'].default_value = .28; m.p.inputs['Sheen Tint'].default_value = (.35, .36, .40, 1); m.p.inputs['Specular IOR Level'].default_value = .1
        tc = m.n('ShaderNodeTexCoord'); m.bump(m.noise(1400, 3, .7, tc.outputs['Object']), .5, .0006); m.bump(m.noise(60, 4, .6, tc.outputs['Object']), .25, .003); me.materials.append(m.m); o = bpy.data.objects.new('kippah', me); bpy.context.scene.collection.objects.link(o); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .0018; q.offset = -1; return o

# ---------- hands and clothes ----------
def palm(b, side, rest=False):
    """The hand's own frame: middle of the palm, across (index to little finger), along the fingers, out of the palm"""
    p = (lambda k: b.bones[k][0]) if rest else b.at; w, a, z, m = p(f'wrist.{side}'), p(f'finger2-1.{side}'), p(f'finger5-1.{side}'), p(f'finger3-1.{side}')
    al = m - w; al /= np.linalg.norm(al); ac = z - a; ac -= al * (ac @ al); ac /= np.linalg.norm(ac); n = np.cross(al, ac) * (1 if side == 'L' else -1); return (w + m) / 2, ac, al, n
def curl(b, side, f, a, spread=0.):
    """Bend a finger: three joint angles in degrees towards the palm"""
    c, ac, al, n = palm(b, side, True); sg = 1 if side == 'L' else -1
    for k, t in enumerate(a, 1):
        h, e, _ = b.bones[f'finger{f}-{k}.{side}']; d = (e - h) / np.linalg.norm(e - h); ax = np.cross(d, n); ax /= np.linalg.norm(ax); R = rod(ax, math.radians(t))
        if k == 1 and spread: R = R @ rod(n, math.radians(spread) * sg)
        b.rot[f'finger{f}-{k}.{side}'] = R
def orient(b, side, along, normal):
    """Turn the hand at the wrist so that the fingers point along and the palm faces normal; the forearm takes most of the twist"""
    b.rot.pop(f'wrist.{side}', 0); b.rot.pop(f'lowerarm02.{side}', 0); b._m = {}; _, _, al, n = palm(b, side, True); P = b.M(f'lowerarm02.{side}')[:3, :3]
    y = np.asarray(along, float); y /= np.linalg.norm(y); z = np.asarray(normal, float); z -= y * (z @ y); z /= np.linalg.norm(z); A = np.stack([np.cross(y, z), y, z], 1); B = np.stack([np.cross(al, n), al, n], 1); R = P.T @ A @ B.T
    a = b.bones[f'wrist.{side}'][0] - b.bones[f'lowerarm02.{side}'][0]; a /= np.linalg.norm(a)
    v = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]); w = math.sqrt(max(0, 1 + np.trace(R))) * 2; t = 2 * math.atan2(v @ a / max(w, 1e-6), w / 4)   # the twist part of R about the forearm
    t = (t + math.pi) % (2 * math.pi) - math.pi; b.rot[f'lowerarm02.{side}'] = rod(a, t * .72); b.rot[f'wrist.{side}'] = rod(a, -t * .72) @ R; b._m = {}

GRIP = dict(f=(8, 78, 45), op=75, ab=30, t2=(20, 35), idx=(4, 40, 42), at=(.0205, .025, .033, .012))
def grip(b, sd, g=GRIP):
    """One hand round a phone: three fingers over the far edge, the first finger along its back, the thumb at the near edge"""
    for i, (k, e) in enumerate(((2, -2), (3, 0), (4, 0), (5, 4))): f = g['f'] if k > 2 else g['idx']; curl(b, sd, k, (f[0] + (4 * i if k > 2 else 0), f[1], f[2]), e)
    thumb(b, sd, g['op'], g['ab'], g['t2'])
def thumb(b, sd, op, ab, t2):
    c, ac, al, n = palm(b, sd, True); u = lambda k: (lambda h, e, _: (e - h) / np.linalg.norm(e - h))(*b.bones[f'finger1-{k}.{sd}']); sg = 1 if sd == 'R' else -1
    d = u(1); ax = np.cross(d, n); ax /= np.linalg.norm(ax); b.rot[f'finger1-1.{sd}'] = rod(ax, math.radians(op)) @ rod(n, math.radians(ab) * sg)
    for k, t in ((2, t2[0]), (3, t2[1])): q = np.cross(u(k), ac); b.rot[f'finger1-{k}.{sd}'] = rod(q / np.linalg.norm(q), math.radians(t))
def held(b, sd, g=GRIP, a=.95):
    """Where the phone is in that hand: its axes (right, up, out of the screen) and its middle"""
    c, ac, al, n = palm(b, sd); q = g['at']; up = al * math.cos(a) - ac * math.sin(a); x = np.cross(up, n); M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2] = x, up, n; M[:3, 3] = c + n * q[0] + al * q[1] + up * q[2] + x * q[3] * (1 if sd == 'R' else -1); return M

def fabric(name, col, rough=.85, weave=2600, sheen=.25, wr=.5, sss=0):
    m = N(name); m.p.inputs['Base Color'].default_value = (*srgb(col), 1); m.p.inputs['Roughness'].default_value = rough; m.p.inputs['Sheen Weight'].default_value = sheen; m.p.inputs['Specular IOR Level'].default_value = .25
    a, b_ = (m.n('ShaderNodeTexWave', wave_type='BANDS', bands_direction=d, Scale=weave / 6.28 * .5) for d in ('DIAGONAL', 'X')); v = m.rest(); m.l(v, a.inputs['Vector']); m.l(v, b_.inputs['Vector']); mx = m.n('ShaderNodeMath', operation='ADD'); m.l(a.outputs['Fac'], mx.inputs[0]); m.l(b_.outputs['Fac'], mx.inputs[1]); m.bump(mx.outputs[0], .25, .00015); m.bump(m.noise(38, 5, .55, v, .4), wr, .0035); return m

def dress(man, sim=30, vest=True):
    """A white shirt and a black waistcoat. Cut from the body's own surface, then dropped on it with a cloth simulation, so the folds are where a body puts them"""
    b = man.b; V, R = b.V.copy(), b.rest; col = bpy.context.scene.collection
    nk, sh = b.bones['neck01'][0], b.bones['upperarm01.L'][0]; wr = b.bones['wrist.L'][0]; pel = b.bones['spine05'][0]
    tig = [f for f, g in enumerate(b.G) if g == 'helper-tights']; 
    cen = np.array([R[b.F[f]].mean(0) for f in tig]); al = abs(wr[0])
    arm = lambda c: np.abs(c[:, 0]) > sh[0]
    neck_z = nk[2] + .018 + np.interp(np.abs(cen[:, 0]), [0, .07], [0, .012]) - .020 * (cen[:, 1] < nk[1] - .03)
    ok = (cen[:, 2] < neck_z) & (cen[:, 2] > pel[2] - .10) & (np.abs(cen[:, 0]) < al - .004); ok |= (np.abs(cen[:, 0]) > sh[0]) & (np.abs(cen[:, 0]) < al - .004) & (cen[:, 2] > pel[2] - .3); sf = [f for f, k in zip(tig, ok) if k]
    m = fabric('shirt', '#f3f2ee', .75, sheen=.15); m.p.inputs['Subsurface Weight'].default_value = .12; m.p.inputs['Subsurface Scale'].default_value = .004
    # looser than the body
    N_ = np.zeros_like(V); T = np.array([t for f in sf for t in ((b.F[f][0], b.F[f][1], b.F[f][2]), (b.F[f][0], b.F[f][2], b.F[f][3]))]); fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(3): np.add.at(N_, T[:, k], fn)
    N_ /= np.maximum(np.linalg.norm(N_, axis=1, keepdims=True), 1e-12); keep = b.V.copy(); ax = np.abs(R[:, 0]); loose = .010 + .010 * smooth(ax, sh[0] - .02, sh[0] + .08) + .008 * smooth(nk[2] - R[:, 2], .1, .3); loose = loose + (.0045 - loose) * smooth(ax, al - .07, al - .035); b.V = b.V + N_ * loose[:, None]
    o = b.mesh('shirt', sf, m.m, sub=0); b.V = keep; s1 = o.modifiers.new('u', 'SUBSURF'); s1.levels = s1.render_levels = 2
    pin = o.vertex_groups.new(name='pin'); used = np.array(o['used']); P = R[used]; e_ = np.zeros(len(used)); cnt = {}
    for p in o.data.polygons:
        for k in p.edge_keys: cnt[k] = cnt.get(k, 0) + 1
    for k, c in cnt.items():
        if c == 1: e_[list(k)] = 1
    for i, w in enumerate(np.maximum(e_, 0)):
        if abs(P[i, 0]) > al - .05 or w and (abs(P[i, 0]) > sh[0] or P[i, 2] > nk[2] - .06 or P[i, 2] < pel[2]): pin.add([i], 1.0, 'REPLACE')
    cl = o.modifiers.new('c', 'CLOTH'); c = cl.settings; c.quality = 6; c.mass = .15; c.tension_stiffness = 12; c.compression_stiffness = 12; c.shear_stiffness = 6; c.bending_stiffness = .06; c.vertex_group_mass = 'pin'; c.shrink_min = -.06; cl.collision_settings.distance_min = .003; cl.collision_settings.use_self_collision = False
    if sim:
        k = man.skin.modifiers.new('col', 'COLLISION'); man.skin.collision.thickness_outer = .003; man.skin.modifiers.move(len(man.skin.modifiers) - 1, 0); sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = sim; cl.point_cache.frame_start = 1; cl.point_cache.frame_end = sim
        for f in range(1, sim + 1): sc.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); man.skin.modifiers.remove(k); o.data = me; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); sc.frame_set(1)
    u = o.modifiers.new('u2', 'SUBSURF'); u.levels = u.render_levels = 1; th = o.modifiers.new('t', 'SOLIDIFY'); th.thickness = .0008; man.shirt = o; return o

def loft(name, rows, mat, th=0, sub=1, closed=False, bev=0):
    bm = bmesh.new(); g = [[bm.verts.new(p) for p in r] for r in rows]; n = len(g[0])
    for p, q in zip(g, g[1:]):
        for i in range(n if closed else n - 1): bm.faces.new((p[i], p[(i + 1) % n], q[(i + 1) % n], q[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.materials.append(mat); at_ = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); at_.data.foreach_set('vector', np.array([v.co[:] for v in me.vertices], np.float32).ravel())
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if th: s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = th; s.offset = 0
    if sub: u = o.modifiers.new('u', 'SUBSURF'); u.levels = u.render_levels = sub
    return o

def tree(*objs, only=None):
    """Rays against what is there now"""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); V, F = [], []
    for o in objs:
        e = o.evaluated_get(dg); me = e.to_mesh(); k = len(V); V += [e.matrix_world @ v.co for v in me.vertices]; 
        rs = None if only is None else [abs(d.vector[0]) < only for d in me.attributes['rest'].data]; F += [[i + k for i in p.vertices] for p in me.polygons if rs is None or all(rs[i] for i in p.vertices)]; e.to_mesh_clear()
    return BVHTree.FromPolygons(V, F)

def tailor(man, open_=.022, vest='#101012'):
    b = man.b; bv = tree(man.skin); white = fabric('collar', '#f5f4f0', .7, sheen=.12, wr=.2); wm = white.m
    # collar: a stand round the neck, folded over into a leaf with two points
    M1 = b.M('neck01'); nk = b.bones['neck01'][0]; nt = b.bones['neck03'][0]; A = M1[:3, :3]; up = nt - nk; up /= np.linalg.norm(up); up = np.array([0, up[1] * .55, 1.]); up /= np.linalg.norm(up); fr = np.array([0, -1., 0]); fr -= up * (fr @ up); fr /= np.linalg.norm(fr); sd = np.array([1., 0, 0]); C = nk + up * .010 + fr * .004; W = lambda p: (M1 @ np.r_[p, 1])[:3]
    def rad(th, h):
        d = fr * math.cos(th) + sd * math.sin(th); o = W(C + up * h); q = A @ d; hit = bv.ray_cast(Vector(o + q * .16), Vector(-q)); return .16 - hit[3] if hit[0] and hit[3] < .13 else .062
    TH = np.linspace(math.radians(9), math.radians(351), 90); rr = np.array([max(rad(t, 0), rad(t, .012)) for t in TH]); rr = np.array([np.mean([rr[(i + k) % 90] for k in range(-6, 7)]) for i in range(90)]); rows = []
    for t, r in zip(TH, rr):
        f = math.cos(t); fg = max(0, f); drop = -.026 * fg ** 1.5; pt = np.exp(-((min(t, 2 * math.pi - t) - math.radians(20)) / .42) ** 2); d = lambda t_: fr * math.cos(t_) + sd * math.sin(t_); sw = math.copysign(1, math.pi - t); leaf = .040 + .020 * pt; prof = []
        for u, z, out in ((0, -.024, .004), (.0, .012, .0042), (.0, .027, .0048), (0, .0305, .0066), (0, .0290, .0088), (.35, .030 - leaf * .35, .0125 + .004 * fg), (.7, .030 - leaf * .7, .0165 + .004 * fg), (1, .030 - leaf, .0190 + .004 * fg)): t2 = t + sw * .10 * u * pt * 1.6; prof.append(W(C + up * (z + drop) + d(t2) * (r + out)))
        rows.append(prof)
    man.collar = loft('collar', rows, wm, .0011, 2)
    # cuffs
    for q in 'LR':
        w, e = b.at(f'wrist.{q}'), b.at(f'lowerarm02.{q}'); a = e - w; a /= np.linalg.norm(a); u = np.cross(a, [0, 0, 1.]); u /= np.linalg.norm(u); v = np.cross(a, u); rows = []
        def rr_(t, h): d = u * math.cos(t) + v * math.sin(t); o_ = w + a * h; hit = bv.ray_cast(Vector(o_ + d * .07), Vector(-d)); return .07 - hit[3] if hit[0] else .03
        T = np.linspace(0, 2 * math.pi, 64, endpoint=False); B = np.array([max(rr_(t, h) for h in (.0, .025, .05)) for t in T]); B = np.array([np.mean([B[(i + k) % 64] for k in range(-7, 8)]) for i in range(64)])
        for h, o_ in ((.006, .0062), (.0035, .0074), (.0055, .0086), (.03, .0098), (.056, .0098), (.0585, .0086), (.056, .0070)): rows.append([w + a * h + (u * math.cos(t) + v * math.sin(t)) * (r + o_) for t, r in zip(T, B)])
        loft('cuff', rows, wm, 0, 2, closed=True)
    # front: placket and buttons
    sh_ = b.bones['upperarm01.L'][0][0]; bs = tree(man.shirt, only=sh_ - .01); S1 = b.M('spine01'); S3 = b.M('spine03'); z0 = nk[2] - .012; bt = N('button'); bt.p.inputs['Base Color'].default_value = (*srgb('#e9e4d8'), 1); bt.p.inputs['Roughness'].default_value = .2; bt.p.inputs['Coat Weight'].default_value = .4; rows = []; pts = []
    for z in np.linspace(z0, z0 - .42, 60):
        row = []
        for x in np.linspace(-.016, .016, 7):
            k = np.clip((z0 - z) / .25, 0, 1); o_ = (S1 @ np.r_[x, -.30, z, 1])[:3] * (1 - k) + (S3 @ np.r_[x, -.30, z, 1])[:3] * k; d = (S1[:3, :3] * (1 - k) + S3[:3, :3] * k) @ np.array([0, 1., 0]); d /= np.linalg.norm(d); h = bs.ray_cast(Vector(o_), Vector(d), .5); row.append(np.array(h[0]) - d * (.0024 if abs(x) < .015 else .0008) if h[0] else (row[-1] if row else (rows[-1][0] if rows else o_ + d * .2)))
        rows.append(row); pts.append((row[3], d))
    R = np.array(rows)
    for _ in range(4): R[1:-1] = (R[1:-1] * 2 + R[:-2] + R[2:]) / 4
    loft('placket', R, wm, .0006, 1)
    for i in (4, 16, 28, 40, 52):
        p, d = R[i][3], pts[i][1]; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=.0054, radius2=.0048, depth=.0022); me = bpy.data.meshes.new('bt'); bm.to_mesh(me); me.materials.append(bt.m); o = bpy.data.objects.new('bt', me); bpy.context.scene.collection.objects.link(o); o.matrix_world = Matrix.Translation(Vector(p - d * .0012)) @ Matrix(np.block([[between(np.array([0, 0, 1.]), -d), np.zeros((3, 1))], [np.zeros((1, 3)), 1]]).tolist()); o.modifiers.new('b', 'BEVEL').width = .0004
    if not vest: return
    pel_ = b.bones['spine05'][0][2] - .05
    # waistcoat: the shirt's own surface, cut along clean lines in the rest pose (no sleeves, open in a V), then set off it
    me = man.shirt.data; sh = b.bones['upperarm01.L'][0]; bm = bmesh.new(); bm.from_mesh(me); rl = bm.verts.layers.float_vector['rest']; pl = bm.verts.layers.float_vector.new('posed'); bm.normal_update()
    for v in bm.verts: v[pl] = v.co + v.normal * .0050; v.co = v[rl]
    def cut(sel, co, no):
        f = [q for q in bm.faces if sel(q.calc_center_median())]; g = {e for q in f for e in q.edges} | {v for q in f for v in q.verts} | set(f); bmesh.ops.bisect_plane(bm, geom=list(g), plane_co=co, plane_no=no, dist=1e-6)
    zt, zb = nk[2] - .004, nk[2] - .315; fr_ = lambda c: c.y < nk[1] - .012; bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    for g in (1, -1): cut(lambda c, g=g: fr_(c) and c.x * g > -.01 and c.z > zb - .03, (0, 0, zb), Vector((g * (zt - zb), 0, -.088)))
    ah = [(sh[0] - .004, nk[2] - .02), (sh[0] - .014, nk[2] - .09), (sh[0] - .008, nk[2] - .15), (sh[0] + .02, nk[2] - .20)]
    arm_ = lambda z: float(np.interp(-z, [-q[1] for q in ah], [q[0] for q in ah]))
    for g in (1, -1):
        for (x0, z0_), (x1, z1_) in zip(ah, ah[1:]): cut(lambda c, g=g, z0_=z0_, z1_=z1_: c.x * g > .08 and z1_ - .012 < c.z < z0_ + .06, (g * x0, 0, z0_), Vector((g * (z0_ - z1_), 0, (x1 - x0))))
    zn = nk[2] + .014; cut(lambda c: c.z > zn - .02, (0, 0, zn), Vector((0, 0, 1)))
    vee = lambda c: abs(c.x) < .088 * (c.z - zb) / (zt - zb)
    dead = [f for f in bm.faces for c in [f.calc_center_median()] if (fr_(c) and c.z > zb and vee(c)) or c.z > zn or abs(c.x) > arm_(c.z) + 1e-4]; bmesh.ops.delete(bm, geom=dead, context='FACES')
    seen, best = set(), []   # only the one big piece
    for f0 in bm.faces:
        if f0 in seen: continue
        st, isl = [f0], []; seen.add(f0)
        while st:
            f = st.pop(); isl.append(f)
            for e in f.edges:
                for q in e.link_faces:
                    if q not in seen: seen.add(q); st.append(q)
        if len(isl) > len(best): best = isl
    keep_ = set(best); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in keep_], context='FACES'); bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if v.is_boundary], dist=.0004)
    for v in bm.verts: v.co = v[pl]
    for _ in range(30):
        new = {}
        for v in bm.verts:
            if v.is_boundary and v[rl].z > b.bones['spine05'][0][2]:
                q = [e.other_vert(v).co for e in v.link_edges if e.is_boundary]
                if len(q) == 2: new[v] = v.co * .4 + (q[0] + q[1]) * .3
        for v, p in new.items(): v.co = p
    mv = bpy.data.meshes.new('vest'); bm.to_mesh(mv); mv.materials.clear(); mv.materials.append(fabric('vest', vest, .82, 2200, .35, .35).m); mv.polygons.foreach_set('use_smooth', [True] * len(mv.polygons)); mv.polygons.foreach_set('material_index', [0] * len(mv.polygons))
    o = bpy.data.objects.new('vest', mv); bpy.context.scene.collection.objects.link(o); q = o.modifiers.new('sm', 'SMOOTH'); q.factor = .5; q.iterations = 6; sw = o.modifiers.new('w', 'SHRINKWRAP'); sw.target = man.shirt; sw.wrap_method = 'NEAREST_SURFACEPOINT'; sw.wrap_mode = 'OUTSIDE'; sw.offset = .0045; q = o.modifiers.new('sm2', 'SMOOTH'); q.iterations = 4; t = o.modifiers.new('s', 'SOLIDIFY'); t.thickness = .0040; t.offset = 1; q = o.modifiers.new('b', 'BEVEL'); q.width = .0012; q.segments = 2; q.limit_method = 'ANGLE'; man.vest = o

def hold(man, side, centre, up, to, elbow, g=GRIP, a=.95):
    """Bring the hand so that the phone's middle is at centre, its long side along up and its screen towards `to`"""
    b = man.b; c_ = np.asarray(centre, float); n = np.asarray(to, float) - c_; n /= np.linalg.norm(n); u = np.asarray(up, float); u -= n * (u @ n); u /= np.linalg.norm(u); x = np.cross(u, n); sg = 1 if side == 'R' else -1; al = u * math.cos(a) + x * math.sin(a) * sg; w = c_ - al * .09
    for _ in range(6): b.reach(side, w, elbow); orient(b, side, al, n); grip(b, side, g); M = held(b, side, g, a); w = w + (c_ - M[:3, 3])
    return M
