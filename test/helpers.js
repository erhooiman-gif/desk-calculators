// Test helpers: deep comparison that treats NaN as equal to NaN.
import assert from 'node:assert/strict';

export function sameValue(actual, expected, path = 'result') {
  if (typeof expected === 'number' && typeof actual === 'number') {
    if (Number.isNaN(expected) && Number.isNaN(actual)) return;
    assert.ok(Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(expected)), `${path}: ${actual} !== ${expected}`);
    return;
  }
  if (expected && typeof expected === 'object') {
    assert.ok(actual && typeof actual === 'object', `${path}: expected object`);
    for (const k of Object.keys(expected)) sameValue(actual[k], expected[k], `${path}.${k}`);
    return;
  }
  assert.deepEqual(actual, expected, path);
}

// Deterministic pseudo-random generator so failures are reproducible.
export function rng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
