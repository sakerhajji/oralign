// Run: node --test src/lib/billing/tax-split.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// The display mirror of the server's billing maths. Owner decision
// 2026-12-03: prices are HT, TVA = round_half_up(HT × rate / 100) per
// component (rates with up to 3 decimals), then summed; the droit de
// timbre is ADDED to every payment (each payment has its own facture), and
// the retenue à la source is taken on the TTC without the stamp. Legacy
// TTC quotes keep the inclusive split. The §0.4 fixtures below are shared
// with the backend spec (common/billing/tax-split.spec.ts): to the millime.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isHtPricedQuote,
  isWithholdingEligible,
  paymentSplitOf,
  previewExclusiveComponents,
  previewExclusiveSplit,
  previewInclusiveSplit,
  previewPercentOf,
  previewPlanStamps,
  previewInclusiveInvoice,
  previewInstallmentCharges,
  previewPaymentCharge,
  previewWithholding,
  quoteNewTtc,
  quoteTotalBelowReceived,
  sumPaymentCharges,
  withholdingIneligibility,
} from './tax-split.ts';

describe('previewExclusiveSplit (§0.4 fixtures)', () => {
  const cases = [
    // [ht, rate, tva, ttc]
    [1000, 19, 190, 1190], // round thousand
    [1690, 19, 321.1, 2011.1], // grid price
    [0.35, 19, 0.067, 0.417], // 0,0665 half-up (half-even would give 0,066)
    [1000, 7.5, 75, 1075], // 3-decimal rate
    [1690, 7.5, 126.75, 1816.75],
    [300, 7.5, 22.5, 322.5],
    [50, 7.5, 3.75, 53.75],
    [1, 12.555, 0.126, 1.126], // 0,12555 half-up
  ];
  for (const [ht, rate, tva, ttc] of cases) {
    it(`${ht} HT at ${rate} % → TVA ${tva}, TTC ${ttc}`, () => {
      assert.deepEqual(previewExclusiveSplit(ht, rate), { ht, tva, ttc });
    });
  }

  it('reads decimal strings as the API sends them', () => {
    assert.deepEqual(previewExclusiveSplit('1690.000', '19.000'), { ht: 1690, tva: 321.1, ttc: 2011.1 });
  });

  it('reads a negative or unreadable HT as 0', () => {
    assert.deepEqual(previewExclusiveSplit(-5, 19), { ht: 0, tva: 0, ttc: 0 });
    assert.deepEqual(previewExclusiveSplit(Number.NaN, 19), { ht: 0, tva: 0, ttc: 0 });
    assert.deepEqual(previewExclusiveSplit('abc', 19), { ht: 0, tva: 0, ttc: 0 });
    assert.deepEqual(previewExclusiveSplit(null, 19), { ht: 0, tva: 0, ttc: 0 });
  });

  it('reads a missing, negative or unreadable rate as 0 and caps it at 100', () => {
    assert.deepEqual(previewExclusiveSplit(1000, null), { ht: 1000, tva: 0, ttc: 1000 });
    assert.deepEqual(previewExclusiveSplit(1000, -19), { ht: 1000, tva: 0, ttc: 1000 });
    assert.deepEqual(previewExclusiveSplit(1000, Number.NaN), { ht: 1000, tva: 0, ttc: 1000 });
    assert.deepEqual(previewExclusiveSplit(1000, 150), { ht: 1000, tva: 1000, ttc: 2000 });
  });

  it('rounds the rate half-up to 3 decimals, like the server (tvaRate3)', () => {
    // 19.0004 → 19.000; 12.5555 → 12.556 (the raw float 12.5555 × 1000 reads 12555.499…).
    assert.equal(previewExclusiveSplit(1000, 19.0004).tva, 190);
    assert.equal(previewExclusiveSplit(1000, 12.5555).tva, 125.56);
    assert.equal(previewExclusiveSplit(1000, '12.5555').tva, 125.56);
    assert.equal(previewExclusiveSplit(1000, 12.555).tva, 125.55);
  });

  it('stays exact at the largest amount (BigInt, past 2^53)', () => {
    // 999 999 999 999 millimes × 19 000 milli-percent overflows a double.
    assert.deepEqual(previewExclusiveSplit(999999999.999, 19), {
      ht: 999999999.999,
      tva: 190000000,
      ttc: 1189999999.999,
    });
    assert.deepEqual(previewExclusiveSplit(999999999.999, 7.5), {
      ht: 999999999.999,
      tva: 75000000,
      ttc: 1074999999.999,
    });
  });
});

describe('previewExclusiveComponents (per-component rounding)', () => {
  it('taxes each component, then sums: 0,35 + 0,35 at 19 % is 0,834, never 0,833', () => {
    const r = previewExclusiveComponents([0.35, 0.35], 19);
    assert.deepEqual(r.lines, [
      { ht: 0.35, tva: 0.067, ttc: 0.417 },
      { ht: 0.35, tva: 0.067, ttc: 0.417 },
    ]);
    assert.equal(r.ht, 0.7);
    assert.equal(r.tva, 0.134);
    assert.equal(r.ttc, 0.834);
    assert.notEqual(r.ttc, previewExclusiveSplit(0.7, 19).ttc);
  });

  it('prices the fee + CBCT at 19 %: due 416,5, cash 413,335 with a 1 % retenue', () => {
    const r = previewExclusiveComponents([300, 50], 19);
    assert.deepEqual(r.lines, [
      { ht: 300, tva: 57, ttc: 357 },
      { ht: 50, tva: 9.5, ttc: 59.5 },
    ]);
    assert.equal(r.ht, 350);
    assert.equal(r.tva, 66.5);
    assert.equal(r.ttc, 416.5);
    assert.deepEqual(previewPaymentCharge(r.ttc, 1, 1, true), {
      due: 416.5,
      stamp: 1,
      total: 417.5,
      rate: 1,
      withholding: 4.165,
      cash: 413.335,
    });
  });

  it('prices the fee + CBCT at 7 %: due 374,5, 375,5 with the stamp', () => {
    const r = previewExclusiveComponents([300, 50], 7);
    assert.equal(r.tva, 24.5);
    assert.equal(r.ttc, 374.5);
    assert.equal(previewPaymentCharge(r.ttc, 1, 0, false).cash, 375.5);
  });

  it('is empty without components', () => {
    assert.deepEqual(previewExclusiveComponents([], 19), { lines: [], ht: 0, tva: 0, ttc: 0 });
  });
});

describe('an HT quote paid in installments (§0.4)', () => {
  it('1 690 HT at 19 % in two installments of 1 005,55', () => {
    const total = previewExclusiveSplit(1690, 19).ttc;
    assert.equal(total, 2011.1);
    const plan = previewInstallmentCharges(['1005.550', '1005.550'], 1, 0, false);
    assert.equal(plan.due, total);
    assert.equal(plan.cash, 2013.1);
  });

  it("splits each installment's facture backwards at the quote rate", () => {
    assert.deepEqual(previewInclusiveSplit(1005.55, 19), { total: 1005.55, stamp: 0, ht: 845, tva: 160.55 });
  });

  it('takes a 1 % retenue of 10,056 on an installment of 1 005,55', () => {
    const c = previewPaymentCharge(1005.55, 1, 1, true);
    assert.equal(c.withholding, 10.056);
    assert.equal(c.cash, 996.494);
  });
});

describe('inclusive helpers with a 3-decimal rate (legacy TTC, mirror of splitInclusive)', () => {
  it('splits 1,126 TTC at 12,555 % back into 1,000 + 0,126', () => {
    assert.deepEqual(previewInclusiveSplit(1.126, 12.555), { total: 1.126, stamp: 0, ht: 1, tva: 0.126 });
  });

  it('splits 1 000 TTC at 12,555 % into 888,455 + 111,545', () => {
    assert.deepEqual(previewInclusiveSplit(1000, 12.555), { total: 1000, stamp: 0, ht: 888.455, tva: 111.545 });
  });

  it('splits the largest amount exactly (BigInt)', () => {
    assert.deepEqual(previewInclusiveSplit(999999999.999, 19), {
      total: 999999999.999,
      stamp: 0,
      ht: 840336134.453,
      tva: 159663865.546,
    });
  });

  it('applies a per-line 3-decimal rate in an invoice typed TTC', () => {
    const r = previewInclusiveInvoice([{ quantity: 1, unitPriceTtc: 1000, tvaRate: 12.555 }], 19, 0, 0, 0);
    assert.equal(r.subTotalHt, 888.455);
    assert.equal(r.tvaAmount, 111.545);
    assert.equal(r.totalTtc, 1000);
  });

  it('keeps a 3-decimal retenue and remise rate', () => {
    assert.equal(previewWithholding(1000, 1.255).amount, 12.55);
    assert.equal(previewPercentOf(1000, 12.555), 125.55);
  });
});

describe('quoteNewTtc / quoteTotalBelowReceived (below-paid guard, §3.5)', () => {
  const htQuote = { priceBasis: 'ht', tvaRate: 19 };
  const ttcQuote = { priceBasis: 'ttc', tvaRate: 19 };

  it('reads an HT quote total as HT + TVA at the quote rate', () => {
    assert.equal(quoteNewTtc(htQuote, 900), 1071);
    assert.equal(quoteNewTtc({ priceBasis: 'ht', tvaRate: '7.000' }, 1000), 1070);
  });

  it('reads a legacy TTC quote total as is', () => {
    assert.equal(quoteNewTtc(ttcQuote, 900), 900);
    assert.equal(quoteNewTtc({ tvaRate: 19 }, 900), 900);
  });

  it('reads the quote column pricesIncludeTax: false = HT, null = legacy', () => {
    assert.equal(isHtPricedQuote({ pricesIncludeTax: false }), true);
    assert.equal(isHtPricedQuote({ pricesIncludeTax: null }), false);
    assert.equal(isHtPricedQuote({ pricesIncludeTax: true }), false);
    assert.equal(isHtPricedQuote(null), false);
    assert.equal(quoteNewTtc({ pricesIncludeTax: false, tvaRate: 19 }, 900), 1071);
    assert.equal(quoteNewTtc({ pricesIncludeTax: null, tvaRate: 19 }, 900), 900);
  });

  it('900 HT at 19 % (1 071 TTC) is not below 1 005,55 received; 900 TTC is', () => {
    assert.equal(quoteTotalBelowReceived(htQuote, 900, 1005.55), false);
    assert.equal(quoteTotalBelowReceived(ttcQuote, 900, 1005.55), true);
  });

  it('compares in millimes, at the edge', () => {
    // 845 HT at 19 % = 1 005,55 TTC: equal is not below.
    assert.equal(quoteTotalBelowReceived(htQuote, 845, '1005.550'), false);
    assert.equal(quoteTotalBelowReceived(ttcQuote, 1005.549, '1005.550'), true);
  });

  it('is never below when nothing was received', () => {
    assert.equal(quoteTotalBelowReceived(ttcQuote, 0, 0), false);
    assert.equal(quoteTotalBelowReceived(htQuote, 0, null), false);
  });
});

describe('previewPaymentCharge', () => {
  it('adds the stamp and takes the retenue on the TTC alone (owner example)', () => {
    assert.deepEqual(previewPaymentCharge(1000, 1, 1, true), {
      due: 1000,
      stamp: 1,
      total: 1001,
      rate: 1,
      withholding: 10,
      cash: 991,
    });
  });

  it('charges due + stamp when the retenue is not ticked', () => {
    const c = previewPaymentCharge(1000, 1, 1, false);
    assert.equal(c.withholding, 0);
    assert.equal(c.rate, 0);
    assert.equal(c.cash, 1001);
    assert.equal(c.total, 1001);
  });

  it('charges no stamp on nothing due', () => {
    assert.deepEqual(previewPaymentCharge(0, 1, 1, true), {
      due: 0,
      stamp: 0,
      total: 0,
      rate: 0,
      withholding: 0,
      cash: 0,
    });
  });

  it('rounds the retenue half-up to the millime', () => {
    // 333.335 x 1 % = 3.33335 -> 3.333
    const c = previewPaymentCharge(333.335, 1, 1, true);
    assert.equal(c.withholding, 3.333);
    assert.equal(c.cash, 331.002);
  });

  it('reads decimal strings as the API sends them', () => {
    const c = previewPaymentCharge('346.500', '1.000', '1', true);
    assert.equal(c.withholding, 3.465);
    assert.equal(c.cash, 344.035);
  });
});

describe('previewInstallmentCharges', () => {
  it('gives each installment its own stamp and its own retenue', () => {
    const c = previewInstallmentCharges(['333.333', '333.333', '333.334'], 1, 1, true);
    assert.equal(c.count, 3);
    assert.equal(c.due, 1000);
    assert.equal(c.stamp, 3);
    assert.equal(c.total, 1003);
    // 3.333 three times, never round(1000 x 1 %) = 10.
    assert.equal(c.withholding, 9.999);
    assert.equal(c.cash, 993.001);
    assert.equal(c.rate, 1);
  });

  it('is the single payment when there is one installment', () => {
    const one = previewInstallmentCharges([1000], 1, 1, true);
    const { count, smallestDue, ...rest } = one;
    assert.equal(count, 1);
    assert.equal(smallestDue, 1000);
    assert.deepEqual(rest, previewPaymentCharge(1000, 1, 1, true));
  });

  it('skips empty installments (no stamp, not counted)', () => {
    const c = previewInstallmentCharges([500, undefined, 0], 1, 0, false);
    assert.equal(c.count, 1);
    assert.equal(c.stamp, 1);
    assert.equal(c.cash, 501);
  });

  it('sums previews without float drift', () => {
    const c = sumPaymentCharges([
      previewPaymentCharge(0.1, 0.2, 0, false),
      previewPaymentCharge(0.2, 0.1, 0, false),
    ]);
    assert.equal(c.cash, 0.6);
    assert.equal(c.total, 0.6);
  });
});

describe('previewInclusiveInvoice', () => {
  it('prints the owner example facture', () => {
    const r = previewInclusiveInvoice([{ quantity: 1, unitPriceTtc: 1000 }], 19, 0, 1, 1);
    assert.equal(r.subTotalHt, 840.336);
    assert.equal(r.tvaAmount, 159.664);
    assert.equal(r.stamp, 1);
    assert.equal(r.totalTtc, 1001);
    assert.equal(r.withholdingAmount, 10);
    assert.equal(r.netPayable, 991);
  });

  it('takes the retenue on the TTC after the remise, stamp excluded', () => {
    const r = previewInclusiveInvoice([{ quantity: 2, unitPriceTtc: 600 }], 19, 200, 1, 1);
    assert.equal(r.grossTtc, 1200);
    assert.equal(r.discountApplied, 200);
    assert.equal(r.totalTtc, 1001);
    assert.equal(r.withholdingAmount, 10);
    assert.equal(r.netPayable, 991);
  });

  it('adds no stamp to an empty invoice', () => {
    const r = previewInclusiveInvoice([{ quantity: 1, unitPriceTtc: 0 }], 19, 0, 1, 1);
    assert.equal(r.stamp, 0);
    assert.equal(r.totalTtc, 0);
    assert.equal(r.netPayable, 0);
  });
});

describe('previewWithholding', () => {
  it('leaves the amount whole when off', () => {
    assert.deepEqual(previewWithholding(1000, 1, false), { rate: 0, due: 1000, amount: 0, net: 1000 });
  });
});

describe('paymentSplitOf', () => {
  it('settles cash + retenue - stamp', () => {
    assert.deepEqual(paymentSplitOf('991.000', '10.000', '1.000'), {
      settled: 1000,
      stamp: 1,
      withholding: 10,
      cash: 991,
    });
  });

  it('reads a payment made before the stamp was added (stamp 0)', () => {
    assert.equal(paymentSplitOf(990, 10, 0).settled, 1000);
  });

  it("prefers the API's settled amount when it sends one", () => {
    assert.equal(paymentSplitOf(991, 10, 1, '1000.000').settled, 1000);
    assert.equal(paymentSplitOf(1001, 0, 1, null).settled, 1000);
  });
});

describe('previewPlanStamps', () => {
  it('adds one stamp per payment of the plan', () => {
    assert.deepEqual(previewPlanStamps('3000.000', 3, 1), {
      count: 3,
      stampEach: 1,
      stamps: 3,
      total: 3003,
    });
  });

  it('adds nothing without a stamp or a payment', () => {
    assert.equal(previewPlanStamps(3000, 3, 0).total, 3000);
    assert.equal(previewPlanStamps(3000, 0, 1).stamps, 0);
  });
});

describe('withholdingIneligibility (mirror of the server rule)', () => {
  const on = { enabled: true, rate: 1, threshold: 1000 };

  it('is eligible at the threshold and above, to the millime', () => {
    assert.equal(withholdingIneligibility(1000, on), null);
    assert.equal(withholdingIneligibility('1000.000', on), null);
    assert.equal(withholdingIneligibility(2380, on), null);
    assert.equal(isWithholdingEligible(1000, on), true);
  });

  it('is below the threshold one millime under it', () => {
    assert.equal(withholdingIneligibility(999.999, on), 'below_threshold');
    // A 2 380 devis in 3 x 793.333: each payment is its own base.
    assert.equal(withholdingIneligibility('793.333', on), 'below_threshold');
    assert.equal(isWithholdingEligible(999.999, on), false);
  });

  it('is disabled when switched off or without a rate, whatever the amount', () => {
    for (const rule of [
      { ...on, enabled: false },
      { ...on, enabled: null },
      { ...on, enabled: undefined },
      { ...on, rate: 0 },
      { ...on, rate: null },
      { ...on, rate: -1 },
    ]) {
      assert.equal(withholdingIneligibility(5000, rule), 'disabled');
      assert.equal(withholdingIneligibility(10, rule), 'disabled');
    }
  });

  it('has no threshold when none is given; 0 lets every payment through', () => {
    assert.equal(withholdingIneligibility(10, { enabled: true, rate: 1, threshold: null }), null);
    assert.equal(withholdingIneligibility(10, { enabled: true, rate: 1 }), null);
    assert.equal(withholdingIneligibility(0.001, { ...on, threshold: 0 }), null);
  });

  it('reads decimal strings as the API sends them', () => {
    assert.equal(withholdingIneligibility('1000.000', { enabled: true, rate: '1.00', threshold: '1000.000' }), null);
    assert.equal(
      withholdingIneligibility('999.999', { enabled: true, rate: '1', threshold: '1000' }),
      'below_threshold',
    );
  });
});

describe('sumPaymentCharges smallestDue', () => {
  it('is the smallest counted due, so one choice for all only when it qualifies', () => {
    const c = previewInstallmentCharges(['1200', '793.333', 0, '1500'], 1, 1, false);
    assert.equal(c.count, 3);
    assert.equal(c.smallestDue, 793.333);
    assert.equal(isWithholdingEligible(c.smallestDue, { enabled: true, rate: 1, threshold: 1000 }), false);
  });

  it('is 0 without any payment', () => {
    assert.equal(sumPaymentCharges([]).smallestDue, 0);
    assert.equal(previewInstallmentCharges([0, null], 1, 1, true).smallestDue, 0);
  });
});
