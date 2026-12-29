import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mobileHomePark, parkNoi, monthlyPayment } from '../src/index.js';

const DEFAULTS = {
  lots: '60', occupied: '51', lot_rent: '425', other_income: '1,200', tax: '18,000', insurance: '9,000', utilities: '21,000',
  repairs: '15,000', payroll: '12,000', other_exp: '6,000', mgmt: '5', reserve: '100', cap: '8', asking: '2,100,000',
  ltv: '70', rate: '7.25', amort: '25', increase: '25', moveouts: '1',
};

test('MHP: mhpcalc.com default inputs', () => {
  const r = mobileHomePark(DEFAULTS);
  const income = 51 * 425 * 12 + 1200 * 12;
  assert.equal(r.a.income, income);
  assert.ok(Math.abs(r.a.mgmt - income * 0.05) < 1e-9);
  assert.equal(r.a.fixed, 81000);
  assert.equal(r.a.reserves, 6000);
  const noi = income - income * 0.05 - 81000 - 6000;
  assert.ok(Math.abs(r.a.noi - noi) < 1e-9);
  assert.ok(Math.abs(r.value - noi / 0.08) < 1e-6);
  assert.equal(r.occRate, 51 / 60);
  assert.ok(Math.abs(r.impliedCap - noi / 2100000) < 1e-12);
  assert.equal(r.perLot, 35000);
  assert.equal(r.loan, 1470000);
  assert.ok(Math.abs(r.ds - monthlyPayment(1470000, 7.25, 25) * 12) < 1e-6);
  assert.ok(Math.abs(r.dscr - noi / r.ds) < 1e-12);
  assert.ok(Math.abs(r.coc - (noi - r.ds) / 630000) < 1e-12);
  assert.ok(Math.abs(r.bumpValue - r.bumpNoi / 0.08) < 1e-6);
  assert.ok(Math.abs(r.gap - (2100000 / r.value - 1)) < 1e-12);
  assert.equal(r.lose, 1);
});

test('MHP: occupied lots and move-outs are capped', () => {
  const r = mobileHomePark({ ...DEFAULTS, occupied: 80, moveouts: 100 });
  assert.equal(r.occ, 60);
  assert.equal(r.lose, 60);
});

test('MHP: zero cap rate or asking price gives NaN ratios', () => {
  const r = mobileHomePark({ ...DEFAULTS, cap: 0, asking: 0 });
  assert.ok(Number.isNaN(r.value));
  assert.ok(Number.isNaN(r.impliedCap));
  assert.ok(Number.isNaN(r.gap));
});

test('parkNoi matches the analysis NOI', () => {
  const r = mobileHomePark(DEFAULTS);
  assert.deepEqual(parkNoi(51, 425, DEFAULTS), r.a);
});
