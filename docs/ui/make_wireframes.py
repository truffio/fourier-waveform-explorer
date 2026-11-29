"""Generate the low-fidelity wireframes in docs/ui/wireframes and the gallery docs/ui/index.html.

Run: python docs/ui/make_wireframes.py
The curves and the equation coefficients are real: A = 1, offset 0, f = 1 Hz, N = 7.
Increment 2 adds the trapezoid (D-37, D-38) and the equation panel (D-36).
"""
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "wireframes")
os.makedirs(OUT, exist_ok=True)

FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
MONO = "ui-monospace, 'Cascadia Mono', Consolas, monospace"
ACCENT = "#d9480f"  # annotations only
INK, MID, LIGHT, FILL, PAPER = "#222", "#777", "#bbb", "#eee", "#fff"
SHAPES = ["Triangle", "Square", "Trapezoid"]
EDGE = 1 / 8  # trapezoid edge length as a fraction of T (D-38)


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def text(x, y, s, size=14, weight="normal", fill=INK, anchor="start", font=FONT):
    return (f'<text x="{x}" y="{y}" font-family="{font}" font-size="{size}" '
            f'font-weight="{weight}" fill="{fill}" text-anchor="{anchor}">{esc(s)}</text>')


def rect(x, y, w, h, fill=PAPER, stroke=LIGHT, rx=6, dash=None, sw=1, opacity=None):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    o = f' fill-opacity="{opacity}"' if opacity is not None else ""
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}"{o} stroke="{stroke}" stroke-width="{sw}"{d}/>'


def line(x1, y1, x2, y2, stroke=LIGHT, sw=1, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" stroke-width="{sw}"{d}/>'


def callout(x, y, n):
    return (f'<circle cx="{x}" cy="{y}" r="11" fill="{ACCENT}"/>'
            + text(x, y + 4.5, str(n), 12, "bold", "#fff", "middle"))


# --- waveforms (A = 1, offset 0, f = 1) ---------------------------------------------------------

def original(shape, t):
    p = t % 1.0
    if shape == "Square":
        return 1.0 if p < 0.5 else -1.0
    if shape == "Triangle":
        return -1 + 4 * p if p < 0.5 else 3 - 4 * p
    h = EDGE / 2  # trapezoid
    if p < h:
        return p / h
    if p <= 0.5 - h:
        return 1.0
    if p < 0.5 + h:
        return (0.5 - p) / h
    if p <= 1 - h:
        return -1.0
    return (p - 1) / h


def coeff(shape, k):
    """Coefficient of harmonic k (odd only; even ones are zero for all three shapes)."""
    if shape == "Square":
        return 4 / (math.pi * k)
    if shape == "Triangle":
        return -8 / (math.pi ** 2 * k * k)  # cosine terms
    x = k * math.pi * EDGE
    return 4 / (math.pi * k) * math.sin(x) / x


def series(shape, t, N):
    fn = math.cos if shape == "Triangle" else math.sin
    return sum(coeff(shape, k) * fn(2 * math.pi * k * t) for k in range(1, N + 1, 2))


def original_points(shape, X, Y):
    if shape == "Square":
        pts = []
        for c in range(3):
            for a, b in [(c, c + 0.5), (c + 0.5, c + 1)]:
                v = original(shape, (a + b) / 2)
                pts += [(X(a), Y(v)), (X(b), Y(v))]
        return pts
    n = 1200
    return [(X(3 * i / n), Y(original(shape, 3 * i / n))) for i in range(n + 1)]


# --- equation text (D-36) -----------------------------------------------------------------------

def equation_lines(shape, N=7):
    fn = "cos" if shape == "Triangle" else "sin"
    if shape == "Square":
        general = "x(t) = c + (4A/π) · Σ sin(2π·k·f·t) / k"
    elif shape == "Triangle":
        general = "x(t) = c − (8A/π²) · Σ cos(2π·k·f·t) / k²"
    else:
        general = "x(t) = c + (4A/π) · Σ [sin(kπ/8) / (kπ/8)] · sin(2π·k·f·t) / k"
    terms = []
    for k in range(1, N + 1, 2):
        a = coeff(shape, k)
        sign = "−" if a < 0 else "+"
        terms.append(f"{sign} {abs(a):.2f}·{fn}(2π·{k:.1f}·t)")
    return general, "k = 1, 3, 5 … ≤ N  (odd harmonics only)", "x(t) = 0.0", terms


def equation_panel(x, y, w, h, shape, compact, n_callout=None):
    g = [rect(x, y, w, h, PAPER, MID, 8, opacity=0.96, sw=1.5)]
    fs = 12 if compact else 15
    lh = 18 if compact else 24
    general, note, head, terms = equation_lines(shape)
    yy = y + (22 if compact else 30)
    g.append(text(x + 14, yy, f"Fourier series: {shape.lower()} wave, N = 7", fs, "bold"))
    yy += lh + 2
    if compact and len(general) > 40:  # wrap long formulas on phones
        head_part, tail_part = general.split(" · Σ ", 1)
        g.append(text(x + 14, yy, head_part + " ·", fs, font=MONO))
        yy += lh
        g.append(text(x + 22, yy, "Σ " + tail_part, fs, font=MONO))
    else:
        g.append(text(x + 14, yy, general, fs, font=MONO))
    yy += lh
    g.append(text(x + 14, yy, note, fs - 1, fill=MID))
    yy += lh + 4
    g.append(line(x + 14, yy - lh + 6, x + w - 14, yy - lh + 6, FILL))
    g.append(text(x + 14, yy, "With the current values (A 1.0, offset 0.0, f 1.0 Hz):", fs - 1, fill=MID))
    yy += lh
    per = 1 if compact else 4
    rows = [terms[i:i + per] for i in range(0, len(terms), per)]
    g.append(text(x + 14, yy, head + " " + " ".join(rows[0]), fs, font=MONO))
    for r in rows[1:]:
        yy += lh
        g.append(text(x + 14 + (8 if compact else 60), yy, " ".join(r), fs, font=MONO))
    if n_callout:
        g.append(callout(x + w - 18, y + 18, n_callout))
    return "\n".join(g)


# --- plot card ----------------------------------------------------------------------------------

def graph(x, y, w, h, shape="Square", compact=False, callouts=True, eq=False):
    g = [rect(x, y, w, h)]
    pad_l, pad_r = (46, 14) if compact else (64, 24)
    pad_t, pad_b = (40, 52) if compact else (56, 70)
    px, py, pw, ph = x + pad_l, y + pad_t, w - pad_l - pad_r, h - pad_t - pad_b
    ymin, ymax = -1.5, 1.5
    X = lambda t: px + t / 3.0 * pw
    Y = lambda v: py + (ymax - v) / (ymax - ymin) * ph
    fs = 11 if compact else 13
    g.append(rect(px, py, pw, ph, PAPER, LIGHT, 0))
    g.append(line(px, Y(0), px + pw, Y(0), MID, 1))
    g.append(text(px - 6, Y(0) + 4, "0", fs, fill=MID, anchor="end"))
    for q in range(13):
        t = q * 0.25
        major = q % 4 == 0
        g.append(line(X(t), py, X(t), py + ph, "#ddd" if not major else LIGHT, 1, None if major else "2 4"))
        g.append(line(X(t), py + ph, X(t), py + ph + (8 if major else 5), MID, 1))
        if major:
            g.append(text(X(t), py + ph + 22, f"{int(t)} s", fs, anchor="middle"))
    for q, lab in [(1, "T/4"), (2, "T/2"), (3, "3T/4"), (4, "T")]:
        g.append(text(X(q * 0.25), py + ph + (36 if compact else 40), lab, fs - 1, fill=MID, anchor="middle"))
    if callouts and not eq:
        g.append(callout(X(0.5), py + ph + (36 if compact else 40) + 16, 3))
    g.append(text(px + pw, py + ph + (48 if compact else 60), "time (s)", fs - 1, fill=MID, anchor="end"))
    for v, lab in [(1, "+A = 1.0"), (-1, "−A = −1.0")]:
        g.append(line(px, Y(v), px + pw, Y(v), MID, 1, "1 3"))
        g.append(text(px - 6, Y(v) + 4, lab if not compact else lab.split(" ")[0], fs - 1, fill=INK, anchor="end"))
    if callouts and not eq:
        g.append(callout(px + 18, Y(1) - 14, 4))
    g.append('<polyline fill="none" stroke="%s" stroke-width="2" points="%s"/>'
             % (INK, " ".join(f"{a:.1f},{b:.1f}" for a, b in original_points(shape, X, Y))))
    n = 900
    pts = [(X(3 * i / n), Y(series(shape, 3 * i / n, 7))) for i in range(n + 1)]
    g.append('<polyline fill="none" stroke="%s" stroke-width="2.5" stroke-dasharray="6 4" points="%s"/>'
             % (MID, " ".join(f"{a:.1f},{b:.1f}" for a, b in pts)))
    if callouts and not eq and shape == "Square":
        g.append(callout(X(1.03), Y(1.22) - 16, 5))
    # equation toggle in the top-right corner of the card (D-36)
    bw, bh = (132, 32) if compact else (168, 36)
    bx, by = x + w - bw - 8, y + 4
    label = "Hide equation" if eq else "Show equation"
    g.append(rect(bx, by, bw, bh, "#ddd" if eq else PAPER, MID, 6))
    g.append(text(bx + bw / 2, by + bh / 2 + 5, label, 12 if compact else 14, "bold", anchor="middle"))
    if callouts:
        g.append(callout(bx - 14, by + bh / 2, 10))
    if eq:
        ex, ew = x + 8, w - 16
        eh = 222 if compact else 230
        g.append(equation_panel(ex, by + bh + 6, ew, eh, shape, compact, 11 if callouts else None))
    return "\n".join(g)


def segmented(x, y, w, h, selected, fs=15):
    g = [rect(x, y, w, h, PAPER, MID, 8)]
    n = len(SHAPES)
    seg = w / n
    for i, lab in enumerate(SHAPES):
        if lab == selected:
            g.append(rect(x + i * seg + 3, y + 3, seg - 6, h - 6, "#ddd", MID, 6))
        g.append(text(x + i * seg + seg / 2, y + h / 2 + 5, lab, fs, "bold" if lab == selected else "normal", anchor="middle"))
        if i:
            g.append(line(x + i * seg, y + 8, x + i * seg, y + h - 8, LIGHT))
    return "\n".join(g)


def slider(x, y, w, label, value, frac, lo, hi, fs=14):
    g = [text(x, y, label, fs, "bold"), text(x + w, y, value, fs, "bold", INK, "end")]
    ty = y + 22
    g.append(f'<rect x="{x}" y="{ty - 3}" width="{w}" height="6" rx="3" fill="{FILL}" stroke="{LIGHT}"/>')
    g.append(f'<rect x="{x}" y="{ty - 3}" width="{w * frac:.1f}" height="6" rx="3" fill="{MID}"/>')
    g.append(f'<circle cx="{x + w * frac:.1f}" cy="{ty}" r="12" fill="{PAPER}" stroke="{INK}" stroke-width="2"/>')
    g.append(text(x, ty + 24, lo, fs - 3, fill=MID))
    g.append(text(x + w, ty + 24, hi, fs - 3, fill=MID, anchor="end"))
    return "\n".join(g)


def button(x, y, w, h, label, fs=15):
    return rect(x, y, w, h, PAPER, MID, 8) + text(x + w / 2, y + h / 2 + 5, label, fs, "bold", INK, "middle")


def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">\n'
            f'<title>{esc(title)}</title>\n<rect width="{w}" height="{h}" fill="#f7f7f7"/>\n{body}\n</svg>\n')


SLIDERS = [
    ("Amplitude", "1.0", 0.1, "0", "10"),
    ("Offset", "0.0", 0.5, "−2", "+2"),
    ("Frequency", "1.0 Hz", 0.0, "1 Hz", "10 Hz"),
]
HARM = ("Harmonics (N)", "7", 6 / 19, "1", "20")


def pc(shape="Square", eq=False):
    W, H = 1440, 900
    b = [rect(0, 0, W, 64, PAPER, LIGHT, 0), text(32, 40, "Fourier Waveform Explorer", 22, "bold")]
    b.append(graph(32, 92, 1016, 780, shape, eq=eq))
    px, pw = 1076, 332
    b.append(rect(px, 92, pw, 780))
    ix, iw = px + 24, pw - 48
    b.append(text(ix, 130, "Waveform", 13, "bold", MID))
    b.append(segmented(ix, 142, iw, 48, shape, 14))
    b.append(callout(px + pw - 2, 166, 1))
    yy = 232
    b.append(line(ix, yy - 14, ix + iw, yy - 14, FILL))
    for i, s in enumerate(SLIDERS):
        b.append(slider(ix, yy + 24 + i * 92, iw, *s))
    b.append(callout(px + pw - 2, yy + 46, 6))
    yy2 = yy + 24 + 3 * 92 + 16
    b.append(line(ix, yy2 - 20, ix + iw, yy2 - 20, FILL))
    b.append(text(ix, yy2, "Fourier series", 13, "bold", MID))
    b.append(slider(ix, yy2 + 34, iw, *HARM))
    b.append(callout(px + pw - 2, yy2 + 56, 7))
    b.append(text(ix, yy2 + 128, "Period T = 1.00 s   ·   DC = 0.0", 13, fill=MID))
    b.append(callout(px + pw - 2, yy2 + 124, 8))
    b.append(button(ix, 796, iw, 48, "Clear"))
    b.append(callout(px + pw - 2, 820, 9))
    return svg(W, H, "\n".join(b), f"Explorer, PC, {shape.lower()}{', equation open' if eq else ''}")


def phone(shape="Square", eq=False):
    W, H = 390, 844
    b = [rect(0, 0, W, 52, PAPER, LIGHT, 0), text(16, 33, "Fourier Waveform Explorer", 17, "bold")]
    b.append(graph(8, 60, W - 16, 330, shape, compact=True, eq=eq))
    b.append(segmented(16, 404, W - 32, 44, shape, 13))
    b.append(callout(W - 12, 426, 1))
    b.append(text(24, 476, "Period T = 1.00 s  ·  DC = 0.0", 13, fill=MID))
    b.append(callout(W - 12, 471, 8))
    y0 = 506
    for i, s in enumerate(SLIDERS + [HARM]):
        b.append(slider(24, y0 + i * 66, W - 48, *s, fs=13))
    b.append(callout(W - 12, y0 + 22, 6))
    b.append(callout(W - 12, y0 + 3 * 66 + 22, 7))
    b.append(button(16, 772, W - 32, 48, "Clear", 14))
    b.append(callout(W - 12, 796, 9))
    return svg(W, H, "\n".join(b), f"Explorer, phone, {shape.lower()}{', equation open' if eq else ''}")


def phone_eq_full():
    """Alternative B for the equation panel: it covers the whole graph card."""
    W, H = 390, 844
    b = [rect(0, 0, W, 52, PAPER, LIGHT, 0), text(16, 33, "Fourier Waveform Explorer", 17, "bold")]
    b.append(rect(8, 60, W - 16, 330))
    b.append(rect(W - 16 - 132, 64, 132, 32, "#ddd", MID, 6))
    b.append(text(W - 16 - 66, 85, "Hide equation", 12, "bold", anchor="middle"))
    b.append(equation_panel(16, 102, W - 32, 280, "Square", True, 11))
    b.append(text(W / 2, 360, "(graph hidden while the equation is open)", 11, fill=MID, anchor="middle"))
    b.append(segmented(16, 404, W - 32, 44, "Square", 13))
    b.append(text(24, 476, "Period T = 1.00 s  ·  DC = 0.0", 13, fill=MID))
    y0 = 506
    for i, s in enumerate(SLIDERS + [HARM]):
        b.append(slider(24, y0 + i * 66, W - 48, *s, fs=13))
    b.append(button(16, 772, W - 32, 48, "Clear", 14))
    return svg(W, H, "\n".join(b), "Explorer, phone, equation open (alternative B: panel covers the whole graph)")


FILES = [
    ("explorer-pc.svg", pc("Square"), "PC: as it opens (square, defaults, N = 7) with the three-way waveform choice and the equation button"),
    ("explorer-pc-trapezoid.svg", pc("Trapezoid"), "PC: trapezoid selected (increment 2)"),
    ("explorer-pc-equation.svg", pc("Square", eq=True), "PC: equation open, panel over the top of the graph, curves still visible below"),
    ("explorer-phone.svg", phone("Square"), "Phone: layout A with the three-way waveform choice and the equation button"),
    ("explorer-phone-trapezoid.svg", phone("Trapezoid"), "Phone: trapezoid selected"),
    ("explorer-phone-equation.svg", phone("Trapezoid", eq=True), "Phone: equation open (trapezoid), one term per line, scrolls inside the panel at high N"),
]

# the rejected MVP layout B stays on disk untouched, for the record
for name, content, _ in FILES:
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as fh:
        fh.write(content)

GALLERY = FILES + [("explorer-phone-alt-b-rejected.svg", None, "Phone: MVP layout B (rejected), kept for the record")]
cards = "\n".join(
    f'<figure><figcaption>{esc(cap)}</figcaption><img src="wireframes/{n}" alt="{esc(cap)}"></figure>'
    for n, _, cap in GALLERY)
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
figure:has(img[src*="pc"]) img {{ width: 960px; }}
figure:has(img[src*="phone"]) img {{ width: 330px; }}
</style></head><body>
<h1>Fourier Waveform Explorer: UI (wireframes, increment 2)</h1>
<p>Low fidelity: greyscale, no branding. Orange numbered circles match the Elements list in
<a href="ui-proposal.md">ui-proposal.md</a>. Curves and coefficients are real: A = 1, offset 0, 1 Hz, N = 7.</p>
<div class="grid">
{cards}
</div></body></html>
""")
print("wrote", len(FILES), "wireframes and index.html")
