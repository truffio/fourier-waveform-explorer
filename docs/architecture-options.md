# Architecture options: Fourier Waveform Explorer

*2026-11-29. Based on `docs/functional-spec.md`, `docs/decisions.md` (D-01 to D-29), features #3 to #10 and `docs/ui/ui-proposal.md`.*

## Spec summary and drivers

A single-screen web tool for students: pick a triangle or square wave, set amplitude, offset and
frequency, choose 1 to 20 harmonics, and watch the Fourier series overlay the original, live.
No accounts, no saving, no server.

Most of the spec doesn't affect the architecture. These parts do:

| # | Driver | Source | What it rules out or demands |
|---|---|---|---|
| 1 | **Static website on GitHub Pages** | D-25 | No server code and no database. Everything runs in the student's browser. The site is a folder of HTML, CSS and JavaScript files. |
| 2 | **Phones, tablets and PCs; touch and mouse** | D-02, #8, #10 | A responsive web page (one that rearranges itself to the screen size) with large touch-friendly sliders. A native app is unnecessary: a browser covers iOS, Android and desktop. |
| 3 | **Live redraw while a slider moves** | D-07, #4, #5 | Recomputing and redrawing must take well under 16 ms (one screen refresh) on a mid-range phone. |
| 4 | **Computing the Fourier series** | §3, parked topic | Must be correct, including the visible overshoot at the jumps (PD-5). |
| 5 | **A precise, custom graph** | #6, D-17, D-27 | Quarter-cycle ticks labelled T/4 to T, ±A lines, a legend with N, axes that always fit the overshoot. Generic chart widgets need customising to do this. |

**About computing the series (driver 4).** You expected a library to do this. For these two
waveforms, a library isn't needed. Ideal square and triangle waves have exact, textbook formulas
for every harmonic. With the shapes as agreed (PD-8):

- square: `x(t) = offset + (4A/π) · Σ sin(2π·n·f·t) / n`, over odd n ≤ N
- triangle: `x(t) = offset − (8A/π²) · Σ cos(2π·n·f·t) / n²`, over odd n ≤ N

(Even harmonics are zero for both shapes.) That is about 20 lines of code and gives exact
coefficients, with no numerical error and no download. The worst case is 20 harmonics on about
1 500 plotted points. That is about 30 000 sine evaluations, under a millisecond even on a phone.
A general-purpose engine (sampling the waveform and running an FFT, a fast Fourier transform) only
earns its place if arbitrary shapes come back, such as the freehand drawing removed in D-03.
Option C does that.

## Assumptions

- **Who builds it:** AI agents under your review, through `/implementation-plan` and `/implement`. Whoever maintains it later reads JavaScript or TypeScript comfortably but isn't a front-end specialist.
- **Repository:** stays public, so GitHub Pages is free (it is public since 2026-11-29).
- **Traffic:** low, a class or a course at a time. GitHub Pages serves static files to any realistic number of students.
- **Browsers:** current versions of Safari (iOS and macOS), Chrome, Edge and Firefox. Old browsers are not supported.

There are no open questions that would change the recommendation.

---

## Option A: Simple, plain HTML and JavaScript, no build step

**In one sentence:** three hand-written files (`index.html`, `style.css`, `app.js`) that draw on a canvas, published as they are.

```mermaid
flowchart LR
  S[Sliders and waveform switch<br/>plain HTML inputs] -->|input event| M[fourier.js<br/>closed-form series]
  M --> R[render.js<br/>Canvas 2D drawing]
  R --> C[(Canvas on screen)]
  G[GitHub repo, main branch] -->|Pages publishes the folder as is| B[Student's browser]
```

**Components:**
- **HTML range inputs** for the sliders: native, accessible, and they work by touch on every phone, with CSS to enlarge the thumb.
- **Plain JavaScript modules**, using the browser's built-in ES modules. `fourier.js` holds the closed-form formulas, `render.js` draws the graph, and `app.js` wires inputs to redraws.
- **Canvas 2D** for the graph: built into every browser and fast enough to redraw on every slider move. The quarter-cycle ticks, ±A lines and legend are drawn by hand, about 200 lines of code.
- **CSS grid with one media query**: switches between the side panel on wide screens and layout A on phones (D-26).
- **Tests:** Node's built-in test runner for `fourier.js`, plus Playwright for the user-level procedures. Playwright drives real browsers and emulates iPhone and Android screens with touch.

**The hard parts:**
1. *Static hosting:* nothing to build, so Pages serves the repository folder directly.
2. *Devices:* native range inputs plus CSS, and the layout comes from a single CSS grid.
3. *Live redraw:* the closed form plus Canvas takes well under 16 ms.
4. *Computation:* the exact formulas, with no library.
5. *Custom graph:* fully hand-drawn, so every marker is exactly as agreed. The cost is that axis-scaling code is written by hand too.

**Data:** none. The only state is the current settings, held in memory. Nothing is saved (D-11).

**Running it:** GitHub Pages, **$0/month** (estimate: $0, since public repositories are free). Nothing to maintain except browser quirks.

**Building it:** the fastest of the three. Roughly 1 to 2 days of human effort, less with agents. Skills: basic HTML, CSS and JavaScript. Main unknown: slider feel on iOS Safari.

**Risks and limits:**
- No type checking, so mistakes show up only when the code runs.
- One person's or agent's style shapes the code.
- Splitting work across several parallel agents is harder without a module and test setup.
- Adding many features later becomes messy without structure.

**Path forward:** add a `package.json`, rename the files to `.ts` and add Vite, and you are at option B. `fourier.js` and `render.js` carry over almost unchanged.

---

## Option B: Balanced, TypeScript and Vite, deployed by GitHub Actions *(recommended)*

**In one sentence:** the same browser-only design as A, written in TypeScript with a standard build and test toolchain, and published to Pages automatically on every push.

```mermaid
flowchart LR
  subgraph Browser
    UI[controls.ts<br/>sliders, switch, Clear] --> ST[state.ts<br/>settings and defaults]
    ST --> FM[fourier.ts<br/>closed-form series]
    FM --> PL[plot.ts<br/>Canvas 2D renderer]
    ST --> PL
  end
  Dev[Push to main] --> CI[GitHub Actions:<br/>type-check, unit tests,<br/>Playwright, build] --> Pages[GitHub Pages]
  Pages --> Browser
```

**Components:**
- **TypeScript**: JavaScript with type checking, which catches whole classes of mistakes before the code runs. That helps when several agents write modules in parallel.
- **Vite**: the mainstream build tool. It gives instant reloads while developing, and turns the TypeScript into a small set of static files (about 20 KB) for Pages.
- **Modules with clear jobs:**
  - `state.ts`: the settings, defaults, Clear and waveform switching (D-23, D-24, D-28).
  - `fourier.ts`: pure maths, with no screen code.
  - `plot.ts`: the Canvas renderer, with its axis, marker and legend logic.
  - `controls.ts`: the inputs.

  Each can be built and tested on its own.
- **Canvas 2D, own renderer**, as in A. I considered a charting library: *uPlot* is tiny and fast, *Chart.js* is popular. Bending either one to draw quarter-cycle ticks labelled T/4 to T and the ±A lines takes about as much code as drawing them directly, and the result is harder to control.
- **Vitest** for unit tests. They check, for example, that the square series at N = 1 equals `4A/π·sin`, that the overshoot is about 9 % of the jump at high N, and that Clear restores the defaults.
- **Playwright** for end-to-end tests on emulated iPhone, Android and desktop screens, including touch drags on sliders. These carry out the test objectives.
- **GitHub Actions** runs type-check, tests and build, then publishes to Pages with GitHub's official Pages deploy action. If a test fails, nothing is published.

**The hard parts:**
1. *Static hosting:* the build output is plain static files, and Actions publishes them to Pages.
2. *Devices:* same as A, plus Playwright device emulation in every build to catch layout regressions on phones.
3. *Live redraw:* same as A. The redraw is scheduled once per screen refresh, so fast slider drags never pile up work.
4. *Computation:* closed form in `fourier.ts`, tested against known values. The function takes a waveform type, so a numerical engine could be added later behind the same function.
5. *Custom graph:* own renderer, with unit tests on the tick and axis-range calculations.

**Data:** none, as in A.

**Running it:** GitHub Pages plus Actions, **$0/month** (estimate: $0, since Actions minutes are free for public repositories). To watch: the Actions run on each push, and Dependabot alerts on the few development dependencies (Vite, Vitest, Playwright). The published site depends on none of them at run time.

**Building it:** roughly 2 to 3 days of human effort, less with agents. Skills: TypeScript and basic CSS. Unknowns: iOS Safari slider feel, and getting the canvas sharp on high-density screens (a well-known fix: scale by the screen's pixel ratio).

**Risks and limits:**
- A toolchain to keep up to date.
- Slightly more to understand than three plain files.
- No lock-in: everything is mainstream and open source, and the output is portable static files that any static host could serve.

**Path forward:** to reach C, add a UI framework around the existing modules. `fourier.ts`, `state.ts` and the tests carry over. `plot.ts` either stays or is swapped for D3.

---

## Option C: Ambitious, Svelte, a general Fourier engine and an installable app

**In one sentence:** a component-based app that can analyse any waveform numerically, installs on phones like an app, and is ready for the features discovery removed.

```mermaid
flowchart LR
  subgraph Browser
    SV[Svelte components<br/>controls, graph, readout] --> STR[Svelte stores<br/>settings and URL state]
    STR --> WG[waveform generators<br/>square, triangle, future shapes]
    WG --> FFT[Fourier engine<br/>sampling + FFT via fft.js]
    FFT --> D3[D3 scales + SVG plot]
    SW[Service worker<br/>offline and install]
  end
  CI[GitHub Actions] --> Pages[GitHub Pages]
```

**Components:**
- **Svelte with SvelteKit's static adapter**: a lightweight UI framework that still produces static files for Pages. It suits a project expected to grow many screens and panels.
- **General Fourier engine**: samples one cycle of any waveform and computes the coefficients with an FFT, using the *fft.js* library. This is the one place a library earns its keep: it would make freehand drawing (D-03) or per-harmonic editing (D-09) possible if they come back. It is cross-checked against the closed forms in tests.
- **D3 scales with SVG**: D3 is the standard visualisation toolkit. SVG makes every curve and marker a separate element, which simplifies hover details and accessibility.
- **PWA** (Progressive Web App): a service worker caches the site so it opens offline and can be added to a phone's home screen like an app.
- **Settings in the URL**, so a teacher can share a link that opens on, say, a triangle wave at 5 harmonics.
- Vitest, Playwright and Actions, as in B.

**The hard parts:**
1. *Static hosting:* the static adapter publishes to Pages.
2. *Devices:* same approach, plus installable on the home screen.
3. *Live redraw:* an FFT on 1 024 samples is fast, but SVG with about 1 500 points per curve redrawn on every move is noticeably heavier than Canvas on low-end phones. It needs care, for example fewer points while dragging.
4. *Computation:* numerical. There is a small sampling error near the jumps, which must be kept below what is visible.
5. *Custom graph:* D3 helps with scales, but the markers are still custom code.

**Data:** none on a server. The settings live in the URL.

**Running it:** **$0/month** (estimate). More dependencies to keep updated: Svelte, D3, fft.js and the service-worker tooling. Cached service workers can also serve students an old version after an update unless handled carefully.

**Building it:** roughly 1 to 2 weeks of human effort. Skills: Svelte, D3 and service workers. Unknowns: SVG performance on phones, and PWA update behaviour on iOS.

**Risks and limits:**
- About three times the effort of B, for capabilities the agreed spec explicitly removed: freehand drawing, per-harmonic editing and saving or sharing (D-03, D-09, D-11).
- More dependencies and more to maintain.
- Moderate lock-in to Svelte.

**Path forward:** this is the ceiling. Further growth would mean new features, such as a Fourier transform view or audio playback of the waveform.

---

## Comparison

| | A: Simple | B: Balanced | C: Ambitious |
|---|---|---|---|
| Fit to agreed requirements | Full | Full | Full, plus extras that were removed from scope |
| Static on GitHub Pages | Yes, no build | Yes, built by Actions | Yes, built by Actions |
| Time to first usable version | Shortest (1 to 2 days) | Short (2 to 3 days) | Long (1 to 2 weeks) |
| Running cost | $0 | $0 | $0 |
| Maintenance effort | Low | Low | Medium |
| Live redraw on phones | Fast | Fast | Needs care |
| Correctness of the series | Exact (closed form) | Exact (closed form), tested | Numerical, small sampling error |
| Automated testing | Possible, set up by hand | Built in, runs on every push | Built in |
| Suited to parallel agents | Low | High | High |
| Future features (new shapes, freehand) | Hard | Moderate (engine can be added behind `fourier.ts`) | Easy |
| Lock-in | None | None | Low to moderate (Svelte) |
| Overall risk | Low | Low | Medium |

## Recommendation: Option B

1. **It meets every agreed requirement at the same cost as A, which is $0.** It is static, exact and fast on phones.
2. **The tests and the automatic deploy pay for themselves in your workflow.** `/implement` runs parallel agents and executes the test objectives. TypeScript keeps their modules consistent, Playwright runs the phone and touch procedures, and Actions publishes to Pages only when the tests pass.
3. **No library is needed for the maths, but the door stays open.** `fourier.ts` can later hand some waveforms to a numerical engine without touching the rest.

**What would change my mind:**
- **Choose A** if you'd rather the code stay readable and editable with nothing but a text editor and no toolchain. For example, if it is a teaching artefact students should read, or no CI is wanted.
- **Choose C** if freehand drawing, per-harmonic editing, shareable links or a home-screen install come back into scope for the first version.

## First steps (option B)

1. Scaffold a Vite + TypeScript project at the repository root, with Vitest and Playwright, and set the base path to `/fourier-waveform-explorer/`, which Pages needs.
2. Add the GitHub Actions workflow (type-check, tests, build, publish), and switch the repository's Pages source to "GitHub Actions". Publish a placeholder page to prove the pipeline end to end.
3. Write `fourier.ts` with the closed-form square and triangle series, and its unit tests, before any screen code. It is the core of the product and the easiest part to verify.

## Decision

**Chosen: Option A (Simple)** on 2026-11-29 (D-30).

**Reasons:** simplicity comes first. The project is as much a trial of the skills workflow
(discovery, backlog, UI, test objectives, plan, implement) as an app, so the smallest thing that
fully meets the requirements is the right fit.

**Testing within A (D-33):** kept light. Node's built-in test runner checks the maths module, and
Playwright drives Chrome only (desktop size, and phone size with touch emulation) for a few
end-to-end checks. A `package.json` is needed only for the test tools. The site itself stays
three plain files, with nothing to build.

**Accepted risks:** no type checking; less structure for parallel agents; hand-written axis and
marker drawing.
