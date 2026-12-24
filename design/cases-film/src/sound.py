"""python sound.py BUILD_DIR SONG.wav OUT.wav     Every sound computed with numpy, driven by the same track as the picture. The one recording is the song, "Shalom Aleichem" (Shalhevet Orchestra and Gilad Potolsky), used by permission and not kept in this repository.
After sound.py of the template (MIT)."""
import sys, os, wave
import numpy as np
from scipy.signal import fftconvolve
from scipy.ndimage import gaussian_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import flight
T = dict(np.load(sys.argv[1] + '/track.npz')); FPS = int(T['fps']); NF = len(T['eye']); SR, DUR = 48000, NF / int(T['fps']); N = int(SR * DUR); t = np.arange(N) / SR; FT = np.arange(NF) / FPS
at_ = lambda n, x: flight.START[n] / FPS + x                       # a case's own clock -> film time


def tk(k, s=0):
    x = np.asarray(k, float)
    return np.interp(t, FT, gaussian_filter1d(x, s) if s else x)


def ss(a, b, x):
    q = np.clip((x - a) / (b - a), 0, 1)
    return q * q * (3 - 2 * q)


def filt(x, lo, hi, o=2):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) / np.sqrt((1 + (lo / np.maximum(f, 1)) ** (2 * o)) * (1 + (f / hi) ** (2 * o))), len(x))


def noise(n, seed, lo, hi, o=2):
    y = filt(np.random.default_rng(seed).normal(size=n), lo, hi, o)
    return y / y.std()


def slow(seed, f):
    m = int(DUR * f * 8) + 16
    y = gaussian_filter1d(np.random.default_rng(seed).normal(size=m), 3.)
    return np.interp(t * f * 8, np.arange(m), y / y.std())


def win(a, b, fi=.25, fo=.25):
    return ss(a - fi, a + fi, t) * (1 - ss(b - fo, b + fo, t))


mix = np.zeros((N, 2))
wet = np.zeros((N, 2))                               # what goes through the reverberation


def put(at, x, g=1., pan=0., send=.2):
    i = int(at * SR)
    n = min(len(x), N - i)
    if n <= 0 or i < 0:
        return
    s = np.stack([x[:n] * np.sqrt(.5 * (1 - pan)), x[:n] * np.sqrt(.5 * (1 + pan))], 1) * g
    mix[i:i + n] += s
    wet[i:i + n] += s * send


def bed(x, g, pan=0.):
    mix[:, 0] += x * g * np.sqrt(.5 * (1 - pan))
    mix[:, 1] += x * g * np.sqrt(.5 * (1 + pan))


def bell(f, d=1.2, parts=((1, 1, 1.), (2.01, .30, .55), (3.02, .12, .3))):
    n = int(d * SR); q = np.arange(n) / SR; return sum(np.sin(2 * np.pi * f * h * q) * a * np.exp(-q / (d * .32 * k)) for h, a, k in parts) * (1 - np.exp(-q / .003))
def small(x, lo=420, hi=5200): return filt(x, lo, hi, 2)             # through the little loudspeaker of a telephone


# ---- air over the head, from the airspeed; inside the cloud it goes soft
v = np.linalg.norm(np.gradient(T['eye'][:, 1], 1 / FPS, axis=0), axis=1); k = np.clip(tk(v, 2) / 24, 0, 1.15); k = gaussian_filter1d(k[::480], 5); k = np.interp(np.arange(N), np.arange(len(k)) * 480, k); fog = tk(T['fog'][:, 1], 1)
for ch, sd in ((-1, 11), (1, 12)):
    g = .75 + .25 * slow(sd, 1.4); mix[:, (ch + 1) // 2] += noise(N, sd, 60, 300) * .050 * k ** 1.2 + (noise(N, sd + 10, 300, 1400) * .040 * k ** 1.6 + noise(N, sd + 20, 1800, 6500) * .010 * k ** 2.4 * (1 - .8 * fog)) * np.maximum(g, .1)
    bed(noise(N, 60 + sd, 120, 1100, 1) * fog, .040, ch * .8)

# ---- wing beats: a soft thud on every downstroke, a flutter on the way up
ph, amp, on = T['phase'][:, 1], T['amp'][:, 1], T['wings']
for i in range(1, NF):
    if not on[i] or amp[i] < .2 or not 0 < ph[i] - ph[i - 1] < .5: continue
    for a, kind in ((.12, 0), (.62, 1)):
        if np.floor(ph[i] - a) > np.floor(ph[i - 1] - a):
            f = (np.ceil(ph[i - 1] - a) - (ph[i - 1] - a)) / (ph[i] - ph[i - 1] + 1e-9); tm = (i - 1 + f) / FPS; n = int((.17 if kind == 0 else .11) * SR); q = np.arange(n) / n; env = np.sin(np.pi * q ** .55) ** 2
            for pan, s in ((-.7, 0), (.7, 1)):
                if kind == 0: put(tm, noise(n, i * 4 + s, 110, 700) * env + .4 * noise(n, i * 4 + s + 2, 1100, 5000) * env * (.6 + .4 * np.sin(2 * np.pi * 105 * np.arange(n) / SR)), .085 * amp[i], pan)
                else: put(tm, noise(n, i * 4 + s + 1, 1400, 5600) * env * (.5 + .5 * np.sin(2 * np.pi * 130 * np.arange(n) / SR)), .022 * amp[i], pan)

# ---- the street: far traffic, sparrows by day, crickets at night
B0 = [at_(n, 0) for n in flight.ORDER] + [DUR]; far = 1 - .55 * np.clip(tk(T['eye'][:, 1, 2], 4) / 45, 0, 1); day = 1 - win(B0[2] - .1, B0[3] - .1, .5, .5)
for c, sd in ((-.7, 81), (.7, 82)): bed((noise(N, sd, 45, 190) * .7 + noise(N, sd + 4, 200, 1200) * .22 * (.8 + .3 * slow(sd, .6))) * far * (1 - .7 * fog) * (.55 + .45 * day), .020, c)
g = np.random.default_rng(2)
def chirp(f0, f1, d, h2=.1): n = int(d * SR); q = np.arange(n) / n; p = 2 * np.pi * np.cumsum(f0 + (f1 - f0) * q) / SR; return (np.sin(p) + h2 * np.sin(2 * p)) * np.sin(np.pi * q) ** .7
for a in np.arange(.4, DUR - .5, .42):
    if B0[2] - .6 < a < B0[3] + .5 or g.random() < .45: continue
    p = g.uniform(-.9, .9); l = g.uniform(.3, 1.) * float(1 - .85 * fog[int(a * SR)])
    for j in range(g.integers(1, 5)): put(a + j * g.uniform(.10, .15), chirp(g.uniform(2900, 4400), g.uniform(2500, 4900), g.uniform(.05, .09)), .0075 * l, p, 1.)
cr = win(B0[2] + 1., B0[3] - .3, .8, .5)
for f, r, p, l in ((4300, 16., -.6, 1.), (4720, 14.3, .7, .7)): bed(np.sin(2 * np.pi * f * t) * np.clip(np.sin(2 * np.pi * r * t), 0, 1) ** 2 * np.clip(np.sin(2 * np.pi * .55 * t + p * 3) * 3 + 1, 0, 1) * cr, .0045 * l, p)
def coo(a, l):                                                       # she says something now and then
    for j, (d, f) in enumerate(((.16, 470), (.42, 520), (.22, 450))): n = int(d * SR); q = np.arange(n) / n; put(a + [0, .22, .72][j], np.sin(2 * np.pi * np.cumsum(f * (1 + .05 * np.sin(np.pi * q)) + 7 * np.sin(2 * np.pi * 26 * q * d)) / SR) * np.sin(np.pi * q) ** .8 * (1 + .25 * np.sin(2 * np.pi * 26 * q * d)), l, .1, .5)
coo(at_('fast', 13.6), .035); coo(at_('friday', 5.4), .022); coo(at_('group', 11.9), .03)

# ---- claws on stone and cloth, and the little steps
def claws(a, g_, seed, soft=1.):
    r = np.random.default_rng(seed)
    for _ in range(6): n = int(.05 * SR); q = np.arange(n) / SR; f = r.uniform(1800, 5000); put(a + r.exponential(.012), np.sin(2 * np.pi * f * q) * np.exp(-q / .004) * soft, g_ * r.uniform(.4, 1), r.uniform(-.3, .3), .4)
    n = int(.16 * SR); q = np.arange(n) / SR; put(a, np.sin(2 * np.pi * 125 * q) * np.exp(-q / .03) + .3 * noise(n, seed, 300, 2500) * np.exp(-q / .025), g_ * 1.2, 0, .25)
for j, n in enumerate(flight.ORDER): L = at_(n, flight.LAND[n]); s = .35 if n == 'friday' else 1.; claws(L - .24, .055, j * 7, s); claws(L - .13, .035, j * 7 + 1, s); claws(at_(n, flight.GO[n]) - .02, .04, j * 7 + 2, s)
for a in (at_('fast', 9.78), at_('friday', 7.95), at_('group', 6.7), at_('group', 8.36), at_('quiet', 8.5)): claws(a, .016, int(a * 10), .6)

# ---- the telephone
nt = lambda m: 440 * 2 ** ((m - 69) / 12)
def jingle(a, d, root, beat, seed):
    """An advertisement as heard from a table: too loud, too happy, three chords."""
    n = int(d * SR); x = np.zeros(n); r = np.random.default_rng(seed); q = np.arange(n) / SR; tune = [0, 4, 7, 12, 7, 9, 7, 4, 5, 9, 12, 9, 7, 4, 2, 0]
    for i in range(int(d / beat) + 1):
        s = int(i * beat * SR); m = min(n - s, int(beat * 1.1 * SR))
        if m <= 0: break
        e = np.arange(m) / SR; f = nt(root + 12 + tune[i % 16]); w = np.exp(-e / (beat * .8)) * (1 - np.exp(-e / .004)); x[s:s + m] += (np.sign(np.sin(2 * np.pi * f * e)) * .35 + np.sin(2 * np.pi * f * e) * .5) * w
        for c in (0, 4, 7): x[s:s + m] += .20 * np.sin(2 * np.pi * nt(root + c + [0, 5, 7, 0][(i // 4) % 4]) * e) * np.exp(-e / .09) * (i % 2)
        x[s:s + m] += (np.sin(2 * np.pi * (60 + 90 * np.exp(-e / .02)) * e) * np.exp(-e / .07) * (1. if i % 2 == 0 else 0)) + r.normal(size=m) * np.exp(-e / .018) * .35 * (i % 2)
    x *= np.minimum(1, q / .01) * np.minimum(1, (d - q) / .03); put(a, small(x), .125, .12, .15)
jingle(at_('fast', 9.45), 2.0, 60, .19, 1); jingle(at_('fast', 11.45), 1.5, 65, .165, 2); jingle(at_('fast', 12.95), 2.9, 62, .15, 3)
def ping(a, l=1., m=84): put(a, small(bell(nt(m), .35) + .6 * np.concatenate([np.zeros(int(.07 * SR)), bell(nt(m + 5), .4)])[:int(.35 * SR)], 500, 7000), .080 * l, .1, .3)
def swipe(a): n = int(.16 * SR); q = np.arange(n) / n; put(a - .05, noise(n, int(a * 100), 1500, 6000) * np.sin(np.pi * q) ** 2, .011, .1, .1)
for a, _, _ in flight.SHOW['friday'][1:4]: swipe(at_('friday', a))
n = int(.05 * SR); q = np.arange(n) / SR; put(at_('friday', 10.5), np.sin(2 * np.pi * 900 * q) * np.exp(-q / .005) + .5 * noise(n, 5, 700, 4000) * np.exp(-q / .006), .05, .1, .3)       # the key at the side
ping(at_('group', 4.05), .7)
for i, (a, nme, _) in enumerate(flight.SHOW['group'][1:8]): ping(at_('group', a), .75 + .09 * i, 84 if i % 2 else 83)
def buzz(a, d): n = int(d * SR); q = np.arange(n) / SR; x = np.sign(np.sin(2 * np.pi * 165 * q)) * .5 + np.sin(2 * np.pi * 165 * q) + .25 * noise(n, int(a * 7), 800, 3000); put(a, filt(x, 110, 2200) * np.minimum(1, q / .012) * np.minimum(1, (d - q) / .02), .075, .1, .25)          # it shivers on the wood
for a, _, _ in flight.SHOW['group'][8:13]: buzz(at_('group', a), .20)
buzz(at_('group', 10.85), .38)
n = int(.12 * SR); q = np.arange(n) / SR; put(at_('group', 11.4), np.sin(2 * np.pi * 180 * q) * np.exp(-q / .03), .16, .1, .3)
def chime(a): [put(a + j * .13, bell(nt(m), 1.8), .030, .1 - .1 * j, 1.1) for j, m in enumerate((76, 81, 88))]
chime(at_('quiet', 4.35)); chime(at_('quiet', 6.2)); chime(at_('quiet', 8.6))

# ---- space
r = np.random.default_rng(7); m = int(2.2 * SR); q = np.arange(m) / SR; ir = np.stack([filt(r.normal(size=m), 250, 5200, 1) * np.exp(-q / .45) * (1 - np.exp(-q / .012)) for _ in range(2)], 1); ir /= np.sqrt((ir ** 2).sum(0)); mix += np.stack([fftconvolve(wet[:, c], ir[:, c])[:N] for c in (0, 1)], 1) * .26

# ---- the song: it begins when the screen goes dark, and its opening bars come back at the end
w = wave.open(sys.argv[2]); assert w.getframerate() == SR and w.getnchannels() == 2; song = np.frombuffer(w.readframes(SR * 60), '<i2').reshape(-1, 2) / 32768.
def play(a, src, d, l, fi, fo): i, j, n = int(a * SR), int(src * SR), int(d * SR); n = min(n, N - i); q = np.arange(n) / SR; mix[i:i + n] += song[j:j + n] * (l * ss(0, fi, q) * (1 - ss(d - fo, d, q)))[:, None]
play(at_('friday', 10.35), 26.35, 9.6, .62, .5, 3.2); play(at_('quiet', 4.0), 8.0, DUR - at_('quiet', 4.0), .30, 1.6, 1.8)

mix *= (ss(-.02, .10, t) * (1 - ss(DUR - .45, DUR, t)))[:, None]
for c in (0, 1): mix[:, c] = filt(mix[:, c], 28, 17000)
print('peak before the ceiling %.2f' % np.abs(mix).max()); mix *= 1.5; mix = np.tanh(mix * 1.05) / 1.05; mix *= .89 / max(np.abs(mix).max(), 1e-9)
y = (np.clip(mix + r.triangular(-1, 0, 1, mix.shape) / 32767, -1, 1) * 32767).astype('<i2'); W = wave.open(sys.argv[3], 'wb'); W.setnchannels(2), W.setsampwidth(2), W.setframerate(SR); W.writeframes(y.tobytes()); W.close()
for n in flight.ORDER:
    for nm, a, b in (('flight', 0, flight.LAND[n]), ('perch', flight.LAND[n], flight.GO[n]), ('away', flight.GO[n], flight.LEN[n])): s = mix[int(at_(n, a) * SR):int(at_(n, b) * SR)]; print('%-7s %-7s rms %.1f dB  peak %.1f dB' % (n, nm, 20 * np.log10(np.sqrt((s ** 2).mean())), 20 * np.log10(np.abs(s).max())))
