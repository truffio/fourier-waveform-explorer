// Controls: DOM inputs → store, and state → DOM (inputs, value outputs, readout).
// Owner: WS-shell (T5, T12). Contract: docs/implementation-plan.md §3 and
// docs/implementation-plan-increment-2.md §3 (DOM contract ids).
// Importable from Node (no DOM access at module load); the functions need a DOM.

import { formatOne, readoutText } from './format.js';
import { RANGES, SHAPES } from './state.js';

/** @typedef {import('./state.js').Store} Store */
/** @typedef {import('./state.js').ExplorerState} ExplorerState */

/** Ids of the four range inputs; each has a matching `<output id="<key>-value">`. */
export const SLIDER_KEYS = Object.freeze(['amplitude', 'offset', 'frequency', 'harmonics']);

/**
 * Wires the page's controls to the store. Writes only to the store, never to the DOM
 * (the DOM is updated by `syncControls`, called from app.js's render).
 * - each `#shape-<name>` radio, one per entry of `SHAPES` (`change`) → `store.setShape(value)`
 * - each range input (`input` event, so updates are live while dragging, D-07)
 *   → `store.set(key, input.value)`
 * - `#clear` (`click`) → `store.clear()`, with no confirmation (D-28)
 * @param {Store} store
 * @param {Document | Element} [root=document]  where to look up the contract ids (`querySelector('#id')`)
 * @returns {() => void}  removes every listener it added
 */
export function bindControls(store, root = document) {
  /** @type {Array<[EventTarget, string, EventListener]>} */
  const bound = [];
  const listen = (el, type, fn) => {
    el.addEventListener(type, fn);
    bound.push([el, type, fn]);
  };

  for (const shape of SHAPES) {
    const radio = /** @type {HTMLInputElement} */ (byId(root, `shape-${shape}`));
    listen(radio, 'change', () => {
      if (radio.checked) store.setShape(/** @type {import('./state.js').Shape} */ (radio.value));
    });
  }
  for (const key of SLIDER_KEYS) {
    const input = /** @type {HTMLInputElement} */ (byId(root, key));
    listen(input, 'input', () => store.set(key, input.value));
  }
  listen(byId(root, 'clear'), 'click', () => store.clear());

  return () => {
    for (const [el, type, fn] of bound) el.removeEventListener(type, fn);
    bound.length = 0;
  };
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
  const shapeRadio = /** @type {HTMLInputElement} */ (byId(root, `shape-${state.shape}`));
  if (!shapeRadio.checked) shapeRadio.checked = true; // unchecks the other radio of the group

  for (const key of SLIDER_KEYS) {
    const input = /** @type {HTMLInputElement} */ (byId(root, key));
    const value = String(state[key]);
    if (input.value !== value) input.value = value;
    // filled part of the track, painted by style.css (--p is a percentage of the range)
    const { min, max } = RANGES[key];
    input.style.setProperty('--p', String(((state[key] - min) / (max - min)) * 100));
    const text = key === 'harmonics' ? String(state[key]) : formatOne(state[key]);
    byId(root, `${key}-value`).textContent = key === 'frequency' ? `${text} Hz` : text;
  }

  const readout = byId(root, 'readout');
  const line = readoutText(state);
  if (readout.textContent !== line) readout.textContent = line;
}

/** @param {Document | Element} root @param {string} id */
function byId(root, id) {
  const el = root.querySelector(`#${id}`);
  if (!el) throw new Error(`Missing element #${id}`);
  return el;
}
