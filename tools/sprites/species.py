"""Les dix autres espèces, avec les mêmes proportions par âge, la même lumière
et le même visage que l'éléphant (voir rig.py).

Coordonnées sur une grille de 32 : le sol est à 30,4, la créature regarde à droite.
"""
import math

from rig import H, STAGES, face, outline_of, rasterize, stroke

G = 30.4
WHITE = H('#fffaf0')
INK = H('#1d1830')

PINK = ['#8a4a6b', '#c76f86', '#eb9d9f', '#f7c4b8']
CREAM = ['#8a6a4a', '#c9a878', '#ecd6a8', '#fff0d0']

# `ramp` : couleurs communes ; `accent` : intérieurs, ventre et joues.
SPECIES = {
    'cat': dict(ramp=['#4a2418', '#8a4526', '#c2682f', '#e8913f', '#f7b864', '#ffdfa3'], accent=PINK),
    'frog': dict(ramp=['#14361f', '#23602f', '#358c3c', '#57b34a', '#8fd463', '#d2f29a'], accent=CREAM),
    'duck': dict(ramp=['#7a4a10', '#b57a16', '#e0a81f', '#f8cc33', '#ffe468', '#fff7bd'], accent=PINK),
    'fox': dict(ramp=['#451515', '#7d2a18', '#b4431c', '#dc6524', '#f08c3a', '#ffbd72'], accent=CREAM),
    'axolotl': dict(ramp=['#6b2a4f', '#a8486e', '#d96f8e', '#f399ab', '#fdc0c6', '#ffe6e4'],
                    accent=['#7a1f45', '#b02e5c', '#e04a74', '#ff7d99']),
    'owl': dict(ramp=['#2b1b12', '#4a3020', '#6e4a2e', '#946a42', '#bb9260', '#e3c592'], accent=CREAM),
    'llama': dict(ramp=['#4a3326', '#8a6a4c', '#bd9c74', '#dcc199', '#f1dfbb', '#fff5de'], accent=PINK),
    'redpanda': dict(ramp=['#2a0f10', '#561d17', '#87301d', '#b44a24', '#d66e34', '#f0a058'], accent=CREAM),
    'octopus': dict(ramp=['#2c1246', '#4e2170', '#733598', '#9a50b9', '#c079d4', '#e7b4ee'], accent=PINK),
    # D'après des photos : tête et dos noirs, ventre blanc, pattes mouchetées.
    'dog': dict(ramp=['#15131a', '#3c3944', '#66636d', '#939099', '#bfbcc2', '#e6e4e7'], accent=PINK),
    'dragon': dict(ramp=['#0c2f33', '#12514f', '#1c7a68', '#2ea57c', '#58cd90', '#b5f0b4'],
                   accent=['#8a5a16', '#c98f26', '#f0bd45', '#ffe58a']),
}


DOG_BLACK = ['#07060a', '#0d0c11', '#141219', '#1d1b23', '#2b2933', '#45424e']


def dog_coat(put, gid, N, centre, radius, dark, coat):
    """Mouchetures. Comptés depuis le corps : ils le suivent sans grouiller."""
    (cx, cy), (rx, ry) = centre, radius
    for j in range(N):
        for i in range(N):
            if gid[j][i] not in ('b', 'fl', 'tail'):
                continue
            dx, dy = i - cx, j - cy
            noise = (dx * 37 + dy * 91 + dx * dy * 13) % 17
            if gid[j][i] == 'tail':
                if noise == 0:
                    put(i, j, coat[2])
            elif dy < ry * .1:
                # Sur le dos noir, de rares poils gris.
                if noise == 0:
                    put(i, j, coat[2])
            # Mouchetures noires sur le blanc, serrées au bout des pattes.
            elif noise in (0, 5, 9) or (dy > ry * 1.05 and noise in (2, 12, 14)):
                put(i, j, dark[3])


def dog_face(put, ex, ey, k, mood, blink, mouth):
    """Sur le poil noir : œil blanc, traits clairs et sourcils fauves, pour lire l'humeur."""
    ew, eh = (2, 3) if k < 1.4 else (3, 5)
    white, tan = H('#ffffff'), H('#d99a52')
    pupil, line = H('#120f1c'), H('#07060a')
    tongue, lip = H('#f2778f'), H('#6b2b45')
    w, h = ew + 3, eh + 2
    x0, y0 = ex - 2, ey - 1

    def eye(top=lambda q: 0):
        """Globe blanc cerné ; `top` abaisse la paupière, colonne par colonne."""
        for q in range(w):
            first = max(top(q), 1 if q in (0, w - 1) else 0)
            last = h - 1 if q in (0, w - 1) else h
            for r in range(first, last):
                put(x0 + q, y0 + r, white)
            put(x0 + q, y0 + first - 1, line)
            put(x0 + q, y0 + last, line)
        for r in range(h):
            put(x0 - 1, y0 + r, line)
            put(x0 + w, y0 + r, line)

    def iris(dx, dy, wide, tall):
        for q in range(wide):
            for r in range(tall):
                put(x0 + dx + q, y0 + dy + r, pupil)
        put(x0 + dx, y0 + dy, white)

    def stroke_(points, c):
        for q, r in points:
            put(x0 + q, y0 + r, c)
            put(x0 + q, y0 + r + 1, c)

    if blink or mood == 'dort':
        stroke_([(q, (0 if q in (0, w - 1) else 1)) for q in range(w)], white)
        brow = [(q, -2) for q in range(1, w - 1)]
    elif mood in ('joie', 'baille'):
        stroke_([(q, abs(q - w // 2) - 1) for q in range(w)], white)
        brow = [(q, -3) for q in range(1, w - 1)]
    elif mood == 'boude':
        eye(lambda q: h // 2 - (1 if q >= w - 2 else 0))
        iris(1, h // 2 + 1, ew, 2)
        brow = [(q, 1 - q // 2) for q in range(w)]
    elif mood == 'fache':
        eye(lambda q: 1 + q // 2)
        iris(w - ew, 3, ew - 1, h - 4)
        brow = [(q, -2 + q // 2) for q in range(-1, w + 1)]
    elif mood == 'surpris':
        eye()
        iris(2, 2, 2, 3)
        brow = [(q, -4) for q in range(1, w - 1)]
    else:
        eye()
        iris(w - ew - 1, 1, ew, h - 2)
        brow = [(q, -3 - (1 if 0 < q < w - 1 else 0)) for q in range(w - 1)]
    for q, r in brow:
        put(x0 + q, y0 + r, tan)
        put(x0 + q, y0 + r + 1, tan)

    mx, my = mouth
    if mood in ('joie', 'baille', 'surpris'):
        deep = 3 if mood == 'joie' else 4
        for q in range(-3, 3):
            put(mx + q, my, line)
            for r in range(1, deep):
                if -2 <= q <= 1:
                    put(mx + q, my + r, lip)
        for q in range(-2, 1):
            put(mx + q, my + deep - 1, tongue)
            put(mx + q, my + deep, tongue)
    elif mood == 'fache':
        for q in range(-3, 3):
            put(mx + q, my, line)
            put(mx + q, my + 1, white if q % 2 else lip)
            put(mx + q, my + 2, line)
    else:
        sad = mood == 'boude'
        for q in range(-3, 2):
            put(mx + q, my + (1 if sad and q < -1 else 0), line)
        if mood is None and not blink:
            put(mx - 1, my + 1, tongue)
            put(mx, my + 1, tongue)
    return ew, eh


def render(name, N, stage, ramp, accent=None, marks=None, anchors=None, bob=0, blink=False,
           mood=None, legs=(0, 0, 0, 0), trunk='down', head_dy=0, ear_flap=1.0, lie=0):
    """Mêmes poses que l'éléphant : `trunk` relevée devient queue dressée."""
    k = N / 32
    S = STAGES[stage]
    R = [H(c) for c in ramp]
    A = [H(c) for c in (accent or SPECIES[name]['accent'])]
    bx, by, brx, bry = S['b']
    hx, hy, hr = S['h']
    lh, lw = S['l']
    # Plus ramassées que l'éléphant : la tête revient vers le corps.
    bx += 1.2
    hx -= .6
    by += bob * .5 + lie
    hy += bob + head_dy + lie
    if name == 'llama':
        # Petite tête perchée sur un long cou ; les oreilles restent dans l'image.
        hr *= .76
        hx += .8
        hy = max(hy - 1.4, hr * (.8 + 1.04 * ear_flap) + 1)
        lw *= .85
    up = trunk == 'up'
    parts = []
    # Le chien a la tête, les oreilles et le dos noirs ; le ventre et les pattes clairs.
    dog = name == 'dog'
    DARK_COAT = [H(c) for c in DOG_BLACK] if ramp == SPECIES['dog']['ramp'] else [R[0], R[0], R[1], R[1], R[2], R[3]]
    SKULL = DARK_COAT if dog else R
    PAWS = [R[1], R[3], R[4], R[5], R[5], R[5]] if dog else R
    E = lambda g, x, y, rx, ry, r=R, sh=0: parts.append((g, 'e', x, y, rx, ry, r, sh))
    leg = lambda g, x, y, w, lift, sh: parts.append((g, 'l', x, y, w, G - lift, PAWS, sh))

    def chain(g, points, w0, w1, r=R, sh=0):
        """Suite de disques le long d'une courbe de Bézier : queues, tentacules."""
        (x0, y0), (x1, y1), (x2, y2) = points
        for i in range(25):
            u = i / 24
            x = (1 - u) ** 2 * x0 + 2 * u * (1 - u) * x1 + u * u * x2
            y = (1 - u) ** 2 * y0 + 2 * u * (1 - u) * y1 + u * u * y2
            w = w0 + (w1 - w0) * u
            x = max(x, w + .6)  # Les grandes queues restent dans l'image.
            E(g, x, y, w, w, r, sh)

    def ear(g, x, y, w, h, lean, inner=False):
        """Oreille pointue : disques de plus en plus petits."""
        h *= ear_flap
        for i in range(9):
            u = i / 8
            E(g, x + lean * u, y - h * u, max(.5, w * (1 - u)), max(.5, w * (1 - u)), R, -.3 if g == 'fe' else .1)
        if inner:
            for i in range(6):
                u = i / 8
                E('ei', x + lean * u + .25, y - h * u - .2, max(.3, w * (.6 - u * .7)), max(.3, w * (.6 - u * .7)), A)

    back, rear = bx - brx, bx + brx
    four = name in ('cat', 'fox', 'redpanda', 'axolotl', 'dragon', 'frog', 'llama', 'dog')
    tail_end = -3 if up else 0

    # --- Derrière le corps ---
    if four:
        for x, lift in zip((bx - brx * .32, bx + brx * .72), legs[:2]):
            leg('fl', x, by, lw * .9, lift, -1.1)
    if name == 'llama':
        # Queue en pompon.
        for x, y, w in ((back - .3, by - 1.4, 1.9), (back - 1.2, by - .2, 1.6)):
            E('tail', x, y + tail_end, w, w, R, -.2)
    if name == 'dog':
        # Queue en panache.
        chain('tail', ((back + 1, by - .5), (back - 3.8, by - 1), (back - 4.2, by - 5.5 + tail_end)), 1.2, 1.7, PAWS, -.5)
        # Oreille du fond.
        chain('fe', ((hx + hr * .4, hy - hr * .75), (hx + hr * 1.05, hy - hr * .55),
                     (hx + hr * .95, hy + hr * (.6 - .5 * ear_flap))), hr * .22, hr * .3, DARK_COAT, -.6)
    if name == 'cat':
        chain('tail', ((back + 1, by), (back - 5, by + 1), (back - 2.5, by - 7 + tail_end)), 1.25, 1.05, sh=-.3)
    if name == 'fox':
        tip = (max(2.8, back - 3.2), by - 4.5 + tail_end)
        chain('tail', ((back + 1, by + 1), (back - 5.5, by + 3), tip), 1.6, 2.6, sh=-.2)
        E('tail', tip[0], tip[1] - .6, 2.1, 2.1, [H('#8a7a70'), H('#cbbcb0'), H('#f0e6da'), H('#fffaf0')])
    if name == 'redpanda':
        x0, y0, x1, y1 = back + 1, by + .5, max(2.5, back - 3.6), by - 5 + tail_end
        for i in range(19):
            u = i / 18
            E('tail', max(2.5, x0 + (x1 - x0) * u), y0 + (y1 - y0) * u + math.sin(u * 3.1) * 2.4, 1.9, 1.9,
              R, -1.6 if (i // 3) % 2 else .2)
    if name == 'axolotl':
        chain('tail', ((back + 1, by), (back - 3, by - 1 + tail_end), (back - 5.5, by + 1.5 + tail_end)), 2.6, .9, sh=-.2)
    if name == 'dragon':
        chain('tail', ((back + 1, by + 1), (back - 6, by + 4), (back - 4.5, by - 3 + tail_end)), 2.1, .7, sh=-.2)
        flap = -2.5 if up else 0
        for i in range(10):
            u = i / 9
            E('fe', bx - 1.5 - u * brx * .9, by - bry - .5 - u * 3 + flap * u, 2.4 - u * 1.7, 3 - u * 2, A, -.6)
    if name == 'duck':
        chain('tail', ((back + 1.5, by), (back - .5, by - .5), (back - 1.6, by - 3 + tail_end * .6)), 1.8, .5)

    # --- Corps et pattes ---
    if name == 'octopus':
        hy = G - hr * .94 - 3.6 + bob * .7 + head_dy * .6 + lie * .5
        hx = 16
        for i, (dx, lift) in enumerate(((-1, legs[0]), (-.55, legs[2]), (.5, legs[1]), (1, legs[3]))):
            x = hx + dx * hr
            end = (x + dx * 3, G - .8 - lift * .8 - (3 if up and i in (0, 3) else 0))
            chain('fl' if i in (1, 2) else 'b', ((x, hy + hr * .5), (x + dx * .5, G + .5), end), 1.7, .8, sh=-.5 if i in (1, 2) else 0)
    else:
        E('b', bx, by, brx * (1.05 if name == 'duck' else 1), bry, SKULL)
    if dog:
        # Ventre et poitrail blancs, au bord irrégulier.
        belly = [(bx + brx * .2, by + bry * .5, brx * .76, bry * .5)]
        belly += [(bx + brx * x, by + bry * y, brx * .2, bry * .22) for x, y in ((-.35, .25), (.15, .06), (.7, .05))]
        for x, y, rx, ry in belly:
            E('b', x, y, rx, ry, PAWS)
        # Quelques mèches grises sur le dos.
        for x, y, rx, ry in ((-.62, -.2, .2, .2), (-.02, -.55, .26, .13), (.55, -.62, .2, .26)):
            E('b', bx + brx * x, by + bry * y, brx * rx, bry * ry, R, -.9)
    if name in ('duck', 'owl', 'frog'):
        E('ei', bx + brx * .3, by + bry * .3, brx * .6, bry * .6, A if name != 'duck' else [R[2], R[3], R[4], R[5]])
    if name == 'llama':
        # Toison : des boucles tout autour du dos.
        for i in range(8):
            a = math.radians(160 + i * 27)
            E('b', bx + math.cos(a) * brx * .86, by + math.sin(a) * bry * .84, brx * .24, brx * .24)
    if four:
        for x, lift in zip((bx - brx * .66, bx + brx * .36), legs[2:]):
            leg('b', x, by + 1, lw, lift, -1.4 if name == 'redpanda' else 0)
    if name in ('duck', 'owl'):
        feet = [H('#8a4a10'), H('#c9731a'), H('#f29a2e'), H('#ffbe55')]
        for x, lift in zip((bx - brx * .25, bx + brx * .4), (legs[2], legs[3])):
            parts.append(('fl', 'l', x, by + bry - 1, .7, G - lift, feet, 0))
            E('fl', x + 1, G - lift - .6, 1.8, .7, feet)
        # Aile, levée quand elle s'agite.
        E('e', bx - brx * .25, by - (2.5 if up else 0), brx * .5, bry * .6 * ear_flap, R, -.7)

    # --- Derrière la tête ---
    if name in ('cat', 'fox', 'redpanda'):
        size = {'cat': (2.3, 4.2), 'fox': (2.7, 5.6), 'redpanda': (2.6, 3.8)}[name]
        ear('fe', hx + hr * .45, hy - hr * .65, size[0] * hr / 6, size[1] * hr / 6, .9)
    if name == 'axolotl':
        for i, (dx, dy) in enumerate(((-3.6, -3.4), (-4.4, -.4), (-3.6, 2.6))):
            chain('fe', ((hx - hr * .55, hy + dy * .3), (hx - hr * .9 + dx * .4, hy + dy * .7),
                         (hx - hr * .6 + dx * ear_flap, hy + dy * ear_flap)), 1.15, .6, A, .3)
    if name == 'dragon':
        horn = [H('#8a6a4a'), H('#c9a878'), H('#ecd6a8'), H('#fff0d0')]
        for x in (hx - hr * .35, hx + hr * .3):
            chain('fe', ((x, hy - hr * .7), (x - .6, hy - hr - 2), (x - 2.6, hy - hr - 2.8)), 1.1, .4, horn)
    if name == 'llama':
        horn_h = 5.2 * hr / 5
        ear('fe', hx + hr * .25, hy - hr * .65, 1.5 * hr / 5, horn_h, .9)
    if name == 'frog':
        for x in (hx - hr * .45, hx + hr * .42):
            E('h', x, hy - hr * .72, hr * .42, hr * .42)

    # --- Cou ---
    if name == 'llama':
        chain('h', ((bx + brx * .55, by - bry * .1), (hx - hr * .45, (by + hy) / 2),
                    (hx - hr * .15, hy + hr * .2)), hr * .68, hr * .6, R, .55)

    # --- Tête ---
    E('h', hx, hy, hr * (1.08 if name in ('frog', 'axolotl') else 1), hr * (.86 if name in ('frog', 'axolotl') else .94), SKULL)
    eye = (hx + hr * .3, hy - hr * .18)
    if name == 'cat':
        E('h', hx + hr * .5, hy + hr * .35, hr * .46, hr * .34, R, .7)
        ear('e', hx - hr * .5, hy - hr * .55, 2.4 * hr / 6, 4.4 * hr / 6, -1, inner=True)
    if name == 'dog':
        # Museau long, grisonnant.
        E('h', hx + hr * .5, hy + hr * .3, hr * .5, hr * .42, SKULL, .4)
        E('h', hx + hr * .82, hy + hr * .36, hr * .52, hr * .4, R, .25)
        # Grande oreille tombante et frangée.
        chain('e', ((hx - hr * .5, hy - hr * .75), (hx - hr * (1.08 + .3 * ear_flap), hy - hr * .45),
                    (hx - hr * .92, hy + hr * (1.35 - .65 * ear_flap))), hr * .24, hr * .4, DARK_COAT, .1)
    if name == 'llama':
        E('h', hx + hr * .7, hy + hr * .32, hr * .62, hr * .46, R, .75)
        ear('e', hx - hr * .5, hy - hr * .7, 1.6 * hr / 5, 5.2 * hr / 5, -.5, inner=True)
        # Houppette entre les oreilles.
        for dx, dy, w in ((-.15, -.9, .36), (.2, -.95, .3), (.02, -1.15, .26)):
            E('h', hx + hr * dx, hy + hr * dy, hr * w, hr * w, R, .5)
    if name == 'fox':
        cream = [A[1], A[2], A[3], A[3]]
        E('h', hx + hr * .42, hy + hr * .42, hr * .6, hr * .42, cream)
        chain('h', ((hx + hr * .5, hy + hr * .2), (hx + hr * 1, hy + hr * .25), (hx + hr * 1.3, hy + hr * .34)), hr * .24, hr * .14)
        ear('e', hx - hr * .48, hy - hr * .55, 2.9 * hr / 6, 5.8 * hr / 6, -1.2, inner=True)
    if name == 'redpanda':
        cream = [A[1], A[2], A[3], WHITE]
        E('h', hx + hr * .55, hy + hr * .38, hr * .46, hr * .36, cream)
        E('h', hx + hr * .3, hy - hr * .58, hr * .24, hr * .16, cream)
        ear('e', hx - hr * .55, hy - hr * .5, 2.8 * hr / 6, 4 * hr / 6, -1.4, inner=True)
    if name == 'owl':
        E('h', hx + hr * .28, hy - hr * .08, hr * .68, hr * .72, [A[1], A[2], A[3], A[3]])
        for x, lean in ((hx - hr * .55, -1.2), (hx + hr * .5, 1.2)):
            ear('e', x, hy - hr * .6, 1.7 * hr / 6, 3.4 * hr / 6, lean)
    if name == 'dragon':
        E('h', hx + hr * .62, hy + hr * .28, hr * .55, hr * .42, R, .2)

    img, px, gid, put = rasterize(N, parts, R)
    at = lambda x, y: (int(x * k), int(y * k))
    spot = lambda x, y, c: put(*at(x, y), c)

    if dog:
        dog_coat(put, gid, N, (int(bx * k), int(by * k)), (brx * k, bry * k), DARK_COAT, R)
    if marks:
        marks(put, gid, R, dict(b=(bx * k, by * k, brx * k, bry * k), h=(hx * k, hy * k, hr * k)))

    ex2, ey2 = at(*eye)
    if name == 'redpanda':
        # Larmes rousses sombres sous l'œil.
        for q in range(5):
            put(ex2 + q // 2, ey2 + 4 + q, R[1])
    if name == 'frog':
        ex2, ey2 = at(hx + hr * .32, hy - hr * .95)
    if dog:
        # Liste blanche sur le front, et de quoi voir l'œil sur le poil noir.
        for i in range(14):
            u = i / 13
            x, y = hx + hr * (.02 + .62 * u * u), hy - hr * (.9 - .95 * u)
            if y < ey2 / k - .3 or x > ex2 / k + 2:
                put(*at(x, y), R[4])
    if dog:
        ew, eh = dog_face(put, ex2, ey2, k, mood, blink, at(hx + hr * .78, hy + hr * .58))
    else:
        ew, eh = face(put, ex2, ey2, k, stage, mood, blink, A[2])

    # --- Nez, bec et bouche ---
    if name == 'cat':
        nx, ny = at(hx + hr * .72, hy + hr * .24)
        for a, b in ((0, 0), (1, 0), (0, 1)):
            put(nx + a, ny + b, A[1])
        for row, dy in ((0, .36), (1, .52)):
            for q in range(5):
                spot(hx + hr * .82 + q * .7, hy + hr * dy + row * q * .25, R[1])
    if name == 'llama':
        nx, ny = at(hx + hr * 1.16, hy + hr * .14)
        for a, b in ((0, 0), (1, 0)):
            put(nx + a, ny + b, R[0])
        # Lèvre fendue et petit sourire.
        for a, b in ((0, 2), (0, 3), (-1, 4), (-2, 4), (1, 4)):
            put(nx + a, ny + b, R[1])
    if name == 'dog':
        nx, ny = at(hx + hr * 1.18, hy + hr * .14)
        for a, b in ((0, 0), (1, 0), (2, 0), (0, 1), (1, 1), (2, 1), (1, 2)):
            put(nx + a, ny + b, INK)
        put(nx + 1, ny, H('#6a6572'))
    if name in ('fox', 'redpanda'):
        nx, ny = at(hx + hr * (1.34 if name == 'fox' else .9), hy + hr * (.27 if name == 'fox' else .28))
        for a, b in ((0, 0), (1, 0), (0, 1), (1, 1)):
            put(nx + a, ny + b, INK)
    if name in ('duck', 'owl'):
        orange = [H('#8a4a10'), H('#e0781a'), H('#ffa42e'), H('#ffc766')]
        x0, y0 = at(hx + hr * (.78 if name == 'duck' else .5), hy + hr * (.12 if name == 'duck' else .1))
        long, tall = (int(hr * k * .72), int(hr * k * .3)) if name == 'duck' else (int(hr * k * .28), int(hr * k * .36))
        open_ = 2 if mood in ('joie', 'baille', 'surpris') else 0
        for x in range(long + 1):
            half = max(0, round(tall * (1 - x / (long + 1) * (.5 if name == 'duck' else 1))))
            for y in range(-half // 2, half + 1):
                c = orange[2] if y <= 0 else orange[1]
                put(x0 + x, y0 + y + (open_ if y > 0 else 0), c)
            put(x0 + x, y0 - half // 2 - 1, orange[0])
            put(x0 + x, y0 + half + 1 + open_, orange[0])
    if name in ('frog', 'axolotl'):
        for q in range(int(hr * k * .9)):
            u = q / (hr * k * .9)
            put(int((hx + hr * .1) * k) + q, int((hy + hr * (.42 - .14 * u * u)) * k), R[1])
    if name == 'octopus':
        for dx, dy in ((-.3, .35), (-.55, .1), (-.2, -.55)):
            for a, b in ((0, 0), (1, 0), (0, 1), (1, 1)):
                spot(hx + hr * dx + a / k, hy + hr * dy + b / k, R[4])
    if name == 'dragon':
        spot(hx + hr * 1.02, hy + hr * .14, INK)
        for i in range(3):
            x, y = bx - brx * .55 + i * brx * .42, by - bry * .92
            for a, b in ((0, 0), (1, 0), (0, -1), (-1, 0), (0, -2)):
                if not gid[min(N - 1, max(0, int(y * k) + b))][int(x * k) + a] == 'h':
                    put(int(x * k) + a, int(y * k) + b - 1, A[2])

    if anchors is not None:
        anchors.update(eye=(ex2, ey2, ew, eh), h=(hx * k, hy * k, hr * k), b=(bx * k, by * k, brx * k, bry * k))
    if stage == 'senior':
        for q in range(ew + 2):
            put(ex2 - 1 + q, ey2 - 2, WHITE)
        put(ex2 - 1, ey2 - 1, WHITE)
    return stroke(img, outline_of(R), selective=True)
