// DOM contract smoke test (plan §3, §8): every contract id exists with the right element and
// attributes, and the page loads without an uncaught error. Runs in both projects (desktop, phone).
import { test, expect } from '@playwright/test';
import { DEFAULTS, RANGES } from '../../site/js/state.js';

const SLIDERS = Object.keys(RANGES); // amplitude, offset, frequency, harmonics

test.describe('DOM contract', () => {
  /** @type {Error[]} */
  let pageErrors;

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err));
    await page.goto('/');
  });

  test('page has the title, the viewport meta and a relative module script', async ({ page }) => {
    await expect(page).toHaveTitle('Fourier Waveform Explorer');
    const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(viewport).toContain('width=device-width');
    expect(viewport).toContain('initial-scale=1');
    const script = page.locator('script[type="module"]');
    await expect(script).toHaveCount(1);
    await expect(script).toHaveAttribute('src', 'js/app.js');
    expect(await page.locator('html').getAttribute('lang')).toBe('en');
  });

  test('every contract id exists exactly once on the right element', async ({ page }) => {
    const expected = {
      'shape-square': 'INPUT',
      'shape-triangle': 'INPUT',
      'shape-trapezoid': 'INPUT',
      'equation-toggle': 'BUTTON',
      'equation-panel': 'DIV',
      'equation-title': null,
      'equation-general': null,
      'equation-note': null,
      'equation-values': null,
      'equation-series': null,
      ...Object.fromEntries(SLIDERS.map((k) => [k, 'INPUT'])),
      ...Object.fromEntries(SLIDERS.map((k) => [`${k}-value`, 'OUTPUT'])),
      readout: 'P',
      graph: 'CANVAS',
      clear: 'BUTTON',
      panel: null, // any container element (layout tests measure it)
      'graph-card': null, // any container element holding #graph
    };
    for (const [id, tag] of Object.entries(expected)) {
      const el = page.locator(`[id="${id}"]`);
      await expect(el, `#${id}`).toHaveCount(1);
      if (tag) expect(await el.evaluate((node) => node.tagName), `#${id} tag`).toBe(tag);
    }
    await expect(page.locator('#clear')).toHaveAttribute('type', 'button');
    await expect(page.locator('#graph')).toBeVisible();
    await expect(page.locator('#graph-card #graph')).toHaveCount(1);
    await expect(page.locator('#panel #clear')).toHaveCount(1);
    await expect(page.locator('#graph-card #equation-toggle')).toHaveCount(1);
    await expect(page.locator('#graph-card #equation-panel')).toHaveCount(1);
    await expect(page.locator('#equation-toggle')).toHaveAttribute('type', 'button');
    await expect(page.locator('#equation-toggle')).toHaveAttribute('aria-controls', 'equation-panel');
    await expect(page.locator('#equation-toggle')).toHaveAttribute('aria-expanded', 'false');
    for (const child of ['title', 'general', 'note', 'values', 'series']) {
      await expect(page.locator(`#equation-panel #equation-${child}`), child).toHaveCount(1);
    }
  });

  test('shape radios share name="shape" and Square is checked', async ({ page }) => {
    const square = page.locator('#shape-square');
    const triangle = page.locator('#shape-triangle');
    const trapezoid = page.locator('#shape-trapezoid');
    for (const [el, value] of [[square, 'square'], [triangle, 'triangle'], [trapezoid, 'trapezoid']]) {
      await expect(el).toHaveAttribute('type', 'radio');
      await expect(el).toHaveAttribute('name', 'shape');
      await expect(el).toHaveAttribute('value', value);
    }
    await expect(square).toBeChecked();
    await expect(triangle).not.toBeChecked();
    await expect(trapezoid).not.toBeChecked();
    await expect(page.locator('input[name="shape"]')).toHaveCount(3);
    await expect(page.locator('input[name="shape"]:checked')).toHaveCount(1);
  });

  for (const key of SLIDERS) {
    test(`#${key} is a range input with RANGES min/max/step and the default value`, async ({ page }) => {
      const el = page.locator(`#${key}`);
      await expect(el).toHaveAttribute('type', 'range');
      const attrs = await el.evaluate((input) => ({
        min: Number(input.getAttribute('min')),
        max: Number(input.getAttribute('max')),
        step: Number(input.getAttribute('step')),
        value: Number(input.value),
      }));
      expect(attrs).toEqual({ ...RANGES[key], value: DEFAULTS[key] });
      await expect(page.locator(`#${key}-value`)).toHaveAttribute('for', key);
    });
  }

  test('outputs and readout show the defaults', async ({ page }) => {
    await expect(page.locator('#amplitude-value')).toHaveText('1.0');
    await expect(page.locator('#offset-value')).toHaveText('0.0');
    await expect(page.locator('#frequency-value')).toHaveText('1.0 Hz');
    await expect(page.locator('#harmonics-value')).toHaveText('7');
    await expect(page.locator('#readout')).toHaveText('Period T = 1.00 s · DC = 0.0');
  });

  test('loading the page raises no uncaught error', async ({ page }) => {
    await page.waitForLoadState('load');
    expect(pageErrors.map(String)).toEqual([]);
  });
});
