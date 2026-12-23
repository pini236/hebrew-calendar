"""One line of flight, baked for every frame. python flight.py BUILD_DIR -> track.npz
The first case: out of the sun over the street, down between the houses, on to a balcony, and a long look at somebody's telephone."""
import os, sys
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
from scipy.ndimage import gaussian_filter1d
from cases import SC
FPS, DT, SHUT = int(os.environ.get('FPS', 24)), 1 / 480, .30 / 24
LEN = 15.6
D = np.radians


def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def keys(T, K, smooth=0.):
    o = PchipInterpolator([k[0] for k in K], np.array([k[1] for k in K], float), axis=0)(np.clip(T, K[0][0], K[-1][0])); return gaussian_filter1d(o, smooth / DT, axis=0, mode='nearest') if smooth else o
def wob(T, f, seed): g = np.random.default_rng(seed); return sum(np.sin(2 * np.pi * f * g.uniform(.6, 1.6) * T + g.uniform(0, 6.28)) for _ in range(5)) / 2.2
def frames(fwd, roll):
    f = unit(fwd); l = unit(np.cross([0, 0, 1.], f)); u = np.cross(f, l); c, s = np.cos(roll)[:, None], np.sin(roll)[:, None]; return np.stack([f, l * c + u * s, u * c - l * s], -1)
def direction(y, p): return np.stack([np.cos(p) * np.cos(y), np.cos(p) * np.sin(y), np.sin(p)], -1)


def main(B):
    T = np.arange(-.2, LEN + .2, DT); P = np.array(SC['fast']['at']); E = P + [.06, .04, .215]; phone = P + [.50, .012, .068]
    F = [(-.6, (-147, 2.6, 30)), (0, (-137, 2.2, 27)), (1.2, (-116, 1.2, 20.5)), (2.4, (-94, .2, 15.6)), (3.4, (-75, -.3, 14.0)), (4.4, (-56.5, -1.6, 14.5)), (5.2, (-44.2, -3.7, 15.0)), (5.9, (-36.2, -5.7, 14.75)), (6.4, (-32.4, -6.7, 13.85))]
    F = [(t, np.array(p, float)) for t, p in F] + [(6.75, E + [-.95, .06, .42]), (6.98, E + [-.16, .01, .05]), (7.12, E + [.02, 0, -.045]), (7.35, E), (LEN + .3, E)]
    t = np.array([k[0] for k in F]); V = PchipInterpolator(t, np.array([k[1] for k in F]), axis=0)(T); air = 1 - ss(5.9, 6.6, T); V = gaussian_filter1d(V, .03 / DT, axis=0, mode='nearest') * (1 - air[:, None]) + gaussian_filter1d(V, .24 / DT, axis=0, mode='nearest') * air[:, None]
    V += np.stack([0 * T, .10 * wob(T, .45, 21) * air, .08 * wob(T, .6, 22) * air], 1); sit = ss(7.3, 7.6, T)
    # standing: small shifts of weight, a step closer when the advertisement comes
    V += sit[:, None] * keys(T, [(7.3, (0, 0, 0)), (8.4, (.004, .002, -.003)), (9.55, (.006, 0, 0)), (9.8, (.030, .003, -.010)), (11.2, (.034, .002, -.008)), (11.55, (.012, -.004, .004)), (LEN, (.015, -.002, .002))], .05) + sit[:, None] * .0012 * np.stack([wob(T, .7, 5), wob(T, .6, 6), wob(T, .9, 7)], 1)
    v = np.gradient(V, DT, axis=0); sp = np.linalg.norm(v, axis=1); fly = 1 - ss(6.2, 6.95, T); G = lambda x, s: gaussian_filter1d(x, s / DT, mode='nearest')
    yaw = G(np.arctan2(v[:, 1], np.maximum(v[:, 0], .5)) * fly, .18); pit = G(np.arctan2(v[:, 2], np.hypot(v[:, 0], v[:, 1]) + .3) * fly, .18); bank = -np.arctan(np.clip(G(np.gradient(yaw, DT), .18) * np.minimum(sp, 20) / 11., -1.2, 1.2)) * air
    ly, lp = keys(T, [(-.2, 4), (1., 1), (2.2, -4), (3.2, 3), (4.2, 0), (5., 0)], .10), keys(T, [(-.2, -4), (1., -1), (2.4, 4), (3.6, 0), (5., -2)], .10); hy, hp = yaw + D(ly), pit * .75 + D(lp)
    to = phone + [0, 0, .012] - V; ty, tp = np.arctan2(to[:, 1], to[:, 0]), np.arctan2(to[:, 2], np.hypot(to[:, 0], to[:, 1])); far = ss(4.6, 5.8, T); near = ss(6.6, 7.6, T)
    frame_y, frame_p = D(np.interp(T, [6.8, 7.7], [0, 2.4])), D(np.interp(T, [6.8, 7.7], [6, 4.0]))       # the telephone sits below the middle, the street stays in the picture
    frame_y, frame_p = G(frame_y, .12), G(frame_p, .12)
    hy = hy * (1 - far) + (ty + frame_y) * far; hp = hp * (1 - far) + (tp + frame_p) * far; hy, hp = G(hy, .05), G(hp, .05); alive = np.where(T < 6, 1, .35)
    roll = bank * .35 + D(.5) * wob(T, .35, 3) * alive + D(keys(T, [(-.2, 0), (9.75, 0), (10.12, 13), (11.0, 13.5), (11.35, 0), (11.85, -9), (12.7, -9), (13.1, -2), (LEN, -2)], .045))
    head = frames(direction(hy + D(.30) * wob(T, .5, 1) * alive, hp + D(.25) * wob(T, .6, 2) * alive), roll); flare = D(20) * np.exp(-((T - 6.72) / .24) ** 2); body = frames(direction(yaw, pit * .6 + flare), bank)
    amp = keys(T, [(-.2, .9), (1.0, .85), (1.5, .16), (2.9, .14), (3.3, .8), (4.5, .8), (4.9, .2), (5.7, .22), (6.1, .60), (6.8, .60), (7.15, .30)], .08); fr = keys(T, [(-.2, 4.2), (1., 4.0), (1.5, 1.2), (2.9, 1.2), (3.3, 3.8), (4.5, 3.8), (4.9, 1.4), (5.7, 1.6), (6.1, 2.7), (7.2, 2.7)], .08); ph = np.cumsum(fr) * DT
    S = dict(eye=V, head=head, body=body, phase=ph, amp=amp, lens=keys(T, [(-.2, 16.5), (5.4, 16.5), (6.6, 20), (7.9, 44), (LEN, 46)], .10), focus=np.exp(keys(T, [(-.2, 4.), (5.6, 3.4), (6.6, .9), (7.2, np.log(.47)), (7.7, np.log(.435)), (LEN, np.log(.43))], .08)), stop=keys(T, [(-.2, 14), (6.4, 14), (7.6, 5.6), (LEN, 5.6)], .08), ev=keys(T, [(-.2, .30), (4.6, .42), (7.2, .75), (LEN, .75)], .1), close=ss(6.5, 7.3, T))
    tt = np.arange(round(LEN * FPS))[:, None] / FPS + np.array([-.5, 0, .5]) * SHUT; x = np.clip((tt - T[0]) / DT, 0, len(T) - 1.001); i = x.astype(int); f = x - i; O = {}
    for k, a in S.items(): g = f[(...,) + (None,) * (a.ndim - 1)]; O[k] = a[i] * (1 - g) + a[i + 1] * g
    for k in ('head', 'body'): a, l = unit(O[k][..., 0]), O[k][..., 1]; l = unit(l - a * (a * l).sum(-1, keepdims=True)); O[k] = np.stack([a, l, np.cross(a, l)], -1)
    O.update(fps=FPS, shut=SHUT, wings=tt[:, 1] < 7.25, layered=np.linalg.norm(O['eye'][:, 1] - E, axis=1) < 1.15); np.savez(B + '/track.npz', **O)
    e = O['eye'][:, 1]; h = O['head'][:, 1]; turn = np.degrees(np.arccos(np.clip((np.einsum('nij,nij->n', h[1:], h[:-1]) - 1) / 2, -1, 1))); acc = np.linalg.norm(np.diff(e, 2, axis=0), axis=1) * FPS ** 2
    print('frames', len(e), 'speed', ' '.join('%.0f:%.0f' % (s, np.interp(s, T, sp)) for s in range(0, 8)), '| head turn max %.1f deg/frame at %.2fs | pull max %.0f m/s2 at %.2fs | bank %.0f' % (turn.max(), turn.argmax() / FPS, acc.max(), acc.argmax() / FPS, np.degrees(np.abs(bank).max())))


GLOW = dict(load=.50, ad1=1.25, ad2=1.7, ad3=1.7)                          # white pages need less light than dark ones


def screen(t):
    """What the telephone shows at time t."""
    if t < 8.3: return 'load_%d' % (1 + int(max(t, 0) / .42) % 3)
    if t < 9.45: return 'load_%d' % (1 + int((t - 8.3) / .42) % 3)
    for n, a, b in (('ad1', 9.45, 11.45), ('ad2', 11.45, 12.95), ('ad3', 12.95, 99)):
        if t < b: return '%s_%d' % (n, 59 - int(t - a))


if __name__ == '__main__': main(sys.argv[1])
