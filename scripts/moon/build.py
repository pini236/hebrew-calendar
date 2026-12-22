"""
Bakes the near side of the moon into one small texture, src/assets/moon/near-side.webp (no photograph involved):
R,G = the surface normal's tilt, B = albedo. The maria and the large craters sit at their real selenographic
coordinates (longitude east, latitude north, degrees); the terrain between them is noise and random craters.
The app lights it by the day's real phase (src/components/moon/Moon.tsx).   Run: python3 scripts/moon/build.py
"""
import numpy as np
from PIL import Image

N = 640
OUT = 'src/assets/moon/near-side.webp'
rng = np.random.default_rng(15)

y, x = np.mgrid[0:N, 0:N]
R = N / 2 - 2
X = (x - N / 2 + 0.5) / R
Y = -(y - N / 2 + 0.5) / R
rr = X * X + Y * Y
Z = np.sqrt(np.clip(1 - rr, 0, 1))
disc = rr <= 1


def vec(lon, lat):
    lo, la = np.radians(lon), np.radians(lat)
    return np.array([np.cos(la) * np.sin(lo), np.sin(la), np.cos(la) * np.cos(lo)])


def dist(lon, lat):
    """angular distance (degrees) of every pixel from a point on the sphere"""
    v = vec(lon, lat)
    return np.degrees(np.arccos(np.clip(X * v[0] + Y * v[1] + Z * v[2], -1, 1)))


def noise3(px, py, pz, seed):
    """value noise on a 3D lattice, so the texture has no seams and foreshortens with the sphere"""
    g = np.random.default_rng(seed).random((32, 32, 32))
    i, j, k = (np.floor(a).astype(int) for a in (px, py, pz))
    f = [a - np.floor(a) for a in (px, py, pz)]
    u = [t * t * (3 - 2 * t) for t in f]
    s = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (u[0] if a else 1 - u[0]) * (u[1] if b else 1 - u[1]) * (u[2] if c else 1 - u[2])
                s = s + w * g[(i + a) % 32, (j + b) % 32, (k + c) % 32]
    return s


def fbm(freq, octaves, seed):
    s, amp, tot = 0, 1, 0
    for o in range(octaves):
        q = freq * 2 ** o
        s = s + amp * noise3(X * q + 40, Y * q + 40, Z * q + 40, seed + o)
        tot += amp
        amp *= 0.5
    return s / tot


# name, lon, lat, radius (degrees), darkness
MARIA = [
    ('Imbrium', -16, 34, 18, 1), ('Serenitatis', 18, 28, 11, 1), ('Tranquillitatis', 31, 8, 13, 1), ('Tranquillitatis W', 22, 6, 8, .9),
    ('Crisium', 59, 17, 8, 1.1), ('Fecunditatis', 51, -6, 10, .85), ('Fecunditatis S', 50, -14, 7, .7), ('Nectaris', 35, -15, 6, .85),
    ('Nubium', -16, -20, 11, .85), ('Humorum', -39, -24, 7, 1), ('Cognitum', -23, -10, 7, .85), ('Insularum', -30, 7, 9, .7),
    ('Procellarum', -57, 18, 16, .95), ('Procellarum N', -55, 38, 12, .8), ('Procellarum S', -48, 0, 13, .85), ('Vaporum', 4, 13, 5, .75),
    ('Sinus Medii', 1, 2, 4, .6), ('Frigoris W', -28, 57, 6, .7), ('Frigoris', 0, 58, 6, .7), ('Frigoris E', 26, 55, 6, .6), ('Humboldtianum', 80, 57, 5, .6),
]
# name, lon, lat, radius (degrees), depth, ray strength
CRATERS = [
    ('Tycho', -11, -43, 2.3, 1, 1), ('Copernicus', -20, 10, 2.3, 1, .75), ('Kepler', -38, 8, 1.2, .8, .5), ('Aristarchus', -47, 24, 1.3, .8, .55),
    ('Plato', -9, 52, 2.2, .6, 0), ('Clavius', -14, -58, 4.2, .8, 0), ('Ptolemaeus', -2, -9, 3, .5, 0), ('Theophilus', 26, -11, 2.1, .9, 0),
    ('Langrenus', 61, -9, 2.6, .8, .2), ('Petavius', 60, -25, 3.2, .8, 0), ('Eratosthenes', -11, 14, 1.4, .8, 0), ('Archimedes', -4, 30, 1.6, .6, 0),
    ('Gassendi', -40, -18, 2, .7, 0), ('Proclus', 47, 16, .9, .8, .4), ('Stevinus', 54, -32, 1.4, .8, .4), ('Maginus', -6, -50, 3, .6, 0),
    ('Longomontanus', -22, -50, 2.6, .7, 0), ('Schickard', -55, -44, 3.8, .6, 0), ('Aristoteles', 17, 50, 1.7, .8, 0), ('Posidonius', 30, 32, 1.8, .6, 0),
    ('Alphonsus', -3, -13, 2, .6, 0), ('Arzachel', -2, -18, 1.8, .7, 0), ('Walther', 1, -33, 2.4, .6, 0), ('Stofler', 6, -41, 2.2, .6, 0),
]

warp = (fbm(3.2, 4, 7) - .5) * 15
edge = (fbm(9, 3, 21) - .5) * 7
mare = np.zeros((N, N))
for _, lo, la, r, k in MARIA:
    d = dist(lo, la) + warp + edge
    mare = np.maximum(mare, k * np.clip((r * 1.12 - d) / (r * .34), 0, 1) ** .8)
mare = np.clip(mare, 0, 1.1)

height = (fbm(11, 3, 50) - .5) * .022 * (1 - .8 * np.clip(mare, 0, 1)) + (fbm(4, 2, 90) - .5) * .05 - mare * .02
albedo = .74 + (fbm(7, 4, 33) - .5) * .30 - mare * (.40 + (fbm(12, 3, 61) - .5) * .16)


def crater(d, r, depth):
    t = d / r
    bowl = np.where(t < 1, (t * t - 1) * .62, 0)
    rim = np.exp(-((t - 1.04) / .2) ** 2) * .55
    return (bowl + rim) * depth * r * .0125


for _, lo, la, r, dep, ray in CRATERS:
    d = dist(lo, la)
    height += crater(d + (fbm(24, 2, 5) - .5) * r * .3, r, dep)
    if ray:
        v = vec(lo, la)
        e = np.cross([0, 1, 0], v); e /= np.linalg.norm(e)
        n = np.cross(v, e)
        ang = np.arctan2(X * n[0] + Y * n[1] + Z * n[2], X * e[0] + Y * e[1] + Z * e[2])
        s = sum(np.maximum(0, np.cos((ang - rng.uniform(0, 6.28)) * .5)) ** (900 * rng.uniform(.5, 2)) * rng.uniform(.4, 1) for _ in range(22))
        albedo += ray * np.clip(s, 0, 1) * .30 * np.exp(-d / (r * 9)) * (d > r)
        albedo += ray * .26 * np.exp(-(d / (r * 1.7)) ** 2)
for lo, la, r in [(-9, 52, 2.1)]:
    albedo -= .3 * np.clip((r - dist(lo, la)) / .6, 0, 1)

# the highlands' small craters: more of them, and rougher, in the south
for _ in range(420):
    lo, la = rng.uniform(-80, 80), np.degrees(np.arcsin(rng.uniform(-1, 1)))
    r = .45 * rng.pareto(2.1) + .55
    if r > 3: continue
    v = vec(lo, la)
    if v[2] < .05: continue
    px, py = int((v[0] * R) + N / 2), int(N / 2 - v[1] * R)
    if mare[min(py, N - 1), min(px, N - 1)] > .3 and rng.random() < .85: continue
    w = int(R * np.radians(r) * 2.2) + 3
    sl = (slice(max(0, py - w), py + w), slice(max(0, px - w), px + w))
    d = np.degrees(np.arccos(np.clip(X[sl] * v[0] + Y[sl] * v[1] + Z[sl] * v[2], -1, 1)))
    height[sl] += crater(d, r, rng.uniform(.4, .9))

gy, gx = np.gradient(height * R)
nx, ny = np.clip(-gx * 1.0, -1, 1), np.clip(gy * 1.0, -1, 1)
img = np.zeros((N, N, 3))
img[..., 0], img[..., 1], img[..., 2] = nx * .5 + .5, ny * .5 + .5, np.clip(albedo, 0, 1)
img[~disc] = (.5, .5, .6)
Image.fromarray((img * 255 + .5).astype('uint8')).save(OUT, quality=88, method=6)
print(OUT, __import__('os').path.getsize(OUT))
