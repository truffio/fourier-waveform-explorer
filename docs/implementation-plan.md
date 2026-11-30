# Implementation plan: Fourier Waveform Explorer (MVP)

*Increment 2 (trapezoid and equation panel) is planned in `docs/implementation-plan-increment-2.md`.*

*2026-11-29. Branch `plan/mvp`. Merging the plan pull request is the go-ahead for `/implement`.*

## 1. Inputs and assumptions

- **Spec and decisions:** `docs/functional-spec.md`, `docs/decisions.md` (D-01 to D-34).
- **Backlog:** epics #1 and #2, features #3 to #10, test objectives #11 to #43 (`docs/test-objectives.md`).
- **UI:** `docs/ui/ui-proposal.md` (Agreed), wireframes `docs/ui/wireframes/explorer-pc.svg` and `explorer-phone.svg`.
- **Architecture:** option A (D-30). The site is plain HTML, CSS and JavaScript (ES modules) drawing on a Canvas, with closed-form Fourier series, no build step and no runtime dependencies.
- **Testing is light (D-33):** one browser, Chrome (Playwright's Chromium), at desktop size and at phone size with touch emulation. Unit tests use Node's built-in test runner. The aim is to show tests built into the process, not exhaustive coverage.
- **Existing code:** none.
- **Assumptions:**
  - Node 20 or later is available to agents and in CI.
  - The repository stays public, so Pages and Actions are free.

## 2. Architecture recap

```mermaid
flowchart LR
  subgraph site/ [site/ — published as is]
    H[index.html + style.css] --> C[js/controls.js<br/>inputs → state]
    C --> S[js/state.js<br/>settings, defaults, clear]
    S --> A[js/app.js<br/>render loop]
    A --> F[js/fourier.js<br/>closed-form series, sampling]
    A --> P[js/plot.js<br/>Canvas renderer]
    A --> R[js/format.js<br/>readout text]
  end
  T[tests/unit — node:test] -.-> F & S & P & R
  E[tests/e2e — Playwright Chromium] -.-> H
  CI[GitHub Actions: unit + e2e, then upload site/] --> Pages[GitHub Pages]
```

- **Published folder:** `site/` is published as is. GitHub Actions uploads that folder to Pages, with no build step. The workflow is needed because Pages can only serve a repository's root or `/docs` from a branch, and `/docs` holds the project documents.
- **`package.json`:** exists only for the test tools (`@playwright/test`). The site has no dependencies.

## 3. Contract (fixed in wave 0)

All parallel tasks code against this. Changes go through the coordinator. Wave 0 writes it as stub modules with JSDoc comments, plus a skeleton `index.html`.

**State** (`site/js/state.js`)

```js
// shape: 'square' | 'triangle'
export const DEFAULTS = { shape: 'square', amplitude: 1, offset: 0, frequency: 1, harmonics: 7 }; // D-23, D-28
export const RANGES = {
  amplitude: { min: 0, max: 10, step: 0.1 },   // D-14
  offset:    { min: -2, max: 2, step: 0.1 },   // D-22
  frequency: { min: 1, max: 10, step: 0.1 },   // D-18
  harmonics: { min: 1, max: 20, step: 1 },     // D-08
};
export function createStore(initial = DEFAULTS)  // → { get(), setShape(shape), set(key, value), clear(), subscribe(fn) }
// setShape(): switching to a different shape resets every setting to DEFAULTS, with the new shape (D-24)
// set(): clamps to RANGES and snaps to the step
// clear(): returns to DEFAULTS (square) (D-28)
```

**Fourier maths** (`site/js/fourier.js`). These are pure functions. `p = { amplitude, offset, frequency }`.

```js
export function original(shape, t, p)        // ideal wave, PD-8: square +A on [0,T/2); triangle −A at 0, +A at T/2
export function series(shape, t, p, n)       // offset + Σ harmonics 1..n (odd only non-zero)
export function sampleCurves(state, count = 1500)
  // → { t: Float64Array, original: Float64Array, approx: Float64Array } over [0, 3/frequency] (D-16)
```

- Square: `offset + (4A/π) Σ_{odd k ≤ n} sin(2πkft)/k`.
- Triangle: `offset − (8A/π²) Σ_{odd k ≤ n} cos(2πkft)/k²`.

**Formatting** (`site/js/format.js`)

```js
export function formatOne(x)        // one decimal: "1.0", "-1.4"
export function formatPeriod(T)     // two decimals: 0.25 → "0.25", 1/3 → "0.33" (D-34)
export function readoutText(state)  // "Period T = 1.00 s · DC = 0.0" (D-29, D-34)
```

**Plot** (`site/js/plot.js`). Pure helpers, plus one drawing function.

```js
export function timeTicks(frequency)
  // → [{ t, major: bool, secondsLabel?: "1 s", quarterLabel?: "T/4" | "T/2" | "3T/4" | "T" }]
  // ticks every T/4 over 3 cycles; seconds labels at cycle boundaries; quarter labels under cycle 1 only (D-27)
export function amplitudeMarkers(state)   // → [{ v: offset + A, label: "+A = 1.0" }, { v: offset − A, label: "−A = −1.0" }]
export function valueRange(curves, state) // → { min, max }: covers both curves and the markers, plus a 5 % margin (PD-6)
export function drawGraph(canvas, state, curves)
  // draws axes, ticks, markers and both curves (two distinct colours, D-06); sharp on high-DPI screens
  // after each draw: canvas.dataset.renders = (count + 1), canvas.dataset.lastRender = performance.now()
```

**DOM contract** (`site/index.html`). Every control has an `id` that tests and code share.

| id | Element | Notes |
|---|---|---|
| `shape-square`, `shape-triangle` | `<input type="radio" name="shape">` | Styled as a two-way switch. One is always checked. |
| `amplitude`, `offset`, `frequency`, `harmonics` | `<input type="range">` | `min`, `max` and `step` from `RANGES`. |
| `amplitude-value`, `offset-value`, `frequency-value`, `harmonics-value` | `<output>` | One decimal, Hz unit on frequency, whole number for N. |
| `readout` | `<p>` | `readoutText(state)` |
| `graph` | `<canvas>` | Data attributes as above. |
| `clear` | `<button>` | No confirmation (D-15, D-28). |
| `graph-card` | container (`<section>`) | Holds `#graph`. Added in T1 so layout tests can measure the graph area. |
| `panel` | container (`<section>`) | The control panel: switch, sliders, readout and Clear. Added in T1 for layout tests. |

## 4. Workstreams and ownership

| Workstream | Owns (only these paths) |
|---|---|
| **WS-0 Contract** (wave 0 only) | Everything it creates. It hands over ownership after merging. |
| **WS-math**: maths and formatting | `site/js/fourier.js`, `site/js/format.js`, `tests/unit/fourier.test.js`, `tests/unit/format.test.js` |
| **WS-state**: state | `site/js/state.js`, `tests/unit/state.test.js` |
| **WS-plot**: graph renderer | `site/js/plot.js`, `tests/unit/plot.test.js` |
| **WS-shell**: page, layout, controls | `site/index.html`, `site/style.css`, `site/js/controls.js`, `site/js/app.js` |
| **WS-ops**: CI and deploy | `.github/workflows/`, `package.json`, `playwright.config.js` |
| **WS-e2e**: end-to-end tests | `tests/e2e/` |
| **Coordinator**: integration | Any path, in waves 2 and 3 only. |

## 5. Waves

```mermaid
flowchart LR
  T1[T1 Contract & skeleton<br/>wave 0] --> T2[T2 Maths & format]
  T1 --> T3[T3 State]
  T1 --> T4[T4 Graph renderer]
  T1 --> T5[T5 Page, layout, controls]
  T1 --> T6[T6 CI & Pages workflow]
  T1 --> T7[T7 E2E tests]
  T2 & T3 & T4 & T5 & T6 & T7 --> T8[T8 Integration & performance<br/>wave 2]
  T8 --> T9[T9 First deploy & manual checklist<br/>wave 3]
```

- **Wave 0:** 1 task.
- **Wave 1:** 6 tasks, all in parallel.
- **Wave 2:** 1 task.
- **Wave 3:** 1 task.

## 6. Tasks

Each task has its own issue: T1 #45, T2 #46, T3 #47, T4 #48, T5 #49, T6 #50, T7 #51, T8 #52, T9 #53 (labels `task` and `wave: N`).

| ID | Title | WS | Wave | Depends on | Model | Effort | Features | Test objectives |
|---|---|---|---|---|---|---|---|---|
| T1 | Contract and skeleton | WS-0 | 0 | none | claude-opus-5-5 | high | all | none |
| T2 | Fourier maths and number formatting | WS-math | 1 | T1 | claude-sonnet-5-5 | high | #3, #4, #5, #9 | #14, #15, #19, #21, #22, #23, #38 |
| T3 | Explorer state: defaults, switching, Clear | WS-state | 1 | T1 | claude-haiku-5-5 | medium | #3, #4, #5, #7 | #13, #17, #31 (unit level) |
| T4 | Graph renderer | WS-plot | 1 | T1 | claude-sonnet-5-5 | high | #6 | #16, #27, #28, #29 |
| T5 | Page shell, responsive layout and controls | WS-shell | 1 | T1 | claude-sonnet-5-5 | high | #3, #4, #5, #7, #8, #9, #10 | #26, #30, #37, #42 (built here, checked in T9) |
| T6 | CI and GitHub Pages workflow | WS-ops | 1 | T1 | claude-haiku-5-5 | low | #8 | #33 |
| T7 | End-to-end tests (Playwright, Chrome) | WS-e2e | 1 | T1 | claude-sonnet-5-5 | medium | all | 17 objectives (see `docs/test-procedures.md`) |
| T8 | Integration, hands-on check and performance | Coordinator | 2 | T2 to T7 | claude-opus-5-5 | high | all | #18, #25, #36, plus a run of all automated procedures |
| T9 | First deploy and manual checklist | Coordinator | 3 | T8 | claude-sonnet-5-5 | medium | #8 | #26, #30, #33, #37, #42 (manual) |

Why each model and effort:

- **T1, Opus high:** every parallel task depends on the contract, so a mistake here costs the most.
- **T2, Sonnet high:** a core algorithm, but small and fully specified by closed forms. The high effort pays for careful tests against a numerical reference.
- **T3, Haiku medium:** small and mechanical, with every rule spelled out (D-23, D-24, D-28).
- **T4, Sonnet high:** the most code, and visual details: ticks, markers, scaling, high-DPI.
- **T5, Sonnet high:** responsive CSS for two layouts and touch sizes, plus wiring.
- **T6, Haiku low:** a standard workflow with Pages' official actions.
- **T7, Sonnet medium:** well specified by the procedures and the DOM contract.
- **T8, Opus high:** merging, debugging across modules, and judging performance.
- **T9, Sonnet medium:** a scripted deploy, then guiding the manual checks.

Front-end details the wireframes leave open: the two curve colours, the fonts and the exact spacing. T5 and T4 decide them within D-06 and D-32, using two colours that are distinct to people with colour-blindness. The person reviews them at T8's hands-on check.

## 7. Coordination rules (every task inherits these)

1. Edit only the paths your workstream owns. If you need a change elsewhere, report it and don't make it.
2. Treat the contract (section 3) as fixed. Propose changes to the coordinator, and never change it unilaterally.
3. Work on your own branch, `task/T<n>-<slug>`, from `main` after T1 is merged. Commit there only. The coordinator merges.
4. Stop every process you start (dev servers, browsers, test runners) before you finish.
5. Run your own tests before reporting: `npm run test:unit` for unit tests, `npx playwright test` for end-to-end tests.
6. Report deviations from the plan, assumptions you made, and anything left undone.
7. The site must keep working with no build step. No runtime dependencies, no CDN links, no bundler.

## 8. Test strategy

**Implementation tests** (verify the code):

| Group | Tool | Task | What it proves |
|---|---|---|---|
| Fourier correctness | node:test | T2 | For both shapes and several settings, closed-form coefficients match a numerical integration of the ideal wave to 1e-6. N = 1 gives one sinusoid. Even harmonics are zero. The RMS error falls as N rises. The square-wave overshoot is about 9 % of the jump at N = 19. |
| Original waveform | node:test | T2 | PD-8 shapes, amplitude, offset and period, and amplitude 0 giving a flat line. |
| Formatting | node:test | T2 | One decimal. Two-decimal period (0.25 → "0.25", 1/3 → "0.33"). Readout text. |
| State rules | node:test | T3 | Defaults on create. Switching shape resets to defaults. Clear restores the defaults from any state. Clamping and step snapping. Subscribers are notified. |
| Plot helpers | node:test | T4 | 13 ticks over 3 cycles, with quarter labels on cycle 1 only. Markers follow the offset. The value range contains both curves and the overshoot. |
| DOM contract | Playwright | T5 | Every contract `id` exists with the right `min`, `max` and `step` (a smoke test in `tests/e2e/contract.spec.js`, owned by T7, run by T5 locally). |
| End-to-end | Playwright, projects `desktop` (1440 × 900) and `phone` (390 × 844, touch) | T7 | The automated user-story procedures. |

**User-story procedures:** all 33 are in `docs/test-procedures.md`. In line with D-33:

| Execution (primary level) | Procedures |
|---|---|
| Automated, unit | 11 |
| Automated, end-to-end | 17 |
| Manual checklist (about 10 minutes, one person, one phone) | 5 |

Some objectives also get a secondary check at another level: #38 end-to-end, #35 and #26 in the manual checklist.

**CI:** on every push and pull request, the workflow runs unit tests and Playwright end-to-end tests. Only on `main`, and only if those pass, it uploads `site/` to Pages.

## 9. Risks and open questions

**Risks:**

- **Slider feel on real phones:** this is not automated (D-33). The manual checklist covers it on the person's own phone.
- **Canvas text size:** text drawn on a canvas doesn't scale with browser zoom. T4 sizes it from the device pixel ratio to meet D-32's 11 px minimum.
- **Performance timing on CI machines:** shared CI runners are noisy. The 100 ms check (#25) uses a median of 20 slider moves with a generous margin, and it runs only in the `phone` project, with Chrome's CPU throttling at 4×.

**Questions for the reviewer:**

- **Q1, Pages source:** approved. T9 switches the Pages source to GitHub Actions.
- Settled in review: no legend (D-35); period with two decimals (D-34); the test balance is accepted.

## 10. How to run

```sh
npm install                 # test tools only
npx playwright install chromium
npm run serve               # static server on http://localhost:8080 serving site/ (dev convenience only)
npm run test:unit           # node --test tests/unit
npx playwright test         # e2e, desktop + phone projects, starts its own static server
```

You can also open `site/index.html` through any static server. Opening the file directly from disk won't work, because browsers block ES modules on `file://`.

## 11. Implementation notes (deviations from the plan)

Recorded during `/implement` on 2026-11-29.

- **Contract additions:**
  - DOM ids `graph-card` and `panel`.
  - `drawGraph` also sets `data-amplitude`, `data-offset` and `data-frequency`.
  - The timing attribute is `data-last-render`, not `data-lastRender`.
- **Minus sign:** negative numbers on screen use the U+2212 minus sign (`format.js` exports `MINUS`), and −0 always shows as "0.0".
- **Unit test command:** `test:unit` is `node --test tests/unit/*.test.js`, because Node 24 rejects a directory argument.
- **Graph:**
  - The original curve is drawn from exact vertices computed from the state, so the square wave's jumps are perfectly vertical.
  - Colours: original #1a1a1a, approximation #d55e00 (Okabe-Ito vermillion).
- **Layout:**
  - Breakpoint at 699 px wide, or portrait up to 899 px.
  - A compact two-column panel in short landscape.
  - On a 375×667 phone (iPhone SE size), the page scrolls about 29 px.
- **End-to-end tests:**
  - #34 checks each project's viewport and touch setup plus a working explorer, rather than a pass of the whole suite.
  - #18 counts renders before the pointer is released.
- **Pages source:** set to GitHub Actions during implementation, as approved (Q1).
