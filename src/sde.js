/**
 * Seller's discretionary earnings (SDE), SBA 7(a) acquisition debt service and DSCR.
 * Matches the calculators at https://sdecalc.com and https://smalldealdesk.com.
 * @module sde
 */
import { num, monthlyPayment, loanFromPayment } from './shared.js';

/**
 * @typedef {Object} SdeInput
 * @property {number|string} [revenue] Annual revenue.
 * @property {number|string} [net_income] Reported pre-tax profit.
 * @property {number|string} [owner_comp] Owner salary and draws.
 * @property {number|string} [owner_benefits] Owner benefits and payroll taxes.
 * @property {number|string} [interest] Interest expense.
 * @property {number|string} [da] Depreciation and amortization.
 * @property {number|string} [one_time] One-time expenses.
 * @property {number|string} [personal] Personal expenses run through the business.
 * @property {number|string} [other_owner_pay] Pay for other working owners that a buyer must replace.
 * @property {number|string} [manager_salary] Cost of a paid manager, used for buyer EBITDA.
 * @property {number|string} [mult_low] Low SDE multiple (the site default is 2.5).
 * @property {number|string} [mult_high] High SDE multiple (the site default is 3.5).
 */

/**
 * Build SDE from reported profit and add-backs, as on sdecalc.com.
 *
 * SDE = net income + owner pay + owner benefits + interest + D&A + one-time + personal - other working owner pay.
 * Buyer EBITDA = SDE - manager salary. Value range = SDE x low and high multiples (floored at 0).
 *
 * @param {SdeInput} [input={}]
 * @returns {{revenue:number, net:number, standard:number, discretionary:number, addbacks:number, other:number,
 *   sde:number, margin:number, ebitda:number, low:number, high:number, mid:number, discShare:number,
 *   addShare:number, lo:number, hi:number}}
 */
export function calculateSde(input = /** @type {any} */ ({})) {
  const i = input;
  const revenue = num(i.revenue);
  const net = num(i.net_income);
  const owner = num(i.owner_comp);
  const ben = num(i.owner_benefits);
  const interest = num(i.interest);
  const da = num(i.da);
  const once = num(i.one_time);
  const personal = num(i.personal);
  const other = num(i.other_owner_pay);
  const mgr = num(i.manager_salary);
  let lo = num(i.mult_low);
  let hi = num(i.mult_high);
  if (hi < lo) {
    const t = hi;
    hi = lo;
    lo = t;
  }
  const standard = owner + ben + interest + da; // routinely accepted
  const discretionary = once + personal; // need receipts
  const addbacks = standard + discretionary;
  const sde = net + addbacks - other;
  const ebitda = sde - mgr;
  return {
    revenue,
    net,
    standard,
    discretionary,
    addbacks,
    other,
    sde,
    margin: revenue > 0 ? sde / revenue : NaN,
    ebitda,
    low: Math.max(0, sde * lo),
    high: Math.max(0, sde * hi),
    mid: Math.max(0, (sde * (lo + hi)) / 2),
    discShare: sde > 0 ? discretionary / sde : NaN,
    addShare: sde > 0 ? addbacks / sde : NaN,
    lo,
    hi,
  };
}

/**
 * SDE from the Small Deal Desk business valuation calculator inputs.
 * SDE = net income + owner salary add-back + interest + depreciation + one-time + personal.
 * @param {{netIncome?:number|string, ownerSalaryAddback?:number|string, interest?:number|string,
 *   depreciation?:number|string, oneTime?:number|string, personal?:number|string}} [input={}]
 * @returns {number}
 */
export function sdeFromAddbacks(input = /** @type {any} */ ({})) {
  const p = input;
  return num(p.netIncome) + num(p.ownerSalaryAddback) + num(p.interest) + num(p.depreciation) + num(p.oneTime) + num(p.personal);
}

/**
 * @typedef {Object} SbaInput
 * @property {number|string} price Purchase price.
 * @property {number|string} [workingCapital=0] Working capital financed in the project.
 * @property {number|string} [closingCosts=0] Closing costs and fees financed in the project.
 * @property {number|string} buyerCashPct Buyer cash injection as a percent of total project cost.
 * @property {number|string} sbaRate SBA loan annual interest rate, percent.
 * @property {number|string} sbaYears SBA loan term, years.
 * @property {number|string} [sellerNotePct=0] Seller note as a percent of purchase price.
 * @property {number|string} [sellerRate=0] Seller note annual interest rate, percent.
 * @property {number|string} [sellerYears=0] Seller note term, years.
 * @property {boolean|string|number} [sellerStandby=false] True when the seller note is on full standby (no payments).
 * @property {number|string} sde Seller's discretionary earnings.
 * @property {number|string} [ownerSalary=0] Salary the buyer pays themselves or a manager.
 * @property {number|string} [capex=0] Annual sustaining capital spending.
 */

/**
 * SBA 7(a)-style acquisition loan, annual debt service and DSCR, as on smalldealdesk.com.
 *
 * Project cost = price + working capital + closing costs.
 * Buyer cash = project cost x buyer cash %.
 * Seller note = price x seller note %.
 * SBA loan = project cost - buyer cash - seller note.
 * Cash flow for debt = SDE - owner salary - capex. DSCR = cash flow for debt / annual debt service.
 * Equity check: buyer cash plus standby credit (standby note, capped at half of the 10% equity requirement)
 * must reach 10% of project cost.
 *
 * @param {SbaInput} input
 * @returns {{projectCost:number, buyerCash:number, sellerNote:number, sbaLoan:number, sbaMonthly:number,
 *   sellerMonthly:number, annualDebtService:number, cashFlowForDebt:number, dscr:number, passesDscr:boolean,
 *   requiredEquity:number, countedEquity:number, passesEquity:boolean, freeCashFlow:number, cashOnCash:number|null}}
 */
export function sbaAcquisition(input) {
  /** @type {any} */
  const p = input || {};
  const price = num(p.price);
  const workingCapital = num(p.workingCapital);
  const closingCosts = num(p.closingCosts);
  const buyerCashPct = num(p.buyerCashPct);
  const sellerNotePct = num(p.sellerNotePct);
  const sellerStandby = Boolean(p.sellerStandby);
  const projectCost = price + workingCapital + closingCosts;
  const buyerCash = (projectCost * buyerCashPct) / 100;
  const sellerNote = (price * sellerNotePct) / 100;
  const sbaLoan = Math.max(0, projectCost - buyerCash - sellerNote);
  const sbaMonthly = monthlyPayment(sbaLoan, num(p.sbaRate), num(p.sbaYears));
  const sellerMonthly = sellerStandby ? 0 : monthlyPayment(sellerNote, num(p.sellerRate), num(p.sellerYears));
  const annualDebtService = (sbaMonthly + sellerMonthly) * 12;
  const cashFlowForDebt = num(p.sde) - num(p.ownerSalary) - num(p.capex);
  const dscr = annualDebtService > 0 ? cashFlowForDebt / annualDebtService : Infinity;
  const requiredEquity = projectCost * 0.10;
  const standbyCredit = sellerStandby ? Math.min(sellerNote, requiredEquity / 2) : 0;
  const countedEquity = buyerCash + standbyCredit;
  const freeCashFlow = cashFlowForDebt - annualDebtService;
  return {
    projectCost,
    buyerCash,
    sellerNote,
    sbaLoan,
    sbaMonthly,
    sellerMonthly,
    annualDebtService,
    cashFlowForDebt,
    dscr,
    passesDscr: dscr >= 1.15,
    requiredEquity,
    countedEquity,
    passesEquity: countedEquity + 0.005 >= requiredEquity,
    freeCashFlow,
    cashOnCash: buyerCash > 0 ? freeCashFlow / buyerCash : null,
  };
}

/**
 * Business valuation from an SDE multiple plus the most a lender-style DSCR supports,
 * as on the Small Deal Desk business valuation calculator.
 * @param {{netIncome?:number|string, ownerSalaryAddback?:number|string, interest?:number|string,
 *   depreciation?:number|string, oneTime?:number|string, personal?:number|string, multipleLow?:number|string,
 *   multipleHigh?:number|string, replacementSalary?:number|string, capex?:number|string, targetDscr?:number|string,
 *   rate?:number|string, years?:number|string, downPct?:number|string}} input
 * @returns {{sde:number, low:number, mid:number, high:number, cashFlowForDebt:number, annualDsCapacity:number,
 *   loanCapacity:number, maxPriceByDebt:number}}
 */
export function sdeValuation(input) {
  /** @type {any} */
  const p = input || {};
  const sde = sdeFromAddbacks(p);
  const cashFlowForDebt = sde - num(p.replacementSalary) - num(p.capex);
  const annualDsCapacity = Math.max(0, cashFlowForDebt / num(p.targetDscr));
  const loanCapacity = loanFromPayment(annualDsCapacity / 12, num(p.rate), num(p.years));
  const downPct = num(p.downPct);
  const maxPrice = downPct >= 100 ? Infinity : loanCapacity / (1 - downPct / 100);
  const lo = num(p.multipleLow);
  const hi = num(p.multipleHigh);
  return {
    sde,
    low: sde * lo,
    mid: (sde * (lo + hi)) / 2,
    high: sde * hi,
    cashFlowForDebt,
    annualDsCapacity,
    loanCapacity,
    maxPriceByDebt: maxPrice,
  };
}
