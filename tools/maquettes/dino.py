"""Maquettes du dino (conception) : utilise le rig du dépôt, n'y écrit rien.

Usage, à la racine : python tools/maquettes/dino.py tools/sprites docs/prochaines-creatures
"""
import sys
sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[1])
from PIL import Image, ImageDraw, ImageFont
import animals, build
from animals import H, INK, WHITE, MOUTH, dot, path, open_mouth
from rig import face

BONE = [H('#8a6a4a'), H('#c9a878'), H('#ecd6a8'), H('#fff0d0')]


def belly_ramp(A):
    return [A[1], A[2], A[3], A[3]]


def trex(sc, mood, blink, legs, up, ear_flap, anchors):
    R, A = sc.R, sc.A
    sc.look_from(21, 13)
    far_rear, far_front, near_rear, near_front = legs

    def leg(g, x, lift, shade, line=False):
        sc.curve(g, ((x, 21), (x + 3, 25), (x - .5, 28.6)), (3.2, 2, 1.4), shade=shade, line=line, ground=lift + 1.4)
        sc.curve(g, ((x - .5, 29.4), (x + 3.2, 29.6)), (1.4, 1), shade=shade, line=line, ground=lift + .6)

    leg('far1', 16, far_rear, -1.3)
    # Grosse queue qui fait balancier.
    tail = ((11, 21), (5, 23), (1, 14 if up else 19))
    sc.curve('tail', tail, (4.2, 2.4, .6), shade=-.2)
    sc.curve('b', ((11.5, 21.5), (15, 20), (18, 18)), (5, 5.4, 4.4))
    sc.curve('h', ((18, 18), (19.5, 14)), (3.8, 3.8))
    sc.oval('ei', 17.6, 22, 3.4, 4, belly_ramp(A), shade=.1)
    leg('near1', 11.5, near_rear, .1, True)
    # Tête énorme, mâchoire carrée.
    sc.oval('h', 20.5, 11.5, 6.4, 5.8, head=True, line=True)
    sc.curve('h', ((22, 12.2), (28, 12.8)), (4.8, 3.2), head=True)
    sc.curve('jaw', ((21, 16), (27.5, 17)), (2.4, 1.5), belly_ramp(A), .1, head=True, line=True)
    # Les tout petits bras.
    for g, x, lift, shade in (('a2', 20.5, near_front, .2),):
        up_ = 2.5 if up else 0
        sc.curve(g, ((x - 2, 19), (x + .5, 23), (x + 4, 21.5 - up_)), (1.7, 1.2, 1), shade=-.5, line=True)
        sc.curve(g, ((x + 4, 21.5 - up_), (x + 4.6, 23.2 - up_)), (.7, .5), BONE, line=True)
    img, gid, put = sc.draw()

    # Rayures du dos et écailles de crête.
    for x, y in ((8, 19.5), (11, 17), (14.2, 16)):
        path(put, [sc.px(x, y), sc.px(x + 1.2, y + 2.6)], R[2])
    for x, y in ((14.8, 8.2), (13.8, 11.4), (13.6, 14.6)):
        cx, cy = sc.px(x, y, head=True)
        for d in ((0, 0), (1, 0), (0, -1), (-1, 0)):
            put(cx + d[0], cy + d[1], A[2] if False else R[1])
    ex, ey = sc.px(21.6, 8.6, head=True)
    ew, eh = face(put, ex, ey, sc.k, sc.stage, mood, blink, H('#eb9d9f'))
    dot(put, *sc.px(29.4, 10.8, head=True), INK, 2, 1)
    # Sourire à dents.
    sad = mood in ('boude', 'fache')
    mouth = [sc.px(x, y, head=True) for x, y in ((21.5, 14.2 + (1.4 if sad else 0)), (24, 15.2), (30.4, 14.6))]
    path(put, mouth, R[0])
    for x in (24.6, 26.4, 28.2):
        tx, ty = sc.px(x, 15.2, head=True)
        put(tx, ty, WHITE); put(tx + 1, ty, WHITE); put(tx, ty + 1, WHITE)
    if mood in ('surpris', 'baille'):
        open_mouth(put, *sc.px(25, 15.6, head=True), mood)
    if anchors is not None:
        anchors.update(eye=(ex, ey, ew, eh), h=sc.anchor(21, 11.5, 6.4, head=True), b=sc.body_anchor(14, 20.5, 6, 5))
    return img


def tricera(sc, mood, blink, legs, up, ear_flap, anchors):
    R, A = sc.R, sc.A
    sc.look_from(21.5, 19)
    far_rear, far_front, near_rear, near_front = legs

    def leg(g, x, lift, shade, line=False):
        sc.curve(g, ((x, 23), (x, 29)), (2.4, 1.9), shade=shade, line=line, ground=lift + 1.4)

    leg('far1', 10.5, far_rear, -1.3)
    leg('far2', 20, far_front, -1.3)
    sc.curve('tail', ((8, 22), (3, 23), (1.5, 17 if up else 26)), (3.2, 1.8, .6), shade=-.2)
    sc.curve('b', ((10, 22), (13, 20.5), (17, 22)), (5.6, 6.4, 5))
    sc.oval('ei', 13.5, 25.6, 5, 2, belly_ramp(A), shade=.2)
    leg('near1', 7.6, near_rear, .1, True)
    leg('near2', 17, near_front, .1, True)
    # Collerette festonnée.
    fy = 14.5 + (1 - ear_flap) * 3
    sc.oval('frill', 19.5, fy, 6.4, 7.2, shade=-.55, head=True, line=True)
    sc.oval('frill2', 20, fy + .6, 4.4, 5.2, [R[2], R[3], A[2], A[3]], shade=.1, head=True, line=True)
    sc.curve('horn0', ((24.5, 16.5), (28, 14), (31, 13)), (1.3, .9, .4), BONE, -.6, head=True)
    sc.oval('h', 22.8, 20, 5.8, 5.2, head=True, line=True)
    sc.curve('h', ((24, 21), (29, 22.6)), (3.6, 2.2), head=True)
    sc.curve('beak', ((29, 22), (31, 24.4)), (1.8, .6), BONE, head=True, line=True)
    sc.curve('horn', ((22, 16.4), (22.4, 11), (26, 8)), (1.6, 1.1, .4), BONE, .2, head=True, line=True)
    sc.curve('horn2', ((28.4, 20), (30, 18.4), (30.6, 16.6)), (1.1, .4), BONE, .1, head=True, line=True)
    img, gid, put = sc.draw()
    # Les pointes de la collerette.
    for x, y in ((13.6, 12), (15, 9), (17.6, 7.4), (13.4, 15.6), (14.4, 19)):
        cx, cy = sc.px(x, y + (fy - 14.5), head=True)
        for a, b in ((0, 0), (1, 0), (0, 1), (1, 1)):
            put(cx + a, cy + b, BONE[2])
    ex, ey = sc.px(23, 17.6, head=True)
    ew, eh = face(put, ex, ey, sc.k, sc.stage, mood, blink, H('#eb9d9f'))
    dot(put, *sc.px(29.4, 20.8, head=True), INK)
    sad = mood in ('boude', 'fache')
    path(put, [sc.px(29, 24, head=True), sc.px(26.6, 24.4, head=True), sc.px(25, 23.4 + (1.4 if sad else 0), head=True)], R[1])
    if mood in ('surpris', 'baille'):
        open_mouth(put, *sc.px(26, 23.6, head=True), mood)
    if anchors is not None:
        anchors.update(eye=(ex, ey, ew, eh), h=sc.anchor(22.8, 20, 6, head=True), b=sc.body_anchor(12.5, 21.5, 6.5, 5))
    return img


def diplo(sc, mood, blink, legs, up, ear_flap, anchors):
    R, A = sc.R, sc.A
    sc.look_from(23.5, 8)
    far_rear, far_front, near_rear, near_front = legs

    def leg(g, x, lift, shade, line=False):
        sc.curve(g, ((x, 23), (x, 29)), (2.3, 1.8), shade=shade, line=line, ground=lift + 1.4)

    leg('far1', 11.5, far_rear, -1.3)
    leg('far2', 20.5, far_front, -1.3)
    sc.curve('tail', ((10, 22), (3, 26), (1, 15 if up else 24)), (3.4, 1.8, .5), shade=-.2)
    sc.curve('h', ((17.5, 20), (23, 17), (21.5, 9)), (3.8, 2.6, 2.3))
    sc.curve('b', ((11, 22), (14, 20.5), (18, 22)), (5.2, 6, 4.6))
    sc.oval('ei', 15, 25.4, 5, 2, belly_ramp(A), shade=.2)
    leg('near1', 8.6, near_rear, .1, True)
    leg('near2', 17.6, near_front, .1, True)
    sc.oval('h', 23, 8, 4.8, 4.2, head=True, line=True)
    sc.curve('h', ((24, 9), (28.4, 9.8)), (3.2, 2.4), head=True)
    img, gid, put = sc.draw()
    for x, y, w in ((8.5, 18, 2), (12, 15.8, 3), (15.6, 16.4, 2), (10.4, 20, 1), (14, 18.6, 1)):
        dot(put, *sc.px(x, y), R[2], w, 2)
    ex, ey = sc.px(23.4, 5.8, head=True)
    ew, eh = face(put, ex, ey, sc.k, sc.stage, mood, blink, H('#eb9d9f'))
    dot(put, *sc.px(29, 8.6, head=True), INK)
    sad = mood in ('boude', 'fache')
    path(put, [sc.px(30, 11, head=True), sc.px(27.4, 11.6, head=True), sc.px(25.6, 10.8 + (1.4 if sad else 0), head=True)], R[1])
    if mood in ('surpris', 'baille'):
        open_mouth(put, *sc.px(27, 11, head=True), mood)
    if anchors is not None:
        anchors.update(eye=(ex, ey, ew, eh), h=sc.anchor(23, 8, 5, head=True), b=sc.body_anchor(13.5, 21.5, 6.5, 5))
    return img


SHAPES = {'trex': trex, 'tricera': tricera, 'diplo': diplo}
CREAM = ['#8a6a4a', '#c9a878', '#ecd6a8', '#fff0d0']
CORAL = ['#8a3a2a', '#c9603c', '#ee8a55', '#ffc08a']
COMMON = {
    'trex': (['#26301a', '#424f25', '#5f7030', '#82953c', '#a9ba52', '#d8e38c'], CREAM),
    'tricera': (['#3d1f1a', '#6e3526', '#9c4f34', '#c66f44', '#e29a62', '#f8cf9c'], CREAM),
    'diplo': (['#1d2450', '#2e3c7c', '#4459a8', '#6380cc', '#8eaae6', '#c8daf8'], CREAM),
}
MARKS = {'trex': ((14, 20.5, 6, 5), (21, 11.5, 6)), 'tricera': ((12.5, 21.5, 6.5, 5), (22.8, 20, 5)),
         'diplo': ((13.5, 21.5, 6.5, 5), (23, 8, 4.6))}
animals.SPECIES.update(SHAPES)
animals.MARKS.update(MARKS)


def draw(name, stage='adulte', variant='common', **pose):
    if variant == 'common':
        ramp, accent, marks = *COMMON[name], None
    else:
        v = build.VARIANTS[variant]
        ramp, accent, marks = v['ramp'], v['accent'], v['marks']
    return animals.render(name, 48, stage, ramp, accent, marks=marks, **pose)


FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'


def board(path_, title, rows, cell=5):
    W = 48 * cell
    cols = max(len(r[1]) for r in rows)
    img = Image.new('RGB', (40 + cols * (W + 16), 80 + len(rows) * (W + 74)), '#f3efe6')
    d = ImageDraw.Draw(img)
    big, mid, small = (ImageFont.truetype(FONT % a, b) for a, b in (('-Bold', 34), ('-Bold', 24), ('', 22)))
    d.text((28, 22), title, '#1d1830', big)
    y = 84
    for label, items in rows:
        d.text((28, y), label, '#1d1830', mid)
        for i, (caption, sprite) in enumerate(items):
            x = 28 + i * (W + 16)
            d.rounded_rectangle((x, y + 34, x + W, y + 34 + W), 14, '#ddd6c6')
            s = sprite.resize((W, W), Image.NEAREST)
            img.paste(s, (x, y + 34), s)
            d.text((x + W // 2, y + 34 + W + 6), caption, '#4a4458', small, anchor='ma')
        y += W + 74
    img.save(path_)


out = sys.argv[2]
NAMES = {'trex': 'A. T-rex', 'tricera': 'B. Tricératops', 'diplo': 'C. Long cou'}
AGES = (('Bébé', 'bebe'), ('Enfant', 'enfant'), ('Ado', 'ado'), ('Adulte', 'adulte'), ('Senior', 'senior'))
board(f'{out}/dino-formes.png', 'Dino : trois formes, de bébé à senior',
      [(NAMES[n], [(a, draw(n, s)) for a, s in AGES]) for n in SHAPES])
COL = (('Commune', 'common'), ('Rare', 'rare'), ('Épique', 'epic'), ('Légendaire', 'legendary'))
board(f'{out}/dino-couleurs.png', 'Dino : les quatre couleurs',
      [(NAMES[n], [(c, draw(n, variant=v)) for c, v in COL]) for n in SHAPES])
POSE = (('Joyeux', dict(mood='joie')), ('Dort', dict(mood='dort', lie=3.5)), ('Boude', dict(mood='boude', head_dy=3, lie=2)),
        ('Fâché', dict(mood='fache')), ('Saute', dict(bob=-4, legs=(3, 3, 3, 3), trunk='up')))
board(f'{out}/dino-humeurs.png', 'Dino : quelques poses',
      [(NAMES[n], [(c, draw(n, **p)) for c, p in POSE]) for n in SHAPES])
