# Implementation plan: increment 2 (trapezoid and equation panel)

*2026-11-29. Branch `plan/increment-2`. Merging the plan pull request is the go-ahead for `/implement`.*
*The MVP plan is in `docs/implementation-plan.md`. This plan builds on it and keeps its coordination rules.*

## 1. Inputs and assumptions

- **Features:**
  - #55 Choose a trapezoid wave (epic #1).
  - #56 Show the Fourier series equation on demand (epic #2).
  - Both are in the milestone "Increment 2".
- **Test objectives:** #57 to #69 (`docs/test-objectives.md`). The MVP objectives #11 to #43 are re-run as regression tests.
- **Decisions:** D-36 to D-40. Also still relevant: D-24 (switching resets), D-28 (opens on Square, Clear), D-29/D-34 (decimals), D-31 (100 ms), D-32 (11 px text, 44 px touch).
- **UI:** `docs/ui/ui-proposal.md`, section "Increment 2" (Agreed, D-40). Wireframes:
  - `explorer-pc-trapezoid.svg`
  - `explorer-pc-equation.svg`
  - `explorer-phone-trapezoid.svg`
  - `explorer-phone-equation.svg`
- **Architecture:** option A, unchanged (D-30, D-39). Still plain HTML, CSS and ES modules on a Canvas, with no build step and no runtime dependencies.
- **Existing code:** the deployed MVP in `site/`, with 106 unit tests and 52 end-to-end tests (2 skipped by design). Everything below is a change to that code.
- **Sharpened criteria** (from `/test-objectives`, kept unless the reviewer objects):
  - Trapezoid convergence, at N = 7 with the defaults:
    - largest gap between approximation and original: square 1.00, trapezoid 0.10, triangle 0.05;
    - peak of the approximation: square 1.18, trapezoid 1.02.
  - Coefficients are shown with two decimals; frequencies and the offset with one decimal.

## 2. What changes

```mermaid
flowchart LR
  subgraph site/
    H[index.html<br/>+ trapezoid radio<br/>+ equation button and panel] --> C[controls.js<br/>3 radios]
    C --> S[state.js<br/>Shape + 'trapezoid']
    S --> A[app.js<br/>render loop]
    A --> F[fourier.js<br/>+ trapezoid, + harmonicTerms]
    A --> P[plot.js<br/>+ trapezoid vertices]
    A --> EP[equation-panel.js NEW<br/>toggle, open state, DOM]
    EP --> E[equation.js NEW<br/>formula text, pure]
    E --> F
    E --> R[format.js<br/>+ formatTwo]
  end
```

- **Whether the panel is open:** this is page state, not explorer state. It lives in `equation-panel.js`, not in the store. Because of that, Clear and switching waveform leave the panel as it was (#56).
- **Same terms as the graph:** the series written out in the panel comes from `harmonicTerms`, the same coefficients the graph's `series` uses. A unit test proves the two agree, so the equation can't drift from the curve.

## 3. Contract changes (fixed in wave 0)

**State** (`site/js/state.js`):

```js
// Shape: 'triangle' | 'square' | 'trapezoid'
export const SHAPES = Object.freeze(['triangle', 'square', 'trapezoid']); // display order (D-40)
// createStore / setShape accept 'trapezoid'; DEFAULTS unchanged (square, D-28)
```

**Fourier maths** (`site/js/fourier.js`):

```js
export const TRAPEZOID_EDGE = 1 / 8;   // edge length as a fraction of T (D-38)
// original('trapezoid', t, p): offset ± A on the flats; straight edges centred on t = 0 (rising,
//   from −A at −T/16 to +A at +T/16) and t = T/2 (falling, from +A at 7T/16 to −A at 9T/16).
// series('trapezoid', t, p, n) = offset + (4A/π) Σ_{odd k ≤ n} [sin(kπ/8) / (kπ/8)] · sin(2πkft) / k
export function harmonicTerms(shape, p, n)
  // → [{ k, coefficient, fn: 'sin' | 'cos', frequency }], one entry per odd k from 1 to n, ascending.
  //   series(shape, t, p, n) === p.offset + Σ coefficient · fn(2π · frequency · t), to 1e-12.
  //   square:    4A/(πk), sin    triangle: −8A/(π²k²), cos    trapezoid: (4A/π)·sinc(kπ/8)/k, sin
  //   frequency = k · p.frequency (Hz). Coefficients can be negative (triangle; trapezoid from k = 9).
```

**Formatting** (`site/js/format.js`):

```js
export function formatTwo(x)   // two decimals with the U+2212 minus, no "−0.00": 4/π → "1.27"
```

**Equation text** (`site/js/equation.js`, new, pure, no DOM):

```js
export function equationContent(state) → {
  title:   'Fourier series: square wave, N = 7',
  general: ['x(t) = c + (4A/π) ·', 'Σ sin(2π·k·f·t) / k'],   // two parts: inline on PC, stacked on phone
  note:    'k = 1, 3, 5 … ≤ N (odd harmonics only)',
  values:  'With the current values (A 1.0, offset 0.0, f 1.0 Hz):',
  head:    'x(t) = 0.0',                                    // formatOne(offset)
  terms:   ['+ 1.27·sin(2π·1.0·t)', '+ 0.42·sin(2π·3.0·t)', '+ 0.25·sin(2π·5.0·t)', '+ 0.18·sin(2π·7.0·t)'],
}
// General formulas (text from the agreed wireframes):
//   square    'x(t) = c + (4A/π) ·' 'Σ sin(2π·k·f·t) / k'
//   triangle  'x(t) = c − (8A/π²) ·' 'Σ cos(2π·k·f·t) / k²'
//   trapezoid 'x(t) = c + (4A/π) ·' 'Σ [sin(kπ/8) / (kπ/8)] · sin(2π·k·f·t) / k'
// Each term: sign ('+' or '−', U+2212) + ' ' + formatTwo(|coefficient|) + '·' + fn + '(2π·' + formatOne(frequency) + '·t)'
// One term per harmonicTerms entry, so the term count is the number of odd k ≤ N.
```

**DOM contract additions** (`site/index.html`):

| id | Element | Notes |
|---|---|---|
| `shape-trapezoid` | `<input type="radio" name="shape" value="trapezoid">` | Third option of the switch. The order is Triangle, Square, Trapezoid (D-40). |
| `equation-toggle` | `<button type="button">` inside `#graph-card`, in its top-right corner | Text "Show equation" or "Hide equation". `aria-expanded` and `aria-controls="equation-panel"`. At least 44 × 44 px. |
| `equation-panel` | `<div>` inside `#graph-card` | `hidden` when closed. Overlays the top of the graph: about a third of the graph on PC, most of it on a phone. Scrolls inside itself (`overflow: auto`). |
| `equation-title`, `equation-general`, `equation-note`, `equation-values` | children of the panel | Text from `equationContent`. `#equation-general` holds the two parts as two `<span>` elements. |
| `equation-series` | child of the panel | A `<span class="eq-head">` followed by one `<span class="eq-term">` per term. They flow inline on PC; on a phone there is one per line. |

**Equation panel module** (`site/js/equation-panel.js`, new, owned by WS-shell):

```js
export function bindEquationPanel(store, root = document)
  // → { isOpen(): boolean, render(state): void, unbind(): void }
  // Starts closed. A click on #equation-toggle flips it, updates the text and aria-expanded,
  // shows or hides #equation-panel, and when it opens, renders store.get() at once.
  // render(state) writes equationContent(state) into the panel's children; it is idempotent.
// app.js render(): ... drawGraph(...); if (eq.isOpen()) eq.render(state);
```

## 4. Workstreams and ownership (increment 2)

| Workstream | Owns (only these paths) |
|---|---|
| **WS-0 Contract** (wave 0) | `site/js/state.js`, `tests/unit/state.test.js`, `tests/unit/contract.test.js`, stub exports in `site/js/fourier.js`, `site/js/format.js`, `site/js/equation.js` and `site/js/equation-panel.js`, and the new ids in `site/index.html`. It hands over ownership after merging. |
| **WS-math** | `site/js/fourier.js`, `site/js/format.js`, `site/js/equation.js`, `site/js/plot.js`, plus `tests/unit/fourier.test.js`, `format.test.js`, `equation.test.js` and `plot.test.js` |
| **WS-shell** | `site/index.html`, `site/style.css`, `site/js/controls.js`, `site/js/app.js`, `site/js/equation-panel.js` |
| **WS-e2e** | `tests/e2e/` |
| **Coordinator** | Any path, in wave 2 only |

`plot.js` goes to WS-math this time. The only change there is the trapezoid's exact corner points, which is geometry belonging with the waveform maths.

## 5. Waves

```mermaid
flowchart LR
  T10[T10 Contract<br/>wave 0] --> T11[T11 Maths, equation text, plot<br/>wave 1]
  T10 --> T12[T12 Shell: switch, button, panel<br/>wave 1]
  T10 --> T13[T13 End-to-end tests<br/>wave 1]
  T11 & T12 & T13 --> T14[T14 Integration, regression,<br/>deploy, manual checklist<br/>wave 2]
```

Wave 1 runs three agents in parallel.

## 6. Tasks

Task issues: T10 #71, T11 #72, T12 #73, T13 #74, T14 #75 (labels `task` and `wave: N`, milestone Increment 2). Plan pull request: #70.

| ID | Title | WS | Wave | Depends on | Model | Effort | Features | Test objectives |
|---|---|---|---|---|---|---|---|---|
| T10 | Increment 2 contract and stubs | WS-0 | 0 | none | claude-opus-5-5 | high | #55, #56 | none |
| T11 | Trapezoid maths, harmonic terms, equation text, trapezoid drawing | WS-math | 1 | T10 | claude-sonnet-5-5 | high | #55, #56 | #57, #58, #59, #60, #64, #65 (unit) |
| T12 | Three-way switch, equation button and panel | WS-shell | 1 | T10 | claude-sonnet-5-5 | high | #55, #56 | #62, #63, #69 (built here, checked by T13 and T14) |
| T13 | End-to-end tests for increment 2, and MVP test updates | WS-e2e | 1 | T10 | claude-sonnet-5-5 | medium | #55, #56 | #57, #58, #61, #62, #63, #64, #65, #66, #67, #68, #69, plus MVP regression |
| T14 | Integration, hands-on check, regression, deploy and manual checklist | Coordinator | 2 | T11 to T13 | claude-opus-5-5 | high | #55, #56 | all, plus M7 and M8 |

Why each model and effort:

- **T10, Opus high:** three parallel tasks code against it, and the equation text format must be exact.
- **T11, Sonnet high:** closed forms are given. The care goes into the numerical reference tests and the equation-equals-graph test.
- **T12, Sonnet high:** an overlay panel that scrolls inside itself on phones, a 44 px three-way switch that still fits on a 390 px screen, and the wiring.
- **T13, Sonnet medium:** fully specified by `docs/test-procedures-increment-2.md` and the DOM contract.
- **T14, Opus high:** merging, debugging across modules, and comparing with the wireframes.

Details the wireframes leave open are decided by T12 within D-32 and D-40:
- the panel's exact height on PC (about a third of the graph);
- the button's styling;
- the monospace font.

The person reviews them at T14's hands-on check.

## 7. Coordination rules

The MVP plan's section 7 applies unchanged:
- edit only owned paths;
- contract changes go through the coordinator;
- commit on your own branch `task/T<n>-<slug>`;
- stop every process you start;
- run your tests before reporting;
- report deviations;
- no build step and no runtime dependencies.

Also:

- MVP tests that assume two waveforms or one button must be updated (T13 for end-to-end tests, T10 for unit contract and state tests), never deleted or skipped. These include #24's control count (7 → 9), the radio counts, live.spec's button count, and layout.spec's "no `[hidden]` element", which must now allow the closed `#equation-panel`.

## 8. Test strategy

**Implementation tests:**

| Group | Tool | Task | What it proves |
|---|---|---|---|
| State with three shapes | node:test | T10 | `SHAPES` order. `setShape('trapezoid')` resets to the defaults. Switching away from the trapezoid resets. Clear from the trapezoid returns to Square. Unknown shapes are still ignored. |
| Contract exports | node:test | T10 | The new exports exist with the documented signatures (`SHAPES`, `TRAPEZOID_EDGE`, `harmonicTerms`, `formatTwo`, `equationContent`, `bindEquationPanel`). |
| Trapezoid original | node:test | T11 | Values at t = −T/16, 0, T/16, T/4, 7T/16, T/2, 9T/16 and 3T/4. Amplitude 0 gives a flat line. Offset and frequency act as for the other shapes. The average over a cycle equals the offset. |
| Trapezoid series | node:test | T11 | Coefficients match a numerical integration of the ideal trapezoid to 1e-6. Even harmonics are zero. N = 1 gives one sinusoid. At N = 20 the largest gap is about 0.041·A. |
| Convergence order | node:test | T11 | At N = 7 with the defaults, the largest gap is ordered square > trapezoid > triangle, and the peak is ordered square > trapezoid (#60). |
| Harmonic terms | node:test | T11 | For all three shapes and sample settings, `offset + Σ terms` equals `series` to 1e-12. Terms are odd k only, ascending, with frequency k·f. |
| Equation text | node:test | T11 | The defaults on each shape give the exact strings in §3. Minus signs are U+2212, and nothing shows "−0.00". There are 10 terms at N = 20. Frequencies show one decimal (f = 1.3, k = 19 gives 24.7). The title and values line follow the state. |
| Trapezoid drawing | node:test | T11 | The original curve's corner points for the trapezoid are at the edge ends (±T/16 around each crossing) over 3 cycles. Triangle and square drawing is unchanged. |
| End-to-end | Playwright `desktop` and `phone` | T13 | The automated procedures in `docs/test-procedures-increment-2.md`, plus the whole MVP suite as regression. |

**User-story procedures:** there are 13, in `docs/test-procedures-increment-2.md`.

| Execution (primary level) | Procedures |
|---|---|
| Automated, unit | 3 (#59, #60, #64) |
| Automated, end-to-end | 10 |
| Manual checklist | 2 additional items (M7, M8), giving secondary checks of #60 and #69 |

**Regression:** the MVP's 33 procedures are re-run unchanged, except for the count updates listed in section 7. The manual items M1 and M4 are repeated with the trapezoid.

## 9. Risks and open questions

**Risks:**

- **Phone fit:** a third waveform option and the equation button in the graph card could push the phone layout past 844 px. T12 checks this at 390 × 844; the MVP's 29 px of scrolling at 375 × 667 must not get worse.
- **Panel over the graph:** on a phone the open panel covers most of the graph (agreed, D-40). The sliders stay usable, so the equation can be watched while they move.
- **Small trapezoid coefficients:** some show as 0.00, for example 0.0043 at k = 17. They are still listed, because the term exists in the series; the panel stays truthful to the graph.

**Questions for the reviewer:**

- None blocking. The details T12 decides (section 6) are reviewed at the hands-on check.

## 10. How to run

The commands are unchanged from the MVP plan (section 10): `npm run test:unit`, `npx playwright test`, `npm run serve`.

## 11. Implementation notes (deviations from the plan)

Recorded during `/implement` on 2026-11-30.

- **Contract addition (T11):** `plot.js` exports `originalVertices(state)`, which returns `[{t, v}]`. All three shapes are drawn from these exact corner points. The triangle and square drawings are unchanged, and a test checks this.
- **Equation text (T10/T11):**
  - A coefficient that rounds to 0.00 gets a '+' sign, so the panel never shows "− 0.00".
  - The panel children are `<p>` elements.
  - Terms are separated by plain spaces.
- **Choices left to T12 (§6):**
  - **Panel height:** 33% of the graph card on PC (fixed, so it doesn't jump while N moves). On a phone it spans from 54 px below the top to 36 px above the bottom, about 72%. In short landscape it is 50%.
  - **Button:** 44 px tall and at least 132 px wide. While the panel is open it is filled #ddd.
  - **Text:** formulas in monospace, 13 px on PC and 12 px on a phone.
- **Differences from the wireframes:**
  - The button is 44 px tall instead of 32 to 36 px, to meet D-32. On a phone it covers about 8 px at the top right of the graph.
  - The panel is slightly taller than drawn.
- **Phone fit:** at 390×844 the page doesn't scroll, with the panel open or closed. At 375×667 it scrolls 29 px, the same as the MVP.
- **Test fixes at integration (T14):**
  - `setSettings` in `equation.spec.js` checked the panel title while the panel was closed.
  - `dragSlider`'s fine correction swung between 2.9 and 3.1 on the phone and never settled; it is now damped.
  - TO #69 now scrolls the panel with raw touch events, because `Input.synthesizeScrollGesture` doesn't scroll an overflowing element under mobile emulation.
  - There were no app defects.
- **Performance:** with the panel open on the trapezoid at N = 20 and 10 Hz, and the CPU throttled 4×, an update takes about 17 to 21 ms (median) and 36 ms at worst, against the 100 ms limit (D-31).

