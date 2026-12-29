#!/usr/bin/env python3
"""Makes clot's themes from bloodcn's: its shadcn/ui colors become the tokens in registry/themes/.

    scripts/port_themes.py BLOODCN_FOLDER
"""
import math, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parent.parent
source = (pathlib.Path(sys.argv[1]) / "shadcn/themes.blood").read_text()
base = (root / "registry/themes/neutral.css").read_text()
# shadcn's own neutral is called `shadcn` here, because `neutral` is Topcoat's.
NAMES = {"NEUTRAL": "shadcn", "STONE": "stone", "ZINC": "zinc", "MAUVE": "mauve", "OLIVE": "olive", "MIST": "mist", "TAUPE": "taupe", "BLOOD": "blood"}
TOKENS = re.findall(r"^  --((?!shadow|font|color)[a-z-]+): ", base.split(":root {")[1].split("}")[0], re.M)

def oklch(r, g, b, a):
    """Linear sRGB to CSS `oklch()`, the notation the Neutral theme uses."""
    l, m, s = (math.cbrt(x) for x in (0.4122214708*r + 0.5363325363*g + 0.0514459929*b, 0.2119034982*r + 0.6806995451*g + 0.1073969566*b, 0.0883024619*r + 0.2817188376*g + 0.6299787005*b))
    L, A, B = 0.2104542553*l + 0.7936177850*m - 0.0040720468*s, 1.9779984951*l - 2.4285922050*m + 0.4505937099*s, 0.0259040371*l + 0.7827717662*m - 0.8086757660*s
    c = math.hypot(A, B); gray = c < 0.0005
    n = lambda x, d: f"{x:.{d}f}".rstrip("0").rstrip(".") or "0"
    return f"oklch({n(L, 3)} {'0' if gray else n(c, 3)} {'0' if gray else n(math.degrees(math.atan2(B, A)) % 360, 1)}{'' if a >= 1 else f' / {n(a * 100, 1)}%'})"

def light(c): return 0.2126*c[0] + 0.7152*c[1] + 0.0722*c[2]
def contrast(a, b): hi, lo = sorted((light(a), light(b)), reverse=True); return (hi + 0.05) / (lo + 0.05)

def palette(name, mode):
    body = re.search(rf"const {name}_{mode}: Theme = Theme \{{(.*?)\n\}}", source, re.S)[1]
    colors = {k.replace("_", "-"): tuple(float(x) for x in v) for k, *v in re.findall(r"(\w+): ui\.Color \{ r: ([\d.]+), g: ([\d.]+), b: ([\d.]+), a: ([\d.]+) \}", body)}
    # shadcn has no token for text on `destructive`: take white or near black, whichever reads better.
    colors["destructive-foreground"] = max([(1, 1, 1, 1), (0.003, 0.003, 0.003, 1)], key=lambda c: contrast(c, colors["destructive"]))
    return colors, body

for name, file in NAMES.items():
    css = base
    for mode, block in (("LIGHT", ":root {"), ("DARK", ".dark {")):
        colors, body = palette(name, mode)
        head, rest = css.split(block, 1); inside, tail = rest.split("\n}", 1)
        for t in TOKENS: inside, n = re.subn(rf"(?m)^  --{t}: .*;$", f"  --{t}: {oklch(*colors[t])};", inside); assert n == 1, (name, t, n)
        css = head + block + inside + "\n}" + tail
    title = file.capitalize() if file != "shadcn" else "Neutral"
    css, n = re.subn(r"^/\* .*?\n\n", f"/* {title}, from {'bloodcn' if file == 'blood' else 'shadcn/ui, by way of bloodcn'}.\n   MIT License. Copyright (c) 2023 shadcn. Copyright (c) 2026 dazacode and bloodcn contributors.\n\n", css, count=1); assert n == 1
    if "mono: true" in body:
        # This theme speaks in monospace and has tighter corners.
        css = css.replace('--font-sans: "Geist", sans-serif;', "--font-sans: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  --radius-md: 2px;\n  --radius-lg: 4px;\n  --radius-xl: 8px;")
        css = css.replace("   The Geist font is not bundled here; add it to the page yourself. */", "   All text is monospace. Change `--font-sans` below for another font. */")
    (root / f"registry/themes/{file}.css").write_text(css)
print(len(NAMES), "themes:", ", ".join(NAMES.values()))
