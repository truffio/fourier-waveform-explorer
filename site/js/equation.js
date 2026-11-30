// Equation text: the general Fourier series formula and the series written out with the current values.
// Owner: WS-math (T11). Contract: docs/implementation-plan-increment-2.md §3.
// Pure function: no DOM access, importable from Node. The panel's DOM is equation-panel.js.

import { harmonicTerms } from './fourier.js';
import { MINUS, formatOne, formatTwo } from './format.js';

/** @typedef {import('./state.js').ExplorerState} ExplorerState */

/** The general formula per shape, in two parts (plan §3). */
const GENERAL = Object.freeze({
  square: ['x(t) = c + (4A/π) ·', 'Σ sin(2π·k·f·t) / k'],
  triangle: ['x(t) = c − (8A/π²) ·', 'Σ cos(2π·k·f·t) / k²'],
  trapezoid: ['x(t) = c + (4A/π) ·', 'Σ [sin(kπ/8) / (kπ/8)] · sin(2π·k·f·t) / k'],
});

/**
 * The text of the equation panel. Every field is plain text (no HTML); minus signs are U+2212.
 * @typedef {object} EquationContent
 * @property {string} title
 *   `Fourier series: ${shape} wave, N = ${harmonics}`, e.g. 'Fourier series: square wave, N = 7',
 *   'Fourier series: trapezoid wave, N = 7'.
 * @property {[string, string]} general
 *   The general formula for the shape, in two parts (inline on PC, stacked on a phone):
 *   - square:    ['x(t) = c + (4A/π) ·', 'Σ sin(2π·k·f·t) / k']
 *   - triangle:  ['x(t) = c − (8A/π²) ·', 'Σ cos(2π·k·f·t) / k²']
 *   - trapezoid: ['x(t) = c + (4A/π) ·', 'Σ [sin(kπ/8) / (kπ/8)] · sin(2π·k·f·t) / k']
 * @property {string} note
 *   Always 'k = 1, 3, 5 … ≤ N (odd harmonics only)'.
 * @property {string} values
 *   `With the current values (A ${formatOne(amplitude)}, offset ${formatOne(offset)}, f ${formatOne(frequency)} Hz):`,
 *   e.g. 'With the current values (A 1.0, offset 0.0, f 1.0 Hz):'.
 * @property {string} head
 *   `x(t) = ${formatOne(offset)}`, e.g. 'x(t) = 0.0', 'x(t) = −0.7'.
 * @property {string[]} terms
 *   One term per `harmonicTerms(state.shape, state, state.harmonics)` entry, in the same order, so the
 *   count is the number of odd k ≤ N (4 at N = 7, 10 at N = 20). Each term is:
 *   sign ('+' if coefficient ≥ 0 or it rounds to 0.00, else '−' U+2212) + ' ' + formatTwo(|coefficient|)
 *   + '·' + fn + '(2π·' + formatOne(frequency) + '·t)',
 *   e.g. '+ 1.27·sin(2π·1.0·t)', '− 2.03·cos(2π·3.0·t)'. Terms whose coefficient shows as 0.00 are
 *   still listed (they exist in the series), and never as '− 0.00'.
 */

/**
 * Builds the equation panel's text for `state` (increment 2 plan §3, D-36).
 * Example at the defaults (square, A 1, offset 0, f 1 Hz, N 7):
 * {
 *   title:   'Fourier series: square wave, N = 7',
 *   general: ['x(t) = c + (4A/π) ·', 'Σ sin(2π·k·f·t) / k'],
 *   note:    'k = 1, 3, 5 … ≤ N (odd harmonics only)',
 *   values:  'With the current values (A 1.0, offset 0.0, f 1.0 Hz):',
 *   head:    'x(t) = 0.0',
 *   terms:   ['+ 1.27·sin(2π·1.0·t)', '+ 0.42·sin(2π·3.0·t)', '+ 0.25·sin(2π·5.0·t)', '+ 0.18·sin(2π·7.0·t)'],
 * }
 * @param {ExplorerState} state
 * @returns {EquationContent}
 */
export function equationContent(state) {
  const terms = harmonicTerms(state.shape, state, state.harmonics).map((term) => {
    const magnitude = formatTwo(Math.abs(term.coefficient));
    // A coefficient that rounds to 0.00 takes '+', never '− 0.00'.
    const sign = term.coefficient < 0 && magnitude !== '0.00' ? MINUS : '+';
    return `${sign} ${magnitude}·${term.fn}(2π·${formatOne(term.frequency)}·t)`;
  });
  return {
    title: `Fourier series: ${state.shape} wave, N = ${state.harmonics}`,
    general: [...(GENERAL[state.shape] ?? GENERAL.square)],
    note: 'k = 1, 3, 5 … ≤ N (odd harmonics only)',
    values: `With the current values (A ${formatOne(state.amplitude)}, offset ${formatOne(state.offset)}, f ${formatOne(state.frequency)} Hz):`,
    head: `x(t) = ${formatOne(state.offset)}`,
    terms,
  };
}
