"""Accessoires des aptitudes, dessinés en couches transparentes par-dessus la créature.

`anchors` vient du rig : la tête et l'œil de l'image, pour que l'accessoire suive
chaque pose.
"""
import math

from PIL import Image

from rig import H

DARK = H('#1d1830')


def draw(aptitude, N, anchors):
    img = Image.new('RGBA', (N, N))

    def put(x, y, c):
        if 0 <= x < N and 0 <= y < N:
            img.putpixel((int(x), int(y)), c + (255,))

    def disc(cx, cy, rx, ry, fill, edge=DARK):
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                d = ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2
                if d <= 1:
                    put(x, y, fill)
                elif ((x + .5 - cx) / (rx + 1)) ** 2 + ((y + .5 - cy) / (ry + 1)) ** 2 <= 1:
                    put(x, y, edge)

    hx, hy, r = anchors['h']
    ex, ey, ew, eh = anchors['eye']
    # Les couvre-chefs ont leur repère quand le sommet du crâne n'est pas au-dessus de la tête.
    tx, ty, tr = anchors.get('hat', anchors['h'])
    # Les deux yeux de ceux qu'on voit de face.
    eyes = [anchors['eye'], anchors['eye2']] if 'eye2' in anchors else []
    if eyes and aptitude in ('code', 'glasses'):
        eyes.sort()
        for x0, y0, w, h in eyes:
            for y in range(y0 - 2, y0 + h + 2):
                for x in range(x0 - 2, x0 + w + 2):
                    side = x in (x0 - 2, x0 + w + 1)
                    end = y in (y0 - 2, y0 + h + 1)
                    if side and end:
                        continue
                    if aptitude == 'glasses' or side or end:
                        put(x, y, DARK)
            put(x0, y0, H('#c8f4ff'))
            if aptitude == 'glasses':
                put(x0 + 1, y0, H('#7aa7e8'))
        (x0, y0, w, _), (x1, _, _, _) = eyes
        for x in range(x0 + w + 2, x1 - 1):
            put(x, y0, DARK)
    elif aptitude == 'code':
        # Lunettes rondes et leur branche.
        left, right, top, bottom = ex - 2, ex + ew + 1, ey - 2, ey + eh
        for x in range(left + 1, right):
            put(x, top, DARK)
            put(x, bottom, DARK)
        for y in range(top + 1, bottom):
            put(left, y, DARK)
            put(right, y, DARK)
        for x in range(int(hx - r * .6), left):
            put(x, ey, DARK)
        put(right + 1, ey, DARK)
        put(left + 1, top + 1, H('#c8f4ff'))
    elif aptitude == 'game':
        # Casque : un arceau et une oreillette, là où sont les oreilles.
        hx, hy, r = anchors.get('ear', anchors['h'])
        for a in range(195, 336, 3):
            t = math.radians(a)
            for d, c in ((1.5, DARK), (.5, H('#e8344e')), (-.5, DARK)):
                put(hx + (r + d) * math.cos(t) - r * .1, hy + (r + d) * math.sin(t), c)
        disc(hx - r * .68, hy - r * .05, r * .22, r * .34, H('#e8344e'))
    elif aptitude == 'creative':
        x = tx - tr * .1
        y = max(ty - tr * .86, tr * .3 + 3)
        disc(x, y, tr * .72, tr * .27, H('#c9303c'))
        disc(x - tr * .1, y - tr * .2, tr * .45, tr * .2, H('#e8545a'), edge=H('#c9303c'))
        put(x - tr * .1, y - tr * .5, DARK)
        put(x - tr * .1, y - tr * .5 - 1, DARK)
    elif aptitude == 'music':
        # Deux croches au-dessus de l'arrière de la tête.
        x = int(max(2, hx - r * 1.6))
        y = int(max(2, hy - r * 1.5))
        note = ['..#####', '..#...#', '..#...#', '..#...#', '###.###', '###.###']
        cells = {(x + i, y + j) for j, row in enumerate(note) for i, c in enumerate(row) if c == '#'}
        for cx, cy in cells:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (cx + dx, cy + dy) not in cells:
                    put(cx + dx, cy + dy, H('#ffffff'))
        for cx, cy in cells:
            put(cx, cy, H('#5b3fd0'))
    elif aptitude == 'bow':
        # Nœud rose sur le dessus de la tête, vers l'arrière.
        x, y = tx - tr * .5, max(5, ty - tr * .9)
        for side in (-1, 1):
            disc(x + side * tr * .3, y, tr * .24, tr * .22, H('#ff6fa5'))
        disc(x, y, tr * .11, tr * .13, H('#ffc0d8'))
    elif aptitude == 'cap':
        x, y = tx, max(6, ty - tr * .82)
        disc(x, y, tr * .6, tr * .38, H('#2f7de1'))
        for i in range(int(x), int(x + tr * 1.15)):
            put(i, y + tr * .3, H('#7ab4ff'))
            put(i, y + tr * .3 + 1, DARK)
        put(x, y - tr * .42, H('#ffffff'))
    elif aptitude == 'scarf':
        # Sous la tête, avec un pan qui pend.
        y0 = min(N - 10, hy + r * .72)
        for i in range(int(hx - r * .8), int(hx + r * .55)):
            d = abs(i - (hx - r * .12)) / (r * .7)
            y = y0 + 2 * (1 - d * d)
            put(i, y - 1, DARK)
            for j, c in enumerate(('#e8344e', '#e8344e', '#b0203a')):
                put(i, y + j, H(c))
            put(i, y + 3, DARK)
        x = int(hx - r * .5)
        for j in range(3, 9):
            put(x - 1, y0 + j, DARK)
            for i in range(3):
                put(x + i, y0 + j, H('#ffd23f' if j in (5, 7) else '#e8344e'))
            put(x + 3, y0 + j, DARK)
        for i in range(3):
            put(x + i, y0 + 9, DARK)
    elif aptitude == 'flower':
        x, y = tx - tr * .55, max(5, ty - tr * .72)
        for k in range(5):
            t = math.radians(k * 72 - 90)
            disc(x + 2.6 * math.cos(t), y + 2.6 * math.sin(t), 1.7, 1.7, H('#ffffff'))
        disc(x, y, 1.6, 1.6, H('#ffc22e'), edge=H('#e0781a'))
    elif aptitude == 'glasses':
        left, right = ex - 2, ex + ew + 1
        for y in range(ey - 1, ey + eh):
            for x in range(left, right + 1):
                put(x, y, DARK)
        for x in range(int(hx - r * .6), left):
            put(x, ey, DARK)
        put(right + 1, ey, DARK)
        put(left + 1, ey, H('#c8f4ff'))
        put(left + 2, ey, H('#7aa7e8'))
    elif aptitude == 'crown':
        w = max(8, int(tr * .95)) | 1
        x0 = int(tx - w / 2)
        base = int(max(8, ty - tr * .82))
        cells = set()
        for i in range(w):
            peak = min(abs(i), abs(i - w // 2), abs(i - (w - 1)))
            for j in range(0, max(3, 6 - peak)):
                cells.add((x0 + i, base - j))
        for x, y in cells:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (x + dx, y + dy) not in cells:
                    put(x + dx, y + dy, DARK)
        for x, y in cells:
            put(x, y, H('#ffc22e' if y < base - 1 else '#dd8d12'))
        put(x0 + w // 2, base - 2, H('#e8344e'))
    return img
