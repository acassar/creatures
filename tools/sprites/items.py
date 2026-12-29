"""Icônes 12×12 des objets (src/core/items.ts), dessinées pixel par pixel."""
from PIL import Image

from rig import H

COLORS = {
    'k': '#211c38', 'r': '#e8344e', 'R': '#b0203a', 'p': '#ff6fa5', 'P': '#ffc0d8',
    'y': '#ffc22e', 'o': '#dd8d12', 'w': '#ffffff', 'b': '#2f7de1', 'B': '#7ab4ff',
    'g': '#4fae5c', 'G': '#2f7a43', 'n': '#8a5a2b', 'N': '#c58a4a', 't': '#f0d9a8',
    'c': '#7fe3c4', 'C': '#38bfae',
}

ICONS = {
    'bow': [
        '.kk......kk.', 'kppk....kppk', 'kpPpk..kpPpk', 'kpppPkkPpppk', 'kppppPPppppk',
        'kpppkPPkpppk', 'kppk.kk.kppk', '.kk......kk.',
    ],
    'cap': [
        '....kkk.....', '..kkbwbkk...', '.kbbbbbbbk..', '.kbBbbbbbk..', 'kbbbbbbbbbk.',
        'kbbbbbbbbbkk', 'kkkkkBBBBBBk', '.....kkkkkk.',
    ],
    'scarf': [
        '.kkkkkkkk...', 'krrrrrrrrk..', 'kRrrrrrrRk..', '.kkkrrkkk...', '...krrk.....',
        '...kyyk.....', '...krrk.....', '...kyyk.....', '...krrk.....', '....kk......',
    ],
    'flower': [
        '....kk......', '...kwwk.....', '.kk.ww.kk...', 'kwwkyykwwk..', 'kwwwyywwwk..',
        '.kkwyywkk...', '.kwwkkwwk...', '..kk..kk....',
    ],
    'glasses': [
        'kkkkkkkkkkkk', 'kkwkkkkkwkkk', 'kkkkkkkkkkkk', '.kkkk..kkkk.', '..kk....kk..',
    ],
    'crown': [
        '.k...kk...k.', 'kyk.kyyk.kyk', 'kyykyyyykyyk', 'kyyyyrryyyyk', 'kyyyyrryyyyk',
        'kooooooooook', '.kkkkkkkkkk.',
    ],
    'clover': [
        '...kk.kk....', '..kggkggk...', '..kgggggk...', 'kkkkgGgkkkk.', 'kggggGggggk.',
        'kgggkGkgggk.', '.kkk.G.kkk..', '.....G......', '......GG....',
    ],
    'feather': [
        '........kkk.', '.......kBBwk', '.....kkBBwBk', '....kBBBwBk.', '...kBBbwBBk.',
        '..kBBbwBBk..', '..kBbwBkk...', '..kbwkk.....', '..kwk.......', '.kw.........', 'kk..........',
    ],
    'marble': [
        '...kkkk.....', '.kkBBBBkk...', '.kBwwBbbk...', 'kBwwBbbbbk..', 'kBBBbbccbk..',
        'kBbbbccbbk..', '.kbccbbbk...', '.kkbbbbkk...', '...kkkk.....',
    ],
    'acorn': [
        '.....k......', '...kknkk....', '..knnnnnk...', '.knnNnNnnk..', '.kkkkkkkkk..',
        '..ktNNNNk...', '..kNtNNNk...', '...kNNNk....', '....kNk.....', '.....k......',
    ],
    'mushroom': [
        '....kkkk....', '..kkrrrrkk..', '.krwwrrrrrk.', 'krrwwrrrwwrk', 'krrrrrrrwwrk',
        'kkkkkkkkkkkk', '...kttttk...', '...kttttk...', '...ktttNk...', '....kkkk....',
    ],
    'pinecone': [
        '.....k......', '...kkGkk....', '..knNkNnk...', '.kNnNNNnNk..', '.knkNnNknk..',
        '.kNnNkNnNk..', '..kkNnNkk...', '..kNnkNnk...', '...kNnNk....', '....kkk.....',
    ],
    'shell': [
        '....kkkk....', '..kkPtPtkk..', '.kPtPtPtPtk.', 'kPtPtPtPtPtk', 'ktPtPtPtPtPk',
        '.kPtPtPtPtk.', '..kkPtPtkk..', '...ktttk....', '...kkkkk....',
    ],
    'starfish': [
        '.....kk.....', '....koyk....', '....kyyk....', 'kkkkyyyykkkk', 'koyyyoyyyyok',
        '.kkyyyyyykk.', '...kyoyyk...', '..kyyykyyk..', '..kyk..kyk..', '..kk....kk..',
    ],
    'seaglass': [
        '....kkkk....', '..kkccccck..', '.kcwwcccCCk.', '.kcwccccCCk.', 'kccccccCCCk.',
        'kcccccCCCCk.', '.kCcCCCCCk..', '..kkCCCkk...', '....kkk.....',
    ],
}


def icon(rows):
    width = max(len(r) for r in rows)
    img = Image.new('RGBA', (width, len(rows)))
    for y, row in enumerate(rows):
        for x, c in enumerate(row):
            if c != '.':
                img.putpixel((x, y), H(COLORS[c]) + (255,))
    return img
