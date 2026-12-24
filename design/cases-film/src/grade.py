"""Linear layers -> finished picture. After grade.py of the template: haze by distance, the sun's disc, light shafts, the hero on top, glare, exposure, AgX, grain. LENS may change from frame to frame."""
import os, sys, numpy as np, cv2, OpenEXR
L = np.load(os.environ['BD'] + '/agx.npz')


def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def read(p):
    c = m = a = None
    for part in OpenEXR.File(p).parts:
        for name, ch in part.channels.items():
            full = part.name() + '.' + name; x = np.asarray(ch.pixels, np.float32)
            if 'Combined' in full: c = x[..., :3]; a = x[..., 3] if x.shape[-1] > 3 else a
            elif 'Mist' in full: m = x if x.ndim == 2 else x[..., 0]
    return np.nan_to_num(c, posinf=2000).clip(0, 5000), m, a


def rays(w, h, R, lens):
    k = 2 * lens / 36 * h; y, x = np.mgrid[0:h, 0:w].astype(np.float32); X, Y = x + .5 - w / 2, h / 2 - y - .5; r = np.hypot(X, Y) + 1e-6; s = np.minimum(r / k, 1); c = np.sqrt(np.maximum(1 - s * s, 0)); f, side = 1 - 2 * s * s, 2 * s * c
    return (f[..., None] * R[:, 0] - (side * X / r)[..., None] * R[:, 1] + (side * Y / r)[..., None] * R[:, 2]).astype(np.float32)


def hg(c, g): return (1 - g * g) / (1 + g * g - 2 * g * c) ** 1.5


def haze(c, m, d, eye, air, depth=20000., close=0.):
    dist = m * depth; sky = m > .9995
    if depth < 20000 or close > 0: k = 1. if depth < 20000 else close; dist = dist * (1 - k) + np.minimum(dist, 350.) * k                        # out of focus: depth is an average there, so keep the air thin at the skyline
    z0, dz, H = max(eye[2], 0), d[..., 2], air['h']; q = np.where(np.abs(dz) < 1e-4, 1e-4, dz) * dist / H
    tau = air['b'] * np.exp(-z0 / H) * dist * np.where(np.abs(q) < 1e-3, 1, (1 - np.exp(-np.clip(q, -30, 30))) / np.where(q == 0, 1, q)); soft = ss(.80, 1., m) if depth < 20000 else sky * (1. - close) + ss(.30, 1., m) * close; tau = np.minimum(tau, 8) * (1 - soft) + soft * (air['b'] * np.exp(-z0 / H) * H * 1.5 * np.exp(-np.maximum(dz, 0) * 9)); tr = np.exp(-tau)[..., None].astype(np.float32)
    cs = d @ air['s'].astype(np.float32); lit = np.array(air['amb'], np.float32) + np.array(air['sunc'], np.float32) * (.050 * hg(cs, .72) + .02 * hg(cs, .2))[..., None]; ang = np.arccos(np.clip(cs, -1, 1)); disc = np.where(sky, 1 - ss(np.radians(.27), np.radians(.42), ang), 0)[..., None]
    return c * tr + lit * (1 - tr) + disc * np.array(air['sunc'], np.float32) * air['disc']


def shafts(c, m, d, air, R, lens):
    v = air['s'] @ R
    if v[0] < .12: return c
    h, w = c.shape[:2]; q = 4; hh, ww = h // q, w // q; sky = cv2.resize((m > .9995).astype(np.float32), (ww, hh), interpolation=cv2.INTER_AREA); ang = np.arccos(np.clip(cv2.resize(d, (ww, hh), interpolation=cv2.INTER_AREA) @ air['s'].astype(np.float32), -1, 1)); a = sky * (np.exp(-(ang / .075) ** 2) + .16 * np.exp(-(ang / .24) ** 2))
    r = 2 * lens / 36 * hh * np.sqrt((1 - v[0]) / 2); s = np.hypot(v[1], v[2]) + 1e-9; X, Y = ww / 2 - r * v[1] / s, hh / 2 - r * v[2] / s
    for step in (.012, .05, .19):
        acc = np.zeros_like(a)
        for k in range(8): z = 1 - step * k; acc += cv2.warpAffine(a, np.float32([[z, 0, X * (1 - z)], [0, z, Y * (1 - z)]]), (ww, hh), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP) * .93 ** k
        a = acc / 6.2
    return c + cv2.resize(a, (w, h), interpolation=cv2.INTER_CUBIC).clip(0)[..., None] * np.array(air['sunc'], np.float32) * air['rays'] * float(ss(.12, .5, v[0]))


_psf = {}


def glare(c):
    h, w = c.shape[0] // 2, c.shape[1] // 2; k = h / 960; s = cv2.resize(c, (w, h), interpolation=cv2.INTER_AREA); m = np.minimum(s, 40); G = lambda x, r: cv2.GaussianBlur(x, (0, 0), r * k)
    out = .014 * G(m, 1.8) + .009 * G(m, 8); q = cv2.resize(m, (w // 8, h // 8), interpolation=cv2.INTER_AREA); out += .009 * cv2.resize(G(q, 7) + G(q, 26), (w, h)); hot = np.maximum(s - 14, 0)
    if hot.max() > 0:
        if (h, w) not in _psf:
            y, x = np.mgrid[0:2 * h, 0:2 * w].astype(np.float32); y -= h; x -= w; r2, a = (x * x + y * y) / k ** 2, np.arctan2(y, x); g = np.random.default_rng(8); ray = sum(np.cos(n * a + g.uniform(0, 6.28)) * g.uniform(.4, 1) for n in (9, 14, 23, 37, 58, 91)); _psf[h, w] = np.fft.rfft2(np.fft.ifftshift(.013 / (r2 + 40) * np.exp(.42 * ray * np.clip(np.sqrt(r2) / 18, 0, 1)) * np.exp(-np.sqrt(r2) / 330) / k ** 2))
        for j in range(3): out[..., j] += np.fft.irfft2(np.fft.rfft2(hot[..., j], (2 * h, 2 * w)) * _psf[h, w], (2 * h, 2 * w))[:h, :w].clip(0)
    return c * .97 + cv2.resize(out.astype(np.float32), (c.shape[1], c.shape[0]), interpolation=cv2.INTER_LINEAR)


def agx(c):
    lut, lo, hi = L['lut'], float(L['lo']), float(L['hi']); n = lut.shape[0]; v = np.clip((np.log2(np.maximum(c, 2. ** lo)) - lo) / (hi - lo) * (n - 1), 0, n - 1.001); i = v.astype(np.int32); f = (v - i).astype(np.float32); out = np.zeros_like(c, np.float32)
    for a in (0, 1):
        for b in (0, 1):
            for g in (0, 1): w = (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if g else 1 - f[..., 2]); out += w[..., None] * lut[i[..., 0] + a, i[..., 1] + b, i[..., 2] + g]
    return out


_fbm = []
CLOUD = [(405, (.955, .945, .93)), (425, (.955, .945, .93)), (752, (.90, .82, .75)), (770, (.145, .18, .30)), (1112, (.15, .18, .30)), (1132, (.97, .90, .82))]


def vapour(i, w, h):
    """The cloud she flies through: layers of soft noise that grow as they come nearer. Density 0..1 and light."""
    if not _fbm:
        g = np.random.default_rng(4); n = 512; f = np.hypot(*np.meshgrid(np.fft.fftfreq(n), np.fft.rfftfreq(n), indexing='ij')) + 1e-6; a = np.fft.irfft2(np.fft.rfft2(g.normal(size=(n, n))) * f ** -1.75 * (f > .003), (n, n)); a = (a - a.mean()) / a.std(); _fbm.append(np.pad(a, 1, mode='wrap').astype(np.float32))
    hh, ww = h // 4, w // 4; y, x = np.mgrid[0:hh, 0:ww].astype(np.float32); X, Y = (x - ww / 2) / hh, (y - hh * .42) / hh; d = np.zeros((hh, ww), np.float32); s = 0.
    for k in range(5):
        p = (k / 5 + i * .031) % 1.; z = np.exp(-1.9 * p); m = np.sin(np.pi * p) ** 2; d += m * cv2.remap(_fbm[0], ((X * z * 250 + 97 * k + 41 * np.floor(k / 5 + i * .031)) % 512).astype(np.float32), ((Y * z * 250 + 61 * k) % 512).astype(np.float32), cv2.INTER_LINEAR); s += m * m
    d = d / np.sqrt(s); return cv2.resize(cv2.GaussianBlur(d, (0, 0), 1.2 * hh / 320), (w, h), interpolation=cv2.INTER_CUBIC)


def cloud(x, i, fog):
    """Laid over the finished colours, so the white is the same on both sides of the change."""
    h, w = x.shape[:2]; n = vapour(i, w, h); a = np.clip(1 - np.exp(-np.maximum(fog * 5.2 + n * 1.25 * min(1., fog * 2.2) * (1 - fog) - .55 * (1 - fog), 0) * (1 + 2 * fog)), 0, 1); a = a + (1 - a) * float(ss(.90, .998, fog)); c = np.array([np.interp(i, [k[0] for k in CLOUD], [k[1][j] for k in CLOUD]) for j in range(3)], np.float32); y = np.linspace(1.03, .93, h, dtype=np.float32)[:, None]
    return x * (1 - a[..., None]) + a[..., None] * c * ((1 + .06 * n) * y)[..., None]


def inside(i, w, h): x = cloud(np.zeros((h, w, 3), np.float32), i, 1.); n = np.random.default_rng(i).normal(size=(h, w, 1)); return (np.clip(x + n * .003, 0, 1) * 255 + .5).astype(np.uint8)[..., ::-1]


def finish(wp, bp, eye, R, lens, air, ev, seed=1, depth=20000., close=0., fog=0., cap=None):
    c, m, _ = read(wp); h, w = c.shape[:2]
    if close > 0: k = float(close) * h * .006; m = cv2.GaussianBlur(cv2.medianBlur(m, 5), (0, 0), max(k, .3))                  # distance is as soft as the picture there, and it is not denoised
    d = rays(w, h, R, lens); c = shafts(haze(c, m, d, eye, air, depth, close), m, d, air, R, lens)
    if bp:
        b, _, a = read(bp)
        if cap: b = b * np.minimum(1, cap / np.maximum(b.max(2, keepdims=True) * 2. ** ev, 1e-6))                                     # the sun in a bottle is a few lucky samples: without a ceiling its star jumps from frame to frame
        if a.shape != c.shape[:2]: h, w = a.shape; c = cv2.resize(c, (w, h), interpolation=cv2.INTER_CUBIC).clip(0)
        c = c * (1 - a[..., None]) + b
    x = agx(glare((c * 2. ** ev).astype(np.float32)).astype(np.float32)); g = (x @ np.array([.2627, .678, .0593], np.float32))[..., None]; x = g + (x - g) * 1.08; x = x + .020 * np.sin(2 * np.pi * (np.clip(x, 0, 1) - .5))
    if fog > 0: x = cloud(x, seed, fog)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); r = np.hypot((xx - w / 2) / w * .8, (yy - h / 2) / h) * 1.7; x = x * (1 - .13 * ss(.5, 1.2, r))[..., None]; n = cv2.GaussianBlur(np.random.default_rng(seed).normal(size=(h, w, 1)).astype(np.float32), (0, 0), .6)
    return (np.clip(x + (n / n.std())[..., None] * (.0018 + .0045 * np.sqrt(np.clip(g, 0, 1)) * (1 - .75 * np.clip(g, 0, 1))), 0, 1) * 255 + .5).astype(np.uint8)[..., ::-1]
