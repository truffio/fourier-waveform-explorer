// Unit tests for format.js (T2, #46). Test objectives: #38 (readout), plus number display rules (D-29, D-34).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MINUS, formatOne, formatTwo, formatPeriod, readoutText } from '../../site/js/format.js';
import { DEFAULTS } from '../../site/js/state.js';

test('MINUS is the typographic minus U+2212', () => {
  assert.equal(MINUS, '−');
});

test('formatOne: one decimal, U+2212 for negatives (#38)', () => {
  assert.equal(formatOne(1), '1.0');
  assert.equal(formatOne(0), '0.0');
  assert.equal(formatOne(10), '10.0');
  assert.equal(formatOne(7.3), '7.3');
  assert.equal(formatOne(-1.4), '−1.4');
  assert.equal(formatOne(-2), '−2.0');
  assert.equal(formatOne(0.05), '0.1');
  assert.equal(formatOne(1.26), '1.3');
  assert.equal(formatOne(-1.26), '−1.3');
});

test('formatOne never uses the ASCII hyphen and never shows a negative zero', () => {
  for (const x of [-0.1, -1.4, -10, -2]) {
    assert.ok(!formatOne(x).includes('-'), `no ASCII hyphen for ${x}`);
  }
  assert.equal(formatOne(-0), '0.0');
  assert.equal(formatOne(-0.04), '0.0');
  assert.equal(formatOne(-0.0001), '0.0');
});

test('formatPeriod: two decimals for f in {1,2,3,4,10} (#38)', () => {
  const expected = { 1: '1.00', 2: '0.50', 3: '0.33', 4: '0.25', 10: '0.10' };
  for (const [f, text] of Object.entries(expected)) {
    assert.equal(formatPeriod(1 / Number(f)), text, `f = ${f}`);
  }
});

test('formatPeriod: other values', () => {
  assert.equal(formatPeriod(1 / 3), '0.33');
  assert.equal(formatPeriod(0.25), '0.25');
  assert.equal(formatPeriod(1 / 1.5), '0.67');
  assert.equal(formatPeriod(1 / 7.3), '0.14');
});

test('readoutText at the defaults (#38)', () => {
  assert.equal(readoutText(DEFAULTS), 'Period T = 1.00 s · DC = 0.0');
});

test('readoutText with a negative offset uses U+2212 (#38)', () => {
  assert.equal(
    readoutText({ ...DEFAULTS, frequency: 4, offset: -1.4 }),
    'Period T = 0.25 s · DC = −1.4',
  );
});

test('readoutText: a zero offset reached from below shows "0.0"', () => {
  assert.equal(readoutText({ ...DEFAULTS, offset: -0 }), 'Period T = 1.00 s · DC = 0.0');
});

test('readoutText depends only on frequency and offset (#38)', () => {
  const base = { ...DEFAULTS, frequency: 3, offset: 1.5 };
  const text = readoutText(base);
  assert.equal(text, 'Period T = 0.33 s · DC = 1.5');
  for (const amplitude of [0, 0.5, 7.3, 10]) {
    for (const harmonics of [1, 7, 20]) {
      for (const shape of ['square', 'triangle']) {
        assert.equal(readoutText({ ...base, amplitude, harmonics, shape }), text);
      }
    }
  }
});

test('readoutText uses a middle dot between single spaces', () => {
  const text = readoutText(DEFAULTS);
  assert.ok(text.includes(' · '));
  assert.ok(!text.includes('  '));
});

test('formatTwo: two decimals, U+2212 for negatives (#64)', () => {
  assert.equal(formatTwo(4 / Math.PI), '1.27');
  assert.equal(formatTwo(1), '1.00');
  assert.equal(formatTwo(0), '0.00');
  assert.equal(formatTwo(0.4244), '0.42');
  assert.equal(formatTwo(12.34), '12.34');
  assert.equal(formatTwo(-0.8106), '−0.81');
  assert.equal(formatTwo(-2.03), '−2.03');
  assert.equal(formatTwo(10), '10.00');
});

test('formatTwo never uses the ASCII hyphen and never shows "−0.00" (#64)', () => {
  for (const x of [-0.8106, -2.03, -10]) assert.ok(!formatTwo(x).includes('-'), `no ASCII hyphen for ${x}`);
  assert.equal(formatTwo(-0), '0.00');
  assert.equal(formatTwo(0.0043), '0.00');
  assert.equal(formatTwo(-0.0043), '0.00');
  assert.equal(formatTwo(-0.004), '0.00');
  assert.equal(formatTwo(-0.0001), '0.00');
  assert.equal(formatTwo(-0.005), '−0.01');
});
