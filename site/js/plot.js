// Graph renderer: pure layout helpers plus one Canvas drawing function.
// Owner: WS-plot (T4). Contract: docs/implementation-plan.md §3.
// The helpers are pure and importable from Node; only drawGraph touches the DOM.
//
// Look (T4 decisions, reviewed by the person in T8):
// - Original waveform: near-black #1a1a1a, solid, 3 px, drawn first (underneath).
// - Fourier approximation: vermillion #d55e00 (Okabe-Ito, colour-blind safe), solid, 2 px, drawn on top,
//   so where the curves coincide the original shows as a dark edge and both stay visible (D-06).
//   A dark neutral and a saturated orange differ in hue and in lightness (works for red-green colour
//   blindness and in greyscale). There is no legend (D-35): the colours alone tell them apart.
// - Text: system UI font stack, 13 px on wide cards (>= 600 CSS px), 12 px on narrow ones, never below
//   11 px (D-32). Axis text #222, secondary text (quarter labels, "time (s)") #595959.
// - Grid: cycle boundaries solid #bdbdbd, quarter ticks dotted #d0d0d0, zero line solid #777,
//   +A / -A lines dotted #777 with their labels left of the plot.

/** @typedef {import('./state.js').ExplorerState} ExplorerState */
/** @typedef {import('./fourier.js').Curves} Curves */

import { MINUS, formatOne as oneDecimal } from './format.js';
import { TRAPEZOID_EDGE } from './fourier.js';

/**
 * @typedef {object} TimeTick
 * @property {number} t              time in seconds, k·T/4
 * @property {boolean} major         true at cycle boundaries (k = 0, 4, 8, 12)
 * @property {string} [secondsLabel] on major ticks only, e.g. "0 s", "1 s", "0.4 s"
 * @property {'T/4' | 'T/2' | '3T/4' | 'T'} [quarterLabel]  on k = 1, 2, 3, 4 only (first cycle)
 */

const QUARTER_LABELS = ['T/4', 'T/2', '3T/4', 'T'];

/**
 * Time-axis ticks (D-17, D-27, PD-7): 13 ticks at t = k·T/4 for k = 0 .. 12 (T = 1 / frequency),
 * spanning exactly 3 cycles. Ascending by t.
 * - Major ticks at k = 0, 4, 8, 12 carry `secondsLabel`.
 * - k = 1..4 carry `quarterLabel` "T/4", "T/2", "3T/4", "T" (so k = 4 has both labels).
 *
 * Contract decision (T1): `secondsLabel` is k·T rounded to two decimals with trailing zeros (and a
 * trailing point) removed, then " s": 1 Hz → "0 s", "1 s", "2 s", "3 s"; 2.5 Hz → "0 s", "0.4 s",
 * "0.8 s", "1.2 s"; 10 Hz → "0 s", "0.1 s", "0.2 s", "0.3 s".
 * @param {number} frequency  Hz
 * @returns {TimeTick[]}
 */
export function timeTicks(frequency) {
  const T = 1 / frequency;
  const ticks = [];
  for (let k = 0; k <= 12; k++) {
    const t = (k * T) / 4;
    /** @type {TimeTick} */
    const tick = { t, major: k % 4 === 0 };
    if (tick.major) tick.secondsLabel = `${Number(t.toFixed(2))} s`;
    if (k >= 1 && k <= 4) tick.quarterLabel = /** @type {TimeTick['quarterLabel']} */ (QUARTER_LABELS[k - 1]);
    ticks.push(tick);
  }
  return ticks;
}

/**
 * @typedef {object} AmplitudeMarker
 * @property {number} v      value on the vertical axis
 * @property {string} label  text drawn next to the marker line
 */

/**
 * The two amplitude markers (D-17). They follow the offset; their labels show the amplitude itself:
 * `[{ v: offset + A, label: '+A = ' + formatOne(A) }, { v: offset − A, label: '−A = ' + formatOne(−A) }]`.
 * The "−" in "−A" and in negative numbers is U+2212 (see format.js). A = 0 gives "+A = 0.0", "−A = 0.0".
 * Example (A 2.5, offset −1.5): `[{ v: 1, label: '+A = 2.5' }, { v: -4, label: '−A = −2.5' }]`.
 * @param {ExplorerState} state
 * @returns {[AmplitudeMarker, AmplitudeMarker]}  upper marker first
 */
export function amplitudeMarkers(state) {
  const { amplitude: A, offset } = state;
  return [
    { v: offset + A, label: `+A = ${oneDecimal(A)}` },
    { v: offset - A, label: `${MINUS}A = ${oneDecimal(-A)}` },
  ];
}

/**
 * Vertical range of the graph (PD-5, PD-6): covers every sample of both curves (including the
 * Gibbs overshoot) and both amplitude markers, plus a 5 % margin of the span on each side.
 * Always returns max > min: if the span is zero (amplitude 0), the span is taken as 2
 * (data value ± 1) before the margin is added.
 * @param {Curves} curves
 * @param {ExplorerState} state
 * @returns {{ min: number, max: number }}
 */
export function valueRange(curves, state) {
  let lo = Infinity;
  let hi = -Infinity;
  const take = (v) => {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  };
  for (const arr of [curves.original, curves.approx]) {
    for (let i = 0; i < arr.length; i++) take(arr[i]);
  }
  for (const m of amplitudeMarkers(state)) take(m.v);
  if (!(hi >= lo)) {
    // no finite data at all: fall back to the markers' centre
    lo = hi = state.offset;
  }
  if (hi - lo === 0) {
    lo -= 1;
    hi += 1;
  }
  const margin = 0.05 * (hi - lo);
  return { min: lo - margin, max: hi + margin };
}

// ---------------------------------------------------------------------------------------------
// Drawing

const COLOR_ORIGINAL = '#1a1a1a';
const COLOR_APPROX = '#d55e00';
const COLOR_TEXT = '#222222';
const COLOR_TEXT_SECONDARY = '#595959';
const COLOR_AXIS = '#777777';
const COLOR_BORDER = '#bdbdbd';
const COLOR_GRID_MINOR = '#d0d0d0';
const FONT_FAMILY = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const MIN_FONT_PX = 11; // D-32
const WIDE_CARD_PX = 600;

/**
 * Draws the whole graph: axes, time ticks and labels, amplitude markers and both curves, the original
 * and the approximation in two distinct colours (D-06), no legend (D-35). Text at least 11 CSS px (D-32).
 *
 * Sizing: the canvas's CSS box is set by style.css; drawGraph reads `canvas.clientWidth/clientHeight`
 * and `window.devicePixelRatio`, and sets `canvas.width/height` to the CSS size × DPR so it is sharp on
 * high-DPI screens. Call it again after a resize.
 *
 * Data attributes written on the canvas after every draw (read by e2e tests):
 * - `data-renders`: previous count + 1 (starts at "1" on the first draw)
 * - `data-last-render` (`dataset.lastRender`): `String(performance.now())` at the end of the draw
 * - Contract addition (T1): `data-shape`, `data-amplitude`, `data-offset`, `data-frequency`,
 *   `data-harmonics`: `String(state[key])` of the state that was drawn, so tests can check what the
 *   canvas shows (e.g. `data-shape="triangle"`, `data-harmonics="12"`, `data-amplitude="4.2"`).
 * @param {HTMLCanvasElement} canvas
 * @param {ExplorerState} state
 * @param {Curves} curves  from `sampleCurves(state)`
 * @returns {void}
 */
export function drawGraph(canvas, state, curves) {
  const cssW = Math.max(1, canvas.clientWidth || canvas.width || 1);
  const cssH = Math.max(1, canvas.clientHeight || canvas.height || 1);
  const dpr = window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
  const pxW = Math.max(1, Math.round(cssW * dpr));
  const pxH = Math.max(1, Math.round(cssH * dpr));
  if (canvas.width !== pxW) canvas.width = pxW;
  if (canvas.height !== pxH) canvas.height = pxH;

  const ctx = canvas.getContext('2d');
  if (ctx) paint(ctx, cssW, cssH, dpr, state, curves);

  canvas.dataset.renders = String((Number(canvas.dataset.renders) || 0) + 1);
  canvas.dataset.shape = String(state.shape);
  canvas.dataset.amplitude = String(state.amplitude);
  canvas.dataset.offset = String(state.offset);
  canvas.dataset.frequency = String(state.frequency);
  canvas.dataset.harmonics = String(state.harmonics);
  canvas.dataset.lastRender = String(performance.now());
}

/**
 * The corner points of the original waveform over the 3 drawn cycles [0, 3T], in order; the curve is the
 * polyline through them (D-16, D-38).
 * - Triangle: the extremes at multiples of T/2 (offset − A at t = 0, offset + A at T/2, ...).
 * - Square: two points per half cycle, so each jump is a vertical line at a multiple of T/2.
 * - Trapezoid: the ends of each edge (±T/16 around each zero crossing) plus the two clipped end points,
 *   where the curve sits mid-edge at the offset: (0, offset) and (3T, offset).
 * @param {ExplorerState} state
 * @returns {{ t: number, v: number }[]}
 */
export function originalVertices(state) {
  const T = 1 / state.frequency;
  const { amplitude: A, offset } = state;
  const lo = offset - A;
  const hi = offset + A;
  const pts = [];
  if (state.shape === 'triangle') {
    for (let m = 0; m <= 6; m++) pts.push({ t: (m * T) / 2, v: m % 2 === 0 ? lo : hi });
  } else if (state.shape === 'trapezoid') {
    const half = TRAPEZOID_EDGE / 2;
    pts.push({ t: 0, v: offset });
    for (let c = 0; c < 3; c++) {
      pts.push({ t: (c + half) * T, v: hi });
      pts.push({ t: (c + 0.5 - half) * T, v: hi });
      pts.push({ t: (c + 0.5 + half) * T, v: lo });
      pts.push({ t: (c + 1 - half) * T, v: lo });
    }
    pts.push({ t: 3 * T, v: offset });
  } else {
    for (let m = 0; m < 6; m++) {
      const v = m % 2 === 0 ? hi : lo;
      pts.push({ t: (m * T) / 2, v }, { t: ((m + 1) * T) / 2, v });
    }
  }
  return pts;
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w  CSS width
 * @param {number} h  CSS height
 * @param {number} dpr
 * @param {ExplorerState} state
 * @param {Curves} curves
 */
function paint(ctx, w, h, dpr, state, curves) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const fs = Math.max(MIN_FONT_PX, w >= WIDE_CARD_PX ? 13 : 12);
  const font = `${fs}px ${FONT_FAMILY}`;
  const ticks = timeTicks(state.frequency);
  const markers = amplitudeMarkers(state);
  const { min, max } = valueRange(curves, state);

  // Layout (CSS px): left margin fits the widest value label, bottom fits three text rows.
  ctx.font = font;
  const labelW = Math.max(...markers.map((m) => ctx.measureText(m.label).width), ctx.measureText('0').width);
  const left = Math.ceil(labelW) + 6 + 6;
  const right = 22; // half of the widest end label ("0.3 s", "3 s") plus a little room
  const top = Math.ceil(fs / 2) + 6;
  const rowGap = 4;
  const bottom = 8 + 2 * fs + rowGap + 8;
  const plotW = Math.max(10, w - left - right);
  const plotH = Math.max(10, h - top - bottom);
  const x0 = left;
  const y0 = top;
  const x1 = left + plotW;
  const y1 = top + plotH;

  // Quarter labels sit one tick apart: shrink them (never below 11 px) until neighbours have a gap.
  const quarterSpacing = plotW / 12;
  let qfs = fs;
  const quarterFits = (size) => {
    ctx.font = `${size}px ${FONT_FAMILY}`;
    const widths = QUARTER_LABELS.map((q) => ctx.measureText(q).width);
    return widths.every((wd, i) => i === 0 || (widths[i - 1] + wd) / 2 + 4 <= quarterSpacing);
  };
  while (qfs > MIN_FONT_PX && !quarterFits(qfs)) qfs -= 1;
  ctx.font = font;

  const tMax = ticks[ticks.length - 1].t;
  const xOf = (t) => x0 + (t / tMax) * plotW;
  const yOf = (v) => y0 + ((max - v) / (max - min)) * plotH;

  /** Aligns a line centre to the device-pixel grid so thin lines stay crisp at any DPR. */
  const snap = (v, lwCss = 1) => {
    const lw = Math.max(1, Math.round(lwCss * dpr));
    const half = (lw % 2) / 2;
    return (Math.round(v * dpr - half) + half) / dpr;
  };
  const hline = (y, xa, xb) => {
    const ys = snap(y);
    ctx.beginPath();
    ctx.moveTo(xa, ys);
    ctx.lineTo(xb, ys);
    ctx.stroke();
  };
  const vline = (x, ya, yb) => {
    const xs = snap(x);
    ctx.beginPath();
    ctx.moveTo(xs, ya);
    ctx.lineTo(xs, yb);
    ctx.stroke();
  };

  ctx.lineWidth = 1;
  ctx.lineCap = 'butt';

  // Plot frame
  ctx.strokeStyle = COLOR_BORDER;
  ctx.setLineDash([]);
  ctx.strokeRect(snap(x0), snap(y0), snap(x1) - snap(x0), snap(y1) - snap(y0));

  // Time grid and ticks: quarter ticks dotted, cycle boundaries solid; ticks reach below the frame.
  ctx.font = font;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'center';
  const secondsTop = y1 + 8 + 1;
  const quarterTop = secondsTop + fs + rowGap;
  for (const tick of ticks) {
    const x = xOf(tick.t);
    ctx.strokeStyle = tick.major ? COLOR_BORDER : COLOR_GRID_MINOR;
    ctx.setLineDash(tick.major ? [] : [2, 4]);
    vline(x, y0, y1);
    ctx.setLineDash([]);
    ctx.strokeStyle = COLOR_AXIS;
    vline(x, y1, y1 + (tick.major ? 8 : 5));
    if (tick.secondsLabel) {
      ctx.fillStyle = COLOR_TEXT;
      ctx.fillText(tick.secondsLabel, x, secondsTop);
    }
    if (tick.quarterLabel) {
      ctx.font = `${qfs}px ${FONT_FAMILY}`;
      ctx.fillStyle = COLOR_TEXT_SECONDARY;
      ctx.fillText(tick.quarterLabel, x, quarterTop);
      ctx.font = font;
    }
  }
  ctx.fillStyle = COLOR_TEXT_SECONDARY;
  ctx.textAlign = 'right';
  ctx.fillText('time (s)', x1, quarterTop);

  // Zero line and amplitude markers (+A / -A dotted), labels right-aligned left of the plot.
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const labelX = x0 - 6;
  const lineH = fs + 2;
  const hasZero = min <= 0 && max >= 0;
  if (hasZero) {
    ctx.strokeStyle = COLOR_AXIS;
    ctx.setLineDash([]);
    hline(yOf(0), x0, x1);
  }
  ctx.strokeStyle = COLOR_AXIS;
  ctx.setLineDash([1, 3]);
  for (const m of markers) hline(yOf(m.v), x0, x1);
  ctx.setLineDash([]);

  // Label positions: keep the two marker labels apart when the lines are close (small amplitude).
  let yUp = yOf(markers[0].v);
  let yLo = yOf(markers[1].v);
  if (yLo - yUp < lineH) {
    const mid = (yUp + yLo) / 2;
    yUp = mid - lineH / 2;
    yLo = mid + lineH / 2;
  }
  ctx.fillStyle = COLOR_TEXT;
  ctx.fillText(markers[0].label, labelX, yUp);
  ctx.fillText(markers[1].label, labelX, yLo);
  if (hasZero) {
    const yz = yOf(0);
    if (Math.abs(yz - yUp) >= lineH && Math.abs(yz - yLo) >= lineH) {
      ctx.fillStyle = COLOR_TEXT_SECONDARY;
      ctx.fillText('0', labelX, yz);
    }
  }

  // Original waveform: exact corner points per shape (see originalVertices), so the square wave's
  // jumps are vertical and the trapezoid's edges are straight.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  ctx.strokeStyle = COLOR_ORIGINAL;
  ctx.lineWidth = 3;
  ctx.beginPath();
  originalVertices(state).forEach((pt, i) => {
    if (i === 0) ctx.moveTo(xOf(pt.t), yOf(pt.v));
    else ctx.lineTo(xOf(pt.t), yOf(pt.v));
  });
  ctx.stroke();

  // Fourier approximation on top.
  const ts = curves.t;
  const ys = curves.approx;
  ctx.strokeStyle = COLOR_APPROX;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < ts.length; i++) {
    const x = xOf(ts[i]);
    const y = yOf(ys[i]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}
