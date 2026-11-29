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
  throw new Error('not implemented');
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
  throw new Error('not implemented');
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
  throw new Error('not implemented');
}
