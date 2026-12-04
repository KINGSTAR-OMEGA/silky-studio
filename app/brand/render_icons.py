"""Draw the Silky Studio logo (same geometry as logo.svg / logo-small.svg) with Pillow at 8x supersampling and pack
silky.ico (PNG entries, 256..16 px) + icon-192/512.png. No browser needed.  usage: python render_icons.py"""
import os, struct
import numpy as np
from PIL import Image, ImageDraw
here = os.path.dirname(os.path.abspath(__file__))
SS = 8

def bez(p0, p1, p2, p3, n=120):
    t = np.linspace(0, 1, n)[:, None]
    return (1-t)**3*np.array(p0) + 3*(1-t)**2*t*np.array(p1) + 3*(1-t)*t**2*np.array(p2) + t**3*np.array(p3)

def ribbon_path(small):
    if small:
        segs = [((200,78),(164,18),(52,40),(52,104)), ((52,104),(52,172),(204,116),(204,172)), ((204,172),(204,236),(90,232),(48,180))]
    else:
        segs = [((196,82),(160,30),(62,46),(62,104)), ((62,104),(62,166),(194,112),(194,170)), ((194,170),(194,226),(98,224),(58,176))]
    return np.vstack([bez(*s) for s in segs])

def gradient(size, bbox, stops, p0=(0.15, 0), p1=(0.85, 1)):
    """SVG objectBoundingBox linear gradient"""
    x0, y0, x1, y1 = bbox; w, h = x1-x0, y1-y0
    ys, xs = np.mgrid[0:size, 0:size].astype(np.float32)
    ax, ay = x0 + p0[0]*w, y0 + p0[1]*h; bx, by = x0 + p1[0]*w, y0 + p1[1]*h
    dx, dy = bx-ax, by-ay
    t = np.clip(((xs-ax)*dx + (ys-ay)*dy) / (dx*dx + dy*dy), 0, 1)
    out = np.zeros((size, size, 3), np.float32)
    for c in range(3):
        out[..., c] = np.interp(t, [s[0] for s in stops], [s[1][c] for s in stops])
    return out

hexc = lambda h: tuple(int(h[i:i+2], 16) for i in (1, 3, 5))
def render(px, small):
    S = px * SS; k = S / 256.0
    # background gradient (135 deg)
    bg = gradient(S, (0, 0, S, S), [(0, hexc("#262b4d" if small else "#252a4a")), (1, hexc("#0d1020"))], (0, 0), (1, 1))
    img = Image.fromarray(bg.astype(np.uint8), "RGB").convert("RGBA")
    pts = ribbon_path(small) * k
    bbox = (pts[:, 0].min(), pts[:, 1].min(), pts[:, 0].max(), pts[:, 1].max())
    grad = gradient(S, bbox, [(0, hexc("#52e0f2")), (0.5, hexc("#6f8dff")), (1, hexc("#b283ff"))])
    def stroke_mask(width):
        """butt-capped stroke as ONE polygon: left offset curve + reversed right offset curve (smooth normals)"""
        m = Image.new("L", (S, S), 0); d = ImageDraw.Draw(m); hw = width * k / 2
        P = pts[np.r_[True, np.hypot(*np.diff(pts, axis=0).T) > 1e-6]]       # drop duplicate joints
        T = np.gradient(P, axis=0); T /= np.hypot(T[:, 0], T[:, 1])[:, None]
        N = np.stack([-T[:, 1], T[:, 0]], axis=1) * hw
        poly = [tuple(p) for p in (P + N)] + [tuple(p) for p in (P - N)[::-1]]
        d.polygon(poly, fill=255)
        return m
    if not small:
        back = Image.fromarray(np.dstack([grad.astype(np.uint8), np.full((S, S), 255, np.uint8)]), "RGBA")
        am = stroke_mask(44).point(lambda v: int(v * 0.35)); img.paste(back, (0, 0), am)
    front = Image.fromarray(np.dstack([grad.astype(np.uint8), np.full((S, S), 255, np.uint8)]), "RGBA")
    img.paste(front, (0, 0), stroke_mask(42 if small else 24))
    d = ImageDraw.Draw(img)
    if not small: d.rectangle([6*k, 6*k, 250*k, 250*k], outline=hexc("#7a5cff") + (140,), width=max(1, int(4*k)))
    dia = [(128,98),(150,123),(128,148),(106,123)] if small else [(128,106),(142,123),(128,140),(114,123)]
    dia = [(x*k, y*k) for x, y in dia]
    d.polygon(dia, fill=hexc("#0d1020") + (255,))
    cx, cy = 128*k, 123*k; shrink = (8 if small else 5) * k / 2
    d.polygon([(cx + (x-cx)*(1 - shrink/ max(abs(x-cx), abs(y-cy), 1e-6)*0) , cy + (y-cy)) for x, y in dia], fill=hexc("#0d1020") + (255,))
    inner = [(cx + (x-cx)*0.72, cy + (y-cy)*0.72) for x, y in dia]
    d.polygon(inner, fill=(255, 255, 255, 255))
    return img.resize((px, px), Image.LANCZOS)

sizes = [256, 128, 64, 48, 32, 24, 16]
imgs = {s: render(s, s < 64) for s in sizes}
import io
data = []
for s in sizes:
    b = io.BytesIO(); imgs[s].save(b, "PNG"); data.append(b.getvalue())
hdr = struct.pack("<HHH", 0, 1, len(sizes)); off = 6 + 16 * len(sizes); ent = b""
for s, d_ in zip(sizes, data):
    ent += struct.pack("<BBBBHHII", 0 if s >= 256 else s, 0 if s >= 256 else s, 0, 0, 1, 32, len(d_), off); off += len(d_)
open(os.path.join(here, "..", "silky.ico"), "wb").write(hdr + ent + b"".join(data))
render(512, False).save(os.path.join(here, "icon-512.png")); imgs[128].resize((192, 192), Image.LANCZOS).save(os.path.join(here, "icon-192.png"))
# contact sheet to eyeball
sheet = Image.new("RGBA", (256+128+64+48+32+24+16+7*20, 276), (26, 29, 39, 255)); x = 10
for s in sizes: sheet.paste(imgs[s], (x, 10), imgs[s]); x += s + 20
sheet.save(os.path.join(here, "_sheet.png"))
print("wrote silky.ico, icon-512.png, icon-192.png, _sheet.png")
