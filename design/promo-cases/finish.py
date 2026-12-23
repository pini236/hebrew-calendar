"""Finishing, as in the skill's grade.py: light first, then film. Bloom and halation in linear light, AgX, then lens and grain"""
import bpy, numpy as np, cv2
def run(src, dst, exposure=0., seed=0, look='AgX - Medium High Contrast'):
    S = bpy.context.scene; i = bpy.data.images.load(src, check_existing=False); w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1]; c = np.nan_to_num(a[..., :3]).clip(0, 60) * 2 ** exposure
    G = lambda x, s: cv2.GaussianBlur(x, (0, 0), s * w / 1080)
    hot = np.maximum(c - .9, 0); hot = hot / (1 + hot * .06); c = c + .035 * G(hot, 5) + .024 * G(hot, 22) + .018 * G(hot, 90); c[..., 0] += .030 * G(hot[..., 0], 9)       # bloom, and the red ring film has
    c = c * .985 + .015 * G(c, 130)      # a little air
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); r2 = ((x - w / 2) ** 2 + (y - h / 2) ** 2) / (w * w / 4 + h * h / 4); c *= (1 - .30 * r2 ** 1.3)[..., None]
    for k, z in ((0, 1.0009), (2, .9992)): c[..., k] = cv2.warpAffine(c[..., k], np.float32([[z, 0, w / 2 * (1 - z)], [0, z, h / 2 * (1 - z)]]), (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    o = bpy.data.images.new('fin', w, h, float_buffer=True); b = np.ones((h, w, 4), np.float32); b[..., :3] = c.clip(0); o.pixels.foreach_set(b[::-1].ravel()); S.view_settings.look = look; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_depth = '8'; o.save_render(dst, scene=S)
    p = cv2.imread(dst)[..., :3].astype(np.float32) / 255; g = np.random.default_rng(seed); n = cv2.GaussianBlur(g.normal(size=(h, w, 1)).astype(np.float32), (0, 0), .6 * w / 1080 + .1); n /= n.std(); l = p.mean(2); p += (n * (.012 * (1 - abs(2 * l - .8)).clip(.2, 1)))[..., None]; cv2.imwrite(dst, (p.clip(0, 1) * 255 + .5).astype(np.uint8))
