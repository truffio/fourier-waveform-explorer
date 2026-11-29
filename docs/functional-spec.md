# Fourier Waveform Explorer: functional specification

> Working copy of the original spec, provided 2026-11-29. Amended passages are marked
> *Amended: see D-xx* and point to `decisions.md`. Removed original wording is kept
> ~~struck through~~.

## Purpose

Let a student learning Fourier series pick a repeating signal and see how adding
harmonics makes a Fourier series approximation match it (*see D-01*). The original
waveform and the approximation appear together, in different colours, on the same
time and amplitude axes (*see D-06*). It runs on PCs, tablets and phones (iOS and
Android), and works by touch as well as mouse (*see D-02*). It is delivered as a
static website served from GitHub Pages: students open a link, with nothing to
install (*Amended: see D-25*).

## 1. Define the original waveform

~~The user draws one cycle freehand on the page or starts from one of two
presets, a triangle wave or a square wave.~~ The user chooses one of two ideal
waveforms, triangle or square. There is no freehand drawing. *Amended: see D-03,
D-13.* The graph shows 3 cycles so the user can see the shape and the join
between cycles (*see D-16*). The time axis is marked at each quarter of the
cycle (0, T/4, T/2, 3T/4, T), and the amplitude is marked (*Amended: see D-17*).
~~Until a waveform is chosen, the graph is empty.~~ The explorer opens with the square wave selected and the defaults applied, so curves show straight away (*Amended: see D-28*).

*Increment 2:* a third waveform, the trapezoid (a square wave with sloped edges,
each edge lasting T/8), can also be chosen. *Amended: see D-37, D-38.*

## 2. Adjust amplitude and frequency

The user sets, with sliders (*Amended: see D-14, D-18*):

- **Amplitude**, the peak value, from 0 to 10 (*see D-04*). With the offset at 0,
  the waveform swings from −A to +A (*see D-19*).
- **Offset**, a vertical DC shift of the whole waveform, from −2 to +2 (*Amended: see D-05, D-22*).
- **Frequency**, from 1 to 10 Hz. It sets one complete cycle, so T = 1/f (*Amended: see D-18*).

~~...the duration of the active waveform, and an optional pause between repeats.
During the pause, the signal stays at zero. The displayed period equals the active
duration plus the pause. For example, a three-second triangle followed by one
second at zero repeats every four seconds. Setting the pause to zero makes
successive cycles meet directly.~~ *Amended: removed, see D-21. There is no pause:
the waveform is a pure, continuous triangle or square wave.*

## 3. The Fourier series

~~The user chooses a harmonic count N and selects Compute Fourier series.~~
The user chooses a harmonic count N from 1 to 20 with a slider, and the
approximation updates live whenever N or any waveform setting changes. There is
no Compute button. *Amended: see D-07, D-08.* The tool fits the series to one full
cycle ~~, including the pause,~~ and overlays the approximation on the original.
Harmonic n has frequency n·f, where f is the waveform's frequency. The waveform's
average value (the offset) is the DC component and does not count toward N. The
student cannot edit, switch on or switch off individual harmonics: N is their only
control over the series (*see D-09*).

When a waveform is picked, the settings start at amplitude 1, offset 0, frequency
1 Hz and N = 7 (*see D-23*). Switching between triangle and square resets every
setting to these defaults (*see D-24*).

A Clear button puts everything back to the opening state: the square wave with the defaults (*Amended: see D-10, D-28*).

### Equation on demand (increment 2)

A "Show equation" button opens a panel over the graph showing the Fourier series
formula for the current waveform, both in general form and with the current numbers
filled in. It follows the sliders live. Pressing the button again hides it.
*Amended: see D-36.*

## 4. Explore individual harmonics

*Amended: removed, see D-09.*

~~For each harmonic, the user can inspect its frequency, edit its amplitude
and phase, and enable or disable its contribution. Each edit immediately
updates the approximation. Disabling a harmonic preserves its settings so
the user can switch it back on and compare the curves. With all harmonics
disabled, the approximation is a horizontal line at the average value.~~

## 5. Compare harmonic counts

The student keeps the same waveform and moves N up or down, and the approximation
follows live. For example, with a square wave, the student starts with the
fundamental alone, then goes to 3 and then 5 harmonics and watches the corners
sharpen. The overshoot near the jumps (Gibbs phenomenon) stays visible. ~~...compute
five harmonics and toggle the third harmonic to see its contribution...~~
*Amended: see D-07, D-09.*
