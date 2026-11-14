#!/usr/bin/env python3
"""
Renders every PDF listed in papers/library.js to page images the app's paper viewer can show on any
phone (browsers can't show PDFs inline on Android, and the scans are heavy).

    papers/uneb/uce-2026-553-1-biology-p1.pdf  →  papers/pages/uce-2026-553-1-biology-p1/p1.jpg … pN.jpg

Run it after adding papers:   python3 tools/render-pages.py        (needs: pip install pymupdf pillow)
It skips papers whose pages already exist, and prints the page count to copy into library.js if it differs.
Pages are 1200 px wide JPEGs; black-and-white scans are saved as greyscale (≈30 % smaller), colour pages keep colour.
"""
import json, os, re, sys
from pathlib import Path

try:
    import pymupdf
    from PIL import Image, ImageStat
except ImportError:
    sys.exit("pip install pymupdf pillow")

ROOT = Path(__file__).resolve().parent.parent
WIDTH, QUALITY = 1200, 70

lib_js = (ROOT / "papers" / "library.js").read_text(encoding="utf-8")
files = re.findall(r'file:\s*"([^"]+\.pdf)"', lib_js)
if not files:
    sys.exit("No papers found in papers/library.js")

total = 0
for rel in files:
    pdf = ROOT / rel
    out = ROOT / "papers" / "pages" / pdf.stem
    if not pdf.exists():
        print(f"!! missing {rel}"); continue
    doc = pymupdf.open(pdf)
    if out.exists() and len(list(out.glob("p*.jpg"))) == doc.page_count:
        continue
    out.mkdir(parents=True, exist_ok=True)
    for i, page in enumerate(doc, 1):
        zoom = WIDTH / page.rect.width
        pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), colorspace=pymupdf.csRGB, alpha=False)
        im = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        # greyscale unless the page really has colour (mean saturation of a small copy)
        sat = ImageStat.Stat(im.resize((200, 280)).convert("HSV")).mean[1]
        if sat < 12:
            im = im.convert("L")
        im.save(out / f"p{i}.jpg", "JPEG", quality=QUALITY, optimize=True, progressive=True)
    size = sum(f.stat().st_size for f in out.glob("p*.jpg")) // 1024
    total += size
    listed = re.search(r'pages:\s*(\d+)[^}]*file:\s*"' + re.escape(rel) + '"', lib_js)
    note = "" if listed and int(listed.group(1)) == doc.page_count else f"   <- set pages: {doc.page_count} in library.js"
    print(f"{pdf.stem}: {doc.page_count} pages, {size} KB{note}")
print(f"done — {total // 1024} MB of page images")
