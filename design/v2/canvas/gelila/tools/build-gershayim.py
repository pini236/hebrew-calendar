"""Builds a one-glyph supplement font: the gershayim (U+05F4) that Bellefair lacks,
drawn from Bellefair's own geresh (U+05F3): two copies of the same stroke, same slant, same height,
with Bellefair's vertical metrics, so it sits in a Bellefair line as if it had always been there.

Usage: python3 -I build_gershayim.py <Bellefair hebrew woff2> <out.woff2> [shift] [side]
  shift: distance between the two strokes, in font units (1000 per em)
  side:  extra room on each side, in font units
Bellefair is licensed under the SIL Open Font License 1.1; so is this derived font.
"""
import sys
from fontTools.ttLib import TTFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.recordingPen import DecomposingRecordingPen

src, out = sys.argv[1], sys.argv[2]
shift = int(sys.argv[3]) if len(sys.argv) > 3 else 92
side = int(sys.argv[4]) if len(sys.argv) > 4 else 0

base = TTFont(src)
g = base.getBestCmap()[0x05F3]
adv, lsb = base['hmtx'][g]
gs = base.getGlyphSet()
rec = DecomposingRecordingPen(gs)
gs[g].draw(rec)

pen = TTGlyphPen(None)
rec.replay(TransformPen(pen, (1, 0, 0, 1, side, 0)))
rec.replay(TransformPen(pen, (1, 0, 0, 1, side + shift, 0)))
gershayim = pen.glyph()
empty = TTGlyphPen(None).glyph()

upm = base['head'].unitsPerEm
fb = FontBuilder(upm, isTTF=True)
fb.setupGlyphOrder(['.notdef', 'uni05F4'])
fb.setupCharacterMap({0x05F4: 'uni05F4'})
fb.setupGlyf({'.notdef': empty, 'uni05F4': gershayim})
fb.setupHorizontalMetrics({'.notdef': (adv, 0), 'uni05F4': (adv + shift + 2 * side, lsb + side)})
fb.setupHorizontalHeader(ascent=base['hhea'].ascent, descent=base['hhea'].descent, lineGap=base['hhea'].lineGap)
fb.setupNameTable({
    'familyName': 'Gelila Gershayim', 'styleName': 'Regular',
    'copyright': 'Copyright 2015 The Bellefair Project Authors (https://github.com/shinntype/bellefair). Gershayim derived from the Bellefair geresh.',
    'licenseDescription': 'This Font Software is licensed under the SIL Open Font License, Version 1.1.',
    'licenseInfoURL': 'https://openfontlicense.org',
})
o = base['OS/2']
fb.setupOS2(sTypoAscender=o.sTypoAscender, sTypoDescender=o.sTypoDescender, sTypoLineGap=o.sTypoLineGap,
            usWinAscent=o.usWinAscent, usWinDescent=o.usWinDescent, sxHeight=o.sxHeight, sCapHeight=o.sCapHeight,
            fsSelection=o.fsSelection, usWeightClass=400)
fb.setupPost()
fb.font.flavor = 'woff2'
fb.save(out)
f2 = TTFont(out)
print(out, f2.getGlyphOrder(), 'adv/lsb', f2['hmtx']['uni05F4'], {hex(k): v for k, v in f2.getBestCmap().items()}, 'asc', f2['hhea'].ascent, f2['hhea'].descent)
