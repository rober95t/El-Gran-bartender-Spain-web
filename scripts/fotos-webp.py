#!/usr/bin/env python3
"""Crea copias WebP de las fotos de las galerías, sin tocar los JPG originales.

Para cada foto X.jpg de ed2/, ed3/ y ediciones/*/ crea:
  - X.s.webp  (480 px de ancho, para las cuadrículas)
  - X.webp    (hasta 1600 px por el lado largo, para verla en grande)
y escribe fotos-medidas.json con el ancho y alto de cada foto (para que la página no dé saltos).

Uso: python3 scripts/fotos-webp.py      (necesita Pillow: pip install Pillow)
Solo convierte las fotos nuevas o cambiadas; las demás se saltan.
"""
import glob, json, os
from PIL import Image, ImageOps

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fotos = sorted(glob.glob(os.path.join(RAIZ, "ed2", "*.jpg")) + glob.glob(os.path.join(RAIZ, "ed3", "*.jpg"))
               + glob.glob(os.path.join(RAIZ, "ediciones", "*", "*.jpg")))
medidas, hechas = {}, 0
for f in fotos:
    rel = os.path.relpath(f, RAIZ).replace(os.sep, "/")
    base = f[:-4]
    with Image.open(f) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        medidas[rel] = list(im.size)
        if os.path.exists(base + ".webp") and os.path.getmtime(base + ".webp") >= os.path.getmtime(f):
            continue
        grande = im.copy(); grande.thumbnail((1600, 1600), Image.LANCZOS)
        grande.save(base + ".webp", "WEBP", quality=78, method=6)
        w, h = im.size
        peq = im.resize((480, round(h * 480 / w)), Image.LANCZOS) if w > 480 else im.copy()
        peq.save(base + ".s.webp", "WEBP", quality=72, method=6)
        hechas += 1
with open(os.path.join(RAIZ, "fotos-medidas.json"), "w") as out:
    json.dump(medidas, out, separators=(",", ":"), ensure_ascii=False)
print(f"{len(fotos)} fotos, {hechas} convertidas")
