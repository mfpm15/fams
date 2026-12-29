"""Gambar ikon Zera: bulan sabit yang menampung satu tetes susu. Butuh Pillow: python tools/make_icons.py"""
import math
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
S = 2048  # gambar besar lalu diperkecil agar tepinya halus
NIGHT, MOON, MILK = "#2b3566", "#f9d98c", "#fff8ea"


def art(*, round_corners: bool, scale: float) -> Image.Image:
    img = Image.new("RGBA", (S, S), NIGHT)
    d = ImageDraw.Draw(img)

    def p(x: float, y: float) -> tuple[float, float]:
        return (S / 2 + (x - 50) * S / 100 * scale, S / 2 + (y - 50) * S / 100 * scale)

    def disc(x: float, y: float, r: float, fill: str) -> None:
        d.ellipse((*p(x - r, y - r), *p(x + r, y + r)), fill=fill)

    disc(49, 53, 33, MOON)
    disc(59, 43, 27.5, NIGHT)
    # Tetes: lingkaran dengan dua garis singgung ke satu titik di atas
    x, y, r, top = 61, 47, 11.5, 22
    a = math.acos(r / (y - top))
    d.polygon([p(x, top), p(x + r * math.sin(a), y - r * math.cos(a)), p(x - r * math.sin(a), y - r * math.cos(a))], fill=MILK)
    disc(x, y, r, MILK)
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
