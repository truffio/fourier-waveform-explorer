# Test procedures: Fourier Waveform Explorer (MVP)

One procedure per test objective (#11 to #43), grouped by feature. Testing is light by design (D-33):

- **Browser:** Chrome only (Playwright Chromium).
- **Playwright projects:**
  - `desktop`: 1440 × 900, mouse.
  - `phone`: 390 × 844, touch, device scale factor 3.
- **Unit tests:** Node's built-in runner (`node --test tests/unit`).

| Spec file | Objectives |
|---|---|
| `tests/unit/fourier.test.js` | #14, #15, #19, #21, #22, #23 |
| `tests/unit/format.test.js` | #38 |
| `tests/unit/plot.test.js` | #16, #27, #28, #29 |
| `tests/e2e/flows.spec.js` | #11, #12, #13, #17, #20, #24, #31, #32, #38 (secondary), #39 |
| `tests/e2e/live.spec.js` | #18, #25, #36 |
| `tests/e2e/layout.spec.js` | #34, #35, #40, #41, #43 |
| Manual checklist (end of file) | #26, #30, #33, #37, #42 |

Unless stated otherwise, every end-to-end procedure starts from a fresh page load of `/` (the explorer at its defaults) and runs in both Playwright projects.

---

## #3 Choose a triangle or square wave

**TO #11 Explorer opens on the square wave with the default settings**
- *Preconditions:* fresh load.
- *Steps:* 1. Open `/`.
- *Expected:*
  - `#shape-square` is checked.
  - `#amplitude`, `#offset`, `#frequency` and `#harmonics` have the values 1, 0, 1 and 7.
  - The outputs read "1.0", "0.0", "1.0 Hz" and "7".
  - `#graph` has `data-renders` ≥ 1.
  - `#legend-n` reads "7".
- *Execution:* automated, `tests/e2e/flows.spec.js`.
- *Run by:* T7 (written), T8 (green).

**TO #12 Student can switch between triangle and square and see the right shape**
- *Steps:*
  1. Click (or tap) Triangle.
  2. Read the shape the canvas was drawn with (`data-shape`).
  3. Click Square.
- *Expected:*
  - After step 1, `#shape-triangle` is checked and `data-shape` = "triangle".
  - After step 3, Square is checked and `data-shape` = "square".
  - Exactly one shape is checked at every moment.
  - The shapes themselves are checked at unit level (#23) and visually (manual item M1).
- *Execution:* automated, `flows.spec.js`.
- *Run by:* T7, T8.

**TO #13 Switching waveform resets all settings to the defaults**
- *Steps:*
  1. Set amplitude 4.2, offset −1.3, frequency 6.5 and harmonics 15.
  2. Click Triangle.
- *Expected:* amplitude 1, offset 0, frequency 1, harmonics 7, and Triangle checked. Switching back to Square resets the defaults again.
- *Execution:* automated, `flows.spec.js`. Also covered at unit level by T3's state tests.
- *Run by:* T7, T8.

## #4 Adjust amplitude, offset and frequency

**TO #14 Amplitude slider sets the peak value of the waveform**
- *Steps:* evaluate `original(shape, t, p)` over one cycle for A ∈ {0.5, 1, 7.3, 10} and offset 0, for both shapes.
- *Expected:* the maximum is +A and the minimum is −A (within 1e-9).
- *Execution:* automated, `tests/unit/fourier.test.js`.
- *Run by:* T2.

**TO #15 Offset slider moves the whole waveform up or down**
- *Steps:* compare `original` and `series` at offset 0 and at offsets −2, −0.7 and +2, at the same sample times.
- *Expected:* every sample is shifted by exactly the offset, and the shape is unchanged. The DC term of the series equals the offset.
- *Execution:* automated, `fourier.test.js`.
- *Run by:* T2.

**TO #16 Frequency slider sets the length of one cycle**
- *Steps:* for f ∈ {1, 2.5, 10}, call `timeTicks(f)` and `original` at t and at t + 1/f.
- *Expected:*
  - The waveform repeats with period 1/f.
  - The last tick is at 3/f.
  - The cycle boundaries are labelled "0 s", "1/f s", and so on.
- *Execution:* automated, `tests/unit/plot.test.js` and `fourier.test.js`.
- *Run by:* T4, T2.

**TO #17 Sliders stay within their ranges, move in 0.1 steps and show their value**
- *Steps:*
  1. Read `min`, `max` and `step` of the four sliders.
  2. Press End, then Home, on each slider.
  3. Set frequency to 3.7 with the arrow keys.
- *Expected:*
  - The attributes match `RANGES`.
  - At End and Home, the values and outputs read the extremes: "10.0", "−2.0", "10.0 Hz", "20".
  - After step 3, the output reads "3.7 Hz".
- *Execution:* automated, `flows.spec.js`.
- *Run by:* T7, T8.

**TO #18 Both curves follow the waveform sliders while they move**
- *Steps:*
  1. Note `data-renders`.
  2. Drag each of amplitude, offset and frequency slowly across with the mouse (desktop) or a touch drag (phone), in at least 10 intermediate moves.
- *Expected:*
  - `data-renders` increases during the drag, at least 5 times per slider, not just once on release.
  - There is no apply or compute button on the page.
  - The final `data-*` values equal the slider values.
- *Execution:* automated, `live.spec.js`.
- *Run by:* T7, T8.

**TO #19 Zero amplitude gives a flat line at the offset**
- *Steps:* compute `sampleCurves` with A = 0, offset 1.5, for both shapes and N ∈ {1, 20}.
- *Expected:* every sample of both curves equals 1.5.
- *Execution:* automated, `fourier.test.js`.
- *Run by:* T2.

## #5 Set the number of harmonics and see the approximation live

**TO #20 Harmonics slider sets N from 1 to 20 and the approximation follows live**
- *Steps:*
  1. Set harmonics to 1, then 20, then 5.
  2. Check `#harmonics-value`, `#legend-n` and `data-harmonics` after each step.
- *Expected:*
  - All three agree with the slider each time.
  - `data-renders` increases on each change.
  - N can't go below 1 or above 20.
- *Execution:* automated, `flows.spec.js`.
- *Run by:* T7, T8.

**TO #21 With one harmonic the approximation is a single sine wave plus the offset**
- *Steps:* compare `series(shape, t, p, 1)` with the single fundamental term.
- *Expected:*
  - Square: `offset + (4A/π)·sin(2πft)`.
  - Triangle: `offset − (8A/π²)·cos(2πft)`.
  - Match within 1e-12 at 100 sample times.
- *Execution:* automated, `fourier.test.js`.
- *Run by:* T2.

**TO #22 More harmonics make the approximation visibly closer to the original**
- *Steps:* compute the RMS error between `series` and `original` over one cycle for N = 1 to 20, for both shapes.
- *Expected:*
  - The error never rises from one odd N to the next.
  - From N = 1 to N = 19, the error falls by at least 60 % (square) and 90 % (triangle).
- *Execution:* automated, `fourier.test.js`.
- *Run by:* T2.

**TO #23 The approximation is the correct Fourier series for the current settings**
- *Steps:*
  1. For both shapes and settings (A, offset, f) ∈ {(1, 0, 1), (3.5, −1.2, 7.3), (10, 2, 10)}, compute the coefficients aₖ and bₖ (k ≤ 20) by numerical integration of `original` over one cycle, using 20 000 points.
  2. Rebuild the series from those coefficients and compare it with `series` at 200 times.
- *Expected:*
  - The values agree within 1e-3, away from the jumps (more than 1 % of T from a discontinuity).
  - Square N = 19: the peak overshoot is 8 to 10 % of the jump (Gibbs).
- *Execution:* automated, `fourier.test.js`.
- *Run by:* T2.

**TO #24 Students cannot edit or switch individual harmonics**
- *Steps:* list every interactive element on the page (inputs, buttons, selects, links, editable content).
- *Expected:* exactly 2 radio inputs, 4 range inputs and 1 button (Clear). Nothing else is interactive.
- *Execution:* automated, `flows.spec.js`.
- *Run by:* T7, T8.

**TO #25 The approximation keeps up with the sliders on a phone and on a PC**
- *Preconditions:* square wave, harmonics 20, frequency 10.0. Phone project with Chrome's CPU throttling at 4× (through Chrome DevTools Protocol, CDP).
- *Steps:* 20 times, set amplitude to a new value by dispatching `input`. For each, measure from dispatch until `data-lastRender` changes.
- *Expected:* the median is ≤ 100 ms and the worst case ≤ 200 ms (D-31). Repeat in the desktop project without throttling: median ≤ 50 ms.
- *Execution:* automated, `live.spec.js`.
- *Run by:* T7 (written), T8 (tuned and green).

## #6 Compare the original and the approximation on one graph

**TO #26 Original and approximation are overlaid with a legend showing N**
- *Steps:*
  1. Look at the graph at the defaults.
  2. Move harmonics to 12.
- *Expected:*
  - Both curves are on the same axes in two clearly different colours, and the legend names them.
  - After step 2, the legend says "Fourier, N = 12".
  - The `#legend-n` text is also asserted in `flows.spec.js` (#20).
- *Execution:* manual, checklist M1. Colour and overlay are visual judgements.
- *Run by:* T9.

**TO #27 The graph always shows exactly 3 cycles with quarter-cycle markers**
- *Steps:* call `timeTicks(f)` for f ∈ {1, 3.3, 10}.
- *Expected:*
  - 13 ticks, at k·T/4 for k = 0 to 12.
  - Major ticks at k = 0, 4, 8 and 12, with seconds labels.
  - Quarter labels "T/4", "T/2", "3T/4" and "T" at k = 1 to 4 only.
- *Execution:* automated, `plot.test.js`.
- *Run by:* T4.

**TO #28 Amplitude markers show +A and −A and follow the offset**
- *Steps:* call `amplitudeMarkers` with (A, offset) = (1, 0), (2.5, −1.5) and (0, 2).
- *Expected:*
  - Values at offset ± A.
  - Labels "+A = 2.5" and "−A = −2.5" (the amplitude, one decimal) for the second case.
- *Execution:* automated, `plot.test.js`.
- *Run by:* T4.

**TO #29 Nothing is cut off and the overshoot near jumps stays visible**
- *Steps:* for square N = 19 at A = 10 and offset ±2, and triangle N = 1, compute `valueRange(sampleCurves(state), state)`.
- *Expected:*
  - The range contains every sample of both curves and both markers, with a margin of at least 3 %.
  - The square curve's samples include the overshoot (max > offset + 1.08·A).
- *Execution:* automated, `plot.test.js`.
- *Run by:* T4.

**TO #30 The graph is readable on a phone screen**
- *Steps:* on a real phone in portrait (the person's own), at the defaults and at 10 Hz, read every label without zooming.
- *Expected:*
  - Every axis label, marker label, legend entry and the readout are readable.
  - Text looks at least as large as small body text (D-32 asks for 11 px or more; T4 enforces this in code).
- *Execution:* manual, checklist M2.
- *Run by:* T9.

## #7 Clear and start over

**TO #31 Clear returns the explorer to its opening state from any state**
- *Steps:*
  1. Choose Triangle, then set amplitude 6, offset 1.1, frequency 8.8 and harmonics 3.
  2. Click Clear.
  3. Repeat with Square and other values.
- *Expected:* each time, the state matches #11's expected results exactly.
- *Execution:* automated, `flows.spec.js`.
- *Run by:* T7, T8.

**TO #32 Clear acts at once with no confirmation**
- *Steps:* register a `dialog` listener, change a setting, click Clear.
- *Expected:* no dialog is shown, and the defaults are back immediately after the click.
- *Execution:* automated, `flows.spec.js`.
- *Run by:* T7, T8.

## #8 Use the explorer on a phone, tablet or PC

**TO #33 Student opens the explorer from a web link with nothing to install**
- *Steps:* on a phone and on a PC, open `https://truffio.github.io/fourier-waveform-explorer/` in Chrome.
- *Expected:* the explorer appears at its defaults. There is no install prompt, no login and no download.
- *Execution:* manual, checklist M3. It needs the deployed site and a real phone.
- *Run by:* T9.

**TO #34 The explorer works in Chrome on a desktop and on a phone-sized touch screen**
- *Steps:* run the whole e2e suite in both Playwright projects.
- *Expected:* every e2e test passes in both projects.
- *Execution:* automated, the two projects in `playwright.config.js`, asserted by `layout.spec.js`'s project check.
- *Run by:* T7, T8.

**TO #35 Every control works by touch and by mouse, precisely enough by finger**
- *Steps:*
  1. Phone project: tap Triangle and Clear, and touch-drag each slider to a target value (amplitude 3.0, offset −0.5, frequency 2.0, harmonics 11).
  2. Desktop project: do the same with the mouse.
- *Expected:* each control responds, and each target value is reached exactly, using fine drags and the slider's step snapping.
- *Execution:* automated, `layout.spec.js`. Finger feel on a real phone is in manual checklist M4.
- *Run by:* T7, T8.

**TO #36 The explorer keeps working without a network connection once loaded**
- *Steps:* load `/`, take the browser context offline, then switch shape, move every slider and press Clear.
- *Expected:* everything still updates. No request failures appear in the console after going offline.
- *Execution:* automated, `live.spec.js`.
- *Run by:* T7, T8.

**TO #37 All text in the explorer is in English**
- *Steps:* read every visible text on the page at the defaults and after switching to Triangle.
- *Expected:* all of it is English.
- *Execution:* manual, checklist M5. It's a two-minute read and not worth automating.
- *Run by:* T9.

## #9 See the period and DC value at a glance

**TO #38 The readout shows the correct period (two decimals) and DC value (one decimal)**
- *Steps:*
  - Unit: call `formatPeriod` and `readoutText` for f ∈ {1, 2, 3, 4, 8, 10} and offset ∈ {0, −1.4}.
  - End-to-end: set frequency 4.0 and offset −1.4.
- *Expected:*
  - Periods "1.00", "0.50", "0.33", "0.25", "0.13" and "0.10".
  - DC "0.0" and "−1.4".
  - Text such as "Period T = 0.25 s · DC = −1.4".
  - Amplitude and N don't change the text.
- *Execution:* automated, `tests/unit/format.test.js` (primary) and `flows.spec.js` (secondary).
- *Run by:* T2, T7, T8.

**TO #39 The readout updates live and is visible on every device**
- *Steps:*
  1. Drag frequency from 1 to 10.
  2. Check `#readout` is in the viewport in both projects.
- *Expected:* the text changes during the drag and ends at "Period T = 0.10 s". The readout is fully visible without scrolling in both projects.
- *Execution:* automated, `flows.spec.js`.
- *Run by:* T7, T8.

## #10 Layout that fits my screen

**TO #40 On wide screens the graph and controls sit side by side without scrolling**
- *Steps:* desktop project: compare the bounding boxes of `#graph` and the control panel, and check the page's scroll height.
- *Expected:*
  - The panel's left edge is right of the graph's right edge.
  - Both are fully inside the viewport.
  - `scrollHeight` ≤ `innerHeight`.
- *Execution:* automated, `layout.spec.js`.
- *Run by:* T7, T8.

**TO #41 On a phone in portrait everything is visible without scrolling or zooming**
- *Steps:* phone project: check the bounding boxes of the graph, the switch, the readout, the 4 sliders and Clear.
- *Expected:*
  - All are inside the 390 × 844 viewport.
  - The graph is above the controls.
  - `scrollHeight` ≤ `innerHeight`, and the viewport meta prevents a zoomed-out layout.
- *Execution:* automated, `layout.spec.js`.
- *Run by:* T7, T8.

**TO #42 Rotating the device keeps the waveform and settings**
- *Steps:*
  1. On a real phone, choose Triangle and set N = 12 and 3.0 Hz.
  2. Rotate to landscape, then back.
- *Expected:* the layout switches to side by side in landscape and back again, and the waveform and settings are unchanged.
- *Execution:* manual, checklist M6. Real rotation and the resize behaviour of the phone's browser are what matter here.
- *Run by:* T9.

**TO #43 Every control is always in sight and big enough for a finger**
- *Steps:* in both projects, measure the bounding boxes of the 2 shape options, the 4 slider thumbs (track height used as a proxy for the thumb) and Clear.
- *Expected:*
  - Each touch area is ≥ 44 × 44 px (D-32).
  - There are no `<details>`, tabs or hidden panels, and every control is visible.
- *Execution:* automated, `layout.spec.js`.
- *Run by:* T7, T8.

---

## Manual checklist (run in T9, about 10 minutes)

Use your own phone in Chrome, and a PC, on the deployed site.

- [ ] **M1 (#26, #12):** at the defaults, the two curves have clearly different colours and the legend names them. Switch to Triangle: the triangle starts at −A and peaks at T/2. Set N = 12: the legend says N = 12.
- [ ] **M2 (#30):** on the phone, at the defaults and at 10 Hz, every label can be read without zooming.
- [ ] **M3 (#33):** the Pages link opens the explorer on the phone and the PC, with nothing to install.
- [ ] **M4 (#35):** by finger, you can set amplitude 3.0, offset −0.5, frequency 2.0 and N = 11 without fighting the sliders.
- [ ] **M5 (#37):** all text is English.
- [ ] **M6 (#42):** rotate the phone. The layout changes, and the waveform and settings are kept.
