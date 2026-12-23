"""The engine shared with ../promo: materials, sky and sunlight by the hour, the phone, the camera. The first film's room is
taken away; this film has its own (world.py). Method: the blender-code-film skill (hoodini/logan-view, MIT, Yuval Avidani)."""
import os, sys
_p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../promo/scene.py')
_s = open(_p).read()
_s = _s[:_s.index("def s1(f):")].replace('os.path.abspath(__file__)', f'{_p!r}')
exec(compile(_s, _p, 'exec'), globals())
import bpy
for o in list(bpy.data.objects):
    if o.name.split('.')[0] in ('st', 'v', 'above', 'spandrel', 'sill', 'fr', 'ct', 'wn', 'dome', 'stand', 'lip', 'back') or o.name.startswith('plank'): bpy.data.objects.remove(o)
for e in (cal, sid, tea): hide(e)
for r, f, l in sticks: hide(r)
flames((0, 0), 0)
# The back of the phone: satin glass, and a plain two-lens camera, so that it reads as a phone from behind too
_bk = Mat('backglass', srgb('#23262b'), .34, 0, coat=.25); slab('backglass', PW - .0016, PH - .0016, SR_ + .0015, PD - .0003, PD + .0005, _bk.m, root, .0003)
_cx, _cz = PW / 2 - .0165, PH / 2 - .0275
def _at(o): o.location.x += _cx; o.location.z += _cz; return o
_at(slab('cam_plate', .0225, .0430, .0095, PD, PD + .0017, Mat('plate', srgb('#1b1d21'), .22, 0, coat=.6).m, root, .0005))
_lg = Mat('lensglass', (.004, .005, .010), .03, 0, coat=1.).m
for _dz in (.0105, -.0095):
    _r = .0074
    for _nm, _q, _y, _mm in (('ring', _r, .0026, chrome), ('well', _r - .0009, .00265, dark), ('eye', _r - .0022, .0027, _lg)): _o = _at(slab('cam_' + _nm, 2 * _q, 2 * _q, _q * .999, PD, PD + _y, _mm, root, .0002)); _o.location.z += _dz
