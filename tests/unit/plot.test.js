// Unit tests for the pure helpers of plot.js (T4): TO #16, #27, #28, #29.
// drawGraph (Canvas) is checked by hand and by the e2e tests. The curves are built here from the
// closed-form formulas so this file does not depend on fourier.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeTicks, amplitudeMarkers, valueRange, originalVertices } from '../../site/js/plot.js';
import { original } from '../../site/js/fourier.js';

const MINUS = '−';
const close = (a, b, eps = 1e-12) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);

// --- TO #16, #27: time ticks -------------------------------------------------------------------

for (const f of [1, 3.3, 10]) {
  test(`timeTicks(${f}): 13 ticks at k·T/4, majors at k = 0, 4, 8, 12, quarter labels on k = 1..4`, () => {
    const T = 1 / f;
    const ticks = timeTicks(f);
    assert.equal(ticks.length, 13);
    ticks.forEach((tick, k) => {
      close(tick.t, (k * T) / 4);
      assert.equal(tick.major, k % 4 === 0, `major at k = ${k}`);
      assert.equal(tick.secondsLabel !== undefined, k % 4 === 0, `seconds label at k = ${k}`);
      assert.equal(tick.quarterLabel !== undefined, k >= 1 && k <= 4, `quarter label at k = ${k}`);
    });
    assert.deepEqual(
      ticks.slice(1, 5).map((t) => t.quarterLabel),
      ['T/4', 'T/2', '3T/4', 'T'],
    );
    for (let i = 1; i < ticks.length; i++) assert.ok(ticks[i].t > ticks[i - 1].t, 'ascending');
    close(ticks[12].t, 3 * T); // exactly 3 cycles (PD-7)
  });
}

test('timeTicks: seconds labels are two decimals with trailing zeros dropped', () => {
  const labels = (f) => timeTicks(f).filter((t) => t.major).map((t) => t.secondsLabel);
  assert.deepEqual(labels(1), ['0 s', '1 s', '2 s', '3 s']);
  assert.deepEqual(labels(2.5), ['0 s', '0.4 s', '0.8 s', '1.2 s']);
  assert.deepEqual(labels(10), ['0 s', '0.1 s', '0.2 s', '0.3 s']);
  assert.deepEqual(labels(3.3), ['0 s', '0.3 s', '0.61 s', '0.91 s']);
});

// --- TO #28: amplitude markers -----------------------------------------------------------------

test('amplitudeMarkers: values at offset ± A, labels show the amplitude (U+2212 for negatives)', () => {
  assert.deepEqual(amplitudeMarkers({ amplitude: 1, offset: 0 }), [
    { v: 1, label: '+A = 1.0' },
    { v: -1, label: `${MINUS}A = ${MINUS}1.0` },
  ]);
  assert.deepEqual(amplitudeMarkers({ amplitude: 2.5, offset: -1.5 }), [
    { v: 1, label: '+A = 2.5' },
    { v: -4, label: `${MINUS}A = ${MINUS}2.5` },
  ]);
  assert.deepEqual(amplitudeMarkers({ amplitude: 0, offset: 2 }), [
    { v: 2, label: '+A = 0.0' },
    { v: 2, label: `${MINUS}A = 0.0` },
  ]);
});

test('amplitudeMarkers: the upper marker comes first and labels follow the amplitude, not the offset', () => {
  const [up, low] = amplitudeMarkers({ amplitude: 10, offset: 2 });
  assert.equal(up.v, 12);
  assert.equal(low.v, -8);
  assert.equal(up.label, '+A = 10.0');
  assert.equal(low.label, `${MINUS}A = ${MINUS}10.0`);
});

// --- TO #29: value range -----------------------------------------------------------------------

/** Closed-form curves over 3 cycles, 1500 samples (as fourier.js samples them). */
function curvesFor(state, count = 1500) {
  const { shape, amplitude: A, offset, frequency: f, harmonics: n } = state;
  const T = 1 / f;
  const t = new Float64Array(count);
  const original = new Float64Array(count);
  const approx = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    t[i] = (i * 3 * T) / (count - 1);
    const phase = (((t[i] / T) % 1) + 1) % 1;
    original[i] =
      shape === 'square'
        ? offset + (phase < 0.5 ? A : -A)
        : offset - A + 2 * A * (phase < 0.5 ? 2 * phase : 2 - 2 * phase);
    let sum = 0;
    for (let k = 1; k <= n; k += 2) {
      sum +=
        shape === 'square'
          ? Math.sin(2 * Math.PI * k * f * t[i]) / k
          : -Math.cos(2 * Math.PI * k * f * t[i]) / (k * k);
    }
    approx[i] = offset + (shape === 'square' ? (4 * A) / Math.PI : (8 * A) / (Math.PI * Math.PI)) * sum;
  }
  return { t, original, approx };
}

const CASES = [
  { shape: 'square', amplitude: 10, offset: 2, frequency: 1, harmonics: 19 },
  { shape: 'square', amplitude: 10, offset: -2, frequency: 1, harmonics: 19 },
  { shape: 'triangle', amplitude: 10, offset: 0, frequency: 1, harmonics: 1 },
  { shape: 'triangle', amplitude: 3, offset: 2, frequency: 7.3, harmonics: 1 },
];

for (const state of CASES) {
  test(`valueRange: contains both curves and both markers with a margin (${state.shape}, A ${state.amplitude}, offset ${state.offset}, N ${state.harmonics})`, () => {
    const curves = curvesFor(state);
    const { min, max } = valueRange(curves, state);
    const markers = amplitudeMarkers(state).map((m) => m.v);
    const all = [...curves.original, ...curves.approx, ...markers];
    const lo = Math.min(...all);
    const hi = Math.max(...all);
    const span = hi - lo;
    assert.ok(min <= lo - 0.03 * span, `min ${min} leaves 3 % below ${lo}`);
    assert.ok(max >= hi + 0.03 * span, `max ${max} leaves 3 % above ${hi}`);
    close(min, lo - 0.05 * span, 1e-9);
    close(max, hi + 0.05 * span, 1e-9);
    if (state.shape === 'square') {
      // the Gibbs overshoot is part of the data and inside the range (PD-5, PD-6)
      const peak = Math.max(...curves.approx);
      assert.ok(peak > state.offset + 1.08 * state.amplitude, `overshoot ${peak}`);
      assert.ok(max > peak && min < Math.min(...curves.approx));
    }
  });
}

test('valueRange: zero amplitude gives a span of 2 around the value, plus margin', () => {
  const state = { shape: 'square', amplitude: 0, offset: 1.5, frequency: 1, harmonics: 7 };
  const { min, max } = valueRange(curvesFor(state), state);
  assert.ok(max > min);
  close(min, 1.5 - 1.1, 1e-12);
  close(max, 1.5 + 1.1, 1e-12);
});

// --- Increment 2: the original curve's corner points (trapezoid drawing) ----------------------------

const base = { amplitude: 1, offset: 0, frequency: 1, harmonics: 7 };

test('originalVertices: trapezoid corner points are the edge ends (±T/16 around each crossing) over 3 cycles', () => {
  const v = originalVertices({ ...base, shape: 'trapezoid' });
  assert.equal(v.length, 14);
  // clipped ends: mid-edge at the offset
  assert.deepEqual(v[0], { t: 0, v: 0 });
  assert.deepEqual(v[13], { t: 3, v: 0 });
  for (let c = 0; c < 3; c++) {
    const cycle = v.slice(1 + 4 * c, 5 + 4 * c);
    const expectedT = [c + 1 / 16, c + 7 / 16, c + 9 / 16, c + 15 / 16];
    const expectedV = [1, 1, -1, -1];
    cycle.forEach((pt, i) => {
      close(pt.t, expectedT[i]);
      close(pt.v, expectedV[i]);
    });
  }
  for (let i = 1; i < v.length; i++) assert.ok(v[i].t > v[i - 1].t, 'ascending in time');
});

test('originalVertices: trapezoid follows offset, amplitude and frequency; every point lies on the original', () => {
  const state = { shape: 'trapezoid', amplitude: 2.5, offset: -1.2, frequency: 4, harmonics: 7 };
  const v = originalVertices(state);
  const T = 1 / state.frequency;
  close(v[0].t, 0);
  close(v[0].v, -1.2);
  close(v[v.length - 1].t, 3 * T);
  close(v[v.length - 1].v, -1.2);
  close(v[1].t, T / 16);
  close(v[1].v, 1.3); // offset + A
  close(v[4].v, -3.7); // offset - A
  // between corner points the original is a straight line, so the corner points lie on the curve
  for (const pt of v) close(original('trapezoid', pt.t, state), pt.v, 1e-9);
  // and the midpoint of every segment lies on the curve too (the polyline is the curve)
  for (let i = 1; i < v.length; i++) {
    close(original('trapezoid', (v[i].t + v[i - 1].t) / 2, state), (v[i].v + v[i - 1].v) / 2, 1e-9);
  }
});

test('originalVertices: the trapezoid with amplitude 0 is flat at the offset', () => {
  for (const pt of originalVertices({ ...base, shape: 'trapezoid', amplitude: 0, offset: 1.5 })) close(pt.v, 1.5);
});

test('originalVertices: triangle is unchanged (extremes at multiples of T/2)', () => {
  const v = originalVertices({ ...base, shape: 'triangle', amplitude: 2, offset: 0.5, frequency: 2 });
  assert.equal(v.length, 7);
  v.forEach((pt, m) => {
    close(pt.t, (m * 0.5) / 2);
    close(pt.v, m % 2 === 0 ? -1.5 : 2.5);
  });
});

test('originalVertices: square is unchanged (vertical jumps at multiples of T/2)', () => {
  const v = originalVertices({ ...base, shape: 'square', amplitude: 2, offset: 0.5, frequency: 2 });
  assert.equal(v.length, 12);
  for (let m = 0; m < 6; m++) {
    const value = m % 2 === 0 ? 2.5 : -1.5;
    close(v[2 * m].t, (m * 0.5) / 2);
    close(v[2 * m + 1].t, ((m + 1) * 0.5) / 2);
    close(v[2 * m].v, value);
    close(v[2 * m + 1].v, value);
  }
  // consecutive points share a time at each jump, so the jump is vertical
  for (let m = 1; m < 6; m++) assert.equal(v[2 * m].t, v[2 * m - 1].t);
});
