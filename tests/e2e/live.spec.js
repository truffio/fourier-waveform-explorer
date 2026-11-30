// Live-update e2e tests: #18 (renders while dragging), #25 (latency budget), #36 (works offline).
import { test, expect } from '@playwright/test';
import {
  DEFAULTS,
  chooseShape,
  dragSlider,
  expectState,
  graph,
  nextFrames,
  pointerMode,
  pressClear,
  renders,
  setValue,
  waitForFirstRender,
  waitForRender,
} from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await waitForFirstRender(page);
});

test('TO #18 Both curves follow the waveform sliders while they move', async ({ page }, testInfo) => {
  // No apply or compute button: the only buttons are Clear and the equation toggle.
  await expect(page.locator('button')).toHaveCount(2);
  await expect(page.locator('#clear')).toHaveCount(1);

  for (const [id, target] of [['amplitude', 10], ['offset', 2], ['frequency', 10]]) {
    const before = await renders(page);
    let atLastMove = before;
    // 12 intermediate moves, each followed by two animation frames (a slow drag).
    await dragSlider(page, testInfo, id, target, {
      steps: 12,
      onMove: async () => {
        await nextFrames(page);
        atLastMove = await renders(page);
      },
    });
    // Measured before the pointer was released (after the last intermediate move): not just one render on release.
    expect(atLastMove - before, `#${id}: renders during the drag`).toBeGreaterThanOrEqual(5);

    await expect(page.locator(`#${id}`)).toHaveValue(String(target));
    await expect(graph(page)).toHaveAttribute(`data-${id}`, String(target));
  }
  await expectState(page, { shape: 'square', amplitude: 10, offset: 2, frequency: 10, harmonics: 7 });
});

test('TO #25 The approximation keeps up with the sliders on a phone and on a PC', async ({ page }, testInfo) => {
  const phone = pointerMode(testInfo) === 'touch';
  // Preconditions: square, N = 20, f = 10.0.
  await setValue(page, 'harmonics', 20);
  await setValue(page, 'frequency', 10);
  await expectState(page, { amplitude: 1, frequency: 10, harmonics: 20 });

  const client = await page.context().newCDPSession(page);
  if (phone) await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  try {
    // In-page timing: dispatch an input event, wait until data-last-render changes.
    const times = await page.evaluate(async () => {
      const canvas = document.getElementById('graph');
      const input = document.getElementById('amplitude');
      const out = [];
      for (let i = 0; i < 20; i++) {
        const before = canvas.getAttribute('data-last-render');
        const done = new Promise((resolve) => {
          const mo = new MutationObserver(() => {
            if (canvas.getAttribute('data-last-render') !== before) {
              mo.disconnect();
              resolve(performance.now());
            }
          });
          mo.observe(canvas, { attributes: true, attributeFilter: ['data-last-render'] });
        });
        input.value = ((i % 2 === 0 ? 2.5 : 1.5) + i * 0.1).toFixed(1); // always a new value
        const t0 = performance.now();
        input.dispatchEvent(new Event('input', { bubbles: true }));
        const t1 = await Promise.race([
          done,
          new Promise((resolve) => setTimeout(() => resolve(Infinity), 2000)),
        ]);
        out.push(t1 - t0);
        await new Promise((r) => setTimeout(r, 30)); // let the frame settle between events
      }
      return out;
    });
    const sorted = [...times].sort((a, b) => a - b);
    const median = (sorted[9] + sorted[10]) / 2;
    const worst = sorted[19];
    testInfo.annotations.push({
      type: 'latency',
      description: `median ${median.toFixed(1)} ms, worst ${worst.toFixed(1)} ms`,
    });
    const all = times.map((t) => t.toFixed(0)).join(',');
    if (phone) {
      expect(median, `phone (4x CPU) median ms; all: ${all}`).toBeLessThanOrEqual(100);
      expect(worst, `phone (4x CPU) worst ms; all: ${all}`).toBeLessThanOrEqual(200);
    } else {
      expect(median, `desktop median ms; all: ${all}`).toBeLessThanOrEqual(50);
    }
  } finally {
    if (phone) await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await client.detach();
  }
});

test('TO #36 The explorer keeps working without a network connection once loaded', async ({ page, context }, testInfo) => {
  const problems = [];
  await context.setOffline(true);
  page.on('requestfailed', (req) => problems.push(`requestfailed ${req.url()}`));
  page.on('pageerror', (err) => problems.push(`pageerror ${err}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`console ${msg.text()}`);
  });

  let before = await renders(page);
  await chooseShape(page, testInfo, 'triangle');
  await waitForRender(page, before);
  await expectState(page, { ...DEFAULTS, shape: 'triangle' });

  const targets = { amplitude: 3.5, offset: -0.8, frequency: 4, harmonics: 12 };
  for (const [id, v] of Object.entries(targets)) {
    before = await renders(page);
    await setValue(page, id, v);
    await waitForRender(page, before);
  }
  await expectState(page, { shape: 'triangle', ...targets });

  before = await renders(page);
  await pressClear(page, testInfo);
  await waitForRender(page, before);
  await expectState(page, DEFAULTS);

  expect(problems).toEqual([]);
});
