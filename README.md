# desk-calculators

Zero-dependency financial and underwriting formulas from the Desk calculator sites, as plain ES modules with JSDoc types. The functions reproduce the math used by the live calculators, so you can run the same numbers in Node, a browser, a spreadsheet script or a serverless function.

- No dependencies, no build step
- ES modules (`import`), works in Node 18+ and modern browsers
- JSDoc types for editor autocomplete and `tsc --checkJs`
- MIT licensed

## Install

```bash
npm install github:erhooiman-gif/desk-calculators
```

Or copy the `src/` folder into your project.

## Quick start

```js
import {
  calculateSde,
  sbaAcquisition,
  dscrLoan,
  houseHack,
  mobileHomePark,
  tax1099,
  sCorpComparison,
  laundromat,
  exitValuation,
  payApplication,
} from 'desk-calculators';

// Seller's discretionary earnings from a P&L and add-backs
const sde = calculateSde({
  revenue: 1200000, net_income: 140000, owner_comp: 95000, owner_benefits: 14000,
  interest: 9000, da: 22000, one_time: 12000, personal: 8000, manager_salary: 75000,
  mult_low: 2.5, mult_high: 3.5,
});
console.log(sde.sde, sde.mid); // 300000 900000

// SBA 7(a) acquisition: debt service and DSCR
const deal = sbaAcquisition({
  price: 1000000, workingCapital: 50000, closingCosts: 40000, buyerCashPct: 10,
  sbaRate: 10.5, sbaYears: 10, sellerNotePct: 10, sellerRate: 6, sellerYears: 10,
  sde: 330000, ownerSalary: 80000, capex: 10000,
});
console.log(deal.sbaLoan, deal.dscr.toFixed(2), deal.passesDscr);

// Rental property DSCR loan
const rental = dscrLoan({ price: 350000, rent: 2900, tax: 4200, insurance: 1800, down: 25, rate: 7.25, term: 30 });
console.log(rental.dscr.toFixed(2), Math.round(rental.maxLoan), Math.round(rental.cashflow));

// Subcontractor pay application with 10% retainage
const app = payApplication([
  { description: 'Mobilization & submittals', scheduledValue: 12000, percentComplete: 100 },
  { description: 'Material procurement & delivery', scheduledValue: 48000, percentComplete: 50 },
  { description: 'Phase 1 installation', scheduledValue: 30000, percentComplete: 20 },
  { description: 'Phase 2 installation', scheduledValue: 22000, percentComplete: 0 },
  { description: 'Punch list & closeout', scheduledValue: 8000, percentComplete: 0 },
], { retainagePct: 10 });
console.log(app.percentComplete, app.currentPaymentDue); // 35 37800
```

Inputs may be numbers or formatted strings such as `"1,200,000"` or `"$4,200"`, the same way the web calculators read their form fields. Percent inputs are passed as whole percentages (`7.25` means 7.25%).

Each module can also be imported on its own:

```js
import { dscrLoan } from 'desk-calculators/dscr';
```

## API

| Module | Main exports | What it calculates |
| --- | --- | --- |
| `sde` | `calculateSde`, `sdeFromAddbacks`, `sbaAcquisition`, `sdeValuation` | SDE from add-backs, buyer EBITDA, SDE value range, SBA 7(a) loan amount, debt service, DSCR, equity injection check, cash-on-cash |
| `dscr` | `dscrLoan`, `dscrRatio` | Rental DSCR (rent / PITIA), PITIA, max loan and max price at a target DSCR, rent needed, cash to close, monthly cash flow |
| `house-hack` | `houseHack` | Net monthly housing cost, savings vs renting, FHA self-sufficiency test, move-out cash flow, year-one return on cash |
| `mhp` | `mobileHomePark`, `parkNoi` | Park NOI, value at a cap rate, implied cap at asking, price per lot, DSCR, cash-on-cash, lot rent increase after move-outs |
| `tax-1099` | `tax1099`, `nextEstimatedTaxDueDate`, `ESTIMATED_TAX_DUE_DATES_2026` | 2026 self-employment tax, QBI deduction, federal income tax, safe harbor quarterly payment, state estimate, set-aside rate |
| `s-corp` | `sCorpComparison` | Sole-proprietor LLC vs S corp: SE tax, payroll taxes, QBI, income and state tax, estimated yearly savings |
| `laundromat` | `laundromat`, `turnsPerDay`, `revenueFromTurns` | Store SDE, utility and rent ratios, price multiple, value range, DSCR, cash after debt, cash-on-cash, turns per day |
| `exit-valuation` | `exitValuation`, `industryRange`, `sdeRebuild`, `cashFlowCarry`, `dscrBand`, `estimatedNetProceeds`, `INDUSTRY_MULTIPLES`, `ADD_BACK_TYPES` | Industry asking range, price a buyer can finance, SDE rebuild with add-back haircuts, estimated seller net proceeds |
| `sub-pay-app` | `payApplication`, `retainage`, `percentComplete` | Schedule of values, percent complete, stored materials, change orders, retainage, current payment due, balance to finish |
| `shared` | `monthlyPayment`, `loanFromPayment`, `balanceAfter`, `incomeTax`, `marginalRate`, `selfEmploymentTax`, `fica`, `qbiDeduction`, `TAX_2026`, `num` | Loan amortization and 2026 federal tax helpers used by the modules above |

### More examples

```js
import { houseHack, mobileHomePark, tax1099, sCorpComparison, laundromat, turnsPerDay, exitValuation, estimatedNetProceeds } from 'desk-calculators';

houseHack({ price: 400000, units: 2, rent_unit: 1800, vacancy: 5, tax: 4800, insurance: 1800, down: 3.5,
  rate: 6.75, ufmip: 1.75, mip: 0.55, closing: 12000, repairs: 250, other: 100, current_rent: 1800, mgmt: 8 }).net;

mobileHomePark({ lots: 60, occupied: 51, lot_rent: 425, other_income: 1200, tax: 18000, insurance: 9000,
  utilities: 21000, repairs: 15000, payroll: 12000, other_exp: 6000, mgmt: 5, reserve: 100, cap: 8,
  asking: 2100000, ltv: 70, rate: 7.25, amort: 25, increase: 25, moveouts: 1 }).value;

tax1099({ status: 'single', profit: 95000, prior_tax: 18000, state_rate: 5 }).quarterly;

sCorpComparison({ status: 'single', profit: 150000, salary: 70000, state_rate: 5, costs: 2500 }).savings;

laundromat({ price: 450000, revenue: 234000, rent: 48000, utilities: 52000, repairs: 12000, insurance: 6000,
  labor: 18000, other: 9000, capex: 8000, down: 10, rate: 10.5, term: 10, mult_low: 3, mult_high: 4 }).sde; // 89000

turnsPerDay({ washerRevenue: 200000, washers: 30, vendPrice: 4 }).toFixed(1); // '4.6'

exitValuation({ industry: 'hvac', sde: 250000, replacementSalary: 70000, askingPrice: 850000 });
// { askLow: 750000, askHigh: 1250000, bankPrice: ..., gapToBank: ... }

estimatedNetProceeds({ salePrice: 1000000, debtPayoff: 200000, brokerFeePct: 10, transactionCosts: 15000,
  sellerNote: 100000, taxBasis: 300000, taxRatePct: 20 }).netAfterTax;
```

## Live calculators

Every formula here is also available as a free interactive calculator. To embed one on your own site, use the embed URL in an iframe.

| Calculator | Live site | Embed URL |
| --- | --- | --- |
| SDE and add-backs | [sdecalc.com](https://sdecalc.com) | `https://sdecalc.com/?embed=1` |
| SBA 7(a) loan and DSCR | [smalldealdesk.com](https://smalldealdesk.com) | `https://smalldealdesk.com/embed/` |
| DSCR loan | [dscrloancalc.com](https://dscrloancalc.com) | `https://dscrloancalc.com/?embed=1` |
| House hacking | [househackcalc.com](https://househackcalc.com) | `https://househackcalc.com/?embed=1` |
| Mobile home park | [mhpcalc.com](https://mhpcalc.com) | `https://mhpcalc.com/?embed=1` |
| 1099 quarterly taxes | [1099taxmath.com](https://1099taxmath.com) | `https://1099taxmath.com/?embed=1` |
| S corp vs LLC | [scorpcalc.com](https://scorpcalc.com) | `https://scorpcalc.com/?embed=1` |
| Laundromat | [laundromatcalc.com](https://laundromatcalc.com) | `https://laundromatcalc.com/?embed=1` |
| Exit valuation | [getexitdesk.com](https://getexitdesk.com) | `https://getexitdesk.com/embed/` |
| Construction pay applications (guide) | [getsubdesk.com](https://getsubdesk.com/guides/construction-pay-application-schedule-of-values/) | none |

Embed example:

```html
<iframe src="https://dscrloancalc.com/?embed=1" width="100%" height="900" style="border:0" loading="lazy" title="DSCR loan calculator"></iframe>
```

## Notes on the math

- Tax modules use US federal figures for tax year 2026 (IRS Rev. Proc. 2025-32 and the SSA 2026 wage base). The QBI estimate ignores UBIA, net capital gain and the minimum deduction.
- `turnsPerDay` follows the formula in the Laundromat Calc guide "Turns per day, explained".
- `payApplication` follows the worked example in the Sub Desk guide "Construction pay application and schedule of values" and the standard AIA G702/G703 layout.
- `estimatedNetProceeds` is a planning estimate (price less debt payoff, broker fee, costs, seller note carried and estimated tax on the gain).
- Results are estimates for education only, not tax, legal, lending or investment advice.

## Development

```bash
npm test
```

Tests use the built-in Node test runner (`node --test`) and cover each calculator's default inputs, edge cases and input parsing.

## License

[MIT](LICENSE) (c) 2026 Desk Tools
