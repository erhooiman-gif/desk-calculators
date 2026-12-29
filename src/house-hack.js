/**
 * House hacking: net monthly housing cost and year-one return on cash.
 * Matches the calculator at https://househackcalc.com.
 * @module house-hack
 */
import { num, clamp, monthlyPayment } from './shared.js';

/**
 * @typedef {Object} HouseHackInput
 * @property {number|string} price Purchase price.
 * @property {number|string} [units=2] Number of units, 2 to 4.
 * @property {number|string} [rent_unit] Monthly rent per rented unit.
 * @property {number|string} [vacancy=0] Vacancy allowance, percent.
 * @property {number|string} [tax=0] Annual property tax.
 * @property {number|string} [insurance=0] Annual insurance.
 * @property {number|string} [down=0] Down payment, percent.
 * @property {number|string} [rate=0] Annual interest rate, percent.
 * @property {number|string} [term=30] Term in years (default 30).
 * @property {number|string} [ufmip=0] Upfront mortgage insurance financed into the loan, percent of base loan.
 * @property {number|string} [mip=0] Annual mortgage insurance, percent of base loan.
 * @property {number|string} [closing=0] Closing costs in dollars.
 * @property {number|string} [repairs=0] Monthly repairs reserve.
 * @property {number|string} [other=0] Other monthly costs.
 * @property {number|string} [current_rent=0] Rent you pay today, for the savings comparison.
 * @property {number|string} [mgmt=0] Property management after move-out, percent of collected rent.
 */

/**
 * Net housing cost = payment (P&I + monthly MI + tax + insurance) + repairs + other - rent collected after vacancy.
 * Year-one return = (monthly savings vs current rent x 12 + first-month principal x 12) / cash to close.
 *
 * @param {HouseHackInput} input
 * @returns {{units:number, down:number, loan:number, pi:number, mi:number, piti:number, collected:number,
 *   repairs:number, other:number, net:number, savings:number, principal1:number, moveOut:number,
 *   selfSuff:{need:number, have:number, pass:boolean}|null, cash:number, myRent:number, yearOneReturn:number}}
 */
export function houseHack(input) {
  /** @type {any} */
  const i = input || {};
  const price = num(i.price);
  const units = Math.round(clamp(num(i.units) || 2, 2, 4));
  const downPct = num(i.down);
  const rate = num(i.rate);
  const term = num(i.term) || 30;
  const ufmip = num(i.ufmip);
  const mip = num(i.mip);
  const tax = num(i.tax);
  const ins = num(i.insurance);
  const rentPer = num(i.rent_unit);
  const vac = num(i.vacancy) / 100;
  const repairs = num(i.repairs);
  const other = num(i.other);
  const myRent = num(i.current_rent);
  const mgmt = num(i.mgmt) / 100;
  const closing = num(i.closing);
  const down = (price * downPct) / 100;
  const base = Math.max(0, price - down);
  const loan = base * (1 + ufmip / 100);
  const pi = monthlyPayment(loan, rate, term);
  const mi = (((base * mip) / 100) / 12);
  const piti = pi + mi + tax / 12 + ins / 12;
  const rented = units - 1;
  const otherRent = rentPer * rented;
  const collected = otherRent * (1 - vac);
  const net = piti + repairs + other - collected;
  const savings = myRent - net;
  const r1 = rate / 100 / 12;
  const principal1 = pi - loan * r1;
  const allRent = rentPer * units;
  const moveOut = allRent * (1 - vac) * (1 - mgmt) - piti - repairs - other;
  const selfSuff = units >= 3 ? { need: piti, have: allRent * 0.75, pass: allRent * 0.75 >= piti } : null;
  const cash = down + closing;
  return {
    units,
    down,
    loan,
    pi,
    mi,
    piti,
    collected,
    repairs,
    other,
    net,
    savings,
    principal1,
    moveOut,
    selfSuff,
    cash,
    myRent,
    yearOneReturn: cash > 0 ? (savings * 12 + principal1 * 12) / cash : NaN,
  };
}
