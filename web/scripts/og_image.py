"""Draw the 1200x630 link-preview image (web/og-image.png) in the app's own style.

Run on macOS (uses the system Georgia and Arial fonts) with Pillow installed:
    python web/scripts/og_image.py
The output is committed, so CI and the site build do not need Pillow or these fonts.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
FONTS = Path('/System/Library/Fonts/Supplemental')
W, H = 1200, 630
INK, GREEN, PAPER, MUTED, LINE, GOLD = '#182c27', '#174b3e', '#f7f5ee', '#475b52', '#bfc7bb', '#f0c87b'

def font(name, size): return ImageFont.truetype(str(FONTS / name), size)

def spaced(draw, xy, text, fnt, fill, spacing, anchor_right=False):
    """Draw letter-spaced text (like the site's eyebrows); optionally right-aligned at x."""
    widths = [draw.textlength(c, font=fnt) for c in text]
    total = sum(widths) + spacing * (len(text) - 1)
    x, y = xy
    if anchor_right: x -= total
    for c, w in zip(text, widths):
        draw.text((x, y), c, font=fnt, fill=fill)
        x += w + spacing

def main(out=ROOT / 'web/og-image.png'):
    img = Image.new('RGB', (W, H), PAPER)
    d = ImageDraw.Draw(img)
    # Edition band, as at the top of the site.
    d.rectangle([0, 0, W, 54], fill=GREEN)
    small = font('Arial Bold.ttf', 17)
    spaced(d, (60, 18), 'ÉIRE · PEOPLE & PLACE', small, 'white', 3)
    spaced(d, (W - 60, 18), 'OFFICIAL CSO CENSUS DATA', small, 'white', 3, anchor_right=True)
    # Wordmark and double rule.
    d.text((60, 92), 'Irish Towns', font=font('Georgia Bold.ttf', 62), fill=INK)
    spaced(d, (64, 172), 'THE CENSUS EXPLORER', font('Arial.ttf', 17), INK, 6)
    d.rectangle([60, 214, W - 60, 216], fill=INK)
    d.rectangle([60, 221, W - 60, 222], fill=INK)
    # Headline and standfirst.
    d.text((56, 262), 'A town, in numbers.', font=font('Georgia.ttf', 92), fill=INK)
    d.text((60, 392), 'Population, people, work and homes for every Irish town,', font=font('Arial.ttf', 30), fill=MUTED)
    d.text((60, 432), 'from official CSO census data.', font=font('Arial.ttf', 30), fill=MUTED)
    # Footer panel: census years and address.
    d.rectangle([0, 520, W, H], fill=GREEN)
    d.text((60, 548), 'Census 2022 · 2016 · 2011', font=font('Georgia.ttf', 40), fill='white')
    d.rectangle([60, 604, 160, 607], fill=GOLD)
    d.text((W - 60, 562), 'seekq.github.io/towns', font=font('Arial Bold.ttf', 26), fill='#dfebdf', anchor='ra')
    img.save(out, optimize=True)
    print(f'Wrote {out} ({out.stat().st_size // 1024} KB)')

if __name__ == '__main__': main()
