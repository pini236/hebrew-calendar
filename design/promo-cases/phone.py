"""The phone, to a real one's measures (mm): body 71.6 x 147.6 x 7.8, a satin aluminium frame, and under the black glass a display that
stops 2 mm before the glass does. The picture's corners are cut round, concentric with the frame's."""
import bpy, math, numpy as np
def build(G):
    slab, box, Mat, srgb, root, col = (G[k] for k in ('slab', 'box', 'Mat', 'srgb', 'root', 'col'))
    for o in list(root.children_recursive): bpy.data.objects.remove(o)
    DW = .0652; DH = DW * 844 / 390; fr, bz = .00125, .0020; W, H, D = DW + 2 * (fr + bz), DH + 2 * (fr + bz), .0078; Rd = .0088; Rg = Rd + bz; R = Rg + fr
    al = Mat('alu', srgb('#a6a7aa'), .27, 1.0); al.bump(al.noise(2600, 3, .6, al.coord((1, 1, 1))), .05, .00012)
    blk = Mat('gap', (.002, .002, .002), .7).m; band = Mat('band', srgb('#4c4d50'), .5).m
    slab('frame', W, H, R, .0003, D - .0003, al.m, root, .0021)
    slab('seam', W - 2 * fr + .0004, H - 2 * fr + .0004, Rg + .0002, .00012, .0010, blk, root)
    # antenna bands across the frame, and the buttons
    for z in (H / 2 - .0165, -H / 2 + .0165):
        for s in (1, -1): o = box('band', (.0006, D - .0034, .0011), band, (s * (W / 2 - .00026), D / 2, z)); o.parent = root
    for s, z, h in ((1, .026, .0165), (-1, .031, .0105), (-1, .0165, .0105), (-1, .0465, .0060)): o = box('btn', (.0013, .0025, h), al.m, (s * (W / 2 + .0000), D / 2, z), b=.0006); o.parent = root
    # the glass: black all over, a hair proud of the frame, its edge rolled
    m = bpy.data.materials.new('glass_front'); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; o = t.nodes['Material Output']; N = t.nodes.new; L = t.links.new
    p.inputs['Base Color'].default_value = (.010, .010, .011, 1); p.inputs['IOR'].default_value = 1.5
    tc = N('ShaderNodeTexCoord'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 55; n.inputs['Detail'].default_value = 6; n.inputs['Roughness'].default_value = .62; L(tc.outputs['Object'], n.inputs[0]); rr = N('ShaderNodeMapRange'); rr.inputs[1].default_value, rr.inputs[2].default_value, rr.inputs[3].default_value, rr.inputs[4].default_value = .46, .74, .05, .20; L(n.outputs[0], rr.inputs[0]); L(rr.outputs[0], p.inputs['Roughness'])
    im = N('ShaderNodeTexImage'); im.extension = 'CLIP'; im.interpolation = 'Cubic'; mp = N('ShaderNodeMapping'); uv = N('ShaderNodeUVMap'); gw, gh = W - 2 * fr, H - 2 * fr
    mp.inputs['Location'].default_value = (.5 - .5 * gw / DW, .5 - .5 * gh / DH, 0); mp.inputs['Scale'].default_value = (gw / DW, gh / DH, 1); 
    # the display lies .8 mm under the surface: seen from the side the picture shifts against the frame, as through real glass
    ge = N('ShaderNodeNewGeometry'); vt = N('ShaderNodeVectorTransform'); vt.vector_type = 'VECTOR'; vt.convert_from = 'WORLD'; vt.convert_to = 'OBJECT'; L(ge.outputs['Incoming'], vt.inputs[0]); sx = N('ShaderNodeSeparateXYZ'); L(vt.outputs[0], sx.inputs[0]); cb = N('ShaderNodeCombineXYZ')
    for i_, sz in ((0, gw), (2, gh)):
        dv = N('ShaderNodeMath'); dv.operation = 'DIVIDE'; L(sx.outputs[i_], dv.inputs[0]); L(sx.outputs[1], dv.inputs[1]); mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L(dv.outputs[0], mu.inputs[0]); mu.inputs[1].default_value = .0008 / 1.5 / sz; L(mu.outputs[0], cb.inputs[i_ // 2])
    ad = N('ShaderNodeVectorMath'); ad.operation = 'ADD'; L(uv.outputs[0], ad.inputs[0]); L(cb.outputs[0], ad.inputs[1]); L(ad.outputs[0], mp.inputs[0]); L(mp.outputs[0], im.inputs[0])
    hs = N('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = .88; L(im.outputs[0], hs.inputs['Color']); cool = N('ShaderNodeMix'); cool.data_type = 'RGBA'; cool.blend_type = 'MULTIPLY'; cool.inputs[0].default_value = 1; cool.inputs[7].default_value = (.93, .99, 1.08, 1); L(hs.outputs[0], cool.inputs[6]); em = N('ShaderNodeEmission'); L(cool.outputs[2], em.inputs[0]); a = N('ShaderNodeAddShader'); L(p.outputs[0], a.inputs[0]); L(em.outputs[0], a.inputs[1]); L(a.outputs[0], o.inputs[0])
    slab('glass', gw, gh, Rg, -.00035, .0010, m, root, .0005)
    o = box('ear', (.0105, .0003, .00065), Mat('mesh', srgb('#1a1a1c'), .5).m, (0, -.00033, gh / 2 - .00085), b=.0003); o.parent = root
    # behind: satin glass, two lenses
    slab('back', W - .0024, H - .0024, R - .0012, D - .0012, D + .0001, Mat('backglass', srgb('#24272c'), .36, 0, coat=.2).m, root, .0004)
    cx, cz = W / 2 - .0165, H / 2 - .0255; pl = slab('plate', .0225, .0400, .0095, D, D + .0016, Mat('plate', srgb('#1b1d21'), .24, 0, coat=.5).m, root, .0005); pl.location = (cx, 0, cz); lg = Mat('lens_', (.004, .005, .010), .03, 0, coat=1.).m; ch = Mat('ring', srgb('#9a9a9c'), .2, 1.0).m
    for dz in (.0095, -.0095):
        for q, y, mm in ((.0074, .0030, ch), (.0062, .00305, blk), (.0050, .0031, lg)): c = slab('eye', 2 * q, 2 * q, q * .999, D, D + y, mm, root, .0002); c.location = (cx, 0, cz + dz)
    def show(path, k):
        i = bpy.data.images.load(path, check_existing=False); w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); a = a.reshape(h, w, 4); r = Rd / DW * w; y, x = np.mgrid[0:h, 0:w] + .5
        d = np.hypot(np.maximum(np.abs(x - w / 2) - (w / 2 - r), 0), np.maximum(np.abs(y - h / 2) - (h / 2 - r), 0)); a[..., :3] *= (r - d + .5).clip(0, 1)[..., None]; i.pixels.foreach_set(a.ravel()); i.update(); i.pack(); im.image = i; em.inputs[1].default_value = k
    return dict(W=W, H=H, D=D, show=show)
