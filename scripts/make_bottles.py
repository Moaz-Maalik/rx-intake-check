"""Generate synthetic pharmacy-label photos for the demo (fake patients, fake pharmacy).

Run with any Python that has Pillow:  python scripts/make_bottles.py
Writes PNGs to public/samples/.
"""
import os
import random
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "samples")
FONTS = "/System/Library/Fonts/Supplemental"


def font(name, size):
    try:
        return ImageFont.truetype(os.path.join(FONTS, name), size)
    except OSError:
        return ImageFont.load_default()


LABELS = [
    {
        "file": "bottle-lisinopril.png",
        "patient": "TURNER, PAIGE",
        "drug": "LISINOPRIL 10 MG TABLET",
        "sig": "TAKE 1 TABLET BY MOUTH\nEVERY MORNING",
        "qty": "QTY: 30   REFILLS: 2",
        "rx": "RX# 6104482",
        "cap": (236, 239, 244),
        "seed": 3,
    },
    {
        "file": "bottle-metformin.png",
        "patient": "TURNER, PAIGE",
        "drug": "METFORMIN HCL 500 MG TABLET",
        "sig": "TAKE 1 TABLET BY MOUTH\nWITH DINNER",
        "qty": "QTY: 30   REFILLS: 5",
        "rx": "RX# 6104519",
        "cap": (236, 239, 244),
        "seed": 7,
    },
    {
        "file": "bottle-atorvastatin.png",
        "patient": "DIAZ, MARCO",
        "drug": "ATORVASTATIN 20 MG TABLET\n(GENERIC FOR LIPITOR)",
        "sig": "TAKE 1 TABLET BY MOUTH\nAT BEDTIME",
        "qty": "QTY: 90   REFILLS: 1",
        "rx": "RX# 7730215",
        "cap": (236, 239, 244),
        "seed": 11,
    },
]


def bottle(spec):
    random.seed(spec["seed"])
    w, h = 900, 1100
    img = Image.new("RGB", (w, h), (92, 98, 110))
    d = ImageDraw.Draw(img)
    # amber bottle body + white cap
    d.rounded_rectangle([170, 230, 730, 1060], radius=60, fill=(196, 120, 34))
    d.rounded_rectangle([150, 90, 750, 250], radius=30, fill=spec["cap"])
    for x in range(170, 750, 24):
        d.line([x, 100, x, 240], fill=(210, 214, 222), width=3)
    # paper label
    label = Image.new("RGB", (500, 620), (250, 248, 240))
    ld = ImageDraw.Draw(label)
    ld.text((24, 18), "SYNTHETIC PHARMACY #0421", font=font("Arial Bold.ttf", 24), fill=(20, 60, 140))
    ld.text((24, 50), "100 Demo Ave, Brooklyn NY  (555) 555-0142", font=font("Arial.ttf", 18), fill=(60, 60, 60))
    ld.line([24, 84, 476, 84], fill=(20, 60, 140), width=3)
    ld.text((24, 98), spec["rx"] + "      DATE: 11/02/2026", font=font("Arial.ttf", 20), fill=(30, 30, 30))
    ld.text((24, 132), spec["patient"], font=font("Arial Bold.ttf", 30), fill=(10, 10, 10))
    ld.multiline_text((24, 186), spec["drug"], font=font("Arial Bold.ttf", 30), fill=(10, 10, 10), spacing=6)
    ld.multiline_text((24, 290), spec["sig"], font=font("Arial.ttf", 28), fill=(10, 10, 10), spacing=8)
    ld.text((24, 400), spec["qty"], font=font("Arial.ttf", 22), fill=(30, 30, 30))
    ld.text((24, 436), "DR. SAMPLE PRESCRIBER, MD", font=font("Arial.ttf", 20), fill=(30, 30, 30))
    ld.text((24, 470), "DISCARD AFTER: 11/02/2027", font=font("Arial.ttf", 20), fill=(30, 30, 30))
    ld.rectangle([24, 520, 476, 590], outline=(150, 150, 150), width=2)
    ld.text((36, 540), "FOR DEMO USE ONLY - NOT A REAL RX", font=font("Arial Bold.ttf", 20), fill=(180, 30, 30))
    label = label.rotate(random.uniform(-3, 3), expand=True, fillcolor=(196, 120, 34))
    img.paste(label, (200, 380))
    img = img.filter(ImageFilter.GaussianBlur(0.6))
    img = img.resize((675, 825))
    img.save(os.path.join(OUT, spec["file"]))


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for spec in LABELS:
        bottle(spec)
        print("wrote", spec["file"])
