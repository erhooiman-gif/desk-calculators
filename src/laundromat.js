/**
 * Laundromat revenue, utility ratio, owner earnings (SDE), valuation and deal returns.
 * Matches the calculator at https://laundromatcalc.com and the turns-per-day formula in its guide.
 * @module laundromat
 */
import { num, monthlyPayment } from './shared.js';

/**
 * @typedef {Object} LaundromatInput
 * @property {number|string} price Asking price.
 * @property {number|string} revenue Annual gross revenue.
 * @property {number|string} [rent=0] Annual rent.
 * @property {number|string} [utilities=0] Annual utilities.
 * @property {number|string} [repairs=0] Annual repairs.
 * @property {number|string} [insurance=0] Annual insurance.
 * @property {number|string} [labor=0] Annual labor.
 * @property {number|string} [other=0] Other annual expenses.
 * @property {number|string} [capex=0] Annual equipment reserve.
 * @property {number|string} [down=0] Down payment, percent of price.
 * @property {number|string} [rate=0] Loan annual interest rate, percent.
 * @property {number|string} [term=10] Loan term, years (default 10).
 * @property {number|string} [mult_low] Low SDE multiple (the site default is 3).
 * @property {number|string} [mult_high] High SDE multiple (the site default is 4).
 */

/**
 * Laundromat store economics and deal check.
 * SDE = revenue - (rent + utilities + repairs + insurance + labor + other).
 *
 * @param {LaundromatInput} input
 * @returns {{price:number, rev:number, expenses:number, sde:number, mult:number, lo:number, hi:number, low:number,
 *   high:number, utilShare:number, rentShare:number, margin:number, loan:number, ds:number, dscr:number,
 *   capex:number, afterDebt:number, cash:number, coc:number, revMult:number}}
 */
export function laundromat(input) {
  /** @type {any} */
  const i = input || {};
  const price = num(i.price);
  const rev = num(i.revenue);
  const rent = num(i.rent);
  const util = num(i.utilities);
  const repairs = num(i.repairs);
  const ins = num(i.insurance);
  const labor = num(i.labor);
  const other = num(i.other);
  let lo = num(i.mult_low);
  let hi = num(i.mult_high);
  const downPct = num(i.down);
  const rate = num(i.rate);
  const term = num(i.term) || 10;
  const capex = num(i.capex);
  if (hi < lo) {
    const t = hi;
    hi = lo;
    lo = t;
  }
  const expenses = rent + util + repairs + ins + labor + other;
  const sde = rev - expenses;
  const loan = price * (1 - downPct / 100);
  const ds = monthlyPayment(loan, rate, term) * 12;
  const afterDebt = sde - ds - capex;
  const cash = (price * downPct) / 100;
  return {
    price,
    rev,
    expenses,
    sde,
    mult: sde > 0 ? price / sde : NaN,
    lo,
    hi,
    low: Math.max(0, sde * lo),
    high: Math.max(0, sde * hi),
    utilShare: rev > 0 ? util / rev : NaN,
    rentShare: rev > 0 ? rent / rev : NaN,
    margin: rev > 0 ? sde / rev : NaN,
    loan,
    ds,
    dscr: ds > 0 ? sde / ds : NaN,
    capex,
    afterDebt,
    cash,
    coc: cash > 0 ? afterDebt / cash : NaN,
    revMult: rev > 0 ? price / rev : NaN,
  };
}

/**
 * Turns per day = washer revenue / (washers x average vend price x days open).
 * Formula from the Laundromat Calc guide "Turns per day, explained".
 * @param {{washerRevenue:number|string, washers:number|string, vendPrice:number|string, daysOpen?:number|string}} input
 *   washerRevenue is for the same period as daysOpen (a year by default, 365 days).
 * @returns {number} Turns per day, or NaN when the denominator is not positive.
 */
export function turnsPerDay(input) {
  /** @type {any} */
  const i = input || {};
  const days = i.daysOpen == null || i.daysOpen === '' ? 365 : num(i.daysOpen);
  const denom = num(i.washers) * num(i.vendPrice) * days;
  return denom > 0 ? num(i.washerRevenue) / denom : NaN;
}

/**
 * Washer revenue implied by a turns-per-day figure: washers x vend price x turns per day x days open.
 * @param {{washers:number|string, vendPrice:number|string, turns:number|string, daysOpen?:number|string}} input
 * @returns {number}
 */
export function revenueFromTurns(input) {
  /** @type {any} */
  const i = input || {};
  const days = i.daysOpen == null || i.daysOpen === '' ? 365 : num(i.daysOpen);
  return num(i.washers) * num(i.vendPrice) * num(i.turns) * days;
}
