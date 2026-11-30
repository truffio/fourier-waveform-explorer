// Contract smoke test (T1): every module imports in Node and exports the contracted names
// (docs/implementation-plan.md §3), and DEFAULTS / RANGES hold the agreed values.
// Increment 2 (T10): the new exports of docs/implementation-plan-increment-2.md §3 exist with the
// documented arity, and the new modules import in Node with no DOM access at load.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const MODULES = {
  'state.js': { functions: ['createStore'], constants: ['DEFAULTS', 'RANGES', 'SHAPES'] },
  'fourier.js': { functions: ['original', 'series', 'sampleCurves', 'harmonicTerms'], constants: ['TRAPEZOID_EDGE'] },
  'format.js': { functions: ['formatOne', 'formatPeriod', 'readoutText', 'formatTwo'], constants: ['MINUS'] },
  'equation.js': { functions: ['equationContent'], constants: [] },
  'equation-panel.js': { functions: ['bindEquationPanel'], constants: [] },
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

// ---------- increment 2 contract (T10) ----------

test('SHAPES is the frozen list triangle, square, trapezoid (D-40)', async () => {
  const { SHAPES } = await import('../../site/js/state.js');
  assert.ok(Array.isArray(SHAPES));
  assert.deepEqual([...SHAPES], ['triangle', 'square', 'trapezoid']);
  assert.ok(Object.isFrozen(SHAPES), 'SHAPES is frozen');
});

test('TRAPEZOID_EDGE is exactly 1/8 of the period (D-38)', async () => {
  const { TRAPEZOID_EDGE } = await import('../../site/js/fourier.js');
  assert.equal(TRAPEZOID_EDGE, 1 / 8);
});

// Function.length counts the parameters before the first default value, so
// bindEquationPanel(store, root = document) has length 1.
const ARITY = [
  ['fourier.js', 'harmonicTerms', 3], // (shape, p, n)
  ['format.js', 'formatTwo', 1], // (x)
  ['equation.js', 'equationContent', 1], // (state)
  ['equation-panel.js', 'bindEquationPanel', 1], // (store, root = document)
];

for (const [file, name, arity] of ARITY) {
  test(`${file} exports ${name} with arity ${arity}`, async () => {
    const mod = await import(`../../site/js/${file}`);
    assert.equal(typeof mod[name], 'function', `${file} must export function ${name}`);
    assert.equal(mod[name].length, arity, `${name}.length`);
  });
}

test('equation.js and equation-panel.js import in Node with no DOM', async () => {
  assert.equal(typeof globalThis.document, 'undefined', 'the unit tests run without a DOM');
  await assert.doesNotReject(import('../../site/js/equation.js'));
  await assert.doesNotReject(import('../../site/js/equation-panel.js'));
});
