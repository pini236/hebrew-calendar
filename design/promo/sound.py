"""
The promo's soundtrack, synthesised from nothing (numpy + scipy): no samples, no licences.
96 BPM, one bar = 75 frames at 30 fps, so every cut in comp.py lands on a beat.
  PROMO_WORK=<work> python sound.py   ->  $PROMO_WORK/sound.wav
"""
import os
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile

SR = 48000; FPS = 30; N = int(45.0 * SR); BEAT = 60 / 96; BAR = 4 * BEAT
rng = np.random.default_rng(5787)
dry = np.zeros((N + SR * 6, 2)); wet = np.zeros_like(dry); drums = np.zeros_like(dry)


def filt(x, kind, f, order=2): return sosfilt(butter(order, np.array(f) / (SR / 2), kind, output='sos'), x)
def put(bus, x, t, g=1., pan=0.):
    i = int(t * SR)
    if i < 0 or i >= len(bus): return
    x = x[:len(bus) - i]; a = (pan + 1) * np.pi / 4
    bus[i:i + len(x), 0] += x * g * np.cos(a) * 1.2; bus[i:i + len(x), 1] += x * g * np.sin(a) * 1.2
def note(n): return 440 * 2 ** ((n - 69) / 12)
def T(d): return np.arange(int(d * SR)) / SR
F = lambda f: f / FPS


def pluck(n, d=2.2, bright=.5):
    """A nylon string (Karplus-Strong), through a small wooden body"""
    f = note(n); p = SR / f; L = int(p); fr = p - L
    b = filt(rng.uniform(-1, 1, L + 1), 'low', min(9000, 1500 + 7000 * bright), 1); m = int(d * SR); y = np.zeros(m + L + 2); y[:L + 1] = b
    dec = .5 * .9968 ** (110 / f * 1.0)
    # block-wise recursion: each period from the last one
    i = L + 1
    while i < len(y):
        k = min(L - 1, len(y) - i); s = y[i - L - 1:i - L - 1 + k + 1]
        y[i:i + k] = dec * 2 * ((.5 + fr * .3) * s[:k] + (.5 - fr * .3) * s[1:k + 1]) ; i += k
    y = y[:m]; y *= np.minimum(1, np.arange(m)[::-1] / (SR * .08))
    return y + .45 * filt(y, 'band', [170, 330]) + .25 * filt(y, 'band', [380, 700])


def piano(n, d=3.5, v=.7):
    """A felt piano: a few slightly stretched partials, a soft hammer"""
    f = note(n); t = T(d); y = 0
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + .0004 * k * k)
        if fk > 9000: break
        for det in (-.35, .35): y = y + np.sin(2 * np.pi * (fk + det) * t + rng.uniform(0, 6)) * np.exp(-t * (.75 + .55 * k) * (f / 220) ** .35) / k ** (2.1 - .7 * v)
    ham = filt(rng.normal(0, 1, len(t)), 'low', 900) * np.exp(-t * 90) * .5
    return (y * np.minimum(1, t / .004) + ham) * np.minimum(1, (d - t) / .2) * .5


def pad(ns, d, a=.8, r=1.0, cut=1300):
    t = T(d + r); y = np.zeros(len(t))
    for n in ns:
        for det in (-.07, 0, .08):
            f = note(n + det); ph = f * t + rng.uniform(); y += 2 * (ph % 1) - 1
    y = filt(filt(y, 'low', cut), 'low', cut * 1.4); return y * np.minimum(1, t / a) * np.clip((d + r - t) / r, 0, 1) * .05


def bass(n, d):
    t = T(d); f = note(n); y = np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) * np.exp(-t * 5) + .12 * np.sin(6 * np.pi * f * t) * np.exp(-t * 9)
    return y * np.minimum(1, t / .006) * np.minimum(1, (d - t) / .05) * np.exp(-t * .9)
def kick(): t = T(.45); return np.sin(2 * np.pi * (46 * t + 22 * (1 - np.exp(-t * 32)) / 8)) * np.exp(-t * 9) + filt(rng.normal(0, 1, len(t)), 'low', 2500) * np.exp(-t * 200) * .25
def shaker(v=1): t = T(.09); return filt(rng.normal(0, 1, len(t)), 'high', 6500) * np.minimum(1, t / .012) * np.exp(-t * 55) * v
def knock(): t = T(.16); return (np.sin(2 * np.pi * 410 * t) * np.exp(-t * 55) + .6 * np.sin(2 * np.pi * 655 * t) * np.exp(-t * 80)) + filt(rng.normal(0, 1, len(t)), 'band', [900, 3500]) * np.exp(-t * 130) * .5
def tick(hi=True): t = T(.05); f = 3100 if hi else 2350; return (np.sin(2 * np.pi * f * t) * np.exp(-t * 260) + .5 * filt(rng.normal(0, 1, len(t)), 'band', [2500, 8000]) * np.exp(-t * 380))
def ding(ns=(86, 93)):
    y = np.zeros(int(1.3 * SR))
    for i, n in enumerate(ns):
        t = T(1.3 - .1 * i); f = note(n); q = (np.sin(2 * np.pi * f * t) + .3 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t * 9)) * np.exp(-t * 5.5) * np.minimum(1, t / .002); y[-len(q):] += q
    return y
def swoosh(d=.5, lo=300, hi=3800, up=True):
    n = int(d * SR); x = rng.normal(0, 1, n); y = np.zeros(n); B = 24; w = n // B
    for i in range(B):  # a band of air that moves
        k = i / (B - 1); k = k if up else 1 - k; fc = lo * (hi / lo) ** k; a, b = max(0, (i - 1) * w), min(n, (i + 2) * w)
        s = filt(x[a:b], 'band', [fc * .7, fc * 1.4]); y[a:b] += s * np.hanning(b - a)
    return y * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.3
def paper(d, dens, rip=False):
    """Paper: many tiny crackles; a rip is denser and brighter"""
    n = int(d * SR); y = np.zeros(n)
    for _ in range(int(dens * d)):
        i = rng.integers(0, n - 400); L = rng.integers(40, 400); y[i:i + L] += rng.normal(0, 1, L) * np.exp(-np.arange(L) / L * 5) * rng.uniform(.2, 1) ** 2
    y = filt(y, 'band', [1500, 9500] if rip else [900, 6000]); e = np.linspace(0, 1, n)
    return y * (np.minimum(1, e * 8) * (1 - e) ** .5 if rip else np.sin(np.pi * e) ** .8)
def match():
    t = T(1.5); x = rng.normal(0, 1, len(t)); return filt(x, 'high', 2600) * (np.exp(-((t - .12) / .07) ** 2) + .5 * np.exp(-np.maximum(0, t - .16) * 6) * (t > .16)) * .8 + filt(x, 'band', [180, 900]) * np.minimum(1, np.maximum(0, t - .14) / .1) * np.exp(-np.maximum(0, t - .2) * 2.4) * .9


# ---------------------------------------------------------------- the piece: D minor, home in D major
Dm, Bb, Gm, A7, FF, C, D = [50, 57, 62, 65, 69], [46, 53, 62, 65, 70], [43, 55, 62, 67, 70], [45, 55, 61, 64, 69], [41, 57, 60, 65, 69], [48, 55, 60, 64, 67], [50, 57, 62, 66, 69]
bars = [Dm, Dm, Dm, Bb, Gm, A7, Dm, Bb, FF, C, Dm, A7, Dm, None, None, None, None, None]
for b, ch in enumerate(bars):
    if ch is None: continue
    t0 = b * BAR
    put(wet, pad([n for n in ch[1:]], BAR, .9 if b else 1.4, 1.2, 700 + 110 * min(b, 9)), t0, .55 if b < 2 else .75)
    if b >= 2 and b < 12:
        for i, k in enumerate([0, 2, 3, 4, 3, 2, 3, 2]):   # the running figure
            v = (.8 if i % 4 == 0 else .55) * (1 if b >= 4 else .8); n = ch[k] + (12 if b >= 6 else 0) * (k > 0)
            x = pluck(n, 1.6, .35 + .3 * v); put(dry, x, t0 + i * BEAT / 2 + rng.normal(0, .003), .32 * v, -.35 + .1 * i); put(wet, x, t0 + i * BEAT / 2, .10 * v)
    if b >= 4 and b < 12:
        for q, d in ((0, 1.4), (1.5, .45), (2, 1.3), (3.5, .45)): put(dry, bass(ch[0] - (12 if ch[0] > 46 else 0), d * BEAT), t0 + q * BEAT, .34)
        for q in ((0, 2) if b < 6 else (0, 1.5, 2, 3.5)): put(drums, kick(), t0 + q * BEAT, .62)
        for q in range(8 if b < 6 else 16):
            s = .5 if b < 6 else .25; put(drums, shaker(1 if (q * s) % 1 == .5 else .5), t0 + q * s * BEAT + (.012 if q % 2 else 0), .10, .3)
        if b >= 6:
            for q in (1, 3): put(drums, knock(), t0 + q * BEAT, .26, -.1)
# the tune (bar, beat, note, beats)
M = [(2, 0, 69, 1.5), (2, 1.5, 70, .5), (2, 2, 69, 1), (2, 3, 65, 1), (3, 0, 67, 1.5), (3, 1.5, 65, .5), (3, 2, 62, 2),
     (4, 0, 70, 1.5), (4, 1.5, 69, .5), (4, 2, 67, 1), (4, 3, 65, 1), (5, 0, 64, 1), (5, 1, 65, .5), (5, 1.5, 64, .5), (5, 2, 61, 2),
     (6, 0, 74, 1), (6, 1, 77, .5), (6, 1.5, 76, .5), (6, 2, 74, 1), (6, 3, 72, 1), (7, 0, 70, 1), (7, 1, 74, .5), (7, 1.5, 72, .5), (7, 2, 70, 1), (7, 3, 69, 1),
     (8, 0, 72, 1), (8, 1, 77, .5), (8, 1.5, 76, .5), (8, 2, 77, 1), (8, 3, 79, 1), (9, 0, 76, 1), (9, 1, 79, .5), (9, 1.5, 77, .5), (9, 2, 76, 1), (9, 3, 72, 1),
     (10, 0, 74, 1.5), (10, 1.5, 76, .5), (10, 2, 77, 1), (10, 3, 81, 1), (11, 0, 79, 1), (11, 1, 77, .5), (11, 1.5, 76, .5), (11, 2, 73, 2)]
for b, q, n, d in M:
    x = piano(n, d * BEAT + 1.4, .75); t0 = b * BAR + q * BEAT; put(dry, x, t0, .30, .12); put(wet, x, t0, .20)
    if b >= 6: x = pluck(n, 1.4, .8); put(dry, x, t0, .16, .3)
put(wet, piano(38, 4, 1) + piano(50, 4, 1) + piano(57, 4, .8), F(60), .55); put(dry, bass(26, 2.4), F(60), .5)   # the page is off
put(dry, piano(50, 4, .9) + piano(57, 4, .6), 12 * BAR, .45); put(dry, bass(26, 2), 12 * BAR, .4)

# accuracy (frames 900-1012): only the clockwork
for i in range(24): put(drums, tick(i % 2 == 0), 12 * BAR + i * BEAT / 4, .20 + .012 * i, .4 * (-1) ** i)
put(wet, swoosh(1.1, 200, 2600), F(1012) - 1.05, .10)

# Friday (1012-1200): the drums leave; the light goes down
S7 = F(1012.5); hb = BAR / 2
for i, ch in enumerate([Bb, FF, Gm, A7, D]):
    t0 = S7 + i * hb; put(wet, pad(ch[1:], hb, .6, 1.2, 1000 - 90 * i), t0, .75)
    for k, n in enumerate(ch): x = piano(n, 3.2, .45); put(dry, x, t0 + k * .055, .17, -.2 + .1 * k); put(wet, x, t0, .12)
for q, n in ((0, 74), (1, 72), (2, 69), (3, 70), (4, 67), (5, 65), (6, 64), (7, 61), (8, 66)):
    x = piano(n + (0 if q > 7 else 0), 2.6, .55); put(dry, x, S7 + q * BEAT, .24, .1); put(wet, x, S7 + q * BEAT, .2)
# the end card (1200): home, in major
E0 = 16 * BAR
for t0, ch in ((E0, [38, 50, 57, 62, 66, 69]), (E0 + BAR, [43, 55, 59, 62, 67, 71]), (E0 + BAR + 2 * BEAT, [38, 50, 57, 62, 66, 74])):
    for k, n in enumerate(ch): x = piano(n, 4.5, .75); put(dry, x, t0 + k * .03, .24, -.25 + .1 * k); put(wet, x, t0, .16)
    put(wet, pad(ch[1:], 2.5 if t0 == E0 else 1.2, .3, 1.4, 1500), t0, .7); put(dry, bass(ch[0], 1.6), t0, .36)
for q, n in ((.5, 74), (1, 78), (1.5, 81), (2.5, 78), (3, 81), (3.5, 83), (4, 86)): x = pluck(n, 2, .7); put(dry, x, E0 + q * BEAT, .2, .3); put(wet, x, E0 + q * BEAT, .14)

# ---------------------------------------------------------------- the picture's own sounds
for i in range(8):
    if i * BEAT < F(58): put(drums, tick(i % 2 == 0), i * BEAT, .28, -.3)
put(drums, paper(F(24), 420), F(36), .20, .1); put(drums, paper(.42, 2600, True), F(55), .55, .2); put(wet, paper(.42, 2600, True), F(55), .12); put(drums, swoosh(.55, 400, 4200), F(63), .30, .5)
for f in (150, 675, 750, 825, 900): put(drums, swoosh(.34, 350, 3000), F(f) - .20, .15)
put(wet, swoosh(4.6, 160, 1500), F(300), .20)                       # the night goes by
for f in (456, 530): put(drums, ding(), F(f), .17, .1); put(wet, ding(), F(f), .10)
S7f = lambda s: F(1012.5) + F(s * 187 / 210)
put(drums, ding(), S7f(8), .15); put(wet, ding(), S7f(8), .09)
put(drums, tick(False), F(450 + 49), .30)                           # הנחתי
put(drums, tick(False), S7f(67), .34); put(dry, bass(33, .5), S7f(67), .22)   # the screen goes dark
for f, p in ((88, -.4), (102, .4)): put(drums, match(), S7f(f), .34, p); put(wet, match(), S7f(f), .10, p)

# ---------------------------------------------------------------- the room, the mix
ir_t = T(2.6); ir = np.stack([filt(rng.normal(0, 1, len(ir_t)), 'low', 5200) * np.exp(-ir_t * 2.5) for _ in 'lr'], 1); ir[:int(.018 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0))
rev = np.stack([fftconvolve(wet[:, k], ir[:, k])[:len(wet)] for k in (0, 1)], 1)
pump = np.ones(len(dry))
mix = dry * .9 + wet * .5 + rev * .55 + drums
mix = np.stack([filt(mix[:, k], 'high', 32) for k in (0, 1)], 1)[:N]
fade = np.ones(N); fade[-int(.9 * SR):] = np.cos(np.linspace(0, np.pi / 2, int(.9 * SR))); mix *= fade[:, None]
mix /= np.percentile(np.abs(mix), 99.7) / .62; mix = np.tanh(mix * 1.05) / np.tanh(1.25); mix *= .89 / np.abs(mix).max()
wavfile.write(os.environ['PROMO_WORK'] + '/sound.wav', SR, (mix * 32767).astype(np.int16)); print('peak', np.abs(mix).max(), 'rms', np.sqrt((mix ** 2).mean()))
