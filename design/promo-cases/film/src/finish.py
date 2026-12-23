"""Linear layers -> finished picture: haze by distance on the world alone, the hero laid over it, glare, exposure, Blender's own AgX, grain. After the finishing step of blender-code-film."""
import sys, numpy as np, cv2, OpenEXR


def read(p):
    c = m = a = None
    for part in OpenEXR.File(p).parts:
        for name, ch in part.channels.items():
            full = part.name() + '.' + name; x = np.asarray(ch.pixels, np.float32)
            if 'Combined' in full: c = x[..., :3]; a = x[..., 3] if x.shape[-1] > 3 else a
            elif 'Mist' in full: m = x if x.ndim == 2 else x[..., 0]
    return np.nan_to_num(c, posinf=2000).clip(0, 5000), m, a


def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def glare(c):
    h, w = c.shape[0] // 2, c.shape[1] // 2; k = w / 960 * 1.35; s = cv2.resize(c, (w, h), interpolation=cv2.INTER_AREA); q = np.minimum(s, 40)
    G = lambda x, r: cv2.GaussianBlur(x, (0, 0), r * k)
    o = .014 * G(q, 1.8) + .009 * G(q, 8); d = cv2.resize(q, (w // 8, h // 8), interpolation=cv2.INTER_AREA); o += .011 * cv2.resize(G(d, 7) + G(d, 26), (w, h))
    return c * .97 + cv2.resize(o.astype(np.float32), (c.shape[1], c.shape[0]))


def agx(c, L):
    lut, lo, hi = L['lut'], float(L['lo']), float(L['hi']); n = lut.shape[0]; v = np.clip((np.log2(np.maximum(c, 2. ** lo)) - lo) / (hi - lo) * (n - 1), 0, n - 1.001); i = v.astype(np.int32); f = (v - i).astype(np.float32); out = np.zeros_like(c, np.float32)
    for a in (0, 1):
        for b in (0, 1):
            for g in (0, 1):
                w = (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if g else 1 - f[..., 2]); out += w[..., None] * lut[i[..., 0] + a, i[..., 1] + b, i[..., 2] + g]
    return out


def finish(world, hero, far, lut, ev=0., air=(.016, (1.0, .86, .66)), seed=1, wb=(1, 1, 1)):
    c = read(world)[0]; m = cv2.GaussianBlur(cv2.medianBlur(read(far)[1], 5), (0, 0), 1.5); t = np.exp(-m * 60. * air[0])[..., None]
    c = c * t + np.array(air[1], np.float32) * (1 - t) * air[2]
    if hero: b, _, a = read(hero); c = c * (1 - a[..., None]) + b
    c = glare((c * np.array(wb, np.float32) * 2. ** ev).astype(np.float32)); x = agx(c, lut); g = (x @ np.array([.2627, .678, .0593], np.float32))[..., None]; x = g + (x - g) * 1.08; x = x + .020 * np.sin(2 * np.pi * (np.clip(x, 0, 1) - .5))
    h, w = x.shape[:2]; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); r = np.hypot((xx - w / 2) / w * .8, (yy - h / 2) / h) * 1.7; x = x * (1 - .13 * ss(.5, 1.2, r))[..., None]
    n = cv2.GaussianBlur(np.random.default_rng(seed).normal(size=(h, w, 1)).astype(np.float32), (0, 0), .6); x = x + (n / n.std())[..., None] * (.0018 + .0045 * np.sqrt(np.clip(g, 0, 1)) * (1 - .75 * np.clip(g, 0, 1)))
    return (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)
