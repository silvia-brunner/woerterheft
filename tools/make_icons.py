#!/usr/bin/env python3
"""Erzeugt die App-Icons (PNG) ohne externe Bibliotheken.

Motiv: blaues Heft, weisse linierte Seite mit rotem Rand, gelber Lautsprecher-Knopf.
Aufruf:  python3 tools/make_icons.py   (aus dem Projektordner)
"""
import math, os, struct, zlib

BLUE = (0x1F, 0x4F, 0xB8)
WHITE = (0xFF, 0xFF, 0xFF)
RULE = (0xCF, 0xDC, 0xF6)
RED = (0xE4, 0x57, 0x60)
YELLOW = (0xFF, 0xCD, 0x3C)
SHADOW = (0xD9, 0xA5, 0x14)
DARK = (0x1B, 0x14, 0x00)

# Alle Masse auf einer 512er-Fläche; Inhalt liegt in der «sicheren Zone» für maskable Icons.
def shapes(rounded_bg):
    out = []
    if rounded_bg:
        out.append(("rrect", (0, 0, 512, 512, 112), BLUE))
    else:
        out.append(("rect", (0, 0, 512, 512), BLUE))
    out.append(("rrect", (132, 112, 380, 400, 20), WHITE))
    for y in (180, 240, 300, 360):
        out.append(("rect", (132, y, 380, y + 5), RULE))
    out.append(("rect", (168, 112, 174, 400), RED))
    cx, cy, r = 318, 318, 84
    out.append(("circle", (cx, cy + 9, r), SHADOW))
    out.append(("circle", (cx, cy, r), YELLOW))
    s = 6.2  # Lautsprecher aus dem 24er-SVG-Pfad der App
    ox, oy = cx - 10.5 * s, cy - 12 * s
    pts = [(4, 9), (8, 9), (13, 5), (13, 19), (8, 15), (4, 15)]
    out.append(("poly", [(ox + x * s, oy + y * s) for x, y in pts], DARK))
    out.append(("arc", (ox + 13 * s, oy + 12 * s, 3.2 * s, 4.9 * s), DARK))
    return out

def inside(kind, g, x, y):
    if kind == "rect":
        x0, y0, x1, y1 = g
        return x0 <= x < x1 and y0 <= y < y1
    if kind == "rrect":
        x0, y0, x1, y1, r = g
        if not (x0 <= x < x1 and y0 <= y < y1):
            return False
        dx = max(x0 + r - x, 0, x - (x1 - r))
        dy = max(y0 + r - y, 0, y - (y1 - r))
        return dx * dx + dy * dy <= r * r
    if kind == "circle":
        cx, cy, r = g
        return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
    if kind == "arc":
        cx, cy, r0, r1 = g
        dx, dy = x - cx, y - cy
        d = dx * dx + dy * dy
        return r0 * r0 <= d <= r1 * r1 and dx > 0 and abs(dy) < dx * 1.1
    if kind == "poly":
        c = False
        n = len(g)
        for i in range(n):
            x1, y1 = g[i]
            x2, y2 = g[(i + 1) % n]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                c = not c
        return c
    raise ValueError(kind)

def bbox(kind, g):
    if kind in ("rect", "rrect"):
        return g[0], g[1], g[2], g[3]
    if kind == "circle":
        return g[0] - g[2], g[1] - g[2], g[0] + g[2], g[1] + g[2]
    if kind == "arc":
        return g[0], g[1] - g[3], g[0] + g[3], g[1] + g[3]
    xs = [p[0] for p in g]; ys = [p[1] for p in g]
    return min(xs), min(ys), max(xs), max(ys)

def render(size, rounded_bg, ss=3):
    sc = 512 / size
    sh = [(k, g, c, bbox(k, g)) for k, g, c in shapes(rounded_bg)]
    rows = []
    offs = [(i + 0.5) / ss for i in range(ss)]
    for py in range(size):
        row = bytearray([0])
        for px in range(size):
            acc = [0, 0, 0, 0]
            for oy in offs:
                y = (py + oy) * sc
                for ox in offs:
                    x = (px + ox) * sc
                    col = None
                    for k, g, c, (bx0, by0, bx1, by1) in reversed(sh):
                        if bx0 <= x <= bx1 and by0 <= y <= by1 and inside(k, g, x, y):
                            col = c
                            break
                    if col:
                        acc[0] += col[0]; acc[1] += col[1]; acc[2] += col[2]; acc[3] += 255
            n = ss * ss
            a = acc[3] / n
            if a:
                row += bytes((round(acc[0] * 255 / acc[3]), round(acc[1] * 255 / acc[3]),
                              round(acc[2] * 255 / acc[3]), round(a)))
            else:
                row += b"\0\0\0\0"
        rows.append(bytes(row))
    return rows

def write_png(path, size, rows):
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    raw = zlib.compress(b"".join(rows), 9)
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)))
        f.write(chunk(b"IDAT", raw))
        f.write(chunk(b"IEND", b""))

if __name__ == "__main__":
    os.makedirs("icons", exist_ok=True)
    jobs = [
        ("icons/icon-192.png", 192, True),
        ("icons/icon-512.png", 512, True),
        ("icons/icon-maskable-512.png", 512, False),
        ("icons/apple-touch-icon.png", 180, False),
    ]
    for path, size, rounded in jobs:
        write_png(path, size, render(size, rounded))
        print("geschrieben:", path)
