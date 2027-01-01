"""Maquettes des créatures communes et rares proposées : utilise le rig du dépôt.

Usage, à la racine : python tools/maquettes/betes.py tools/sprites docs/prochaines-creatures
"""
import sys
sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[1])
from PIL import Image, ImageDraw, ImageFont
import animals
from animals import H, INK, WHITE, dot, path
from rig import face

PINK = H('#eb9d9f')


def hexa(c):
    return '#%02x%02x%02x' % tuple(int(v) for v in c)


def ramp(dark, mid, light, n=6):
    a, b, c = H(dark), H(mid), H(light)
    out = []
    for i in range(n):
        u = i / (n - 1) * 2
        p, q, t = (a, b, u) if u <= 1 else (b, c, u - 1)
        out.append(hexa([p[k] + (q[k] - p[k]) * t for k in range(3)]))
    return out


def tones(dark, light):
    return [H(c) for c in ramp(dark, hexa([(H(dark)[k] + H(light)[k]) / 2 for k in range(3)]), light, 4)]


CREAM = tones('#8a6a4a', '#fff0d0')
WHITEFUR = tones('#a99c9c', '#ffffff')
ROSE = tones('#8a4a6b', '#f7c4b8')
BLACK = tones('#0b0a10', '#4a4658')
ORANGE = tones('#8a4a10', '#ffbe55')
BROWN = tones('#3a2116', '#a8764c')
GREEN = tones('#1f4a22', '#9ccf62')


def eye(sc, put, x, y, mood, blink, cheek=PINK):
    ex, ey = sc.px(x, y, head=True)
    face(put, ex, ey, sc.k, sc.stage, mood, blink, cheek)
    return ex, ey


def line(sc, put, pts, c, head=True):
    path(put, [sc.px(x, y, head=head) for x, y in pts], c)


def mark(sc, put, x, y, c, w=1, h=1, head=True):
    dot(put, *sc.px(x, y, head=head), c, w, h)


def smile(sc, put, x, y, mood, c=INK):
    d = -.8 if mood in ('boude', 'fache') else .8
    line(sc, put, ((x - 1.8, y), (x - .4, y + d), (x + 1, y)), c)


def legs4(sc, xs, top=23, w=(2, 1.6), r=None, far=True, lift=(0, 0, 0, 0)):
    for i, x in enumerate(xs[:2] if far else xs[2:]):
        n = i if far else i + 2
        sc.curve(('far%d' if far else 'near%d') % i, ((x, top), (x, 29.2)), w, r, -1.2 if far else .1,
                 line=not far, ground=lift[n] + 1.2)


FAR, NEAR = (13, 22, 10, 19), None
XS = (13, 22, 10, 19)


def lapin(sc, put_, mood, blink):
    R = sc.R
    for g, x, lean, s in (('oreille1', 23, 2.5, -.8), ('oreille2', 19, -2, .1)):
        sc.curve(g, ((x, 14), (x + lean * .3, 7), (x + lean, 2.5)), (1.6, 2.3, 1.2), shade=s, head=True, line=True)
        sc.curve(g, ((x, 11.5), (x + lean * .4, 7), (x + lean, 4)), (.5, 1.1, .5), ROSE, .2, head=True)
    legs4(sc, XS)
    sc.oval('tail', 5, 22, 2.8, 2.8, WHITEFUR, .3, line=True)
    sc.oval('b', 13, 23, 7.4, 6)
    sc.oval('cuisse', 10.5, 25, 4, 4, line=True)
    legs4(sc, XS, far=False)
    sc.oval('h', 21, 18, 6.4, 5.8, head=True, line=True)
    sc.oval('h', 25, 20.5, 3, 2.5, WHITEFUR, .2, head=True)
    def after(put):
        eye(sc, put, 21.6, 15.8, mood, blink)
        mark(sc, put, 27, 19, H('#d4607a'), 2, 2)
        smile(sc, put, 25.8, 21.8, mood)
    return after


def cochon(sc, _, mood, blink):
    R = sc.R
    legs4(sc, XS, w=(2.2, 1.9))
    line_tail = ((6.5, 21), (1.5, 19), (3, 16.5), (5, 19), (2, 20.5))
    sc.curve('tail', line_tail, (.8, .8, .7, .7, .6), line=True)
    sc.oval('b', 13.5, 22, 8.6, 6.8)
    legs4(sc, XS, w=(2.2, 1.9), far=False)
    sc.curve('oreille1', ((24, 13), (27.5, 8.5)), (2.4, .6), shade=-.7, head=True, line=True)
    sc.oval('h', 21.5, 17.5, 6.8, 6.4, head=True, line=True)
    sc.curve('oreille2', ((18.5, 13), (17, 8.5), (19.5, 9)), (2.6, 1.6, .5), shade=.1, head=True, line=True)
    sc.oval('groin', 27.8, 19.5, 3, 3.3, ROSE, .4, head=True, line=True)
    def after(put):
        eye(sc, put, 22.5, 14.8, mood, blink, H('#e4707f'))
        for x in (26.8, 28.8):
            mark(sc, put, x, 18.8, H('#8a3a55'), 1, 3)
        smile(sc, put, 24.5, 22.6, mood)
    return after


def tortue(sc, _, mood, blink):
    S = GREEN
    legs4(sc, XS, top=25, w=(2.4, 2), r=S)
    sc.curve('tail', ((7, 25), (2.5, 27)), (1.5, .6), S)
    sc.oval('b', 13.5, 20.5, 9.8, 8.4, line=True)
    sc.oval('ventre', 13.5, 26.2, 9.6, 2.2, CREAM, .2, line=True)
    legs4(sc, XS, top=26, w=(2.4, 2), r=S, far=False)
    sc.curve('cou', ((21, 24), (24, 22), (24.5, 18)), (2.6, 2.5, 2.8), S, head=True, line=True)
    sc.oval('h', 25, 17, 5.2, 5, S, head=True, line=True)
    def after(put):
        R = sc.R
        hexagon = [(13.5, 14.5), (17, 17), (16, 21), (11, 21), (10, 17), (13.5, 14.5)]
        line(sc, put, hexagon, R[1], False)
        for a, b in (((13.5, 14.5), (13.5, 12.4)), ((17, 17), (21, 15.5)), ((10, 17), (6, 15.5)),
                     ((16, 21), (18.5, 24.5)), ((11, 21), (8.5, 24.5))):
            line(sc, put, (a, b), R[1], False)
        eye(sc, put, 25.5, 14.6, mood, blink)
        smile(sc, put, 28, 20, mood)
    return after


def hamster(sc, _, mood, blink):
    for x in (9.5, 19.5):
        sc.curve('pied%d' % x, ((x, 29.5), (x + 3.5, 29.6)), (1.4, 1.2), ROSE)
    sc.oval('oreille1', 23.5, 11.5, 2.6, 2.8, None, -.6, head=True, line=True)
    sc.oval('b', 13, 22, 8.6, 7.4)
    sc.oval('h', 19.5, 18.5, 8, 7.4, head=True, line=True)
    sc.oval('oreille2', 15.5, 11.8, 3, 3.1, head=True, line=True)
    sc.oval('o', 15.6, 12, 1.5, 1.7, ROSE, 0, head=True)
    sc.oval('joue', 23.5, 21.5, 5, 3.8, WHITEFUR, .2, head=True)
    sc.oval('ventre', 15, 26.5, 6, 3, WHITEFUR, .1)
    sc.curve('bras', ((18, 24), (23, 25)), (1.5, 1.1), ROSE, line=True)
    def after(put):
        eye(sc, put, 22, 15.4, mood, blink)
        mark(sc, put, 27.2, 19.3, H('#d4607a'), 2, 2)
        smile(sc, put, 26.4, 22, mood)
    return after


def poussin(sc, _, mood, blink):
    for x in (12.5, 18):
        sc.curve('patte%d' % x, ((x, 26), (x, 29.6)), (.8, .8), ORANGE)
        sc.curve('doigt%d' % x, ((x - 1, 29.9), (x + 3, 29.9)), (.7, .6), ORANGE)
    sc.curve('tail', ((9, 21), (3.5, 17)), (2.8, .6))
    sc.oval('b', 14.5, 21.5, 8, 6.8)
    sc.oval('h', 19, 14.5, 7, 6.6, head=True)
    sc.curve('aile', ((15, 20), (11, 22), (8.5, 25)), (2.6, 2.6, .6), shade=-.5, line=True)
    sc.curve('houppe', ((18, 8.5), (16, 5), (19, 4.5)), (.9, .8, .5), head=True)
    sc.curve('bec', ((24.5, 15.6), (30.5, 16.4)), (2, .5), ORANGE, .2, head=True, line=True)
    def after(put):
        eye(sc, put, 21, 11.8, mood, blink, H('#ff9a70'))
    return after


def mouton(sc, _, mood, blink):
    D = BROWN
    legs4(sc, XS, w=(1.3, 1.2), r=D)
    sc.oval('b', 13, 21, 7.6, 6)
    import math
    for i in range(11):
        a = math.radians(i * 360 / 11)
        sc.oval('b', 13 + math.cos(a) * 7, 21 + math.sin(a) * 5.4, 2.8, 2.8)
    sc.oval('tail', 3.6, 19.5, 2.2, 2.2, line=True)
    legs4(sc, XS, w=(1.3, 1.2), r=D, far=False)
    sc.oval('h', 23, 17, 4.8, 5.6, CREAM, -.1, head=True, line=True)
    sc.curve('oreille', ((20, 15), (15.8, 17.5)), (1.7, .8), CREAM, -.3, head=True, line=True)
    for x, y, w in ((20.5, 11.8, 2.8), (23.5, 10.6, 3), (26.2, 12, 2.4)):
        sc.oval('toupet', x, y, w, w, None, .3, head=True)
    def after(put):
        eye(sc, put, 23.4, 15, mood, blink)
        mark(sc, put, 26.8, 18.8, H('#6b2b45'), 2, 1)
        smile(sc, put, 26, 20.8, mood)
    return after


def souris(sc, _, mood, blink):
    sc.curve('tail', ((8, 26), (-1, 27), (1, 18), (6, 16)), (.9, .8, .7, .5), ROSE, line=True)
    legs4(sc, (13, 21, 10.5, 18.5), top=26, w=(1.2, 1), r=ROSE)
    sc.oval('oreille1', 25, 13.5, 3.6, 3.8, None, -.7, head=True, line=True)
    sc.oval('b', 13, 24, 7, 5)
    sc.curve('h', ((18, 20.5), (23, 20), (29.5, 23)), (5.4, 4.6, 1), head=True)
    sc.oval('oreille2', 16.5, 13.5, 4.6, 4.8, head=True, line=True)
    sc.oval('o', 16.7, 13.8, 2.8, 3, ROSE, .1, head=True)
    legs4(sc, (13, 21, 10.5, 18.5), top=27, w=(1.2, 1), r=ROSE, far=False)
    def after(put):
        eye(sc, put, 22.5, 18, mood, blink)
        mark(sc, put, 29, 22, H('#d4607a'), 2, 2)
        for dy in (0, 1.8):
            line(sc, put, ((27, 23.5 + dy * .5), (31, 24 + dy)), sc.R[1])
    return after


def escargot(sc, _, mood, blink):
    S = CREAM
    sc.curve('pied', ((2, 29), (14, 28.5), (24, 28)), (.9, 2.4, 2.6), S)
    sc.curve('cou', ((23, 28), (25.5, 25), (24.5, 20)), (2.6, 2.8, 2.8), S, head=True)
    for x, tip in ((22.5, 20.5), (27, 28.5)):
        sc.curve('tige%d' % x, ((x + 1, 18), (tip, 11)), (.8, .7), S, head=True, line=True)
        sc.oval('bout%d' % x, tip, 10.6, 1.4, 1.4, S, .3, head=True, line=True)
    sc.oval('h', 24.8, 19.5, 5, 4.8, S, head=True, line=True)
    sc.oval('b', 12, 19, 9.6, 9.2, line=True)
    def after(put):
        import math
        pts = []
        for i in range(40):
            a = i / 39 * math.pi * 3.6
            r = 7.4 * (1 - i / 44)
            pts.append((12 + math.cos(a) * r, 19 + math.sin(a) * r))
        line(sc, put, pts, sc.R[1], False)
        eye(sc, put, 25.6, 17.6, mood, blink)
        smile(sc, put, 27.5, 22.6, mood)
    return after


def abeille(sc, _, mood, blink):
    sc.oval('aile1', 16, 9, 3.4, 6, WHITEFUR, .3, line=True)
    sc.curve('dard', ((6, 21), (1.5, 22)), (1.6, .4), BLACK)
    sc.oval('b', 12.5, 20.5, 8, 7)
    sc.oval('h', 21.5, 18, 6.8, 6.6, head=True, line=True)
    sc.oval('aile2', 11, 10.5, 3.8, 6, WHITEFUR, .4, line=True)
    for x, tip in ((20, 19), (24, 27)):
        sc.curve('ant%d' % x, ((x, 12), (tip, 6.5)), (.6, .6), BLACK, head=True)
        sc.oval('antb%d' % x, tip, 6, 1.4, 1.4, BLACK, .5, head=True)
    for i, x in enumerate((10, 14, 18)):
        sc.curve('p%d' % i, ((x, 26), (x + .8, 29.8)), (.8, .7), BLACK)
    def after(put):
        # Rayures noires sur l'abdomen.
        for y in range(sc.N):
            for x in range(sc.N):
                ax = (x / sc.k - 16) / sc.s + 16
                ay = (y / sc.k - animals.G) / sc.s + animals.G
                if 7.5 < ax < 10 or 12.5 < ax < 15:
                    if ((ax - 12.5) / 7.6) ** 2 + ((ay - 20.5) / 6.6) ** 2 < 1:
                        put(x, y, BLACK[1])
        eye(sc, put, 22.5, 15.4, mood, blink)
        smile(sc, put, 25.8, 21.6, mood)
    return after


def pingouin(sc, _, mood, blink):
    for x in (12, 18.5):
        sc.curve('pied%d' % x, ((x, 29.6), (x + 4, 29.7)), (1.4, 1.1), ORANGE)
    sc.curve('aileloin', ((21, 18), (27, 24)), (2.2, .7), shade=-1)
    sc.curve('b', ((15, 12), (14.5, 18), (15, 23)), (6, 7.4, 7.2), head=False)
    sc.oval('ventre', 17.5, 22.5, 5.4, 6.4, WHITEFUR, .2)
    sc.oval('h', 16.5, 12.5, 7.4, 7, head=True)
    sc.oval('masque', 19.2, 13.4, 4.6, 4.4, WHITEFUR, .4, head=True)
    sc.curve('aile', ((10.5, 17.5), (7, 22), (9, 27)), (2.4, 2.6, .6), shade=.2, line=True)
    sc.curve('bec', ((22.5, 15), (28.5, 16.2)), (1.8, .5), ORANGE, .3, head=True, line=True)
    def after(put):
        eye(sc, put, 19.4, 10.8, mood, blink)
    return after


def herisson(sc, _, mood, blink):
    import math
    P = BROWN
    legs4(sc, XS, top=26, w=(1.3, 1.1), r=CREAM)
    sc.oval('piques', 12.5, 22, 8.4, 7, P)
    for i in range(12):
        a = math.radians(140 + i * 17)
        c, s = math.cos(a), math.sin(a)
        sc.curve('piques', ((12.5 + c * 6, 22 + s * 5), (12.5 + c * 11.5, 22 + s * 10)), (1.8, .3), P, (i % 2) * .6 - .3)
    legs4(sc, XS, top=27, w=(1.3, 1.1), r=CREAM, far=False)
    sc.curve('h', ((19, 22), (23, 22), (29.5, 24.5)), (5.6, 4.4, 1), CREAM, head=True, line=True)
    sc.oval('oreille', 18.5, 17.5, 2.2, 2.2, CREAM, -.3, head=True, line=True)
    def after(put):
        for x, y in ((8, 20), (11, 17.5), (14, 19), (9.5, 24), (13, 22.5), (6.5, 23)):
            line(sc, put, ((x, y), (x - 1.4, y - 1.6)), P[3], False)
        eye(sc, put, 22.5, 19.6, mood, blink)
        mark(sc, put, 29, 23.4, INK, 3, 3)
        smile(sc, put, 26, 26.2, mood)
    return after


def koala(sc, _, mood, blink):
    for x, s in ((25.5, -.4), (10.5, 0)):
        y = 11.5
        sc.oval('oreille%d' % x, x, y, 5, 5, None, s, head=True, line=True)
        sc.oval('o%d' % x, x, y + .4, 2.8, 2.8, WHITEFUR, 0, head=True)
    sc.oval('b', 16, 24, 7.4, 5.8)
    sc.oval('ventre', 16.5, 25, 4.6, 4.4, WHITEFUR, .1)
    for g, x in (('j1', 10.5), ('j2', 21.5)):
        sc.oval(g, x, 27.6, 3.2, 2.6, line=True)
    sc.curve('br', ((10.5, 21.5), (13, 25.5)), (2.2, 1.6), line=True)
    sc.curve('br2', ((21.5, 21.5), (19, 25.5)), (2.2, 1.6), line=True)
    sc.oval('h', 18, 16, 8, 7, head=True, line=True)
    sc.oval('nez', 24, 17.6, 2.4, 3.4, BLACK, .4, head=True, line=True)
    def after(put):
        eye(sc, put, 19, 12.8, mood, blink)
        smile(sc, put, 21.5, 21.4, mood)
    return after


def raton(sc, _, mood, blink):
    legs4(sc, XS, r=BLACK)
    tail = ((9, 22), (1, 24), (0, 15), (5, 10))
    widths = (2.2, 3.2, 3.4, 3, 1.6)
    sc.curve('tail', tail, widths, line=True)
    for a in (.22, .46, .7, .92):
        sc.curve('tail', tail, widths, BLACK, .4, start=a, end=min(1, a + .1))
    sc.oval('b', 13.5, 22, 7.8, 5.8)
    legs4(sc, XS, r=BLACK, far=False)
    for g, x, t, s in (('e1', 26, 28.5, -.6), ('e2', 18, 15.5, 0)):
        sc.curve(g, ((x, 12.5), (t, 7)), (3, .7), shade=s, head=True, line=True)
        sc.curve(g, ((x, 12), (t, 8.8)), (1.5, .4), BLACK, .5, head=True)
    sc.oval('h', 22, 17, 7, 5.8, head=True, line=True)
    sc.oval('sourcil', 24, 13.8, 4.4, 1.6, WHITEFUR, .3, head=True)
    sc.curve('masque', ((16, 19), (22, 15.5), (28, 17.5)), (1.6, 3, 2), BLACK, .5, head=True)
    sc.oval('museau', 26.5, 20, 3.8, 2.6, WHITEFUR, .3, head=True)
    def after(put):
        x, y = sc.px(22.5, 14.4, head=True)
        dot(put, x - 1, y - 1, WHITE, 5, 7)
        eye(sc, put, 22.5, 14.4, mood, blink)
        mark(sc, put, 29, 19, INK, 3, 2)
        smile(sc, put, 27.5, 21.8, mood)
    return after


def loutre(sc, _, mood, blink):
    sc.curve('tail', ((10, 27), (4, 30), (1, 25)), (3, 2.2, .8), line=True)
    sc.curve('b', ((12, 25), (17, 24), (18.5, 18)), (4.8, 5.2, 4.6))
    sc.curve('ventre', ((16, 26), (20, 23), (20.5, 19)), (1.6, 2.8, 2.6), CREAM, .2)
    for x in (10, 17):
        sc.curve('pied%d' % x, ((x, 29), (x + 3.5, 29.6)), (1.8, 1.2), shade=-.3, line=True)
    sc.oval('oreille1', 25.5, 8.8, 1.7, 1.8, None, -.5, head=True, line=True)
    sc.oval('h', 20.5, 13.5, 6.8, 6, head=True, line=True)
    sc.oval('oreille2', 15, 9.4, 2, 2, head=True, line=True)
    sc.oval('museau', 24, 16.4, 4.4, 3.2, CREAM, .3, head=True, line=True)
    sc.curve('br', ((18, 20), (22, 24), (25, 21.5)), (1.9, 1.4, 1.2), shade=.2, line=True)
    sc.oval('galet', 25.4, 21, 2.2, 1.9, tones('#3d3a5c', '#cfe0e6'), .2, line=True)
    def after(put):
        eye(sc, put, 20.8, 10.8, mood, blink)
        mark(sc, put, 26.4, 14.2, INK, 3, 2)
        smile(sc, put, 26, 18, mood)
        for dy in (0, 1.4):
            line(sc, put, ((26.5, 16.5 + dy), (30.5, 16 + dy * 2)), CREAM[0])
    return after


def capybara(sc, _, mood, blink):
    legs4(sc, (11, 22, 7.5, 18), top=24, w=(1.8, 1.6))
    sc.curve('b', ((9, 22), (14, 21), (18, 22)), (6.2, 6.6, 5.6))
    legs4(sc, (11, 22, 7.5, 18), top=25, w=(1.8, 1.6), far=False)
    sc.oval('e1', 24.5, 9.8, 1.6, 2, None, -.6, head=True, line=True)
    sc.curve('h', ((20, 16.5), (24, 15), (28, 16.5)), (5.6, 5.2, 4.4), head=True, line=True)
    sc.oval('e2', 18.5, 10.8, 2, 2.4, head=True, line=True)
    sc.oval('museau', 29, 17, 2.6, 3.8, None, -.7, head=True)
    sc.oval('orange', 22.5, 7.6, 2.8, 2.6, ORANGE, .3, head=True, line=True)
    def after(put):
        mark(sc, put, 22.5, 4.4, H('#3f8a38'), 3, 2)
        eye(sc, put, 22, 13, mood, blink)
        mark(sc, put, 29.6, 15, INK, 2, 2)
        smile(sc, put, 28, 20, mood)
    return after


def paresseux(sc, _, mood, blink):
    for g, x in (('j1', 10), ('j2', 22)):
        sc.curve(g, ((x, 25), (x + (-4 if x < 16 else 4), 29.4)), (2.4, 2), shade=-.5, line=True)
    sc.curve('b', ((16, 18), (16, 22), (16, 24.5)), (5.6, 7, 6.2))
    sc.oval('ventre', 16, 24, 4.2, 4.6, CREAM, -.1)
    for g, s in (('br1', -1), ('br2', 1)):
        sc.curve(g, ((16 + s * 5, 19), (16 + s * 11, 24), (16 + s * 4, 26)), (2.4, 2, 1.6), shade=.1, line=True)
    sc.oval('h', 16, 13, 8.6, 7.6, head=True, line=True)
    sc.oval('face', 16, 14, 6.8, 5.6, CREAM, .3, head=True, line=True)
    for s in (-1, 1):
        sc.curve('m%d' % s, ((16 + s * 2, 12.2), (16 + s * 6, 14.8)), (2.1, 1.5), BROWN, -.1, head=True)
    sc.oval('nez', 16, 15.4, 1.7, 1.2, BLACK, .4, head=True)
    def after(put):
        for s in (-1, 1):
            cx, cy = sc.px(16 + s * 3.4, 13, head=True)
            if blink or mood == 'dort':
                path(put, [(cx - 2, cy), (cx + 2, cy)], WHITE)
            else:
                dot(put, cx - 1, cy - 1, INK, 3, 3)
                put(cx - 1, cy - 1, WHITE)
        smile(sc, put, 16.4, 17.8, mood)
        for s in (-1, 1):
            for d in (-1.2, 0, 1.2):
                line(sc, put, ((16 + s * 4 + d, 26), (16 + s * 3 + d, 27.6)), CREAM[3], False)
    return after


def cameleon(sc, _, mood, blink):
    sc.curve('branche', ((0, 29.5), (16, 30), (31, 29.5)), (1.2, 1.3, 1.1), BROWN)
    sc.curve('tail', ((9, 22), (0, 22), (1, 30), (8, 29), (5, 24.5), (3.5, 27)), (2.6, 2, 1.6, 1.2, .9, .6), line=True)
    for i, x in enumerate((12, 20)):
        sc.curve('p%d' % i, ((x, 24), (x + 2, 28.8)), (1.6, 1.2), shade=-.9)
    sc.curve('b', ((9.5, 22.5), (14, 17), (20, 21)), (3.6, 6, 4.6))
    for i, x in enumerate((10, 18)):
        sc.curve('q%d' % i, ((x, 24), (x - 1.5, 26.5), (x + .5, 29)), (1.8, 1.4, 1.3), shade=.1, line=True)
    sc.curve('casque', ((19, 16), (20, 8.5)), (3.4, .8), head=True, line=True)
    sc.curve('h', ((20.5, 18), (24, 17), (30, 20.5)), (5, 4.4, 1.6), head=True)
    sc.oval('oeil', 23.4, 16.4, 4, 4, None, .5, head=True, line=True)
    def after(put):
        for x, y in ((10.5, 17), (13.5, 15), (16.5, 16)):
            line(sc, put, ((x, y), (x + .6, y + 6.5)), sc.R[2], False)
        eye(sc, put, 22.8, 14.8, mood, blink)
        line(sc, put, ((30.5, 21.5), (26, 22), (23.5, 21 + (1 if mood in ('boude', 'fache') else 0))), sc.R[0])
    return after


def chauve(sc, _, mood, blink):
    for s, g in ((-1, 'a1'), (1, 'a2')):
        dark = [sc.R[0], sc.R[0], sc.R[1], sc.R[2], sc.R[2], sc.R[3]]
        # Membrane sombre, festonnée par le bas, et l'os de l'aile par-dessus.
        sc.curve(g, ((16 + s * 5, 19), (16 + s * 9, 13), (16 + s * 14, 11)), (2.6, 2.4, .8), dark, -.2)
        for dx, y, w in ((13.2, 15, 2.2), (10.6, 18, 2.8), (7.4, 19.6, 2.8)):
            sc.curve(g, ((16 + s * 7, 16), (16 + s * dx, y), (16 + s * (dx + .6), y + 4)), (2.6, 2, .4), dark, -.3)
        sc.curve(g, ((16 + s * 5, 18), (16 + s * 9, 11), (16 + s * 14.6, 10)), (1.4, 1, .6), shade=.6, line=True)
    for x in (13.5, 18.5):
        sc.curve('p%d' % x, ((x, 26), (x, 29)), (1.1, .8), shade=-.6)
    sc.oval('b', 16, 22, 5.6, 5.8)
    for s in (-1, 1):
        sc.curve('e%d' % s, ((16 + s * 4, 14), (16 + s * 7.5, 5.5)), (3.2, .6), head=True, line=True)
        sc.curve('e%d' % s, ((16 + s * 4.4, 13), (16 + s * 6.8, 8)), (1.6, .4), ROSE, 0, head=True)
    sc.oval('h', 16, 17, 7, 6.2, head=True, line=True)
    def after(put):
        for s in (-1, 1):
            cx, cy = sc.px(16 + s * 2.8, 15.6, head=True)
            if blink or mood == 'dort':
                path(put, [(cx - 2, cy), (cx + 2, cy)], INK)
            else:
                dot(put, cx - 1, cy - 2, INK, 3, 5)
                put(cx - 1, cy - 2, WHITE)
            mark(sc, put, 16 + s * 4.6 - .6, 18, PINK, 2, 2)
        smile(sc, put, 16.4, 19.8, mood)
        for x in (15, 17.4):
            mark(sc, put, x, 20.8, WHITE, 1, 2)
    return after


def meduse(sc, _, mood, blink):
    for i, x in enumerate((9, 12.5, 16, 19.5, 23)):
        sc.curve('t%d' % i, ((x, 17), (x - 3, 21), (x + 3, 25), (x - 1, 29.6)), (1.5, 1.1, .8, .6), shade=(i % 2) * .6 - .4, line=True)
    sc.oval('h', 16, 12, 10.5, 8.6, head=True)
    for i, x in enumerate((7.5, 11.5, 16, 20.5, 24.5)):
        sc.oval('h', x, 18, 2.6, 2.4, head=True)
    def after(put):
        for x, y, w in ((9.5, 8, 2), (12.5, 5.5, 3), (21, 7, 1)):
            mark(sc, put, x, y, WHITE, w, 2)
        for s in (-1, 1):
            cx, cy = sc.px(16 + s * 3.6, 12.5, head=True)
            if blink or mood == 'dort':
                path(put, [(cx - 2, cy), (cx + 2, cy)], INK)
            else:
                dot(put, cx - 1, cy - 2, INK, 3, 5)
                put(cx - 1, cy - 2, WHITE)
            mark(sc, put, 16 + s * 6 - .6, 15, PINK, 2, 2)
        smile(sc, put, 16.4, 15.6, mood)
    return after


# nom affiché, dessin, trois teintes (sombre, moyenne, claire)
COMMUNES = [
    ('Lapin', lapin, ('#4a3328', '#b08a70', '#f3dcc4')),
    ('Cochon', cochon, ('#7a3a55', '#e08a98', '#ffd3cc')),
    ('Tortue', tortue, ('#4a2c12', '#a06a2a', '#e8bd6a')),
    ('Hamster', hamster, ('#6a3410', '#d68a34', '#ffd28a')),
    ('Poussin', poussin, ('#a86a10', '#ffd030', '#fff8b0')),
    ('Mouton', mouton, ('#8a8290', '#e4dcd8', '#ffffff')),
    ('Souris', souris, ('#33323f', '#8a8898', '#d8d6e0')),
    ('Escargot', escargot, ('#4a1e14', '#b4542c', '#f0a860')),
    ('Abeille', abeille, ('#7a4a08', '#f0b018', '#fff08a')),
]
RARES = [
    ('Pingouin', pingouin, ('#0c1424', '#2a3c5c', '#6a84ac')),
    ('Hérisson', herisson, ('#3a2418', '#8a6040', '#d8b48a')),
    ('Koala', koala, ('#3a3a48', '#8c90a0', '#d4d8e0')),
    ('Raton laveur', raton, ('#2a2830', '#767480', '#c4c2cc')),
    ('Loutre', loutre, ('#2e170c', '#7a4a2a', '#c49060')),
    ('Capybara', capybara, ('#45240f', '#a4683a', '#dcab70')),
    ('Paresseux', paresseux, ('#382a1e', '#8a7256', '#cbb390')),
    ('Caméléon', cameleon, ('#0f4038', '#1fa05a', '#c4ee60')),
    ('Chauve-souris', chauve, ('#1c1030', '#4e3478', '#9878c8')),
    ('Méduse', meduse, ('#4a2a78', '#b478d8', '#ffd8f4')),
]


def draw(fn, colors, stage='adulte', mood=None, blink=False):
    pivot = {meduse: (16, 12), chauve: (16, 17), paresseux: (16, 13), pingouin: (16, 13)}.get(fn, (21, 17))
    sc = animals.Scene(48, stage, ramp(*colors), ramp('#8a4a6b', '#d9808f', '#f7c4b8', 4),
                       dict(bob=0, head_dy=0, lie=0))
    sc.look_from(*pivot)
    after = fn(sc, None, mood, blink)
    img, gid, put = sc.draw()
    after(put)
    return animals.stroke(img, animals.outline_of(sc.R), selective=True)


FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'


def board(out, title, beasts, per_row):
    cell, W, pad = 5, 240, 14
    block = W * 2 + pad
    rows = -(-len(beasts) // per_row)
    img = Image.new('RGB', (28 + per_row * (block + 28), 80 + rows * (W + 62)), '#f3efe6')
    d = ImageDraw.Draw(img)
    big, mid, small = (ImageFont.truetype(FONT % a, b) for a, b in (('-Bold', 34), ('-Bold', 24), ('', 18)))
    d.text((28, 20), title, '#1d1830', big)
    for n, (name, fn, colors) in enumerate(beasts):
        x, y = 28 + (n % per_row) * (block + 28), 80 + (n // per_row) * (W + 62)
        d.text((x, y), name, '#1d1830', mid)
        for i, (label, stage) in enumerate((('bébé', 'bebe'), ('adulte', 'adulte'))):
            bx = x + i * (W + pad)
            d.rounded_rectangle((bx, y + 34, bx + W, y + 34 + W), 14, '#ddd6c6')
            s = draw(fn, colors, stage).resize((W, W), Image.NEAREST)
            img.paste(s, (bx, y + 34), s)
            d.text((bx + 10, y + 40), label, '#6a6478', small)
    img.save(out)


board(f'{sys.argv[2]}/communes.png', 'Communes proposées', COMMUNES, 3)
board(f'{sys.argv[2]}/rares.png', 'Rares proposées', RARES, 2)
