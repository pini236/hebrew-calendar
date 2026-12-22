"""The icon's letters as outlines, for scripts/icon/build.mjs (needs fonttools and brotli).
Run: python3 scripts/icon/glyphs.py  ->  scripts/icon/glyphs.json"""
import json
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

FILES = 'node_modules/@fontsource/'
SUEZ = FILES + 'suez-one/files/suez-one-hebrew-400-normal.woff2'
MIRIAM = FILES + 'miriam-libre/files/miriam-libre-latin-700-normal.woff2'


def outline(font, text):  # text from left to right
    f = TTFont(font)
    gs, cmap = f.getGlyphSet(), f.getBestCmap()
    pen, bounds, x = SVGPathPen(gs, ntos=lambda v: f'{v:.0f}'), BoundsPen(gs), 0
    for ch in text:
        g = cmap[ord(ch)]
        for p in (pen, bounds):
            gs[g].draw(TransformPen(p, (1, 0, 0, -1, x, 0)))
        x += f['hmtx'][g][0]
    return {'d': pen.getCommands(), 'box': bounds.bounds}


json.dump({'alef': outline(SUEZ, 'א'), 'one': outline(MIRIAM, '1')}, open('scripts/icon/glyphs.json', 'w'))
