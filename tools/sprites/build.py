"""Génère les planches d'animation dans src/assets/sprites (nécessite Pillow).

Une planche par stade et par variante : une ligne par animation.
L'ordre des lignes doit rester celui de src/ui/sprites.ts.
"""
from pathlib import Path
from PIL import Image, ImageDraw
from rig import H, render, stroke

OUT = Path(__file__).resolve().parents[2] / 'src' / 'assets' / 'sprites'
N = 48
COLS = 4

# Rampes de couleurs, du sombre au clair.
VARIANTS = {
    'common': ['#2f2a4f', '#4c4a78', '#6b7299', '#8c9dbc', '#b0c6d6', '#dcebea'],
    'rare': ['#173a52', '#22647a', '#2f8f96', '#4fb8ad', '#8bdcc4', '#d6f7e4'],
    'epic': ['#35163f', '#5e2a6e', '#8a3f96', '#b566b4', '#da97cd', '#f8d4ea'],
    'legendary': ['#4a2410', '#8a4a14', '#bd7a1c', '#e3ab2e', '#f7d45c', '#fff3b8'],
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
    'sleep': [
        {'mood': 'dort', 'head_dy': 2.5},
        {'mood': 'dort', 'head_dy': 2.5, 'bob': 1},
    ],
    'eat': [
        {},
        {'trunk': 'mouth'},
        {'trunk': 'mouth', 'bob': 1, 'mood': 'joie'},
        {'trunk': 'mouth', 'mood': 'joie'},
    ],
    'play': [
        {'trunk': 'up'},
        {'trunk': 'up', 'bob': -2, 'legs': (2, 2, 2, 2)},
        {'trunk': 'up', 'ear_flap': 1.15},
        {'bob': 1},
    ],
    'joy': [
        {'trunk': 'up', 'mood': 'joie'},
        {'trunk': 'up', 'mood': 'joie', 'bob': -2, 'legs': (2, 2, 2, 2)},
        {'trunk': 'up', 'mood': 'joie', 'ear_flap': 1.2},
        {'mood': 'joie'},
    ],
    'sulk': [{'mood': 'boude', 'head_dy': 2}, {'mood': 'boude', 'head_dy': 2, 'bob': 1}],
    'angry': [{'mood': 'fache'}, {'mood': 'fache', 'legs': (0, 0, 0, 2)}],
}

# L'échelle de dessin du rig : le bébé et l'enfant gardent leurs proportions.
STAGES = {'baby': 'bebe', 'child': 'enfant'}


def sheet(rows):
    img = Image.new('RGBA', (N * COLS, N * len(rows)))
    for y, row in enumerate(rows):
        for x, frame in enumerate(row):
            img.paste(frame, (x * N, y * N))
    return img


def egg(ramp, tilt=0, cracks=0):
    """Œuf tacheté ; `cracks` de 0 à 3."""
    R = [H(c) for c in ramp]
    img = Image.new('RGBA', (N, N))
    px = img.load()
    for j in range(N):
        for i in range(N):
            dy = (j + .5 - 32) / 14
            dx = (i + .5 - 24 - tilt * (-dy)) / (10.5 * (1 + .12 * dy))
            d = dx * dx + dy * dy
            if d > 1:
                continue
            light = -.45 * dx - .72 * dy + .53 * (1 - d) ** .5
            c = 5 if light > .8 else 4 if light > .35 else 3
            for sx, sy, r in ((-.4, .1, .22), (.35, -.35, .17), (.3, .5, .2)):
                if (dx - sx) ** 2 + (dy - sy) ** 2 < r * r:
                    c -= 2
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


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for variant, ramp in VARIANTS.items():
        for stage, pose in STAGES.items():
            rows = [
                [render(N, pose, ramp=ramp, **frame) for frame in frames]
                for frames in ANIMATIONS.values()
            ]
            sheet(rows).save(OUT / f'{stage}-{variant}.png')
    # La variante n'est tirée qu'à l'éclosion : un seul œuf.
    shell = VARIANTS['common']
    sheet([
        [egg(shell), egg(shell, tilt=1), egg(shell), egg(shell, tilt=-1)],
        [egg(shell, 0, 1), egg(shell, 1, 2), egg(shell, -1, 3), egg(shell, 0, 3)],
    ]).save(OUT / 'egg.png')


if __name__ == '__main__':
    main()
