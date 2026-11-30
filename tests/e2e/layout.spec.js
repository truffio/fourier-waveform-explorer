// Layout and input e2e tests: #34, #35, #40 (desktop only), #41 (phone only), #43.
import { test, expect } from '@playwright/test';
import {
  DEFAULTS,
  chooseShape,
  dragSlider,
  expectState,
  pointerMode,
  pressClear,
  waitForFirstRender,
} from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await waitForFirstRender(page);
});

const box = async (locator) => {
  const b = await locator.boundingBox();
  expect(b, 'element has a bounding box').not.toBeNull();
  return { ...b, right: b.x + b.width, bottom: b.y + b.height };
};

test('TO #34 The explorer works in Chrome on a desktop and on a phone-sized touch screen', async ({ page, browserName }, testInfo) => {
  // The suite runs in both projects (playwright.config.js); this checks each project is what D-33 says.
  expect(browserName).toBe('chromium');
  const name = testInfo.project.name;
  expect(['desktop', 'phone']).toContain(name);
  const viewport = page.viewportSize();
  const expected = name === 'phone' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
  expect(viewport).toEqual(expected);
  const env = await page.evaluate(() => ({
    touch: navigator.maxTouchPoints > 0,
    innerWidth: window.innerWidth,
    ua: navigator.userAgent,
  }));
  expect(env.touch).toBe(name === 'phone');
  expect(env.innerWidth).toBe(expected.width);
  expect(env.ua).toContain('Chrome');
  // And the explorer is up and running in it.
  await expectState(page, DEFAULTS);
});

test('TO #35 Every control works by touch and by mouse, precisely enough by finger', async ({ page }, testInfo) => {
  const targets = { amplitude: 3, offset: -0.5, frequency: 2, harmonics: 11 };

  await chooseShape(page, testInfo, 'triangle');
  await expectState(page, { ...DEFAULTS, shape: 'triangle' });

  for (const [id, target] of Object.entries(targets)) {
    await dragSlider(page, testInfo, id, target, { steps: 8, onMove: async () => {} });
    await expect(page.locator(`#${id}`), `#${id} reached ${target} by ${pointerMode(testInfo)}`).toHaveValue(
      String(target),
    );
  }
  await expectState(page, { shape: 'triangle', ...targets });

  await pressClear(page, testInfo);
  await expectState(page, DEFAULTS);

  await chooseShape(page, testInfo, 'triangle');
  await chooseShape(page, testInfo, 'square');
  await expectState(page, DEFAULTS);
});

test('TO #40 On wide screens the graph and controls sit side by side without scrolling', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop project only');
  const viewport = page.viewportSize();
  const graph = await box(page.locator('#graph'));
  const panel = await box(page.locator('#panel'));
  expect(panel.x, 'panel left edge right of the graph right edge').toBeGreaterThanOrEqual(graph.right);
  for (const [name, b] of [['graph', graph], ['panel', panel]]) {
    expect(b.x, `${name} left`).toBeGreaterThanOrEqual(0);
    expect(b.y, `${name} top`).toBeGreaterThanOrEqual(0);
    expect(b.right, `${name} right`).toBeLessThanOrEqual(viewport.width);
    expect(b.bottom, `${name} bottom`).toBeLessThanOrEqual(viewport.height);
  }
  const scroll = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
  }));
  expect(scroll.scrollHeight).toBeLessThanOrEqual(scroll.innerHeight);
});

test('TO #41 On a phone in portrait everything is visible without scrolling or zooming', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'phone project only');
  const viewport = page.viewportSize();
  expect(viewport).toEqual({ width: 390, height: 844 });

  const items = {
    graph: '#graph',
    'shape switch': '[role="radiogroup"], .shape-switch',
    readout: '#readout',
    amplitude: '#amplitude',
    offset: '#offset',
    frequency: '#frequency',
    harmonics: '#harmonics',
    clear: '#clear',
    'equation button': '#equation-toggle',
  };
  const boxes = {};
  for (const [name, selector] of Object.entries(items)) {
    boxes[name] = await box(page.locator(selector).first());
    const b = boxes[name];
    expect(b.x, `${name} left`).toBeGreaterThanOrEqual(0);
    expect(b.y, `${name} top`).toBeGreaterThanOrEqual(0);
    expect(b.right, `${name} right`).toBeLessThanOrEqual(390);
    expect(b.bottom, `${name} bottom`).toBeLessThanOrEqual(844);
  }
  for (const radio of ['triangle', 'square', 'trapezoid']) {
    const b = await box(page.locator(`label[for="shape-${radio}"]`));
    expect(b.right).toBeLessThanOrEqual(390);
    expect(b.bottom).toBeLessThanOrEqual(844);
  }
  // The graph is above the controls.
  const panel = await box(page.locator('#panel'));
  expect(boxes.graph.bottom).toBeLessThanOrEqual(panel.y + 1);

  const page_ = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scale: window.visualViewport.scale,
    meta: document.querySelector('meta[name="viewport"]').content,
  }));
  expect(page_.scrollHeight).toBeLessThanOrEqual(page_.innerHeight);
  expect(page_.scrollWidth).toBeLessThanOrEqual(page_.innerWidth);
  expect(page_.innerWidth, 'layout viewport is the device width (no zoomed-out layout)').toBe(390);
  expect(page_.scale).toBe(1);
  expect(page_.meta).toContain('width=device-width');
  expect(page_.meta).toContain('initial-scale=1');
});

test('TO #43 Every control is always in sight and big enough for a finger', async ({ page }) => {
  // No hidden panels: no <details>, tabs or hidden elements, and every control is visible.
  await expect(page.locator('details, summary, [role="tab"], [role="tablist"], [hidden]:not(#equation-panel)')).toHaveCount(0);
  await expect(page.locator('#equation-panel')).toBeHidden(); // the one closed element: the equation panel
  for (const selector of ['#shape-square', '#shape-triangle', '#shape-trapezoid', '#equation-toggle', '#amplitude', '#offset', '#frequency', '#harmonics', '#clear']) {
    await expect(page.locator(selector), selector).toBeVisible();
  }

  const touchAreas = {
    'shape option Triangle': page.locator('label[for="shape-triangle"]'),
    'shape option Square': page.locator('label[for="shape-square"]'),
    'shape option Trapezoid': page.locator('label[for="shape-trapezoid"]'),
    'equation button': page.locator('#equation-toggle'),
    'amplitude slider': page.locator('#amplitude'),
    'offset slider': page.locator('#offset'),
    'frequency slider': page.locator('#frequency'),
    'harmonics slider': page.locator('#harmonics'),
    Clear: page.locator('#clear'),
  };
  for (const [name, locator] of Object.entries(touchAreas)) {
    const b = await box(locator);
    expect(b.width, `${name} width`).toBeGreaterThanOrEqual(44);
    expect(b.height, `${name} height`).toBeGreaterThanOrEqual(44);
  }
});
