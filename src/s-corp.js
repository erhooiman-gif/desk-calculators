/**
 * S corp vs Schedule C (sole-proprietor LLC) tax comparison for tax year 2026.
 * Matches the calculator at https://scorpcalc.com.
 * @module s-corp
 */
import { num, flag, filingStatus, TAX_2026, selfEmploymentTax, fica, qbiDeduction, incomeTax } from './shared.js';

/**
 * Personal income tax pieces for one scenario.
 * @param {string} st Filing status.
 * @param {number} agi Adjusted gross income.
 * @param {number} qbiBase QBI before limits.
 * @param {number} w2 W-2 wages paid by the business.
 * @param {boolean} sstb
 * @param {number} stateRate State rate as a decimal.
 * @returns {{qbi:number, ti:number, inc:number, state:number}}
 */
function personal(st, agi, qbiBase, w2, sstb, stateRate) {
  /** @type {import('./shared.js').FilingStatus} */
  const fs = filingStatus(st);
  const std = TAX_2026.std[fs] || TAX_2026.std.single;
  const tiPre = Math.max(0, agi - std);
  const qbi = qbiDeduction(qbiBase, tiPre, w2, fs, sstb);
  const ti = Math.max(0, tiPre - qbi);
  return { qbi, ti, inc: incomeTax(ti, fs), state: Math.max(0, agi) * stateRate };
}

/**
 * @typedef {Object} SCorpInput
 * @property {'single'|'mfj'|'hoh'} [status='single'] Filing status.
 * @property {number|string} profit Annual business profit before owner salary.
 * @property {number|string} salary Reasonable S corp salary (capped at profit).
 * @property {number|string} [state_rate=0] State income tax rate, percent.
 * @property {number|string} [costs=0] Extra yearly S corp costs (payroll service, tax prep).
 * @property {number|string} [entity_tax=0] State entity-level tax on S corp income, percent.
 * @property {boolean|string|number} [sstb=false] Specified service trade or business.
 */

/**
 * Compare total tax as a sole-proprietor LLC against an S corp with a salary.
 * Savings = LLC total - S corp total (negative means the LLC is cheaper).
 *
 * @param {SCorpInput} input
 * @returns {{profit:number, salary:number, salaryShare:number, llc:number, scorp:number, savings:number,
 *   se:ReturnType<typeof selfEmploymentTax>, pL:{qbi:number, ti:number, inc:number, state:number},
 *   pS:{qbi:number, ti:number, inc:number, state:number}, f:{employee:number, employer:number, addl:number},
 *   futa:number, k1:number, entityTax:number, costs:number, payrollTax:number}}
 */
export function sCorpComparison(input) {
  /** @type {any} */
  const i = input || {};
  const st = filingStatus(i.status || 'single');
  const profit = Math.max(0, num(i.profit));
  const salary = Math.min(Math.max(0, num(i.salary)), profit);
  const stateRate = num(i.state_rate) / 100;
  const costs = Math.max(0, num(i.costs));
  const entity = num(i.entity_tax) / 100;
  const sstb = flag(i.sstb);
  // LLC taxed as sole proprietor
  const se = selfEmploymentTax(profit, 0, st);
  const agiL = profit - se.deductible;
  const pL = personal(st, agiL, profit - se.deductible, 0, sstb, stateRate);
  const llc = pL.inc + se.total + pL.state;
  // S corp: salary through payroll, rest as distributions
  const f = fica(salary, st);
  const futa = salary > 0 ? TAX_2026.futa : 0;
  const k1 = Math.max(0, profit - salary - f.employer - futa - costs);
  const entityTax = k1 * entity;
  const agiS = salary + k1;
  const pS = personal(st, agiS, k1, salary, sstb, stateRate);
  const scorp = pS.inc + f.employee + f.employer + futa + entityTax + costs + pS.state;
  const savings = llc - scorp;
  return {
    profit,
    salary,
    salaryShare: profit > 0 ? salary / profit : NaN,
    llc,
    scorp,
    savings,
    se,
    pL,
    pS,
    f,
    futa,
    k1,
    entityTax,
    costs,
    payrollTax: f.employee + f.employer + futa,
  };
}
