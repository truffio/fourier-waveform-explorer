// User-flow e2e tests (docs/test-procedures.md): #11, #12, #13, #17, #20, #24, #31, #32, #38, #39.
// Every test runs in both Playwright projects (desktop with mouse, phone with touch) and starts from a
// fresh load of '/'.
import { test, expect } from '@playwright/test';
import { RANGES } from '../../site/js/state.js';
import {
  DEFAULTS,
  MINUS,
  chooseShape,
  dragSlider,
  expectState,
  fmtReadout,
  graph,
  nextFrames,
  pressClear,
  renders,
  setByKeyboard,
  setValue,
  waitForFirstRender,
  waitForRender,
} from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await waitForFirstRender(page);
});

test('TO #11 Explorer opens on the square wave with the default settings', async ({ page }) => {
  await expect(page.locator('#shape-square')).toBeChecked();
  await expect(page.locator('#amplitude')).toHaveValue('1');
  await expect(page.locator('#offset')).toHaveValue('0');
  await expect(page.locator('#frequency')).toHaveValue('1');
  await expect(page.locator('#harmonics')).toHaveValue('7');
  await expect(page.locator('#amplitude-value')).toHaveText('1.0');
  await expect(page.locator('#offset-value')).toHaveText('0.0');
  await expect(page.locator('#frequency-value')).toHaveText('1.0 Hz');
  await expect(page.locator('#harmonics-value')).toHaveText('7');
  expect(await renders(page)).toBeGreaterThanOrEqual(1);
  await expectState(page, DEFAULTS);
});

test('TO #12 Student can switch between triangle and square and see the right shape', async ({ page }, testInfo) => {
  await chooseShape(page, testInfo, 'triangle');
  await expect(page.locator('#shape-triangle')).toBeChecked();
  await expect(graph(page)).toHaveAttribute('data-shape', 'triangle');
  await expect(page.locator('input[name="shape"]:checked')).toHaveCount(1);

  await chooseShape(page, testInfo, 'square');
  await expect(page.locator('#shape-square')).toBeChecked();
  await expect(graph(page)).toHaveAttribute('data-shape', 'square');
  await expect(page.locator('input[name="shape"]:checked')).toHaveCount(1);
  await expect(page.locator('#shape-triangle')).not.toBeChecked();

  // Increment 2: exactly one of three radios is checked, also with the trapezoid.
  await expect(page.locator('input[name="shape"]')).toHaveCount(3);
  await chooseShape(page, testInfo, 'trapezoid');
  await expect(page.locator('#shape-trapezoid')).toBeChecked();
  await expect(page.locator('input[name="shape"]:checked')).toHaveCount(1);
  await expect(page.locator('#shape-square')).not.toBeChecked();
  await expect(graph(page)).toHaveAttribute('data-shape', 'trapezoid');
});

test('TO #13 Switching waveform resets all settings to the defaults', async ({ page }, testInfo) => {
  const custom = { amplitude: 4.2, offset: -1.3, frequency: 6.5, harmonics: 15 };
  for (const [id, v] of Object.entries(custom)) await setValue(page, id, v);
  await expectState(page, { shape: 'square', ...custom });

  await chooseShape(page, testInfo, 'triangle');
  await expectState(page, { ...DEFAULTS, shape: 'triangle' });

  // Switching back to Square resets the defaults again.
  for (const [id, v] of Object.entries(custom)) await setValue(page, id, v);
  await expectState(page, { shape: 'triangle', ...custom });
  await chooseShape(page, testInfo, 'square');
  await expectState(page, DEFAULTS);
});

test('TO #17 Sliders stay within their ranges, move in 0.1 steps and show their value', async ({ page }) => {
  for (const [id, range] of Object.entries(RANGES)) {
    const attrs = await page.locator(`#${id}`).evaluate((el) => ({
      min: Number(el.min),
      max: Number(el.max),
      step: Number(el.step),
    }));
    expect(attrs, `#${id} min/max/step`).toEqual(range);
  }

  const ids = ['amplitude', 'offset', 'frequency', 'harmonics'];
  const atEnd = ['10.0', '2.0', '10.0 Hz', '20'];
  const atHome = ['0.0', `${MINUS}2.0`, '1.0 Hz', '1'];
  for (let i = 0; i < ids.length; i++) {
    const input = page.locator(`#${ids[i]}`);
    await input.focus();
    await page.keyboard.press('End');
    await expect(input).toHaveValue(String(RANGES[ids[i]].max));
    await expect(page.locator(`#${ids[i]}-value`)).toHaveText(atEnd[i]);
    await page.keyboard.press('Home');
    await expect(input).toHaveValue(String(RANGES[ids[i]].min));
    await expect(page.locator(`#${ids[i]}-value`)).toHaveText(atHome[i]);
  }

  // Frequency to 3.7 Hz with the arrow keys (it is at 1.0 after Home): 27 steps of 0.1.
  await setByKeyboard(page, 'frequency', 3.7);
  await expect(page.locator('#frequency-value')).toHaveText('3.7 Hz');
  await expect(page.locator('#frequency')).toHaveValue('3.7');
});

test('TO #20 Harmonics slider sets N from 1 to 20 and the approximation follows live', async ({ page }) => {
  for (const n of [1, 20, 5]) {
    const before = await renders(page);
    await setByKeyboard(page, 'harmonics', n);
    await expect(page.locator('#harmonics')).toHaveValue(String(n));
    await expect(page.locator('#harmonics-value')).toHaveText(String(n));
    await expect(graph(page)).toHaveAttribute('data-harmonics', String(n));
    expect(await waitForRender(page, before), `renders after N=${n}`).toBeGreaterThan(before);
  }

  // N can't go below 1 or above 20.
  const input = page.locator('#harmonics');
  await input.focus();
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowRight');
  await expect(input).toHaveValue('20');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowLeft');
  await expect(input).toHaveValue('1');
  await expect(graph(page)).toHaveAttribute('data-harmonics', '1');
});

test('TO #24 Students cannot edit or switch individual harmonics', async ({ page }) => {
  const counts = await page.evaluate(() => {
    const interactive = document.querySelectorAll(
      'input, button, select, textarea, a[href], area[href], summary, [contenteditable], [tabindex], [role="button"], [role="checkbox"], [role="switch"], [role="slider"]',
    );
    return {
      total: interactive.length,
      radios: document.querySelectorAll('input[type="radio"]').length,
      ranges: document.querySelectorAll('input[type="range"]').length,
      buttons: document.querySelectorAll('button').length,
      otherInputs: document.querySelectorAll('input:not([type="radio"]):not([type="range"])').length,
      buttonIds: [...document.querySelectorAll('button')].map((b) => b.id).sort(),
    };
  });
  expect(counts).toEqual({
    total: 9,
    radios: 3,
    ranges: 4,
    buttons: 2,
    otherInputs: 0,
    buttonIds: ['clear', 'equation-toggle'],
  });
});

test('TO #31 Clear returns the explorer to its opening state from any state', async ({ page }, testInfo) => {
  await chooseShape(page, testInfo, 'triangle');
  for (const [id, v] of Object.entries({ amplitude: 6, offset: 1.1, frequency: 8.8, harmonics: 3 })) {
    await setValue(page, id, v);
  }
  await expectState(page, { shape: 'triangle', amplitude: 6, offset: 1.1, frequency: 8.8, harmonics: 3 });
  await pressClear(page, testInfo);
  await expectState(page, DEFAULTS);

  // Again with Square and other values.
  for (const [id, v] of Object.entries({ amplitude: 9.3, offset: -2, frequency: 2.4, harmonics: 20 })) {
    await setValue(page, id, v);
  }
  await expectState(page, { shape: 'square', amplitude: 9.3, offset: -2, frequency: 2.4, harmonics: 20 });
  await pressClear(page, testInfo);
  await expectState(page, DEFAULTS);
});

test('TO #32 Clear acts at once with no confirmation', async ({ page }, testInfo) => {
  const dialogs = [];
  page.on('dialog', async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  await setValue(page, 'amplitude', 5.5);
  await expectState(page, { amplitude: 5.5 });
  await pressClear(page, testInfo);
  await expect(page.locator('#amplitude')).toHaveValue('1');
  await expectState(page, DEFAULTS);
  await nextFrames(page);
  expect(dialogs).toEqual([]);
});

test('TO #38 The readout shows the correct period (two decimals) and DC value (one decimal)', async ({ page }) => {
  // Secondary, end to end: frequency 4.0 and offset -1.4.
  await setValue(page, 'frequency', 4);
  await setValue(page, 'offset', -1.4);
  await expect(page.locator('#readout')).toHaveText(`Period T = 0.25 s · DC = ${MINUS}1.4`);

  // Amplitude and N don't change the text.
  await setValue(page, 'amplitude', 7.3);
  await setValue(page, 'harmonics', 12);
  await expectState(page, { amplitude: 7.3, offset: -1.4, frequency: 4, harmonics: 12 });
  await expect(page.locator('#readout')).toHaveText(`Period T = 0.25 s · DC = ${MINUS}1.4`);

  for (const [f, period] of [[1, '1.00'], [2, '0.50'], [3, '0.33'], [10, '0.10']]) {
    await setValue(page, 'frequency', f);
    await setValue(page, 'offset', 0);
    await expect(page.locator('#readout')).toHaveText(`Period T = ${period} s · DC = 0.0`);
    expect(fmtReadout(f, 0)).toBe(`Period T = ${period} s · DC = 0.0`);
  }
});

test('TO #39 The readout updates live and is visible on every device', async ({ page }, testInfo) => {
  // Collect every distinct readout text during the drag.
  await page.evaluate(() => {
    const el = document.getElementById('readout');
    window.__readouts = [el.textContent];
    new MutationObserver(() => {
      if (window.__readouts.at(-1) !== el.textContent) window.__readouts.push(el.textContent);
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });

  await dragSlider(page, testInfo, 'frequency', 10, { steps: 12 });
  await expect(page.locator('#frequency')).toHaveValue('10');
  await expect(page.locator('#readout')).toHaveText(fmtReadout(10, 0));
  await expect(page.locator('#readout')).toContainText('Period T = 0.10 s');

  const seen = await page.evaluate(() => window.__readouts);
  expect(seen[0]).toBe('Period T = 1.00 s · DC = 0.0');
  expect(seen.length, `distinct readouts during the drag: ${seen.join(' | ')}`).toBeGreaterThanOrEqual(4);

  // Fully visible without scrolling.
  await page.evaluate(() => window.scrollTo(0, 0));
  const box = await page.locator('#readout').boundingBox();
  const viewport = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
});
