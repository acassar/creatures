"""Génère les planches d'animation dans src/assets/sprites (nécessite Pillow).

Une planche par stade et par variante : une ligne par animation.
L'ordre des lignes doit rester celui de src/ui/sprites.ts.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import accessories
import items
import marks
import species
import wardrobe
from rig import H, render, stroke

OUT = Path(__file__).resolve().parents[2] / 'src' / 'assets' / 'sprites'
N = 48
COLS = 4

# Rampes de couleurs, du sombre au clair. `accent` : intérieur des oreilles et joues.
VARIANTS = {
    'common': dict(ramp=['#2f2a4f', '#4c4a78', '#6b7299', '#8c9dbc', '#b0c6d6', '#dcebea']),
    'rare': dict(
        ramp=['#123a4a', '#1a6072', '#20909a', '#38bfae', '#7fe3c4', '#d9fbe9'],
        accent=['#8a3a4a', '#d9606a', '#ff8f7a', '#ffc2a8'],
        marks=marks.rare,
    ),
    'epic': dict(
        ramp=['#1c1145', '#2f1d6b', '#4b2c96', '#7343bd', '#a46ade', '#e3b8ff'],
        accent=['#155a78', '#2fb4d0', '#6ff0f5', '#c8ffff'],
        marks=marks.epic,
    ),
    'legendary': dict(
        ramp=['#5a2408', '#a2540c', '#dd8d12', '#ffc22e', '#ffe36a', '#fffbe0'],
        accent=['#8a1f2f', '#c9303c', '#ff5a47', '#ff9a70'],
        marks=marks.legendary,
    ),
}

# Poses, dans le même ordre pour chaque stade.
ANIMATIONS = {
    'idle': [{}, {'bob': 1}, {}, {'blink': True}],
    'walk': [
        {'legs': (2, 0, 0, 2)},
        {'bob': -1},
        {'legs': (0, 2, 2, 0)},
        {'bob': -1},
    ],
    # Couchée, trompe repliée.
    'sleep': [
        {'mood': 'dort', 'lie': 3.5, 'trunk': 'mouth'},
        {'mood': 'dort', 'lie': 3.5, 'trunk': 'mouth', 'bob': 1},
    ],
    'eat': [
        {'head_dy': 2},
        {'trunk': 'mouth'},
        {'trunk': 'mouth', 'bob': 1, 'mood': 'joie'},
        {'trunk': 'mouth', 'mood': 'joie', 'ear_flap': 1.2},
    ],
    'play': [
        {'trunk': 'up', 'legs': (0, 0, 0, 4)},
        {'trunk': 'up', 'bob': -4, 'legs': (3, 3, 3, 3), 'ear_flap': 1.3},
        {'trunk': 'up', 'mood': 'joie', 'ear_flap': 1.15},
        {'bob': 1, 'head_dy': 1},
    ],
    'joy': [
        {'trunk': 'up', 'mood': 'joie', 'legs': (0, 0, 0, 4)},
        {'trunk': 'up', 'mood': 'joie', 'bob': -4, 'legs': (3, 3, 3, 3), 'ear_flap': 1.35},
        {'trunk': 'up', 'mood': 'joie', 'legs': (0, 0, 4, 0), 'ear_flap': .8},
        {'mood': 'joie', 'bob': 1, 'ear_flap': 1.35},
    ],
    # Tête basse, assise sur ses pattes.
    'sulk': [
        {'mood': 'boude', 'head_dy': 4, 'lie': 2, 'ear_flap': .75},
        {'mood': 'boude', 'head_dy': 4, 'lie': 2, 'ear_flap': .75, 'bob': 1},
    ],
    'angry': [
        {'mood': 'fache', 'trunk': 'up', 'ear_flap': 1.4, 'legs': (0, 0, 0, 4)},
        {'mood': 'fache', 'ear_flap': 1.4, 'head_dy': 2},
    ],
    'bored': [
        {'mood': 'boude', 'head_dy': 2, 'lie': 2},
        {'mood': 'boude', 'head_dy': 2, 'lie': 2, 'bob': 1},
        {'mood': 'baille', 'trunk': 'up', 'lie': 2},
        {'mood': 'baille', 'trunk': 'up', 'lie': 2, 'bob': -1},
    ],
    # Elle agite la trompe en regardant vers l'utilisateur.
    'request': [
        {'trunk': 'up'},
        {'bob': -2, 'legs': (0, 0, 0, 3)},
        {'trunk': 'up', 'ear_flap': 1.25},
        {'bob': 1},
    ],
    # Soulevée par la souris : elle gigote.
    'held': [
        {'mood': 'surpris', 'legs': (4, 0, 0, 4), 'ear_flap': 1.4},
        {'mood': 'surpris', 'legs': (2, 2, 2, 2), 'trunk': 'up', 'ear_flap': 1.1},
        {'mood': 'surpris', 'legs': (0, 4, 4, 0), 'ear_flap': .75},
        {'mood': 'surpris', 'legs': (2, 2, 2, 2), 'trunk': 'up', 'ear_flap': 1.1},
    ],
}

# L'échelle de dessin du rig, par âge.
STAGES = {'baby': 'bebe', 'child': 'enfant', 'teen': 'ado', 'adult': 'adulte', 'senior': 'senior'}
APTITUDES = ['code', 'game', 'creative', 'music']
# Les cosmétiques à porter (src/core/items.ts), dès le stade bébé.
WORN = ['bow', 'cap', 'scarf', 'flower', 'glasses', 'crown']
WARDROBE = [
    'straw', 'leafcape', 'buoy', 'bobble', 'partyhat', 'wizard', 'pirate', 'halo',
    'roundglasses', 'mustache', 'mask', 'starglasses', 'bowtie', 'bell', 'pearls', 'medal',
    'backpack', 'sweater', 'herocape', 'armor', 'wings',
]


def draw(name, variant, stage, frame, anchors=None):
    """Une image. L'éléphant a son rig ; les autres espèces gardent leurs couleurs
    quand elles sont communes et prennent celles de la variante sinon."""
    colors = VARIANTS[variant]
    if name == 'elephant':
        return render(N, stage, anchors=anchors, **colors, **frame)
    if variant == 'common':
        colors = dict(ramp=species.SPECIES[name]['ramp'])
    return species.render(name, N, stage, anchors=anchors, **colors, **frame)


def sheet(rows):
    img = Image.new('RGBA', (N * COLS, N * len(rows)))
    for y, row in enumerate(rows):
        for x, frame in enumerate(row):
            img.paste(frame, (x * N, y * N))
    return img


def egg(ramp, tilt=0, cracks=0, size=(10.5, 14), taper=.12, pattern='spots'):
    """Œuf décoré ; `cracks` de 0 à 3."""
    R = [H(c) for c in ramp]
    img = Image.new('RGBA', (N, N))
    px = img.load()
    rx, ry = size
    for j in range(N):
        for i in range(N):
            dy = (j + .5 - (46 - ry)) / ry
            dx = (i + .5 - 24 - tilt * (-dy)) / (rx * (1 + taper * dy))
            d = dx * dx + dy * dy
            if d > 1:
                continue
            light = -.45 * dx - .72 * dy + .53 * (1 - d) ** .5
            c = 5 if light > .8 else 4 if light > .35 else 3
            if pattern == 'spots':
                for sx, sy, r in ((-.4, .1, .22), (.35, -.35, .17), (.3, .5, .2)):
                    if (dx - sx) ** 2 + (dy - sy) ** 2 < r * r:
                        c -= 2
            elif pattern == 'stripes':
                if any(abs(dy - y - .1 * dx * dx) < .09 for y in (-.45, 0, .45)):
                    c -= 2
            elif pattern == 'zigzag':
                wave = abs((dx * 2.5) % 2 - 1) * .3 - .15
                if any(abs(dy - y - wave) < .11 for y in (-.2, .35)):
                    c -= 2
            elif pattern == 'stars':
                # Un bandeau clair, semé d'éclats.
                if abs(dy - .1 - .15 * dx * dx) < .13:
                    c = 1
                for sx, sy, r in ((0, .1, .3), (-.42, -.42, .24), (.42, -.36, .2), (.3, .58, .2), (-.4, .55, .17)):
                    if abs(dx - sx) ** .6 + abs(dy - sy) ** .6 < r ** .6 * 1.15:
                        c = 5
            px[i, j] = R[max(1, c)] + (255,)
    draw = ImageDraw.Draw(img)
    lines = [
        [(16, 30), (20, 27), (22, 31), (26, 28)],
        [(26, 28), (29, 32), (33, 29)],
        [(22, 31), (20, 36), (24, 39)],
    ]
    for line in lines[:cracks]:
        draw.line(line, fill=R[0] + (255,))
    return stroke(img, R[0], selective=True)


# Petits symboles affichés autour de la créature, dessinés pixel par pixel.
ICON_COLORS = {
    '#': '#211c38', 'r': '#e8344e', 'p': '#ff8fa8', 'y': '#ffd23f',
    'w': '#ffffff', 'b': '#7aa7e8', 'n': '#a9713f', 'N': '#d9a25c', 'm': '#7a4a28', 'g': '#4fae5c', 'v': '#8b6cf0', 'c': '#8d93ad',
}
ICONS = {
    'heart': [
        '.##...##.', '#pp#.#rr#', '#pwr#rrr#', '#rrrrrrr#',
        '.#rrrrr#.', '..#rrr#..', '...#r#...', '....#....',
    ],
    'sleep': ['#######', '#bbbbb#', '###bb##', '..#bb#.', '.#bb#..', '#bb####', '#bbbbb#', '#######'],
    'anger': [
        '..##.##..', '..#r.r#..', '###r.r###', '#rrr.rrr#', '.........',
        '#rrr.rrr#', '###r.r###', '..#r.r#..', '..##.##..',
    ],
    'spark': ['....#....', '...#y#...', '...#y#...', '.##yyy##.', '#yyywyyy#',
              '.##yyy##.', '...#y#...', '...#y#...', '....#....'],
    'cloud': [
        '.....####.......', '...##cccc##.....', '..#cccccccc###..', '.#ccccccccccccc#.',
        '#cccccccccccccc#', '#cccccccccccccc#', '.##############.', '................',
        '...b....b....b..', '..b....b....b...',
    ],
    'apple': [
        '.....#g..', '....#gg..', '.###g###.', '#rrr#rrr#', '#rwrrrrr#',
        '#rrrrrrr#', '#rrrrrrr#', '.#rrrrr#.', '..##.##..',
    ],
    'note': [
        '...#####', '...#vvv#', '...#v##.', '...#v#..', '.###v#..', '#vvvv#..', '#vvvv#..', '.####...',
    ],
    'question': [
        '.#####.', '#yyyyy#', '#y###y#', '.#..#y#', '...#y#.', '...#y#.', '...###.', '...#y#.', '...###.',
    ],
    'code': [
        '..##....#..##..', '.#g#...#g#.#g#.', '#g#....#g#..#g#', '#g#...#g#...#g#',
        '.#g#..#g#..#g#.', '..##..##...##..',
    ],
    'bubbles': [
        '.....###.', '....#wbb#', '....#bbb#', '.....###.', '.##......', '#wb#.....',
        '#bb#.....', '.##..##..', '....#bb#.', '.....##..',
    ],
    'scribble': [
        '..####....', '.#....##..', '#..##...#.', '#.#..#..#.', '#..##..#.#', '.#....#..#',
        '..####..#.', '.......#..',
    ],
    'fly': ['##...##', '#ww.ww#', '.#w#w#.', '..###..', '.#r#r#.', '..###..'],
    'stink': ['..g..', '.g...', '.g...', '..g..', '...g.', '...g.', '..g..', '.g...'],
    'poop': [
        '.....##.....', '....#nm#....', '...#nnmm#...', '...######...', '..#nnnmmm#..',
        '..########..', '.#nnnnmmmm#.', '#nnnnnmmmmm#', '.##########.',
    ],
    'treat': [
        '...####...', '.##NNNN##.', '.#NNnNNN#.', '#NNNNNNnN#', '#NnNNNNNN#',
        '#NNNNnNNN#', '.#NNNNNn#.', '.##nnnn##.', '...####...',
    ],
    'ball': [
        '..#####..', '.#wwrrr#.', '#wwwrrrr#', '#wwwrrrr#', '#rrrywww#',
        '#rrrrwww#', '#rrrrwww#', '.#rrrww#.', '..#####..',
    ],
    # Une lettre, tenue dans la bouche.
    'letter': [
        '###########', '#nwwwwwwwn#', '#wnwwwwwnw#', '#wwnwrwnww#',
        '#wwwnrnwww#', '#wwnwwwnww#', '#wnwwwwwnw#', '###########',
    ],
}


def stamp(rows):
    """Un timbre : un motif de 10 × 10 sur son papier dentelé."""
    size = 14
    edge = lambda x, y: x in (0, size - 1) or y in (0, size - 1)
    paper = []
    for y in range(size):
        paper.append(''.join(('n' if (x + y) % 2 else '.') if edge(x, y) else 'w' for x in range(size)))
    for y, row in enumerate(rows):
        line = list(paper[y + 2])
        for x, c in enumerate(row):
            if c != '.':
                line[x + 2] = c
        paper[y + 2] = ''.join(line)
    return paper


STAMPS = {
    'heart': ['..........', '.rr....rr.', 'rrrr..rrrr', 'rwrrrrrrrr', 'rrrrrrrrrr',
              '.rrrrrrrr.', '..rrrrrr..', '...rrrr...', '....rr....', '..........'],
    'star': ['....yy....', '....yy....', '...yyyy...', 'yyyyyyyyyy', '.yyyyyyyy.',
             '..yyyyyy..', '..yyyyyy..', '.yyy..yyy.', '.yy....yy.', '..........'],
    'paw': ['..........', '..mm..mm..', '..mm..mm..', 'mm......mm', 'mm.mmmm.mm',
            '..mmmmmm..', '.mmmmmmmm.', '.mmmmmmmm.', '..mm..mm..', '..........'],
    'sun': ['....n.....', '.n..n...n.', '..n....n..', '...yyyy...', 'nn.yyyy.nn',
            '...yyyy...', '...yyyy...', '..n....n..', '.n...n..n.', '.....n....'],
    'flower': ['...pppp...', '...pppp...', '.pp.pp.pp.', 'ppppyypppp', 'ppppyypppp',
               '.pp.pp.pp.', '...pppp...', '....gg....', '..gggg....', '....gg....'],
    'moon': ['...vvvv...', '..vvvv....', '.vvvv.....', '.vvv......', '.vvv......',
             '.vvv......', '.vvvv...v.', '..vvvvvvv.', '...vvvvv..', '..........'],
}
ICONS.update({f'stamp-{name}': stamp(rows) for name, rows in STAMPS.items()})


def icon(rows):
    width = max(len(r) for r in rows)
    img = Image.new('RGBA', (width, len(rows)))
    for y, row in enumerate(rows):
        for x, c in enumerate(row):
            if c != '.':
                img.putpixel((x, y), H(ICON_COLORS[c]) + (255,))
    return img


def box():
    """Le carton, en deux couches : les objets se glissent entre les deux."""
    dark, flap, face, side = (H(c) + (255,) for c in ('#211c38', '#d9a86c', '#c08a52', '#a9713f'))
    back = Image.new('RGBA', (32, 22))
    d = ImageDraw.Draw(back)
    d.polygon([(4, 8), (8, 3), (24, 3), (27, 8)], fill=side, outline=dark)
    d.rectangle((4, 8, 27, 14), fill=H('#6b4426') + (255,), outline=dark)
    front = Image.new('RGBA', (32, 22))
    d = ImageDraw.Draw(front)
    d.rectangle((4, 11, 27, 21), fill=face, outline=dark)
    d.rectangle((23, 12, 26, 20), fill=side)
    d.rectangle((14, 12, 17, 16), fill=H('#f0d9a8') + (255,))
    d.polygon([(4, 11), (0, 14), (8, 16), (13, 11)], fill=flap, outline=dark)
    d.polygon([(27, 11), (31, 14), (23, 16), (18, 11)], fill=flap, outline=dark)
    return back, front


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob('*.png'):
        old.unlink()
    for name in ['elephant', *species.SPECIES]:
        for stage, pose in STAGES.items():
            anchors = []
            bases = []
            for variant in VARIANTS:
                rows = []
                for frames in ANIMATIONS.values():
                    row = []
                    for frame in frames:
                        found = {}
                        row.append(draw(name, variant, pose, frame, found))
                        if variant == 'common':
                            anchors.append(found)
                            bases.append(row[-1])
                    rows.append(row)
                sheet(rows).save(OUT / f'{name}-{stage}-{variant}.png')
            # Les accessoires suivent les poses, quelle que soit la couleur.
            for aptitude in [*APTITUDES, *WORN]:
                left = iter(anchors)
                sheet([
                    [accessories.draw(aptitude, N, next(left)) for _ in frames]
                    for frames in ANIMATIONS.values()
                ]).save(OUT / f'acc-{name}-{stage}-{aptitude}.png')
            for item in WARDROBE:
                left = iter(zip(anchors, bases))
                sheet([
                    [wardrobe.draw(item, N, *next(left)) for _ in frames]
                    for frames in ANIMATIONS.values()
                ]).save(OUT / f'acc-{name}-{stage}-{item}.png')
    for name, rows in items.ICONS.items():
        items.icon(rows).save(OUT / f'item-{name}.png')
    for name, rows in ICONS.items():
        icon(rows).save(OUT / f'fx-{name}.png')
    for layer, img in zip(('back', 'front'), box()):
        img.save(OUT / f'box-{layer}.png')
    # La variante n'est tirée qu'à l'éclosion : l'œuf ne montre que sa propre rareté.
    for shell, shape in enumerate(SHELLS):
        for rarity, look in EGG_LOOKS.items():
            prefix = f'egg-{shell}' if shell else 'egg'
            save_egg(prefix if rarity == 'common' else f'{prefix}-{rarity}', **shape, **look)


# La forme suit le choix à l'accueil : ordinaire, rond, élancé, pointu.
SHELLS = [
    dict(),
    dict(size=(12.5, 13), taper=.04),
    dict(size=(9, 16), taper=.08),
    dict(size=(11, 15), taper=.24),
]
# Les couleurs et le motif disent la rareté.
EGG_LOOKS = {
    'common': dict(ramp=VARIANTS['common']['ramp']),
    'rare': dict(ramp=['#102a5c', '#1b4a96', '#2f7de1', '#5aa6ff', '#9fd0ff', '#e6f4ff'],
                 pattern='stripes'),
    'epic': dict(ramp=VARIANTS['epic']['ramp'], pattern='zigzag'),
    'legendary': dict(ramp=VARIANTS['legendary']['ramp'], pattern='stars'),
}


def save_egg(name, **look):
    sheet([
        [egg(**look), egg(**look, tilt=1), egg(**look), egg(**look, tilt=-1)],
        [egg(**look, cracks=1), egg(**look, tilt=1, cracks=2),
         egg(**look, tilt=-1, cracks=3), egg(**look, cracks=3)],
    ]).save(OUT / f'{name}.png')


if __name__ == '__main__':
    main()
