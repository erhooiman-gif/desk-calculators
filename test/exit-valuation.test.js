import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  sdeRebuild, classifyAddBack, ADD_BACK_TYPES, cashFlowCarry, dscrBand, industryRange, exitValuation,
  estimatedNetProceeds, INDUSTRY_MULTIPLES, EXIT_VALUATION_DEFAULTS,
} from '../src/index.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} !== ${b}`);

test('SDE rebuild: accepted, rejected and haircut add-backs', () => {
  const r = sdeRebuild({
    netIncome: 100000,
    items: [
      { type: 'owner_salary', amount: 80000 },
      { type: 'da', amount: 20000 },
      { type: 'personal_undocumented', amount: 10000 },
      { type: 'growth_capex', amount: 10000 },
    ],
  });
  assert.equal(r.reportedSde, 220000);
  assert.equal(r.accepted, 105000);
  assert.equal(r.rejected, 15000);
  assert.equal(r.conservativeSde, 205000);
  assert.equal(r.rows.length, 4);
  assert.equal(r.rows[3].buyer, 'haircut');
});

test('SDE rebuild: unknown add-back types are treated as undocumented', () => {
  assert.equal(classifyAddBack('nope'), ADD_BACK_TYPES.personal_undocumented);
  const r = sdeRebuild({ netIncome: 0, items: [{ type: 'mystery', amount: 5000 }] });
  assert.equal(r.conservativeSde, 0);
  assert.equal(r.reportedSde, 5000);
});

const CARRY = {
  sde: 250000, replacementSalary: 80000, capex: 12000, targetDscr: 1.25, rate: 10.5, years: 10,
  downPct: 10, workingCapital: 25000, closingCosts: 20000, askingPrice: 850000,
};

test('cash flow carry: asking-price check defaults', () => {
  const r = cashFlowCarry(CARRY);
  assert.equal(r.cashFlowForDebt, 158000);
  close(r.annualDsCapacity, 158000 / 1.25);
  assert.equal(r.projectAtAsking, 895000);
  close(r.buyerCashAtAsking, 89500);
  close(r.loanAtAsking, 805500);
  close(r.dscrAtAsking, 158000 / r.adsAtAsking);
  close(r.gap, 850000 - r.maxBusinessPrice);
  close(r.askMultiple, 850000 / 250000);
  assert.equal(cashFlowCarry({ ...CARRY, targetDscr: 0 }).targetDscr, 1.25);
});

test('DSCR bands', () => {
  assert.equal(dscrBand(1.3), 'ok');
  assert.equal(dscrBand(1.25), 'ok');
  assert.equal(dscrBand(1.2), 'mid');
  assert.equal(dscrBand(1.0), 'no');
  assert.equal(dscrBand(Infinity), 'ok');
});

test('industry range: multiples of SDE', () => {
  const r = industryRange({ ...CARRY, multipleLow: 2.5, multipleHigh: 4 });
  assert.equal(r.askLow, 625000);
  assert.equal(r.askMid, 812500);
  assert.equal(r.askHigh, 1000000);
  close(r.carry.maxBusinessPrice, cashFlowCarry(CARRY).maxBusinessPrice);
});

test('exit valuation: getexitdesk.com industry bands and lender defaults', () => {
  assert.equal(Object.keys(INDUSTRY_MULTIPLES).length, 17);
  const r = exitValuation({ industry: 'hvac', sde: 250000, replacementSalary: 70000, askingPrice: 850000 });
  assert.equal(r.multipleLow, 3);
  assert.equal(r.multipleHigh, 5);
  assert.equal(r.askLow, 750000);
  assert.equal(r.askHigh, 1250000);
  const c = cashFlowCarry({ ...CARRY, replacementSalary: 70000, ...EXIT_VALUATION_DEFAULTS });
  close(r.bankPrice, Math.max(0, c.maxBusinessPrice));
  close(r.gapToBank, 850000 - r.bankPrice);
  const none = exitValuation({ sde: 100000 });
  assert.equal(none.industry, 'Other / not listed');
  assert.equal(none.gapToBank, null);
});

test('estimated net proceeds', () => {
  const r = estimatedNetProceeds({
    salePrice: 1000000, debtPayoff: 200000, brokerFeePct: 10, transactionCosts: 15000, sellerNote: 100000,
    cashRetained: 50000, taxBasis: 300000, taxRatePct: 20,
  });
  assert.equal(r.brokerFee, 100000);
  assert.equal(r.netBeforeTax, 1000000 - 200000 - 100000 - 15000 - 100000 + 50000);
  assert.equal(r.estimatedTax, 140000);
  assert.equal(r.netAfterTax, r.netBeforeTax - 140000);
  assert.equal(r.totalToSeller, r.netAfterTax + 100000);
  const flat = estimatedNetProceeds({ salePrice: 500000, brokerFee: 25000, brokerFeePct: 50 });
  assert.equal(flat.brokerFee, 25000);
  assert.equal(flat.estimatedTax, 0);
});
