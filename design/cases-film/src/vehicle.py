"""A small family car, seen from close by. One smooth skin; windows, lamps, arches and seams are drawn from fields kept on its points, so their edges stay sharp."""
from lib import *
from scipy.interpolate import PchipInterpolator as PC
SHAPE = dict(
    hatch=dict(x=[-2.08, -2.03, -1.93, -1.56, -1.20, -.45, .15, .48, 1.16, 1.62, 1.95, 2.08], z=[.70, .93, 1.05, 1.40, 1.46, 1.49, 1.45, 1.36, .985, .89, .75, .56], belt=.92, w=.875, ws=(.42, 1.18), rw=(-1.93, -1.50), sg=(-1.52, .98), pil=(-.20, -1.06), wh=(-1.30, 1.28), r=.315),
    van=dict(x=[-2.30, -2.27, -2.20, -1.98, -1.60, -.45, .45, .80, 1.55, 1.95, 2.18, 2.30], z=[.80, 1.02, 1.20, 1.62, 1.70, 1.74, 1.68, 1.58, 1.10, .98, .82, .60], belt=1.02, w=.925, ws=(.74, 1.58), rw=(-2.22, -1.92), sg=(-1.95, 1.34), pil=(.02, -1.02), wh=(-1.40, 1.45), r=.33))


def skin(sh):
    x0, x1 = sh['x'][0], sh['x'][-1]; u = np.linspace(-1, 1, 190); x = (x0 + x1) / 2 + (x1 - x0) / 2 * np.sin(u * np.pi / 2) ** 1; zt = PC(sh['x'], sh['z'])(x); L = (x1 - x0) / 2
    w = sh['w'] * np.clip(1 - (np.abs(x) / (L + .035)) ** 6.5, 0, 1) ** .30; zb = sh['belt'] + .035 * np.clip(-x, -1, 2); z0 = .20 + .16 * ss(L - .45, L, np.abs(x)); lip = .055 + .03 * ss(.9, 1.4, zt)
    ze = zt - lip; ns, nt = 34, 22; a = np.linspace(0, 1, ns); z = z0[:, None] + (ze - z0)[:, None] * a
    def side(z): 
        b = .985 - .13 * ((z - .60) / .42) ** 2; b = b - .014 * ss(.02, -.02, z - zb[:, None] + .10); up = .957 - .43 * (z - zb[:, None]); k = ss(-.03, .03, z - zb[:, None]); return w[:, None] * (np.minimum(b, .985) * (1 - k) + up * k)
    y = side(z); s = np.linspace(1, 0, nt)[1:]; ye = y[:, -1:]; Y = np.concatenate([y, ye * s], 1); Z = np.concatenate([z, zt[:, None] - lip[:, None] * s[None] ** 3.2], 1); m = Y.shape[1]
    Yf = np.concatenate([Y, -Y[:, ::-1][:, 1:]], 1); Zf = np.concatenate([Z, Z[:, ::-1][:, 1:]], 1); X = np.repeat(x[:, None], Yf.shape[1], 1)
    ay = np.abs(Yf); ztf, zbf, yef = zt[:, None], zb[:, None], np.maximum(ye, .01)
    # fields: positive inside
    front = np.minimum.reduce([X - sh['ws'][0], sh['ws'][1] - .10 * (ay / .7) ** 2 - X, (yef * .90 - ay)]); back = np.minimum.reduce([X - sh['rw'][0] - .05, sh['rw'][1] - X, (yef * .86 - ay)]); top = Zf > ztf - lip[:, None] * .97
    a0, a1 = sh['sg']; sl = np.minimum.reduce([Zf - zbf - .035, ztf - .105 - Zf, (X - a0 - .55 * np.clip(Zf - zbf, 0, 1)) * .8, (a1 - 1.35 * np.clip(Zf - zbf, 0, 1) - X) * .55]); p1 = np.minimum(np.abs(X - sh['pil'][0]) - .045, np.abs(X - sh['pil'][1]) - .035); sl = np.minimum(sl, p1)
    glass = np.where(top, np.maximum(front, back), sl); xl = x1 - .50; hz = np.interp(X, sh['x'], sh['z'])
    head = np.minimum.reduce([X - x1 + .42 - .25 * (.80 - Zf), ay - .47, Zf - .60 - .10 * (sh['belt'] - .90), hz - .055 - Zf]); tail = np.minimum.reduce([x0 + .20 - X, ay - .56, Zf - .74, sh['belt'] + .13 - Zf]); grille = np.minimum.reduce([X - x1 + .12, .50 - ay, Zf - .30, .47 - Zf]); arch = np.minimum(np.maximum(*[sh['r'] + .055 - np.hypot(X - q, Zf - sh['r']) for q in sh['wh']]), ay - .45)
    at = dict(glass=glass, head=head, tail=tail, grille=grille, arch=arch); V = np.stack([X, Yf, Zf], -1); n, k = X.shape; F = grid_faces(n, k); cap = [(0, F[-1].max() + 1), (n - 1, F[-1].max() + 2)]; vv = np.concatenate([V.reshape(-1, 3), V[0].mean(0)[None], V[-1].mean(0)[None]]); tri = []
    for e, c in cap: i = e * k + np.arange(k); j = np.roll(i, -1); tri.append(np.stack([i, j, np.full(k, c)], 1) if e else np.stack([j, i, np.full(k, c)], 1))
    return vv, [F, np.concatenate(tri)], {q: np.r_[a.ravel(), a[0].mean(), a[-1].mean()] for q, a in at.items()}


def paint(name, col, sh, on):
    m, t = material(name)
    if t:
        x, y, z = t.xyz(t.local); ay = t.m('ABSOLUTE', y); G = {q: t.attr(q) for q in ('glass', 'head', 'tail', 'grille', 'arch')}; dirt = t.m('MULTIPLY', t.rng(z, .75, .22), t.rng(t.noise(t.local, 6, 5, .7), .35, .7)); seam = None
        for q in (sh['sg'][1] - .10, sh['pil'][0], sh['pil'][1] - .02): e = t.rng(t.m('ABSOLUTE', t.m('SUBTRACT', x, q)), .0065, .0035); seam = e if seam is None else t.m('MAXIMUM', seam, e)
        seam = t.m('MULTIPLY', seam, t.m('MULTIPLY', t.m('GREATER_THAN', z, .34), t.m('GREATER_THAN', ay, .6))); hood = t.m('MULTIPLY', t.rng(t.m('ABSOLUTE', t.m('SUBTRACT', ay, .66)), .006, .003), t.m('GREATER_THAN', x, sh['ws'][1] + .02)); seam = t.m('MAXIMUM', seam, t.m('MULTIPLY', hood, t.m('GREATER_THAN', z, .72)))
        c = t.mix(t.m('MULTIPLY', dirt, .55), col, (.20, .17, .13)); c = t.mix(t.rng(z, .315, .305), c, (.02, .02, .021)); c = t.mix(seam, c, (.004, .004, .004)); body = t.principled(c, t.m('MULTIPLY_ADD', dirt, .3, .30), None, Coat_Weight=1., Coat_Roughness=.05, Metallic=0.)
        gl = t.principled((.006, .008, .009), .03, None, Specular_IOR_Level=.75); black = t.principled((.008, .008, .009), .35, None)
        mix = lambda k, a, b: t.n('ShaderNodeMixShader', {0: k, 1: a, 2: b}); o = mix(t.rng(G['glass'], -.022, -.019), body, black); o = mix(t.rng(G['glass'], 0, .003), o, gl)
        lines = t.m('MULTIPLY_ADD', t.m('SINE', t.m('MULTIPLY', y, 190.)), .5, .5); hl = t.principled(t.mix(lines, (.30, .31, .32), (.75, .76, .78)), .12, None, Coat_Weight=1., Emission_Color=(1., .90, .74, 1), Emission_Strength=t.m('MULTIPLY', t.rng(t.m('ABSOLUTE', t.m('SUBTRACT', ay, .60)), .075, .055), 14. * on)); o = mix(t.rng(G['head'], -.012, -.009), o, black); o = mix(t.rng(G['head'], 0, .003), o, hl)
        tl = t.principled(t.mix(lines, (.16, .004, .004), (.34, .010, .008)), .10, None, Coat_Weight=1., Emission_Color=(1., .03, .015, 1), Emission_Strength=.05 + 2.2 * on); o = mix(t.rng(G['tail'], 0, .003), o, tl); o = mix(t.rng(G['grille'], 0, .003), o, black)
        t.out(mix(t.m('GREATER_THAN', G['arch'], 0.), o, t.n('ShaderNodeBsdfTransparent')))
    return m


def wheel(B, cx, r, sd, y):
    a = np.arange(36) / 36 * 2 * np.pi; ring = lambda rr, yy: np.stack([cx + rr * np.cos(a), 0 * a + sd * yy, r + rr * np.sin(a)], 1)
    P = [(r * .70, y - .20), (r * .97, y - .19), (r, y - .16), (r, y - .03), (r * .96, y - .004), (r * .84, y), (r * .70, y - .006), (r * .685, y - .02), (r * .66, y - .07)]
    f = grid_faces(len(P), 36, True); B.add(np.concatenate([ring(*p) for p in P[:7]]), grid_faces(7, 36, True), 0); B.add(np.concatenate([ring(*p) for p in P[6:]]), grid_faces(3, 36, True), 1); B.add(np.concatenate([ring(r * .66, y - .10), ring(.001, y - .10)]), grid_faces(2, 36, True), 2); B.add(np.concatenate([ring(.055, y - .10), ring(.055, y - .015), ring(.001, y - .010)]), grid_faces(3, 36, True), 1)
    for k in range(5):
        b = k * 1.2566 + .3; e, n = np.array([np.cos(b), 0, np.sin(b)]), np.array([-np.sin(b), 0, np.cos(b)]); c = np.array([cx, 0, r]); q = [c + e * rr + n * s * ww + [0, sd * yy, 0] for rr, ww, yy in ((.04, .030, y - .022), (r * .69, .019, y - .030)) for s in (-1, 1)]; q = np.array([q[0], q[1], q[3], q[2]]); B.add(np.concatenate([q, q - [0, sd * .035, 0]]), Build.BOX, 1)


COL = [(.70, .70, .69), (.34, .35, .36), (.045, .048, .055), (.74, .74, .73), (.055, .085, .16), (.23, .020, .018), (.12, .125, .13), (.50, .47, .41)]


def car(kind, col, on=0):
    """The skin and the loose parts as one mesh, facing +x."""
    sh = SHAPE[kind]; v, f, at = skin(sh); body = mesh(f'{kind}{col}{on}s', v, f, [paint(f'{kind}{col}{on}', COL[col], sh, on)], at, smooth=True)
    B = Build(); w, x1, x0 = sh['w'], sh['x'][-1], sh['x'][0]
    for sd in (-1, 1):
        for q in sh['wh']: wheel(B, q, sh['r'], sd, w * .965)
        m = sh['sg'][1] - .16; th, ph = np.meshgrid(np.linspace(.01, 3.13, 14), np.arange(18) / 18 * 2 * np.pi, indexing='ij'); q = lambda u: np.sign(u) * np.abs(u) ** .7
        B.add(np.stack([m + .065 * q(np.sin(th) * np.cos(ph)), sd * (w + .095 + .10 * q(np.cos(th))), sh['belt'] + .085 + .065 * q(np.sin(th) * np.sin(ph))], -1).reshape(-1, 3), grid_faces(14, 18, True), 5); B.box((m - .03, min(sd * w * .9, sd * (w + .02)), sh['belt'] + .01), (m + .03, max(sd * w * .9, sd * (w + .02)), sh['belt'] + .045), 4)
        for q in (sh['pil'][0] - .16, sh['pil'][1] - .08): B.box((q - .09, min(sd * w * .96, sd * w * 1.0), sh['belt'] - .10), (q + .09, max(sd * w * .96, sd * w * 1.0), sh['belt'] - .075), 4)
    B.box((x0 + .30, -w * .80, .19), (x1 - .30, w * .80, .62), 2); B.box((x1 - .012, -.25, .36), (x1 + .012, .25, .46), 3); B.box((x0 - .014, -.25, .60), (x0 + .012, .25, .70), 3)
    rest = B.mesh(f'{kind}{col}{on}p', [plain('tyre2', (.018, .018, .019), .85), plain('alloy', (.42, .43, .44), .28, .05, 2, Metallic=1.), plain('underbody', (.004, .004, .004), .9), plain('yellowplate', (.72, .46, .03), .5), plain('carplastic', (.016, .016, .017), .45), plain(f'mirror{col}', COL[col], .3, .03, 1, Coat_Weight=1.)], True)
    return body, rest
