// Graph renderer: pure layout helpers plus one Canvas drawing function.
// Owner: WS-plot (T4). Contract: docs/implementation-plan.md §3.
// The helpers are pure and importable from Node; only drawGraph touches the DOM.

/** @typedef {import('./state.js').ExplorerState} ExplorerState */
/** @typedef {import('./fourier.js').Curves} Curves */

/**
 * @typedef {object} TimeTick
 * @property {number} t              time in seconds, k·T/4
 * @property {boolean} major         true at cycle boundaries (k = 0, 4, 8, 12)
 * @property {string} [secondsLabel] on major ticks only, e.g. "0 s", "1 s", "0.4 s"
 * @property {'T/4' | 'T/2' | '3T/4' | 'T'} [quarterLabel]  on k = 1, 2, 3, 4 only (first cycle)
 */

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
  throw new Error('not implemented');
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
  throw new Error('not implemented');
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
  throw new Error('not implemented');
}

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
  throw new Error('not implemented');
}
