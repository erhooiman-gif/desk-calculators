import { test } from 'node:test';
import assert from 'node:assert/strict';
import { houseHack, monthlyPayment } from '../src/index.js';

const DEFAULTS = {
  price: '400,000', units: '2', rent_unit: '1,800', vacancy: '5', tax: '4,800', insurance: '1,800', down: '3.5', rate: '6.75',
  term: '30', ufmip: '1.75', mip: '0.55', closing: '12,000', repairs: '250', other: '100', current_rent: '1,800', mgmt: '8',
};

test('house hack: househackcalc.com default inputs (duplex)', () => {
  const r = houseHack(DEFAULTS);
  assert.equal(r.units, 2);
  assert.equal(r.down, 14000);
  assert.ok(Math.abs(r.loan - 386000 * 1.0175) < 1e-6);
  assert.ok(Math.abs(r.pi - monthlyPayment(r.loan, 6.75, 30)) < 1e-9);
  assert.ok(Math.abs(r.mi - (386000 * 0.0055) / 12) < 1e-9);
  assert.ok(Math.abs(r.collected - 1800 * 0.95) < 1e-9);
  assert.ok(Math.abs(r.net - (r.piti + 250 + 100 - r.collected)) < 1e-9);
  assert.ok(Math.abs(r.savings - (1800 - r.net)) < 1e-9);
  assert.equal(r.cash, 26000);
  assert.equal(r.selfSuff, null);
  assert.ok(Math.abs(r.principal1 - (r.pi - (r.loan * 0.0675) / 12)) < 1e-9);
  assert.ok(Math.abs(r.yearOneReturn - ((r.savings * 12 + r.principal1 * 12) / 26000)) < 1e-12);
});

test('house hack: triplex checks FHA self-sufficiency and move-out cash flow', () => {
  const r = houseHack({ ...DEFAULTS, units: '3' });
  assert.equal(r.units, 3);
  assert.ok(Math.abs(r.collected - 2 * 1800 * 0.95) < 1e-9);
  assert.ok(r.selfSuff);
  assert.equal(r.selfSuff.have, 5400 * 0.75);
  assert.equal(r.selfSuff.need, r.piti);
  assert.equal(r.selfSuff.pass, r.selfSuff.have >= r.piti);
  assert.ok(Math.abs(r.moveOut - (5400 * 0.95 * 0.92 - r.piti - 350)) < 1e-9);
});

test('house hack: units are clamped to 2 through 4, default 2', () => {
  assert.equal(houseHack({ ...DEFAULTS, units: 1 }).units, 2);
  assert.equal(houseHack({ ...DEFAULTS, units: 9 }).units, 4);
  assert.equal(houseHack({ ...DEFAULTS, units: '' }).units, 2);
});

test('house hack: no cash to close gives NaN return', () => {
  const r = houseHack({ ...DEFAULTS, down: 0, closing: 0 });
  assert.ok(Number.isNaN(r.yearOneReturn));
});
