// Trapezoid e2e tests (docs/test-procedures-increment-2.md): #57, #58, #61, #62.
// Every test runs in both Playwright projects (desktop with mouse, phone with touch) and starts from a
// fresh load of '/'. The shape values themselves are checked in tests/unit/fourier.test.js.
import { test, expect } from '@playwright/test';
import {
  DEFAULTS,
  MINUS,
  SLIDER_IDS,
  chooseShape,
  dragSlider,
  expectState,
  fmtReadout,
  graph,
  nextFrames,
  pressClear,
  renders,
  setValue,
  waitForFirstRender,
} from './helpers.js';

const CUSTOM = { amplitude: 6, offset: 1.1, frequency: 8.8, harmonics: 3 };

async function setCustom(page, expectedShape) {
  for (const [id, v] of Object.entries(CUSTOM)) await setValue(page, id, v);
  await expectState(page, { shape: expectedShape, ...CUSTOM });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await waitForFirstRender(page);
});

test('TO #57 Student can choose the trapezoid as a third waveform and see its shape', async ({ page }, testInfo) => {
  await chooseShape(page, testInfo, 'trapezoid');
  await expect(page.locator('#shape-trapezoid')).toBeChecked();
  await expect(page.locator('#shape-square')).not.toBeChecked();
  await expect(page.locator('#shape-triangle')).not.toBeChecked();
  await expect(page.locator('input[name="shape"]')).toHaveCount(3);
  await expect(page.locator('input[name="shape"]:checked')).toHaveCount(1);
  await expect(graph(page)).toHaveAttribute('data-shape', 'trapezoid');
  await expectState(page, { ...DEFAULTS, shape: 'trapezoid' });

  // No edge-length control: 3 radios, 4 sliders and the buttons (Clear and the equation toggle).
  const counts = await page.evaluate(() => ({
    radios: document.querySelectorAll('#panel input[type="radio"]').length,
    ranges: document.querySelectorAll('#panel input[type="range"]').length,
    otherInputs: document.querySelectorAll('input:not([type="radio"]):not([type="range"])').length,
    panelButtons: [...document.querySelectorAll('#panel button')].map((b) => b.id),
    allButtons: [...document.querySelectorAll('button')].map((b) => b.id).sort(),
  }));
  expect(counts).toEqual({
    radios: 3,
    ranges: 4,
    otherInputs: 0,
    panelButtons: ['clear'],
    allButtons: ['clear', 'equation-toggle'],
  });
});

test('TO #58 Amplitude, offset, frequency and harmonics act on the trapezoid as on the other waveforms', async ({ page }, testInfo) => {
  await chooseShape(page, testInfo, 'trapezoid');
  await expectState(page, { ...DEFAULTS, shape: 'trapezoid' });

  const targets = { amplitude: 10, offset: 2, frequency: 10, harmonics: 20 };
  for (const id of SLIDER_IDS) {
    const before = await renders(page);
    let atLastMove = before;
    await dragSlider(page, testInfo, id, targets[id], {
      steps: 12,
      onMove: async () => {
        await nextFrames(page);
        atLastMove = await renders(page);
      },
    });
    // Measured before the pointer was released.
    expect(atLastMove - before, `#${id}: renders during the drag`).toBeGreaterThanOrEqual(4);
    await expect(page.locator(`#${id}`)).toHaveValue(String(targets[id]));
    await expect(graph(page)).toHaveAttribute(`data-${id}`, String(targets[id]));
  }
  await expectState(page, { shape: 'trapezoid', ...targets });

  // f = 4.0 and offset -1.4: the readout and the marker data follow.
  await setValue(page, 'frequency', 4);
  await setValue(page, 'offset', -1.4);
  await expectState(page, { shape: 'trapezoid', amplitude: 10, offset: -1.4, frequency: 4, harmonics: 20 });
  await expect(page.locator('#readout')).toHaveText(`Period T = 0.25 s · DC = ${MINUS}1.4`);
  expect(fmtReadout(4, -1.4)).toBe(`Period T = 0.25 s · DC = ${MINUS}1.4`);
  await expect(graph(page)).toHaveAttribute('data-offset', '-1.4');
  await expect(graph(page)).toHaveAttribute('data-frequency', '4');
});

test('TO #61 Switching to or from the trapezoid, and Clear, return to the defaults', async ({ page }, testInfo) => {
  // 1. Square -> settings -> Trapezoid.
  await setCustom(page, 'square');
  await chooseShape(page, testInfo, 'trapezoid');
  await expectState(page, { ...DEFAULTS, shape: 'trapezoid' });

  // 2. Trapezoid settings -> Triangle.
  await setCustom(page, 'trapezoid');
  await chooseShape(page, testInfo, 'triangle');
  await expectState(page, { ...DEFAULTS, shape: 'triangle' });

  // 3. Trapezoid -> settings -> Square.
  await chooseShape(page, testInfo, 'trapezoid');
  await expectState(page, { ...DEFAULTS, shape: 'trapezoid' });
  await setCustom(page, 'trapezoid');
  await chooseShape(page, testInfo, 'square');
  await expectState(page, DEFAULTS);

  // 4. Trapezoid -> settings -> Clear: back on Square with the defaults.
  await chooseShape(page, testInfo, 'trapezoid');
  await setCustom(page, 'trapezoid');
  await pressClear(page, testInfo);
  await expectState(page, DEFAULTS);
  await expect(page.locator('#shape-square')).toBeChecked();
  await expect(page.locator('#shape-trapezoid')).not.toBeChecked();

  // 5. Reload: Square is selected.
  await chooseShape(page, testInfo, 'trapezoid');
  await expectState(page, { ...DEFAULTS, shape: 'trapezoid' });
  await page.reload();
  await waitForFirstRender(page);
  await expect(page.locator('#shape-square')).toBeChecked();
  await expectState(page, DEFAULTS);
});

test('TO #62 On a phone in portrait the three-way choice and all controls fit without scrolling', async ({ page }, testInfo) => {
  await chooseShape(page, testInfo, 'trapezoid');
  await expectState(page, { ...DEFAULTS, shape: 'trapezoid' });
  const viewport = page.viewportSize();
  const phone = testInfo.project.name === 'phone';

  const doc = await page.evaluate(() => ({
    scrollHeight: document.scrollingElement.scrollHeight,
    innerHeight: window.innerHeight,
    scrollWidth: document.scrollingElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  if (phone) expect(doc.scrollHeight, 'page height').toBeLessThanOrEqual(844);
  expect(doc.scrollHeight, 'no vertical scroll').toBeLessThanOrEqual(doc.innerHeight);
  expect(doc.scrollWidth, 'no horizontal scroll').toBeLessThanOrEqual(doc.innerWidth);

  for (const shape of ['triangle', 'square', 'trapezoid']) {
    const label = page.locator(`label[for="shape-${shape}"]`);
    const b = await label.boundingBox();
    expect(b, `${shape} label box`).not.toBeNull();
    expect(b.width, `${shape} width`).toBeGreaterThanOrEqual(44);
    expect(b.height, `${shape} height`).toBeGreaterThanOrEqual(44);
    expect(b.x, `${shape} left`).toBeGreaterThanOrEqual(0);
    expect(b.y, `${shape} top`).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width, `${shape} right`).toBeLessThanOrEqual(viewport.width);
    expect(b.y + b.height, `${shape} bottom`).toBeLessThanOrEqual(viewport.height);
    const m = await label.evaluate((el) => ({
      font: parseFloat(getComputedStyle(el).fontSize),
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(m.font, `${shape} font size`).toBeGreaterThanOrEqual(11);
    expect(m.scrollWidth, `${shape} text not clipped`).toBeLessThanOrEqual(m.clientWidth);
  }

  // Every other control is fully in view too.
  for (const selector of ['#graph', '#amplitude', '#offset', '#frequency', '#harmonics', '#readout', '#clear']) {
    const b = await page.locator(selector).boundingBox();
    expect(b.y + b.height, `${selector} bottom`).toBeLessThanOrEqual(viewport.height);
    expect(b.x + b.width, `${selector} right`).toBeLessThanOrEqual(viewport.width);
  }

  if (!phone) {
    // Desktop: graph card and panel sit side by side.
    const card = await page.locator('#graph-card').boundingBox();
    const panel = await page.locator('#panel').boundingBox();
    expect(card.x + card.width, 'graph card is left of the panel').toBeLessThanOrEqual(panel.x + 1);
  }
});
