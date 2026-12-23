"""python view.py OUTDIR VIEWS [SCALE] [SPP]    steps 2 and 3: the hero from outside, the town from a few places, each through the whole finishing chain."""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib, ir, ledge, logan, macaw, bird, grade, cv2
out, views = sys.argv[1], sys.argv[2].split(','); K = float(sys.argv[3]) if len(sys.argv) > 3 else .4; SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 12; os.makedirs(out, exist_ok=True)
D = np.radians


def frame(yaw, pitch, roll=0.):
    f = np.array([np.cos(pitch) * np.cos(yaw), np.cos(pitch) * np.sin(yaw), np.sin(pitch)]); l = unit(np.cross([0, 0, 1.], f)); u = np.cross(f, l); c, s = np.cos(roll), np.sin(roll); return np.stack([f, l * c + u * s, u * c - l * s], -1)


AIR = dict(b=6e-4, h=150, amb=(.20, .25, .34), sunc=(2.3, 1.55, .92), s=sun_vec(*ir.SUN), disc=170., rays=.10)
# name: eye, head yaw/pitch, body yaw/pitch/bank, lens, exposure, wing phase (None: no hero), look at the dove from outside
V = dict(street=((-40, 1.2, 15.5), (1, -8), (0, -4, 7), 16.5, .35, .12), roofs=((-70, 6, 27.), (-6, -10), (0, -6, -10), 18.5, .4, .62), low=((4, -.6, 6.2), (3, 6), (0, 2, 0), 22., .6, None), dove=((-24., 1.8, 12.4), (0, 0), (0, 0, 0), 40., .5, .10))
P = np.array([-30., -6.95, 12.6]); E = P + [0, .02, .235]
G = lambda ui, k, light, ev, air, flower=((.50, .012, .016), (.72, .05, .05)), lit=(.16, 1.6, .07, 0.): (ui, k, light, ev, air, flower, lit)
DAY, NIGHT = AIR, dict(AIR, b=5e-4, amb=(.030, .045, .085), sunc=(.10, .08, .10), disc=0., rays=0., s=sun_vec(math.radians(4), math.radians(-5)))
SC = dict(load=G('load', 1.5, None, .75, DAY), fast=G('ad1', 1.3, None, .75, DAY), friday=G('st_table', 1.5, (math.radians(10), math.radians(24), 6.5, .16, (1., .92, .80), 1.0, .7, (7, 7, 7)), .15, dict(AIR, s=sun_vec(math.radians(10), math.radians(24)), amb=(.30, .40, .56)), ((.62, .60, .56), (.82, .80, .74))),
          group=G('group', .085, (math.radians(4), math.radians(-5), .0001, .36, (1, 1, 1), 1.2, .3, (.03, .03, .05)), 3.1, NIGHT, lit=(.42, .42, .002, 6.)), quiet=G('l_fast', 1.2, (math.radians(3), math.radians(4.), 4.2, .24, (1., .66, .42), 1.6, .8, (4.2, 2.9, 2.3)), .75, dict(AIR, sunc=(2.3, 1.25, .62), s=sun_vec(math.radians(3), math.radians(4)))))
for n_ in SC: V[n_] = (tuple(E + np.array([.06, .02, -.02])), (.5, -14.5), (0, 0, 0), 46., SC[n_][3], None)
shot = views[0] if views[0] in SC else None
sc = reset(SPP, int(1080 * K), int(1920 * K)); sc.cycles.volume_bounces = 0;  t0 = time.time(); 
if shot: ir.LIT[:] = SC[shot][6][:3]; ir.LAMP[0] = SC[shot][6][3]
ir.town(light=SC[shot][2] if shot else None)
old = set(sc.objects)
if shot: AIR = SC[shot][4]; sc.world.mist_settings.depth = 1500.; tel = ledge.build(P, os.environ['BD'] + f'/screens/{os.environ.get("UI", SC[shot][0])}.png', SC[shot][1], flower=SC[shot][5])
if shot == 'group':                                                       # the lamp of the room behind the balcony door
    A = bpy.data.lights.new('room lamp', 'AREA'); A.shape, A.size, A.size_y, A.energy, A.color = 'RECTANGLE', .9, 2., .62, (1., .60, .30); o = obj(A, 'room lamp'); o.location = P + [.15, -1.65, .1]; o.rotation_euler = (Vector((*P,)) + Vector((.45, 0, .1)) - o.location).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
near = [o for o in sc.objects if o not in old and o.type == 'MESH']
print('@@ town', round(time.time() - t0), flush=True)
cam = camera(); Lg = logan.Logan(); Wh = macaw.Whole(Lg.wo); own = [*Lg.wo.values(), Lg.bk, Lg.breast, *Lg.feet.values()]; Lg.breast.hide_render = True
for f in Lg.feet.values(): f.hide_render = True
rest = [o for o in sc.objects if o.type == 'MESH' and o not in own and o not in Wh.o and o not in near]; R0 = Matrix(((0, 0, -1), (-1, 0, 0), (0, 1, 0)))
sc.view_layers[0].use_pass_mist = True; f = sc.render.image_settings; f.media_type = 'MULTI_LAYER_IMAGE'; f.file_format, f.color_depth, f.exr_codec = 'OPEN_EXR_MULTILAYER', '16', 'DWAA'; sc.render.use_file_extension = False; sc.render.use_motion_blur = False
for n in views:
    eye, hd, bd, ln, ev, ph = V[n]; eye = np.array(eye, float); H, B = frame(*D(hd)), frame(*D(bd)); outside = n == 'dove'; be = eye + np.array([1.62, .06, -.03]) if outside else eye; BB = frame(D(150), D(6), D(-14)) if outside else B
    cam.location, cam.rotation_quaternion = eye, (Matrix(H) @ R0).to_quaternion(); cam.data.fisheye_lens = ln; cam.data.dof.focus_distance, cam.data.dof.aperture_fstop = (1.6 if outside else .43 if shot else 60.), 5.6 if shot else 14.
    if ph is not None: a = {k: bird.arm(ph, .9 if not outside else .8, .16, .98 if outside else 1.45) for k in (1, -1)}; Lg.set([be] * 3, [BB if outside else H] * 3, [BB] * 3, [a] * 3, 1.); Wh.set(1, [be] * 3, [BB] * 3); sc.frame_set(1)
    for q in 'wb' if ph is not None or shot else 'w':
        for o in own: o.visible_camera = q == 'b'
        for o in Wh.o: o.visible_camera = q == 'b' and outside; o.hide_render = q == 'b' and not outside or ph is None
        for o in Lg.wo.values(): o.hide_render = ph is None
        Lg.bk.hide_render = True                                              # so close to the eye it is only a blur
        for o in near: o.visible_camera = q == 'b'
        for o in rest: o.visible_camera = q == 'w'
        sc.render.film_transparent = q == 'b'; f.color_mode = 'RGBA' if q == 'b' else 'RGB'; sc.cycles.samples = SPP; sc.render.filepath = f'{out}/{n}_{q}.exr'; bpy.ops.render.render(write_still=True)
    cv2.imwrite(f'{out}/{n}.png', grade.finish(f'{out}/{n}_w.exr', f'{out}/{n}_b.exr' if ph is not None or shot else None, eye, H, ln, AIR, ev, depth=1500. if shot else 20000.)); print('@@', n, round(time.time() - t0), flush=True)
