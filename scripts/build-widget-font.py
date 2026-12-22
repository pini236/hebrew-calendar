"""Builds the one font the Android home-screen widgets draw with: the Hebrew date, and the Omer widget's figures.

Suez One, the app's display face: the Hebrew letters with the Latin subset merged in, for the Omer widget's English and
its digits. Android's Typeface can't load woff2, so the result is a plain TTF.

Run: python3 scripts/build-widget-font.py  (needs fonttools and brotli)
Output: android/app/src/main/assets/fonts/widget_date.ttf (the widget previews use it too)
"""
import os
import tempfile

from fontTools.merge import Merger
from fontTools.ttLib import TTFont

SRC = 'node_modules/@fontsource/suez-one/files/suez-one-%s-400-normal.woff2'
OUT = 'android/app/src/main/assets/fonts/widget_date.ttf'

with tempfile.TemporaryDirectory() as tmp:
    parts = []
    for name in ('hebrew', 'latin'):
        font = TTFont(SRC % name)
        font.flavor = None
        parts.append(os.path.join(tmp, name + '.ttf'))
        font.save(parts[-1])
    Merger().merge(parts).save(OUT)
print(OUT, 'ok')
