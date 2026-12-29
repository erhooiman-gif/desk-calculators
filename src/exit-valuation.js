/**
 * Small business exit valuation: SDE rebuild with add-back haircuts, SDE multiple range,
 * the price a lender-style DSCR supports, and estimated net proceeds to the seller.
 * Matches the calculators at https://getexitdesk.com.
 * @module exit-valuation
 */
import { num, monthlyPayment, loanFromPayment } from './shared.js';

/**
 * Add-back types a buyer or lender treats differently. haircut is the share rejected.
 */
export const ADD_BACK_TYPES = Object.freeze({
  owner_salary: { label: 'Owner W-2 / draws (then deduct replacement salary)', haircut: 0, buyer: 'accepted', note: 'Accepted into SDE. A buyer still subtracts the cost of replacing you.' },
  interest: { label: 'Interest', haircut: 0, buyer: 'accepted', note: 'Standard SDE add-back. The new capital structure will have its own interest.' },
  da: { label: 'Depreciation & amortization', haircut: 0, buyer: 'accepted', note: 'Standard SDE add-back. Buyers still deduct sustaining capex below SDE.' },
  personal_documented: { label: 'Personal expenses, documented and clearly personal', haircut: 0, buyer: 'accepted', note: 'Usually accepted when receipts show the cost would disappear under a new owner.' },
  personal_undocumented: { label: 'Personal / “owner perks,” no support', haircut: 1, buyer: 'rejected', note: 'Buyers and lenders typically reject undocumented perks. Have a tax return and a paper trail, or drop it.' },
  one_time_true: { label: 'True one-time cost (unique legal, flood, etc.)', haircut: 0, buyer: 'accepted', note: 'Accepted if it is genuinely non-recurring and will not reappear in the next ownership.' },
  one_time_recurring: { label: 'Called “one-time” but it shows up most years', haircut: 1, buyer: 'rejected', note: 'Annual repairs, “one-time” marketing, or a new roof every other year get put back in as operating costs.' },
  family_nowork: { label: 'Family on payroll who do not work', haircut: 0, buyer: 'accepted', note: 'Accepted when you can show the role is unnecessary. If they actually work, use the other family category.' },
  family_works: { label: 'Family on payroll who actually work', haircut: 1, buyer: 'rejected', note: 'The buyer has to replace that labor. This is not an add-back; it is a replacement-cost problem.' },
  below_market_rent: { label: 'Rent savings vs. market (related-party lease)', haircut: 1, buyer: 'rejected', note: 'Buyers normalize rent to market. The “savings” is not cash a new owner gets to keep.' },
  deferred_maint: { label: 'Deferred maintenance or catch-up capex booked as an add-back', haircut: 1, buyer: 'rejected', note: 'A buyer will price the work, not add it to earnings.' },
  growth_capex: { label: 'Growth investment called a one-time expense', haircut: 0.5, buyer: 'haircut', note: 'Often split: the expense may be unusual, but the buyer will not pay a higher multiple for spending you already chose to make.' },
  revenue_normalization: { label: '“Normalized” or add-back of lost/COVID revenue', haircut: 1, buyer: 'rejected', note: 'Lenders underwrite historical cash flow, not a story about a better year.' },
});

/**
 * Look up an add-back type. Unknown types are treated as undocumented personal expenses (rejected).
 * @param {string} type
 * @returns {{label:string, haircut:number, buyer:string, note:string}}
 */
export function classifyAddBack(type) {
  return ADD_BACK_TYPES[type] || ADD_BACK_TYPES.personal_undocumented;
}

/**
 * @typedef {Object} AddBackItem
 * @property {string} type One of the keys of ADD_BACK_TYPES.
 * @property {number|string} amount
 * @property {string} [name]
 */

/**
 * Rebuild SDE and a conservative SDE after add-back haircuts, as on the Exit Desk SDE rebuild calculator.
 * @param {{netIncome?:number|string, items?:AddBackItem[]}} input
 * @returns {{netIncome:number, reportedSde:number, conservativeSde:number, accepted:number, rejected:number,
 *   haircutAmt:number, rows:Array<{name:string, type:string, amount:number, keep:number, cut:number, buyer:string, note:string, label:string}>}}
 */
export function sdeRebuild(input) {
  /** @type {any} */
  const p = input || {};
  const items = p.items || [];
  const netIncome = num(p.netIncome);
  let accepted = 0;
  let rejected = 0;
  let haircutAmt = 0;
  const rows = items.map((it) => {
    const meta = classifyAddBack(it.type);
    const amt = num(it.amount);
    const cut = amt * meta.haircut;
    const keep = amt - cut;
    accepted += keep;
    rejected += cut;
    haircutAmt += cut;
    return { name: it.name || meta.label, type: it.type, amount: amt, keep, cut, buyer: meta.buyer, note: meta.note, label: meta.label };
  });
  const sde = netIncome + accepted + rejected; // reported SDE before haircuts = NI + all add-backs
  const conservativeSde = netIncome + accepted;
  return { netIncome, reportedSde: sde, conservativeSde, accepted, rejected, haircutAmt, rows };
}

/**
 * @typedef {Object} CarryInput
 * @property {number|string} sde
 * @property {number|string} [replacementSalary=0]
 * @property {number|string} [capex=0]
 * @property {number|string} [targetDscr=1.25] Default 1.25.
 * @property {number|string} [rate] Annual loan rate, percent.
 * @property {number|string} [years] Loan term, years.
 * @property {number|string} [downPct] Buyer down payment, percent of project cost.
 * @property {number|string} [workingCapital=0]
 * @property {number|string} [closingCosts=0]
 * @property {number|string} [askingPrice=0]
 */

/**
 * What the cash flow can carry at a target DSCR, as on the Exit Desk asking-price check.
 * @param {CarryInput} input
 */
export function cashFlowCarry(input) {
  /** @type {any} */
  const p = input || {};
  const sde = num(p.sde);
  const replacement = num(p.replacementSalary);
  const capex = num(p.capex);
  const targetDscr = num(p.targetDscr) || 1.25;
  const rate = num(p.rate);
  const years = num(p.years);
  const downPct = num(p.downPct);
  const workingCapital = num(p.workingCapital);
  const closingCosts = num(p.closingCosts);
  const asking = num(p.askingPrice);
  const cashFlowForDebt = sde - replacement - capex;
  const annualDsCapacity = Math.max(0, cashFlowForDebt / targetDscr);
  const loanCapacity = loanFromPayment(annualDsCapacity / 12, rate, years);
  const maxPriceOnBusiness = downPct >= 100 ? Infinity : loanCapacity / Math.max(0.0001, 1 - downPct / 100);
  const maxProject = maxPriceOnBusiness;
  const maxBusinessPrice = Math.max(0, maxProject - workingCapital - closingCosts);
  const projectAtAsking = asking + workingCapital + closingCosts;
  const buyerCashAtAsking = (projectAtAsking * downPct) / 100;
  const loanAtAsking = Math.max(0, projectAtAsking - buyerCashAtAsking);
  const adsAtAsking = monthlyPayment(loanAtAsking, rate, years) * 12;
  const dscrAtAsking = adsAtAsking > 0 ? cashFlowForDebt / adsAtAsking : Infinity;
  const gap = asking - maxBusinessPrice;
  const askMultiple = sde > 0 && asking > 0 ? asking / sde : null;
  const carryMultiple = sde > 0 && isFinite(maxBusinessPrice) ? maxBusinessPrice / sde : null;
  return {
    sde,
    cashFlowForDebt,
    targetDscr,
    annualDsCapacity,
    loanCapacity,
    maxBusinessPrice,
    maxProject,
    asking,
    projectAtAsking,
    buyerCashAtAsking,
    loanAtAsking,
    adsAtAsking,
    dscrAtAsking,
    passesAcquisition: dscrAtAsking >= 1.25,
    passesExpansion: dscrAtAsking >= 1.15,
    gap,
    askMultiple,
    carryMultiple,
    replacement,
    capex,
  };
}

/**
 * DSCR band used by Exit Desk: "ok" at 1.25 or more, "mid" from 1.15, otherwise "no".
 * @param {number} dscr
 * @returns {'ok'|'mid'|'no'}
 */
export function dscrBand(dscr) {
  if (!isFinite(dscr)) return 'ok';
  if (dscr >= 1.25) return 'ok';
  if (dscr >= 1.15) return 'mid';
  return 'no';
}

/**
 * Asking-price range from an SDE multiple band, plus the lender carry check.
 * @param {CarryInput & {multipleLow?:number|string, multipleHigh?:number|string}} input
 * @returns {{sde:number, askLow:number, askMid:number, askHigh:number, multipleLow:number, multipleHigh:number,
 *   carry:ReturnType<typeof cashFlowCarry>}}
 */
export function industryRange(input) {
  /** @type {any} */
  const p = input || {};
  const sde = num(p.sde);
  const lowM = num(p.multipleLow);
  const highM = num(p.multipleHigh);
  const carry = cashFlowCarry(p);
  return {
    sde,
    askLow: sde * lowM,
    askMid: (sde * (lowM + highM)) / 2,
    askHigh: sde * highM,
    multipleLow: lowM,
    multipleHigh: highM,
    carry,
  };
}

/**
 * Industry asking-price multiple bands used by the Exit Desk free valuation (multiples of yearly owner earnings).
 */
export const INDUSTRY_MULTIPLES = Object.freeze({
  auto_repair: { label: 'Auto repair', low: 2.5, high: 4 },
  bookkeeping_accounting: { label: 'Bookkeeping / accounting practice', low: 2.5, high: 4 },
  car_wash: { label: 'Car wash', low: 3.5, high: 5.5 },
  childcare: { label: 'Childcare / daycare', low: 2.5, high: 4 },
  commercial_cleaning: { label: 'Commercial cleaning', low: 2, high: 3 },
  dental: { label: 'Dental practice', low: 4, high: 7 },
  ecommerce: { label: 'Ecommerce / Amazon', low: 2.5, high: 4 },
  gym_fitness: { label: 'Gym / fitness', low: 2, high: 3.5 },
  hvac: { label: 'HVAC', low: 3, high: 5 },
  home_care: { label: 'Home care', low: 3, high: 5 },
  insurance_agency: { label: 'Insurance agency', low: 4, high: 7 },
  landscaping: { label: 'Landscaping', low: 2, high: 3.5 },
  laundromat: { label: 'Laundromat', low: 3.5, high: 5 },
  pest_control: { label: 'Pest control', low: 3, high: 5 },
  restaurant: { label: 'Restaurant', low: 1.5, high: 2.5 },
  veterinary: { label: 'Veterinary practice', low: 5, high: 8 },
  other: { label: 'Other / not listed', low: 2, high: 3.5 },
});

/**
 * Exit Desk free valuation defaults for the lender check.
 */
export const EXIT_VALUATION_DEFAULTS = Object.freeze({
  capex: 12000,
  targetDscr: 1.25,
  rate: 10.5,
  years: 10,
  downPct: 10,
  workingCapital: 25000,
  closingCosts: 20000,
});

/**
 * Free valuation as shown on the Exit Desk home page: industry asking range and the price a buyer can finance.
 * Uses the site defaults for any lender input not given.
 * @param {{industry?:keyof typeof INDUSTRY_MULTIPLES, sde:number|string, replacementSalary?:number|string,
 *   askingPrice?:number|string, multipleLow?:number|string, multipleHigh?:number|string} & Partial<CarryInput>} input
 *   Pass multipleLow and multipleHigh to override the industry band.
 * @returns {{industry:string, multipleLow:number, multipleHigh:number, askLow:number, askHigh:number,
 *   bankPrice:number, askingPrice:number, gapToBank:number|null, range:ReturnType<typeof industryRange>}}
 */
export function exitValuation(input) {
  /** @type {any} */
  const p = input || {};
  const ind = INDUSTRY_MULTIPLES[p.industry] || INDUSTRY_MULTIPLES.other;
  const lo = p.multipleLow != null && p.multipleLow !== '' ? num(p.multipleLow) : ind.low;
  const hi = p.multipleHigh != null && p.multipleHigh !== '' ? num(p.multipleHigh) : ind.high;
  const d = EXIT_VALUATION_DEFAULTS;
  const pick = (k) => (p[k] != null && p[k] !== '' ? p[k] : d[k]);
  const range = industryRange({
    sde: p.sde,
    multipleLow: lo,
    multipleHigh: hi,
    replacementSalary: p.replacementSalary,
    capex: pick('capex'),
    targetDscr: pick('targetDscr'),
    rate: pick('rate'),
    years: pick('years'),
    downPct: pick('downPct'),
    workingCapital: pick('workingCapital'),
    closingCosts: pick('closingCosts'),
    askingPrice: p.askingPrice || 0,
  });
  const bank = Math.max(0, range.carry.maxBusinessPrice);
  const hope = num(p.askingPrice);
  return {
    industry: ind.label,
    multipleLow: lo,
    multipleHigh: hi,
    askLow: range.askLow,
    askHigh: range.askHigh,
    bankPrice: bank,
    askingPrice: hope,
    gapToBank: hope > 0 ? hope - bank : null,
    range,
  };
}

/**
 * Estimated net proceeds to the seller at closing.
 *
 * Net at close = sale price - debt paid off - broker fee - transaction costs - seller note carried
 * + cash and working capital kept. Estimated tax is applied to the gain (sale price - tax basis),
 * floored at zero gain. This is an estimate for planning; the live Exit Desk pages do not compute proceeds.
 *
 * @param {{salePrice:number|string, debtPayoff?:number|string, brokerFeePct?:number|string, brokerFee?:number|string,
 *   transactionCosts?:number|string, sellerNote?:number|string, cashRetained?:number|string,
 *   taxBasis?:number|string, taxRatePct?:number|string}} input
 *   brokerFee, when given, overrides brokerFeePct.
 * @returns {{salePrice:number, debtPayoff:number, brokerFee:number, transactionCosts:number, sellerNote:number,
 *   cashRetained:number, netBeforeTax:number, estimatedTax:number, netAfterTax:number, totalToSeller:number}}
 *   totalToSeller is net after tax plus the seller note face value (collected later, before interest).
 */
export function estimatedNetProceeds(input) {
  /** @type {any} */
  const p = input || {};
  const salePrice = num(p.salePrice);
  const debtPayoff = num(p.debtPayoff);
  const brokerFee = p.brokerFee != null && p.brokerFee !== '' ? num(p.brokerFee) : (salePrice * num(p.brokerFeePct)) / 100;
  const transactionCosts = num(p.transactionCosts);
  const sellerNote = num(p.sellerNote);
  const cashRetained = num(p.cashRetained);
  const netBeforeTax = salePrice - debtPayoff - brokerFee - transactionCosts - sellerNote + cashRetained;
  const gain = Math.max(0, salePrice - num(p.taxBasis));
  const estimatedTax = p.taxRatePct != null && p.taxRatePct !== '' ? (gain * num(p.taxRatePct)) / 100 : 0;
  const netAfterTax = netBeforeTax - estimatedTax;
  return {
    salePrice,
    debtPayoff,
    brokerFee,
    transactionCosts,
    sellerNote,
    cashRetained,
    netBeforeTax,
    estimatedTax,
    netAfterTax,
    totalToSeller: netAfterTax + sellerNote,
  };
}
