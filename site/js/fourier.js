// Fourier maths: ideal waveforms, closed-form Fourier series and curve sampling.
// Owner: WS-math (T2). Contract: docs/implementation-plan.md §3.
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
 * The ideal (original) waveform at time `t` seconds (PD-8, D-19, D-21).
 * - Square: `offset + A` on [0, T/2), `offset - A` on [T/2, T), repeating.
 * - Triangle: `offset - A` at t = 0, rising linearly to `offset + A` at T/2, back to `offset - A` at T.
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
