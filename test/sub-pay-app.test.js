import { test } from 'node:test';
import assert from 'node:assert/strict';
import { payApplication, retainage, percentComplete } from '../src/index.js';

const SOV = [
  { description: 'Mobilization & submittals', scheduledValue: 12000, percentComplete: 100 },
  { description: 'Material procurement & delivery', scheduledValue: 48000, percentComplete: 50 },
  { description: 'Phase 1 installation', scheduledValue: 30000, percentComplete: 20 },
  { description: 'Phase 2 installation', scheduledValue: 22000, percentComplete: 0 },
  { description: 'Punch list & closeout', scheduledValue: 8000, percentComplete: 0 },
];

test('pay application: Sub Desk guide worked example ($120,000, 10% retainage)', () => {
  const r = payApplication(SOV, { retainagePct: 10 });
  assert.equal(r.scheduledTotal, 120000);
  assert.equal(r.percentComplete, 35);
  assert.equal(r.totalCompletedAndStored, 42000);
  assert.equal(r.retainage, 4200);
  assert.equal(r.currentPaymentDue, 37800);
  assert.deepEqual(r.lines.map((l) => l.netDue), [10800, 21600, 5400, 0, 0]);
  assert.deepEqual(r.lines.map((l) => l.retainage), [1200, 2400, 600, 0, 0]);
  assert.equal(r.balanced, true);
  assert.equal(r.balanceToFinish, 82200);
});

test('pay application: second period bills only new progress, less retainage', () => {
  const period2 = SOV.map((l, i) => ({ ...l, previousPercentComplete: l.percentComplete, percentComplete: [100, 100, 60, 25, 0][i] }));
  const r = payApplication(period2);
  assert.equal(r.retainagePct, 10);
  // Earned to date: 12,000 + 48,000 + 18,000 + 5,500 = 83,500. Previous: 42,000.
  assert.equal(r.totalCompletedAndStored, 83500);
  assert.equal(r.previousEarnedLessRetainage, 37800);
  assert.ok(Math.abs(r.currentPaymentDue - (83500 * 0.9 - 37800)) < 1e-9);
});

test('pay application: stored materials and approved change orders', () => {
  const r = payApplication(
    [
      { scheduledValue: 50000, percentComplete: 20, storedMaterials: 10000 },
      { scheduledValue: 50000, percentComplete: 0, changeOrders: 10000 },
    ],
    { retainagePct: 5 },
  );
  assert.equal(r.scheduledTotal, 110000);
  assert.equal(r.totalCompletedAndStored, 20000);
  assert.equal(r.storedMaterials, 10000);
  assert.equal(r.retainage, 1000);
  assert.equal(r.currentPaymentDue, 19000);
});

test('pay application: percent complete is clamped to 0 through 100', () => {
  const r = payApplication([{ scheduledValue: 1000, percentComplete: 150 }, { scheduledValue: 1000, percentComplete: -10 }]);
  assert.equal(r.lines[0].completedToDate, 1000);
  assert.equal(r.lines[1].completedToDate, 0);
});

test('pay application: schedule that does not match the contract sum is flagged', () => {
  const r = payApplication(SOV, { originalContractSum: 125000 });
  assert.equal(r.balanced, false);
  assert.equal(payApplication(SOV, { originalContractSum: 110000, netChangeOrders: 10000 }).balanced, true);
});

test('retainage and percent complete helpers', () => {
  assert.deepEqual(retainage(100000), { amount: 100000, retainagePct: 10, retainage: 10000, net: 90000 });
  assert.equal(retainage(42000, 5).net, 39900);
  assert.equal(percentComplete(42000, 120000), 35);
  assert.ok(Number.isNaN(percentComplete(1, 0)));
});
