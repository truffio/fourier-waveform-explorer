// Explorer state: settings, defaults, ranges, shape switching and Clear.
// Owner: WS-state (T3); increment 2 changes by WS-0 (T10).
// Contract: docs/implementation-plan.md §3 and docs/implementation-plan-increment-2.md §3.
// Pure module: no DOM access, importable from Node.

/** @typedef {'triangle' | 'square' | 'trapezoid'} Shape */

/**
 * Every waveform, in display order (Triangle, Square, Trapezoid; D-40).
 * `createStore` and `setShape` accept exactly these; anything else is ignored.
 * Frozen: never mutate it.
 * @type {ReadonlyArray<Shape>}
 */
export const SHAPES = Object.freeze(['triangle', 'square', 'trapezoid']);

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
  /** @type {ExplorerState} */
  let state = { ...DEFAULTS };
  const subscribers = new Set();

  for (const key of NUMERIC_KEYS) {
    if (initial && key in initial) {
      const value = toNumber(initial[key]);
      if (value !== null) state[key] = normalise(key, value);
    }
  }
  if (initial && isShape(initial.shape)) state.shape = initial.shape;

  function snapshot() {
    return { ...state };
  }

  function notify() {
    // Iterate over a copy so unsubscribing inside a callback is safe.
    for (const fn of [...subscribers]) fn(snapshot());
  }

  /** Applies `next` (a full state) and notifies only if something changed. */
  function commit(next) {
    const changed = NUMERIC_KEYS.some((k) => next[k] !== state[k]) || next.shape !== state.shape;
    if (!changed) return;
    state = next;
    notify();
  }

  return {
    get: snapshot,

    setShape(shape) {
      if (!isShape(shape) || shape === state.shape) return;
      commit({ ...DEFAULTS, shape });
    },

    set(key, value) {
      if (!NUMERIC_KEYS.includes(key)) return;
      const number = toNumber(value);
      if (number === null) return;
      commit({ ...state, [key]: normalise(key, number) });
    },

    clear() {
      commit({ ...DEFAULTS });
    },

    subscribe(fn) {
      subscribers.add(fn);
      return () => {
        subscribers.delete(fn);
      };
    },
  };
}

const NUMERIC_KEYS = Object.freeze(['amplitude', 'offset', 'frequency', 'harmonics']);

/** @param {unknown} shape @returns {shape is Shape} */
function isShape(shape) {
  return SHAPES.includes(/** @type {Shape} */ (shape));
}

/**
 * Converts a number or numeric string to a finite number.
 * Returns null for NaN, Infinity, '' and whitespace-only strings.
 * @param {unknown} value
 * @returns {number | null}
 */
function toNumber(value) {
  if (typeof value === 'string' && value.trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * Clamps to RANGES[key], snaps to the nearest step from min, and removes float noise.
 * @param {keyof typeof RANGES} key
 * @param {number} value
 * @returns {number}
 */
function normalise(key, value) {
  const { min, max, step } = RANGES[key];
  const clamped = Math.min(max, Math.max(min, value));
  const steps = Math.round((clamped - min) / step);
  const decimals = Math.max(0, Math.round(-Math.log10(step)));
  const factor = 10 ** decimals;
  const snapped = Math.round((min + steps * step) * factor) / factor;
  const bounded = Math.min(max, Math.max(min, snapped));
  return bounded + 0; // + 0 turns -0 into 0
}
