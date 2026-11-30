// Equation panel: the Show/Hide equation toggle, the panel's open state, and writing its text.
// Owner: WS-shell (T12). Contract: docs/implementation-plan-increment-2.md §3 (DOM contract ids).
// Importable from Node (no DOM access at module load); the functions need a DOM.
//
// Whether the panel is open is page state, not explorer state: it lives here, not in the store,
// so Clear and switching waveform leave the panel open or closed as it was (#56).

/** @typedef {import('./state.js').Store} Store */
/** @typedef {import('./state.js').ExplorerState} ExplorerState */

/**
 * @typedef {object} EquationPanel
 * @property {() => boolean} isOpen  whether the panel is currently shown
 * @property {(state: ExplorerState) => void} render
 *   Writes `equationContent(state)` into the panel's children. Idempotent; safe on every render.
 *   - `#equation-title`, `#equation-note`, `#equation-values`: their text
 *   - `#equation-general`: the two parts of `general`, as two `<span>` elements
 *   - `#equation-series`: a `<span class="eq-head">` with `head`, then one `<span class="eq-term">`
 *     per entry of `terms`
 * @property {() => void} unbind  removes every listener it added
 */

/**
 * Wires the equation toggle and panel (D-36, D-40).
 * Starts closed: `#equation-toggle` reads "Show equation" with `aria-expanded="false"`, and
 * `#equation-panel` is `hidden`. A click on `#equation-toggle` flips it, updates the button text
 * ("Show equation" / "Hide equation") and `aria-expanded`, shows or hides `#equation-panel`, and
 * when it opens, renders `store.get()` at once.
 * app.js render(): `... drawGraph(...); if (eq.isOpen()) eq.render(state);`
 * @param {Store} store
 * @param {Document | Element} [root=document]  where to look up the contract ids (`querySelector('#id')`)
 * @returns {EquationPanel}
 */
export function bindEquationPanel(store, root = document) {
  throw new Error('not implemented'); // T12
}
