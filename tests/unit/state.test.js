// State rules (T3, #47): defaults, shape switching, Clear, clamping and snapping, subscribers.
// Increment 2 (T10, #61 rules): the third shape, trapezoid.
// Contract: docs/implementation-plan.md §3, docs/implementation-plan-increment-2.md §3,
// docs/decisions.md D-23, D-24, D-28, D-40.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, DEFAULTS, RANGES, SHAPES } from '../../site/js/state.js';

const DEFAULT_SNAPSHOT = { shape: 'square', amplitude: 1, offset: 0, frequency: 1, harmonics: 7 };

function changeEverything(store) {
  store.setShape('triangle');
  store.set('amplitude', 3);
  store.set('offset', -1.5);
  store.set('frequency', 4);
  store.set('harmonics', 12);
}

test('defaults on create: square, A 1, offset 0, 1 Hz, N 7 (D-23, D-28)', () => {
  const store = createStore();
  assert.deepEqual(store.get(), DEFAULT_SNAPSHOT);
  assert.deepEqual({ ...DEFAULTS }, DEFAULT_SNAPSHOT);
});

test('get() returns a snapshot that callers cannot use to mutate the store', () => {
  const store = createStore();
  const snap = store.get();
  snap.amplitude = 9;
  snap.shape = 'triangle';
  assert.deepEqual(store.get(), DEFAULT_SNAPSHOT);
  assert.notEqual(store.get(), store.get());
});

test('switching shape resets every setting to defaults with the new shape (D-24)', () => {
  const store = createStore();
  changeEverything(store);
  assert.equal(store.get().shape, 'triangle');
  assert.equal(store.get().amplitude, 3);
  store.setShape('square');
  assert.deepEqual(store.get(), DEFAULT_SNAPSHOT);
});

test('switching to the other shape from a changed square resets values and keeps the new shape', () => {
  const store = createStore();
  store.set('amplitude', 5);
  store.set('harmonics', 3);
  store.setShape('triangle');
  assert.deepEqual(store.get(), { ...DEFAULT_SNAPSHOT, shape: 'triangle' });
});

test('selecting the current shape changes nothing and notifies nobody (D-24)', () => {
  const store = createStore();
  store.set('amplitude', 4);
  let calls = 0;
  store.subscribe(() => calls++);
  store.setShape('square');
  assert.equal(calls, 0);
  assert.equal(store.get().amplitude, 4);
});

test('an unknown shape is ignored', () => {
  const store = createStore();
  store.set('amplitude', 4);
  let calls = 0;
  store.subscribe(() => calls++);
  store.setShape('sawtooth');
  assert.equal(calls, 0);
  assert.deepEqual(store.get(), { ...DEFAULT_SNAPSHOT, amplitude: 4 });
});

test('clear restores square and defaults from triangle with changed values (D-28)', () => {
  const store = createStore();
  changeEverything(store);
  store.clear();
  assert.deepEqual(store.get(), DEFAULT_SNAPSHOT);
});

test('clear restores defaults from square with changed values', () => {
  const store = createStore();
  store.set('offset', 2);
  store.set('frequency', 10);
  store.clear();
  assert.deepEqual(store.get(), DEFAULT_SNAPSHOT);
});

test('clear on defaults changes nothing and notifies nobody', () => {
  const store = createStore();
  let calls = 0;
  store.subscribe(() => calls++);
  store.clear();
  assert.equal(calls, 0);
});

test('set clamps to RANGES', () => {
  const store = createStore();
  store.set('amplitude', 25);
  assert.equal(store.get().amplitude, RANGES.amplitude.max);
  store.set('amplitude', -3);
  assert.equal(store.get().amplitude, RANGES.amplitude.min);
  store.set('offset', -9);
  assert.equal(store.get().offset, -2);
  store.set('offset', 9);
  assert.equal(store.get().offset, 2);
  store.set('frequency', 0.2);
  assert.equal(store.get().frequency, 1);
  store.set('frequency', 50);
  assert.equal(store.get().frequency, 10);
  store.set('harmonics', 0);
  assert.equal(store.get().harmonics, 1);
  store.set('harmonics', 99);
  assert.equal(store.get().harmonics, 20);
});

test('set snaps to the 0.1 step for continuous settings and removes float noise', () => {
  const store = createStore();
  store.set('amplitude', 0.30000000000000004);
  assert.equal(store.get().amplitude, 0.3);
  store.set('amplitude', 2.36);
  assert.equal(store.get().amplitude, 2.4);
  store.set('offset', -1.04);
  assert.equal(store.get().offset, -1);
  store.set('frequency', 3.27);
  assert.equal(store.get().frequency, 3.3);
  store.set('offset', -0.01);
  assert.equal(Object.is(store.get().offset, 0), true, 'no negative zero');
});

test('set snaps harmonics to whole numbers', () => {
  const store = createStore();
  store.set('harmonics', 4.6);
  assert.equal(store.get().harmonics, 5);
  store.set('harmonics', 4.4);
  assert.equal(store.get().harmonics, 4);
});

test('set accepts numeric strings as from input.value', () => {
  const store = createStore();
  store.set('amplitude', '2.5');
  assert.equal(store.get().amplitude, 2.5);
  store.set('offset', '-0.7');
  assert.equal(store.get().offset, -0.7);
  store.set('harmonics', '11');
  assert.equal(store.get().harmonics, 11);
});

test('set ignores NaN, non-numeric strings, empty strings and unknown keys', () => {
  const store = createStore();
  store.set('amplitude', 4);
  let calls = 0;
  store.subscribe(() => calls++);
  store.set('amplitude', NaN);
  store.set('amplitude', 'abc');
  store.set('amplitude', '');
  store.set('amplitude', '   ');
  store.set('amplitude', Infinity);
  store.set('shape', 'triangle');
  store.set('sawtooth', 2);
  assert.equal(calls, 0);
  assert.deepEqual(store.get(), { ...DEFAULT_SNAPSHOT, amplitude: 4 });
});

test('subscribers are called once per real change, with the new state', () => {
  const store = createStore();
  const seen = [];
  store.subscribe((state) => seen.push(state));
  store.set('amplitude', 2);
  store.set('harmonics', 5);
  store.setShape('triangle');
  store.clear();
  assert.equal(seen.length, 4);
  assert.equal(seen[0].amplitude, 2);
  assert.equal(seen[1].harmonics, 5);
  assert.equal(seen[2].shape, 'triangle');
  assert.equal(seen[2].amplitude, 1, 'shape switch notifies with reset values');
  assert.deepEqual(seen[3], DEFAULT_SNAPSHOT);
});

test('subscribers are not called on subscribe or when nothing changes', () => {
  const store = createStore();
  let calls = 0;
  store.subscribe(() => calls++);
  assert.equal(calls, 0);
  store.set('amplitude', 1);
  store.set('amplitude', 1.04);
  assert.equal(calls, 0);
  store.set('amplitude', 99);
  assert.equal(calls, 1);
  store.set('amplitude', 10);
  assert.equal(calls, 1);
});

test('the notified snapshot is a copy, not the internal state', () => {
  const store = createStore();
  let received = null;
  store.subscribe((state) => {
    received = state;
  });
  store.set('amplitude', 3);
  received.amplitude = 9;
  assert.equal(store.get().amplitude, 3);
});

test('unsubscribe stops notifications and is safe to call twice', () => {
  const store = createStore();
  let calls = 0;
  const unsubscribe = store.subscribe(() => calls++);
  store.set('amplitude', 2);
  unsubscribe();
  store.set('amplitude', 3);
  unsubscribe();
  assert.equal(calls, 1);
});

test('several subscribers each receive every change; one may unsubscribe during notification', () => {
  const store = createStore();
  const log = [];
  const unsubscribeFirst = store.subscribe(() => {
    log.push('a');
    unsubscribeFirst();
  });
  store.subscribe(() => log.push('b'));
  store.set('amplitude', 2);
  store.set('amplitude', 3);
  assert.deepEqual(log, ['a', 'b', 'b']);
});

test('createStore takes missing keys from DEFAULTS and normalises given values', () => {
  const store = createStore({ amplitude: '4.26', shape: 'triangle' });
  assert.deepEqual(store.get(), { ...DEFAULT_SNAPSHOT, shape: 'triangle', amplitude: 4.3 });
});

test('stores are independent of each other', () => {
  const a = createStore();
  const b = createStore();
  a.set('amplitude', 7);
  assert.equal(b.get().amplitude, 1);
  assert.equal(DEFAULTS.amplitude, 1);
});

// ---------- increment 2: three shapes (T10, #61) ----------

function changeValues(store) {
  store.set('amplitude', 3);
  store.set('offset', -1.5);
  store.set('frequency', 4);
  store.set('harmonics', 12);
}

test('SHAPES lists the three waveforms in display order: Triangle, Square, Trapezoid (D-40)', () => {
  assert.deepEqual([...SHAPES], ['triangle', 'square', 'trapezoid']);
  assert.ok(Object.isFrozen(SHAPES), 'SHAPES is frozen');
  assert.ok(SHAPES.includes(DEFAULTS.shape), 'the default shape is one of SHAPES');
});

test('DEFAULTS are unchanged by increment 2: still square (D-28)', () => {
  assert.deepEqual({ ...DEFAULTS }, DEFAULT_SNAPSHOT);
});

test('switching to the trapezoid resets every setting to the defaults with the trapezoid (D-24)', () => {
  for (const from of ['square', 'triangle']) {
    const store = createStore({ shape: from });
    changeValues(store);
    store.setShape('trapezoid');
    assert.deepEqual(store.get(), { ...DEFAULT_SNAPSHOT, shape: 'trapezoid' }, `from ${from}`);
  }
});

test('switching away from the trapezoid resets every setting to the defaults with the new shape (D-24)', () => {
  for (const to of ['square', 'triangle']) {
    const store = createStore({ shape: 'trapezoid' });
    changeValues(store);
    assert.equal(store.get().amplitude, 3);
    store.setShape(to);
    assert.deepEqual(store.get(), { ...DEFAULT_SNAPSHOT, shape: to }, `to ${to}`);
  }
});

test('every switch between two different shapes resets and notifies once', () => {
  for (const from of SHAPES) {
    for (const to of SHAPES) {
      if (from === to) continue;
      const store = createStore({ shape: from });
      changeValues(store);
      const seen = [];
      store.subscribe((state) => seen.push(state));
      store.setShape(to);
      assert.equal(seen.length, 1, `${from} → ${to} notifies once`);
      assert.deepEqual(seen[0], { ...DEFAULT_SNAPSHOT, shape: to }, `${from} → ${to}`);
    }
  }
});

test('selecting the trapezoid again while on the trapezoid changes nothing and notifies nobody', () => {
  const store = createStore({ shape: 'trapezoid' });
  store.set('amplitude', 4);
  let calls = 0;
  store.subscribe(() => calls++);
  store.setShape('trapezoid');
  assert.equal(calls, 0);
  assert.deepEqual(store.get(), { ...DEFAULT_SNAPSHOT, shape: 'trapezoid', amplitude: 4 });
});

test('clear from the trapezoid returns to Square and the defaults (D-28)', () => {
  const store = createStore();
  store.setShape('trapezoid');
  changeValues(store);
  store.clear();
  assert.deepEqual(store.get(), DEFAULT_SNAPSHOT);

  const untouched = createStore({ shape: 'trapezoid' });
  let calls = 0;
  untouched.subscribe(() => calls++);
  untouched.clear();
  assert.equal(calls, 1, 'clear from the untouched trapezoid still switches to square');
  assert.deepEqual(untouched.get(), DEFAULT_SNAPSHOT);
});

test('unknown shapes are still ignored, on the trapezoid too', () => {
  const store = createStore({ shape: 'trapezoid' });
  store.set('amplitude', 4);
  let calls = 0;
  store.subscribe(() => calls++);
  for (const shape of ['sawtooth', 'Trapezoid', 'TRAPEZOID', 'trapezoid ', '', undefined, null, 3, ['trapezoid']]) {
    store.setShape(/** @type {any} */ (shape));
  }
  assert.equal(calls, 0);
  assert.deepEqual(store.get(), { ...DEFAULT_SNAPSHOT, shape: 'trapezoid', amplitude: 4 });
});

test('createStore accepts the trapezoid and still ignores unknown shapes', () => {
  assert.deepEqual(createStore({ shape: 'trapezoid' }).get(), { ...DEFAULT_SNAPSHOT, shape: 'trapezoid' });
  assert.deepEqual(createStore({ shape: 'trapezoid', harmonics: 20, offset: '-0.7' }).get(), {
    ...DEFAULT_SNAPSHOT,
    shape: 'trapezoid',
    harmonics: 20,
    offset: -0.7,
  });
  assert.deepEqual(createStore({ shape: 'sawtooth' }).get(), DEFAULT_SNAPSHOT);
});

test('numeric settings work on the trapezoid as on the other shapes', () => {
  const store = createStore({ shape: 'trapezoid' });
  store.set('amplitude', 2.36);
  store.set('offset', 9);
  store.set('frequency', '3.27');
  store.set('harmonics', 20);
  assert.deepEqual(store.get(), { shape: 'trapezoid', amplitude: 2.4, offset: 2, frequency: 3.3, harmonics: 20 });
});
