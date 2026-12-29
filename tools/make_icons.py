"""Gambar ikon aplikasi (jendela malam dengan bulan). Butuh Pillow: python tools/make_icons.py"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
S = 2048  # gambar besar lalu diperkecil agar tepinya halus


def art(*, round_corners: bool, scale: float) -> Image.Image:
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if round_corners:
        d.rounded_rectangle((0, 0, S - 1, S - 1), S * 0.225, fill="#e2664b")
    else:
        d.rectangle((0, 0, S, S), fill="#e2664b")

    def p(x: float, y: float) -> tuple[float, float]:
        return (S / 2 + (x - 50) * S / 100 * scale, S / 2 + (y - 50) * S / 100 * scale)

    def window(inset: float, fill: str) -> None:
        d.pieslice((*p(24 + inset, 16 + inset), *p(76 - inset, 68 - inset)), 180, 360, fill=fill)
        d.rectangle((*p(24 + inset, 41.9), *p(76 - inset, 77 - inset)), fill=fill)

    window(0, "#fff7e8")
    window(5, "#263056")
    d.ellipse((*p(41, 27), *p(61, 47)), fill="#f9d98c")
    d.ellipse((*p(48.5, 24), *p(66, 41.5)), fill="#263056")
    for x, y, r in ((36, 40, 1.5), (62, 53, 1.8), (39, 57, 1.8), (57.5, 34, 1.4)):
        d.ellipse((*p(x - r, y - r), *p(x + r, y + r)), fill="#f9e7bd")
    d.pieslice((*p(12, 63), *p(66, 100)), 180, 360, fill="#4a7d74")
    d.pieslice((*p(40, 66), *p(94, 104)), 180, 360, fill="#3b6a68")
    # Tutup bagian bukit yang keluar dari jendela
    frame = "#e2664b"
    d.rectangle((*p(0, 77), *p(100, 100)), fill=frame)
    d.rectangle((*p(0, 60), *p(24, 78)), fill=frame)
    d.rectangle((*p(76, 60), *p(100, 78)), fill=frame)
    d.rectangle((*p(24, 60), *p(29, 77)), fill="#fff7e8")
    d.rectangle((*p(71, 60), *p(76, 77)), fill="#fff7e8")
    d.rounded_rectangle((*p(18, 74), *p(82, 82)), S * 0.04 * scale, fill="#fff7e8")
    if round_corners:
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), S * 0.225, fill=255)
        img.putalpha(mask)
    return img


def save(img: Image.Image, name: str, size: int) -> None:
    small = img.resize((size, size), Image.LANCZOS)
    (small if name.startswith("icon-") and "maskable" not in name else small.convert("RGB")).save(OUT / name, optimize=True)


rounded, full, safe = art(round_corners=True, scale=1.0), art(round_corners=False, scale=1.0), art(round_corners=False, scale=0.8)
save(rounded, "icon-512.png", 512)
save(rounded, "icon-192.png", 192)
save(rounded, "icon-32.png", 32)
save(full, "apple-touch-icon.png", 180)
save(safe, "icon-maskable-512.png", 512)
