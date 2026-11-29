// Explorer state: settings, defaults, ranges, shape switching and Clear.
// Owner: WS-state (T3). Contract: docs/implementation-plan.md §3.
// Pure module: no DOM access, importable from Node.

/** @typedef {'square' | 'triangle'} Shape */

/**
 * @typedef {object} ExplorerState
 * @property {Shape} shape
 * @property {number} amplitude  peak value A, 0 to 10 (D-04, D-14)
 * @property {number} offset     DC offset, -2 to +2 (D-05, D-22)
 * @property {number} frequency  Hz, 1 to 10 (D-18); period T = 1 / frequency
 * @property {number} harmonics  N, whole number 1 to 20 (D-08)
 */

/**
 * @typedef {object} Store
 * @property {() => ExplorerState} get
 *   Returns a snapshot (a fresh plain object). Mutating it does not change the store.
 * @property {(shape: Shape) => void} setShape
 *   Switching to a *different* shape resets every setting to DEFAULTS, with the new shape (D-24).
 *   Choosing the current shape again does nothing. An unknown shape is ignored.
 * @property {(key: 'amplitude' | 'offset' | 'frequency' | 'harmonics', value: number | string) => void} set
 *   Sets one numeric setting. Strings (e.g. `input.value`) are converted with Number().
 *   The value is clamped to RANGES[key], snapped to the nearest step from `min`, and rounded
 *   to the step's decimals so no float noise remains (e.g. 0.30000000000000004 → 0.3).
 *   Non-finite values (NaN, '') and unknown keys are ignored. `shape` is not settable here.
 * @property {() => void} clear
 *   Returns to DEFAULTS (square) from any state (D-28).
 * @property {(fn: (state: ExplorerState) => void) => () => void} subscribe
 *   Registers `fn`, called with the new snapshot after every change that actually alters the
 *   state (not called on subscribe, not called for a no-op). Returns an unsubscribe function.
 */

/**
 * Opening state, and the state after a shape switch or Clear (D-23, D-28).
 * Frozen: never mutate it.
 * @type {Readonly<ExplorerState>}
 */
export const DEFAULTS = Object.freeze({
  shape: 'square',
  amplitude: 1,
  offset: 0,
  frequency: 1,
  harmonics: 7,
});

/**
 * Slider ranges. index.html uses exactly these for each range input's min/max/step.
 * Frozen (deeply): never mutate it.
 */
export const RANGES = Object.freeze({
  amplitude: Object.freeze({ min: 0, max: 10, step: 0.1 }), // D-14
  offset: Object.freeze({ min: -2, max: 2, step: 0.1 }), // D-22
  frequency: Object.freeze({ min: 1, max: 10, step: 0.1 }), // D-18
  harmonics: Object.freeze({ min: 1, max: 20, step: 1 }), // D-08
});

/**
 * Creates the explorer store.
 * Keys missing from `initial` are taken from DEFAULTS; numeric values are clamped and snapped
 * like `set()`. The store keeps its own copy of the state.
 * @param {Partial<ExplorerState>} [initial=DEFAULTS]
 * @returns {Store}
 */
export function createStore(initial = DEFAULTS) {
  throw new Error('not implemented');
}
