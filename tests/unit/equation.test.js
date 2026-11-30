// Unit tests for equation.js (T11, #72). Test objectives: #64 (the equation shows the series with the
// current values), #65 (it follows the controls and equals the graph's series).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { equationContent } from '../../site/js/equation.js';
import { series } from '../../site/js/fourier.js';
import { DEFAULTS } from '../../site/js/state.js';

const MINUS = '−';
const state = (over = {}) => ({ ...DEFAULTS, ...over });

test('defaults: square wave gives exactly the strings of the contract', () => {
  assert.deepEqual(equationContent(state({ shape: 'square' })), {
    title: 'Fourier series: square wave, N = 7',
    general: ['x(t) = c + (4A/π) ·', 'Σ sin(2π·k·f·t) / k'],
    note: 'k = 1, 3, 5 … ≤ N (odd harmonics only)',
    values: 'With the current values (A 1.0, offset 0.0, f 1.0 Hz):',
    head: 'x(t) = 0.0',
    terms: ['+ 1.27·sin(2π·1.0·t)', '+ 0.42·sin(2π·3.0·t)', '+ 0.25·sin(2π·5.0·t)', '+ 0.18·sin(2π·7.0·t)'],
  });
});

test('defaults: trapezoid wave', () => {
  assert.deepEqual(equationContent(state({ shape: 'trapezoid' })), {
    title: 'Fourier series: trapezoid wave, N = 7',
    general: ['x(t) = c + (4A/π) ·', 'Σ [sin(kπ/8) / (kπ/8)] · sin(2π·k·f·t) / k'],
    note: 'k = 1, 3, 5 … ≤ N (odd harmonics only)',
    values: 'With the current values (A 1.0, offset 0.0, f 1.0 Hz):',
    head: 'x(t) = 0.0',
    terms: ['+ 1.24·sin(2π·1.0·t)', '+ 0.33·sin(2π·3.0·t)', '+ 0.12·sin(2π·5.0·t)', '+ 0.03·sin(2π·7.0·t)'],
  });
});

test('defaults: triangle wave', () => {
  assert.deepEqual(equationContent(state({ shape: 'triangle' })), {
    title: 'Fourier series: triangle wave, N = 7',
    general: ['x(t) = c − (8A/π²) ·', 'Σ cos(2π·k·f·t) / k²'],
    note: 'k = 1, 3, 5 … ≤ N (odd harmonics only)',
    values: 'With the current values (A 1.0, offset 0.0, f 1.0 Hz):',
    head: 'x(t) = 0.0',
    terms: [
      `${MINUS} 0.81·cos(2π·1.0·t)`,
      `${MINUS} 0.09·cos(2π·3.0·t)`,
      `${MINUS} 0.03·cos(2π·5.0·t)`,
      `${MINUS} 0.02·cos(2π·7.0·t)`,
    ],
  });
});

test('triangle with A 2.5, offset −0.7, f 3.0, N 5: head, 3 terms, first term negative', () => {
  const c = equationContent(state({ shape: 'triangle', amplitude: 2.5, offset: -0.7, frequency: 3, harmonics: 5 }));
  assert.equal(c.head, `x(t) = ${MINUS}0.7`);
  assert.equal(c.terms.length, 3);
  assert.equal(c.terms[0], `${MINUS} 2.03·cos(2π·3.0·t)`);
  assert.equal(c.terms[1], `${MINUS} 0.23·cos(2π·9.0·t)`);
  assert.equal(c.terms[2], `${MINUS} 0.08·cos(2π·15.0·t)`);
  assert.equal(c.values, `With the current values (A 2.5, offset ${MINUS}0.7, f 3.0 Hz):`);
  assert.equal(c.title, 'Fourier series: triangle wave, N = 5');
});

test('the title and the values line follow the state', () => {
  for (const shape of ['square', 'triangle', 'trapezoid']) {
    for (const harmonics of [1, 2, 13, 20]) {
      const c = equationContent(state({ shape, harmonics, amplitude: 4.2, offset: 1.5, frequency: 9.9 }));
      assert.equal(c.title, `Fourier series: ${shape} wave, N = ${harmonics}`);
      assert.equal(c.values, 'With the current values (A 4.2, offset 1.5, f 9.9 Hz):');
      assert.equal(c.head, 'x(t) = 1.5');
    }
  }
});

test('the number of terms is the number of odd k up to N (4 at N = 7, 10 at N = 20, 1 at N = 1 and 2)', () => {
  for (const shape of ['square', 'triangle', 'trapezoid']) {
    assert.equal(equationContent(state({ shape, harmonics: 7 })).terms.length, 4);
    assert.equal(equationContent(state({ shape, harmonics: 20 })).terms.length, 10);
    assert.equal(equationContent(state({ shape, harmonics: 1 })).terms.length, 1);
    assert.equal(equationContent(state({ shape, harmonics: 2 })).terms.length, 1);
    assert.equal(equationContent(state({ shape, harmonics: 3 })).terms.length, 2);
  }
});

test('frequencies show one decimal: f = 1.3, k = 19 gives 24.7', () => {
  const c = equationContent(state({ shape: 'square', frequency: 1.3, harmonics: 19 }));
  assert.equal(c.terms.length, 10);
  assert.equal(c.terms[9], '+ 0.07·sin(2π·24.7·t)');
  assert.equal(c.terms[0], '+ 1.27·sin(2π·1.3·t)');
});

test('the trapezoid shows its negative coefficients from k = 9 with U+2212', () => {
  const c = equationContent(state({ shape: 'trapezoid', harmonics: 20 }));
  const negative = c.terms.filter((t) => t.startsWith(MINUS));
  assert.deepEqual(
    negative.map((t) => Number(/2π·(\d+)\.0/.exec(t)[1])),
    [9, 11, 13, 15],
  );
  assert.equal(c.terms[4], `${MINUS} 0.02·sin(2π·9.0·t)`);
});

test('U+2212 everywhere: no ASCII hyphen in any text, and no "−0.00" or "− 0.00"', () => {
  for (const shape of ['square', 'triangle', 'trapezoid']) {
    for (const harmonics of [1, 7, 20]) {
      for (const offset of [-2, -0.7, 0, 1.1]) {
        const c = equationContent(state({ shape, harmonics, offset, amplitude: 0.1 }));
        const all = [c.title, ...c.general, c.note, c.values, c.head, ...c.terms].join('\n');
        assert.ok(!all.includes('-'), `no ASCII hyphen in ${shape} N=${harmonics}`);
        assert.ok(!/[−]\s*0\.00/.test(all), `no negative zero in ${shape} N=${harmonics}`);
      }
    }
  }
});

test('a coefficient that rounds to 0.00 is still listed, with a plus sign', () => {
  // A = 0.1: the triangle's k = 3 term is −0.009, which shows as 0.01, and k = 5 is −0.003, which shows as 0.00.
  const c = equationContent(state({ shape: 'triangle', amplitude: 0.1, harmonics: 7 }));
  assert.deepEqual(c.terms, [
    `${MINUS} 0.08·cos(2π·1.0·t)`,
    `${MINUS} 0.01·cos(2π·3.0·t)`,
    '+ 0.00·cos(2π·5.0·t)',
    '+ 0.00·cos(2π·7.0·t)',
  ]);
  // The trapezoid at N = 20 has a term of about 0.004 at k = 17.
  const t = equationContent(state({ shape: 'trapezoid', harmonics: 20 }));
  assert.equal(t.terms[8], '+ 0.00·sin(2π·17.0·t)');
  // Amplitude 0: every term is listed as "+ 0.00".
  const z = equationContent(state({ shape: 'triangle', amplitude: 0, harmonics: 5 }));
  assert.deepEqual(z.terms, ['+ 0.00·cos(2π·1.0·t)', '+ 0.00·cos(2π·3.0·t)', '+ 0.00·cos(2π·5.0·t)']);
});

test('the general formula stays the same whatever the values, and is a fresh array each time', () => {
  const a = equationContent(state({ shape: 'square', amplitude: 9 }));
  const b = equationContent(state({ shape: 'square', amplitude: 1 }));
  assert.deepEqual(a.general, b.general);
  assert.notEqual(a.general, b.general);
  a.general[0] = 'changed';
  assert.equal(equationContent(state({ shape: 'square' })).general[0], 'x(t) = c + (4A/π) ·');
});

test('equation equals graph: parsing the terms and summing them gives series within rounding (#65)', () => {
  const cases = [];
  for (const shape of ['square', 'triangle', 'trapezoid']) {
    for (const harmonics of [1, 3, 7, 20]) {
      cases.push({ shape, harmonics, amplitude: 1, offset: 0, frequency: 1 });
      cases.push({ shape, harmonics, amplitude: 2.5, offset: -0.7, frequency: 3 });
      cases.push({ shape, harmonics, amplitude: 10, offset: 2, frequency: 1.3 });
    }
  }
  for (const s of cases) {
    const c = equationContent(s);
    const parsed = c.terms.map((text) => {
      const m = /^([+−]) (\d+\.\d\d)·(sin|cos)\(2π·(\d+\.\d)·t\)$/.exec(text);
      assert.ok(m, `term "${text}" has the documented format`);
      return { sign: m[1] === '+' ? 1 : -1, magnitude: Number(m[2]), fn: m[3], frequency: Number(m[4]) };
    });
    const head = Number(/^x\(t\) = (.+)$/.exec(c.head)[1].replace(MINUS, '-'));
    for (let i = 0; i < 40; i++) {
      const t = (i / 40) * (3 / s.frequency);
      let sum = head;
      for (const p of parsed) sum += p.sign * p.magnitude * Math[p.fn](2 * Math.PI * p.frequency * t);
      const tolerance = 0.005 * parsed.length + 1e-9;
      assert.ok(
        Math.abs(sum - series(s.shape, t, s, s.harmonics)) <= tolerance,
        `${JSON.stringify(s)} t=${t}: ${sum} vs ${series(s.shape, t, s, s.harmonics)}`,
      );
    }
  }
});
