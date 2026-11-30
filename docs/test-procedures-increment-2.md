# Test procedures: increment 2 (trapezoid and equation panel)

One procedure per test objective, #57 to #69, grouped by feature. The setup is the same as for the MVP (`docs/test-procedures.md`):
- **Browser:** Chrome only (Playwright Chromium).
- **Playwright projects:** `desktop` (1440 × 900) and `phone` (390 × 844, touch).
- **Starting point:** unless stated otherwise, each end-to-end procedure starts from a fresh load of `/` and runs in both projects.

| Spec file | Objectives |
|---|---|
| `tests/unit/fourier.test.js` | #57 (shape values), #58 (settings), #59, #60 |
| `tests/unit/equation.test.js` | #64, #65 |
| `tests/unit/state.test.js` | #61 (rules) |
| `tests/e2e/trapezoid.spec.js` (new) | #57, #58, #61, #62 |
| `tests/e2e/equation.spec.js` (new) | #63, #64 (secondary), #65, #66, #67, #68, #69 |
| Manual checklist (end of file) | #60 (secondary), #69 (secondary) |

**MVP regression:** every procedure in `docs/test-procedures.md` is re-run. The changes for increment 2 are:

| MVP objective | Change |
|---|---|
| #12 | Also checks that exactly one of **three** radios is checked. |
| #24 | The control count is 9: 3 radios, 4 sliders, Clear and the equation button. There are still no per-harmonic controls. |
| #41, #43 | The lists of controls that must be in view and 44 × 44 px now include `#shape-trapezoid` and `#equation-toggle`. |
| layout check | "No hidden element" excludes the closed `#equation-panel`. |

---

## #55 Choose a trapezoid wave

### TO #57: Student can choose the trapezoid as a third waveform and see its shape

- **Preconditions and data:** the defaults.
- **Steps:**
  1. Unit test: evaluate `original('trapezoid', t, defaults)` at t = −1/16, 0, 1/16, 0.25, 7/16, 0.5, 9/16 and 0.75. Repeat at f = 2 Hz with the times halved.
  2. End-to-end test: choose Trapezoid (click on the desktop, tap on the phone).
  3. Check the radios and the canvas's `data-shape`.
  4. Count the controls in the panel.
- **Expected results:**
  - The values are −1, 0, +1, +1, +1, 0, −1 and −1. Both crossings line up with the square's jumps.
  - `#shape-trapezoid` is checked and exactly one of the three radios is checked.
  - `data-shape="trapezoid"`.
  - There is no edge-length control: the panel holds 3 radios, 4 sliders and 1 button.
- **Execution:** automated, unit and end-to-end. The shape itself is checked in a unit test because the canvas pixels are not inspected.
- **Run by:** T11 (unit), T13 (end-to-end).

### TO #58: Amplitude, offset, frequency and harmonics act on the trapezoid as on the other waveforms

- **Preconditions and data:** Trapezoid chosen.
- **Steps:**
  1. Unit test: with A = 4.2, offset −1.4 and f = 2.5, the flats are at 2.8 and −5.6, and the period is 0.4 s.
  2. Unit test: A = 0 gives `original` and `series` both equal to the offset.
  3. Unit test: N = 1 gives a single sinusoid, offset + 1.24·A·sin(2πft).
  4. End-to-end test: drag each slider with the trapezoid selected, and count renders during the drag (as in MVP #18).
  5. End-to-end test: set f = 4.0 and offset −1.4; read the readout and the markers.
- **Expected results:**
  - The unit values are as stated.
  - At least 4 renders happen before the pointer is released, for each slider.
  - The readout shows "Period T = 0.25 s · DC = −1.4", and the marker data follows the offset.
- **Execution:** automated, unit and end-to-end.
- **Run by:** T11, T13.

### TO #59: The trapezoid approximation is the correct Fourier series

- **Preconditions and data:** the defaults; A = 10; offset ±2; 10 Hz; N = 1 and N = 20.
- **Steps:**
  1. Integrate the ideal trapezoid numerically over one period (100 000 points) to get the coefficients a₀, aₖ and bₖ.
  2. Compare them with the closed form.
  3. Compute the largest gap between `series` and `original` at N = 20.
- **Expected results:**
  - The coefficients match to 1e-6·A.
  - The even and cosine coefficients are 0.
  - a₀ equals the offset.
  - The largest gap at N = 20 is below 0.045·A.
- **Execution:** automated, unit. It is pure maths.
- **Run by:** T11.

### TO #60: At the same number of harmonics the trapezoid matches better than the square and less well than the triangle

- **Preconditions and data:** the defaults, N = 7.
- **Steps:**
  1. Unit test: compute the largest gap and the highest point of the approximation for each of the three shapes, sampled over one cycle at 20 000 points.
  2. Manual check (M7): switch between the three waveforms at N = 7.
- **Expected results:**
  - Largest gap: square (about 1.00) > trapezoid (about 0.10) > triangle (about 0.05).
  - Highest point: square (about 1.18) > trapezoid (about 1.02).
  - The difference is visible on screen.
- **Execution:** automated unit test, plus the manual check, because "visible" is a judgement call.
- **Run by:** T11, T14.

### TO #61: Switching to or from the trapezoid, and Clear, return to the defaults

- **Preconditions and data:** settings A 6.0, offset 1.1, f 8.8, N 3.
- **Steps:**
  1. From Square, set the settings, then choose Trapezoid.
  2. Set the settings again, then choose Triangle.
  3. Choose Trapezoid, set the settings, then choose Square.
  4. Choose Trapezoid, set the settings, then press Clear.
  5. Reload the page.
- **Expected results:**
  - After steps 1 to 3, the whole state is at the defaults (A 1.0, offset 0.0, f 1.0 Hz, N 7) with the new shape (`expectState`).
  - After step 4, the explorer is on Square with the defaults.
  - After step 5, Square is selected.
  - The unit test in `state.test.js` checks the same rules on the store.
- **Execution:** automated, end-to-end and unit.
- **Run by:** T10 (unit), T13.

### TO #62: On a phone in portrait the three-way choice and all controls fit without scrolling

- **Preconditions and data:** Trapezoid chosen.
- **Steps:**
  1. In the `phone` project, measure `document.scrollingElement.scrollHeight` against the viewport.
  2. Measure the bounding box of each radio label.
  3. Read the computed font size of each label.
  4. In `desktop`, check that the graph card and panel sit side by side.
- **Expected results:**
  - The page height is at most 844 px, so there is no vertical scroll.
  - Each of the 3 labels is at least 44 × 44 px, fully inside the viewport, and its text is not clipped (`scrollWidth ≤ clientWidth`).
  - The font is at least 11 px.
  - On desktop the two sit side by side with no scroll.
- **Execution:** automated, end-to-end.
- **Run by:** T13.

## #56 Show the Fourier series equation on demand

### TO #63: The equation button opens and closes the equation panel

- **Steps:**
  1. Load the page.
  2. Read `#equation-toggle`'s text and `aria-expanded`, and `#equation-panel`'s `hidden`.
  3. Click or tap the toggle.
  4. Click or tap it again.
  5. Focus the toggle and press Enter, then Space.
  6. Measure the toggle's box.
- **Expected results:**
  - On load: "Show equation", `aria-expanded="false"`, and the panel is hidden.
  - After the first press: "Hide equation", `aria-expanded="true"`, and the panel is visible inside the top of `#graph-card`.
  - After the second press: back to the closed state.
  - Each key press toggles once.
  - The toggle is at least 44 × 44 px, within the viewport, and inside `#graph-card`.
- **Execution:** automated, end-to-end.
- **Run by:** T13.

### TO #64: The panel shows the general Fourier series formula for the current waveform

- **Steps:**
  1. Unit test: `equationContent` for each shape at the defaults.
  2. End-to-end test: open the panel and read `#equation-general` and `#equation-note` for each shape.
- **Expected results:**
  - The text is exactly as in plan §3 for each shape, and the three are different.
  - The formulas contain A, f, c and Σ.
  - The note reads "k = 1, 3, 5 … ≤ N (odd harmonics only)".
- **Execution:** automated, unit (primary) and end-to-end.
- **Run by:** T11, T13.

### TO #65: The written-out series matches the approximation on the graph term by term

- **Preconditions and data:** the defaults; then Triangle with A 2.5, offset −0.7, f 3.0, N 5; then Trapezoid at N = 20.
- **Steps:**
  1. Unit test: for each shape and setting, parse the numbers in `terms` and check that Σ coefficient·fn(2π·freq·t) + head lies within 0.005·(number of terms) + 0.05 of `series` at 50 times. Also check that `harmonicTerms` reproduces `series` to 1e-12.
  2. End-to-end test: open the panel at the defaults and read `#equation-series`.
  3. Set the triangle settings and read the panel again.
- **Expected results:**
  - At the defaults: "x(t) = 0.0", "+ 1.27·sin(2π·1.0·t)", "+ 0.42·sin(2π·3.0·t)", "+ 0.25·sin(2π·5.0·t)", "+ 0.18·sin(2π·7.0·t)". That is 4 terms.
  - Triangle: head "x(t) = −0.7", and 3 terms starting "− 2.03·cos(2π·3.0·t)".
  - Trapezoid at N = 20: 10 terms.
  - No "−0.00" anywhere, and every minus sign is U+2212.
- **Execution:** automated, unit and end-to-end.
- **Run by:** T11, T13.

### TO #66: The equation follows every change live while the panel is open

- **Steps:**
  1. Open the panel.
  2. Drag the amplitude slider from 1.0 to 5.0, recording the text of `#equation-series` at each animation frame before the pointer is released.
  3. Repeat with the harmonics slider.
  4. Switch waveform.
  5. Measure the time from an `input` event to the panel text changing.
- **Expected results:**
  - At least 4 different panel texts appear during each drag.
  - The term count follows N.
  - Switching waveform changes `#equation-general`.
  - The panel updates within 100 ms (the same render frame as the canvas).
  - At every check, the title's N and the values line match the sliders.
- **Execution:** automated, end-to-end.
- **Run by:** T13.

### TO #67: Opening or closing the equation panel changes nothing else

- **Steps:**
  1. Set A 3.3, offset 0.4, f 2.2, N 9.
  2. Read the whole state (`readState`).
  3. Open the panel and read the state again.
  4. Move the frequency slider to 3.0 while the panel is open.
  5. Close the panel and read the state.
  6. List the interactive elements inside `#equation-panel`.
- **Expected results:**
  - The state is the same before and after opening and closing, apart from the frequency change made in step 4.
  - The sliders and radios keep working while the panel is open.
  - The panel contains no inputs, buttons or links.
- **Execution:** automated, end-to-end.
- **Run by:** T13.

### TO #68: Clear and switching waveform keep the panel open or closed and update its content

- **Steps:**
  1. Open the panel, change the settings, and press Clear.
  2. Change the settings again and switch to Trapezoid.
  3. Close the panel, then press Clear and switch waveform.
- **Expected results:**
  - After steps 1 and 2 the panel is still open. It shows the square or trapezoid defaults: the title says "N = 7" and the values line reads "A 1.0, offset 0.0, f 1.0 Hz".
  - After step 3 the panel stays closed.
- **Execution:** automated, end-to-end.
- **Run by:** T13.

### TO #69: The equation panel is readable on a phone and a long series scrolls inside it

- **Steps:**
  1. In `phone`, open the panel at N = 20 on the trapezoid.
  2. Measure `#equation-panel`'s `scrollHeight` and `clientHeight`, its `scrollWidth` and `clientWidth`, and the computed font sizes of its text.
  3. Scroll the panel to the bottom by touch.
  4. Read the page's scroll position and its `scrollHeight`.
  5. In `desktop`, measure the panel's height against `#graph-card`.
- **Expected results:**
  - `scrollHeight > clientHeight`, and the last term is visible after scrolling.
  - There is no horizontal overflow (`scrollWidth ≤ clientWidth`).
  - Every font size is at least 11 px.
  - The page's `scrollY` stays 0 and its height is unchanged by the panel.
  - On desktop, the panel is at most half the graph card's height.
- **Execution:** automated, end-to-end. Readability on a real phone is a manual check (M8).
- **Run by:** T13, T14.

---

## Manual checklist, increment 2 (run in T14 on the deployed site, about 5 minutes)

- [ ] **M7 (#60, #57):** at N = 7, switch Square → Trapezoid → Triangle. The trapezoid has sloped edges lined up with the square's jumps, and its approximation is visibly closer than the square's.
- [ ] **M8 (#69, #63):** on your phone, open the equation at N = 20 on the trapezoid. You can read it without zooming, scroll it with a finger, and close it again.
- [ ] **Regression, M1 and M4:** repeat them, also with Trapezoid selected.
