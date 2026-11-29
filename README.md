# Fourier Waveform Explorer

An interactive tool for students learning Fourier series. Pick a triangle or square
wave, shape it with amplitude, offset and frequency, choose how many harmonics to
use, and watch the Fourier series approximation match the original, live, on one
graph. It runs in the browser on PCs, tablets and phones, and is delivered as a
static website on GitHub Pages.

## Documents

- [Functional specification](docs/functional-spec.md), the agreed spec with amendments marked
- [Decisions log](docs/decisions.md), every decision from problem discovery, plus parked topics
- [UI first cut](docs/ui/ui-proposal.md), the agreed screen and wireframes ([gallery](docs/ui/index.html) to open locally)

## Backlog

### MVP

- #1 Epic: Set up the original waveform
  - #3 Choose a triangle or square wave
  - #4 Adjust amplitude, offset and frequency
- #2 Epic: Explore the Fourier approximation
  - #5 Set the number of harmonics and see the approximation live
  - #6 Compare the original and the approximation on one graph
  - #7 Clear and start over
  - #9 See the period and DC value at a glance (UI)
- #8 Use the explorer on a phone, tablet or PC
- #10 Layout that fits my screen (UI)

### Increment 2

- #1 Epic: Set up the original waveform
  - #55 Choose a trapezoid wave
- #2 Epic: Explore the Fourier approximation
  - #56 Show the Fourier series equation on demand

See the [issues](https://github.com/truffio/fourier-waveform-explorer/issues) and the [MVP milestone](https://github.com/truffio/fourier-waveform-explorer/milestones) for details.

## Development

The site is plain HTML, CSS and JavaScript (ES modules) in `site/`, published as is, with no
build step and no runtime dependencies. `package.json` only holds the test tools. Node 20 or
later is needed.

```sh
npm install                      # test tools only (@playwright/test)
npx playwright install chromium  # the one browser the tests use
npm run serve                    # static server on http://localhost:8080 serving site/ (PORT=... to change)
npm run test:unit                # unit tests, Node's built-in runner (tests/unit)
npx playwright test              # e2e tests, desktop and phone projects; starts its own server on port 4173
```

Open the explorer through a static server (`npm run serve`, or any other). Opening
`site/index.html` directly from disk won't work, because browsers block ES modules on `file://`.
All asset paths in `site/` are relative, because GitHub Pages serves the site under
`/fourier-waveform-explorer/`.

| Path | What it is |
|---|---|
| `site/index.html`, `site/style.css` | The page and its layout |
| `site/js/app.js` | Entry module: wires the store to the controls and the graph |
| `site/js/state.js` | Settings, defaults, ranges, shape switching and Clear |
| `site/js/fourier.js` | Ideal waveforms and their closed-form Fourier series |
| `site/js/plot.js` | Canvas graph renderer |
| `site/js/format.js` | Number formatting and the readout text |
| `site/js/controls.js` | Inputs to state, and state back to the inputs |
| `scripts/serve.js` | Zero-dependency static server for development and tests |
| `tests/unit/`, `tests/e2e/` | Unit tests (node:test) and end-to-end tests (Playwright, Chromium) |
