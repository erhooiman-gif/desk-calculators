import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dscrLoan, dscrRatio, monthlyPayment } from '../src/index.js';

const DEFAULTS = { price: '350,000', rent: '2,900', tax: '4,200', insurance: '1,800', hoa: '0', down: '25', rate: '7.25', term: '30', io: '0', target: '1', closing: '3' };

test('DSCR loan: dscrloancalc.com default inputs', () => {
  const r = dscrLoan(DEFAULTS);
  assert.equal(r.loan, 262500);
  assert.ok(Math.abs(r.pi - monthlyPayment(262500, 7.25, 30)) < 1e-9);
  assert.equal(r.tia, 500);
  assert.ok(Math.abs(r.dscr - 2900 / r.pitia) < 1e-12);
  assert.ok(Math.abs(r.cashflow - (2900 - r.pitia)) < 1e-12);
  assert.equal(r.rentNeeded, r.pitia);
  assert.equal(r.cash, 350000 * 0.25 + 350000 * 0.03);
  assert.equal(r.io, false);
  // At a 1.00 target the max loan payment equals rent minus taxes, insurance and HOA.
  assert.ok(Math.abs(monthlyPayment(r.maxLoan, 7.25, 30) - (2900 - 500)) < 1e-6);
  assert.ok(Math.abs(r.maxPrice - r.maxLoan / 0.75) < 1e-6);
});

test('DSCR loan: interest-only payment and max loan', () => {
  const r = dscrLoan({ ...DEFAULTS, io: '1', target: '1.25' });
  assert.equal(r.io, true);
  assert.ok(Math.abs(r.pi - (262500 * 0.0725) / 12) < 1e-9);
  const maxPI = 2900 / 1.25 - 500;
  assert.ok(Math.abs(r.maxLoan - maxPI / (0.0725 / 12)) < 1e-6);
  assert.ok(Math.abs(r.rentNeeded - r.pitia * 1.25) < 1e-9);
});

test('DSCR loan: interest-only at 0% rate has unbounded max loan', () => {
  const r = dscrLoan({ ...DEFAULTS, io: true, rate: 0 });
  assert.equal(r.maxLoan, Infinity);
});

test('DSCR loan: 100% down gives zero loan and infinite max price', () => {
  const r = dscrLoan({ ...DEFAULTS, down: 100 });
  assert.equal(r.loan, 0);
  assert.equal(r.maxPrice, Infinity);
  assert.equal(r.pi, 0);
  assert.ok(Math.abs(r.dscr - 2900 / 500) < 1e-12);
});

test('DSCR loan: blank term defaults to 30 years, blank target to 1', () => {
  const a = dscrLoan({ ...DEFAULTS, term: '', target: '' });
  const b = dscrLoan({ ...DEFAULTS, term: 30, target: 1 });
  assert.deepEqual(a, b);
});

test('dscrRatio', () => {
  assert.equal(dscrRatio(2500, 2000), 1.25);
  assert.ok(Number.isNaN(dscrRatio(2500, 0)));
});
