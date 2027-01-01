"""Les cosmétiques des quatre emplacements, en couches transparentes.

Comme accessories.py, tout suit les repères du rig (`anchors`). `base` est l'image de
la créature : ce qui passe derrière elle y est caché, les habits s'y limitent.
"""
import math

from PIL import Image

from rig import H

DARK = H('#1d1830')
RED, DEEP = H('#e8344e'), H('#b0203a')
BLUE, SKY = H('#2f7de1'), H('#7ab4ff')
GOLD, OCHRE, LIGHT = H('#ffc22e'), H('#dd8d12'), H('#ffe27a')
WHITE, PEARL = H('#ffffff'), H('#dfe4f0')
PINK = H('#ff6fa5')
GREEN, LEAF = H('#2f7a43'), H('#4fae5c')
BROWN, TAN, STRAW = H('#8a5a2b'), H('#c58a4a'), H('#f0d9a8')
VIOLET, PLUM = H('#8a5fd6'), H('#5b3fd0')
STEEL, IRON = H('#a9b4c8'), H('#6f7a94')
MINT, TEAL = H('#c9fbe9'), H('#7fe3c4')


class Layer:
    """Des pixels de couleur, entourés du contour sombre au moment de les poser."""

    def __init__(self, N):
        self.N = N
        self.cells = {}

    def put(self, x, y, c):
        if 0 <= x < self.N and 0 <= y < self.N:
            self.cells[int(x), int(y)] = c

    def oval(self, cx, cy, rx, ry, c):
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1:
                    self.put(x, y, c)

    def poly(self, points, c):
        for y in range(self.N):
            for x in range(self.N):
                px, py, inside = x + .5, y + .5, False
                for (x1, y1), (x2, y2) in zip(points, points[1:] + points[:1]):
                    if (y1 > py) != (y2 > py) and px < x1 + (py - y1) * (x2 - x1) / (y2 - y1):
                        inside = not inside
                if inside:
                    self.put(x, y, c)

    def line(self, a, b, c):
        steps = int(max(abs(b[0] - a[0]), abs(b[1] - a[1]))) + 1
        for i in range(steps + 1):
            u = i / steps
            self.put(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, c)

    def paste(self, img, hidden_by=None, edge=True):
        """Pose la couche ; `hidden_by` : l'image qui passe devant."""
        pixels = dict(self.cells)
        if edge:
            for x, y in self.cells:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    n = (x + dx, y + dy)
                    if n not in self.cells and 0 <= n[0] < self.N and 0 <= n[1] < self.N:
                        pixels[n] = DARK
        for (x, y), c in pixels.items():
            if hidden_by is None or not hidden_by.getpixel((x, y))[3]:
                img.putpixel((x, y), c + (255,))


def draw(item, N, anchors, base):
    img = Image.new('RGBA', (N, N))
    L = Layer(N)
    hx, hy, r = anchors['h']
    tx, ty, tr = anchors.get('hat', anchors['h'])
    bx, by, brx, bry = anchors['b']
    ex, ey, ew, eh = anchors['eye']
    eyes = sorted([anchors['eye'], anchors['eye2']]) if 'eye2' in anchors else [anchors['eye']]
    front = len(eyes) == 2
    top = max(9, ty - tr * .82)
    # Le cou : sous la tête.
    nx, ny = hx - r * (0 if front else .15), min(N - 9, hy + r * .74)

    if item == 'straw':
        L.oval(tx, top - tr * .2, tr * .55, tr * .42, STRAW)
        L.line((tx - tr * .5, top - tr * .05), (tx + tr * .5, top - tr * .05), RED)
        L.oval(tx, top + tr * .2, tr * 1.1, tr * .2, TAN)
    elif item == 'bobble':
        L.oval(tx, top - tr * .05, tr * .62, tr * .45, BLUE)
        L.oval(tx, top + tr * .28, tr * .74, tr * .18, WHITE)
        L.oval(tx, top - tr * .58, tr * .2, tr * .2, WHITE)
    elif item == 'partyhat':
        tip = (tx, max(3, top - tr * .95))
        L.poly([tip, (tx + tr * .55, top + tr * .2), (tx - tr * .55, top + tr * .2)], PINK)
        for k, c in ((.4, GOLD), (.75, BLUE)):
            y = tip[1] + (top + tr * .2 - tip[1]) * k
            L.line((tx - tr * .5 * k, y), (tx + tr * .5 * k - 1, y), c)
        L.oval(tip[0], tip[1], 1.6, 1.6, GOLD)
    elif item == 'wizard':
        tip = (tx - tr * .45, max(2, top - tr * 1.15))
        L.poly([tip, (tx + tr * .2, top - tr * .45), (tx + tr * .55, top + tr * .15), (tx - tr * .6, top + tr * .15)], VIOLET)
        L.oval(tx, top + tr * .22, tr * .95, tr * .17, PLUM)
        for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            L.put(tx + dx, top - tr * .3 + dy, LIGHT)
    elif item == 'pirate':
        L.oval(tx, top - tr * .1, tr * .62, tr * .5, IRON)
        L.oval(tx, top + tr * .22, tr * 1.05, tr * .22, IRON)
        L.line((tx - tr * .9, top + tr * .25), (tx + tr * .9, top + tr * .25), GOLD)
        for dx, dy in ((-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (0, 1)):
            L.put(tx + dx, top - tr * .15 + dy, WHITE)
    elif item == 'halo':
        y = max(3, ty - tr * 1.35)
        for a in range(0, 360, 6):
            t = math.radians(a)
            L.put(tx + tr * .7 * math.cos(t), y + tr * .22 * math.sin(t), GOLD if a < 180 else LIGHT)
    elif item in ('roundglasses', 'starglasses', 'mask'):
        frame = BROWN if item == 'roundglasses' else GOLD
        boxes = [(x - 1, y - 1, x + w, y + h) for x, y, w, h in eyes]
        if item == 'mask':
            x0, x1 = boxes[0][0] - 2, boxes[-1][2] + 2
            for y in range(min(b[1] for b in boxes) - 1, max(b[3] for b in boxes) + 2):
                for x in range(x0, x1 + 1):
                    # Les yeux restent découverts.
                    if not any(a <= x < a + w and b <= y < b + h for a, b, w, h in eyes):
                        L.put(x, y, RED)
        else:
            for x0, y0, x1, y1 in boxes:
                for x in range(x0, x1 + 1):
                    L.put(x, y0, frame)
                    L.put(x, y1, frame)
                for y in range(y0, y1 + 1):
                    L.put(x0, y, frame)
                    L.put(x1, y, frame)
                if item == 'starglasses':
                    mx, my = (x0 + x1) // 2, (y0 + y1) // 2
                    for x, y in ((mx, y0 - 2), (mx, y0 - 1), (x0 - 1, my), (x0 - 2, my), (x1 + 1, my), (x1 + 2, my), (mx, y1 + 1)):
                        L.put(x, y, LIGHT)
            if front:
                L.line((boxes[0][2] + 1, boxes[0][1] + 1), (boxes[1][0] - 1, boxes[0][1] + 1), frame)
        if not front:
            L.line((hx - r * .6, ey), (boxes[0][0] - 1, ey), RED if item == 'mask' else frame)
    elif item == 'mustache':
        if front:
            mx = (eyes[0][0] + eyes[1][0] + eyes[1][2]) / 2
            my = max(e[1] + e[3] for e in eyes) + 3
        else:
            mx, my = ex + ew + 2, ey + eh + 2
        for side in (-1, 1):
            L.oval(mx + side * 2.6, my, 2.8, 1.5, BROWN)
            L.put(mx + side * 5, my - 1, BROWN)
    elif item == 'bowtie':
        for side in (-1, 1):
            L.poly([(nx, ny + 1), (nx + side * 5.5, ny - 2), (nx + side * 5.5, ny + 5)], RED)
        L.oval(nx, ny + 1.5, 1.6, 1.8, DEEP)
    elif item in ('bell', 'pearls', 'medal'):
        half = r * .75
        for i in range(int(nx - half), int(nx + half) + 1):
            d = (i - nx) / half
            y = ny - 1 + (3.5 if item == 'pearls' else 2) * (1 - d * d)
            if item == 'bell':
                L.put(i, y, RED)
                L.put(i, y + 1, RED)
            elif item == 'pearls':
                L.put(i, y + (i % 2), WHITE if i % 2 else PEARL)
                L.put(i, y + 1, PEARL)
        if item == 'bell':
            L.oval(nx, ny + 5, 2.6, 2.6, GOLD)
            L.line((nx - 1, ny + 6), (nx + 1, ny + 6), DARK)
        elif item == 'pearls':
            L.oval(nx, ny + 4.5, 1.6, 1.8, SKY)
        else:
            for side, c in ((-1, BLUE), (1, RED)):
                for w in (0, 1):
                    L.line((nx + side * 4 + w, ny - 1), (nx + w, ny + 4), c)
            L.oval(nx + .5, ny + 6, 3, 3, GOLD)
            L.oval(nx + .5, ny + 6, 1.3, 1.3, LIGHT)
    elif item in ('herocape', 'leafcape'):
        main, shade = (RED, DEEP) if item == 'herocape' else (LEAF, GREEN)
        if front:
            # Vue de face, elle passe derrière et dépasse des deux côtés.
            # Assez large pour se voir derrière les pattes et les bras.
            y0, y1 = by - bry * 1.05, N - 3
            left, right = 2, N - 3
            hem = [(left + (right - left) * i / 6, y1 - (0 if i % 2 else 3)) for i in range(7)]
            L.poly([(bx - brx * .6, y0), (bx + brx * .6, y0), (right, y1 - 3)] + hem[::-1], main)
        else:
            # De profil, elle couvre le dos et retombe derrière.
            y0, y1 = by - bry - 2, min(N - 4, by + bry * .8)
            left = max(1, bx - brx - 6)
            hem = [(left + (bx - left) * i / 4, y1 - (0 if i % 2 else 3)) for i in range(5)]
            L.poly([(nx - r * .3, ny - 2), (bx - brx * .1, y0), (bx - brx * .8, y0 + 1), (left, y1 - 4)]
                   + hem + [(nx - r * .2, ny + 1)], main)
        for u in (.3, .65):
            if item == 'herocape':
                L.line((nx - r * .4, ny), (left + (bx - left) * u, y1 - 3), shade)
        if item == 'leafcape':
            for x, y in list(L.cells):
                if (x // 3 + y // 3) % 2 and (x + y) % 3:
                    L.put(x, y, shade)
        if front:
            L.paste(img, hidden_by=base)
        else:
            for x, y in list(L.cells):
                # La tête passe devant.
                if (x - hx) ** 2 + (y - hy) ** 2 <= (r * 1.05) ** 2:
                    del L.cells[x, y]
            L.paste(img)
        # Le fermoir, devant.
        L = Layer(N)
        L.line((nx - r * .45, ny), (nx + r * .25, ny + 1), main)
        L.oval(nx, ny + 1, 1.6, 1.6, GOLD if item == 'herocape' else TAN)
    elif item == 'wings':
        if front:
            for side in (-1, 1):
                root = bx + side * brx * .7
                for dx, dy, rx, ry, c in ((7, -6, 6.5, 5.5, MINT), (6, 4, 4.5, 3.8, TEAL)):
                    x = min(N - rx - 1, max(rx + 1, root + side * dx))
                    L.oval(x, by - bry * .6 + dy, rx, ry, c)
                    L.line((root, by - bry * .6), (x, by - bry * .6 + dy), WHITE)
            L.paste(img, hidden_by=base)
        else:
            # Dressées sur le dos.
            root = (bx - brx * .1, by - bry * .7)
            for x, y, rx, ry, c in ((root[0] - 7, root[1] - 8, 4.8, 7, MINT), (root[0] - 10, root[1] - 1, 5, 3.6, TEAL)):
                x, y = max(rx + 1, x), max(ry + 1, y)
                L.oval(x, y, rx, ry, c)
                L.line(root, (x, y), WHITE)
            L.paste(img)
        L = Layer(N)
    elif item == 'backpack':
        x, y = max(6, bx - brx * .85), by - bry * .25
        L.oval(x, y, 5, 6.2, LEAF)
        L.oval(x, y + 2, 3.5, 2.8, GREEN)
        L.put(x, y + 1, GOLD)
        L.line((x + 2, y - 5), (x + 6, y - 2), BROWN)
        L.line((x + 6, y - 2), (x + 6, y + 4), BROWN)
    elif item in ('sweater', 'armor'):
        # Sur le corps seulement, sous les yeux.
        under = max(e[1] + e[3] for e in eyes) + 5
        y0 = int(max(by - bry * .75, under if front else by - bry * .75))
        y1 = int(min(N - 1, by + bry * .75))
        for y in range(y0, y1 + 1):
            for x in range(N):
                inside = ((x + .5 - bx) / (brx * 1.05)) ** 2 + ((y + .5 - by) / (bry * 1.15)) ** 2 <= 1
                # La tête passe devant.
                head = not front and (x - hx) ** 2 + (y - hy) ** 2 <= (r * 1.02) ** 2
                if inside and not head and base.getpixel((x, y))[3]:
                    if item == 'sweater':
                        L.put(x, y, RED if (y - y0) // 2 % 2 == 0 else WHITE)
                    else:
                        L.put(x, y, IRON if y in (y0, y1) or (x + 1) % 7 == 0 else STEEL)
        if item == 'armor':
            mx = bx + (0 if front else brx * .1)
            my = (y0 + y1) // 2
            for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                L.put(mx + dx, my + dy, GOLD)
    elif item == 'buoy':
        cy, rx, ry = min(N - 8, by + bry * .35), min(brx + 3.5, N / 2 - 2), max(5, bry * .6)
        back = Layer(N)
        for y in range(N):
            for x in range(N):
                d = ((x + .5 - bx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2
                hole = ((x + .5 - bx) / (rx - 4)) ** 2 + ((y + .5 - cy) / max(1.5, ry - 3.5)) ** 2
                if d <= 1 and hole > 1:
                    stripe = int((math.atan2(y + .5 - cy, x + .5 - bx) + math.pi) / (math.pi / 4)) % 2
                    (L if y + .5 >= cy else back).put(x, y, RED if stripe else WHITE)
        back.paste(img, hidden_by=base)
    else:
        raise ValueError(item)
    L.paste(img)
    return img
