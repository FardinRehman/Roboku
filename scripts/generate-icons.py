#!/usr/bin/env python3
"""Generate Roboku app icons (original robot art) as PNGs, stdlib only.

The GitHub connector can only push UTF-8 text files, so binary icon PNGs
cannot be committed through it. CI runs this script before `expo prebuild`
to recreate assets/*.png deterministically.
"""
import os
import struct
import zlib

SIZE = 1024
BG_TOP = (30, 27, 75)      # deep indigo
BG_BOTTOM = (76, 29, 149)  # violet
HEAD = (224, 231, 255)     # icy lavender
FACE = (30, 27, 75)
EYE = (56, 189, 248)       # sky accent
ACCENT = (167, 139, 250)   # violet accent
CHEEK = (244, 114, 182)


def inside_rounded_rect(x, y, x0, y0, x1, y1, r):
    if x < x0 or x > x1 or y < y0 or y > y1:
        return False
    cx = min(max(x, x0 + r), x1 - r)
    cy = min(max(y, y0 + r), y1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def inside_circle(x, y, cx, cy, r):
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def pixel(x, y, transparent_bg):
    if transparent_bg:
        r, g, b, a = 0, 0, 0, 0
    else:
        t = y / SIZE
        r = int(BG_TOP[0] + (BG_BOTTOM[0] - BG_TOP[0]) * t)
        g = int(BG_TOP[1] + (BG_BOTTOM[1] - BG_TOP[1]) * t)
        b = int(BG_TOP[2] + (BG_BOTTOM[2] - BG_TOP[2]) * t)
        a = 255
    # antenna
    if 500 <= x <= 524 and 150 <= y <= 280:
        r, g, b, a = ACCENT[0], ACCENT[1], ACCENT[2], 255
    if inside_circle(x, y, 512, 140, 52):
        r, g, b, a = EYE[0], EYE[1], EYE[2], 255
    # ears
    if inside_rounded_rect(x, y, 150, 470, 230, 640, 36) or inside_rounded_rect(x, y, 794, 470, 874, 640, 36):
        r, g, b, a = ACCENT[0], ACCENT[1], ACCENT[2], 255
    # head
    if inside_rounded_rect(x, y, 212, 270, 812, 820, 150):
        r, g, b, a = HEAD[0], HEAD[1], HEAD[2], 255
    # face screen
    if inside_rounded_rect(x, y, 282, 380, 742, 720, 110):
        r, g, b, a = FACE[0], FACE[1], FACE[2], 255
    # eyes
    if inside_circle(x, y, 420, 520, 56) or inside_circle(x, y, 604, 520, 56):
        r, g, b, a = EYE[0], EYE[1], EYE[2], 255
    # cheeks
    if inside_circle(x, y, 350, 625, 34) or inside_circle(x, y, 674, 625, 34):
        r, g, b, a = CHEEK[0], CHEEK[1], CHEEK[2], 255
    # mouth (smile bar)
    if inside_rounded_rect(x, y, 452, 620, 572, 656, 18):
        r, g, b, a = EYE[0], EYE[1], EYE[2], 255
    return bytes((r, g, b, a))


def write_png(path, transparent_bg):
    raw = bytearray()
    for y in range(SIZE):
        raw.append(0)  # filter: none
        for x in range(SIZE):
            raw += pixel(x, y, transparent_bg)

    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", SIZE, SIZE, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 6))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)
    print(f"wrote {path} ({len(png)} bytes)")


def main():
    os.makedirs("assets", exist_ok=True)
    write_png("assets/icon.png", transparent_bg=False)
    write_png("assets/android-icon-foreground.png", transparent_bg=True)
    write_png("assets/splash-icon.png", transparent_bg=True)
    write_png("assets/favicon.png", transparent_bg=False)
    os.makedirs("public", exist_ok=True)
    write_png("public/icon.png", transparent_bg=False)


if __name__ == "__main__":
    main()
