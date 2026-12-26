"""Check bundled text against the offline web fonts. Requires fonttools and brotli."""
from pathlib import Path
import json
from fontTools.ttLib import TTFont

web = Path(__file__).resolve().parents[1] / 'web'
assets = web / 'assets'

def strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, (dict, list)):
        for element in value.values() if isinstance(value, dict) else value:
            yield from strings(element)

def characters():
    chars = set()
    for file in [*assets.rglob('*.json'), *assets.rglob('*.css'), *web.joinpath('src').glob('*.ts'),
                 assets / 'index.html', assets / 'xunxing.config.toml']:
        text = file.read_text(encoding='utf-8')
        if file.suffix == '.json':
            text = ''.join(strings(json.loads(text)))
        chars.update(ord(c) for c in text if c.isprintable())
    return chars

def coverage(name):
    with TTFont(assets / 'fonts' / (name + '.woff2')) as font:
        return set(font.getBestCmap())

if __name__ == '__main__':
    required = characters()
    fallback = coverage('symbols') | coverage('noto-cjk-supplement')
    for family in ('noto-sans-sc', 'noto-serif-sc', 'wenkai'):
        missing = required - coverage(family) - fallback
        if missing:
            raise SystemExit(f"{family} missing: {''.join(map(chr, sorted(missing)))}")
        print(f'{family} + fallback: all {len(required)} characters covered')
