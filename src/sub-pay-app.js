/**
 * Construction schedule of values, percent complete and retainage billing for subcontractor pay applications.
 * Follows the worked example in the Sub Desk guide
 * "Construction pay application and schedule of values" (https://getsubdesk.com/guides/construction-pay-application-schedule-of-values/)
 * and the standard AIA G702/G703 layout.
 * @module sub-pay-app
 */
import { num } from './shared.js';

/**
 * @typedef {Object} SovLineInput
 * @property {string} [description] Line description.
 * @property {number|string} scheduledValue Scheduled value of the line.
 * @property {number|string} [percentComplete=0] Percent complete to date, 0 to 100.
 * @property {number|string} [previousCompleted] Work completed on earlier applications, in dollars.
 *   When omitted it is computed from previousPercentComplete.
 * @property {number|string} [previousPercentComplete=0] Percent complete on the previous application, 0 to 100.
 * @property {number|string} [storedMaterials=0] Materials presently stored, not yet installed.
 * @property {number|string} [changeOrders=0] Approved change orders added to this line.
 */

/**
 * Percent complete from work done and a scheduled value.
 * @param {number|string} completed Work completed to date, dollars.
 * @param {number|string} scheduledValue
 * @returns {number} Percent from 0 to 100, or NaN when the scheduled value is not positive.
 */
export function percentComplete(completed, scheduledValue) {
  const sv = num(scheduledValue);
  return sv > 0 ? (num(completed) / sv) * 100 : NaN;
}

/**
 * Build a schedule of values and the current pay application.
 *
 * For each line: completed to date = (scheduled value + change orders) x percent complete.
 * Total completed and stored = completed to date + stored materials.
 * Retainage = total completed and stored x retainage %.
 * Earned less retainage = total completed and stored - retainage.
 * Current payment due = earned less retainage - earned less retainage on previous applications.
 *
 * @param {SovLineInput[]} lines Schedule of values lines.
 * @param {{retainagePct?:number|string, previousEarnedLessRetainage?:number|string, originalContractSum?:number|string,
 *   netChangeOrders?:number|string}} [options={}]
 *   retainagePct defaults to 10. previousEarnedLessRetainage defaults to the sum of previous completed work less retainage.
 * @returns {{lines:Array<object>, contractSum:number, scheduledTotal:number, completedToDate:number, storedMaterials:number,
 *   totalCompletedAndStored:number, percentComplete:number, retainagePct:number, retainage:number,
 *   earnedLessRetainage:number, previousEarnedLessRetainage:number, currentPaymentDue:number, balanceToFinish:number,
 *   balanced:boolean}}
 */
export function payApplication(lines, options = {}) {
  const retainagePct = options.retainagePct == null || options.retainagePct === '' ? 10 : num(options.retainagePct);
  const rows = (lines || []).map((ln, idx) => {
    const scheduledValue = num(ln.scheduledValue) + num(ln.changeOrders);
    const pct = Math.min(100, Math.max(0, num(ln.percentComplete)));
    const completedToDate = (scheduledValue * pct) / 100;
    const previousCompleted =
      ln.previousCompleted != null && ln.previousCompleted !== ''
        ? num(ln.previousCompleted)
        : (scheduledValue * Math.min(100, Math.max(0, num(ln.previousPercentComplete)))) / 100;
    const stored = num(ln.storedMaterials);
    const totalCompletedAndStored = completedToDate + stored;
    const retainage = (totalCompletedAndStored * retainagePct) / 100;
    return {
      item: idx + 1,
      description: ln.description || '',
      scheduledValue,
      percentComplete: scheduledValue > 0 ? (totalCompletedAndStored / scheduledValue) * 100 : 0,
      previousCompleted,
      completedToDate,
      completedThisPeriod: completedToDate - previousCompleted,
      storedMaterials: stored,
      totalCompletedAndStored,
      retainage,
      netDue: totalCompletedAndStored - retainage,
      balanceToFinish: scheduledValue - totalCompletedAndStored,
    };
  });
  const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  const scheduledTotal = sum('scheduledValue');
  const changeOrders = (lines || []).reduce((a, ln) => a + num(ln.changeOrders), 0);
  const contractSum =
    options.originalContractSum != null && options.originalContractSum !== ''
      ? num(options.originalContractSum) + (options.netChangeOrders != null && options.netChangeOrders !== '' ? num(options.netChangeOrders) : changeOrders)
      : scheduledTotal;
  const totalCompletedAndStored = sum('totalCompletedAndStored');
  const retainage = (totalCompletedAndStored * retainagePct) / 100;
  const earnedLessRetainage = totalCompletedAndStored - retainage;
  const previousCompleted = sum('previousCompleted');
  const previousEarnedLessRetainage =
    options.previousEarnedLessRetainage != null && options.previousEarnedLessRetainage !== ''
      ? num(options.previousEarnedLessRetainage)
      : previousCompleted * (1 - retainagePct / 100);
  return {
    lines: rows,
    contractSum,
    scheduledTotal,
    completedToDate: sum('completedToDate'),
    storedMaterials: sum('storedMaterials'),
    totalCompletedAndStored,
    percentComplete: scheduledTotal > 0 ? (totalCompletedAndStored / scheduledTotal) * 100 : 0,
    retainagePct,
    retainage,
    earnedLessRetainage,
    previousEarnedLessRetainage,
    currentPaymentDue: earnedLessRetainage - previousEarnedLessRetainage,
    balanceToFinish: scheduledTotal - earnedLessRetainage,
    balanced: Math.abs(scheduledTotal - contractSum) < 0.005,
  };
}

/**
 * Retainage held on an amount.
 * @param {number|string} amount Billed amount.
 * @param {number|string} [retainagePct=10] Retainage percent (default 10).
 * @returns {{amount:number, retainagePct:number, retainage:number, net:number}}
 */
export function retainage(amount, retainagePct = 10) {
  const a = num(amount);
  const r = retainagePct == null || retainagePct === '' ? 10 : num(retainagePct);
  const held = (a * r) / 100;
  return { amount: a, retainagePct: r, retainage: held, net: a - held };
}
