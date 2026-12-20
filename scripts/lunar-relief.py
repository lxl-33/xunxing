"""Build a near-side radial displacement grid from NASA SVS 4720 LOLA data.

python3 scripts/lunar-relief.py /path/to/ldem_16_uint.tif
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image

raw = np.asarray(Image.open(sys.argv[1]))
assert raw.shape == (2880, 5760) and raw.dtype == np.uint16
# Half-metre samples, offset 10 km. Average 2x2 samples before quantizing
# to 50 metres per step. The front hemisphere spans -90 to +90 degrees.
meters = (raw[:, 1440:4320].astype(np.float32) - 20000) * 0.5
grid = meters.reshape(1440, 2, 1440, 2).mean(axis=(1, 3))
encoded = np.clip(np.rint(grid / 50) + 128, 0, 255).astype('uint8')
encoded.tofile(Path(__file__).resolve().parents[1] / 'web/assets/sky/lunar-relief.bin')
