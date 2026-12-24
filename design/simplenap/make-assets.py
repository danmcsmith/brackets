"""Makes the web fonts and images from this kit. Needs: pip install pillow fonttools brotli
Run from the repository root: python3 design/simplenap/make-assets.py"""
import re, subprocess, sys
from pathlib import Path
from PIL import Image

kit = Path('design/simplenap/assets')
fonts = Path('src/simplenap/fonts'); fonts.mkdir(parents=True, exist_ok=True)
images = Path('src/simplenap/images'); images.mkdir(parents=True, exist_ok=True)

# Basic Latin and the punctuation the pages use. Other letters typed into the form fall back to the system font.
chars = 'U+0020-007E,U+00A0,U+00B7,U+2013,U+2018,U+2019,U+201C,U+201D,U+2026'
for name, weight in dict(regular=400, medium=500, semibold=600, extrabold=800).items():
    subprocess.run([sys.executable, '-m', 'fontTools.subset', kit / f'fonts/inter_{name}.ttf', f'--unicodes={chars}',
                    '--flavor=woff2', '--layout-features=kern,liga,calt,ccmp,mark', '--no-hinting',
                    f'--output-file={fonts}/inter-{weight}.woff2'], check=True)

# name: (source, widths, how much of the height to keep)
screens = {
    'today': ('01_today', (400, 660, 900), 1),
    'dial-morning': ('dial-01_today', (400, 740, 1080), 1),
    'dial-nap': ('dial-02_nap_running', (400, 740, 1080), 1),
    'dial-evening': ('dial-05_today_evening', (400, 740, 1080), 1),
    'notification': ('notification-card', (622,), 1),
    'trends': ('trends', (400, 676), 1015 / 1352),  # stops above "This week vs typical"
    'training': ('06_sleep_training', (280, 500, 740), 1),
    'session': ('07_session', (280, 500, 740), 1),
}
for name, (source, widths, keep) in screens.items():
    im = Image.open(kit / f'screens/{source}.png')
    if im.mode == 'RGBA' and im.getextrema()[3][0] == 255: im = im.convert('RGB')
    im = im.crop((0, 0, im.width, round(im.height * keep)))
    for w in widths:
        out = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        out.save(images / f'{name}-{w}.webp', quality=86, method=6)
        print(f'{name}-{w}', out.size, (images / f'{name}-{w}.webp').stat().st_size)
# Two layers of stars, which move at different speeds: small ones far away and large ones nearer.
circles = re.findall(r'<circle[^>]*/>', (kit / 'stars.svg').read_text())
near = [c for c in circles if float(re.search(r' r="([\d.]+)"', c)[1]) >= 1.15]
for name, layer in dict(near=near, far=[c for c in circles if c not in near]).items():
    body = ''.join(layer).replace(' fill="#F2F2F2"', '')
    (images / f'stars-{name}.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 900" width="1440" height="900" fill="#F2F2F2">{body}</svg>\n')
    print(f'stars-{name}', len(layer))

Image.open(kit / 'icon/icon_512.png').resize((180, 180), Image.LANCZOS).save('public/simplenap/touch-icon.png', optimize=True)
