# Test objectives: Fourier Waveform Explorer

User-story test objectives, one GitHub issue each (label `test-objective`), attached as sub-issues of
the feature they verify. They state *what* must be demonstrated; procedures are added by
`/implementation-plan` once the architecture is chosen.

## Epic #1: Set up the original waveform

### #3 Choose a triangle or square wave

- #11 TO: Explorer opens on the square wave with the default settings *(Main flow)*
- #12 TO: Student can switch between triangle and square and see the right shape *(Main flow)*
- #13 TO: Switching waveform resets all settings to the defaults *(Edge case)*

### #4 Adjust amplitude, offset and frequency

- #14 TO: Amplitude slider sets the peak value of the waveform *(Main flow)*
- #15 TO: Offset slider moves the whole waveform up or down *(Main flow)*
- #16 TO: Frequency slider sets the length of one cycle *(Main flow)*
- #17 TO: Sliders stay within their ranges, move in 0.1 steps and show their value *(Edge case)*
- #18 TO: Both curves follow the waveform sliders while they move *(Main flow)*
- #19 TO: Zero amplitude gives a flat line at the offset *(Edge case)*

## Epic #2: Explore the Fourier approximation

### #5 Set the number of harmonics and see the approximation live

- #20 TO: Harmonics slider sets N from 1 to 20 and the approximation follows live *(Main flow)*
- #21 TO: With one harmonic the approximation is a single sine wave plus the offset *(Edge case)*
- #22 TO: More harmonics make the approximation visibly closer to the original *(Main flow)*
- #23 TO: The approximation is the correct Fourier series for the current settings *(Main flow)*
- #24 TO: Students cannot edit or switch individual harmonics *(Permission)*
- #25 TO: The approximation keeps up with the sliders on a phone and on a PC *(Context (device/language/accessibility))*

### #6 Compare the original and the approximation on one graph

- #26 TO: Original and approximation are overlaid with a legend showing N *(Main flow)*
- #27 TO: The graph always shows exactly 3 cycles with quarter-cycle markers *(Main flow)*
- #28 TO: Amplitude markers show +A and −A and follow the offset *(Main flow)*
- #29 TO: Nothing is cut off and the overshoot near jumps stays visible *(Edge case)*
- #30 TO: The graph is readable on a phone screen *(Context (device/language/accessibility))*

### #7 Clear and start over

- #31 TO: Clear returns the explorer to its opening state from any state *(Main flow)*
- #32 TO: Clear acts at once with no confirmation *(Edge case)*

### #9 See the period and DC value at a glance

- #38 TO: The readout shows the correct period and DC value with one decimal *(Main flow)*
- #39 TO: The readout updates live and is visible on every device *(Context (device/language/accessibility))*

## Cross-cutting features

### #8 Use the explorer on a phone, tablet or PC

- #33 TO: Student opens the explorer from a web link with nothing to install *(Main flow)*
- #34 TO: The explorer works in current browsers on PC, iOS and Android *(Context (device/language/accessibility))*
- #35 TO: Every control works by touch and by mouse, precisely enough by finger *(Context (device/language/accessibility))*
- #36 TO: The explorer keeps working without a network connection once loaded *(Failure & recovery)*
- #37 TO: All text in the explorer is in English *(Context (device/language/accessibility))*

### #10 Layout that fits my screen

- #40 TO: On wide screens the graph and controls sit side by side without scrolling *(Context (device/language/accessibility))*
- #41 TO: On a phone in portrait everything is visible without scrolling or zooming *(Context (device/language/accessibility))*
- #42 TO: Rotating the device keeps the waveform and settings *(Edge case)*
- #43 TO: Every control is always in sight and big enough for a finger *(Context (device/language/accessibility))*

## Coverage

| Feature | Objectives | Main flow | Edge case | Permission | Failure & recovery | Context | Criteria uncovered |
|---|---|---|---|---|---|---|---|
| #3 Choose a triangle or square wave | 3 | 2 | 1 | 0 | 0 | 0 | none |
| #4 Adjust amplitude, offset and frequency | 6 | 4 | 2 | 0 | 0 | 0 | none |
| #5 Set the number of harmonics and see the approximation live | 6 | 3 | 1 | 1 | 0 | 1 | none |
| #6 Compare the original and the approximation on one graph | 5 | 3 | 1 | 0 | 0 | 1 | none |
| #7 Clear and start over | 2 | 1 | 1 | 0 | 0 | 0 | none |
| #8 Use the explorer on a phone, tablet or PC | 5 | 1 | 0 | 0 | 1 | 3 | none |
| #9 See the period and DC value at a glance | 2 | 1 | 0 | 0 | 0 | 1 | none |
| #10 Layout that fits my screen | 4 | 0 | 1 | 0 | 0 | 3 | none |
| **Total** | **33** | **15** | **7** | **1** | **1** | **9** | |

Every acceptance criterion of #3 to #10 is covered by at least one objective. Epics #1 and #2
have no objectives of their own; they are covered through their features. #8's criterion
"phone in portrait… without zooming" is covered by the #10 objective on the portrait layout.

## Criteria sharpened (proposed wording, to accept or change)

These criteria were too vague to check as written. The objectives use the proposed wording below.

| Feature | Original criterion | Proposed wording |
|---|---|---|
| #5 | "The update feels immediate on a phone as well as on a PC." | Each update appears within 100 ms of the slider moving, at N = 20 and 10 Hz, on a named mid-range phone and on a PC. |
| #6 | "The graph is readable on a phone screen as well as on a PC." | On a phone about 390 px wide in portrait, every label and the legend can be read without zooming; text on the graph is at least 11 px high. |
| #8 | "It works in current browsers on…" | It works in the latest two versions of Chrome, Edge, Firefox and Safari on desktop, Safari on iOS/iPadOS, and Chrome on Android. |
| #10 | "Controls are large enough to use by finger on a phone." | Each control's touch area is at least 44 × 44 px. |

## Notes

- Period rounding (#9): with one decimal, some frequencies round to the same period (e.g. 6.7 Hz and 7.0 Hz both show 0.1 s), and exact halfway cases need a rounding rule: 4.0 Hz gives T = 0.25 s, which shows as 0.3 s with normal rounding or 0.2 s with round-half-to-even. The objectives avoid 4.0 Hz for the readout; the rule should be settled before the procedure is written.
- No objectives for concurrency or permissions between users: there is one role and no shared state (D-01, PD-1).
