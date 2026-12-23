"""Poly Haven assets (CC0: photographed rooms, scanned objects and materials) into $PROMO_WORK/ph.  fetch.py"""
import json, os, urllib.request as U, concurrent.futures as C
O = os.environ['PROMO_WORK'] + '/ph/'; H = {'User-Agent': 'promo-fetch/1.0'}
def get(u, p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p), exist_ok=True); d = U.urlopen(U.Request(u, headers=H), timeout=90).read(); open(p, 'wb').write(d)
files = lambda i: json.load(U.urlopen(U.Request('https://api.polyhaven.com/files/' + i, headers=H), timeout=40))
def model(i, r='2k'):
    g = files(i)['gltf'][r]['gltf']; get(g['url'], f'{O}m/{i}/{i}.gltf')
    for k, v in g['include'].items():
        q = os.path.normpath(f'{O}m/{i}/{k}'); assert q.startswith(os.path.normpath(O)); get(v['url'], q)
def tex(i, r='4k'):
    f = files(i)
    for k, n in (('Diffuse', 'col'), ('Rough', 'rough'), ('nor_gl', 'nor'), ('Displacement', 'disp')):
        if k in f: get(f[k][r]['jpg']['url'], f'{O}t/{i}/{n}.jpg')
def hdri(i, r='4k'): get(files(i)['hdri'][r]['hdr']['url'], f'{O}h/{i}.hdr')
J = [(hdri, 'reading_room'), (hdri, 'combination_room'), (hdri, 'lythwood_room'), (hdri, 'cayley_interior'), (tex, 'wood_table_001'), (tex, 'wood_table_worn'), (tex, 'rough_linen')] + [(model, m) for m in ('tea_set_01', 'brass_goblets', 'brass_candleholders', 'potted_plant_04', 'wooden_cutting_board', 'wooden_spoon', 'round_spectacles')]
if __name__ == '__main__':
    with C.ThreadPoolExecutor(8) as e:
        for (f, n), r in zip(J, [e.submit(f, n) for f, n in J]):
            try: r.result(); print('ok', n)
            except Exception as x: print('FAIL', n, repr(x)[:150])
