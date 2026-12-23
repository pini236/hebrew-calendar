"""python bench.py OUT WHAT [SCALE] [SPP]    one thing alone in the open air, close by: cars, flower, dove, challah, tea."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib, ir, ledge, vehicle, grade, cv2, logan, macaw, bird
import props
out, what = sys.argv[1], sys.argv[2]; K = float(sys.argv[3]); SPP = int(sys.argv[4]); os.makedirs(out, exist_ok=True); land = what == 'cars'; w, h = (1500, 1000) if land else (1200, 1200)
sc = reset(SPP, int(w * K), int(h * K)); az, el = math.radians(35), math.radians(16); sky(az, el, 5.5, .22, (1., .86, .68), 1.2, .6, (5, 5, 5)); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.clip_start = .01
def look(e, t, lens, f=8.): e, t = Vector(e), Vector(t); cam.location = e; cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = (t - e).to_track_quat('-Z', 'Y'); cam.data.lens = lens; cam.data.dof.use_dof = True; cam.data.dof.focus_distance = (t - e).length; cam.data.dof.aperture_fstop = f
ev = .3
if what == 'cars':
    ir.quad('road', -60, 60, -60, 60, 0, ir.road())
    for i, (k, c, on, p, a) in enumerate([('hatch', 1, 0, (0, 0), 0), ('van', 4, 0, (-.6, 3.0), 0), ('hatch', 3, 1, (.3, -2.9), math.pi), ('van', 0, 0, (6.6, .1), 0), ('hatch', 5, 0, (6.4, 3), math.pi)]):
        for m in vehicle.car(k, c, on): obj(m, None, Matrix.Translation((*p, 0)) @ Matrix.Rotation(a, 4, 'Z'))
    look((-7.2, -3.6, 3.1), (.9, .5, .6), 32, 14)
elif what == 'dove':
    ir.quad('road', -60, 60, -60, 60, -3, ir.road()); Lg = logan.Logan(); W = macaw.Whole(Lg.wo); I = np.eye(3); a = {k: bird.arm(.10, .8, .16, .98) for k in (1, -1)}; Lg.set([np.zeros(3)] * 3, [I] * 3, [I] * 3, [a] * 3, 1.); W.set(1, [np.zeros(3)] * 3, [I] * 3); sc.frame_set(1); Lg.bk.hide_render = Lg.breast.hide_render = True
    for f in Lg.feet.values(): f.hide_render = True
    for o in [*W.o]: o.visible_camera = True
    look((.42, .62, .06), (-.09, 0, -.02), 62, 11)
else: props.bench(what, look)
f = sc.render.image_settings; f.media_type = 'MULTI_LAYER_IMAGE'; f.file_format = 'OPEN_EXR_MULTILAYER'; sc.render.use_file_extension = False; sc.render.use_motion_blur = False; sc.render.filepath = f'{out}/{what}.exr'; bpy.ops.render.render(write_still=True)
c, _, _ = grade.read(f'{out}/{what}.exr'); cv2.imwrite(f'{out}/{what}.png', (grade.agx(grade.glare((c * 2 ** ev).astype(np.float32)).astype(np.float32)).clip(0, 1)[..., ::-1] * 255).astype(np.uint8))
