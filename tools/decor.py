"""Génère le décor de la maison (téléphone) dans src/assets/decor (nécessite Pillow).

Une image par moment : jour, soir, nuit. En portrait, un pixel du décor vaut trois
pixels CSS, comme ceux des créatures, et seule la bande centrale se voit ; les côtés
servent quand le téléphone est couché. L'image est ancrée en bas.
Le pré monte à mi-écran (`MEADOW_ROW` dans src/core/field.ts) : les créatures s'y
promènent en profondeur.
"""
import math
import random
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / 'src' / 'assets' / 'decor'
W, H = 144, 320
# De combien le paysage est remonté pour laisser place au pré.
LIFT = 86
# Marge de chaque côté de la scène centrale ; les abscisses vont de LEFT à RIGHT.
SIDE = 168
LEFT, RIGHT = -SIDE, W + SIDE
BAYER = ((0, 8, 2, 10), (12, 4, 14, 6), (3, 11, 1, 9), (15, 7, 13, 5))

MOMENTS = {
    'jour': dict(
        sky=['#4f9be0', '#68b2ea', '#86c8f0', '#a9dbf3', '#d2eef2'],
        cloud=['#cfe6f6', '#ffffff'],
        far=['#8fb4d6', '#a9cbe0'], snow='#eef7fb',
        hill=['#4f9a72', '#66b37a'], near=['#3f8a52', '#55a457'],
        grass=['#3c8043', '#4f9a48', '#66b350', '#86c95a'],
        path=['#b98f5e', '#d4ae78'], trunk='#6b4a35', leaf=['#2c6b45', '#3f8a52', '#63ad58'],
        wall=['#e8d3b0', '#c9ae8a'], roof=['#c4524a', '#e0705c'], window='#5a7fa8',
        water=['#5aa9d8', '#8fd0ea'], flowers=['#ffffff', '#ffd35c', '#ff8fa8', '#b57bff'],
    ),
    'soir': dict(
        sky=['#3b2f6b', '#6d4286', '#b35a82', '#ea8272', '#ffc079'],
        cloud=['#d9707f', '#ffb08a'],
        far=['#6a4a80', '#8a5a88'], snow='#ffc4b0',
        hill=['#4d4a6e', '#665a78'], near=['#3a4a58', '#4c5f5c'],
        grass=['#2f4a47', '#3d5f4c', '#52744f', '#7c8c54'],
        path=['#8a6456', '#a87e64'], trunk='#3e2c33', leaf=['#263a44', '#34504a', '#587052'],
        wall=['#c99a86', '#a47a74'], roof=['#8a3a4a', '#b04f55'], window='#ffd35c',
        water=['#8a5a88', '#ea8272'], flowers=['#ffd9c0', '#ffc25c', '#ff8f9a', '#c58ae8'],
    ),
    'nuit': dict(
        sky=['#0f0d26', '#161336', '#1f1b47', '#2a2659', '#38356c'],
        cloud=['#2c2a58', '#3d3b6e'],
        far=['#262757', '#323468'], snow='#8d93c8',
        hill=['#1d2f4a', '#263d56'], near=['#18323f', '#20414a'],
        grass=['#173236', '#1f4240', '#2a5449', '#3b6b4a'],
        path=['#3c3a52', '#4d4a64'], trunk='#1c1a2c', leaf=['#10262f', '#18363c', '#27504a'],
        wall=['#5d5a7e', '#47456a'], roof=['#4a2a4c', '#63355a'], window='#ffd35c',
        water=['#24356a', '#4a67a8'], flowers=['#8d93c8', '#c9a24c', '#a0648a', '#6f5aa8'],
    ),
}


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def scene(name):
    c = MOMENTS[name]
    rnd = random.Random(7)  # Le même paysage à toute heure.
    img = Image.new('RGB', (W + 2 * SIDE, H))
    d = ImageDraw.Draw(img)

    def put(x, y, color):
        if LEFT <= x < RIGHT and 0 <= y < H:
            img.putpixel((x + SIDE, y), rgb(color))

    def rect(x0, y0, x1, y1, color):
        d.rectangle((x0 + SIDE, y0, x1 + SIDE, y1), fill=rgb(color))

    def line(x0, y0, x1, y1, color):
        d.line((x0 + SIDE, y0, x1 + SIDE, y1), fill=rgb(color))

    def stamp(x, y, rows, colors):
        for j, row in enumerate(rows):
            for i, k in enumerate(row):
                if k != '.':
                    put(x + i, y + j, colors[k])

    # Ciel : bandes fondues par tramage.
    sky = c['sky']
    for y in range(H):
        t = min(y / (215 - LIFT), .999) * (len(sky) - 1)
        low, mix = int(t), t - int(t)
        # Le tramage ne couvre que la jonction entre deux bandes.
        mix = min(max((mix - .35) / .3, 0), 1)
        for x in range(LEFT, RIGHT):
            put(x, y, sky[low + (mix * 16 > BAYER[y % 4][x % 4])])

    if name == 'nuit':
        for _ in range(400):
            x, y = rnd.randrange(LEFT, RIGHT), rnd.randrange(190 - LIFT)
            put(x, y, rnd.choice(['#8d93c8', '#c8ccec', '#ffffff']))
        for x, y in ((22, 58), (118, 112), (64, 34), (96, 160), (30, 138)):
            stamp(x, y, ['.a.', 'aba', '.a.'], {'a': '#8d93c8', 'b': '#ffffff'})

    def disc(cx, cy, r, color):
        for y in range(cy - r, cy + r + 1):
            for x in range(cx - r, cx + r + 1):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r + r * .6:
                    put(x, y, color)

    # Astre.
    if name == 'jour':
        disc(108, 62, 13, '#ffe9a0')
        disc(108, 62, 10, '#fff6c8')
    elif name == 'soir':
        disc(98, 178 - LIFT, 17, '#ffb070')
        disc(98, 178 - LIFT, 13, '#ffe08a')
    else:
        disc(108, 62, 12, '#f4f1dc')
        for x, y, r in ((104, 58, 3), (112, 67, 2), (102, 68, 1)):
            disc(x, y, r, '#d8d4c0')

    def cloud(x, y, s):
        puffs = ((0, 0, 5), (7, -3, 7), (16, -1, 6), (23, 1, 4))
        for px, py, r in puffs:
            disc(x + px * s // 2, y + py * s // 2, r * s // 2, c['cloud'][0])
        for px, py, r in puffs:
            disc(x + px * s // 2, y + py * s // 2 - 2, max(r * s // 2 - 2, 1), c['cloud'][1])

    cloud(16, 70, 2)
    cloud(88, 70, 1)
    cloud(52, 48, 1)
    for x, y, s in ((-140, 150, 1), (-78, 172, 2), (178, 154, 2), (262, 176, 1)):
        cloud(x, y, s)

    def ridge(base, points, color, light):
        """Relief entre des sommets (x, hauteur) ; le versant gauche est éclairé."""
        for x in range(LEFT, RIGHT):
            for (x0, h0), (x1, h1) in zip(points, points[1:]):
                if x0 <= x <= x1:
                    t = (x - x0) / (x1 - x0)
                    top = round(base - (h0 + (h1 - h0) * t))
                    for y in range(top, H):
                        put(x, y, light if h1 > h0 and y - top < 14 + (x % 3) else color)

    peaks = [(-168, 30), (-138, 52), (-104, 22), (-66, 48), (-30, 20), (0, 18), (26, 46), (44, 26), (78, 62), (104, 30), (126, 44), (144, 24),
             (178, 56), (212, 24), (250, 42), (282, 20), (312, 36)]
    ridge(222 - LIFT, peaks, *c['far'])
    for x, h in ((-138, 52), (-66, 48), (26, 46), (78, 62), (126, 44), (178, 56), (250, 42)):
        for dy in range(9):
            for dx in range(-dy, dy + 1):
                if dy < 6 or (dx + dy) % 3 == 0:
                    put(x + dx, 222 - LIFT - h + dy + abs(dx) // 4, c['snow'])

    def wave(base, amp, period, phase, color, light):
        for x in range(LEFT, RIGHT):
            top = round(base + amp * math.sin(x / period + phase))
            line(x, top, x, H, color)
            line(x, top, x, top + 2, light)

    def pine(x, y, size):
        """Sapin dont le pied est en (x, y)."""
        rect(x - 1, y - 2, x + 1, y, c['trunk'])
        for tier in range(3):
            top = y - 2 - size + tier * size // 4
            half = size // 4 + tier * size // 9
            for j in range(size // 2):
                w = half * j // (size // 2 - 1)
                for dx in range(-w, w + 1):
                    put(x + dx, top + j, c['leaf'][2 if dx < -w // 3 else 1 if dx <= w // 3 else 0])

    wave(220 - LIFT, 6, 17, 1.0, *c['hill'])
    for x in (-150, -141, -96, -52, -43, -35, 6, 15, 23, 60, 69, 133, 141,
              170, 179, 222, 268, 277, 286):
        pine(x, round(222 - LIFT + 6 * math.sin(x / 17 + 1.0)), 13 + x % 4)

    wave(240 - LIFT, 5, 23, 4.0, *c['near'])

    # La maison sur la colline.
    hx, hy = 96, 226 - LIFT
    rect(hx + 18, hy - 1, hx + 21, hy + 5, c['wall'][1])
    rect(hx, hy + 8, hx + 25, hy + 22, c['wall'][0])
    rect(hx + 18, hy + 8, hx + 25, hy + 22, c['wall'][1])
    for j in range(11):
        line(hx + 11 - j - 3, hy - 2 + j, hx + 13 + j + 3, hy - 2 + j, c['roof'][0])
        line(hx + 11 - j - 3, hy - 2 + j, hx + 11 - j, hy - 2 + j, c['roof'][1])
    rect(hx + 4, hy + 13, hx + 9, hy + 22, c['trunk'])
    put(hx + 8, hy + 18, '#ffd35c')
    rect(hx + 14, hy + 12, hx + 20, hy + 17, c['window'])
    line(hx + 17, hy + 12, hx + 17, hy + 17, c['trunk'])
    if name != 'jour':
        for x, y in ((hx + 19, hy - 5), (hx + 21, hy - 9), (hx + 24, hy - 13)):
            disc(x, y, 1, c['cloud'][1])

    def tree(x, y):
        rect(x - 2, y - 14, x + 2, y, c['trunk'])
        for dx, dy, r in ((-8, -18, 8), (8, -19, 8), (0, -26, 11)):
            disc(x + dx, y + dy, r, c['leaf'][0])
        for dx, dy, r in ((-9, -20, 6), (7, -21, 6), (-2, -28, 8)):
            disc(x + dx, y + dy, r, c['leaf'][1])
        for dx, dy, r in ((-11, -22, 2), (-5, -31, 3), (6, -24, 2)):
            disc(x + dx, y + dy, r, c['leaf'][2])

    tree(18, 250 - LIFT)
    pine(74, 244 - LIFT, 16)
    pine(140, 249 - LIFT, 20)
    for x, size in ((-154, 18), (-120, 22), (-72, 16), (-18, 20), (168, 16), (236, 22), (294, 18)):
        pine(x, 246 - LIFT + x % 5, size)
    tree(-46, 252 - LIFT)
    tree(206, 250 - LIFT)

    # Le pré, là où vivent les créatures.
    wave(256 - LIFT, 2, 19, 2.0, c['grass'][1], c['grass'][3])
    for y in range(262 - LIFT, H):
        for x in range(LEFT, RIGHT):
            if (y - 262 + LIFT) / (H - 262 + LIFT) * 16 > BAYER[y % 4][x % 4] + 5:
                put(x, y, c['grass'][0])

    # Chemin de la porte jusqu'au bas de l'écran.
    for y in range(251 - LIFT, H):
        t = (y - 251 + LIFT) / (H - 251 + LIFT)
        mid = 102 - 34 * t + 12 * math.sin(t * 5)
        half = 2 + 13 * t
        for x in range(round(mid - half), round(mid + half) + 1):
            edge = x < mid - half + 2 or x > mid + half - 2
            put(x, y, c['path'][0 if edge or rnd.random() < .06 else 1])

    # Mare.
    for y in range(214, 227):
        half = int(20 * math.sqrt(max(0, 1 - ((y - 220) / 6.5) ** 2)))
        line(24 - half - 1, y, 24 + half + 1, y, c['grass'][0])
        if half:
            line(24 - half, y, 24 + half, y, c['water'][0])
    for x, y, n in ((14, 218, 7), (28, 222, 9), (20, 216, 4)):
        line(x, y, x + n, y, c['water'][1])

    def on_path(x, y):
        return img.getpixel((x + SIDE, y)) in (rgb(c['path'][0]), rgb(c['path'][1]))

    def clear(x, y):
        return not on_path(x, y) and not (x < 48 and 210 < y < 230)

    for _ in range(450):
        x, y = rnd.randrange(LEFT, RIGHT - 4), rnd.randrange(261 - LIFT, H - 2)
        if clear(x, y):
            stamp(x, y - 2, ['a.a.a', '.a.a.'], {'a': c['grass'][3 if y < 285 - LIFT else 2]})
    for _ in range(140):
        x, y = rnd.randrange(LEFT, RIGHT - 4), rnd.randrange(262 - LIFT, H - 3)
        if clear(x, y):
            petal = rnd.choice(c['flowers'])
            stamp(x, y, ['.a.', 'aba', '.a.', '.c.'], {'a': petal, 'b': '#ffd35c', 'c': c['grass'][0]})
    cap = {'a': c['roof'][0], 'w': c['flowers'][0], 's': c['wall'][0]}
    stamp(128, 270, ['..aaa..', '.awaaa.', 'aaaawaa', '..sss..', '..sss..'], cap)
    stamp(136, 274, ['.aaa.', 'aawaa', '..s..'], cap)

    if name == 'nuit':
        for x, y in ((40, 236), (58, 262), (122, 252), (12, 290), (88, 282), (134, 298)):
            stamp(x - 1, y - 1, ['.a.', 'aba', '.a.'], {'a': '#8a8a40', 'b': '#fff2a0'})
    return img


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name in MOMENTS:
        scene(name).save(OUT / f'{name}.png', optimize=True)


if __name__ == '__main__':
    main()
