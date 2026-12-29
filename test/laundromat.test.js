import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laundromat, turnsPerDay, revenueFromTurns, monthlyPayment } from '../src/index.js';

const DEFAULTS = {
  price: '450,000', revenue: '234,000', rent: '48,000', utilities: '52,000', repairs: '12,000', insurance: '6,000',
  labor: '18,000', other: '9,000', capex: '8,000', down: '10', rate: '10.5', term: '10', mult_low: '3', mult_high: '4',
};

test('laundromat: laundromatcalc.com default inputs', () => {
  const r = laundromat(DEFAULTS);
  assert.equal(r.expenses, 145000);
  assert.equal(r.sde, 89000);
  assert.ok(Math.abs(r.mult - 450000 / 89000) < 1e-12);
  assert.equal(r.low, 267000);
  assert.equal(r.high, 356000);
  assert.ok(Math.abs(r.utilShare - 52000 / 234000) < 1e-12);
  assert.ok(Math.abs(r.rentShare - 48000 / 234000) < 1e-12);
  assert.equal(r.loan, 405000);
  assert.ok(Math.abs(r.ds - monthlyPayment(405000, 10.5, 10) * 12) < 1e-6);
  assert.ok(Math.abs(r.dscr - 89000 / r.ds) < 1e-12);
  assert.ok(Math.abs(r.afterDebt - (89000 - r.ds - 8000)) < 1e-9);
  assert.equal(r.cash, 45000);
  assert.ok(Math.abs(r.coc - r.afterDebt / 45000) < 1e-12);
  assert.ok(Math.abs(r.revMult - 450000 / 234000) < 1e-12);
});

test('laundromat: reversed multiples are swapped, blank term defaults to 10', () => {
  const r = laundromat({ ...DEFAULTS, mult_low: 4, mult_high: 3 });
  assert.equal(r.lo, 3);
  assert.equal(r.hi, 4);
  assert.deepEqual(laundromat({ ...DEFAULTS, term: '' }), laundromat(DEFAULTS));
});

test('laundromat: no owner earnings gives NaN multiple', () => {
  const r = laundromat({ ...DEFAULTS, revenue: 100000 });
  assert.ok(r.sde < 0);
  assert.ok(Number.isNaN(r.mult));
  assert.equal(r.low, 0);
});

test('turns per day: guide worked example', () => {
  const t = turnsPerDay({ washerRevenue: 200000, washers: 30, vendPrice: 4 });
  assert.ok(Math.abs(t - 4.5662) < 1e-3);
  assert.equal(t.toFixed(1), '4.6');
  assert.ok(Number.isNaN(turnsPerDay({ washerRevenue: 1, washers: 0, vendPrice: 4 })));
});

test('revenue from turns inverts turns per day', () => {
  const rev = revenueFromTurns({ washers: 30, vendPrice: 4, turns: 4.5662100456621 });
  assert.ok(Math.abs(rev - 200000) < 1e-3);
  assert.equal(revenueFromTurns({ washers: 10, vendPrice: 5, turns: 3, daysOpen: 300 }), 45000);
});
