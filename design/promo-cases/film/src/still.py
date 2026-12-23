"""python still.py SHOT OUTDIR [SCALE] [SPP]    one frame through the whole chain: world layer, hero layer, finishing."""
import sys, os; sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import room, phone, finish
S = os.environ['PROMO_WORK']; UI = S + '/c-ui/%s.jpg'
name, out = sys.argv[1], sys.argv[2]; K = float(sys.argv[3]) if len(sys.argv) > 3 else .5; SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 24
E = lambda k, d: type(d)(os.environ.get(k, d))
w, h = int(1080 * K), int(1920 * K); os.makedirs(out, exist_ok=True)


def lens(eye, at, mm, focus, stop):
    c = bpy.data.cameras.new('cam'); c.lens, c.sensor_fit, c.sensor_height, c.sensor_width = mm, 'VERTICAL', 36, 24; c.clip_start = .01; c.clip_end = 500; c.dof.use_dof = True; c.dof.aperture_fstop = stop; c.dof.aperture_blades = 9
    o = obj(c, 'cam'); e = Vector(eye); o.location = e; o.rotation_euler = (Vector(at) - e).to_track_quat('-Z', 'Y').to_euler(); f = (Vector(at) - e).normalized(); c.dof.focus_distance = (Vector(focus) - e).dot(f); bpy.context.scene.camera = o; return o


sc = room.build(None, SPP, w, h, E('AZ', 118.), E('EL', 15.), E('SUN', 9.), E('SKY', .22), (1., .83, .62), 2.2, E('FILL', 14.))
P = phone.Phone(UI % E('UI', 'ad1'), E('PK', 1.6)); P.lean(-.012, 0., 15, 9); P.root.location.z -= .0009; room.pot(.004, .102); room.curtain(.34, 1.02, room.WY - .02, -.5, 1.75, 9, 5)
lens((.070, -.365, .150), (.008, .0, .094), E('MM', 50.), (-.012, .01, .085), E('F', 4.))
if name == 'outside': sc.camera = None; lens((.42, -.62, .40), (0, .1, .10), 40, (0, .02, .08), 8)
room.glint(sc.camera, P.root, E('GX', .28), E('GZ', .42), k=E('GK', 2.2), rz=.10); hero = P.o; rest = [o for o in sc.objects if o.type == 'MESH' and o not in hero]
sc.view_layers[0].use_pass_mist = True; f = sc.render.image_settings; f.media_type = 'MULTI_LAYER_IMAGE'; f.file_format, f.color_depth, f.exr_codec = 'OPEN_EXR_MULTILAYER', '16', 'ZIP'; sc.render.use_file_extension = False
thin = [o for o in rest if o.name.split('.')[0] in ('panes', 'curtain')]              # they scatter the distance: it comes from a pass without them
for q in os.environ.get('LAYERS', 'wbd'):
    for o in hero: o.visible_camera = q == 'b'; o.hide_render = q == 'd'
    for o in rest: o.visible_camera = q != 'b'; o.hide_render = q == 'd' and o in thin
    sc.cycles.samples = {'w': SPP, 'b': SPP, 'd': 16}[q]; sc.render.film_transparent = q == 'b'; f.color_mode = 'RGBA' if q == 'b' else 'RGB'; sc.render.filepath = f'{out}/{name}_{q}.exr'; bpy.ops.render.render(write_still=True)
import cv2
x = finish.finish(f'{out}/{name}_w.exr', f'{out}/{name}_b.exr', f'{out}/{name}_d.exr', dict(np.load(S + '/film/agx.npz')), E('EV', 0.), (E('AIR', .012), (1.0, .88, .70), E('AK', .45))); cv2.imwrite(f'{out}/{name}.png', x[..., ::-1])
