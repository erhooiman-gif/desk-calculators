/**
 * Investment property DSCR loan math: DSCR, max loan sizing, rent needed and monthly cash flow.
 * Matches the calculator at https://dscrloancalc.com.
 * @module dscr
 */
import { num, flag, monthlyPayment, loanFromPayment } from './shared.js';

/**
 * @typedef {Object} DscrLoanInput
 * @property {number|string} price Purchase price or value.
 * @property {number|string} rent Monthly rent.
 * @property {number|string} [tax=0] Annual property tax.
 * @property {number|string} [insurance=0] Annual insurance.
 * @property {number|string} [hoa=0] Monthly HOA dues.
 * @property {number|string} [down=0] Down payment, percent of price.
 * @property {number|string} [rate=0] Annual interest rate, percent.
 * @property {number|string} [term=30] Amortization term, years (default 30).
 * @property {boolean|string|number} [io=false] Interest-only loan when true or "1".
 * @property {number|string} [target=1] Lender minimum DSCR (default 1).
 * @property {number|string} [closing=0] Closing costs, percent of price.
 */

/**
 * DSCR = monthly rent / PITIA, where PITIA = principal and interest (or interest only) + tax/12 + insurance/12 + HOA.
 * Max loan is the loan whose payment leaves rent / PITIA equal to the target DSCR.
 *
 * @param {DscrLoanInput} input
 * @returns {{loan:number, pi:number, tia:number, pitia:number, dscr:number, maxLoan:number, maxPrice:number,
 *   rentNeeded:number, cash:number, target:number, rent:number, cashflow:number, io:boolean}}
 *   cashflow is monthly rent minus PITIA.
 */
export function dscrLoan(input) {
  /** @type {any} */
  const i = input || {};
  const price = num(i.price);
  const downPct = num(i.down);
  const rate = num(i.rate);
  const term = num(i.term) || 30;
  const io = flag(i.io);
  const rent = num(i.rent);
  const tax = num(i.tax);
  const ins = num(i.insurance);
  const hoa = num(i.hoa);
  const target = num(i.target) || 1;
  const closePct = num(i.closing);
  const loan = Math.max(0, price * (1 - downPct / 100));
  const pi = io ? (loan * rate) / 100 / 12 : monthlyPayment(loan, rate, term);
  const tia = tax / 12 + ins / 12 + hoa;
  const pitia = pi + tia;
  const dscr = pitia > 0 ? rent / pitia : NaN;
  const maxPI = Math.max(0, rent / target - tia);
  const maxLoan = io ? (rate > 0 ? maxPI / (rate / 100 / 12) : Infinity) : loanFromPayment(maxPI, rate, term);
  const maxPrice = downPct < 100 ? maxLoan / (1 - downPct / 100) : Infinity;
  const rentNeeded = pitia * target;
  const cash = (price * downPct) / 100 + (price * closePct) / 100;
  return { loan, pi, tia, pitia, dscr, maxLoan, maxPrice, rentNeeded, cash, target, rent, cashflow: rent - pitia, io };
}

/**
 * DSCR ratio on its own: monthly rent divided by monthly PITIA.
 * @param {number|string} monthlyRent
 * @param {number|string} monthlyPitia
 * @returns {number} NaN when PITIA is not positive.
 */
export function dscrRatio(monthlyRent, monthlyPitia) {
  const p = num(monthlyPitia);
  return p > 0 ? num(monthlyRent) / p : NaN;
}
