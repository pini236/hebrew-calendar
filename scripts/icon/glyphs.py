"""The icon's letters as outlines: ט״ו in Suez One, for scripts/icon/build.mjs (needs fonttools and brotli).
Run: python3 scripts/icon/glyphs.py  ->  scripts/icon/tet-vav.json"""
import json
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont

f = TTFont('node_modules/@fontsource/suez-one/files/suez-one-hebrew-400-normal.woff2')
gs, cmap = f.getGlyphSet(), f.getBestCmap()
pen, bounds, x = SVGPathPen(gs, ntos=lambda v: f'{v:.0f}'), BoundsPen(gs), 0
for ch in 'ו״ט':  # left to right
    g = cmap[ord(ch)]
    for p in (pen, bounds):
        gs[g].draw(TransformPen(p, (1, 0, 0, -1, x, 0)))
    x += f['hmtx'][g][0]
json.dump({'d': pen.getCommands(), 'box': bounds.bounds}, open('scripts/icon/tet-vav.json', 'w'))
