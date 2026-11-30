# Counts magenta pixels below the first non-magenta pixel of each column:
# holes in the terrain. python3 tools/land-holes.py shots/c-high.png ...
import sys
from PIL import Image
for f in sys.argv[1:]:
    im = Image.open(f).convert('RGB')
    w, h = im.size
    px = im.load()
    holes = []
    for x in range(w):
        seen = False
        for y in range(h):
            # skip the HUD: portrait, minimap and the title text
            if (x < 270 and y < 100) or (x > 1090 and y < 215) or (380 < x < 880 and 180 < y < 300):
                continue
            r, g, b = px[x, y]
            mag = r > 230 and g < 40 and b > 230
            if not mag:
                seen = True
            elif seen:
                holes.append((x, y))
    print(f, len(holes), holes[:10])
