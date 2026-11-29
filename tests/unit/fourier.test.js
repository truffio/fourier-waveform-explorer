// Unit tests for fourier.js (T2, #46). Test objectives: #14, #15, #19 (original waveform),
// #21, #22, #23 (series correctness, convergence, Gibbs overshoot).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { original, series, sampleCurves } from '../../site/js/fourier.js';
import { DEFAULTS } from '../../site/js/state.js';

const SHAPES = ['square', 'triangle'];
const SETTINGS = [
  { amplitude: 1, offset: 0, frequency: 1 },
  { amplitude: 3.5, offset: -1.2, frequency: 7.3 },
  { amplitude: 10, offset: 2, frequency: 10 },
];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b} (tol ${tol})`);

/** Midpoint-rule Fourier coefficients of `original` over one cycle, using `points` samples. */
function integrate(shape, p, maxK, points = 20000) {
  const T = 1 / p.frequency;
  const a = new Float64Array(maxK + 1); // cosine coefficients
  const b = new Float64Array(maxK + 1); // sine coefficients
  let mean = 0;
  for (let i = 0; i < points; i++) {
    const t = ((i + 0.5) / points) * T;
    const y = original(shape, t, p);
    mean += y;
    for (let k = 1; k <= maxK; k++) {
      a[k] += y * Math.cos(2 * Math.PI * k * p.frequency * t);
      b[k] += y * Math.sin(2 * Math.PI * k * p.frequency * t);
    }
  }
  for (let k = 1; k <= maxK; k++) {
    a[k] *= 2 / points;
    b[k] *= 2 / points;
  }
  return { mean: mean / points, a, b };
}

/** Distance (as a fraction of the period) from phase `ph` in [0,1) to the nearest jump of the square wave. */
function distanceToJump(ph) {
  return Math.min(ph, Math.abs(ph - 0.5), 1 - ph);
}

/** RMS of (series - original) over one cycle (midpoint rule, 20 000 points). */
function rmsError(shape, p, n, points = 20000) {
  const T = 1 / p.frequency;
  let sum = 0;
  for (let i = 0; i < points; i++) {
    const t = ((i + 0.5) / points) * T;
    const e = series(shape, t, p, n) - original(shape, t, p);
    sum += e * e;
  }
  return Math.sqrt(sum / points);
}

// ---------------------------------------------------------------------------
// #21, #23: correctness
// ---------------------------------------------------------------------------

for (const shape of SHAPES) {
  for (const p of SETTINGS) {
    const label = `${shape}, A=${p.amplitude}, offset=${p.offset}, f=${p.frequency}`;

    test(`#21 #23 series matches numerical integration of original away from jumps (${label})`, () => {
      const N = 19;
      const { mean, a, b } = integrate(shape, p, N);
      near(mean, p.offset, 1e-9, 'mean equals the offset');
      const T = 1 / p.frequency;
      let checked = 0;
      for (let i = 0; i < 997; i++) {
        const ph = (i + 0.37) / 997;
        if (shape === 'square' && distanceToJump(ph) < 0.01) continue;
        const t = ph * T;
        let numeric = mean;
        for (let k = 1; k <= N; k++) {
          numeric += a[k] * Math.cos(2 * Math.PI * k * p.frequency * t) + b[k] * Math.sin(2 * Math.PI * k * p.frequency * t);
        }
        near(series(shape, t, p, N), numeric, 1e-3, `phase ${ph.toFixed(3)}`);
        checked++;
      }
      assert.ok(checked > 900, 'enough samples were compared');
    });

    test(`#21 #23 even harmonics are zero and odd ones follow the closed form (${label})`, () => {
      const { a, b } = integrate(shape, p, 10);
      for (let k = 1; k <= 10; k++) {
        if (k % 2 === 0) {
          near(a[k], 0, 1e-6, `a${k}`);
          near(b[k], 0, 1e-6, `b${k}`);
        }
      }
      for (let k = 1; k <= 9; k += 2) {
        if (shape === 'square') {
          near(b[k], (4 * p.amplitude) / (Math.PI * k), 1e-3, `b${k}`);
          near(a[k], 0, 1e-6, `a${k}`);
        } else {
          near(a[k], (-8 * p.amplitude) / (Math.PI * Math.PI * k * k), 1e-3, `a${k}`);
          near(b[k], 0, 1e-6, `b${k}`);
        }
      }
    });

    test(`#21 #23 N=1 is exactly the single fundamental term (${label})`, () => {
      const T = 1 / p.frequency;
      for (let i = 0; i < 200; i++) {
        const t = (i / 200) * 3 * T;
        const w = 2 * Math.PI * p.frequency * t;
        const expected =
          shape === 'square'
            ? p.offset + ((4 * p.amplitude) / Math.PI) * Math.sin(w)
            : p.offset - ((8 * p.amplitude) / (Math.PI * Math.PI)) * Math.cos(w);
        near(series(shape, t, p, 1), expected, 1e-12);
      }
    });

    test(`#21 even N adds nothing beyond the previous odd N (${label})`, () => {
      const T = 1 / p.frequency;
      for (const even of [2, 4, 10, 20]) {
        for (let i = 0; i < 50; i++) {
          const t = (i / 50) * T;
          near(series(shape, t, p, even), series(shape, t, p, even - 1), 1e-12);
        }
      }
    });
  }
}

test('#21 N = 7 sums harmonics 1, 3, 5, 7 (square, A=1)', () => {
  const p = { amplitude: 1, offset: 0, frequency: 1 };
  const t = 0.1;
  const w = 2 * Math.PI * t;
  const expected = (4 / Math.PI) * (Math.sin(w) + Math.sin(3 * w) / 3 + Math.sin(5 * w) / 5 + Math.sin(7 * w) / 7);
  near(series('square', t, p, 7), expected, 1e-12);
});

// ---------------------------------------------------------------------------
// #22, #23: convergence and Gibbs overshoot
// ---------------------------------------------------------------------------

for (const shape of SHAPES) {
  test(`#22 #23 RMS error never rises from one odd N to the next (${shape})`, () => {
    const p = { amplitude: 1, offset: 0, frequency: 1 };
    let previous = Infinity;
    for (let n = 1; n <= 19; n += 2) {
      const e = rmsError(shape, p, n);
      assert.ok(e <= previous, `RMS at N=${n} (${e}) must not exceed the previous ${previous}`);
      previous = e;
    }
  });

  test(`#22 #23 RMS error falls by at least ${shape === 'square' ? 60 : 90} % from N=1 to N=19 (${shape})`, () => {
    for (const p of SETTINGS) {
      const e1 = rmsError(shape, p, 1);
      const e19 = rmsError(shape, p, 19);
      const needed = shape === 'square' ? 0.6 : 0.9;
      assert.ok(1 - e19 / e1 >= needed, `${shape} ${JSON.stringify(p)}: fall ${(1 - e19 / e1) * 100}%`);
    }
  });
}

test('#22 #23 square N=19 overshoot is 8 to 10 % of the jump (Gibbs)', () => {
  for (const p of SETTINGS) {
    const T = 1 / p.frequency;
    let max = -Infinity;
    for (let i = 0; i < 40000; i++) {
      max = Math.max(max, series('square', ((i + 0.5) / 40000) * T, p, 19));
    }
    const jump = 2 * p.amplitude;
    const overshoot = (max - (p.offset + p.amplitude)) / jump;
    assert.ok(overshoot >= 0.08 && overshoot <= 0.1, `overshoot ${(overshoot * 100).toFixed(2)} % for ${JSON.stringify(p)}`);
  }
});

test('#22 triangle has no overshoot at N=19 beyond the closed-form partial sum (stays within +-A)', () => {
  const p = { amplitude: 2, offset: 0, frequency: 1 };
  for (let i = 0; i < 5000; i++) {
    const y = series('triangle', i / 5000, p, 19);
    assert.ok(Math.abs(y) <= p.amplitude * 1.0001);
  }
});

// ---------------------------------------------------------------------------
// #14, #15, #19: the original waveform
// ---------------------------------------------------------------------------

for (const A of [0.5, 1, 7.3, 10]) {
  for (const shape of SHAPES) {
    test(`#14 #15 original peaks at +-A (${shape}, A=${A})`, () => {
      const p = { amplitude: A, offset: 0, frequency: 2 };
      const T = 0.5;
      let min = Infinity;
      let max = -Infinity;
      for (let i = 0; i <= 4000; i++) {
        const y = original(shape, (i / 4000) * T, p);
        min = Math.min(min, y);
        max = Math.max(max, y);
      }
      near(max, A, 1e-9, 'max');
      near(min, -A, 1e-9, 'min');
    });
  }
}

test('#14 #15 original shapes: square +A on [0,T/2), -A on [T/2,T); triangle -A at 0, +A at T/2', () => {
  const p = { amplitude: 2, offset: 0.5, frequency: 1 };
  assert.equal(original('square', 0, p), 2.5);
  assert.equal(original('square', 0.25, p), 2.5);
  assert.equal(original('square', 0.499, p), 2.5);
  assert.equal(original('square', 0.5, p), -1.5);
  assert.equal(original('square', 0.75, p), -1.5);
  near(original('triangle', 0, p), -1.5, 1e-12);
  near(original('triangle', 0.25, p), 0.5, 1e-12);
  near(original('triangle', 0.5, p), 2.5, 1e-12);
  near(original('triangle', 0.75, p), 0.5, 1e-12);
  near(original('triangle', 1, p), -1.5, 1e-12);
});

test('#14 #15 triangle is linear between its extremes', () => {
  const p = { amplitude: 1, offset: 0, frequency: 1 };
  for (let i = 0; i <= 50; i++) {
    const t = (i / 100);
    near(original('triangle', t, p), -1 + 4 * t, 1e-12);
    near(original('triangle', 1 - t, p), -1 + 4 * t, 1e-12);
  }
});

for (const shape of SHAPES) {
  test(`#14 #15 offset shifts every sample by exactly the offset (${shape})`, () => {
    for (const offset of [-2, -1.2, 0.7, 2]) {
      for (const frequency of [1, 3.5, 10]) {
        const base = { amplitude: 3.5, offset: 0, frequency };
        const shifted = { ...base, offset };
        for (let i = 0; i < 300; i++) {
          const t = (i / 300) * 3 / frequency;
          near(original(shape, t, shifted) - original(shape, t, base), offset, 1e-12);
          near(series(shape, t, shifted, 9) - series(shape, t, base, 9), offset, 1e-12);
        }
      }
    }
  });

  test(`#14 #15 original has period 1/f, also for negative t (${shape})`, () => {
    for (const frequency of [1, 2.5, 7.3, 10]) {
      const p = { amplitude: 1.7, offset: 0.4, frequency };
      const T = 1 / frequency;
      for (let i = 0; i < 100; i++) {
        const t = (i + 0.31) / 100 * T - 2 * T; // never exactly on a jump
        near(original(shape, t + T, p), original(shape, t, p), 1e-9);
        near(original(shape, t + 3 * T, p), original(shape, t, p), 1e-9);
      }
    }
  });

  test(`#19 amplitude 0 gives a flat line at the offset, for original and series (${shape})`, () => {
    for (const offset of [-2, 0, 1.3]) {
      const p = { amplitude: 0, offset, frequency: 3 };
      for (let i = 0; i < 200; i++) {
        const t = (i / 200) * 1;
        near(original(shape, t, p), offset, 1e-12);
        near(series(shape, t, p, 7), offset, 1e-12);
      }
    }
  });

  test(`series is periodic with period 1/f (${shape})`, () => {
    const p = { amplitude: 2, offset: -1, frequency: 4 };
    for (let i = 0; i < 100; i++) {
      const t = i / 137;
      near(series(shape, t + 0.25, p, 11), series(shape, t, p, 11), 1e-9);
    }
  });
}

// ---------------------------------------------------------------------------
// sampleCurves
// ---------------------------------------------------------------------------

test('sampleCurves covers exactly [0, 3/f] with count points, both ends included', () => {
  for (const frequency of [1, 2.5, 10]) {
    for (const count of [2, 3, 1500]) {
      const state = { ...DEFAULTS, frequency };
      const c = sampleCurves(state, count);
      for (const arr of [c.t, c.original, c.approx]) {
        assert.ok(arr instanceof Float64Array);
        assert.equal(arr.length, count);
      }
      assert.equal(c.t[0], 0);
      near(c.t[count - 1], 3 / frequency, 1e-12);
      for (let i = 1; i < count; i++) assert.ok(c.t[i] > c.t[i - 1], 'ascending');
    }
  }
});

test('sampleCurves defaults to 1500 points and matches original / series', () => {
  for (const shape of SHAPES) {
    const state = { shape, amplitude: 3.5, offset: -1.2, frequency: 7.3, harmonics: 9 };
    const c = sampleCurves(state);
    assert.equal(c.t.length, 1500);
    for (let i = 0; i < 1500; i += 7) {
      assert.equal(c.original[i], original(shape, c.t[i], state));
      assert.equal(c.approx[i], series(shape, c.t[i], state, 9));
    }
  }
});

test('sampleCurves: 3 cycles are identical copies of one another', () => {
  const state = { shape: 'triangle', amplitude: 1, offset: 0, frequency: 2, harmonics: 5 };
  const c = sampleCurves(state, 1501); // 1500 intervals = 500 per cycle
  for (let i = 0; i < 500; i++) {
    near(c.approx[i], c.approx[i + 500], 1e-9);
    near(c.approx[i], c.approx[i + 1000], 1e-9);
  }
});

test('sampleCurves at N=20 and 1500 points is fast (well under 5 ms)', () => {
  const state = { shape: 'square', amplitude: 10, offset: 2, frequency: 10, harmonics: 20 };
  for (let i = 0; i < 20; i++) sampleCurves(state, 1500); // warm up
  const times = [];
  for (let i = 0; i < 15; i++) {
    const start = performance.now();
    sampleCurves(state, 1500);
    times.push(performance.now() - start);
  }
  times.sort((x, y) => x - y);
  const median = times[Math.floor(times.length / 2)];
  assert.ok(median < 5, `median ${median.toFixed(3)} ms`);
});
