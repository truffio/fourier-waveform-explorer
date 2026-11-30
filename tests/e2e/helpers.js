// Shared helpers for the e2e specs: setting sliders (keyboard, mouse drag, touch drag), waiting for
// renders (#graph data-renders) and checking the whole explorer state against the contract.
import { expect } from '@playwright/test';

export const MINUS = '−';

/** Contract defaults (D-23): the opening state, and the state after a shape switch or Clear. */
export const DEFAULTS = { shape: 'square', amplitude: 1, offset: 0, frequency: 1, harmonics: 7 };

export const SLIDER_IDS = ['amplitude', 'offset', 'frequency', 'harmonics'];

/** Pointer type to use in the current Playwright project: touch on the phone, mouse on the desktop. */
export function pointerMode(testInfo) {
  return testInfo.project.name === 'phone' ? 'touch' : 'mouse';
}

// ---------- formatting of expected on-screen text (D-34, U+2212 minus) ----------

const signed = (text) => text.replace('-', MINUS);

export function fmtOutput(id, value) {
  const n = Number(value);
  if (id === 'harmonics') return String(Math.round(n));
  const text = (Math.abs(n) < 0.05 ? 0 : n).toFixed(1);
  const t = signed(text);
  return id === 'frequency' ? `${t} Hz` : t;
}

export function fmtReadout(frequency, offset) {
  return `Period T = ${(1 / Number(frequency)).toFixed(2)} s · DC = ${fmtOutput('offset', offset)}`;
}

// ---------- reading the page ----------

export const graph = (page) => page.locator('#graph');

export async function renders(page) {
  return Number(await graph(page).getAttribute('data-renders'));
}

/** Waits until #graph's data-renders is above `before` (a new render happened). Returns the new count. */
export async function waitForRender(page, before) {
  await page.waitForFunction(
    (n) => Number(document.getElementById('graph')?.getAttribute('data-renders')) > n,
    before,
    { timeout: 5000 },
  );
  return renders(page);
}

/** Waits for the app's first render. */
export async function waitForFirstRender(page) {
  await waitForRender(page, 0);
}

/** Resolves after two animation frames, so every pending requestAnimationFrame render has run. */
export function nextFrames(page) {
  return page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

/** Reads the whole state: inputs, outputs, readout and the canvas data attributes. */
export async function readState(page) {
  return page.evaluate(() => {
    const val = (id) => document.getElementById(id).value;
    const text = (id) => document.getElementById(id).textContent;
    const canvas = document.getElementById('graph');
    const data = (name) => canvas.getAttribute(`data-${name}`);
    return {
      shape: document.getElementById('shape-square').checked
        ? 'square'
        : document.getElementById('shape-triangle').checked
          ? 'triangle'
          : document.getElementById('shape-trapezoid').checked
            ? 'trapezoid'
            : null,
      checkedCount: document.querySelectorAll('input[name="shape"]:checked').length,
      inputs: {
        amplitude: val('amplitude'),
        offset: val('offset'),
        frequency: val('frequency'),
        harmonics: val('harmonics'),
      },
      outputs: {
        amplitude: text('amplitude-value'),
        offset: text('offset-value'),
        frequency: text('frequency-value'),
        harmonics: text('harmonics-value'),
      },
      readout: text('readout'),
      data: {
        renders: data('renders'),
        shape: data('shape'),
        amplitude: data('amplitude'),
        offset: data('offset'),
        frequency: data('frequency'),
        harmonics: data('harmonics'),
      },
    };
  });
}

/**
 * Asserts the whole explorer agrees with `expected` ({shape, amplitude, offset, frequency, harmonics}):
 * radios, slider values, output texts, readout text and the canvas data-* attributes.
 */
export async function expectState(page, expected) {
  const want = { ...DEFAULTS, ...expected };
  // Wait for the canvas to catch up first (a render follows each change on the next frame).
  const wantData = {};
  for (const k of ['shape', ...SLIDER_IDS]) wantData[k] = String(want[k]);
  await expect
    .poll(
      async () => {
        const { renders: _r, ...rest } = (await readState(page)).data;
        return rest;
      },
      { message: 'canvas data-* attributes' },
    )
    .toEqual(wantData);
  const s = await readState(page);
  expect(s.shape, 'checked shape').toBe(want.shape);
  expect(s.checkedCount, 'exactly one shape checked').toBe(1);
  for (const id of SLIDER_IDS) {
    expect(Number(s.inputs[id]), `#${id} value`).toBeCloseTo(want[id], 6);
    expect(s.outputs[id], `#${id}-value text`).toBe(fmtOutput(id, want[id]));
    expect(s.data[id], `data-${id}`).toBe(String(want[id]));
  }
  expect(s.data.shape, 'data-shape').toBe(want.shape);
  expect(s.readout, '#readout').toBe(fmtReadout(want.frequency, want.offset));
  expect(Number(s.data.renders), 'data-renders').toBeGreaterThanOrEqual(1);
}

// ---------- shape and Clear ----------

/** Chooses a shape the way a person would: click (mouse project) or tap (phone project). */
export async function chooseShape(page, testInfo, shape) {
  const label = page.locator(`label[for="shape-${shape}"]`);
  if (pointerMode(testInfo) === 'touch') await label.tap();
  else await label.click();
}

export async function pressClear(page, testInfo) {
  const button = page.locator('#clear');
  if (pointerMode(testInfo) === 'touch') await button.tap();
  else await button.click();
}

// ---------- setting sliders ----------

/** Sets a slider instantly by assigning its value and dispatching a bubbling `input` event. */
export async function setValue(page, id, value) {
  await page.evaluate(
    ([sliderId, v]) => {
      const input = document.getElementById(sliderId);
      input.value = String(v);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    },
    [id, value],
  );
}

async function sliderAttrs(page, id) {
  return page.locator(`#${id}`).evaluate((el) => ({
    min: Number(el.min),
    max: Number(el.max),
    step: Number(el.step),
    value: Number(el.value),
  }));
}

/**
 * Sets a slider with the keyboard: focus it, then Home/End (when that is shorter) and arrow keys.
 * Each key press changes the value by exactly one step.
 */
export async function setByKeyboard(page, id, target) {
  const input = page.locator(`#${id}`);
  await input.focus();
  const { min, max, step, value } = await sliderAttrs(page, id);
  let from = value;
  if (Math.abs(target - min) < Math.abs(target - value) && target - min > 3 * step) {
    await page.keyboard.press('Home');
    from = min;
  } else if (Math.abs(max - target) < Math.abs(target - value) && max - target > 3 * step) {
    await page.keyboard.press('End');
    from = max;
  }
  const presses = Math.round((target - from) / step);
  const key = presses >= 0 ? 'ArrowRight' : 'ArrowLeft';
  for (let i = 0; i < Math.abs(presses); i++) await page.keyboard.press(key);
}

// ---------- pointer drivers ----------

function mousePointer(page) {
  return {
    down: async (x, y) => {
      await page.mouse.move(x, y);
      await page.mouse.down();
    },
    move: (x, y) => page.mouse.move(x, y),
    up: () => page.mouse.up(),
  };
}

const touchSessions = new WeakMap();

/** Touch through the Chrome DevTools Protocol (Input.dispatchTouchEvent): a real finger drag. */
async function touchPointer(page) {
  let client = touchSessions.get(page);
  if (!client) {
    client = await page.context().newCDPSession(page);
    touchSessions.set(page, client);
  }
  const point = (x, y) => [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 1 }];
  return {
    down: (x, y) => client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(x, y) }),
    move: (x, y) => client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(x, y) }),
    up: () => client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
  };
}

/**
 * Drags a slider thumb from its current position to `target` in `steps` moves (mouse on the desktop,
 * touch on the phone). While the pointer is still down, it then fine-corrects the position until the
 * slider shows exactly `target` (the thumb's x range is not known exactly).
 * `onMove(i)` runs after each intermediate move (default: wait two animation frames, a slow drag).
 */
export async function dragSlider(page, testInfo, id, target, { steps = 12, onMove, exact = true } = {}) {
  const mode = pointerMode(testInfo);
  const pointer = mode === 'touch' ? await touchPointer(page) : mousePointer(page);
  const input = page.locator(`#${id}`);
  await input.scrollIntoViewIfNeeded();
  const box = await input.boundingBox();
  const { min, max, step, value } = await sliderAttrs(page, id);
  const pad = 10; // approximate half thumb width
  const trackW = box.width - 2 * pad;
  const xAt = (v) => box.x + pad + ((v - min) / (max - min)) * trackW;
  const y = box.y + box.height / 2;
  const startX = xAt(value);
  const endX = xAt(target);

  await pointer.down(startX, y);
  for (let i = 1; i <= steps; i++) {
    await pointer.move(startX + ((endX - startX) * i) / steps, y);
    await (onMove ? onMove(i) : nextFrames(page));
  }
  if (exact) {
    let x = endX;
    let gain = 1;
    let lastSign = 0;
    for (let i = 0; i < 20; i++) {
      const current = Number(await input.inputValue());
      if (Math.abs(current - target) < step / 2) break;
      // Damped correction: halve the step after an overshoot, so a value that sits between two
      // pixel positions (2.9 / 3.1 on a 390 px phone) still converges instead of oscillating.
      const sign = Math.sign(target - current);
      if (lastSign && sign !== lastSign) gain /= 2;
      lastSign = sign;
      x += gain * ((target - current) / (max - min)) * trackW;
      await pointer.move(x, y);
      await nextFrames(page); // let the input event land before reading the value again
    }
  }
  await pointer.up();
}

// ---------- equation panel (increment 2) ----------

/** Clicks (desktop) or taps (phone) the equation toggle. */
export async function toggleEquation(page, testInfo) {
  const button = page.locator('#equation-toggle');
  if (pointerMode(testInfo) === 'touch') await button.tap();
  else await button.click();
}

/** Opens the panel if it is closed, and waits until it is open. */
export async function openEquation(page, testInfo) {
  if ((await readEquation(page)).open) return;
  await toggleEquation(page, testInfo);
  await expect.poll(async () => (await readEquation(page)).open).toBe(true);
}

/**
 * Reads the equation toggle and panel: open state (aria-expanded and hidden), toggle text, and the
 * text of title, general (joined parts and the parts), note, values, the head and the terms.
 */
export async function readEquation(page) {
  return page.evaluate(() => {
    const toggle = document.getElementById('equation-toggle');
    const panel = document.getElementById('equation-panel');
    const text = (id) => document.getElementById(id).textContent.trim();
    const norm = (s) => s.replace(/\s+/g, ' ').trim();
    return {
      toggleText: toggle.textContent.trim(),
      expanded: toggle.getAttribute('aria-expanded'),
      hidden: panel.hidden,
      open: toggle.getAttribute('aria-expanded') === 'true' && !panel.hidden,
      title: text('equation-title'),
      general: norm(document.getElementById('equation-general').textContent),
      generalParts: [...document.querySelectorAll('#equation-general > span')].map((s) => norm(s.textContent)),
      note: text('equation-note'),
      values: text('equation-values'),
      head: norm(document.querySelector('#equation-series .eq-head')?.textContent ?? ''),
      terms: [...document.querySelectorAll('#equation-series .eq-term')].map((s) => norm(s.textContent)),
      series: norm(document.getElementById('equation-series').textContent),
    };
  });
}

/** The expected title and values line for a shape name and settings (plan section 3, formatOne decimals). */
export function expectedTitle(shape, harmonics) {
  return `Fourier series: ${shape} wave, N = ${harmonics}`;
}

export function expectedValues({ amplitude, offset, frequency }) {
  return `With the current values (A ${fmtOutput('amplitude', amplitude)}, offset ${fmtOutput('offset', offset)}, f ${Number(frequency).toFixed(1)} Hz):`;
}
