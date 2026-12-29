import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateSde, sdeFromAddbacks, sbaAcquisition, sdeValuation, monthlyPayment, loanFromPayment } from '../src/index.js';
import { sameValue } from './helpers.js';

const SDE_DEFAULTS = {
  revenue: '1,200,000', net_income: '140,000', owner_comp: '95,000', owner_benefits: '14,000', interest: '9,000',
  da: '22,000', one_time: '12,000', personal: '8,000', other_owner_pay: '0', manager_salary: '75,000', mult_low: '2.5', mult_high: '3.5',
};

test('SDE: sdecalc.com default inputs', () => {
  const r = calculateSde(SDE_DEFAULTS);
  assert.equal(r.standard, 140000);
  assert.equal(r.discretionary, 20000);
  assert.equal(r.addbacks, 160000);
  assert.equal(r.sde, 300000);
  assert.equal(r.ebitda, 225000);
  assert.equal(r.margin, 0.25);
  assert.equal(r.low, 750000);
  assert.equal(r.mid, 900000);
  assert.equal(r.high, 1050000);
  assert.ok(Math.abs(r.discShare - 20000 / 300000) < 1e-12);
});

test('SDE: subtracts other working owner pay and swaps reversed multiples', () => {
  const r = calculateSde({ ...SDE_DEFAULTS, other_owner_pay: 50000, mult_low: 4, mult_high: 3 });
  assert.equal(r.sde, 250000);
  assert.equal(r.lo, 3);
  assert.equal(r.hi, 4);
  assert.equal(r.low, 750000);
  assert.equal(r.high, 1000000);
});

test('SDE: negative SDE gives zero value and NaN shares', () => {
  const r = calculateSde({ net_income: -10000 });
  assert.equal(r.sde, -10000);
  assert.equal(r.low, 0);
  assert.equal(r.high, 0);
  assert.ok(Number.isNaN(r.discShare));
  assert.ok(Number.isNaN(r.margin));
});

test('SDE: accepts numbers and formatted strings alike', () => {
  assert.deepEqual(calculateSde({ net_income: 100000, owner_comp: 50000 }), calculateSde({ net_income: '$100,000', owner_comp: '50,000' }));
});

test('loan helpers: standard amortization and zero rate', () => {
  // $100,000 at 6% for 30 years is about $599.55 per month.
  assert.ok(Math.abs(monthlyPayment(100000, 6, 30) - 599.55) < 0.01);
  assert.equal(monthlyPayment(120000, 0, 10), 1000);
  assert.equal(monthlyPayment(0, 6, 30), 0);
  assert.ok(Math.abs(loanFromPayment(monthlyPayment(250000, 7.25, 30), 7.25, 30) - 250000) < 1e-6);
  assert.equal(loanFromPayment(1000, 0, 10), 120000);
});

const SBA_DEFAULTS = {
  price: 1000000, sde: 330000, buyerCashPct: 10, sbaRate: 10.5, workingCapital: 50000, closingCosts: 40000,
  sbaYears: 10, sellerNotePct: 10, sellerRate: 6, sellerYears: 10, ownerSalary: 80000, capex: 10000,
};

test('SBA 7(a): smalldealdesk.com default inputs', () => {
  const r = sbaAcquisition(SBA_DEFAULTS);
  assert.equal(r.projectCost, 1090000);
  assert.equal(r.buyerCash, 109000);
  assert.equal(r.sellerNote, 100000);
  assert.equal(r.sbaLoan, 881000);
  assert.ok(Math.abs(r.sbaMonthly - monthlyPayment(881000, 10.5, 10)) < 1e-9);
  assert.ok(Math.abs(r.sellerMonthly - monthlyPayment(100000, 6, 10)) < 1e-9);
  assert.equal(r.cashFlowForDebt, 240000);
  assert.ok(r.dscr > 1.15);
  assert.equal(r.passesDscr, true);
  assert.equal(r.requiredEquity, 109000);
  assert.equal(r.passesEquity, true);
  assert.ok(Math.abs(r.cashOnCash - r.freeCashFlow / 109000) < 1e-12);
});

test('SBA 7(a): standby seller note has no payment and counts toward equity up to half', () => {
  const r = sbaAcquisition({ ...SBA_DEFAULTS, buyerCashPct: 5, sellerStandby: true });
  assert.equal(r.sellerMonthly, 0);
  assert.equal(r.countedEquity, r.buyerCash + Math.min(100000, r.requiredEquity / 2));
  assert.equal(r.passesEquity, true);
  const noStandby = sbaAcquisition({ ...SBA_DEFAULTS, buyerCashPct: 5 });
  assert.equal(noStandby.passesEquity, false);
});

test('SBA 7(a): no debt gives infinite DSCR, no buyer cash gives null cash-on-cash', () => {
  const r = sbaAcquisition({ price: 100000, buyerCashPct: 100, sbaRate: 10, sbaYears: 10, sde: 50000 });
  assert.equal(r.sbaLoan, 0);
  assert.equal(r.dscr, Infinity);
  const z = sbaAcquisition({ ...SBA_DEFAULTS, buyerCashPct: 0 });
  assert.equal(z.cashOnCash, null);
});

test('SBA 7(a): parses formatted string inputs', () => {
  const a = sbaAcquisition(SBA_DEFAULTS);
  const b = sbaAcquisition({ ...SBA_DEFAULTS, price: '1,000,000', sde: '$330,000' });
  sameValue(b, a);
});

test('Small Deal Desk valuation defaults', () => {
  const r = sdeValuation({
    netIncome: '150,000', ownerSalaryAddback: '90,000', interest: '10,000', depreciation: '20,000', oneTime: '5,000', personal: '5,000',
    multipleLow: 2.5, multipleHigh: 3.5, replacementSalary: 80000, capex: 10000, targetDscr: 1.25, rate: 10.5, years: 10, downPct: 10,
  });
  assert.equal(sdeFromAddbacks({ netIncome: 150000, ownerSalaryAddback: 90000, interest: 10000, depreciation: 20000, oneTime: 5000, personal: 5000 }), 280000);
  assert.equal(r.sde, 280000);
  assert.equal(r.low, 700000);
  assert.equal(r.mid, 840000);
  assert.equal(r.high, 980000);
  assert.equal(r.cashFlowForDebt, 190000);
  assert.ok(Math.abs(r.annualDsCapacity - 152000) < 1e-9);
  assert.ok(Math.abs(r.maxPriceByDebt - r.loanCapacity / 0.9) < 1e-6);
});
