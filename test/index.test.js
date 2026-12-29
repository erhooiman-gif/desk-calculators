import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as lib from '../src/index.js';

test('index re-exports every module function', async () => {
  for (const f of ['sde', 'dscr', 'house-hack', 'mhp', 'tax-1099', 's-corp', 'laundromat', 'exit-valuation', 'sub-pay-app', 'shared']) {
    const m = await import(`../src/${f}.js`);
    for (const k of Object.keys(m)) assert.ok(k in lib, `${f}.${k} is not exported from index`);
  }
});

test('package metadata', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.name, 'desk-calculators');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.scripts.test, 'node --test');
  assert.deepEqual(pkg.dependencies ?? {}, {});
});

test('no em dashes or en dashes in any shipped file', () => {
  const root = new URL('../', import.meta.url);
  const files = ['README.md', 'LICENSE', 'package.json', ...readdirSync(new URL('src/', root)).map((f) => `src/${f}`), ...readdirSync(new URL('test/', root)).map((f) => `test/${f}`)];
  for (const f of files) {
    const text = readFileSync(new URL(f, root), 'utf8');
    assert.ok(!/[\u2014\u2013]/.test(text), `${f} contains an em or en dash`);
  }
});
