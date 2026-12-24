"""One line of flight, baked for every frame. python flight.py BUILD_DIR -> track.npz
Four balconies on one street. She comes down to each, looks at somebody's telephone, and leaves into a cloud; the cloud hides the change of day.
Every case keeps its own clock t, from 0; frame numbers run through the whole film."""
import os, sys
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d
FPS, DT, SHUT = 24, 1 / 480, .30 / 24
D = np.radians
ORDER = ('fast', 'friday', 'group', 'quiet')
LAND = dict(fast=7.35, friday=3.95, group=3.95, quiet=3.95)      # she stands
GO = dict(fast=15.5, friday=12.7, group=13.3, quiet=12.0)        # she jumps
LEN = dict(fast=17.25, friday=14.5, group=15.0, quiet=18.75)
START = {n: sum(round(LEN[k] * FPS) for k in ORDER[:i]) for i, n in enumerate(ORDER)}
TOTAL = sum(round(v * FPS) for v in LEN.values())
# what the telephone shows, from when, and how strongly it glows
W_ = lambda a, s, k=1.: (a, s, k)
SHOW = dict(
    fast=[W_(.42 * i, 'load_%d' % (1 + i % 3), .50) for i in range(23)] + [W_(9.45 + i, 'ad1_%d' % (59 - i), 1.25) for i in (0, 1)] + [W_(11.45 + i, 'ad2_%d' % (59 - i), 1.7) for i in (0, 1)] + [W_(12.95 + i, 'ad3_%d' % (59 - i), 1.7) for i in (0, 1, 2)],
    friday=[W_(0, 'st_mazal', 1.7), W_(5.1, 'st_cart', 1.7), W_(6.35, 'st_kugel', 1.6), W_(7.7, 'st_table', 1.5), W_(10.5, 'dark', 0.)],
    group=[W_(0, 'group_0', .085)] + [W_(a, 'group_%d' % (i + 1), .085) for i, a in enumerate((4.75, 5.2, 5.85, 6.6, 7.2, 7.75, 8.3))] + [W_(a, 'calls_%d' % (i + 1), .10) for i, a in enumerate((9.2, 9.65, 10.0, 10.3, 10.6))] + [W_(11.4, 'block', .10)],
    quiet=[W_(0, 'l_fast', 1.35), W_(6.2, 'l_candle', 1.35), W_(8.6, 'l_omer', 1.35)])


CLOCK = dict(fast=0., friday=31., group=57., quiet=83.)           # the street goes on living between the cases


def where(i):
    """Film frame -> case, its own time."""
    for n in reversed(ORDER):
        if i >= START[n]: return n, (i - START[n]) / FPS
def screen(n, t): return [s for s in SHOW[n] if s[0] <= t + 1e-6][-1][1:]


def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def keys(T, K, smooth=0.):
    o = PchipInterpolator([k[0] for k in K], np.array([k[1] for k in K], float), axis=0)(np.clip(T, K[0][0], K[-1][0])); return gaussian_filter1d(o, smooth / DT, axis=0, mode='nearest') if smooth else o
def wob(T, f, seed): g = np.random.default_rng(seed); return sum(np.sin(2 * np.pi * f * g.uniform(.6, 1.6) * T + g.uniform(0, 6.28)) for _ in range(5)) / 2.2
def frames(fwd, roll):
    f = unit(fwd); l = unit(np.cross([0, 0, 1.], f)); u = np.cross(f, l); c, s = np.cos(roll)[:, None], np.sin(roll)[:, None]; return np.stack([f, l * c + u * s, u * c - l * s], -1)
def direction(y, p): return np.stack([np.cos(p) * np.cos(y), np.cos(p) * np.sin(y), np.sin(p)], -1)


# small acts while she stands: time, tilt of the head in degrees
TILT = dict(fast=[(9.75, 0), (10.12, 13), (11.0, 13.5), (11.35, 0), (11.85, -9), (12.7, -9), (13.1, -2), (15.4, -2)],
            friday=[(4.9, 0), (5.25, -8), (6.2, -8), (6.55, 11), (7.5, 11), (7.85, 0), (10.7, 0), (11.1, 8), (12.5, 8)],
            group=[(5.7, 0), (6.05, 9), (6.5, 9), (6.72, -5), (8.15, -5), (8.4, 6), (9.1, 6), (9.4, 0), (11.4, 0), (11.75, -9), (13.1, -9)],
            quiet=[(4.5, 0), (6.1, 0), (6.6, 4), (8.4, 4), (9.0, -2), (11.8, -2)])
EV = dict(fast=(.30, .42, .75), friday=(.05, .05, .45), group=(3.1, 3.1, 3.1), quiet=(.50, .55, .75))      # above the street, coming in, standing
STAND_LENS = 46.


def bake(n):
    from cases import SC
    T = np.arange(-.2, LEN[n] + .2, DT); P = np.array(SC[n]['at']); E = P + [.06, .04, .215]; phone = P + [.50, .012, .068]; a, b = LAND[n], GO[n]; end = LEN[n] + .3; r = T - a; g = T - b; last = n == 'quiet'
    if n == 'fast': F = [(-.6, (-147, 2.6, 30)), (0, (-137, 2.2, 27)), (1.2, (-116, 1.2, 20.5)), (2.4, (-94, .2, 15.6)), (3.4, (-75, -.3, 14.0)), (4.4, (-56.5, -1.6, 14.5)), (5.2, (-44.2, -3.7, 15.0)), (5.9, (-36.2, -5.7, 14.75)), (6.4, (-32.4, -6.7, 13.85))]
    else: F = [(a - 4.4, E + [-72, 8.5, 29]), (a - 3.8, E + [-61, 8., 21]), (a - 3.0, E + [-46, 7.2, 12.0]), (a - 2.2, E + [-28.5, 5.4, 5.2]), (a - 1.45, E + [-13., 2.6, 2.3]), (a - .95, E + [-4.6, .55, 1.25])]
    F = [(t, np.array(p, float)) for t, p in F] + [(a - .6, E + [-.95, .06, .42]), (a - .37, E + [-.16, .01, .05]), (a - .23, E + [.02, 0, -.045]), (a, E), (b - .16, E), (b, E + [-.03, 0, -.045])]
    F += [(b + .16, E + [-.02, .16, .20]), (b + .42, E + [.35, 1.05, .95]), (b + .8, E + [3.4, 2.9, 2.5]), (b + 1.3, E + [11., 4.6, 6.6])]
    F += [(b + 2.2, E + [29, 6.3, 17]), (b + 3.4, E + [54, 6.8, 29]), (b + 5., E + [84, 6.9, 35]), (b + 7.4, E + [122, 6.9, 38])] if last else [(b + 1.9, E + [22, 5.6, 14.5]), (b + 2.6, E + [36, 6, 24])]
    t = np.array([k[0] for k in F]); V = PchipInterpolator(t, np.array([k[1] for k in F]), axis=0)(T); air = 1 - ss(-1.45, -.75, r) + ss(.3, 1., g); G = lambda x, s: gaussian_filter1d(x, s / DT, axis=0, mode='nearest')
    V = G(V, .03) * (1 - air[:, None]) + G(V, .24) * air[:, None]; V += np.stack([0 * T, .10 * wob(T, .45, 21) * air, .08 * wob(T, .6, 22) * air], 1); sit = ss(-.05, .25, r) * (1 - ss(-.3, -.1, g))
    lean = [(8.4, (.004, .002, -.003)), (9.55, (.006, 0, 0)), (9.8, (.030, .003, -.010)), (11.2, (.034, .002, -.008)), (11.55, (.012, -.004, .004)), (15.4, (.015, -.002, .002))] if n == 'fast' else dict(friday=[(6.3, (.004, .002, 0)), (6.6, (.022, .003, -.006)), (7.6, (.024, .002, -.004)), (8.1, (.074, -.004, -.018)), (10.35, (.080, -.004, -.020)), (10.95, (.010, .002, .004))], group=[(4.6, (.010, .002, 0)), (5.2, (.060, .002, -.014)), (6.6, (.070, .001, -.016)), (6.72, (.046, 0, -.010)), (7.3, (.068, 0, -.016)), (8.2, (.072, 0, -.016)), (8.36, (.044, 0, -.010)), (9.2, (.066, 0, -.014)), (10.9, (.074, .002, -.018)), (11.35, (-.004, 0, .003))], quiet=[(4.6, (.060, .001, -.012)), (6.0, (.066, .001, -.012)), (8.6, (.072, .002, -.014)), (11.8, (.078, .002, -.014))])[n]
    V += sit[:, None] * keys(T, [(a - .05, (0, 0, 0))] + lean, .05) + sit[:, None] * .0012 * np.stack([wob(T, .7, 5), wob(T, .6, 6), wob(T, .9, 7)], 1)
    v = np.gradient(V, DT, axis=0); sp = np.linalg.norm(v, axis=1); fly = 1 - ss(-1.15, -.4, r) + ss(.25, .8, g)
    yaw = G(np.arctan2(v[:, 1], np.maximum(v[:, 0], .5)) * fly, .18); pit = G(np.arctan2(v[:, 2], np.hypot(v[:, 0], v[:, 1]) + .3) * fly, .18); yaw, pit = yaw * (1 - .55 * ss(0, .2, g)), pit * (1 - .45 * ss(0, .2, g)); bank = -np.arctan(np.clip(G(np.gradient(yaw, DT), .18) * np.minimum(sp, 20) / 11., -1.2, 1.2)) * air
    if n == 'fast': ly, lp = keys(T, [(-.2, 4), (1., 1), (2.2, -4), (3.2, 3), (4.2, 0), (5., 0)], .10), keys(T, [(-.2, -4), (1., -1), (2.4, 4), (3.6, 0), (5., -2)], .10)
    else: ly, lp = keys(T, [(-.2, -3), (1., 3), (2., 0)], .10), keys(T, [(-.2, 9), (1., 7), (2., 0)], .10)
    if last: lp = lp + keys(T, [(b, 0), (b + 1.5, 2), (b + 3., 11), (b + 6.4, 14)], .3)
    hy, hp = yaw + D(ly), pit * .75 + D(lp)
    to = phone + [0, 0, .012] - V; ty, tp = np.arctan2(to[:, 1], to[:, 0]), np.arctan2(to[:, 2], np.hypot(to[:, 0], to[:, 1])); far = G(ss(-2.75, -1.55, r) * (1 - ss(-.12, .30, g)), .04); late = b - .12
    ty, tp = np.where(T > late, np.interp(late, T, ty), ty), np.where(T > late, np.interp(late, T, tp), tp)               # once she jumps she no longer looks at it
    fy, fp = G(D(np.interp(r, [-.55, .35], [0, 2.4])), .12), G(D(np.interp(r, [-.55, .35], [6, 1.2 if last else 4.0])), .12)            # the telephone sits below the middle, the street stays in the picture
    hy = G(hy * (1 - far) + (ty + fy) * far, .05); hp = G(hp * (1 - far) + (tp + fp) * far, .05); alive = .35 + .65 * np.clip(1 - ss(-1.4, -1.3, r) + ss(.2, .4, g), 0, 1)
    roll = bank * .35 + D(.5) * wob(T, .35, 3) * alive + D(keys(T, [(a - 1, 0)] + TILT[n] + [(b + .1, TILT[n][-1][1]), (b + .4, 0)], .045))
    head = frames(direction(hy + D(.30) * wob(T, .5, 1) * alive, hp + D(.25) * wob(T, .6, 2) * alive), roll); flare = D(20) * np.exp(-((r + .63) / .24) ** 2); body = frames(direction(yaw, pit * .6 + flare), bank)
    A = [(-.2, .9), (1.0, .85), (1.5, .16), (2.9, .14), (3.3, .8), (4.5, .8), (4.9, .2)] if n == 'fast' else [(-.2, .14), (.9, .16), (1.3, .7), (1.9, .7), (2.2, .2)]
    R = [(-.2, 4.2), (1., 4.0), (1.5, 1.2), (2.9, 1.2), (3.3, 3.8), (4.5, 3.8), (4.9, 1.4)] if n == 'fast' else [(-.2, 1.2), (.9, 1.2), (1.3, 3.6), (1.9, 3.6), (2.2, 1.4)]
    amp = keys(T, A + [(a - 1.65, .22), (a - 1.25, .60), (a - .55, .60), (a - .2, .30), (b - .1, .75), (b + 1.6, .75)] + ([(b + 2.6, .7), (b + 3.2, .18), (b + 7., .16)] if last else []), .08)
    fr = keys(T, R + [(a - 1.65, 1.6), (a - 1.25, 2.7), (a - .15, 2.7), (b - .1, 3.0), (b + 1.6, 3.2)] + ([(b + 2.6, 3.0), (b + 3.2, 1.2), (b + 7., 1.2)] if last else []), .08); ph = np.cumsum(fr) * DT; ph = np.where(g > -.12, ph - np.interp(-.12, g, ph) + np.floor(np.interp(-.12, g, ph)) + .02, ph)
    e0, e1, e2 = EV[n]; out_ = min(b + 1.2, end)
    S = dict(eye=V, head=head, body=body, phase=ph, amp=amp, lens=keys(T, [(-.2, 16.5), (a - 1.95, 16.5), (a - .75, 20), (a + .55, 44), (b - .1, STAND_LENS), (b + .75, 19), (b + 1.5, 16.5), (b + 7, 16.5)], .10), focus=np.exp(keys(T, [(-.2, 4.), (a - 1.75, 3.4), (a - .75, .9), (a - .15, np.log(.47)), (a + .35, np.log(.435)), (b - .05, np.log(.43)), (b + .45, .7), (b + 1.2, 3.6), (b + 7, 4.)], .08)), stop=keys(T, [(-.2, 14), (a - .95, 14), (a + .25, 5.6), (b, 5.6), (b + .5, 14), (b + 7, 14)], .08), ev=keys(T, [(-.2, e0), (a - 2.75, e1), (a - .15, e2)] + ([(7.7, e2), (11., 1.15), (b, 1.15)] if n == 'friday' else [(b, e2)]) + [ (b + 1.2, e1), (b + 7, e0)], .1), close=ss(-.85, -.05, r) * (1 - ss(0., .45, g)),
             fog=(0 if n == 'fast' else 1 - ss(.0, .95, T)) + (0 if last else ss(b + .95, b + 1.68, T)))
    near = ss(.2, .45, r) * (1 - ss(-.2, -.05, g)); S['focus'] = S['focus'] * (1 - near) + .93 * np.linalg.norm(to, axis=1) * near      # the eye stays on the screen when she leans in
    N = round(LEN[n] * FPS); tt = np.arange(N)[:, None] / FPS + np.array([-.5, 0, .5]) * SHUT; x = np.clip((tt - T[0]) / DT, 0, len(T) - 1.001); i = x.astype(int); f = x - i; O = {}
    for k, q in S.items(): w = f[(...,) + (None,) * (q.ndim - 1)]; O[k] = q[i] * (1 - w) + q[i + 1] * w
    for k in ('head', 'body'): q, l = unit(O[k][..., 0]), O[k][..., 1]; l = unit(l - q * (q * l).sum(-1, keepdims=True)); O[k] = np.stack([q, l, np.cross(q, l)], -1)
    O.update(wings=(tt[:, 1] < a - .1) | (tt[:, 1] > b - .06), layered=np.linalg.norm(O['eye'][:, 1] - E, axis=1) < 1.15)
    e = O['eye'][:, 1]; h = O['head'][:, 1]; turn = np.degrees(np.arccos(np.clip((np.einsum('nij,nij->n', h[1:], h[:-1]) - 1) / 2, -1, 1))); acc = np.linalg.norm(np.diff(e, 2, axis=0), axis=1) * FPS ** 2
    print('%-6s frames %4d from %4d | speed ' % (n, N, START[n]), ' '.join('%.0f:%.0f' % (s, np.interp(s, T, sp)) for s in range(0, int(LEN[n]) + 1)), '| turn max %.1f deg at %.2f | pull max %.0f at %.2f | bank %.0f' % (turn.max(), turn.argmax() / FPS, acc.max(), acc.argmax() / FPS, np.degrees(np.abs(bank).max())))
    return O


def main(B):
    X = [bake(n) for n in ORDER]; np.savez(B + '/track.npz', fps=FPS, shut=SHUT, **{k: np.concatenate([x[k] for x in X]) for k in X[0]}); print('film', TOTAL, 'frames', TOTAL / FPS, 's')


if __name__ == '__main__': main(sys.argv[1])
