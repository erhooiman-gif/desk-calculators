/**
 * Shared helpers used across the Desk calculators.
 * These mirror the helper functions in the live site code so results match exactly.
 * @module shared
 */

/**
 * Parse a number the way the live calculators do: accepts numbers or strings such as
 * "1,200,000", "$4,200" or "7.25%". Blank, null or non-numeric input returns the default.
 * @param {unknown} v Value to parse.
 * @param {number} [d=0] Default when the value is missing or not finite.
 * @returns {number}
 */
export function num(v, d = 0) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : d;
  if (v == null || v === '') return d;
  const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : d;
}

/**
 * Clamp a number between a lower and upper bound.
 * @param {number} x
 * @param {number} a Lower bound.
 * @param {number} b Upper bound.
 * @returns {number}
 */
export function clamp(x, a, b) {
  return Math.min(b, Math.max(a, x));
}

/**
 * True when a checkbox-style input is on (the sites send "1" or true).
 * @param {unknown} v
 * @returns {boolean}
 */
export function flag(v) {
  return String(v) === '1' || v === true;
}

/**
 * Monthly payment on a fully amortizing loan.
 * @param {number} principal Loan amount.
 * @param {number} ratePct Annual interest rate in percent (for example 7.25).
 * @param {number} years Amortization term in years.
 * @returns {number} Monthly principal and interest payment. 0 when principal or term is not positive.
 */
export function monthlyPayment(principal, ratePct, years) {
  if (principal <= 0 || years <= 0) return 0;
  const r = ratePct / 100 / 12;
  const n = Math.round(years * 12);
  if (r === 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

/**
 * Loan principal that a given monthly payment supports (present value of an annuity).
 * @param {number} payment Monthly payment.
 * @param {number} ratePct Annual interest rate in percent.
 * @param {number} years Amortization term in years.
 * @returns {number} Loan amount. 0 when payment or term is not positive.
 */
export function loanFromPayment(payment, ratePct, years) {
  if (payment <= 0 || years <= 0) return 0;
  const r = ratePct / 100 / 12;
  const n = Math.round(years * 12);
  if (r === 0) return payment * n;
  return (payment * (1 - Math.pow(1 + r, -n))) / r;
}

/**
 * Remaining balance after a number of payments.
 * @param {number} ratePct Annual interest rate in percent.
 * @param {number} principal Original loan amount.
 * @param {number} payment Monthly payment.
 * @param {number} months Number of payments made.
 * @returns {number} Remaining balance, never below 0.
 */
export function balanceAfter(ratePct, principal, payment, months) {
  const r = ratePct / 100 / 12;
  if (r === 0) return Math.max(0, principal - payment * months);
  const g = Math.pow(1 + r, months);
  return Math.max(0, principal * g - (payment * (g - 1)) / r);
}

/**
 * US federal tax constants for tax year 2026 (IRS Rev. Proc. 2025-32; SSA 2026 wage base),
 * as used by 1099 Tax Math and S Corp Calc.
 */
export const TAX_2026 = Object.freeze({
  year: 2026,
  std: Object.freeze({ single: 16100, mfj: 32200, hoh: 24150 }),
  brackets: Object.freeze({
    single: Object.freeze([[12400, 0.10], [50400, 0.12], [105700, 0.22], [201775, 0.24], [256225, 0.32], [640600, 0.35], [Infinity, 0.37]]),
    mfj: Object.freeze([[24800, 0.10], [100800, 0.12], [211400, 0.22], [403550, 0.24], [512450, 0.32], [768700, 0.35], [Infinity, 0.37]]),
    hoh: Object.freeze([[17700, 0.10], [67450, 0.12], [105700, 0.22], [201750, 0.24], [256200, 0.32], [640600, 0.35], [Infinity, 0.37]]),
  }),
  ssWageBase: 184500,
  ssRate: 0.124,
  medRate: 0.029,
  addlMedRate: 0.009,
  addlMedThreshold: Object.freeze({ single: 200000, mfj: 250000, hoh: 200000 }),
  qbiThreshold: Object.freeze({ single: 201750, mfj: 403500, hoh: 201750 }),
  qbiRange: Object.freeze({ single: 75000, mfj: 150000, hoh: 75000 }),
  futa: 42,
});

/**
 * @typedef {'single'|'mfj'|'hoh'} FilingStatus
 */

/**
 * Normalize a filing status; unknown values fall back to single, like the sites.
 * @param {unknown} s
 * @returns {FilingStatus}
 */
export function filingStatus(s) {
  return TAX_2026.std[/** @type {FilingStatus} */ (s)] != null ? /** @type {FilingStatus} */ (s) : 'single';
}

/**
 * Federal income tax on taxable income using 2026 brackets.
 * @param {number} taxable Taxable income.
 * @param {FilingStatus} [status='single']
 * @returns {number}
 */
export function incomeTax(taxable, status = 'single') {
  const b = TAX_2026.brackets[filingStatus(status)];
  let tax = 0;
  let lo = 0;
  if (taxable <= 0) return 0;
  for (let i = 0; i < b.length; i++) {
    const hi = b[i][0];
    if (taxable > lo) tax += (Math.min(taxable, hi) - lo) * b[i][1];
    lo = hi;
  }
  return tax;
}

/**
 * Marginal federal income tax rate for a taxable income.
 * @param {number} taxable
 * @param {FilingStatus} [status='single']
 * @returns {number} Rate as a decimal, for example 0.22.
 */
export function marginalRate(taxable, status = 'single') {
  const b = TAX_2026.brackets[filingStatus(status)];
  for (let i = 0; i < b.length; i++) if (taxable <= b[i][0]) return b[i][1];
  return 0.37;
}

/**
 * Self-employment tax (Schedule SE).
 * @param {number} profit Net self-employment profit.
 * @param {number} [wages=0] W-2 wages already subject to Social Security.
 * @param {FilingStatus} [status='single']
 * @returns {{base:number, ss:number, med:number, addl:number, total:number, deductible:number}}
 *   base is 92.35% of profit; deductible is half of Social Security plus Medicare (not Additional Medicare).
 */
export function selfEmploymentTax(profit, wages = 0, status = 'single') {
  wages = Math.max(0, wages || 0);
  const base = Math.max(0, profit) * 0.9235;
  if (base < 400) return { base, ss: 0, med: 0, addl: 0, total: 0, deductible: 0 };
  const ss = TAX_2026.ssRate * Math.min(base, Math.max(0, TAX_2026.ssWageBase - wages));
  const med = TAX_2026.medRate * base;
  const thr = TAX_2026.addlMedThreshold[filingStatus(status)];
  const addl = TAX_2026.addlMedRate * Math.max(0, base - Math.max(0, thr - wages));
  return { base, ss, med, addl, total: ss + med + addl, deductible: (ss + med) / 2 };
}

/**
 * FICA on W-2 wages, employee and employer halves.
 * @param {number} wages
 * @param {FilingStatus} [status='single']
 * @returns {{employee:number, employer:number, addl:number}}
 */
export function fica(wages, status = 'single') {
  wages = Math.max(0, wages);
  const ss = 0.062 * Math.min(wages, TAX_2026.ssWageBase);
  const med = 0.0145 * wages;
  const addl = TAX_2026.addlMedRate * Math.max(0, wages - TAX_2026.addlMedThreshold[filingStatus(status)]);
  return { employee: ss + med + addl, employer: ss + med, addl };
}

/**
 * Section 199A qualified business income deduction (simplified: ignores UBIA, net capital gain
 * and the minimum deduction).
 * @param {number} qbi Qualified business income.
 * @param {number} tiBeforeQbi Taxable income before the QBI deduction.
 * @param {number} [w2=0] W-2 wages paid by the business.
 * @param {FilingStatus} [status='single']
 * @param {boolean} [sstb=false] Whether the business is a specified service trade or business.
 * @returns {number}
 */
export function qbiDeduction(qbi, tiBeforeQbi, w2 = 0, status = 'single', sstb = false) {
  status = filingStatus(status);
  qbi = Math.max(0, qbi);
  w2 = Math.max(0, w2 || 0);
  if (qbi <= 0 || tiBeforeQbi <= 0) return 0;
  const thr = TAX_2026.qbiThreshold[status];
  const rng = TAX_2026.qbiRange[status];
  const phase = clamp((tiBeforeQbi - thr) / rng, 0, 1);
  let q = qbi;
  let w = w2;
  if (sstb) {
    const app = 1 - phase;
    q *= app;
    w *= app;
  }
  const tentative = 0.2 * q;
  const wageLimit = 0.5 * w;
  let ded;
  if (phase === 0) ded = tentative;
  else if (tentative <= wageLimit) ded = tentative;
  else if (phase < 1) ded = tentative - (tentative - wageLimit) * phase;
  else ded = wageLimit;
  return Math.max(0, Math.min(ded, 0.2 * tiBeforeQbi));
}
