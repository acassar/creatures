"""Grenouille, axolotl, hibou, renard, pieuvre et panda roux, d'après les vrais animaux.

Chacun a sa silhouette et son nombre de pattes, au lieu des proportions de
l'éléphant (voir rig.py, dont viennent la lumière et le contour).

Coordonnées de l'adulte sur une grille de 32 : le sol est à 30,4, la créature
regarde à droite. Les autres âges sont réduits autour du sol, la tête moins.
"""
import math

from rig import H, face, outline_of, rasterize, stroke

G = 30.4
WHITE = H('#fffaf0')
INK = H('#1d1830')
MOUTH = H('#6b2b45')

# Taille du corps, puis grosseur de la tête en plus : les petits ont une grosse tête.
AGES = {
    'bebe': (.68, 1.2),
    'enfant': (.77, 1.13),
    'ado': (.88, 1.05),
    'adulte': (1.0, 1.0),
    'senior': (.98, 1.0),
}


class Scene:
    """Les formes d'une image, placées en coordonnées d'adulte."""

    def __init__(self, N, stage, ramp, accent, pose):
        self.N, self.k, self.stage = N, N / 32, stage
        self.s, self.hm = AGES[stage]
        self.R = [H(c) for c in ramp]
        self.A = [H(c) for c in accent]
        self.bob = pose['bob']
        self.lie = pose['lie']
        self.head = pose['bob'] + pose['head_dy'] + pose['lie']
        self.body = pose['bob'] * .5 + pose['lie']
        self.parts, self.lined, self.order = [], set(), []
        self.pivot = None
        # Motifs de la variante et l'endroit où ils tombent : (corps, tête).
        self.marks = None

    def look_from(self, x, y):
        """Centre de la tête : elle grossit autour de lui chez les petits."""
        self.pivot = (x, y)

    def at(self, x, y, head=False):
        """Point d'adulte → grille de 32, à l'âge et dans la pose demandés."""
        if head:
            px, py = self.pivot
            x, y = px + (x - px) * self.hm, py + (y - py) * self.hm
        drop = self.head if head else self.body
        return 16 + (x - 16) * self.s, G - (G - y) * self.s + drop

    def size(self, v, head=False):
        return v * self.s * (self.hm if head else 1)

    def _add(self, g, x, y, rx, ry, ramp, shade):
        if g not in self.order:
            self.order.append(g)
        y = min(y, G + .2 - ry)  # Rien ne passe sous le sol.
        x = min(max(x, rx + .7), 31.3 - rx)  # Ni hors de l'image.
        self.parts.append((g, 'e', x, max(y, ry + .7), rx, ry, ramp, shade))

    def oval(self, g, x, y, rx, ry, ramp=None, shade=0, head=False, line=False):
        x, y = self.at(x, y, head)
        self._add(g, x, y, self.size(rx, head), self.size(ry, head), ramp or self.R, shade)
        if line:
            self.lined.add(g)

    def curve(self, g, points, widths, ramp=None, shade=0, head=False, line=False,
              start=0., end=1., ground=None):
        """Suite de disques le long d'une courbe de Bézier : pattes, queues, bras.

        `widths` : épaisseurs à espaces réguliers. `ground` : le dernier point
        reste au sol, quelle que soit la pose (avec `ground` de hauteur levée).
        """
        p = [self.at(x, y, head) for x, y in points]
        if ground is not None:
            p[-1] = (p[-1][0], G - (G - points[-1][1]) * self.s - ground)
        for i in range(33):
            u = start + (end - start) * i / 32
            q = list(p)
            while len(q) > 1:
                q = [((1 - u) * a[0] + u * b[0], (1 - u) * a[1] + u * b[1]) for a, b in zip(q, q[1:])]
            n = u * (len(widths) - 1)
            j = min(int(n), len(widths) - 2)
            w = self.size(widths[j] + (widths[j + 1] - widths[j]) * (n - j), head)
            w = max(w, .5)
            self._add(g, q[0][0], q[0][1], w, w, ramp or self.R, shade)
        if line:
            self.lined.add(g)

    def draw(self):
        img, px, gid, put = rasterize(self.N, self.parts, self.R)
        # Un trait là où une partie marquée passe devant une autre.
        rank = {g: i for i, g in enumerate(self.order)}
        lines = []
        for j in range(self.N):
            for i in range(self.N):
                g = gid[j][i]
                if g not in self.lined:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    a, b = i + dx, j + dy
                    if 0 <= a < self.N and 0 <= b < self.N and gid[b][a] and rank[gid[b][a]] < rank[g]:
                        lines.append((i, j))
                        break
        for i, j in lines:
            put(i, j, self.R[1])
        # Les motifs de variante se posent sur le corps et la tête, avant le visage.
        if self.marks:
            paint, (body, head) = self.marks
            paint(put, gid, self.R, dict(b=self.body_anchor(*body), h=self.anchor(*head, head=True)))
        return img, gid, put

    def px(self, x, y, head=False):
        x, y = self.at(x, y, head)
        return int(x * self.k), int(y * self.k)

    def anchor(self, x, y, r, head=False):
        x, y = self.at(x, y, head)
        return x * self.k, y * self.k, self.size(r, head) * self.k

    def body_anchor(self, x, y, rx, ry):
        x, y = self.at(x, y)
        return x * self.k, y * self.k, self.size(rx) * self.k, self.size(ry) * self.k


def dot(put, x, y, c, wide=1, tall=1):
    for a in range(wide):
        for b in range(tall):
            put(x + a, y + b, c)


def path(put, points, c):
    """Ligne brisée d'un pixel d'épaisseur."""
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(n + 1):
            put(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c)


def round_eye(put, cx, cy, r, mood, blink, iris, lid, inner=1, pupil='round'):
    """Œil rond à paupière : grenouille, hibou, pieuvre. `inner` : côté du nez."""
    if mood == 'surpris':
        r += 1
    cells = [(x, y) for y in range(-r, r + 1) for x in range(-r, r + 1) if x * x + y * y <= r * r + r * .6]
    shut = blink or mood in ('dort', 'joie', 'baille')
    # Paupière supérieure : hauteur fermée, colonne par colonne.
    def covered(x, y):
        if mood == 'boude':
            return y < 0
        if mood == 'fache':
            return y < -r * .1 + x * inner * .7 - r * .2
        return False

    for x, y in cells:
        put(cx + x, cy + y, lid if shut or covered(x, y) else iris)
    for x, y in cells:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if (x + dx, y + dy) not in cells:
                put(cx + x + dx, cy + y + dy, INK)
    if shut:
        for x in range(-r, r + 1):
            bend = round(abs(x) * .6) - 1 if mood == 'joie' else 1 - round(abs(x) * .4)
            put(cx + x, cy + bend, INK)
        return
    w = max(1, r - (2 if mood == 'surpris' else 0))
    if pupil == 'bar':  # Pupille horizontale.
        rows, cols = range(-max(1, r // 2) + 1, max(1, r // 2) + 1), range(-w, w + 1)
    elif pupil == 'small':
        rows = cols = range(-1, 2) if r >= 3 else range(0, 2)
    else:
        rows, cols = range(-w + 1, w + 1), range(-w + 1, w + 1)
    for x in cols:
        for y in rows:
            corner = pupil != 'small' and x in (cols[0], cols[-1]) and y in (rows[0], rows[-1])
            if not corner and not covered(x, y) and (x, y) in cells:
                put(cx + x, cy + y, INK)
    hy = cy - w + 1 if not covered(-1, -w + 1) else cy + 1
    put(cx - max(0, w - 1), hy, H('#ffffff'))
    for x in range(-r, r + 1):
        edge = [y for _, y in cells if _ == x and not covered(x, y)]
        if edge and (mood == 'boude' or mood == 'fache'):
            put(cx + x, cy + min(edge) - 1, INK)


def brows(put, cx, cy, r, color, inner=1):
    """Les sourcils blancs des anciens."""
    for x in range(-r, r + 1):
        put(cx + x, cy - r - 2 + (1 if x * inner > r // 2 else 0), color)


def two_eyes(sc, put, spots, r, mood, blink, iris, lid, pupil='small'):
    """Les deux yeux et leurs repères pour les lunettes."""
    boxes = []
    for (x, y), size, inner in zip(spots, r, (1, -1)):
        cx, cy = sc.px(x, y, head=True)
        round_eye(put, cx, cy, size, mood, blink, iris, lid, inner, pupil)
        if sc.stage == 'senior':
            brows(put, cx, cy, size, H('#ffffff'), inner)
        boxes.append((cx - size + 1, cy - size + 1, 2 * size - 1, 2 * size - 1))
    return boxes


def eye_radius(sc, adult, young):
    return young if sc.stage in ('bebe', 'enfant') else adult


def open_mouth(put, x, y, mood):
    """La bouche qui s'ouvre quand elle est surprise ou qu'elle bâille."""
    w, h = (3, 3) if mood == 'surpris' else (4, 3)
    for a in range(w):
        for b in range(h):
            if not (a in (0, w - 1) and b in (0, h - 1)):
                put(x + a, y + b, MOUTH)


def frog(sc, mood, blink, legs, up, ear_flap, anchors):
    """Assise, vue de face : rien ne passe devant la grande bouche."""
    R, A = sc.R, sc.A
    sc.look_from(16, 18)
    far_rear, far_front, near_rear, near_front = legs
    sc.oval('h', 16, 23.6, 6.6, 5.6)
    sc.oval('ei', 16, 25.2, 4.8, 4.4, A, shade=.3)
    # Cuisses repliées de chaque côté et longs pieds palmés.
    for g, side, lift in (('t1', -1, far_rear), ('t2', 1, near_rear)):
        sc.curve(g, ((16 + side * 6, 23.5), (16 + side * 11.5, 21.5), (16 + side * 9.5, 28)), (2.4, 3.2, 1.6),
                 shade=-.1, line=True, ground=lift + 1.6)
        sc.curve(g, ((16 + side * 9.5, 28.6), (16 + side * 11, 29.6)), (1.4, 1), line=True, ground=lift + .5)
        for x, y in ((14.4, 29), (14.2, 30.2), (12.2, 30.3)):
            sc.curve(g, ((16 + side * 10.5, 29.5), (16 + side * x, y)), (.8, .65), line=True,
                     ground=lift + G - y - .3)
    # Deux pattes avant droites, les doigts écartés.
    for g, side, lift in (('a1', -1, far_front), ('a2', 1, near_front)):
        sc.curve(g, ((16 + side * 4.4, 22), (16 + side * 5.4, 25.5), (16 + side * 4.6, 29.2)), (2, 1.4, 1.1),
                 shade=.1, line=True, ground=lift + 1.1)
        for dx, y in ((-1.9, 30), (0, 30.3), (1.9, 30)):
            sc.curve(g, ((16 + side * 4.6, 29), (16 + side * 4.6 + dx, y)), (.8, .6), line=True,
                     ground=lift + G - y - .3)
    # La tête, large et plate, d'un seul tenant avec les globes des yeux.
    for x in (10.6, 21.4):
        sc.oval('b', x, 13, 4, 3.9, head=True, line=True)
    sc.oval('b', 16, 17.4, 9.4, 5.2, head=True, line=True)
    img, gid, put = sc.draw()

    # Taches sombres, narines et grande bouche.
    for x, y, w in ((3.4, 24.5, 2), (5.2, 26.4, 1), (27.6, 24.8, 2), (26.4, 26.6, 1)):
        dot(put, *sc.px(x, y), R[1], w, 2)
    for x, y, w in ((8.6, 17, 2), (23, 16.6, 2), (15, 13.4, 2)):
        dot(put, *sc.px(x, y, head=True), R[2], w, 1)
    for x in (14.2, 17.4):
        dot(put, *sc.px(x, 16.4, head=True), R[0])
    lift = -1 if mood == 'joie' else 1 if mood in ('boude', 'fache') else 0
    mouth = [sc.px(x, y, head=True) for x, y in ((8.4, 18.6), (11.4, 20.2), (16, 20.8), (20.6, 20.2), (23.6, 18.6))]
    mouth = [(x, y + (lift if i in (0, 4) else 0)) for i, (x, y) in enumerate(mouth)]
    path(put, mouth, R[0])
    if mood in ('surpris', 'baille'):
        x, y = sc.px(16, 20.4, head=True)
        open_mouth(put, x - 2, y, mood)
    r = eye_radius(sc, 3, 2)
    boxes = two_eyes(sc, put, ((10.6, 12.8), (21.4, 12.8)), (r, r), mood, blink, H('#ffcf3a'), R[3], pupil='bar')
    if anchors is not None:
        anchors.update(eye=boxes[1], eye2=boxes[0], h=sc.anchor(16, 17, 8, head=True),
                       hat=sc.anchor(16, 16.6, 6.4, head=True),
                       ear=sc.anchor(16, 19, 9.2, head=True), b=sc.body_anchor(16, 17.6, 8, 5))
    return img


def axolotl(sc, mood, blink, legs, up, ear_flap, anchors):
    R, A = sc.R, sc.A
    sc.look_from(21.5, 20.5)
    far_rear, far_front, near_rear, near_front = legs
    frill = [A[0], A[1], A[2], A[3]]

    def gill(g, a, b, c, shade):
        tip = (a[0] + (c[0] - a[0]) * ear_flap, a[1] + (c[1] - a[1]) * ear_flap)
        mid = (a[0] + (b[0] - a[0]) * ear_flap, a[1] + (b[1] - a[1]) * ear_flap)
        sc.curve(g, (a, mid, tip), (1.1, .8, .6), [A[1], A[2], A[3]], shade, head=True, line=True)
        # Les franges, de part et d'autre de la tige.
        for u in (.45, .68, .9):
            x = (1 - u) ** 2 * a[0] + 2 * u * (1 - u) * mid[0] + u * u * tip[0]
            y = (1 - u) ** 2 * a[1] + 2 * u * (1 - u) * mid[1] + u * u * tip[1]
            dx, dy = tip[0] - a[0], tip[1] - a[1]
            n = math.hypot(dx, dy) or 1
            for side in (-1, 1):
                sc.oval(g, x - side * dy / n * 1.3, y + side * dx / n * 1.3, .65, .65, frill, shade, head=True)

    def limb(g, x, lift, shade, line=False):
        sc.curve(g, ((x, 25), (x - 1, 27.5), (x + .2, 29.3)), (1.7, 1.3, 1), shade=shade, line=line,
                 ground=lift + .8)
        for dx, y in ((-1.3, 30), (.6, 30.3), (2.2, 29.7)):
            sc.curve(g, ((x + .2, 29.2), (x + dx, y)), (.75, .6), shade=shade, ground=lift + G - y - .2)

    limb('far1', 12.5, far_rear, -1.3)
    limb('far2', 24.5, far_front, -1.3)
    # Longue queue aplatie, bordée de sa nageoire.
    tail = ((10, 24.5), (5, 26), (1.8, 20.5 if up else 23))
    sc.curve('fin', ((10, 22.5), (4.5, 23), (tail[2][0], tail[2][1] - .8)), (2.4, 2, .7),
             [R[2], R[3], R[4], R[5]], .5)
    sc.curve('fin', ((10, 26), (5, 28.3), (tail[2][0] + .3, tail[2][1] + 1)), (1.6, 1.4, .6),
             [R[2], R[3], R[4], R[5]], .2)
    sc.curve('tail', tail, (3.4, 2.2, .7), line=True)
    # Trois branchies de chaque côté de la tête.
    gill('g1', (17, 18), (13.5, 14.5), (11, 12), -.2)
    gill('g2', (16, 20.5), (12.5, 19), (9, 18.5), 0)
    gill('g3', (16.5, 23), (13, 23.5), (10.5, 25.5), -.2)
    gill('g4', (25, 16.5), (26.5, 13.5), (27.5, 10.5), -.3)
    gill('g5', (27, 18), (29, 16), (31, 14.5), -.3)
    gill('g6', (27.5, 21), (29.5, 20.5), (31.5, 20.5), -.4)
    sc.curve('b', ((9.5, 24.5), (14, 24), (19, 23.5)), (3.4, 4.3, 4))
    sc.oval('h', 21.8, 20.6, 7.8, 5.6, head=True, line=True)
    limb('near1', 10, near_rear, .1, True)
    limb('near2', 18.5, near_front, .1, True)
    img, gid, put = sc.draw()

    # Deux petits yeux écartés et un large sourire.
    small = 0 if sc.stage in ('bebe', 'enfant') else 1
    boxes = []
    for (x, y), inner in (((21, 19.3), 1), ((27, 19.3), -1)):
        cx, cy = sc.px(x, y, head=True)
        w = 2 + small
        if blink or mood == 'dort':
            path(put, [(cx - 1, cy + 1), (cx + w, cy + 1)], INK)
        elif mood == 'joie':
            path(put, [(cx - 1, cy + 2), (cx + w // 2, cy), (cx + w, cy + 2)], INK)
        else:
            big = 1 if mood == 'surpris' else 0
            side = w + big * 2
            for a in range(side):
                for b in range(side):
                    if side < 4 or not (a in (0, side - 1) and b in (0, side - 1)):
                        put(cx - big + a, cy - big + b, INK)
            put(cx, cy, H('#ffffff'))
            if mood == 'fache':
                path(put, [(cx - 1, cy - 3 if inner > 0 else cy - 1), (cx + w, cy - 1 if inner > 0 else cy - 3)], INK)
            if mood == 'boude':
                path(put, [(cx - 1, cy), (cx + w, cy)], R[1])
                for a in range(-1, w + 1):
                    put(cx + a, cy - 1, R[3])
        if sc.stage == 'senior':
            path(put, [(cx - 1, cy - 3), (cx + w, cy - 3)], H('#ffffff'))
        boxes.append((cx, cy, w, w))
        dot(put, cx - 1, cy + w + 2, A[3], 3, 2)
    corner = -1 if mood not in ('boude', 'fache') else 1
    x0, y0 = sc.px(21.8, 23, head=True)
    x1, _ = sc.px(27.8, 23, head=True)
    mid = (x0 + x1) // 2
    dip = 2 if corner < 0 else -1
    path(put, [(x0, y0 + corner), (x0 + 2, y0 + corner + dip), (mid, y0 + corner + dip + 1),
               (x1 - 2, y0 + corner + dip), (x1, y0 + corner)], R[0])
    if mood in ('surpris', 'baille'):
        open_mouth(put, mid - 2, y0 + 1, mood)
    if anchors is not None:
        anchors.update(eye=boxes[0], eye2=boxes[1], h=sc.anchor(22, 20.4, 6.6, head=True),
                       b=sc.body_anchor(13.5, 24, 6.5, 4.2))
    return img


def owl(sc, mood, blink, legs, up, ear_flap, anchors):
    R, A = sc.R, sc.A
    sc.look_from(16, 12)
    _, _, left, right = legs
    feet = [H('#8a4a10'), H('#c9731a'), H('#f29a2e'), H('#ffbe55')]
    pale = [A[1], A[2], A[3], A[3]]
    sc.curve('tail', ((16, 24), (16, 30)), (3.4, 2.6), shade=-1)
    # Pattes emplumées puis trois serres par pied.
    for g, x, lift in (('f1', 12.6, left), ('f2', 19.4, right)):
        sc.curve(g, ((x, 26.5), (x, 29.4)), (1.5, 1), feet, ground=lift + 1)
        for dx in (-1.8, 0, 1.8):
            sc.curve(g, ((x, 29.2), (x + dx, 30.1)), (.75, .6), feet, ground=lift)
    sc.oval('b', 16, 21.2, 8, 7.8)
    sc.oval('ei', 16, 22.6, 5.4, 5.8, pale, shade=.1)
    # Ailes repliées le long du corps, déployées quand elle s'agite.
    for g, side in (('w1', -1), ('w2', 1)):
        if up:
            sc.curve(g, ((16 + side * 6, 19), (16 + side * 11, 17), (16 + side * 14, 12.5)),
                     (2.8, 2.6, .8), shade=-.5, line=True)
        else:
            sc.curve(g, ((16 + side * 6.3, 17.5), (16 + side * 9.6 * ear_flap, 22), (16 + side * 5.6, 28.6)),
                     (2.2, 2.8, .8), shade=-.6, line=True)
    sc.oval('h', 16, 12, 9, 7.4, head=True, line=True)
    for g, side in (('t1', -1), ('t2', 1)):
        tip = (16 + side * 8.6, 6.8 - 4.8 * ear_flap)
        sc.curve(g, ((16 + side * 5.6, 7.4), tip), (2.2, .5), shade=-.3, head=True)
    # Disques de la face.
    for x in (12.2, 19.8):
        sc.oval('disc', x, 12.6, 4.4, 4.7, pale, shade=.3, head=True, line=True)
    img, gid, put = sc.draw()

    # Plumes du poitrail.
    for x, y in ((13.5, 21), (16, 20.5), (18.5, 21), (12.5, 23.8), (15, 23.4), (17.6, 23.6), (19.8, 24),
                 (14, 26.2), (16.8, 26.4)):
        cx, cy = sc.px(x, y)
        path(put, [(cx - 1, cy - 1), (cx, cy), (cx + 1, cy - 1)], R[2])
    # Front sombre en V entre les deux disques.
    path(put, [sc.px(12, 7.6, head=True), sc.px(15.9, 10.4, head=True), sc.px(19.8, 7.6, head=True)], R[1])
    r = eye_radius(sc, 3, 3)
    boxes = two_eyes(sc, put, ((12.3, 12.4), (19.9, 12.4)), (r, r), mood, blink, H('#ffb21e'), R[3], pupil='small')
    # Bec crochu.
    bx, by = sc.px(15.6, 14.6, head=True)
    opened = 2 if mood in ('joie', 'baille', 'surpris') else 0
    for row, (a, b) in enumerate(((-1, 2), (-1, 2), (0, 1), (0, 1), (0, 0))):
        low = opened if row >= 3 else 0
        for q in range(a, b + 1):
            put(bx + q, by + row + low, feet[2] if q <= 0 else feet[1])
        put(bx + a - 1, by + row + low, feet[0])
        put(bx + b + 1, by + row + low, feet[0])
    if opened:
        dot(put, bx, by + 3, MOUTH, 2, 2)
    put(bx, by + 5 + opened, feet[0])
    if anchors is not None:
        anchors.update(eye=boxes[1], eye2=boxes[0], h=sc.anchor(16, 11.5, 8, head=True),
                       b=sc.body_anchor(16, 21.5, 7.5, 7.4))
    return img


def fox(sc, mood, blink, legs, up, ear_flap, anchors):
    R, A = sc.R, sc.A
    sc.look_from(21.5, 14)
    far_rear, far_front, near_rear, near_front = legs
    dark = [H('#1a0c10'), H('#2c1216'), H('#451a1a'), H('#63281f')]
    cream = [A[1], A[2], A[3], WHITE]

    def leg(g, hip, knee, foot, lift, shade, line=False):
        top = ((hip, 21), (knee, 25.5), (foot, 29.2))
        sc.curve(g, top, (1.9, 1, .85), shade=shade, line=line, ground=lift + 1)
        # La « chaussette » sombre.
        sc.curve(g, top, (1.9, 1, .85), dark, shade, start=.6, ground=lift + 1)
        sc.curve(g, ((foot - .2, 29.6), (foot + 1.2, 29.6)), (.95, .85), dark, shade, ground=lift)

    leg('far1', 13, 12.6, 14.2, far_rear, -1.3)
    leg('far2', 21, 22.4, 23.4, far_front, -1.2)
    # Grosse queue touffue au bout blanc.
    tail = ((9, 20), (2, 23), (0, 16), (4, 11.5))
    if up:
        tail = ((9, 19), (3, 19), (2.5, 13), (6, 7.5))
    sc.curve('tail', tail, (1.5, 3.2, 3.8, 3, .8), shade=-.1, line=True)
    sc.curve('tail', tail, (1.5, 3.2, 3.8, 3, .8), cream, .2, start=.72)
    sc.curve('b', ((10.5, 20.5), (15, 20), (18.5, 19.5)), (4.4, 4.2, 4.6))
    sc.curve('h', ((18.5, 19), (20.5, 15)), (3.8, 3.4))
    sc.oval('ei', 20.3, 20.8, 2.4, 3.6, cream, shade=.1)
    # Cuisse et patte avant proche.
    sc.oval('near1', 10.6, 21.4, 3.2, 3.8, line=True)
    leg('near1', 9.8, 7.4, 8.6, near_rear, .1, True)
    leg('near2', 17.4, 17.2, 17.8, near_front, .1, True)

    def ear(g, base, tip, width, shade, inner):
        tip = (tip[0], base[1] + (tip[1] - base[1]) * ear_flap)
        sc.curve(g, (base, tip), (width, .5), shade=shade, head=True, line=True)
        sc.curve(g, (base, tip), (width, .5), dark, shade, head=True, start=.74)
        if inner:
            sc.curve(g, ((base[0] + .2, base[1]), (tip[0] + .4, tip[1] + 2)), (width * .55, .4), cream, 0, head=True)

    ear('fe', (24, 10.5), (26, 2.5), 2.3, -.7, False)
    sc.oval('h', 21.8, 13.6, 5.4, 4.9, head=True)
    ear('e', (18.6, 10.8), (16.8, 2.2), 2.8, 0, True)
    # Museau fin et pointu, joues blanches en collerette.
    sc.curve('h', ((23.5, 14.2), (30.2, 15.8)), (2.8, .8), head=True)
    sc.curve('cheek', ((17.6, 17.8), (21.5, 16.6), (29.4, 16.6)), (.7, 2.4, .8), cream, .3, head=True)
    img, gid, put = sc.draw()

    ex, ey = sc.px(22.4, 11.8, head=True)
    ew, eh = face(put, ex, ey, sc.k, sc.stage, mood, blink, A[2])
    nx, ny = sc.px(29.9, 14.8, head=True)
    dot(put, nx, ny, INK, 2, 2)
    put(nx + 1, ny + 2, INK)
    sad = mood in ('boude', 'fache')
    path(put, [sc.px(29.6, 16.6, head=True), sc.px(26, 17.2, head=True),
               sc.px(24, 16.4 + (1.6 if sad else 0), head=True)], R[1])
    if sc.stage == 'senior':
        path(put, [(ex - 1, ey - 2), (ex + ew + 1, ey - 2)], H('#ffffff'))
    if anchors is not None:
        anchors.update(eye=(ex, ey, ew, eh), h=sc.anchor(21.8, 13.6, 5.6, head=True),
                       b=sc.body_anchor(14, 20, 6.5, 4.4))
    return img


def redpanda(sc, mood, blink, legs, up, ear_flap, anchors):
    R, A = sc.R, sc.A
    sc.look_from(21.5, 16)
    far_rear, far_front, near_rear, near_front = legs
    black = [H('#150809'), H('#24100f'), H('#3a1916'), H('#55261e')]
    white = [H('#c9b4a4'), H('#e8d8c8'), H('#fbf1e4'), H('#ffffff')]
    pale = [R[4], R[5], A[2], A[3]]

    def leg(g, hip, foot, lift, shade, line=False):
        sc.curve(g, ((hip, 22), (hip - .4, 26), (foot, 29)), (2.1, 1.25, 1), black, shade, line=line,
                 ground=lift + 1.3)
        sc.curve(g, ((foot - .2, 29.5), (foot + 1, 29.5)), (1.1, 1), black, shade, ground=lift)

    leg('far1', 14, 15.2, far_rear, .5)
    leg('far2', 22, 24, far_front, .5)
    # Longue queue annelée.
    tail = ((9, 20), (1, 23), (0, 15), (5, 9.5))
    if up:
        tail = ((9, 19), (2, 19), (2, 11), (7, 6))
    widths = (2.4, 3.2, 3.4, 3.2, 2)
    sc.curve('tail', tail, widths, [R[1], R[1], R[2], R[3]], .1, line=True)
    for i in range(4):
        sc.curve('tail', tail, widths, pale, .2, start=.2 + i * .2, end=.29 + i * .2)
    sc.curve('tail', tail, widths, black, .6, start=.93)
    sc.curve('b', ((10.5, 21), (14.5, 20.5), (18, 21)), (4.8, 5.4, 4.8))
    sc.oval('ei', 15.5, 23.8, 5, 1.7, black, shade=.2)
    sc.oval('near1', 10.8, 22, 2.6, 3, black, shade=.1, line=True)
    leg('near1', 10, 8.8, near_rear, .1, True)
    leg('near2', 17.6, 18, near_front, .1, True)

    def ear(g, base, tip, width, shade):
        tip = (tip[0], base[1] + (tip[1] - base[1]) * ear_flap)
        sc.curve(g, (base, tip), (width, 1.8), white, shade, head=True, line=True)
        sc.curve(g, ((base[0], base[1] + .2), (tip[0] + (base[0] - tip[0]) * .3, tip[1] + (base[1] - tip[1]) * .3)),
                 (width * .55, 1), black, shade + .5, head=True)

    ear('fe', (25.8, 11.5), (28, 7), 2.8, -.6)
    ear('e', (17.2, 11.8), (14.8, 7), 3.2, 0)
    # Tête large et ronde, joues et museau blancs.
    sc.oval('h', 21.8, 15.6, 6.8, 5.8, head=True, line=True)
    sc.oval('cheek', 18.4, 18.4, 2.8, 2.3, white, head=True)
    sc.oval('muzzle', 25.6, 18, 3.6, 2.8, white, shade=.3, head=True)
    sc.oval('brow', 23.4, 11.8, 1.5, .9, white, shade=.3, head=True)
    img, gid, put = sc.draw()

    ex, ey = sc.px(22.6, 13.4, head=True)
    # Larme rousse sombre de l'œil à la bouche.
    path(put, [(ex + 1, ey + 4), sc.px(23.4, 18.4, head=True)], R[1])
    path(put, [(ex + 2, ey + 4), sc.px(24, 18.4, head=True)], R[1])
    ew, eh = face(put, ex, ey, sc.k, sc.stage, mood, blink, A[2])
    nx, ny = sc.px(28, 16.4, head=True)
    dot(put, nx, ny, INK, 3, 2)
    dot(put, nx + 1, ny + 2, INK)
    sad = mood in ('boude', 'fache')
    mx, my = sc.px(28.4, 18.4, head=True)
    path(put, [(mx, my), (mx - 2, my + 1), (mx - 4, my + (2 if sad else 0))], black[2])
    if sc.stage == 'senior':
        path(put, [(ex - 1, ey - 2), (ex + ew + 1, ey - 2)], H('#ffffff'))
    if anchors is not None:
        anchors.update(eye=(ex, ey, ew, eh), h=sc.anchor(21.8, 15.6, 6.4, head=True),
                       b=sc.body_anchor(14, 20.5, 6.5, 5))
    return img


def octopus(sc, mood, blink, legs, up, ear_flap, anchors):
    R, A = sc.R, sc.A
    sc.look_from(16, 17)
    a, b, c, d = legs
    back = [R[1], R[2], R[3], R[4], R[4]]

    def arm(g, points, lift, shade, line, ramp=None, widths=(2.3, 1.5, .9, .6)):
        sc.curve(g, points, widths, ramp, shade, line=line, ground=lift + .4)

    # Huit bras : quatre derrière, plus sombres, et quatre devant.
    raised = 8 if up else 0
    arm('r1', ((11, 20), (4, 17), (1, 25 - raised), (4.5, 23 - raised)), a * .5, -.6, True, back)
    arm('r4', ((21, 20), (28, 17), (31, 25 - raised), (27.5, 23 - raised)), d * .5, -.6, True, back)
    # Le manteau, haut et rejeté en arrière, puis le bas de la tête.
    sc.curve('b', ((13.8, 9.5), (15.5, 13), (16, 18)), (7.6, 7.2, 6), head=True)
    sc.oval('h', 16, 19.6, 7, 4.4)
    # Six bras en éventail au sol, bien séparés, le bout relevé.
    # Six bras en éventail au sol, un clair, un sombre, pour qu'on les compte.
    thin = (2, 1.5, 1.15, .7)
    dark = [R[0], R[1], R[2], R[2], R[3]]
    for g, base, bend, foot, tip, lift, deep in (
            ('n2', (13, 22), (9.5, 25), (7, 30.6), (8.4, 30), b, True),
            ('n4', (17.2, 22), (19.5, 26), (17.5, 30.6), (19.4, 30), c, True),
            ('n6', (21, 21), (28, 23), (30.5, 31), (31, 28), d, True),
            ('n1', (11, 21), (4, 23), (1.5, 31), (1, 28), a, False),
            ('n3', (14.8, 22), (12.5, 26), (14.5, 30.6), (12.6, 30), b, False),
            ('n5', (19, 22), (22.5, 25), (25, 30.6), (23.6, 30), c, False)):
        arm(g, (base, bend, foot, tip), lift, -.4 if deep else .7, False, dark if deep else None, widths=thin)
    img, gid, put = sc.draw()

    # Ventouses sous les bras de devant.
    for x, y in ((3.6, 24.6), (2.4, 27), (13, 25.6), (13.6, 28), (21.4, 25.4), (23.6, 27.8)):
        cx, cy = sc.px(x, y)
        if 0 <= cy < sc.N and 0 <= cx < sc.N and str(gid[cy][cx]).startswith('n'):
            put(cx, cy, A[3])
    # Mouchetures du manteau.
    for x, y in ((10, 7), (13.5, 4.8), (9, 11.5), (18, 6), (12, 9.5)):
        dot(put, *sc.px(x, y, head=True), R[4], 2, 1)
    r = eye_radius(sc, 3, 2)
    boxes = two_eyes(sc, put, ((14, 16.6), (21, 16.6)), (r, r), mood, blink, H('#ffe9a8'), R[4], pupil='bar')
    mx, my = sc.px(17, 20.4, head=True)
    if mood in ('surpris', 'baille'):
        open_mouth(put, mx - 1, my, mood)
    else:
        bend = -1 if mood in ('boude', 'fache') else 1
        path(put, [(mx - 2, my), (mx, my + bend), (mx + 2, my)], R[0])
    for x in (10.4, 23.4):
        dot(put, *sc.px(x, 19.4, head=True), H('#eb9d9f'), 2, 2)
    if anchors is not None:
        anchors.update(eye=boxes[1], eye2=boxes[0], h=sc.anchor(16.5, 15, 7, head=True),
                       hat=sc.anchor(14.5, 11.5, 8, head=True),
                       b=sc.body_anchor(16, 19.6, 6.5, 4))
    return img


SPECIES = dict(frog=frog, axolotl=axolotl, owl=owl, fox=fox, redpanda=redpanda, octopus=octopus)


def render(name, N, stage, ramp, accent, marks=None, anchors=None, bob=0, blink=False,
           mood=None, legs=(0, 0, 0, 0), trunk='down', head_dy=0, ear_flap=1.0, lie=0):
    """Mêmes poses que les autres : `trunk` relevée lève la queue, les ailes, les bras."""
    pose = dict(bob=bob, head_dy=head_dy, lie=lie)
    scene = Scene(N, stage, ramp, accent, pose)
    if marks:
        scene.marks = marks, MARKS[name]
    found = {}
    img = SPECIES[name](scene, mood, blink, legs, trunk == 'up', ear_flap, found)
    if anchors is not None:
        anchors.update(found)
    return stroke(img, outline_of(scene.R), selective=True)


# Où tombent les motifs des variantes : centre et rayons du corps, puis de la tête.
MARKS = {
    'frog': ((16, 17.6, 8, 5), (16, 17, 6)),
    'axolotl': ((13.5, 24, 6.5, 4.2), (22, 20.4, 6)),
    'owl': ((16, 22, 7.5, 7), (16, 11.5, 7)),
    'fox': ((14, 20, 6.5, 4.4), (21.8, 13.6, 5)),
    'redpanda': ((14, 20.5, 6.5, 5), (21.8, 15.6, 5.8)),
    'octopus': ((15, 11.5, 7.4, 7.6), (16, 19.6, 6)),
}
