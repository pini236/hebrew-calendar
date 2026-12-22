"""
Bakes the near side of the moon into one texture, src/assets/moon/near-side.webp, from NASA's CGI Moon Kit
(Lunar Reconnaissance Orbiter: LROC colour and LOLA heights; Ernie Wright and Noah Petro, NASA's Scientific Visualization
Studio, https://svs.gsfc.nasa.gov/4720; public domain). R,G = the tilt of the ground, B = its brightness.
The app lights it by the day's real phase (src/components/Moon.tsx).
Run: python3 scripts/moon/build.py color.jpg heights.jpg
(both maps equirectangular with longitude 0 in the middle, 3840 px wide or more; Wikimedia Commons serves them as
"CGI Moon Kit - Lroc color poles.tif" and "CGI Moon Kit - Ldem 64 uint.tif")
"""
import os
import sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
N, SS = 880, 2  # the texture's side, drawn at twice the size and brought down
OUT = 'src/assets/moon/near-side.webp'
W, H = 3840, 1920

color = np.asarray(Image.open(sys.argv[1]).convert('L').resize((W, H), Image.LANCZOS)).astype(float) / 255
h8 = Image.open(sys.argv[2]).convert('L').resize((W, H), Image.LANCZOS)
levels = np.asarray(h8).astype(float)


def blur(a, s):
    """gaussian over the map (it wraps around east-west)"""
    r = int(s * 3) + 1
    k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s))
    k /= k.sum()
    p = np.pad(a, ((r, r), (0, 0)), 'edge')
    p = np.apply_along_axis(lambda c: np.convolve(c, k, 'valid'), 0, p)
    p = np.pad(p, ((0, 0), (r, r)), 'wrap')
    return np.apply_along_axis(lambda c: np.convolve(c, k, 'valid'), 1, p)


# the heights come in 8 bits: smoothed enough to hide the steps, with the fine craters kept where the ground is rough
soft, fine = blur(levels, 2.6), blur(levels, 1.1)
rough = np.clip((blur(np.abs(fine - soft), 5) - .12) / .5, 0, 1)
height = soft + (fine - soft) * rough

M = N * SS
y, x = np.mgrid[0:M, 0:M]
R = M / 2 - 2 * SS
X, Y = (x - M / 2 + .5) / R, -(y - M / 2 + .5) / R
rr = X * X + Y * Y
k = np.where(rr > .9995, np.sqrt(.9995 / np.maximum(rr, 1e-9)), 1)  # past the limb: its last ring, so nothing bleeds in
X, Y = X * k, Y * k
Z = np.sqrt(np.clip(1 - X * X - Y * Y, 0, 1))
u = (np.degrees(np.arctan2(X, Z)) / 360 + .5) * W - .5
v = (.5 - np.degrees(np.arcsin(Y)) / 180) * H - .5


def at(a):
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    f, g = u - i, v - j
    j0, j1 = np.clip(j, 0, H - 1), np.clip(j + 1, 0, H - 1)
    return (a[j0, i % W] * (1 - f) + a[j0, (i + 1) % W] * f) * (1 - g) + (a[j1, i % W] * (1 - f) + a[j1, (i + 1) % W] * f) * g


# slopes along east and north on the ground, turned into the picture's right and up
lat = np.radians(90 - (np.arange(H) + .5) * 180 / H)
east = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2 / np.maximum(np.cos(lat), .12)[:, None]
north = -np.gradient(height, axis=0)
e, n = at(east), at(north)
lo, la = np.arctan2(X, Z), np.arcsin(Y)
nx = -(e * np.cos(lo) - n * np.sin(la) * np.sin(lo))
ny = -(n * np.cos(la))
GAIN = .30
nx, ny = np.tanh(nx * GAIN), np.tanh(ny * GAIN)
b = at(color)
lo_, hi_ = np.percentile(b[rr < .95], [.3, 99.7])
b = np.clip((b - lo_) / (hi_ - lo_), 0, 1)

img = Image.fromarray((np.dstack([nx * .5 + .5, ny * .5 + .5, b]) * 255 + .5).astype('uint8')).resize((N, N), Image.LANCZOS)
img.save(OUT, quality=84, method=6)
print(OUT, os.path.getsize(OUT))
