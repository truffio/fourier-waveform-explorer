// Contract smoke test (T1): every module imports in Node and exports the contracted names
// (docs/implementation-plan.md §3), and DEFAULTS / RANGES hold the agreed values.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const MODULES = {
  'state.js': { functions: ['createStore'], constants: ['DEFAULTS', 'RANGES'] },
  'fourier.js': { functions: ['original', 'series', 'sampleCurves'], constants: [] },
  'format.js': { functions: ['formatOne', 'formatPeriod', 'readoutText'], constants: ['MINUS'] },
  'plot.js': { functions: ['timeTicks', 'amplitudeMarkers', 'valueRange', 'drawGraph'], constants: [] },
  'controls.js': { functions: ['bindControls', 'syncControls'], constants: ['SLIDER_KEYS'] },
  'app.js': { functions: ['init'], constants: [] },
};

for (const [file, { functions, constants }] of Object.entries(MODULES)) {
  test(`${file} imports in Node and exports its contracted names`, async () => {
    const mod = await import(`../../site/js/${file}`);
    for (const name of functions) {
      assert.equal(typeof mod[name], 'function', `${file} must export function ${name}`);
    }
    for (const name of constants) {
      assert.ok(name in mod && mod[name] !== undefined, `${file} must export ${name}`);
    }
    assert.ok(!('default' in mod), `${file} uses named exports only`);
  });
}

test('DEFAULTS match D-23 and D-28 (square, A 1, offset 0, 1 Hz, N 7)', async () => {
  const { DEFAULTS } = await import('../../site/js/state.js');
  assert.deepEqual({ ...DEFAULTS }, { shape: 'square', amplitude: 1, offset: 0, frequency: 1, harmonics: 7 });
  assert.ok(Object.isFrozen(DEFAULTS), 'DEFAULTS is frozen');
});

test('RANGES match D-08, D-14, D-18 and D-22', async () => {
  const { RANGES } = await import('../../site/js/state.js');
  assert.deepEqual(JSON.parse(JSON.stringify(RANGES)), {
    amplitude: { min: 0, max: 10, step: 0.1 },
    offset: { min: -2, max: 2, step: 0.1 },
    frequency: { min: 1, max: 10, step: 0.1 },
    harmonics: { min: 1, max: 20, step: 1 },
  });
  assert.ok(Object.isFrozen(RANGES), 'RANGES is frozen');
  for (const key of Object.keys(RANGES)) assert.ok(Object.isFrozen(RANGES[key]), `RANGES.${key} is frozen`);
});

test('every numeric default lies inside its range', async () => {
  const { DEFAULTS, RANGES } = await import('../../site/js/state.js');
  for (const [key, { min, max }] of Object.entries(RANGES)) {
    assert.ok(DEFAULTS[key] >= min && DEFAULTS[key] <= max, `${key} default within [${min}, ${max}]`);
  }
});

test('the slider keys are exactly the RANGES keys', async () => {
  const { RANGES } = await import('../../site/js/state.js');
  const { SLIDER_KEYS } = await import('../../site/js/controls.js');
  assert.deepEqual([...SLIDER_KEYS], Object.keys(RANGES));
});

test('MINUS is the typographic minus sign U+2212', async () => {
  const { MINUS } = await import('../../site/js/format.js');
  assert.equal(MINUS, '−');
});
