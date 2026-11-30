// Equation panel e2e tests (docs/test-procedures-increment-2.md): #63, #64, #65, #66, #67, #68, #69.
// Every test runs in both Playwright projects (desktop with mouse, phone with touch) and starts from a
// fresh load of '/'. Expected strings come from plan section 3 (docs/implementation-plan-increment-2.md).
import { test, expect } from '@playwright/test';
import {
  DEFAULTS,
  MINUS,
  chooseShape,
  dragSlider,
  expectState,
  expectedTitle,
  expectedValues,
  nextFrames,
  openEquation,
  pointerMode,
  pressClear,
  readEquation,
  readState,
  setValue,
  toggleEquation,
  waitForFirstRender,
} from './helpers.js';

const GENERAL = {
  square: ['x(t) = c + (4A/π) ·', 'Σ sin(2π·k·f·t) / k'],
  triangle: [`x(t) = c ${MINUS} (8A/π²) ·`, 'Σ cos(2π·k·f·t) / k²'],
  trapezoid: ['x(t) = c + (4A/π) ·', 'Σ [sin(kπ/8) / (kπ/8)] · sin(2π·k·f·t) / k'],
};
const NOTE = 'k = 1, 3, 5 … ≤ N (odd harmonics only)';
const TERM = new RegExp(`^[+${MINUS}] \\d+\\.\\d\\d·(sin|cos)\\(2π·\\d+\\.\\d·t\\)$`);

/** Waits (polling) until the panel's text satisfies `pick(equation)` equal to `want`. */
async function expectEquation(page, pick, want, message) {
  await expect.poll(async () => pick(await readEquation(page)), { message }).toEqual(want);
}

/** Sets sliders with `input` events, then waits for the whole explorer and the panel title to agree. */
async function setSettings(page, shape, values) {
  for (const [id, v] of Object.entries(values)) await setValue(page, id, v);
  await expectState(page, { shape, ...values });
  // The panel is only filled in while it is open (a closed panel is never rendered).
  if ((await readEquation(page)).open) {
    await expectEquation(page, (e) => e.title, expectedTitle(shape, values.harmonics ?? DEFAULTS.harmonics), 'panel title');
  }
}

const stateWithoutRenders = async (page) => {
  const s = await readState(page);
  delete s.data.renders;
  return s;
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await waitForFirstRender(page);
});

test('TO #63 The equation button opens and closes the equation panel', async ({ page }, testInfo) => {
  // On load: closed.
  let eq = await readEquation(page);
  expect(eq.toggleText).toBe('Show equation');
  expect(eq.expanded).toBe('false');
  expect(eq.hidden).toBe(true);
  await expect(page.locator('#equation-panel')).toBeHidden();

  // First press: open, inside the top of the graph card.
  await toggleEquation(page, testInfo);
  await expect(page.locator('#equation-toggle')).toHaveText('Hide equation');
  await expect(page.locator('#equation-toggle')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#equation-panel')).toBeVisible();
  const card = await page.locator('#graph-card').boundingBox();
  const panel = await page.locator('#equation-panel').boundingBox();
  expect(panel.x, 'panel left inside the card').toBeGreaterThanOrEqual(card.x - 1);
  expect(panel.x + panel.width, 'panel right inside the card').toBeLessThanOrEqual(card.x + card.width + 1);
  expect(panel.y, 'panel at the top of the card').toBeGreaterThanOrEqual(card.y - 1);
  expect(panel.y, 'panel at the top of the card').toBeLessThan(card.y + card.height / 2);
  expect(panel.y + panel.height, 'panel bottom inside the card').toBeLessThanOrEqual(card.y + card.height + 1);

  // Second press: closed again.
  await toggleEquation(page, testInfo);
  await expect(page.locator('#equation-toggle')).toHaveText('Show equation');
  await expect(page.locator('#equation-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#equation-panel')).toBeHidden();

  // Keyboard: Enter toggles once, Space toggles once.
  await page.locator('#equation-toggle').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#equation-toggle')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#equation-panel')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.locator('#equation-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#equation-panel')).toBeHidden();
  await nextFrames(page);
  eq = await readEquation(page);
  expect(eq.open).toBe(false);

  // The toggle is at least 44 x 44, in view and inside the graph card.
  const toggle = await page.locator('#equation-toggle').boundingBox();
  const viewport = page.viewportSize();
  expect(toggle.width).toBeGreaterThanOrEqual(44);
  expect(toggle.height).toBeGreaterThanOrEqual(44);
  expect(toggle.x).toBeGreaterThanOrEqual(0);
  expect(toggle.y).toBeGreaterThanOrEqual(0);
  expect(toggle.x + toggle.width).toBeLessThanOrEqual(viewport.width);
  expect(toggle.y + toggle.height).toBeLessThanOrEqual(viewport.height);
  expect(toggle.x).toBeGreaterThanOrEqual(card.x - 1);
  expect(toggle.x + toggle.width).toBeLessThanOrEqual(card.x + card.width + 1);
  expect(toggle.y).toBeGreaterThanOrEqual(card.y - 1);
  expect(toggle.y + toggle.height).toBeLessThanOrEqual(card.y + card.height + 1);
  await expect(page.locator('#graph-card #equation-toggle')).toHaveCount(1);
});

test('TO #64 The panel shows the general Fourier series formula for the current waveform', async ({ page }, testInfo) => {
  await openEquation(page, testInfo);
  const generals = [];
  for (const shape of ['square', 'triangle', 'trapezoid']) {
    if (shape !== 'square') await chooseShape(page, testInfo, shape);
    await expectEquation(page, (e) => e.generalParts, GENERAL[shape], `general formula for ${shape}`);
    const eq = await readEquation(page);
    expect(eq.general).toBe(GENERAL[shape].join(' '));
    expect(eq.note).toBe(NOTE);
    expect(eq.title).toBe(expectedTitle(shape, 7));
    for (const symbol of ['A', 'f', 'c', 'Σ']) expect(eq.general, `${shape} formula has ${symbol}`).toContain(symbol);
    generals.push(eq.general);
  }
  expect(new Set(generals).size, 'three different formulas').toBe(3);
});

test('TO #65 The written-out series matches the approximation on the graph term by term', async ({ page }, testInfo) => {
  await openEquation(page, testInfo);

  // Defaults on Square.
  let eq = await readEquation(page);
  expect(eq.head).toBe('x(t) = 0.0');
  expect(eq.terms).toEqual([
    '+ 1.27·sin(2π·1.0·t)',
    '+ 0.42·sin(2π·3.0·t)',
    '+ 0.25·sin(2π·5.0·t)',
    '+ 0.18·sin(2π·7.0·t)',
  ]);
  expect(eq.values).toBe(expectedValues(DEFAULTS));

  // Triangle with A 2.5, offset -0.7, f 3.0, N 5.
  await chooseShape(page, testInfo, 'triangle');
  await setSettings(page, 'triangle', { amplitude: 2.5, offset: -0.7, frequency: 3, harmonics: 5 });
  eq = await readEquation(page);
  expect(eq.head).toBe(`x(t) = ${MINUS}0.7`);
  expect(eq.terms).toHaveLength(3);
  expect(eq.terms[0]).toBe(`${MINUS} 2.03·cos(2π·3.0·t)`);
  expect(eq.terms[1]).toBe(`${MINUS} 0.23·cos(2π·9.0·t)`);
  expect(eq.terms[2]).toBe(`${MINUS} 0.08·cos(2π·15.0·t)`);
  expect(eq.values).toBe(expectedValues({ amplitude: 2.5, offset: -0.7, frequency: 3 }));

  // Trapezoid at N = 20: ten terms.
  await chooseShape(page, testInfo, 'trapezoid');
  await setSettings(page, 'trapezoid', { harmonics: 20 });
  eq = await readEquation(page);
  expect(eq.head).toBe('x(t) = 0.0');
  expect(eq.terms).toHaveLength(10);
  expect(eq.terms[0]).toBe('+ 1.24·sin(2π·1.0·t)');
  expect(eq.terms.at(-1)).toMatch(/·sin\(2π·19\.0·t\)$/);
  for (const term of eq.terms) expect(term).toMatch(TERM);

  // No "-0.00" and no ASCII hyphen-minus anywhere in the panel.
  for (const shape of ['square', 'triangle', 'trapezoid']) {
    await chooseShape(page, testInfo, shape);
    await setSettings(page, shape, { harmonics: 20 });
    const text = await page.locator('#equation-panel').innerText();
    expect(text, `${shape}: no -0.00`).not.toMatch(/[-−]0\.00/);
    expect(text, `${shape}: no ASCII minus`).not.toContain('-');
  }
});

test('TO #66 The equation follows every change live while the panel is open', async ({ page }, testInfo) => {
  await openEquation(page, testInfo);

  // Record every distinct text of #equation-series, and check title and values at each step.
  await page.evaluate(() => {
    const el = document.getElementById('equation-series');
    window.__series = [el.textContent];
    new MutationObserver(() => {
      if (window.__series.at(-1) !== el.textContent) window.__series.push(el.textContent);
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });
  const resetRecording = () => page.evaluate(() => { window.__series = [document.getElementById('equation-series').textContent]; });

  const checkConsistent = async (label) => {
    const [state, eq] = [await readState(page), await readEquation(page)];
    const n = Number(state.inputs.harmonics);
    expect(eq.title, `${label}: title N`).toBe(expectedTitle('square', n));
    expect(eq.values, `${label}: values line`).toBe(
      expectedValues({
        amplitude: Number(state.inputs.amplitude),
        offset: Number(state.inputs.offset),
        frequency: Number(state.inputs.frequency),
      }),
    );
    expect(eq.terms, `${label}: term count follows N`).toHaveLength(Math.ceil(n / 2));
  };

  for (const [id, target] of [['amplitude', 5], ['harmonics', 20]]) {
    await resetRecording();
    await dragSlider(page, testInfo, id, target, {
      steps: 12,
      onMove: async () => {
        await nextFrames(page);
        await checkConsistent(`during #${id} drag`);
      },
    });
    const seen = await page.evaluate(() => window.__series);
    expect(seen.length, `distinct series texts during the #${id} drag`).toBeGreaterThanOrEqual(4);
    await checkConsistent(`after #${id} drag`);
  }
  expect((await readEquation(page)).terms).toHaveLength(10);

  // Switching waveform changes the general formula.
  const before = (await readEquation(page)).general;
  await chooseShape(page, testInfo, 'triangle');
  await expectEquation(page, (e) => e.generalParts, GENERAL.triangle, 'general after switching');
  expect((await readEquation(page)).general).not.toBe(before);

  // Latency: from an `input` event to the panel text changing, under 100 ms.
  await chooseShape(page, testInfo, 'square');
  await expectEquation(page, (e) => e.generalParts, GENERAL.square, 'back on square');
  const times = await page.evaluate(async () => {
    const series = document.getElementById('equation-series');
    const input = document.getElementById('amplitude');
    const out = [];
    for (let i = 0; i < 10; i++) {
      const before = series.textContent;
      const done = new Promise((resolve) => {
        const mo = new MutationObserver(() => {
          if (series.textContent !== before) {
            mo.disconnect();
            resolve(performance.now());
          }
        });
        mo.observe(series, { childList: true, characterData: true, subtree: true });
      });
      input.value = (2 + i * 0.3).toFixed(1); // always a new value, so the text always changes
      const t0 = performance.now();
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const t1 = await Promise.race([done, new Promise((resolve) => setTimeout(() => resolve(Infinity), 2000))]);
      out.push(t1 - t0);
    }
    return out;
  });
  const worst = Math.max(...times);
  expect(worst, `worst input-to-panel latency in ms: ${times.map((t) => t.toFixed(0)).join(', ')}`).toBeLessThan(100);
});

test('TO #67 Opening or closing the equation panel changes nothing else', async ({ page }, testInfo) => {
  const custom = { amplitude: 3.3, offset: 0.4, frequency: 2.2, harmonics: 9 };
  for (const [id, v] of Object.entries(custom)) await setValue(page, id, v);
  await expectState(page, { shape: 'square', ...custom });
  const closed = await stateWithoutRenders(page);

  await openEquation(page, testInfo);
  await nextFrames(page);
  expect(await stateWithoutRenders(page)).toEqual(closed);

  // Sliders keep working with the panel open.
  await dragSlider(page, testInfo, 'frequency', 3, { steps: 8 });
  await expectState(page, { shape: 'square', ...custom, frequency: 3 });
  const open = await stateWithoutRenders(page);

  await toggleEquation(page, testInfo);
  await expect(page.locator('#equation-panel')).toBeHidden();
  await nextFrames(page);
  expect(await stateWithoutRenders(page)).toEqual(open);
  await expectState(page, { shape: 'square', ...custom, frequency: 3 });

  // Radios keep working with the panel open (and the choice resets to the defaults, as always).
  await openEquation(page, testInfo);
  await chooseShape(page, testInfo, 'triangle');
  await expectState(page, { ...DEFAULTS, shape: 'triangle' });
  await expect(page.locator('#equation-toggle')).toHaveAttribute('aria-expanded', 'true');

  // No interactive element inside the panel.
  const interactive = await page.evaluate(
    () =>
      document.querySelectorAll(
        '#equation-panel input, #equation-panel button, #equation-panel a, #equation-panel select, #equation-panel textarea, #equation-panel [tabindex], #equation-panel [role="button"]',
      ).length,
  );
  expect(interactive).toBe(0);
});

test('TO #68 Clear and switching waveform keep the panel open or closed and update its content', async ({ page }, testInfo) => {
  await openEquation(page, testInfo);

  // 1. Change settings, then Clear: still open, on the Square defaults.
  await setSettings(page, 'square', { amplitude: 4.4, offset: -1.1, frequency: 5.5, harmonics: 12 });
  await pressClear(page, testInfo);
  await expectState(page, DEFAULTS);
  await expectEquation(page, (e) => e.title, expectedTitle('square', 7), 'title after Clear');
  let eq = await readEquation(page);
  expect(eq.open).toBe(true);
  expect(eq.values).toBe('With the current values (A 1.0, offset 0.0, f 1.0 Hz):');
  expect(eq.generalParts).toEqual(GENERAL.square);
  await expect(page.locator('#equation-panel')).toBeVisible();

  // 2. Change settings, switch to Trapezoid: still open, trapezoid defaults.
  await setSettings(page, 'square', { amplitude: 4.4, offset: -1.1, frequency: 5.5, harmonics: 12 });
  await chooseShape(page, testInfo, 'trapezoid');
  await expectState(page, { ...DEFAULTS, shape: 'trapezoid' });
  await expectEquation(page, (e) => e.title, expectedTitle('trapezoid', 7), 'title after switching');
  eq = await readEquation(page);
  expect(eq.open).toBe(true);
  expect(eq.values).toBe('With the current values (A 1.0, offset 0.0, f 1.0 Hz):');
  expect(eq.generalParts).toEqual(GENERAL.trapezoid);
  await expect(page.locator('#equation-panel')).toBeVisible();

  // 3. Closed: Clear and switching waveform leave it closed.
  await toggleEquation(page, testInfo);
  await expect(page.locator('#equation-panel')).toBeHidden();
  await setValue(page, 'amplitude', 6);
  await pressClear(page, testInfo);
  await expectState(page, DEFAULTS);
  await chooseShape(page, testInfo, 'triangle');
  await expectState(page, { ...DEFAULTS, shape: 'triangle' });
  await nextFrames(page);
  eq = await readEquation(page);
  expect(eq.open).toBe(false);
  expect(eq.expanded).toBe('false');
  expect(eq.toggleText).toBe('Show equation');
  await expect(page.locator('#equation-panel')).toBeHidden();

  // Reopening shows the current waveform at once.
  await toggleEquation(page, testInfo);
  await expectEquation(page, (e) => e.generalParts, GENERAL.triangle, 'content on reopening');
});

test('TO #69 The equation panel is readable on a phone and a long series scrolls inside it', async ({ page }, testInfo) => {
  const phone = pointerMode(testInfo) === 'touch';
  await chooseShape(page, testInfo, 'trapezoid');
  await setSettings(page, 'trapezoid', { harmonics: 20 });
  const pageBefore = await page.evaluate(() => document.scrollingElement.scrollHeight);
  await openEquation(page, testInfo);
  await expectEquation(page, (e) => e.terms.length, 10, 'ten terms');
  await nextFrames(page);

  const m = await page.evaluate(() => {
    const panel = document.getElementById('equation-panel');
    const card = document.getElementById('graph-card');
    const fonts = [...panel.querySelectorAll('*')]
      .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
      .map((el) => parseFloat(getComputedStyle(el).fontSize));
    return {
      scrollHeight: panel.scrollHeight,
      clientHeight: panel.clientHeight,
      scrollWidth: panel.scrollWidth,
      clientWidth: panel.clientWidth,
      minFont: Math.min(...fonts),
      fontCount: fonts.length,
      panelHeight: panel.getBoundingClientRect().height,
      cardHeight: card.getBoundingClientRect().height,
      pageHeight: document.scrollingElement.scrollHeight,
      scrollY: window.scrollY,
    };
  });
  expect(m.fontCount, 'text elements measured').toBeGreaterThan(0);
  expect(m.minFont, 'smallest font size in the panel').toBeGreaterThanOrEqual(11);
  expect(m.scrollWidth, 'no horizontal overflow').toBeLessThanOrEqual(m.clientWidth);
  expect(m.pageHeight, 'the panel does not change the page height').toBe(pageBefore);
  expect(m.scrollY).toBe(0);

  if (phone) {
    expect(m.scrollHeight, 'a long series overflows the panel').toBeGreaterThan(m.clientHeight);

    // Scroll the panel to the bottom with a real touch swipe.
    const box = await page.locator('#equation-panel').boundingBox();
    // A finger swipe upwards, as raw touch events (Input.synthesizeScrollGesture does not scroll an
    // overflow element under Playwright's mobile emulation).
    const client = await page.context().newCDPSession(page);
    const x = Math.round(box.x + box.width / 2);
    const y0 = Math.round(box.y + box.height - 20);
    const point = (yy) => [{ x, y: yy, id: 1, radiusX: 8, radiusY: 8, force: 1 }];
    for (let swipe = 0; swipe < 3; swipe++) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(y0) });
      for (let i = 1; i <= 10; i++) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(y0 - i * 18) });
        await nextFrames(page);
      }
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await expect
      .poll(() => page.locator('#equation-panel').evaluate((el) => el.scrollTop + el.clientHeight >= el.scrollHeight - 1))
      .toBe(true);

    // The last term is visible inside the panel.
    const last = await page.locator('#equation-series .eq-term').last().boundingBox();
    const panelBox = await page.locator('#equation-panel').boundingBox();
    expect(last.y, 'last term top inside the panel').toBeGreaterThanOrEqual(panelBox.y - 1);
    expect(last.y + last.height, 'last term bottom inside the panel').toBeLessThanOrEqual(panelBox.y + panelBox.height + 1);

    // The page itself did not scroll or grow.
    const after = await page.evaluate(() => ({ y: window.scrollY, h: document.scrollingElement.scrollHeight }));
    expect(after.y).toBe(0);
    expect(after.h).toBe(pageBefore);
  } else {
    expect(m.panelHeight, 'panel at most half the graph card height').toBeLessThanOrEqual(m.cardHeight / 2 + 1);
  }
});
