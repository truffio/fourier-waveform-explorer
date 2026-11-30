// Fourier maths: ideal waveforms, closed-form Fourier series and curve sampling.
// Owner: WS-math (T2, T11). Contract: docs/implementation-plan.md §3 and
// docs/implementation-plan-increment-2.md §3 (trapezoid, harmonicTerms).
// Pure functions: no DOM access, importable from Node.

/** @typedef {import('./state.js').Shape} Shape */
/** @typedef {import('./state.js').ExplorerState} ExplorerState */

/**
 * Waveform parameters shared by `original` and `series`.
 * @typedef {object} WaveParams
 * @property {number} amplitude  A (peak value)
 * @property {number} offset     DC offset
 * @property {number} frequency  f in Hz; period T = 1 / f
 */

/**
 * Length of each sloped edge of the trapezoid, as a fraction of the period T (D-38):
 * each edge lasts T/8, centred on its zero crossing (±T/16 around t = 0 and t = T/2).
 */
export const TRAPEZOID_EDGE = 1 / 8;

/**
 * The ideal (original) waveform at time `t` seconds (PD-8, D-19, D-21, D-38).
 * - Square: `offset + A` on [0, T/2), `offset - A` on [T/2, T), repeating.
 * - Triangle: `offset - A` at t = 0, rising linearly to `offset + A` at T/2, back to `offset - A` at T.
 * - Trapezoid: `offset ± A` on the flats, with straight edges of length TRAPEZOID_EDGE · T centred on
 *   t = 0 (rising, from `offset − A` at −T/16 to `offset + A` at +T/16) and t = T/2 (falling, from
 *   `offset + A` at 7T/16 to `offset − A` at 9T/16). So it is `offset + A` on [T/16, 7T/16] and
 *   `offset − A` on [9T/16, 15T/16], and crosses `offset` at t = 0 and t = T/2, like the square.
 * Defined for any real `t` (periodic, including negative t). Amplitude 0 gives a flat line at `offset`.
 * @param {Shape} shape
 * @param {number} t  time in seconds
 * @param {WaveParams} p
 * @returns {number}
 */
export function original(shape, t, p) {
  const cycles = t * p.frequency;
  const phase = cycles - Math.floor(cycles); // position within the cycle, in [0, 1)
  if (shape === 'square') {
    return p.offset + (phase < 0.5 ? p.amplitude : -p.amplitude);
  }
  if (shape === 'trapezoid') {
    // Unit trapezoid in [-1, 1]: edges of length TRAPEZOID_EDGE centred on phase 0 and 0.5.
    const half = TRAPEZOID_EDGE / 2;
    const slope = 1 / half;
    let unit;
    if (phase <= half) unit = slope * phase; // second half of the rising edge, 0 -> +1
    else if (phase <= 0.5 - half) unit = 1; // top flat
    else if (phase <= 0.5 + half) unit = 1 - slope * (phase - (0.5 - half)); // falling edge, +1 -> -1
    else if (phase <= 1 - half) unit = -1; // bottom flat
    else unit = -1 + slope * (phase - (1 - half)); // first half of the rising edge, -1 -> 0
    return p.offset + unit * p.amplitude;
  }
  // Triangle: unit ramp 0 -> 1 -> 0 over the cycle, mapped to -A .. +A.
  const ramp = phase < 0.5 ? 2 * phase : 2 * (1 - phase);
  return p.offset + (2 * ramp - 1) * p.amplitude;
}

/**
 * The Fourier series of the ideal waveform, truncated at harmonic index `n`:
 * `offset + Σ_{k=1..n} (term k)`, where only odd k are non-zero.
 * `n` is the harmonic index limit (the harmonics slider value N), not the count of non-zero terms:
 * N = 7 sums k = 1, 3, 5, 7.
 * - Square:   `offset + (4A/π) Σ_{odd k ≤ n} sin(2πkft) / k`
 * - Triangle: `offset − (8A/π²) Σ_{odd k ≤ n} cos(2πkft) / k²`
 * - Trapezoid: `offset + (4A/π) Σ_{odd k ≤ n} [sin(kπ/8) / (kπ/8)] · sin(2πkft) / k`
 *   (the square's coefficients times sinc(kπ/8), from the edge length T/8; D-38)
 * @param {Shape} shape
 * @param {number} t  time in seconds
 * @param {WaveParams} p
 * @param {number} n  whole number ≥ 1
 * @returns {number}
 */
export function series(shape, t, p, n) {
  const w = 2 * Math.PI * p.frequency * t;
  const last = Math.floor(n);
  let sum = 0;
  if (shape === 'square') {
    for (let k = 1; k <= last; k += 2) sum += Math.sin(k * w) / k;
    return p.offset + ((4 * p.amplitude) / Math.PI) * sum;
  }
  if (shape === 'trapezoid') {
    for (let k = 1; k <= last; k += 2) sum += trapezoidWeight(k) * Math.sin(k * w);
    return p.offset + ((4 * p.amplitude) / Math.PI) * sum;
  }
  for (let k = 1; k <= last; k += 2) sum += Math.cos(k * w) / (k * k);
  return p.offset - ((8 * p.amplitude) / (Math.PI * Math.PI)) * sum;
}

/**
 * @typedef {object} Curves
 * @property {Float64Array} t         sample times in seconds, ascending
 * @property {Float64Array} original  `original(state.shape, t[i], state)`
 * @property {Float64Array} approx    `series(state.shape, t[i], state, state.harmonics)`
 */

/**
 * Samples both curves over exactly 3 cycles, [0, 3 / frequency] (D-16), both ends included:
 * `t[i] = i * (3 / frequency) / (count - 1)` for i = 0 .. count - 1. All three arrays have length `count`.
 * @param {ExplorerState} state
 * @param {number} [count=1500]  number of samples, ≥ 2
 * @returns {Curves}
 */
export function sampleCurves(state, count = 1500) {
  const t = new Float64Array(count);
  const orig = new Float64Array(count);
  const approx = new Float64Array(count);
  const span = 3 / state.frequency;
  const last = count - 1;
  for (let i = 0; i < count; i++) {
    const ti = last > 0 ? (i * span) / last : 0;
    t[i] = ti;
    orig[i] = original(state.shape, ti, state);
    approx[i] = series(state.shape, ti, state, state.harmonics);
  }
  return { t, original: orig, approx };
}

/**
 * One non-zero harmonic of the Fourier series: `coefficient · fn(2π · frequency · t)`.
 * @typedef {object} HarmonicTerm
 * @property {number} k            harmonic index (odd, 1 ≤ k ≤ n)
 * @property {number} coefficient  signed amplitude of the term; can be negative
 * @property {'sin' | 'cos'} fn     the function of the term
 * @property {number} frequency    k · p.frequency, in Hz
 */

/**
 * The terms of the truncated Fourier series, the same coefficients `series` sums, so the equation
 * panel can never drift from the graph (increment 2 plan §2, §3).
 * Returns one entry per odd k from 1 to n (n is the harmonic index limit N, as in `series`),
 * in ascending k. For every shape, t, p and n:
 * `series(shape, t, p, n) === p.offset + Σ coefficient · Math[fn](2π · frequency · t)`, to 1e-12.
 * - Square:    coefficient `4A/(πk)`, fn `'sin'`
 * - Triangle:  coefficient `−8A/(π²k²)`, fn `'cos'` (negative for every k when A > 0)
 * - Trapezoid: coefficient `(4A/π) · sinc(kπ/8) / k`, with sinc(x) = sin(x)/x, fn `'sin'`
 *   (for k ≤ 20, negative at k = 9, 11, 13 and 15 when A > 0)
 * `frequency` is `k · p.frequency` (Hz).
 * Example: square, A 1, f 1 Hz, n 7 → k 1, 3, 5, 7 with coefficients 1.2732…, 0.4244…, 0.2546…, 0.1819…
 * @param {Shape} shape
 * @param {WaveParams} p
 * @param {number} n  whole number ≥ 1
 * @returns {HarmonicTerm[]}
 */
export function harmonicTerms(shape, p, n) {
  const A = p.amplitude;
  const last = Math.floor(n);
  const terms = [];
  for (let k = 1; k <= last; k += 2) {
    let coefficient;
    let fn = 'sin';
    if (shape === 'square') {
      coefficient = (4 * A) / (Math.PI * k);
    } else if (shape === 'trapezoid') {
      coefficient = ((4 * A) / Math.PI) * trapezoidWeight(k);
    } else {
      coefficient = (-8 * A) / (Math.PI * Math.PI * k * k);
      fn = 'cos';
    }
    terms.push({ k, coefficient, fn, frequency: k * p.frequency });
  }
  return terms;
}

/** `sinc(kπ·e) / k` for the trapezoid's edge fraction e: the square's 1/k weight times the edge's sinc. */
function trapezoidWeight(k) {
  const x = k * Math.PI * TRAPEZOID_EDGE;
  return Math.sin(x) / x / k;
}
