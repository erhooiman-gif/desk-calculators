/**
 * 1099 self-employment tax, QBI deduction estimate and quarterly estimated tax for tax year 2026.
 * Matches the calculator at https://1099taxmath.com.
 * @module tax-1099
 */
import { num, flag, filingStatus, TAX_2026, selfEmploymentTax, fica, qbiDeduction, incomeTax, marginalRate } from './shared.js';

/**
 * 2026 estimated tax due dates.
 * @type {ReadonlyArray<readonly [string, string, string]>}
 */
export const ESTIMATED_TAX_DUE_DATES_2026 = /** @type {ReadonlyArray<readonly [string, string, string]>} */ (Object.freeze([
  Object.freeze(['Q1', 'Apr 15, 2026', '2026-04-15']),
  Object.freeze(['Q2', 'Jun 15, 2026', '2026-06-15']),
  Object.freeze(['Q3', 'Sep 15, 2026', '2026-09-15']),
  Object.freeze(['Q4', 'Jan 15, 2027', '2027-01-15']),
]));

/**
 * Next 2026 estimated tax due date on or after a date.
 * @param {string} [today] ISO date (YYYY-MM-DD). Defaults to the current UTC date, as the site does.
 * @returns {string|null} For example "Jan 15, 2027", or null after the last date.
 */
export function nextEstimatedTaxDueDate(today) {
  const t = today || new Date().toISOString().slice(0, 10);
  for (let k = 0; k < ESTIMATED_TAX_DUE_DATES_2026.length; k++) {
    if (ESTIMATED_TAX_DUE_DATES_2026[k][2] >= t) return ESTIMATED_TAX_DUE_DATES_2026[k][1];
  }
  return null;
}

/**
 * @typedef {Object} Tax1099Input
 * @property {'single'|'mfj'|'hoh'} [status='single'] Filing status.
 * @property {number|string} profit Net 1099 profit.
 * @property {number|string} [wages=0] W-2 wages.
 * @property {number|string} [withholding=0] Federal income tax withheld.
 * @property {number|string} [prior_tax=0] Prior-year total tax, for the prior-year safe harbor.
 * @property {boolean|string|number} [high_agi=false] Prior-year AGI over $150,000 (110% safe harbor).
 * @property {number|string} [state_rate=0] State income tax rate, percent.
 * @property {boolean|string|number} [sstb=false] Specified service trade or business.
 * @property {string} [today] ISO date used to pick the next due date.
 */

/**
 * Estimate 2026 federal tax for a 1099 earner and the quarterly payment that avoids an underpayment penalty.
 *
 * AGI = profit + wages - half of SE tax. Taxable income = AGI - standard deduction - QBI deduction.
 * Required annual payment = the smaller of 90% of this year's tax and the prior-year safe harbor
 * (100% or 110% of prior-year tax). Quarterly = (required - withholding) / 4.
 *
 * @param {Tax1099Input} input
 * @returns {{st:string, profit:number, se:ReturnType<typeof selfEmploymentTax>, agi:number, std:number, qbi:number,
 *   taxable:number, inc:number, total:number, wh:number, required:number, method:'prior'|'current', quarterly:number,
 *   full:number, stateQ:number, setAside:number, marginal:number, effective:number,
 *   due:typeof ESTIMATED_TAX_DUE_DATES_2026, next:string|null}}
 */
export function tax1099(input) {
  /** @type {any} */
  const i = input || {};
  const st = i.status || 'single';
  const profit = Math.max(0, num(i.profit));
  const wages = Math.max(0, num(i.wages));
  const wh = Math.max(0, num(i.withholding));
  const stateRate = num(i.state_rate) / 100;
  const prior = Math.max(0, num(i.prior_tax));
  const highAgi = flag(i.high_agi);
  const sstb = flag(i.sstb);
  const se = selfEmploymentTax(profit, wages, st);
  const f = fica(wages, st);
  const agi = profit + wages - se.deductible;
  const std = TAX_2026.std[st] || TAX_2026.std.single;
  const tiPre = Math.max(0, agi - std);
  const qbi = qbiDeduction(profit - se.deductible, tiPre, 0, st, sstb);
  const taxable = Math.max(0, tiPre - qbi);
  const inc = incomeTax(taxable, st);
  const total = inc + se.total + f.addl;
  const current90 = total * 0.9;
  const priorSafe = prior > 0 ? prior * (highAgi ? 1.1 : 1.0) : Infinity;
  const required = Math.min(current90, priorSafe);
  const quarterly = Math.max(0, required - wh) / 4;
  const full = Math.max(0, total - wh) / 4;
  const stateQ = (profit * stateRate) / 4;
  const setAside = profit > 0 ? (Math.max(0, total - wh) + profit * stateRate) / profit : NaN;
  return {
    st,
    profit,
    se,
    agi,
    std,
    qbi,
    taxable,
    inc,
    total,
    wh,
    required,
    method: priorSafe < current90 ? 'prior' : 'current',
    quarterly,
    full,
    stateQ,
    setAside,
    marginal: marginalRate(taxable, st),
    effective: profit + wages > 0 ? total / (profit + wages) : NaN,
    due: ESTIMATED_TAX_DUE_DATES_2026,
    next: nextEstimatedTaxDueDate(i.today),
  };
}
