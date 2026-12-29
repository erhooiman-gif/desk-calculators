import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  tax1099, nextEstimatedTaxDueDate, ESTIMATED_TAX_DUE_DATES_2026, sCorpComparison,
  incomeTax, selfEmploymentTax, qbiDeduction, marginalRate, TAX_2026,
} from '../src/index.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} !== ${b}`);

test('income tax: 2026 single brackets', () => {
  close(incomeTax(12400, 'single'), 1240);
  close(incomeTax(50400, 'single'), 1240 + 38000 * 0.12);
  assert.equal(incomeTax(0, 'single'), 0);
  assert.equal(incomeTax(-5, 'mfj'), 0);
  assert.equal(marginalRate(60000, 'single'), 0.22);
  assert.equal(marginalRate(5000000, 'mfj'), 0.37);
});

test('self-employment tax: 15.3% on 92.35% of profit, none under $400 base', () => {
  const se = selfEmploymentTax(100000, 0, 'single');
  close(se.base, 92350);
  close(se.ss, 92350 * 0.124);
  close(se.med, 92350 * 0.029);
  close(se.total, 92350 * 0.153);
  close(se.deductible, se.total / 2);
  assert.equal(selfEmploymentTax(400, 0, 'single').total, 0);
});

test('self-employment tax: Social Security wage base and W-2 wages', () => {
  const se = selfEmploymentTax(300000, 0, 'single');
  close(se.ss, TAX_2026.ssWageBase * 0.124);
  const withWages = selfEmploymentTax(50000, 184500, 'single');
  assert.equal(withWages.ss, 0);
});

test('QBI: 20% below the threshold, wage limit above the phase-in range', () => {
  close(qbiDeduction(100000, 80000, 0, 'single', false), 16000);
  close(qbiDeduction(100000, 80000, 0, 'single', false), Math.min(20000, 0.2 * 80000));
  assert.equal(qbiDeduction(200000, 500000, 0, 'single', false), 0);
  close(qbiDeduction(200000, 500000, 100000, 'single', false), 40000);
  close(qbiDeduction(400000, 500000, 100000, 'single', false), 50000);
  assert.equal(qbiDeduction(0, 50000), 0);
});

const T_DEFAULTS = { status: 'single', profit: '95,000', wages: '0', withholding: '0', prior_tax: '18,000', state_rate: '5', today: '2026-12-25' };

test('1099: 1099taxmath.com default inputs', () => {
  const r = tax1099(T_DEFAULTS);
  const se = selfEmploymentTax(95000, 0, 'single');
  close(r.se.total, se.total);
  close(r.agi, 95000 - se.deductible);
  assert.equal(r.std, 16100);
  close(r.taxable, r.agi - 16100 - r.qbi);
  close(r.total, r.inc + se.total);
  close(r.required, Math.min(r.total * 0.9, 18000));
  close(r.quarterly, r.required / 4);
  close(r.full, r.total / 4);
  close(r.stateQ, (95000 * 0.05) / 4);
  close(r.setAside, (r.total + 95000 * 0.05) / 95000);
  assert.equal(r.next, 'Jan 15, 2027');
  assert.equal(r.due, ESTIMATED_TAX_DUE_DATES_2026);
});

test('1099: prior-year safe harbor method and 110% for high AGI', () => {
  const r = tax1099({ ...T_DEFAULTS, prior_tax: 5000 });
  assert.equal(r.method, 'prior');
  close(r.required, 5000);
  const h = tax1099({ ...T_DEFAULTS, prior_tax: 5000, high_agi: '1' });
  close(h.required, 5500);
  const c = tax1099({ ...T_DEFAULTS, prior_tax: 0 });
  assert.equal(c.method, 'current');
  close(c.required, c.total * 0.9);
});

test('1099: withholding reduces quarterly payments, never below zero', () => {
  const r = tax1099({ ...T_DEFAULTS, withholding: 1000000 });
  assert.equal(r.quarterly, 0);
  assert.equal(r.full, 0);
});

test('1099: married filing jointly uses its own standard deduction', () => {
  assert.equal(tax1099({ ...T_DEFAULTS, status: 'mfj' }).std, 32200);
  assert.equal(tax1099({ ...T_DEFAULTS, status: 'hoh' }).std, 24150);
});

test('next estimated tax due date', () => {
  assert.equal(nextEstimatedTaxDueDate('2026-01-01'), 'Apr 15, 2026');
  assert.equal(nextEstimatedTaxDueDate('2026-04-15'), 'Apr 15, 2026');
  assert.equal(nextEstimatedTaxDueDate('2026-04-16'), 'Jun 15, 2026');
  assert.equal(nextEstimatedTaxDueDate('2026-09-16'), 'Jan 15, 2027');
  assert.equal(nextEstimatedTaxDueDate('2027-01-16'), null);
});

const S_DEFAULTS = { status: 'single', profit: '150,000', salary: '70,000', state_rate: '5', costs: '2,500', entity_tax: '0' };

test('S corp: scorpcalc.com default inputs', () => {
  const r = sCorpComparison(S_DEFAULTS);
  const se = selfEmploymentTax(150000, 0, 'single');
  close(r.se.total, se.total);
  close(r.llc, r.pL.inc + se.total + r.pL.state);
  assert.equal(r.futa, 42);
  close(r.k1, 150000 - 70000 - r.f.employer - 42 - 2500);
  close(r.payrollTax, r.f.employee + r.f.employer + 42);
  close(r.scorp, r.pS.inc + r.payrollTax + r.costs + r.pS.state);
  close(r.savings, r.llc - r.scorp);
  close(r.salaryShare, 70000 / 150000);
  assert.ok(r.savings > 0);
});

test('S corp: salary is capped at profit and zero salary has no FUTA', () => {
  const r = sCorpComparison({ ...S_DEFAULTS, salary: 500000 });
  assert.equal(r.salary, 150000);
  const z = sCorpComparison({ ...S_DEFAULTS, salary: 0 });
  assert.equal(z.futa, 0);
  assert.equal(z.payrollTax, 0);
});

test('S corp: entity-level tax and extra costs reduce savings', () => {
  const base = sCorpComparison(S_DEFAULTS);
  const taxed = sCorpComparison({ ...S_DEFAULTS, entity_tax: 5 });
  close(taxed.entityTax, taxed.k1 * 0.05);
  assert.ok(taxed.savings < base.savings);
  const costly = sCorpComparison({ ...S_DEFAULTS, costs: 20000 });
  assert.ok(costly.savings < base.savings);
});
