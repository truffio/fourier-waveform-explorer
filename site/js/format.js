// Number formatting and the period / DC readout text.
// Owner: WS-math (T2). Contract: docs/implementation-plan.md §3.
// Pure functions: no DOM access, importable from Node.
//
// Contract decision (T1): negative numbers use the typographic minus sign U+2212 ("−"), not the
// ASCII hyphen, everywhere text is shown to the user (outputs, readout, graph labels). This matches
// the wireframes and the test procedures ("−A = −1.0", "DC = −1.4", "−2.0"). The constant MINUS
// is exported for tests and other modules.
// Negative zero, and values that round to zero, are shown without a sign ("0.0", never "−0.0").

/** The minus sign used in all displayed numbers (U+2212). */
export const MINUS = '−';

/** toFixed with the U+2212 minus; values that round to zero (including -0) carry no sign. */
function fixed(x, digits) {
  const text = x.toFixed(digits);
  if (text.charCodeAt(0) !== 45) return text; // not negative
  return /[1-9]/.test(text) ? MINUS + text.slice(1) : text.slice(1);
}

/**
 * One decimal: 1 → "1.0", -1.4 → "−1.4" (U+2212), 0.05 → "0.1", -0.04 → "0.0".
 * Used for amplitude, offset, frequency (without unit), DC and the amplitude marker labels.
 * @param {number} x
 * @returns {string}
 */
export function formatOne(x) {
  return fixed(x, 1);
}

/**
 * Two decimals, for the period (D-34): 1 → "1.00", 0.25 → "0.25", 1/3 → "0.33", 0.1 → "0.10".
 * @param {number} T  period in seconds (positive)
 * @returns {string}
 */
export function formatPeriod(T) {
  return fixed(T, 2);
}

/**
 * Two decimals with the U+2212 minus, for the equation panel's coefficients (increment 2 plan §3).
 * Values that round to zero carry no sign: never "−0.00".
 * Examples: 4/π → "1.27", 0.0043 → "0.00", -0.8106 → "−0.81", -0.004 → "0.00".
 * @param {number} x
 * @returns {string}
 */
export function formatTwo(x) {
  throw new Error('not implemented'); // T11
}

/**
 * The readout line (D-29, D-34). Depends only on frequency and offset:
 * `Period T = ${formatPeriod(1 / frequency)} s · DC = ${formatOne(offset)}`,
 * with a middle dot U+00B7 between single spaces.
 * Example at the defaults: "Period T = 1.00 s · DC = 0.0"; at 4 Hz, offset −1.4:
 * "Period T = 0.25 s · DC = −1.4".
 * @param {import('./state.js').ExplorerState} state
 * @returns {string}
 */
export function readoutText(state) {
  return `Period T = ${formatPeriod(1 / state.frequency)} s · DC = ${formatOne(state.offset)}`;
}
