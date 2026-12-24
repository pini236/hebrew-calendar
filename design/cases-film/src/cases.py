"""The four balconies: where, when, in what light, and what stands on them."""
from lib import *
D = math.radians
SC = dict(
    fast=dict(at=(-30., -6.95, 12.6), side=-1, place='fast', ui='ad1', k=1.3, ev=.75, light=None, air={}, lit=(.16, 1.6, .07, 0.)),
    friday=dict(at=(64., -7.45, 9.6), side=-1, place='friday', ui='st_table', k=1.5, ev=.15, light=(D(10), D(24), 6.5, .16, (1., .92, .80), 1.0, .7, (7, 7, 7)), air=dict(s=sun_vec(D(10), D(24)), amb=(.30, .40, .56)), lit=(.16, 1.6, .07, 0.)),
    group=dict(at=(18., -7.45, 15.8), side=-1, place='group', ui='group', k=.085, ev=3.1, light=(D(4), D(-5), .0001, .36, (1, 1, 1), 1.2, .3, (.03, .03, .05)), air=dict(b=5e-4, amb=(.018, .027, .052), sunc=(.022, .018, .022), disc=0., rays=0., s=sun_vec(D(4), D(-5))), lit=(.42, .42, .002, 6.), lamp=5.0),
    quiet=dict(at=(120., -6.95, 12.7), side=-1, place='quiet', ui='l_fast', k=1.35, ev=.75, light=(D(3), D(4.), 4.2, .24, (1., .66, .42), 1.6, .8, (4.2, 2.9, 2.3)), air=dict(sunc=(2.3, 1.25, .62), s=sun_vec(D(3), D(4))), lit=(.16, 1.6, .07, 0.)))


def lamp(c):
    """The lamp of the room behind the balcony door."""
    y = bpy.context.scene.cycles; y.max_bounces, y.transmission_bounces = 14, 12   # glass, tea, glass again
    P = np.array(c['at']); A = bpy.data.lights.new('room lamp', 'AREA'); A.shape, A.size, A.size_y, A.energy, A.color = 'RECTANGLE', .9, 2., c['lamp'], (1., .68, .40); o = obj(A, 'room lamp'); o.location = P + [.15, 1.65 * c['side'], .1 + .5]; o.rotation_euler = (Vector((*P,)) + Vector((.5, 0, .05)) - o.location).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
    # the second light of the room, low behind the glass: tea is seen by the light that comes through it
    K = bpy.data.lights.new('through the tea', 'AREA'); K.shape, K.size, K.size_y, K.energy, K.color = 'RECTANGLE', .12, .22, c['lamp'] * .2, (1., .72, .42); k = obj(K, 'through the tea'); k.location = P + [.95, .34 * c['side'], .16]; k.rotation_euler = (Vector((*P,)) + Vector((.556, .026 * -c['side'] * -1, .05)) - k.location).to_track_quat('-Z', 'Y').to_euler(); k.visible_camera = False


def hour(n, t, air):
    """Friday: while he looks for the time, the time passes. The sun goes down over the table."""
    if n != 'friday': return
    import ir
    q = float(np.clip((t - 4.2) / 6.8, 0, 1)); q = q * q * (3 - 2 * q); az, el = D(10), D(24 - 19.5 * q); L = lambda a, b: tuple(np.array(a) * (1 - q) + np.array(b) * q)
    ir.sun(az, el, 6.5 - 1.7 * q, L((1., .92, .80), (1., .64, .38))); air.update(s=sun_vec(az, el), amb=L((.30, .40, .56), (.20, .24, .34)), sunc=L((2.3, 1.55, .92), (2.3, 1.30, .66)))
