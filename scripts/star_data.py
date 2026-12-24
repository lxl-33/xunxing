"""Read only the three verified Star1 catalogues used by Xunxing."""
from pathlib import Path
import hashlib
import math
import struct
from typing import NamedTuple

ASSETS = Path(__file__).resolve().parents[1] / 'web/assets'
FILES = [
    ('stars_0_0v0_21.cat', '0e8b8bb5d177c5caad433569140597e9', 112),
    ('stars_1_0v0_16.cat', '3a7aac6aa540911418ca2c3358e4b489', 352),
    ('stars_2_0v0_17.cat', '23d59734215dcbc539d9bf13eb4ed7f8', 1312),
]


class Star(NamedTuple):
    gaia: int
    hip: int
    ra: float
    dec: float
    mag: int
    bv: int
    parallax: int
    error: int
    spectrum: int

    @property
    def key(self):
        return f'HIP {self.hip}' if self.hip else f'Gaia {self.gaia}'

    @property
    def colour(self):
        return self.bv / 1000 if -500 <= self.bv <= 3500 else None


def records(source, level):
    name, checksum, start = FILES[level]
    data = (source / name).read_bytes()
    if hashlib.md5(data).hexdigest() != checksum:
        raise ValueError('Unexpected catalogue: ' + name)
    for g, x, y, z, bv, mag, p, err, sp, hip in struct.iter_unpack('<Qiii12xhhHH2xH1x3s', data[start:]):
        if not (x or y or z) or not (mag <= 6000 if level == 0 else 6000 < mag <= 9000):
            continue
        ra = math.degrees(math.atan2(y, x)) % 360
        dec = math.degrees(math.atan2(z, math.hypot(x, y)))
        yield Star(g, int.from_bytes(hip, 'little') >> 5, ra, dec, mag, bv, p, err, sp)


def bright(source):
    # Keep catalog.py's ordering and its brightest component for shared HIP IDs.
    rows = sorted(records(source, 0), key=lambda s: s.mag)
    return list(reversed({s.key: s for s in reversed(rows)}.values()))


def tiles(source):
    groups = [[] for _ in range(36 * 18)]
    for level in (1, 2):
        for s in records(source, level):
            ra, dec = s.ra / 10, (s.dec + 90) / 10
            col, row = min(35, int(ra)), min(17, int(dec))
            groups[row * 36 + col].append((s.mag, round((ra-col)*65535), round((dec-row)*65535), s))
    return [sorted(group) for group in groups]
