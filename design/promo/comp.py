"""
Puts the film together, 1080x1920 at 30 fps: the rendered 3D frames (the ones between two rendered frames are
made from both by optical flow), the recorded app laid on the phone's screen, the titles and the grade.
  PROMO_WORK=<work> python comp.py out.mp4          the film (4 processes, then ffmpeg)
  PROMO_WORK=<work> python comp.py --still 0,120 out.jpg   a contact sheet of single frames
"""
import glob, json, os, subprocess, sys
from functools import lru_cache
from multiprocessing import Pool
import cv2
import numpy as np
cv2.setNumThreads(1)
WORK = os.environ['PROMO_WORK']; W, H = 1080, 1920; TOTAL = 1350
def ease(x): x = np.clip(x, 0, 1); return float(x * x * (3 - 2 * x))
def out(x): return 1 - (1 - float(np.clip(x, 0, 1))) ** 3

# name, first frame, last + 1, render frame of f, app frame of f, how dark the top is behind the title
SHOTS = [
    ('s1', 0, 150, lambda f: f, None, .42),
    ('s2', 150, 300, lambda f: f, lambda f: f, .45),
    ('s3', 300, 450, lambda f: f, lambda f: f, .50),
    ('s4', 450, 600, lambda f: f, lambda f: f, .44),
    ('s5a', 600, 675, lambda f: f, lambda f: f, .44), ('s5b', 675, 750, lambda f: f, lambda f: f, .44),
    ('s5c', 750, 825, lambda f: f, lambda f: f, .44), ('s5d', 825, 900, lambda f: f, lambda f: f, .45),
    ('s6', 900, 1012, lambda f: f * 119 / 111, None, .55),
    ('s7', 1012, 1200, lambda f: f * 209 / 187, lambda f: f * 209 / 187, .40),
    ('s8', 1200, 1350, lambda f: min(120, f * 120 / 149), None, 0),
]
# title, first frame, last frame, y of its box's top
A, B_ = 128, 262
TITLES = [
    ('a1', -20, 146, 120), ('a2', 58, 146, 292),
    ('b1', 158, 294, A), ('b2', 176, 294, B_ - 8), 
    ('c1', 308, 444, A), ('c2', 322, 444, B_),
    ('d1', 454, 520, A), ('d2', 466, 520, B_), ('e1', 526, 596, A), ('e2', 536, 596, B_),
    ('f1', 602, 672, A), ('f2', 612, 672, B_), ('g1', 677, 747, A), ('g2', 687, 747, B_ - 8),
    ('h1', 752, 822, A), ('h2', 774, 822, B_), ('i1', 827, 897, A), ('i2', 837, 897, B_ - 8),
    ('j1', 904, 1008, 110), ('j2', 910, 1008, 322), ('j3', 940, 1008, 420),
    ('k1', 1018, 1076, A), ('k2', 1028, 1076, B_), ('l1', 1118, 1196, 110), ('l2', 1134, 1196, 300),
    ('m1', 1208, 1400, 1020), ('m2', 1222, 1400, 1210), ('m3', 1230, 1400, 1300), ('m4', 1244, 1400, 1440),
]


@lru_cache(8)
def plate(shot, k): return cv2.imread(f'{WORK}/r/{shot}/{k:04d}.png').astype(np.float32) / 255
@lru_cache(4)
def keys(shot): return sorted(int(os.path.basename(p)[:4]) for p in glob.glob(f'{WORK}/r/{shot}/[0-9]*.png'))
@lru_cache(12)
def corners(shot): return {int(k): np.array(v[:4]) for k, v in json.load(open(f'{WORK}/r/{shot}/corners.json')).items()}
@lru_cache(12)
def cocs(shot): return {int(k): [v[4][0], v[4][1], v[5][0]] for k, v in json.load(open(f'{WORK}/r/{shot}/corners.json')).items()}
def flow(a, b):
    g = [cv2.cvtColor((np.sqrt(x) * 255).astype(np.uint8), cv2.COLOR_BGR2GRAY) for x in (a, b)]
    d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); d.setFinestScale(1)
    return cv2.GaussianBlur(d.calc(g[0], g[1], None), (0, 0), 3)
@lru_cache(2)
def flows(shot, a, b):
    r = [flow(plate(shot, a), plate(shot, b)), flow(plate(shot, b), plate(shot, a))]
    if shot == 's1' and b - a > 1: r = [stiff(f, plate(shot, x), plate(shot, y), x) for f, x, y in zip(r, (a, b), (b, a))]
    return r


def stiff(f, A_, B, t):
    """The tear-off calendar is flat, and its paper blank: optical flow gets lost there, so the whole block is moved as one plane"""
    h, w = f.shape[:2]; u = t / 150; k = w / 720
    x0, y0, x1, y1 = [int(v * k) for v in (190 - 28 * u, 448 - 37 * u, 532 + 23 * u, 946 + 41 * u)]
    g = [cv2.GaussianBlur(cv2.cvtColor(np.uint8(X * 255), cv2.COLOR_BGR2GRAY), (0, 0), 1) for X in (A_, B)]
    m = np.zeros((h, w), np.uint8); m[y0:y1, x0:x1] = 255
    P = cv2.goodFeaturesToTrack(g[0], 400, .01, 5, mask=m); Q, ok, _ = cv2.calcOpticalFlowPyrLK(g[0], g[1], P, None, winSize=(31, 31), maxLevel=3)
    M, _ = cv2.findHomography(P[ok[:, 0] == 1], Q[ok[:, 0] == 1], cv2.RANSAC, .6)
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); G = np.dstack([gx, gy])
    F = cv2.perspectiveTransform(G.reshape(-1, 1, 2), M).reshape(h, w, 2).astype(np.float32) - G
    a = cv2.GaussianBlur(m, (0, 0), 3).astype(np.float32)[..., None] / 255
    return f * (1 - a) + F * a


def quad(shot, t):
    C = corners(shot); K = sorted(C); a = max([k for k in K if k <= t + 1e-6], default=K[0]); b = min([k for k in K if k >= t - 1e-6], default=K[-1])
    u = 0 if a == b else (t - a) / (b - a)
    if a != b and len(K) > 3:   # a smooth curve through the rendered frames
        i = K.index(a); p0, p3 = C[K[max(0, i - 1)]], C[K[min(len(K) - 1, i + 2)]]; p1, p2 = C[a], C[b]
        q = .5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3)
    else: q = C[a] * (1 - u) + C[b] * u
    return q * [W, H]


HAS_PHONE = ('s2', 's3', 's4', 's5a', 's5b', 's5c', 's5d', 's7')
def body(shot, t, w, h, grow):
    """Where the phone (screen, bezel and frame) is, as a soft mask"""
    P = quad(shot, t) / [W, H] * [w, h]; m = np.zeros((h * 2, w * 2), np.uint8); c0 = P.mean(0)
    ex, ey = (P[1] - P[0]) / .070, (P[3] - P[0]) / .1515; g = grow
    pts = []
    for (k, sx, sy) in ((0, -1, -1), (1, 1, -1), (2, 1, 1), (3, -1, 1)):
        cx = P[k] + ex * (g - .0115) * sx + ey * (g - .0115) * sy
        for i in range(9):
            th = np.pi / 2 * i / 8; u, v = (np.cos(th), np.sin(th)) if sx * sy > 0 else (np.sin(th), np.cos(th))
            pts.append(cx + .0115 * (ex * sx * u + ey * sy * v))
    cv2.fillPoly(m, [np.int32(np.round(np.array(pts) * 2 * 16))], 255, cv2.LINE_AA, 4)
    return cv2.GaussianBlur(cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA), (0, 0), .8).astype(np.float32)[..., None] / 255


@lru_cache(3)
def bgflow(shot, a, b):
    """The flow of what is behind the phone: measured outside it and carried on, smoothly, under it"""
    r = []
    for x, y in ((a, b), (b, a)):
        A_ = plate(shot, x); h, w = A_.shape[:2]; f = flows(shot, min(x, y), max(x, y))[0 if x < y else 1]
        k = 1 - np.maximum(body(shot, x, w, h, .012), body(shot, y, w, h, .012)); k = (k > .5).astype(np.float32)
        s4 = (w // 4, h // 4); kf = cv2.resize(f * k, s4, interpolation=cv2.INTER_AREA); kk = cv2.resize(k, s4, interpolation=cv2.INTER_AREA)[..., None]
        num = 0; den = 0
        for sg, wt in ((3, 1.), (14, .02), (60, .0004)): num = num + wt * cv2.GaussianBlur(kf, (0, 0), sg); den = den + wt * cv2.GaussianBlur(kk, (0, 0), sg)[..., None]
        fill = cv2.resize(num / np.maximum(den, 1e-6), (w, h)); r.append(f * k + fill * (1 - k))
    return r


def background(shot, t):
    K = keys(shot); a = max([k for k in K if k <= t + 1e-6], default=K[0]); b = min([k for k in K if k >= t - 1e-6], default=K[-1])
    if a == b: return plate(shot, a)
    u = (t - a) / (b - a); A_, B = plate(shot, a), plate(shot, b); h, w = A_.shape[:2]; ph = shot in HAS_PHONE
    fa, fb = bgflow(shot, a, b) if ph else flows(shot, a, b)
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    def back(x, f, k): return cv2.remap(x, gx - k * f[..., 0], gy - k * f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    wa, wb = back(A_, fa, u), back(B, fb, 1 - u)
    if not ph: return wa * (1 - u) + wb * u
    # behind the phone: what one frame hides, the other shows
    va, vb = (1 - back(np.repeat(body(shot, k, w, h, .0075), 3, 2), f, q)[..., :1] for k, f, q in ((a, fa, u), (b, fb, 1 - u)))
    va, vb = va ** 3 * (1 - u) + 1e-4 * (1 - u), vb ** 3 * u + 1e-4 * u; bg = (wa * va + wb * vb) / (va + vb)
    # the phone itself: a flat thing in perspective, so it is moved exactly
    sc = np.float32([w / W, h / H]); Q = np.float32(quad(shot, t) * sc); face = 0
    for k, X, q in ((a, A_, 1 - u), (b, B, u)): face = face + q * cv2.warpPerspective(X, cv2.getPerspectiveTransform(np.float32(quad(shot, k) * sc), Q), (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    m = body(shot, t, w, h, .0030); return bg * (1 - m) + face * m


UW, UH = 975, 2110
SS = 2
@lru_cache(1)
def screen_mask():
    r = int(.0092 / .07 * UW); m = np.zeros((UH, UW), np.uint8)
    cv2.rectangle(m, (r, 0), (UW - r, UH), 255, -1); cv2.rectangle(m, (0, r), (UW, UH - r), 255, -1)
    for x in (r, UW - r - 1):
        for y in (r, UH - r - 1): cv2.circle(m, (x, y), r, 255, -1, cv2.LINE_AA)
    return cv2.GaussianBlur(m, (0, 0), .8).astype(np.float32) / 255


def app(shot, i):
    n = len(glob.glob(f'{WORK}/ui/{shot}/*.jpg')); i = int(np.clip(round(i), 0, n - 1))
    return cv2.imread(f'{WORK}/ui/{shot}/{i:04d}.jpg').astype(np.float32) / 255


@lru_cache(64)
def title(n): return cv2.imread(f'{WORK}/txt/{n}.png', cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
def lay(img, im, x, y, a=1., s=1.):
    """im: BGRA; x, y the top left, sub-pixel"""
    M = np.float32([[s, 0, x], [0, s, y]]); y0, y1 = max(0, int(y) - 2), min(H, int(y + im.shape[0] * s) + 3)
    if y1 <= y0 or a <= 0: return
    M[1, 2] -= y0; pm = im.copy(); pm[..., :3] *= pm[..., 3:]
    q = cv2.warpAffine(pm, M, (W, y1 - y0), flags=cv2.INTER_LINEAR) * a
    img[y0:y1] = img[y0:y1] * (1 - q[..., 3:]) + q[..., :3]


yy = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]; xx = np.linspace(-1, 1, W, dtype=np.float32)[None, :, None]
VIG = 1 - .20 * np.clip((xx ** 2 * .55 + (yy * 2 - 1) ** 2 * .6) - .25, 0, 1)
TOP = np.clip(1 - yy / .36, 0, 1) ** .75


def frame(n):
    shot, a, b, tr, ta, dark = next(s for s in SHOTS if s[1] <= n < s[2]); f = n - a; t = tr(f)
    bg = background(shot, t); img = cv2.resize(bg, (W, H), interpolation=cv2.INTER_CUBIC).clip(0, 1)
    img = np.clip(img + .35 * (img - cv2.GaussianBlur(img, (0, 0), 1.6)), 0, 1)
    if ta:
        q = quad(shot, t); m = screen_mask(); off = 1.
        if shot == 's7': off = 1 - ease((t - 66) / 14)
        if off > 0:
            P = cv2.getPerspectiveTransform(np.float32([[0, 0], [UW, 0], [UW, UH], [0, UH]]), np.float32(q))
            r = np.linalg.norm(q[1] - q[0]) / UW; ui = app(shot, ta(f)) ** 2.2
            dim = {'s2': .84, 's7': .80, 's5d': .84}.get(shot, .88)     # the phone dims in a dim room
            if shot == 's3': dim = .84 - .32 * ease((f - 8) / 20) + .36 * ease((f - 100) / 30)
            ui = (ui * .975 + .004) * dim * np.float32([.965, .99, 1.0])   # a real panel: no pure black, a little warm
            # the lens: the app is as soft as the phone round it, more towards the top and the foot
            C = cocs(shot); kk = min(C, key=lambda k: abs(k - t)); base = max(.55, .40 / r)
            sg = [np.hypot(base, c * H / r * .27) for c in C[kk]]; lv = sorted({round(x, 2) for x in sg})
            B = {x: cv2.GaussianBlur(ui, (0, 0), x) for x in lv}; v = np.linspace(0, 1, UH, dtype=np.float32)[:, None, None]
            a0, a1, a2 = (B[round(x, 2)] for x in sg); up = np.clip(1 - v * 2, 0, 1) ** 1.5; dn = np.clip(v * 2 - 1, 0, 1) ** 1.5
            ui = a1 * (1 - up - dn) + a0 * up + a2 * dn
            u4 = np.dstack([ui, np.ones(m.shape, np.float32)]) * m[..., None]
            w4 = cv2.warpPerspective(u4, P, (W, H), flags=cv2.INTER_AREA if r < .6 else cv2.INTER_LINEAR)
            light = w4[..., :3] * off
            gx_ = cv2.resize(light, (W // 6, H // 6), interpolation=cv2.INTER_AREA); halo = cv2.resize(cv2.GaussianBlur(gx_, (0, 0), 5) * .020 + cv2.GaussianBlur(gx_, (0, 0), 22) * .022, (W, H))
            lin = img ** 2.2 + light + halo        # light adds to light: the reflections on the glass stay over the app
            img = np.where(lin > .75, .75 + .25 * np.tanh((lin - .75) / .25), lin) ** (1 / 2.2)
    if shot.startswith('s5'):   # settling after the cut
        z = 1.0 + .05 * (1 - out(f / 12)); M = np.float32([[z, 0, W / 2 * (1 - z)], [0, z, H * .55 * (1 - z)]]); img = cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    # bloom, then the grade
    small = cv2.resize(img, (W // 4, H // 4), interpolation=cv2.INTER_AREA); hi = np.clip(small - .80, 0, 1) * (2.4 if shot in ('s7', 's1', 's6') else 1.0)
    gl = cv2.GaussianBlur(hi, (0, 0), 7) + .7 * cv2.GaussianBlur(hi, (0, 0), 28); gl = cv2.resize(gl, (W, H)) * np.float32([.62, .85, 1.0]); img = 1 - (1 - img) * (1 - np.clip(gl * .55, 0, 1))
    if shot != 's8':
        img = img * VIG
        img = img * (1 - dark * TOP * (1 if n > 12 or True else 0)) + np.float32([.10, .06, .05]) * dark * TOP * .35
    for name, t0, t1, y in TITLES:
        t1 -= 3
        if not t0 <= n < t1 + 6: continue
        i = out((n - t0) / 13); o = ease((n - t1) / 5); src = name
        if name == 'j1': src = f'j1-{int(np.clip((n - t0) / 32 * 30, 0, 30))}'
        im = title(src)
        lay(img, im, 0, y + 46 * (1 - i) - 14 * o, i * (1 - o))
    if shot == 's8': img = img * ease((f + 3) / 9) if f < 9 else img
    if shot == 's7' and f > 180: img = img * (1 - ease((f - 180) / 8))
    img = img + np.random.default_rng(n).normal(0, .0032, (H, W, 1)).astype(np.float32)
    return (img.clip(0, 1) * 255 + .5).astype(np.uint8)


def job(r):
    p = f'{WORK}/part{r[0]:04d}.mp4'
    ff = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', '30', '-i', '-', '-c:v', 'libx264', '-threads', '1', '-preset', 'ultrafast', '-qp', '8', '-pix_fmt', 'yuv444p', p], stdin=subprocess.PIPE)
    for n in range(*r): ff.stdin.write(frame(n).tobytes())
    ff.stdin.close(); ff.wait(); return p


if __name__ == '__main__':
    if sys.argv[1] == '--still':
        fs = [int(x) for x in sys.argv[2].split(',')]; k = float(sys.argv[4]) if len(sys.argv) > 4 else .3
        cv2.imwrite(sys.argv[3], np.hstack([cv2.resize(frame(n), None, fx=k, fy=k, interpolation=cv2.INTER_AREA) for n in fs])); sys.exit()
    step = 45
    with Pool(4) as p: parts = p.map(job, [(i, min(TOTAL, i + step)) for i in range(0, TOTAL, step)], chunksize=1)
    open(f'{WORK}/parts.txt', 'w').write(''.join(f"file '{x}'\n" for x in parts))
    vf = 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p'
    subprocess.check_call(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', f'{WORK}/parts.txt', '-i', f'{WORK}/sound.wav', '-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', '20.5', '-maxrate', '5M', '-bufsize', '10M', '-profile:v', 'high', '-level', '4.1',
                           '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-af', 'alimiter=limit=0.84:level=disabled', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-t', '45', '-movflags', '+faststart', sys.argv[1]])
