"""Generate the low-fidelity wireframes in docs/ui/wireframes and the gallery docs/ui/index.html.

Run: python docs/ui/make_wireframes.py
The curves are real: a square wave (A = 1, offset 0, f = 1 Hz) and its Fourier series with N = 7.
"""
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "wireframes")
os.makedirs(OUT, exist_ok=True)

FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
ACCENT = "#d9480f"  # annotations only
INK, MID, LIGHT, FILL, PAPER = "#222", "#777", "#bbb", "#eee", "#fff"


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def text(x, y, s, size=14, weight="normal", fill=INK, anchor="start"):
    return (f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" '
            f'font-weight="{weight}" fill="{fill}" text-anchor="{anchor}">{esc(s)}</text>')


def rect(x, y, w, h, fill=PAPER, stroke=LIGHT, rx=6, dash=None, sw=1):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>'


def line(x1, y1, x2, y2, stroke=LIGHT, sw=1, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" stroke-width="{sw}"{d}/>'


def callout(x, y, n):
    return (f'<circle cx="{x}" cy="{y}" r="11" fill="{ACCENT}"/>'
            + text(x, y + 4.5, str(n), 12, "bold", "#fff", "middle"))


def square(t, A=1.0, off=0.0, f=1.0):
    ph = (t * f) % 1.0
    return off + (A if ph < 0.5 else -A)


def square_series(t, N, A=1.0, off=0.0, f=1.0):
    s = sum(math.sin(2 * math.pi * n * f * t) / n for n in range(1, N + 1, 2))
    return off + 4 * A / math.pi * s


def graph(x, y, w, h, active, compact=False, callouts=True):
    """Plot card: legend, curves, quarter-cycle markers, amplitude markers."""
    g = [rect(x, y, w, h)]
    pad_l, pad_r = (46, 14) if compact else (64, 24)
    pad_t, pad_b = (40, 52) if compact else (56, 70)
    px, py, pw, ph = x + pad_l, y + pad_t, w - pad_l - pad_r, h - pad_t - pad_b
    ymin, ymax = -1.5, 1.5
    X = lambda t: px + t / 3.0 * pw
    Y = lambda v: py + (ymax - v) / (ymax - ymin) * ph
    fs = 11 if compact else 13
    # legend
    if False:  # no legend (D-35)
        lx = x + 16
        g.append(line(lx, y + 22, lx + 26, y + 22, INK, 2))
        g.append(text(lx + 32, y + 26, "Original (colour 1)", fs))
        lx2 = lx + (150 if compact else 190)
        g.append(line(lx2, y + 22, lx2 + 26, y + 22, MID, 2.5, "6 4"))
        g.append(text(lx2 + 32, y + 26, "Fourier, N = 7 (colour 2)", fs))
        if callouts:
            g.append(callout(x + w - 22, y + 22, 2))
    # frame and zero line
    g.append(rect(px, py, pw, ph, PAPER, LIGHT, 0))
    g.append(line(px, Y(0), px + pw, Y(0), MID, 1))
    g.append(text(px - 6, Y(0) + 4, "0", fs, fill=MID, anchor="end"))
    # quarter-cycle markers across 3 cycles
    for q in range(13):
        t = q * 0.25
        major = q % 4 == 0
        g.append(line(X(t), py, X(t), py + ph, "#ddd" if not major else LIGHT, 1, None if major else "2 4"))
        g.append(line(X(t), py + ph, X(t), py + ph + (8 if major else 5), MID, 1))
        if major:
            g.append(text(X(t), py + ph + 22, f"{int(t)} s", fs, anchor="middle"))
    if active:
        for q, lab in [(1, "T/4"), (2, "T/2"), (3, "3T/4"), (4, "T")]:
            g.append(text(X(q * 0.25), py + ph + (36 if compact else 40), lab, fs - 1, fill=MID, anchor="middle"))
        if callouts:
            g.append(callout(X(0.5), py + ph + (36 if compact else 40) + 16, 3))
    g.append(text(px + pw, py + ph + (48 if compact else 60), "time (s)", fs - 1, fill=MID, anchor="end"))
    if not active:
        g.append(text(px + pw / 2, py + ph / 2 - 10, "No waveform selected", 15 if compact else 18, "bold", MID, "middle"))
        g.append(text(px + pw / 2, py + ph / 2 + 14, "Choose Triangle or Square to start", fs, fill=MID, anchor="middle"))
        return "\n".join(g)
    # amplitude markers
    for v, lab in [(1, "+A = 1.0"), (-1, "−A = −1.0")]:
        g.append(line(px, Y(v), px + pw, Y(v), MID, 1, "1 3"))
        g.append(text(px - 6, Y(v) + 4, lab if not compact else lab.split(" ")[0], fs - 1, fill=INK, anchor="end"))
    if callouts:
        g.append(callout(px + 18, Y(1) - 14, 4))
    # original square wave (exact jumps)
    pts = []
    for c in range(3):
        for a, b in [(c, c + 0.5), (c + 0.5, c + 1)]:
            v = square((a + b) / 2)
            pts += [(X(a), Y(v)), (X(b), Y(v))]
    g.append('<polyline fill="none" stroke="%s" stroke-width="2" points="%s"/>'
             % (INK, " ".join(f"{a:.1f},{b:.1f}" for a, b in pts)))
    # Fourier approximation
    n = 900
    pts = [(X(3 * i / n), Y(square_series(3 * i / n, 7))) for i in range(n + 1)]
    g.append('<polyline fill="none" stroke="%s" stroke-width="2.5" stroke-dasharray="6 4" points="%s"/>'
             % (MID, " ".join(f"{a:.1f},{b:.1f}" for a, b in pts)))
    if callouts:
        g.append(callout(X(1.03), Y(1.22) - 16, 5))
    return "\n".join(g)


def segmented(x, y, w, h, selected, fs=15):
    g = [rect(x, y, w, h, PAPER, MID, 8)]
    half = w / 2
    for i, lab in enumerate(["Triangle", "Square"]):
        if lab == selected:
            g.append(rect(x + i * half + 3, y + 3, half - 6, h - 6, "#ddd", MID, 6))
        g.append(text(x + i * half + half / 2, y + h / 2 + 5, lab, fs, "bold" if lab == selected else "normal", anchor="middle"))
    g.append(line(x + half, y + 8, x + half, y + h - 8, LIGHT))
    return "\n".join(g)


def slider(x, y, w, label, value, frac, lo, hi, enabled=True, fs=14):
    col = INK if enabled else LIGHT
    g = [text(x, y, label, fs, "bold", col)]
    g.append(text(x + w, y, value if enabled else "–", fs, "bold", col, "end"))
    ty = y + 22
    g.append(f'<rect x="{x}" y="{ty - 3}" width="{w}" height="6" rx="3" fill="{FILL}" stroke="{LIGHT}"/>')
    if enabled:
        g.append(f'<rect x="{x}" y="{ty - 3}" width="{w * frac:.1f}" height="6" rx="3" fill="{MID}"/>')
        g.append(f'<circle cx="{x + w * frac:.1f}" cy="{ty}" r="12" fill="{PAPER}" stroke="{INK}" stroke-width="2"/>')
    g.append(text(x, ty + 24, lo, fs - 3, fill=MID if enabled else LIGHT))
    g.append(text(x + w, ty + 24, hi, fs - 3, fill=MID if enabled else LIGHT, anchor="end"))
    return "\n".join(g)


def button(x, y, w, h, label, enabled=True, fs=15):
    return rect(x, y, w, h, PAPER, MID if enabled else LIGHT, 8) + text(
        x + w / 2, y + h / 2 + 5, label, fs, "bold", INK if enabled else LIGHT, "middle")


def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">\n'
            f'<title>{esc(title)}</title>\n<rect width="{w}" height="{h}" fill="#f7f7f7"/>\n{body}\n</svg>\n')


SLIDERS = [  # label, value, fraction, lo, hi
    ("Amplitude", "1.0", 0.1, "0", "10"),
    ("Offset", "0.0", 0.5, "−2", "+2"),
    ("Frequency", "1.0 Hz", 0.0, "1 Hz", "10 Hz"),
]
HARM = ("Harmonics (N)", "7", 6 / 19, "1", "20")


def pc(active):
    W, H = 1440, 900
    b = [rect(0, 0, W, 64, PAPER, LIGHT, 0), text(32, 40, "Fourier Waveform Explorer", 22, "bold")]
    b.append(graph(32, 92, 1016, 780, active))
    px, pw = 1076, 332
    b.append(rect(px, 92, pw, 780))
    ix, iw = px + 24, pw - 48
    b.append(text(ix, 130, "Waveform", 13, "bold", MID))
    b.append(segmented(ix, 142, iw, 48, "Square" if active else None))
    b.append(callout(px + pw - 2, 166, 1))
    yy = 232
    b.append(line(ix, yy - 14, ix + iw, yy - 14, FILL))
    for i, s in enumerate(SLIDERS):
        b.append(slider(ix, yy + 24 + i * 92, iw, *s, enabled=active))
    b.append(callout(px + pw - 2, yy + 46, 6))
    yy2 = yy + 24 + 3 * 92 + 16
    b.append(line(ix, yy2 - 20, ix + iw, yy2 - 20, FILL))
    b.append(text(ix, yy2, "Fourier series", 13, "bold", MID))
    b.append(slider(ix, yy2 + 34, iw, *HARM, enabled=active))
    b.append(callout(px + pw - 2, yy2 + 56, 7))
    if active:
        b.append(text(ix, yy2 + 128, "Period T = 1.00 s   ·   DC = 0.0", 13, fill=MID))
        b.append(callout(px + pw - 2, yy2 + 124, 8))
    b.append(button(ix, 796, iw, 48, "Clear", active))
    b.append(callout(px + pw - 2, 820, 9))
    st = "active" if active else "empty"
    return svg(W, H, "\n".join(b), f"Explorer, PC, {st}")


def phone_header(b, W):
    b.append(rect(0, 0, W, 52, PAPER, LIGHT, 0))
    b.append(text(16, 33, "Fourier Waveform Explorer", 17, "bold"))


def phone_a(active):
    W, H = 390, 844
    b = []
    phone_header(b, W)
    b.append(graph(8, 60, W - 16, 330, active, compact=True))
    b.append(segmented(16, 404, W - 32, 44, "Square" if active else None, 14))
    b.append(callout(W - 12, 426, 1))
    b.append(text(24, 476, "Period T = 1.00 s  ·  DC = 0.0", 13, fill=MID))
    b.append(callout(W - 12, 471, 8))
    y0 = 506
    for i, s in enumerate(SLIDERS + [HARM]):
        b.append(slider(24, y0 + i * 66, W - 48, *s, enabled=active, fs=13))
    b.append(callout(W - 12, y0 + 22, 6))
    b.append(callout(W - 12, y0 + 3 * 66 + 22, 7))
    b.append(button(16, 772, W - 32, 48, "Clear", active, 14))
    b.append(callout(W - 12, 796, 9))
    st = "active" if active else "empty"
    return svg(W, H, "\n".join(b), f"Explorer, phone, {st} (alternative A: all controls visible)")


def phone_b():
    W, H = 390, 844
    b = []
    phone_header(b, W)
    b.append(graph(8, 60, W - 16, 460, True, compact=True))
    b.append(segmented(16, 534, W - 32, 44, "Square", 14))
    b.append(callout(W - 12, 556, 1))
    b.append(slider(24, 606, W - 48, *HARM, fs=13))
    b.append(callout(W - 12, 628, 7))
    b.append(rect(16, 680, W - 32, 56, PAPER, MID, 8))
    b.append(text(32, 703, "Waveform settings", 14, "bold"))
    b.append(text(32, 723, "A 1.0 · offset 0.0 · 1.0 Hz", 12, fill=MID))
    b.append(text(W - 32, 713, "▾", 18, anchor="end"))
    b.append(callout(W - 12, 708, 6))
    b.append(button(16, 772, W - 32, 48, "Clear", True, 14))
    b.append(callout(W - 12, 796, 9))
    return svg(W, H, "\n".join(b), "Explorer, phone, active (alternative B: bigger graph, settings folded)")


FILES = [
    ("explorer-pc.svg", pc(True), "PC: as it opens (square wave, default settings, N = 7)"),
    ("explorer-phone.svg", phone_a(True), "Phone: layout A (agreed), all controls visible below the graph"),
    ("explorer-phone-alt-b-rejected.svg", phone_b(), "Phone: layout B (rejected), kept for the record"),
]

for name, content, _ in FILES:
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as fh:
        fh.write(content)

cards = "\n".join(
    f'<figure><figcaption>{esc(cap)}</figcaption><img src="wireframes/{n}" alt="{esc(cap)}"></figure>'
    for n, _, cap in FILES)
with open(os.path.join(HERE, "index.html"), "w", encoding="utf-8") as fh:
    fh.write(f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Fourier Waveform Explorer: wireframes</title>
<style>
body {{ font-family: {FONT}; margin: 24px; background: #fafafa; color: #222; }}
h1 {{ font-size: 22px; }} p {{ max-width: 70ch; }}
.grid {{ display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start; }}
figure {{ margin: 0; background: #fff; border: 1px solid #ddd; border-radius: 8px; padding: 12px; }}
figcaption {{ font-weight: 600; margin-bottom: 8px; max-width: 720px; }}
img {{ display: block; max-width: 100%; height: auto; }}
figure:has(img[src*="pc-"]) img {{ width: 960px; }}
figure:has(img[src*="phone"]) img {{ width: 330px; }}
</style></head><body>
<h1>Fourier Waveform Explorer: UI first cut (wireframes)</h1>
<p>Low fidelity: greyscale, no branding. Orange numbered circles match the Elements list in
<a href="ui-proposal.md">ui-proposal.md</a>. Curves are real: square wave, A = 1, offset 0, 1 Hz, N = 7.</p>
<div class="grid">
{cards}
</div></body></html>
""")
print("wrote", len(FILES), "wireframes and index.html")
