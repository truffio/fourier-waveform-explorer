// Controls: DOM inputs → store, and state → DOM (inputs, value outputs, readout).
// Owner: WS-shell (T5). Contract: docs/implementation-plan.md §3 (DOM contract ids).
// Importable from Node (no DOM access at module load); the functions need a DOM.

/** @typedef {import('./state.js').Store} Store */
/** @typedef {import('./state.js').ExplorerState} ExplorerState */

/** Ids of the four range inputs; each has a matching `<output id="<key>-value">`. */
export const SLIDER_KEYS = Object.freeze(['amplitude', 'offset', 'frequency', 'harmonics']);

/**
 * Wires the page's controls to the store. Writes only to the store, never to the DOM
 * (the DOM is updated by `syncControls`, called from app.js's render).
 * - `#shape-square` / `#shape-triangle` (`change`) → `store.setShape(value)`
 * - each range input (`input` event, so updates are live while dragging, D-07)
 *   → `store.set(key, input.value)`
 * - `#clear` (`click`) → `store.clear()`, with no confirmation (D-28)
 * @param {Store} store
 * @param {Document | Element} [root=document]  where to look up the contract ids (`querySelector('#id')`)
 * @returns {() => void}  removes every listener it added
 */
export function bindControls(store, root = document) {
  throw new Error('not implemented');
}

/**
 * Makes the DOM show `state`. Idempotent; safe to call on every render.
 * - checks the radio for `state.shape` (exactly one is checked)
 * - sets each range input's value to `String(state[key])`
 * - outputs: amplitude and offset `formatOne(v)`, frequency `formatOne(v) + ' Hz'`, harmonics `String(n)`
 *   (e.g. "1.0", "0.0", "1.0 Hz", "7" at the defaults)
 * - `#readout` text: `readoutText(state)`
 * @param {ExplorerState} state
 * @param {Document | Element} [root=document]
 * @returns {void}
 */
export function syncControls(state, root = document) {
  throw new Error('not implemented');
}
