// Equation panel: the Show/Hide equation toggle, the panel's open state, and writing its text.
// Owner: WS-shell (T12). Contract: docs/implementation-plan-increment-2.md §3 (DOM contract ids).
// Importable from Node (no DOM access at module load); the functions need a DOM.
//
// Whether the panel is open is page state, not explorer state: it lives here, not in the store,
// so Clear and switching waveform leave the panel open or closed as it was (#56).

import { equationContent } from './equation.js';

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
  const toggle = byId(root, 'equation-toggle');
  const panel = byId(root, 'equation-panel');
  const title = byId(root, 'equation-title');
  const general = byId(root, 'equation-general');
  const note = byId(root, 'equation-note');
  const values = byId(root, 'equation-values');
  const series = byId(root, 'equation-series');
  const doc = panel.ownerDocument;

  let open = false;
  let lastKey = ''; // the content last written, so identical renders leave the DOM alone

  /** Writes `text` into the `index`-th `<span>` child of `parent`, creating spans as needed. */
  function setPart(parent, index, text) {
    let spans = parent.querySelectorAll(':scope > span');
    while (spans.length <= index) {
      parent.append(doc.createElement('span'));
      spans = parent.querySelectorAll(':scope > span');
    }
    if (spans[index].textContent !== text) spans[index].textContent = text;
  }

  function render(state) {
    const content = equationContent(state);
    const key = JSON.stringify(content);
    if (key === lastKey) return;
    lastKey = key;

    title.textContent = content.title;
    setPart(general, 0, content.general[0]);
    setPart(general, 1, content.general[1]);
    note.textContent = content.note;
    values.textContent = content.values;

    // head, then one span per term, separated by plain spaces so the text reads as one line
    const head = doc.createElement('span');
    head.className = 'eq-head';
    head.textContent = content.head;
    const children = [head];
    for (const term of content.terms) {
      const span = doc.createElement('span');
      span.className = 'eq-term';
      span.textContent = term;
      children.push(doc.createTextNode(' '), span);
    }
    series.replaceChildren(...children);
  }

  function setOpen(next) {
    open = next;
    toggle.textContent = open ? 'Hide equation' : 'Show equation';
    toggle.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
    if (open) render(store.get());
  }

  const onClick = () => setOpen(!open);
  toggle.addEventListener('click', onClick);
  setOpen(false);

  return {
    isOpen: () => open,
    render,
    unbind() {
      toggle.removeEventListener('click', onClick);
    },
  };
}

/** @param {Document | Element} root @param {string} id */
function byId(root, id) {
  const el = root.querySelector(`#${id}`);
  if (!el) throw new Error(`Missing element #${id}`);
  return el;
}
