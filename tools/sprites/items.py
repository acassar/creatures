"""Icônes 12×12 des objets et cosmétiques (src/core/items.ts), dessinées pixel par pixel."""
from PIL import Image

from rig import H

COLORS = {
    'k': '#211c38', 'r': '#e8344e', 'R': '#b0203a', 'p': '#ff6fa5', 'P': '#ffc0d8',
    'y': '#ffc22e', 'o': '#dd8d12', 'w': '#ffffff', 'b': '#2f7de1', 'B': '#7ab4ff',
    'g': '#4fae5c', 'G': '#2f7a43', 'n': '#8a5a2b', 'N': '#c58a4a', 't': '#f0d9a8',
    'c': '#7fe3c4', 'C': '#38bfae', 's': '#a9b4c8', 'S': '#6f7a94', 'v': '#8a5fd6', 'V': '#5b3fd0',
    'e': '#ffe27a',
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


# Icônes dessinées sans contour (10×10 au plus) : le contour sombre est ajouté.
PLAIN = {
    'straw': [
        '..........', '...tttt...', '..tttttt..', '..rrrrrr..', '..tttttt..', '.tNtttNtt.', 'ttttttttNt', 'NNNNNNNNNN',
    ],
    'leafcape': [
        '...nnnn...', '..gggggg..', '.gGggGggg.', '.ggGggGgg.', 'gGggGgggGg', 'ggGgggGggg', 'gggGggggGg', '.gg.gg.gg.',
    ],
    'buoy': [
        '...rrww...', '.wwrrwwrr.', '.wrr..wwr.', 'rr......ww', 'rr......ww', 'ww......rr', '.wr....rw.', '.rrwwrrww.', '...wwrr...',
    ],
    'bobble': [
        '....ww....', '...wwww...', '....bb....', '..bbbbbb..', '.bBbBbBbb.', '.bbbbbbbb.', 'wwwwwwwwww', 'wwwwwwwwww',
    ],
    'partyhat': [
        '....yy....', '....pp....', '...pppp...', '...yyyy...', '..pppppp..', '..bbbbbb..', '.pppppppp.', '.yyyyyyyy.',
    ],
    'roundglasses': [
        '..........', '.nnn..nnn.', 'n.Bwnnw.Bn', 'n.BBn..nBn', 'n...n.n..n', '.nnn..nnn.',
    ],
    'mustache': [
        '..........', '..........', '..nn..nn..', '.nnnnnnnn.', 'nnnn..nnnn', 'n........n',
    ],
    'bowtie': [
        '..........', 'rr......rr', 'rrrr..rrrr', 'rrRrRRrRrr', 'rrrr..rrrr', 'rr......rr',
    ],
    'bell': [
        'rr......rr', '.rrr..rrr.', '...rrrr...', '...yyyy...', '..yeyyyy..', '.yyyyyyyy.', '.oookkooo.', '..ooooo...',
    ],
    'backpack': [
        '...nnnn...', '..n....n..', '.gggggggg.', '.gGGGGGGg.', '.gggyygg g', '.gGGGGGGg.', '.gGGGGGGg.', '..gggggg..',
    ],
    'sweater': [
        '..rr..rr..', '.rrrrrrrr.', 'rrwwwwwwrr', 'rr.rrrr.rr', 'rr.wwww.rr', '...rrrr...', '...wwww...', '...RRRR...',
    ],
    'wizard': [
        '.....vv...', '....vvv...', '....vev...', '...vvvv...', '...vvvvv..', '..vvvevv..', '..yyyyyy..', 'VVVVVVVVVV',
    ],
    'pirate': [
        '..........', '..SS..SS..', '.SSSSSSSS.', 'SSSSwwSSSS', 'SSSwkkwSSS', 'SSSSwwSSSS', 'yyyyyyyyyy', '.SS....SS.',
    ],
    'mask': [
        '..........', '..........', 'rrr....rrr', 'rrrrrrrrrr', 'rr..rr..rr', 'rr..rr..rr', '.rrr..rrr.',
    ],
    'pearls': [
        '..........', 'w........w', 'wt......tw', '.w......w.', '.wt....tw.', '..wt..tw..', '...wwww...', '....BB....',
    ],
    'herocape': [
        '..yy..yy..', '..rrrrrr..', '..rrrrrr..', '.rrRrrRrr.', '.rrRrrRrr.', 'rrRrrrrRrr', 'rrRrrrrRrr', 'rr.rr.rr.r',
    ],
    'armor': [
        '.ss....ss.', '.sssSSsss.', 'ssssyyssss', 'sssyyyysss', '.sssyysss.', '.ssssssss.', '..SssssS..', '..SSSSSS..',
    ],
    'halo': [
        '..........', '...eeee...', '.yy....yy.', 'yy......yy', '.yy....yy.', '...yyyy...',
    ],
    'starglasses': [
        '..y....y..', '.yyy..yyy.', 'yyVyyyyVyy', '.yVy..yVy.', '.y.y..y.y.',
    ],
    'medal': [
        'bb......rr', '.bb....rr.', '..bb..rr..', '...bbrr...', '...yyyy...', '..yyeeyy..', '..yeeyyy..', '...yooy...',
    ],
    'wings': [
        '..........', 'cc......cc', 'cwcc..ccwc', 'cwwcc cwwc', 'ccwccccwcc', '.cccCCccc.', '..ccCCcc..', '.cc.CC.cc.',
    ],
    'spintop': [
        '....nn....', '....nn....', '..bbbbbb..', '.yyyyyyyy.', '.rrrrrrrr.', '..bbbbbb..', '...bbbb...', '....ss....',
    ],
    'kite': [
        '....rr....', '...rryy...', '..rrryyy..', '.rrrryyyy.', '..bbbbgg..', '...bbgg...', '....bg....', '....n.....', '...p..n...', '......p...',
    ],
    'boat': [
        '....n.....', '....nw....', '....nww...', '....nwww..', '....nwwww.', 'nnnnnnnnnn', '.NNNNNNNN.', 'bbbbbbbbbb',
    ],
    'bottle': [
        '....nn....', '....cc....', '...cccc...', '..cttttc..', '..ctrrtc..', '..cttttc..', '..cccccc..', '..CCCCCC..',
    ],
    'lantern': [
        '...SSSS...', '....SS....', '..rrrrrr..', '.rreeeerr.', '.rreyyerr.', '.rreyyerr.', '..rrrrrr..', '...SSSS...',
    ],
    'handbell': [
        '....oo....', '...yyyy...', '..yeyyyy..', '..yeyyyy..', '..yyyyyy..', '.yyyyyyyy.', 'oooooooooo', '....nn....',
    ],
    'snowglobe': [
        '...BBBB...', '..BwBBwB..', '.BwBgBBBB.', '.BBgggBwB.', '.BgggggBB.', '..wwwwww..', '.nnnnnnnn.', '.NNNNNNNN.',
    ],
    'musicbox': [
        '.....VV...', '.....V.V..', '.....V....', '...VVV....', '...VVV....', 'pppppppppp', 'pPPPPPPPPp', 'pppyyyyppp', '.n......n.',
    ],
    'map': [
        '..........', 'tttttttttt', 'tnttttrtrt', 'ttnntttrtt', 'ttttnnrtrt', 'tGtttttntt', 'tGGtttttnt', 'tttttttttt',
    ],
    'pearl': [
        '..........', '...wwww...', '..wsssww..', '..wwssww..', '...wwww...', '.PPPPPPPP.', 'PPpPpPpPPP', '.pppppppp.',
    ],
    'starjar': [
        '...nnnn...', '..cccccc..', '.cccyccc..', '.ccyyyccc.', '.cyyeyyyc.', '.cccyyycc.', '.ccyc.ycc.', '..cccccc..',
    ],
    'lamp': [
        '..........', '.......p..', '....yy.pp.', '...yyyy...', 'yy.yyyyyy.', '.yyyyyyy.y', '..yyyyyyy.', '...oooo...', '..oooooo..',
    ],
}


def outlined(rows):
    """Centre le dessin sur 12×12 et l'entoure du contour sombre."""
    grid = [['.'] * 12 for _ in range(12)]
    top = (10 - len(rows)) // 2 + 1
    for y, row in enumerate(rows):
        for x, c in enumerate(row[:10]):
            if c not in '. ':
                grid[top + y][x + 1] = c
    return [
        ''.join(
            'k' if c == '.' and any(
                0 <= y + b < 12 and 0 <= x + a < 12 and grid[y + b][x + a] != '.'
                for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))
            ) else c
            for x, c in enumerate(row)
        )
        for y, row in enumerate(grid)
    ]


ICONS.update({name: outlined(rows) for name, rows in PLAIN.items()})


def icon(rows):
    width = max(len(r) for r in rows)
    img = Image.new('RGBA', (width, len(rows)))
    for y, row in enumerate(rows):
        for x, c in enumerate(row):
            if c != '.':
                img.putpixel((x, y), H(COLORS[c]) + (255,))
    return img
