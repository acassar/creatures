"""Motifs des variantes rares : la rareté doit se voir au premier coup d'œil.

Les positions sont relatives au corps `b` (centre, rayons) et à la tête `h`, pour
que les motifs suivent l'animation.
"""
from rig import H


def on(gid, part, x, y):
    return 0 <= y < len(gid) and 0 <= x < len(gid) and gid[y][x] == part


def dot(put, gid, part, x, y, pattern, color):
    """Dessine un motif (liste de décalages) en restant sur la partie visée."""
    for dx, dy in pattern:
        if on(gid, part, x + dx, y + dy):
            put(x + dx, y + dy, color)


def at(anchor, u, v):
    bx, by, rx, ry = anchor
    return int(bx + u * rx), int(by + v * ry)


ROUND = [(0, 0), (1, 0), (0, 1), (1, 1), (-1, 0), (-1, 1), (0, -1), (1, -1), (2, 0), (2, 1),
         (0, 2), (1, 2)]
SMALL = [(0, 0), (1, 0), (0, 1), (1, 1)]
STAR = [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)]


def rare(put, gid, ramp, a):
    """Lagon : ventre clair et grandes taches de corail sur le dos."""
    bx, by, rx, ry = a['b']
    for y in range(len(gid)):
        for x in range(len(gid)):
            # Un ovale sous le ventre.
            d = ((x - bx - .1 * rx) / (.6 * rx)) ** 2 + ((y - by - .75 * ry) / (.55 * ry)) ** 2
            if on(gid, 'b', x, y) and d < 1:
                put(x, y, H('#fff0d6') if d < .55 else H('#d9f3d0'))
    for u, v, shape in ((-.55, -.5, ROUND), (-.05, -.65, SMALL), (-.75, .05, SMALL),
                        (.0, -.15, SMALL)):
        dot(put, gid, 'b', *at(a['b'], u, v), shape, H('#ff8f7a'))
    hx, hy, r = a['h']
    dot(put, gid, 'h', int(hx - r * .15), int(hy - r * .75), SMALL, H('#ff8f7a'))


def epic(put, gid, ramp, a):
    """Nébuleuse : constellation d'étoiles claires sur le dos et le front."""
    for u, v, shape, color in ((-.6, -.45, STAR, '#ffffff'), (-.15, -.6, SMALL, '#8ff3ff'),
                               (-.35, .0, STAR, '#8ff3ff'), (.25, -.3, [(0, 0)], '#ffffff'),
                               (-.75, .25, [(0, 0)], '#ffffff'), (.1, .2, SMALL, '#ffd6ff')):
        dot(put, gid, 'b', *at(a['b'], u, v), shape, H(color))
    hx, hy, r = a['h']
    dot(put, gid, 'h', int(hx + r * .05), int(hy - r * .7), STAR, H('#8ff3ff'))


def legendary(put, gid, ramp, a):
    """Soleil : rayures vermillon sur le dos et rubis au front."""
    bx, by, rx, ry = a['b']
    for y in range(len(gid)):
        for x in range(len(gid)):
            u, v = (x - bx) / rx, (y - by) / ry
            if on(gid, 'b', x, y) and v < .1 and any(abs(u - c - v * .25) < .09 for c in (-.65, -.25, .15)):
                put(x, y, H('#e0451f') if v > -.55 else H('#ff7a2f'))
    hx, hy, r = a['h']
    cx, cy = int(hx + r * .1), int(hy - r * .66)
    for dx, dy in ((0, -2), (-1, -1), (1, -1), (-2, 0), (2, 0), (-1, 1), (1, 1), (0, 2)):
        put(cx + dx, cy + dy, H('#6b1430'))
    for dx, dy in STAR:
        put(cx + dx, cy + dy, H('#ff3b5c'))
    put(cx, cy - 1, H('#ffd0da'))
