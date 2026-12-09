"""Estimate text fit for every text box and table cell, using the real Windows fonts.

Reports any box whose wrapped text needs more height than the box has, or any word wider
than its box. PowerPoint wraps slightly differently, so treat results within ~5% as tight.
"""
import sys
from pptx import Presentation
from pptx.util import Emu
from PIL import ImageFont

FONTS = {
    ("Calibri", False): "C:/Windows/Fonts/calibri.ttf",
    ("Calibri", True): "C:/Windows/Fonts/calibrib.ttf",
    ("Cambria", False): "C:/Windows/Fonts/cambria.ttc",
    ("Cambria", True): "C:/Windows/Fonts/cambriab.ttf",
    ("Courier New", False): "C:/Windows/Fonts/cour.ttf",
    ("Courier New", True): "C:/Windows/Fonts/courbd.ttf",
}
_cache = {}

# Placeholder defaults from build-deck.js layouts: (layout, placeholder name) -> (size, bold, face)
PH = {
    ("TITLE_DARK", "title"): (44, False, "Cambria"),
    ("TITLE_DARK", "subtitle"): (20, False, "Calibri"),
    ("TITLE_DARK", "meta"): (11, False, "Courier New"),
    ("SECTION_DARK", "kicker"): (11, False, "Courier New"),
    ("SECTION_DARK", "title"): (40, False, "Cambria"),
    ("SECTION_DARK", "lead"): (18, False, "Calibri"),
    ("CONTENT", "title"): (26, False, "Cambria"),
}


def font(face, bold):
    key = (face, bold)
    if key not in _cache:
        _cache[key] = ImageFont.truetype(FONTS.get(key, FONTS[("Calibri", bold)]), 1000)
    return _cache[key]


def width_in(text, size, face, bold):
    return font(face, bold).getlength(text) / 1000 * size / 72


def face_of(name, default):
    if not name:
        return default
    if name in ("+mj-lt",):
        return "Cambria"
    if name in ("+mn-lt",):
        return "Calibri"
    return name if any(name == f for f, _ in FONTS) else "Calibri"


def lines_needed(paragraphs, box_w, default):
    """paragraphs: list of (runs, bullet) where runs = [(text, size, bold, face)]."""
    total_h, worst_word = 0.0, 0.0
    for runs, bullet in paragraphs:
        avail = box_w - (0.3 if bullet else 0)
        size = max([r[1] for r in runs] or [default[0]])
        words = []
        for text, sz, bold, face in runs:
            for w in text.split(" "):
                words.append((w, sz, bold, face))
        n, cur = 1, 0.0
        for w, sz, bold, face in words:
            ww = width_in(w, sz, face, bold)
            sp = width_in(" ", sz, face, bold)
            worst_word = max(worst_word, ww - avail)
            if cur and cur + sp + ww > avail:
                n += 1
                cur = ww
            else:
                cur = cur + (sp if cur else 0) + ww
        total_h += n * size * 1.2 / 72
    return total_h, worst_word


def paragraphs_of(tf, default):
    out = []
    for p in tf.paragraphs:
        runs = []
        for r in p.runs:
            size = r.font.size.pt if r.font.size else default[0]
            bold = r.font.bold if r.font.bold is not None else default[1]
            runs.append((r.text, size, bool(bold), face_of(r.font.name, default[2])))
        bullet = p._p.find(".//{http://schemas.openxmlformats.org/drawingml/2006/main}buChar") is not None
        if runs:
            out.append((runs, bullet))
    return out


def main(path):
    prs = Presentation(path)
    problems = 0
    for n, slide in enumerate(prs.slides, 1):
        layout = slide.slide_layout.name
        for shape in slide.shapes:
            if shape.has_text_frame and shape.text_frame.text.strip():
                default = (18, False, "Calibri")
                if shape.is_placeholder:
                    default = PH.get((layout, shape.name.split()[0].lower()), PH.get((layout, "title")) if shape.placeholder_format.type == 1 else default)
                    for (lay, name), val in PH.items():
                        if lay == layout and name in shape.name.lower():
                            default = val
                tf = shape.text_frame
                ml = tf.margin_left if tf.margin_left is not None else Emu(91440)
                mr = tf.margin_right if tf.margin_right is not None else Emu(91440)
                mt = tf.margin_top if tf.margin_top is not None else Emu(45720)
                mb = tf.margin_bottom if tf.margin_bottom is not None else Emu(45720)
                w = Emu(shape.width - ml - mr).inches
                h = Emu(shape.height - mt - mb).inches
                need, over = lines_needed(paragraphs_of(tf, default), w, default)
                if need > h * 1.02 or over > 0:
                    problems += 1
                    print(f"slide {n}: '{tf.text[:50]}' needs {need:.2f}in of {h:.2f}in, word overflow {max(over,0):.2f}in")
            if shape.has_table:
                tbl = shape.table
                for ri, row in enumerate(tbl.rows):
                    for ci, cell in enumerate(row.cells):
                        w = Emu(tbl.columns[ci].width).inches - 0.3
                        need, over = lines_needed(paragraphs_of(cell.text_frame, (14, False, "Calibri")), w, (14, False, "Calibri"))
                        if need > Emu(row.height).inches or over > 0:
                            problems += 1
                            print(f"slide {n}: table cell '{cell.text[:40]}' needs {need:.2f}in of {Emu(row.height).inches:.2f}in")
    print(f"{problems} possible fit problems")


main(sys.argv[1])
