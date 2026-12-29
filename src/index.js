/**
 * desk-calculators: financial and underwriting formulas from the Desk calculator sites.
 * @module desk-calculators
 */

export {
  num,
  clamp,
  monthlyPayment,
  loanFromPayment,
  balanceAfter,
  TAX_2026,
  filingStatus,
  flag,
  incomeTax,
  marginalRate,
  selfEmploymentTax,
  fica,
  qbiDeduction,
} from './shared.js';

export { calculateSde, sdeFromAddbacks, sbaAcquisition, sdeValuation } from './sde.js';
export { dscrLoan, dscrRatio } from './dscr.js';
export { houseHack } from './house-hack.js';
export { parkNoi, mobileHomePark } from './mhp.js';
export { tax1099, nextEstimatedTaxDueDate, ESTIMATED_TAX_DUE_DATES_2026 } from './tax-1099.js';
export { sCorpComparison } from './s-corp.js';
export { laundromat, turnsPerDay, revenueFromTurns } from './laundromat.js';
export {
  ADD_BACK_TYPES,
  classifyAddBack,
  sdeRebuild,
  cashFlowCarry,
  dscrBand,
  industryRange,
  INDUSTRY_MULTIPLES,
  EXIT_VALUATION_DEFAULTS,
  exitValuation,
  estimatedNetProceeds,
} from './exit-valuation.js';
export { percentComplete, payApplication, retainage } from './sub-pay-app.js';
