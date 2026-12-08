from collections import Counter
from hashlib import sha256
from math import cos, hypot, pi, sin
from pathlib import Path
import json

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
CELL = 80
BASE = 69
SOURCES = {
    'walk_side': 'hero-walk-sheet.png',
    'walk_down': 'hero-walk-down-sheet.png',
    'walk_up': 'hero-walk-up-sheet.png',
    'slash_side': 'hero-slash-sheet.png',
}
PALETTE = [
    '040303', '0d121c', '0e0d0d', '121111', '232222', '333231',
    '393837', '403f3e', '5c5958', '676666', '7d7a79', '939292',
    '9c9998', 'c6c4c3', 'e8e7e7', 'f0ecf0', '472a18', '725543',
    '957866', 'b79a88', 'd9bcaa', 'f8ddcb',
]
PALETTE = [tuple(bytes.fromhex(color)) for color in PALETTE]
KEYS = ('leftFoot', 'rightFoot', 'leftHand', 'rightHand', 'grip')
FRAMES = {
    'walk_side': [
        [(72, 515), (118, 514), (67, 444), (126, 440), (74, 449)],
        [(255, 506), (285, 516), (265, 444), (322, 438), (273, 448)],
        [(471, 514), (487, 515), (466, 444), (517, 437), (473, 449)],
        [(636, 508), (684, 516), (644, 442), (700, 439), (650, 448)],
        [(839, 515), (864, 516), (836, 444), (887, 439), (843, 450)],
        [(1043, 515), (1064, 516), (1030, 444), (1080, 441), (1039, 449)],
    ],
    'walk_down': [
        [(94, 508), (109, 517), (63, 443), (139, 445), (61, 448)],
        [(283, 516), (308, 512), (258, 443), (332, 445), (257, 449)],
        [(477, 517), (500, 509), (452, 443), (528, 444), (450, 447)],
        [(656, 506), (672, 517), (637, 443), (712, 445), (635, 448)],
        [(852, 516), (876, 510), (824, 443), (902, 445), (823, 448)],
        [(1047, 516), (1069, 511), (1017, 443), (1093, 445), (1016, 448)],
    ],
    'walk_up': [
        [(84, 500), (103, 516), (64, 438), (136, 440), (139, 446)],
        [(277, 514), (307, 509), (252, 439), (325, 439), (328, 445)],
        [(467, 514), (497, 514), (447, 439), (520, 439), (524, 445)],
        [(655, 506), (683, 516), (638, 439), (709, 440), (714, 445)],
        [(848, 514), (876, 509), (827, 439), (898, 439), (901, 445)],
        [(1042, 515), (1068, 510), (1017, 439), (1091, 439), (1095, 446)],
    ],
    'slash_side': [
        [(87, 514), (184, 514), (110, 374), (196, 435), (108, 365)],
        [(371, 514), (468, 515), (419, 399), (436, 405), (425, 398)],
        [(647, 514), (745, 515), (761, 417), (738, 416), (770, 420)],
        [(945, 514), (1040, 514), (978, 448), (1010, 452), (987, 455)],
    ],
}
EYES = {
    'walk_side': [[(x, 354)] for x in (113, 309, 503, 691, 875, 1070)],
    'walk_down': [[(x - 16, 354), (x + 16, 354)] for x in (98, 292, 486, 673, 859, 1053)],
    'slash_side': [[(x, 367)] for x in (181, 460, 746, 1029)],
}


def read_sheet(kind, count):
    art = Image.open(ROOT / 'art' / SOURCES[kind]).convert('RGBA')
    w, h = art.size
    alpha = art.getchannel('A').getextrema()[0] < 128
    values = list(art.get_flattened_data())
    mask = bytearray(a >= 128 and (alpha or min(r, g, b) < 220) for r, g, b, a in values)
    frames = []
    for i, active in enumerate(mask):
        if not active:
            continue
        q = [i]
        mask[i] = 0
        for n in q:
            x = n % w
            for k in (n - 1 if x else -1, n + 1 if x < w - 1 else -1, n - w, n + w):
                if 0 <= k < w * h and mask[k]:
                    q.append(k)
                    mask[k] = 0
        if len(q) > 10000:
            xs, ys = [n % w for n in q], [n // w for n in q]
            frames.append(((min(xs), min(ys), max(xs), max(ys)), set(q)))
    assert len(frames) == count, (kind, len(frames))
    return art, sorted(frames)


def grid_pitch(sheets):
    spectra = []
    longest = max(b - t + 1 for art, frames in sheets.values() for (l, t, r, b), ink in frames)
    for art, frames in sheets.values():
        grey = art.convert('L').load()
        w = art.width
        for (l, t, r, b), ink in frames:
            axes = [Counter(), Counter()]
            for i in ink:
                y, x = divmod(i, w)
                shade = grey[x, y]
                if x > l and i - 1 in ink:
                    axes[0][x] += max(0, abs(shade - grey[x - 1, y]) - 32)
                if y > t and i - w in ink:
                    axes[1][y] += max(0, abs(shade - grey[x, y - 1]) - 32)
            spectra.extend(axes)
    def score(pitch):
        frequency = 2 * pi / pitch
        return sum(
            hypot(sum(v * cos(k * frequency) for k, v in axis.items()),
                  sum(v * sin(k * frequency) for k, v in axis.items())) / sum(axis.values())
            for axis in spectra
        )
    return max((n / 40 for n in range(220, 297) if n / 40 >= longest / 64), key=score)


def color(rgb):
    return min(PALETTE, key=lambda entry: sum((a - b) ** 2 for a, b in zip(rgb, entry)))


def draw_cel(kind, index, art, frame, pitch):
    (l, t, r, b), ink = frame
    root_x = sorted(x for x in range(l, r + 1) if round(t + (b - t) * 0.67) * art.width + x in ink)
    root_x = root_x[len(root_x) // 2]
    src = art.load()
    tile = Image.new('RGBA', (CELL, CELL))
    occupied = set()
    offsets = (-pitch / 3, 0, pitch / 3)
    for y in range(BASE + 1):
        sy = b - (BASE - y) * pitch
        for x in range(1, CELL - 1):
            sx = root_x + (x - CELL // 2) * pitch
            samples = [
                color(src[px, py][:3]) if py * art.width + px in ink else None
                for oy in offsets for ox in offsets
                for px, py in [(round(sx + ox), round(sy + oy))]
                if 0 <= px < art.width and 0 <= py < art.height
            ]
            if len(samples) - samples.count(None) >= 5:
                rgb = Counter(sample for sample in samples if sample is not None).most_common(1)[0][0]
                tile.putpixel((x, y), (*rgb, 255))
                occupied.add((x, y))

    for x, y in occupied:
        rgba = tile.getpixel((x, y))
        exposed = any((x + dx, y + dy) not in occupied for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)))
        if exposed and max(rgba[:3]) - min(rgba[:3]) < 18 and min(rgba[:3]) > 110:
            tile.putpixel((x, y), (*PALETTE[0], 255))

    def project(x, y):
        ratio = art.width / 1150
        return (round(CELL // 2 + (x * ratio - root_x) / pitch), round(BASE + (y * ratio - b) / pitch))

    pivots = {'root': (CELL // 2, BASE)}
    for name, guide in zip(KEYS, FRAMES[kind][index]):
        x, y = project(*guide)
        found = min(occupied, key=lambda p: (p[0] - x)**2 + (p[1] - y)**2)
        assert hypot(found[0] - x, found[1] - y) <= 5, (kind, index, name, (x, y), found)
        pivots[name] = found
    for guide in EYES.get(kind, [[]] * len(FRAMES[kind]))[index]:
        x, y = project(*guide)
        candidates = []
        for dx, dy in ((0, 0), (-1, 0), (0, 1), (1, 0), (0, -1)):
            pt = x + dx, y + dy
            if pt not in occupied or tile.getpixel(pt)[0] > 125:
                continue
            if any(tile.getpixel((pt[0] + nx, pt[1] + ny))[:3] == PALETTE[-1]
                   for nx in range(-2, 3) for ny in range(-1, 3)):
                candidates.append(pt)
        if candidates:
            tile.putpixel(candidates[0], (*PALETTE[14], 255))
    return tile, pivots


def main():
    sheets = {name: read_sheet(name, len(frames)) for name, frames in FRAMES.items()}
    pitch = grid_pitch(sheets)
    atlas = Image.new('RGBA', (CELL * 6, CELL * 4))
    walk = {}
    slash = []
    for row, (kind, (art, frames)) in enumerate(sheets.items()):
        cels = []
        for i, frame in enumerate(frames):
            tile, pivots = draw_cel(kind, i, art, frame, pitch)
            x, y = i * CELL, row * CELL
            atlas.alpha_composite(tile, (x, y))
            cel = {'x': x, 'y': y, 'pivots': {name: {'x': px, 'y': py} for name, (px, py) in pivots.items()}}
            if kind.startswith('walk'):
                if kind == 'walk_side':
                    cel['planted'] = 'leftFoot' if i % 3 == 0 else 'rightFoot'
                else:
                    cel['planted'] = 'rightFoot' if i % 3 == 0 else 'leftFoot'
            cels.append(cel)
        if kind == 'slash_side':
            slash = cels
        else:
            walk[kind.removeprefix('walk_')] = {'frames': cels, 'idle': 2}
    assert len({pixel[:3] for pixel in atlas.get_flattened_data() if pixel[3]}) <= 24
    atlas_path = ROOT / 'public' / 'sprites' / 'hero.png'
    atlas.save(atlas_path)
    (ROOT / 'src' / 'sprites.json').write_text(json.dumps({
        'cell': CELL, 'sourcePitch': pitch, 'walk': walk, 'slash': slash,
        'palette': [bytes(rgb).hex() for rgb in PALETTE],
        'sources': {filename: sha256((ROOT / 'art' / filename).read_bytes()).hexdigest() for filename in SOURCES.values()},
        'atlasDigest': sha256(atlas_path.read_bytes()).hexdigest(),
    }, indent=2) + '\n')
    print(f'{sum(len(sequence["frames"]) for sequence in walk.values()) + len(slash)} frames; '
          f'{CELL}×{CELL} cells; estimated pitch {pitch:.3f}; six landmarks each')


if __name__ == '__main__':
    main()
