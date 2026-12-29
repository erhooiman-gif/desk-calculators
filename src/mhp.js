/**
 * Mobile home park NOI, cap rate valuation, lot-rent increase and financing.
 * Matches the calculator at https://mhpcalc.com.
 * @module mhp
 */
import { num, monthlyPayment } from './shared.js';

/**
 * @typedef {Object} MhpInput
 * @property {number|string} lots Total lots.
 * @property {number|string} occupied Occupied lots (capped at total lots).
 * @property {number|string} lot_rent Monthly lot rent.
 * @property {number|string} [other_income=0] Other monthly income.
 * @property {number|string} [tax=0] Annual property tax.
 * @property {number|string} [insurance=0] Annual insurance.
 * @property {number|string} [utilities=0] Annual utilities paid by the park.
 * @property {number|string} [repairs=0] Annual repairs and maintenance.
 * @property {number|string} [payroll=0] Annual payroll.
 * @property {number|string} [other_exp=0] Other annual expenses.
 * @property {number|string} [mgmt=0] Management fee, percent of income.
 * @property {number|string} [reserve=0] Annual capital reserve per lot.
 * @property {number|string} [cap=0] Cap rate, percent.
 * @property {number|string} [asking=0] Asking price.
 * @property {number|string} [ltv=0] Loan to value, percent of asking price.
 * @property {number|string} [rate=0] Loan annual interest rate, percent.
 * @property {number|string} [amort=25] Loan amortization, years (default 25).
 * @property {number|string} [increase=0] Monthly lot rent increase.
 * @property {number|string} [moveouts=0] Move-outs expected after the rent increase.
 */

/**
 * @typedef {Object} MhpNoi
 * @property {number} income Annual lot rent plus other income.
 * @property {number} mgmt Management fee.
 * @property {number} fixed Fixed operating expenses.
 * @property {number} reserves Capital reserves.
 * @property {number} expenses Total expenses.
 * @property {number} noi Net operating income.
 */

/**
 * Annual NOI for a given occupied-lot count and monthly lot rent.
 * @param {number} occ Occupied lots.
 * @param {number} rent Monthly lot rent.
 * @param {MhpInput} [input={}]
 * @returns {MhpNoi}
 */
export function parkNoi(occ, rent, input = /** @type {any} */ ({})) {
  const i = input;
  const income = occ * rent * 12 + num(i.other_income) * 12;
  const mgmt = (income * num(i.mgmt)) / 100;
  const fixed = num(i.tax) + num(i.insurance) + num(i.utilities) + num(i.repairs) + num(i.payroll) + num(i.other_exp);
  const reserves = num(i.lots) * num(i.reserve);
  return { income, mgmt, fixed, reserves, expenses: mgmt + fixed + reserves, noi: income - mgmt - fixed - reserves };
}

/**
 * Full mobile home park analysis: NOI, value at cap rate, implied cap at asking, DSCR, cash-on-cash,
 * and the effect of a lot rent increase after move-outs.
 *
 * @param {MhpInput} input
 * @returns {{lots:number, occ:number, occRate:number, a:MhpNoi, b:MhpNoi, value:number, ask:number, impliedCap:number,
 *   perLot:number, valuePerLot:number, loan:number, ds:number, dscr:number, cashflow:number, coc:number,
 *   bumpNoi:number, bumpValue:number, breakeven:number, cap:number, gap:number, inc:number, lose:number}}
 */
export function mobileHomePark(input) {
  /** @type {any} */
  const i = input || {};
  const lots = num(i.lots);
  const occ = Math.min(num(i.occupied), lots);
  const rent = num(i.lot_rent);
  const cap = num(i.cap) / 100;
  const ask = num(i.asking);
  const ltv = num(i.ltv) / 100;
  const rate = num(i.rate);
  const amort = num(i.amort) || 25;
  const inc = num(i.increase);
  const lose = Math.min(num(i.moveouts), occ);
  const a = parkNoi(occ, rent, i);
  const b = parkNoi(occ - lose, rent + inc, i);
  const value = cap > 0 ? a.noi / cap : NaN;
  const loan = ask * ltv;
  const ds = monthlyPayment(loan, rate, amort) * 12;
  const breakeven =
    rent + inc > 0
      ? (() => {
          const per = (rent + inc) * 12 * (1 - num(i.mgmt) / 100);
          const gain = b.noi - a.noi + lose * per;
          return per > 0 ? Math.floor(gain / per) : 0;
        })()
      : 0;
  return {
    lots,
    occ,
    occRate: lots > 0 ? occ / lots : NaN,
    a,
    b,
    value,
    ask,
    impliedCap: ask > 0 ? a.noi / ask : NaN,
    perLot: lots > 0 ? ask / lots : NaN,
    valuePerLot: lots > 0 ? value / lots : NaN,
    loan,
    ds,
    dscr: ds > 0 ? a.noi / ds : NaN,
    cashflow: a.noi - ds,
    coc: ask - loan > 0 ? (a.noi - ds) / (ask - loan) : NaN,
    bumpNoi: b.noi - a.noi,
    bumpValue: cap > 0 ? (b.noi - a.noi) / cap : NaN,
    breakeven,
    cap,
    gap: value > 0 ? ask / value - 1 : NaN,
    inc,
    lose,
  };
}
