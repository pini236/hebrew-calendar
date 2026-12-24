"""python shoot.py BUILD_DIR FRAMES SPP SCALE OUTDIR    One case in a run: frames of other cases than the first are left out. FRAMES: 'all', 'a-b/step', or a comma list. Layers w (world) and b (her, and what stands close by), then the finished picture. Finished frames are skipped."""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib, cases, ir, ledge, logan, macaw, bird, grade, flight, cv2
B_, which, SPP, K, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), float(sys.argv[4]), sys.argv[5]; os.makedirs(out, exist_ok=True)
T = dict(np.load(B_ + '/track.npz')); FPS = int(T['fps']); N = len(T['eye'])
if which == 'all': ids = [i for q in (0, 4, 2, 6, 1, 3, 5, 7) for i in range(q, N, 8)]
elif '-' in which: a, st = (which.split('/') + ['1'])[:2]; a, b = map(int, a.split('-')); ids = range(a, min(b + 1, N), int(st))
else: ids = [int(v) for v in which.split(',')]
name = flight.where(ids[0])[0]; ids = [i for i in ids if flight.where(i)[0] == name and not os.path.exists(f'{out}/p{i:04d}.png')]
if not ids: sys.exit()
AIR = dict(b=6e-4, h=150, amb=(.20, .25, .34), sunc=(2.3, 1.55, .92), s=sun_vec(*ir.SUN), disc=170., rays=.10); c = cases.SC[name]; AIR.update(c['air']); ir.LIT[:], ir.LAMP[0] = c['lit'][:3], c['lit'][3]
sc = reset(SPP, int(1080 * K) // 2 * 2, int(1920 * K) // 2 * 2); sc.cycles.volume_bounces = 0; W_, H_ = sc.render.resolution_x, sc.render.resolution_y; sc.render.use_persistent_data = True; ir.town(light=c['light']); old = set(sc.objects)
tel = ledge.build(c['at'], f'{B_}/screens/{c["ui"]}.png', c['k'], c['place'], c['side']); 
if c.get('lamp'): cases.lamp(c)
near = [o for o in sc.objects if o not in old and o.type == 'MESH']; pic = [n for n in bpy.data.materials['screen'].node_tree.nodes if n.type == 'TEX_IMAGE'][0]; glow = [n for n in bpy.data.materials['screen'].node_tree.nodes if n.type == 'EMISSION'][0]
cam = camera(); Lg = logan.Logan(); Wh = macaw.Whole(Lg.wo); own = [*Lg.wo.values()]
for o in (Lg.bk, Lg.breast, *Lg.feet.values()): o.hide_render = True
rest = [o for o in sc.objects if o.type == 'MESH' and o not in own and o not in Wh.o and o not in near and o not in (Lg.bk, Lg.breast, *Lg.feet.values())]; R0 = Matrix(((0, 0, -1), (-1, 0, 0), (0, 1, 0)))
sc.view_layers[0].use_pass_mist = True; f = sc.render.image_settings; f.media_type = 'MULTI_LAYER_IMAGE'; f.file_format, f.color_depth, f.exr_codec = 'OPEN_EXR_MULTILAYER', '16', 'ZIP'; sc.render.use_file_extension = False; sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = .30
t0 = time.time(); done = 0
for i in ids:
    png = f'{out}/p{i:04d}.png'
    if os.path.exists(png): continue
    t = flight.where(i)[1]; fog = float(T['fog'][i, 1])
    if fog > .9985: cv2.imwrite(png, grade.inside(i, W_, H_)); continue                 # nothing to see but cloud
    cam.animation_data_clear(); cam.data.animation_data_clear(); q0 = None; tag = f'{out}/{os.getpid()}'
    for j, u in enumerate((-.15, 0, .15)):
        q = (Matrix(T['head'][i, j]) @ R0).to_quaternion()
        if q0 and q.dot(q0) < 0: q.negate()
        q0 = q; cam.location, cam.rotation_quaternion = T['eye'][i, j], q; cam.keyframe_insert('location', frame=i + u); cam.keyframe_insert('rotation_quaternion', frame=i + u)
    cam.data.fisheye_lens = float(T['lens'][i, 1]); cam.data.dof.focus_distance, cam.data.dof.aperture_fstop = float(T['focus'][i, 1]), float(T['stop'][i, 1]); wings, layered = bool(T['wings'][i]), bool(T['layered'][i])
    if wings: arms = [{k: bird.arm(float(T['phase'][i, j]), float(T['amp'][i, j]), .16, 1.45) for k in (1, -1)} for j in range(3)]; Lg.set(T['eye'][i], T['body'][i], T['body'][i], arms, float(T['shut']) / 2); Wh.set(i, T['eye'][i], T['body'][i])
    pg, k = flight.screen(name, t); pic.image = bpy.data.images.load(f'{B_}/screens/{pg}.png', check_existing=True); glow.inputs[1].default_value = k * 2. ** (flight.EV[name][2] - float(T['ev'][i, 1]) if layered else 0.); cases.hour(name, t, AIR); ir.live(t + flight.CLOCK[name]); sc.cycles.seed = i * 7 + 1; sc.frame_set(i); two = wings or layered
    for o in [*own, *Wh.o]: o.hide_render = not wings
    for q in 'wb' if two else 'w':
        for o in own: o.visible_camera = q == 'b'
        for o in near: o.visible_camera = (q == 'b') == layered
        for o in rest: o.visible_camera = q == 'w'
        blur = q == 'w' and layered and float(T['close'][i].min()) > .999; sc.render.resolution_percentage = 50 if blur else 100      # the street is out of focus now: half the size is enough
        sc.cycles.samples = SPP if q == 'w' else round(SPP * (1.7 if layered else 3))        # her soft edges are pure alpha, nothing smooths them later
        sc.render.film_transparent = q == 'b'; f.color_mode = 'RGBA' if q == 'b' else 'RGB'; sc.render.filepath = f'{tag}{q}.exr'; bpy.ops.render.render(write_still=True)
    im = grade.finish(f'{tag}w.exr', f'{tag}b.exr' if two else None, T['eye'][i, 1], T['head'][i, 1], float(T['lens'][i, 1]), AIR, float(T['ev'][i, 1]), seed=i, close=float(T['close'][i, 1]), fog=fog, cap=12. if name == 'friday' and layered else None); cv2.imwrite(png + '.part.png', im); os.replace(png + '.part.png', png); done += 1; print(f'@@ {i} {done} avg {(time.time() - t0) / done:.1f}s', flush=True)
