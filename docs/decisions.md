# Decisions log: Fourier Waveform Explorer

Settled points from problem discovery. Where a decision changes the spec, the
spec passage is marked *Amended: see D-xx*.

| ID | Topic | Decision |
|----|-------|----------|
| D-01 | Users | Students learning Fourier series and transforms. |
| D-02 | Platforms | Must work on PCs, and on phones and tablets (iOS and Android). Everything must be usable by touch as well as mouse. |
| D-03 | Original waveform | There is no freehand drawing. The original is always one of two ideal waveforms (see D-13). *Amends spec §1.* |
| D-04 | Amplitude | Amplitude is the peak value of the waveform. |
| D-05 | DC offset | The user can add a vertical offset (DC) to the original waveform. *Amends spec §2.* |
| D-06 | Main view | The interface is mostly one graph. It shows the original waveform in one colour and the Fourier approximation in another, overlaid so the match is visible. |
| D-07 | Live updates | Everything updates live. There is no Compute button, and the approximation recalculates as soon as any input changes. *Amends spec §3.* |
| D-08 | Harmonic count | N is set with a slider from 1 to 20. Fewer harmonics give a visibly worse match. *Amends spec §3.* |
| D-09 | No per-harmonic editing | The user cannot edit a harmonic's amplitude or phase, and cannot switch individual harmonics on or off. The tool computes them, and the user's only control over the series is N. *Removes spec §4 and the toggling example in §5.* |
| D-10 | Clear | A Clear button empties the graph so the user can start over with a new waveform. |
| D-11 | No saving, English, metric | There is no saving, the interface is in English, and units are metric (seconds, Hz). |
| D-12 | No preview pane | There is no separate preview step. The graph shows the current waveform and its approximation directly. |
| D-13 | Waveforms | Exactly two waveforms can be chosen: triangle and square. "Sawtooth" in discussion meant triangle, and there is no separate sawtooth. They are called waveforms, not presets. |
| D-14 | Amplitude and offset controls | Amplitude and offset are each set with a slider. Amplitude ranges from 0 to 10. |
| D-15 | ~~Clear and empty state~~ | *Superseded by D-28: there is no empty state.* |
| D-16 | Periods shown | The graph shows 3 periods. |
| D-17 | Markers | The time axis is marked at each quarter of the waveform's cycle (0, T/4, T/2, 3T/4, T). The amplitude is also marked. |
| D-18 | Frequency, not duration | The student sets the frequency in Hz with a slider, from 1 to 10 Hz, instead of a duration in seconds. The frequency covers one complete cycle, so T = 1/f. *Amends spec §2.* |
| D-19 | Centring | With the offset at 0, the waveform swings from −A to +A. The offset moves the whole waveform up or down. |
| D-20 | ~~Level during the pause~~ | *Withdrawn by D-21.* |
| D-21 | No pause | The pause between cycles is removed from the product entirely. The waveform is a pure, continuous triangle or square wave. *Removes the pause from spec §2 and §3.* |
| D-22 | Offset range | The offset slider ranges from −2 to +2. |
| D-23 | Default values | When a waveform is picked, the settings start at amplitude 1, offset 0, frequency 1 Hz and N = 7. (N = 11 was mentioned, then changed to 7.) |
| D-24 | Switching waveform | Switching between triangle and square resets every setting to the defaults in D-23. |
| D-25 | Delivery as a static website | The product is a static website that can be served directly by GitHub Pages. Students open it from a web link, with nothing to install and no server-side processing. Raised during `/spec-to-backlog`; a constraint for `/architecture-options`. *Amends spec Purpose.* |
| D-26 | Phone layout | Phones and tablets in portrait use layout A: graph on top, all controls visible below, with no scrolling. Layout B (settings folded) is rejected. From `/ui-first-cut`. |
| D-27 | Time markers in detail | A tick at every quarter cycle across all 3 cycles. Seconds are labelled at cycle boundaries, and T/4, T/2, 3T/4 and T under the first cycle. Details D-17. |
| D-28 | No empty state | The explorer opens with Square selected and the defaults applied (A 1, offset 0, 1 Hz, N 7), so curves show straight away. The waveform switch always has exactly one of its two positions selected. Clear returns to this same opening state (confirmed). *Supersedes D-15; amends features #3, #4, #7.* |
| D-29 | Readout | A line shows the period and DC value (e.g. "Period T = 1.0 s · DC = 0.0") on every device. All displayed numbers use one decimal. *Period amended by D-34.* |
| D-30 | Architecture | Option A: plain HTML, CSS and JavaScript (ES modules) drawing on a Canvas, closed-form Fourier series, no build step, published as is by GitHub Pages. Chosen because simplicity matters most: the project is as much a trial of the skills workflow as an app. Accepted risk: no type checking and less structure for parallel agents. See `docs/architecture-options.md`. |
| D-31 | "Immediate" | An update counts as immediate if it appears within 100 ms of the slider moving (as fast as possible without jamming the device). |
| D-32 | Readability and touch | Graph text is at least 11 px high and readable without zooming on a 390 px wide screen. Touch areas are at least 44 × 44 px. |
| D-33 | Light testing, one browser | Testing is kept light: enough to see how tests fit into the process, not thorough coverage. Only one browser is tested: Chrome (Chromium driven by Playwright), at desktop size and at phone size with touch emulation. Other browsers and real devices are not tested. |
| D-34 | Period with two decimals | The readout shows the period with two decimals (e.g. "Period T = 0.25 s" at 4 Hz). Other numbers keep one decimal. *Amends D-29.* |
| D-35 | No legend | The graph has no legend. The two curves are told apart by their colours only, and N is shown by the harmonics slider. *Amends feature #6 and the UI proposal (element 2 removed).* |
| D-36 | Equation on demand | A "Show equation" toggle button opens a panel over the graph with (1) the general Fourier series formula for the current waveform and (2) the same series written out with the current numbers (amplitude, offset, frequency and the N harmonics). It updates live while sliders move. Pressing the button again ("Hide equation") closes it. Requested 2026-11-29 (increment 2). *Amends spec §3.* |
| D-37 | Third waveform: trapezoid | A trapezoid is added as a third waveform, alongside triangle and square: a square wave with sloped edges. Requested 2026-11-29 (increment 2). *Amends D-13 and spec §1.* |
| D-38 | Trapezoid shape | Flat at +A and −A, with straight edges each lasting T/8, centred on t = 0 and t = T/2 (so it crosses the offset rising at t = 0 and falling at T/2, aligned with the square wave of PD-8). Amplitude, offset and frequency work as for the other waveforms. The edge length is fixed (no slider). |
| D-39 | Increment 2 process | The two new features go through the full skills pipeline: backlog, UI first cut, test objectives, implementation plan (approved by merging its pull request), then implement. The architecture (D-30) is unchanged. |
| D-40 | Increment 2 UI | The waveform choice becomes a three-way switch (Triangle · Square · Trapezoid). The Show/Hide equation toggle sits in the top-right corner of the graph card. The equation panel opens over the top of the graph: about a third of it on PC, so the curves stay visible, and most of it on phones, with one term per line, the formula wrapped and scrolling inside the panel. From `/ui-first-cut`, increment 2. |

## Proposed defaults (accepted unless overridden)

- PD-1: A single person uses the tool on their own. No accounts, no saving, no sharing, no export.
- PD-5: The overshoot near jumps (Gibbs phenomenon) is correct behaviour and must be visible, not smoothed away.
- PD-6: The amplitude axis fits both curves, including overshoot. Neither curve is clipped.
- PD-7: The time axis shows seconds and always spans exactly 3 cycles, so its scale changes with frequency (3 s at 1 Hz, 0.3 s at 10 Hz).
- PD-8: At t = 0, the square wave starts at +A and drops at T/2, and the triangle starts at −A and peaks at T/2.
- PD-9: An amplitude of 0 is allowed. Both curves are then a flat line at the offset.

## Still open

None.

## Parked for later

- How the coefficients are computed: for `/architecture-options`. The user expects an existing library to do it. Worth weighing there: ideal triangle and square waves have known closed-form coefficients, so a library may not be needed.
- Plotting technology, and how it runs across PC, iOS and Android: for `/architecture-options` to propose.
- ~~Layout of the graph and the controls~~: done in `/ui-first-cut`, see `docs/ui/ui-proposal.md`.
