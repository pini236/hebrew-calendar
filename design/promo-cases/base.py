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
