// Entry module, loaded by index.html (`<script type="module" src="js/app.js">`).
// Owner: WS-shell (T5, T12). Wires store → controls and store → render via requestAnimationFrame.
//
// Data flow (plan §2):  controls.js (inputs) → state.js (store) → app.js (render loop)
//                         → fourier.js sampleCurves → plot.js drawGraph; controls.js syncControls.
//
// T1 note: the wiring below is the intended design and works as soon as the wave-1 modules are
// implemented. While they are stubs, init() throws 'not implemented'; the boot block catches it and
// logs it, so loading the page never raises an uncaught error.

import { createStore } from './state.js';
import { sampleCurves } from './fourier.js';
import { drawGraph } from './plot.js';
import { bindControls, syncControls } from './controls.js';
import { bindEquationPanel } from './equation-panel.js';

/**
 * @typedef {object} App
 * @property {import('./state.js').Store} store
 * @property {() => void} requestRender  schedules one render on the next animation frame
 *   (several requests before that frame coalesce into one render)
 * @property {() => void} destroy        removes listeners and cancels a pending frame
 */

/**
 * Starts the explorer on `root`: creates the store at DEFAULTS, binds the controls, renders once,
 * then re-renders on the next animation frame after every store change and every window resize.
 * A render runs `syncControls(state)` then `drawGraph(canvas, state, sampleCurves(state))`.
 * @param {Document} [root=document]
 * @returns {App}
 */
export function init(root = document) {
  const canvas = /** @type {HTMLCanvasElement} */ (root.querySelector('#graph'));
  const store = createStore();
  const unbind = bindControls(store, root);
  const eq = bindEquationPanel(store, root);
  const win = root.defaultView ?? window;

  let frame = 0;
  let drawnWidth = -1; // CSS size of the canvas at the last render, to spot layout-driven resizes
  let drawnHeight = -1;
  function render() {
    frame = 0;
    const state = store.get();
    syncControls(state, root);
    drawGraph(canvas, state, sampleCurves(state));
    if (eq.isOpen()) eq.render(state);
    drawnWidth = canvas.clientWidth;
    drawnHeight = canvas.clientHeight;
  }
  function requestRender() {
    if (!frame) frame = win.requestAnimationFrame(render);
  }

  const unsubscribe = store.subscribe(requestRender);
  win.addEventListener('resize', requestRender);
  win.addEventListener('orientationchange', requestRender);

  // The graph card changes size with the layout (window resize, rotation, browser UI showing or hiding)
  // and the canvas has to be redrawn to match. Only react when the size really differs from what
  // was drawn, so the observer's initial callback does not cause a second render at start-up.
  const card = root.querySelector('#graph-card') ?? canvas;
  const observer =
    typeof win.ResizeObserver === 'function'
      ? new win.ResizeObserver(() => {
          if (canvas.clientWidth !== drawnWidth || canvas.clientHeight !== drawnHeight) requestRender();
        })
      : null;
  observer?.observe(card);

  requestRender();

  return {
    store,
    requestRender,
    destroy() {
      unsubscribe();
      unbind();
      eq.unbind();
      observer?.disconnect();
      win.removeEventListener('resize', requestRender);
      win.removeEventListener('orientationchange', requestRender);
      if (frame) win.cancelAnimationFrame(frame);
      frame = 0;
    },
  };
}

// Boot in the browser only (the module is also imported by Node unit tests, where there is no DOM).
if (typeof document !== 'undefined') {
  try {
    init(document);
  } catch (err) {
    console.error('Fourier Waveform Explorer failed to start:', err);
  }
}
