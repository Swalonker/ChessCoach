# Makes fonts/signs.woff2: the signs of the site's buttons and lists in one small font (5 KB), so that every device draws
# them alike. From Noto Sans Symbols 2, Symbols and Math (SIL Open Font License); the gear is our own.
#
# A new sign: add it to its line in PARTS, run this, and put its number in the unicode-range of fonts/fonts.css.
#   pip install fonttools brotli
#   npm pack @fontsource/noto-sans-symbols-2 @fontsource/noto-sans-symbols @fontsource/noto-sans-math
#   unpack each into FOLDER/<its name without @fontsource/>
#   python3 -I tools/signs.py FOLDER
import os, sys
from math import cos, radians, sin
from fontTools import merge, subset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

src, here = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fonts")
karla, out = os.path.join(here, "karla-0.woff2"), os.path.join(here, "signs.woff2")
F = lambda pkg, name: f"{src}/{pkg}/files/{name}-400-normal.woff2"
PARTS = [
    (F("noto-sans-symbols-2", "noto-sans-symbols-2-symbols"), "▶◀▲▼▸▾▴●○□✓✕✗✂✦➤❚★☆♔♕♖♗♘♙♚♛♜♝♞♟⚠⏱👁"),
    (F("noto-sans-math", "noto-sans-math-latin"), "⋮←↑→↓↔↗↺↻⇄⇅⤓≈"),
    (F("noto-sans-symbols", "noto-sans-symbols-symbols"), "⚔⚙"),
]
tmp = []
for n, (path, signs) in enumerate(PARTS):
    font = TTFont(path)
    o = subset.Options()
    o.layout_features, o.hinting, o.notdef_outline, o.name_IDs = [], False, False, [1, 2]
    o.drop_tables += ["MATH", "STAT", "GSUB", "GPOS", "GDEF", "DSIG", "meta", "vhea", "vmtx", "VORG", "BASE", "gasp", "cvt ", "fpgm", "prep"]
    if "fvar" in font:
        font = instancer.instantiateVariableFont(font, {a.axisTag: a.defaultValue for a in font["fvar"].axes})
    s = subset.Subsetter(o); s.populate(text=signs); s.subset(font); font.flavor = None
    p = f"{out}.{n}.ttf"; font.save(p); tmp.append(p)
font = merge.Merger().merge(tmp)
# Signs that are too small or too large beside a letter, about their own middle; and a solid gear, clear at 16 pixels.
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
def redraw(sign, draw, width):
    pen = TTGlyphPen(None); draw(pen); name = cmap[ord(sign)]
    font["glyf"][name] = pen.glyph(); font["glyf"][name].recalcBounds(font["glyf"])
    font["hmtx"][name] = (round(width), font["glyf"][name].xMin)
for signs, by in (("▸▾▴", 1.55), ("↺↻⏱", 0.86)):
    for sign in signs:
        g = glyphs[cmap[ord(sign)]]; box = BoundsPen(glyphs); g.draw(box); mid = (box.bounds[1] + box.bounds[3]) / 2
        redraw(sign, lambda pen: g.draw(TransformPen(pen, (by, 0, 0, by, 0, mid * (1 - by)))), g.width * by)
def gear(pen, cx=440, cy=353):
    at = lambda r, a: (round(cx + r * cos(radians(a))), round(cy + r * sin(radians(a))))
    ring = [p for k in range(8) for p in (at(292, 45 * k - 14), at(400, 45 * k - 9), at(400, 45 * k + 9), at(292, 45 * k + 14))][::-1]
    pen.moveTo(ring[0]); [pen.lineTo(p) for p in ring[1:]]; pen.closePath()
    pen.moveTo(at(135, 0)); [pen.qCurveTo(at(135 / cos(radians(15)), a + 15), at(135, a + 30)) for a in range(0, 360, 30)]; pen.closePath()
redraw("⚙", gear, 880)
# The same height of a line as Karla's, so a sign never moves the text around it.
k = TTFont(karla); scale = font["head"].unitsPerEm / k["head"].unitsPerEm
for t, names in (("hhea", ("ascent", "descent", "lineGap")), ("OS/2", ("sTypoAscender", "sTypoDescender", "sTypoLineGap", "usWinAscent", "usWinDescent"))):
    for a in names: setattr(font[t], a, round(getattr(k[t], a) * scale))
for r in font["name"].names: r.string = {1: "Signs", 2: "Regular", 4: "Signs", 6: "Signs"}.get(r.nameID, r.toUnicode())
font.flavor = "woff2"; font.save(out)
for p in tmp: os.remove(p)
signs = sorted(TTFont(out).getBestCmap())
print(len(signs), "signs,", os.path.getsize(out), "bytes")
print("unicode-range:", ", ".join(f"U+{c:04X}" for c in signs))
