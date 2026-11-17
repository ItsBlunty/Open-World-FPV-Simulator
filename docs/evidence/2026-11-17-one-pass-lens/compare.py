# Two screenshots of the same pinned view: how many pixels differ by more than LEVEL in any channel, and where.
# usage: python -I compare.py a.png b.png [side-by-side.png]     (needs Pillow)
import sys
from PIL import Image, ImageChops

LEVEL = 8
a = Image.open(sys.argv[1]).convert("RGB")
b = Image.open(sys.argv[2]).convert("RGB")
if a.size != b.size:
    print(f"sizes differ: {a.size} {b.size}")
    sys.exit(1)
d = ImageChops.difference(a, b)
# the largest channel difference per pixel
r, g, bl = d.split()
m = ImageChops.lighter(ImageChops.lighter(r, g), bl)
hist = m.histogram()
px = a.size[0] * a.size[1]
differ = sum(hist[LEVEL + 1:])
mx = max(i for i, n in enumerate(hist) if n)
mean = sum(i * n for i, n in enumerate(hist)) / px
box = m.point(lambda v: 255 if v > LEVEL else 0).getbbox()
print(f"{sys.argv[1]} vs {sys.argv[2]}: {a.size[0]}x{a.size[1]}, {differ} of {px} pixels differ by more than {LEVEL} ({100 * differ / px:.3f} %), largest {mx}, mean {mean:.3f}, where {box}")
if len(sys.argv) > 3:
    out = Image.new("RGB", (a.size[0] * 2 + 8, a.size[1]), (255, 0, 255))
    out.paste(a, (0, 0))
    out.paste(b, (a.size[0] + 8, 0))
    out.save(sys.argv[3])
