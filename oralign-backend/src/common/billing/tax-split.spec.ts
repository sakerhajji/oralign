import { Prisma } from '@prisma/client';
import {
  addTax,
  addTaxPerComponent,
  computeWithholding,
  isWithholdingEligible,
  paymentCharge,
  percentOf,
  inclusiveInvoiceTotals,
  resolveTvaRate,
  splitInclusive,
  spreadProportionally,
  toAmount,
  tvaRate3,
  withholdingIneligibility,
} from './tax-split';

const n = toAmount;

describe('tax-split', () => {
  describe('splitInclusive', () => {
    it('splits a pack price with the stamp included', () => {
      const s = splitInclusive(3030.5, 19, 1);
      expect(n(s.stamp)).toBe(1);
      expect(n(s.ht)).toBe(2545.798);
      expect(n(s.tva)).toBe(483.702);
      expect(n(s.ht.plus(s.tva).plus(s.stamp))).toBe(3030.5);
    });

    it('splits without a stamp (a devis)', () => {
      const s = splitInclusive(3030.5, 19);
      expect(n(s.ht)).toBe(2546.639);
      expect(n(s.tva)).toBe(483.861);
    });

    it('stays exact for every amount between 1 and 5000 TND', () => {
      for (let millimes = 1000; millimes <= 5_000_000; millimes += 997) {
        const total = millimes / 1000;
        const s = splitInclusive(total, 19, 1);
        expect(n(s.ht.plus(s.tva).plus(s.stamp))).toBe(total);
        expect(s.tva.isNegative()).toBe(false);
      }
    });

    it('never carves out more stamp than the amount', () => {
      const s = splitInclusive(0.5, 19, 1);
      expect(n(s.stamp)).toBe(0.5);
      expect(n(s.ht)).toBe(0);
      expect(n(s.tva)).toBe(0);
    });

    it('handles a zero rate', () => {
      const s = splitInclusive(100, 0, 1);
      expect(n(s.ht)).toBe(99);
      expect(n(s.tva)).toBe(0);
    });
  });

  // HT pricing (owner decision 2026-12-03): the fixtures of SPEC §0.4, shared
  // with the frontend mirror (src/lib/billing/tax-split.test.mjs). They must
  // match to the millime.
  describe('tvaRate3', () => {
    it('rounds the rate half-up to 3 decimals', () => {
      expect(n(tvaRate3(19))).toBe(19);
      expect(n(tvaRate3(7.5))).toBe(7.5);
      expect(n(tvaRate3(12.555))).toBe(12.555);
      expect(tvaRate3(19.0004).toFixed(3)).toBe('19.000');
      expect(tvaRate3(12.5555).toFixed(3)).toBe('12.556');
      expect(tvaRate3('7.5').toFixed(3)).toBe('7.500');
    });

    it('clamps to 0..100; negative, NaN and missing read as 0', () => {
      expect(n(tvaRate3(120))).toBe(100);
      expect(n(tvaRate3(100.0004))).toBe(100);
      expect(n(tvaRate3(-5))).toBe(0);
      expect(n(tvaRate3(Number.NaN))).toBe(0);
      expect(n(tvaRate3(null))).toBe(0);
      expect(n(tvaRate3(undefined))).toBe(0);
    });
  });

  describe('addTax (one component, HT → TVA → TTC)', () => {
    it.each([
      // [case, HT, rate, TVA, TTC]
      ['round thousand', 1000, 19, 190, 1190],
      ['grid price', 1690, 19, 321.1, 2011.1],
      ['half-millime (0,0665 half-up)', 0.35, 19, 0.067, 0.417],
      ['3-decimal rate: 1 000', 1000, 7.5, 75, 1075],
      ['3-decimal rate: 1 690', 1690, 7.5, 126.75, 1816.75],
      ['3-decimal rate: 300', 300, 7.5, 22.5, 322.5],
      ['3-decimal rate: 50', 50, 7.5, 3.75, 53.75],
      ['3-decimal rate: 1 @ 12,555 (0,12555)', 1, 12.555, 0.126, 1.126],
      ['fee @19', 300, 19, 57, 357],
      ['CBCT @19', 50, 19, 9.5, 59.5],
      ['fee @7', 300, 7, 21, 321],
      ['CBCT @7', 50, 7, 3.5, 53.5],
    ])('%s: %s HT @ %s %% → TVA %s, TTC %s', (_case, ht, rate, tva, ttc) => {
      const t = addTax(ht, rate);
      expect(n(t.ht)).toBe(ht);
      expect(n(t.tva)).toBe(tva);
      expect(n(t.ttc)).toBe(ttc);
      expect(t.ht.plus(t.tva).equals(t.ttc)).toBe(true);
    });

    it('is half-up, not half-even, on an exact half millime', () => {
      // 0,350 × 19 % = 0,0665: half-even would give 0,066.
      expect(addTax(0.35, 19).tva.toFixed(3)).toBe('0.067');
      // 0,250 × 19 % = 0,0475 → 0,048.
      expect(addTax(0.25, 19).tva.toFixed(3)).toBe('0.048');
    });

    it('accepts Decimal and string input', () => {
      expect(n(addTax(new Prisma.Decimal('1690.000'), '19').ttc)).toBe(2011.1);
      expect(n(addTax('300', new Prisma.Decimal(7.5)).ttc)).toBe(322.5);
    });

    it('rounds the rate to 3 decimals before taxing', () => {
      // 1 000 @ 19,0004 → rate 19,000 → TVA 190,000 (not 190,004).
      expect(n(addTax(1000, 19.0004).tva)).toBe(190);
      // 1 000 @ 12,5555 → rate 12,556 → TVA 125,560.
      expect(n(addTax(1000, 12.5555).tva)).toBe(125.56);
    });

    it('reads a negative or NaN HT as 0', () => {
      for (const ht of [-10, Number.NaN, null, undefined, '']) {
        const t = addTax(ht, 19);
        expect(n(t.ht)).toBe(0);
        expect(n(t.tva)).toBe(0);
        expect(n(t.ttc)).toBe(0);
      }
    });

    it('caps the rate at 100 and reads a negative or NaN rate as 0', () => {
      expect(n(addTax(100, 150).tva)).toBe(100);
      expect(n(addTax(100, -19).tva)).toBe(0);
      expect(n(addTax(100, Number.NaN).ttc)).toBe(100);
    });
  });

  describe('addTaxPerComponent (each component taxed, then summed)', () => {
    it('0,35 + 0,35 @ 19 → 0,834 (taxing the 0,700 sum would give 0,833)', () => {
      const r = addTaxPerComponent([0.35, 0.35], 19);
      expect(r.lines.map((l) => n(l.tva))).toEqual([0.067, 0.067]);
      expect(n(r.ht)).toBe(0.7);
      expect(n(r.tva)).toBe(0.134);
      expect(n(r.ttc)).toBe(0.834);
      // The wrong way, for the record:
      expect(n(addTax(0.7, 19).ttc)).toBe(0.833);
    });

    it('fee 300 + CBCT 50 @ 19 → due 416,500; stamp, retenue 1 % and cash', () => {
      const r = addTaxPerComponent([300, 50], 19);
      expect(r.lines.map((l) => [n(l.ht), n(l.tva), n(l.ttc)])).toEqual([
        [300, 57, 357],
        [50, 9.5, 59.5],
      ]);
      expect(n(r.ht)).toBe(350);
      expect(n(r.tva)).toBe(66.5);
      expect(n(r.ttc)).toBe(416.5);
      const c = paymentCharge(r.ttc, 1, 1);
      expect(n(c.total)).toBe(417.5);
      expect(n(c.withholding)).toBe(4.165);
      expect(n(c.cash)).toBe(413.335);
    });

    it('fee 300 + CBCT 50 @ 7 → due 374,500; + timbre = 375,500', () => {
      const r = addTaxPerComponent([300, 50], 7);
      expect(r.lines.map((l) => n(l.tva))).toEqual([21, 3.5]);
      expect(n(r.ttc)).toBe(374.5);
      expect(n(paymentCharge(r.ttc, 1).cash)).toBe(375.5);
    });

    it('no components → all zero', () => {
      const r = addTaxPerComponent([], 19);
      expect(r.lines).toEqual([]);
      expect(n(r.ht)).toBe(0);
      expect(n(r.tva)).toBe(0);
      expect(n(r.ttc)).toBe(0);
    });
  });

  describe('HT quote fixtures (SPEC §0.4)', () => {
    it('1 690 HT in 2 installments → 1 005,550 + 1 005,550', () => {
      const total = addTax(1690, 19).ttc;
      expect(n(total)).toBe(2011.1);
      expect(spreadProportionally(total, [1, 1]).map(n)).toEqual([
        1005.55, 1005.55,
      ]);
    });

    it('an installment FAC is split backwards at the quote rate: HT 845, TVA 160,550', () => {
      const s = splitInclusive(1005.55, 19);
      expect(n(s.ht)).toBe(845);
      expect(n(s.tva)).toBe(160.55);
    });

    it('an installment paid with a 1 % retenue: retenue 10,056, cash 996,494', () => {
      const c = paymentCharge(1005.55, 1, 1);
      expect(n(c.withholding)).toBe(10.056);
      expect(n(c.cash)).toBe(996.494);
    });
  });

  describe('percentOf', () => {
    it('takes a percentage of the gross, half-up to the millime', () => {
      expect(n(percentOf(3690, 10))).toBe(369);
      expect(n(percentOf(1234.567, 7.5))).toBe(92.593);
    });
    it('never exceeds the gross nor goes negative', () => {
      expect(n(percentOf(500, 150))).toBe(500);
      expect(n(percentOf(500, -5))).toBe(0);
    });
  });

  describe('computeWithholding', () => {
    it('takes 1 % of the amount due and leaves the rest to pay', () => {
      const w = computeWithholding(1515.25, 1);
      expect(n(w.amount)).toBe(15.153);
      expect(n(w.net)).toBe(1500.097);
      expect(n(w.net.plus(w.amount))).toBe(1515.25);
    });

    it('is "not applied" for a missing or zero rate', () => {
      for (const rate of [null, undefined, 0, '0']) {
        const w = computeWithholding(300, rate);
        expect(w.rate).toBeNull();
        expect(n(w.amount)).toBe(0);
        expect(n(w.net)).toBe(300);
      }
    });

    it('never produces a zero net', () => {
      const w = computeWithholding(10, 100);
      expect(w.net.greaterThan(0)).toBe(true);
    });
  });

  describe('resolveTvaRate', () => {
    it('keeps a stored rate above 0', () => {
      expect(resolveTvaRate(7, 19)).toBe(7);
    });
    it('falls back to the company rate for 0 or null', () => {
      expect(resolveTvaRate(0, 19)).toBe(19);
      expect(resolveTvaRate(null, 19)).toBe(19);
      expect(resolveTvaRate(undefined, undefined)).toBe(19);
    });
  });

  describe('spreadProportionally', () => {
    it('adds up exactly', () => {
      const parts = spreadProportionally(100, [1, 1, 1]);
      expect(parts.map(n)).toEqual([33.333, 33.333, 33.334]);
    });
    it('gives nothing to zero weights', () => {
      const parts = spreadProportionally(10, [0, 5, 0]);
      expect(parts.map(n)).toEqual([0, 10, 0]);
    });
  });

  describe('paymentCharge', () => {
    it('adds the stamp and takes the retenue on the TTC', () => {
      const c = paymentCharge(1000, 1, 1);
      expect(n(c.due)).toBe(1000);
      expect(n(c.stamp)).toBe(1);
      expect(n(c.total)).toBe(1001);
      expect(n(c.withholding)).toBe(10);
      expect(n(c.cash)).toBe(991);
      // What the payment settles on the devis is the installment itself.
      expect(n(c.cash.plus(c.withholding).minus(c.stamp))).toBe(1000);
    });

    it('charges due + stamp without a retenue', () => {
      const c = paymentCharge(1690, 1, null);
      expect(c.withholdingRate).toBeNull();
      expect(n(c.cash)).toBe(1691);
    });

    it('adds no stamp to nothing', () => {
      expect(n(paymentCharge(0, 1, 1).cash)).toBe(0);
    });

    it('carries the threshold as a snapshot only: the figures do not move', () => {
      const without = paymentCharge(500, 1, 1);
      const withIt = paymentCharge(500, 1, 1, '1000');
      expect(without.withholdingThreshold).toBeNull();
      expect(withIt.withholdingThreshold?.toFixed(3)).toBe('1000.000');
      // paymentCharge is the arithmetic only: the eligibility rule
      // (withholdingIneligibility) is applied by the payment entry points.
      expect(n(withIt.withholding)).toBe(n(without.withholding));
      expect(n(withIt.cash)).toBe(n(without.cash));
      expect(paymentCharge(500, 1, 1, '').withholdingThreshold).toBeNull();
      expect(paymentCharge(500, 1, 1, 0).withholdingThreshold?.toFixed(3)).toBe(
        '0.000',
      );
    });
  });

  describe('inclusiveInvoiceTotals', () => {
    it('matches the automatic invoice of one payment: the stamp is added', () => {
      const t = inclusiveInvoiceTotals(
        [{ quantity: 1, unitPriceTtc: 1515.25 }],
        19,
        0,
        1,
      );
      expect(n(t.subTotalHt)).toBe(1273.319);
      expect(n(t.tvaAmount)).toBe(241.931);
      expect(n(t.stamp)).toBe(1);
      expect(n(t.totalTtc)).toBe(1516.25);
      expect(n(t.subTotalHt.plus(t.tvaAmount).plus(t.stamp))).toBe(1516.25);
      expect(n(t.netPayable)).toBe(1516.25);
    });

    it('splits a treatment fee and its CBCT supplement', () => {
      const t = inclusiveInvoiceTotals(
        [
          { quantity: 1, unitPriceTtc: 300 },
          { quantity: 1, unitPriceTtc: 50 },
        ],
        19,
        0,
        1,
        1,
      );
      expect(n(t.totalTtc)).toBe(351);
      expect(n(t.lineHt[0].plus(t.lineHt[1]))).toBe(n(t.subTotalHt));
      expect(n(t.subTotalHt.plus(t.tvaAmount))).toBe(350);
      expect(n(t.subTotalHt.plus(t.tvaAmount).plus(t.stamp))).toBe(351);
      // The retenue is on the TTC, never on the stamp.
      expect(n(t.withholdingAmount)).toBe(3.5);
      expect(n(t.netPayable)).toBe(347.5);
    });

    it('applies a TTC discount, then adds the stamp', () => {
      const t = inclusiveInvoiceTotals(
        [{ quantity: 2, unitPriceTtc: 100 }],
        19,
        50,
        1,
      );
      expect(n(t.grossTtc)).toBe(200);
      expect(n(t.discountApplied)).toBe(50);
      expect(n(t.totalTtc)).toBe(151);
      expect(n(t.subTotalHt.plus(t.tvaAmount))).toBe(150);
      expect(n(t.subTotalHt.plus(t.tvaAmount).plus(t.stamp))).toBe(151);
      expect(n(t.unitHt[0])).toBe(n(t.lineHt[0].div(2)));
    });

    it('clamps a discount larger than the gross', () => {
      const t = inclusiveInvoiceTotals(
        [{ quantity: 1, unitPriceTtc: 80 }],
        19,
        500,
        1,
      );
      expect(n(t.discountApplied)).toBe(80);
      expect(n(t.totalTtc)).toBe(0);
      expect(n(t.stamp)).toBe(0);
    });

    it('keeps mixed rates exact', () => {
      const t = inclusiveInvoiceTotals(
        [
          { quantity: 1, unitPriceTtc: 119 },
          { quantity: 1, unitPriceTtc: 107, tvaRate: 7 },
        ],
        19,
        0,
        0,
      );
      expect(n(t.lineHt[0])).toBe(100);
      expect(n(t.lineHt[1])).toBe(100);
      expect(n(t.tvaAmount)).toBe(26);
    });
  });

  describe('withholdingIneligibility (spec §4: switch + threshold)', () => {
    const on = { enabled: true, rate: '1', threshold: '1000' };

    it('is eligible at the threshold and above, compared at the millime', () => {
      expect(withholdingIneligibility('1000', on)).toBeNull();
      expect(withholdingIneligibility('1000.000', on)).toBeNull();
      expect(withholdingIneligibility(2380, on)).toBeNull();
      expect(isWithholdingEligible('1000', on)).toBe(true);
    });

    it('is below the threshold one millime under it', () => {
      expect(withholdingIneligibility('999.999', on)).toBe('below_threshold');
      // A 2 380 devis paid as 3 x 793.333: each payment is its own base.
      expect(withholdingIneligibility('793.333', on)).toBe('below_threshold');
      expect(isWithholdingEligible('999.999', on)).toBe(false);
    });

    it('rounds the base half-up to the millime before comparing', () => {
      // 999.9995 rounds to 1000.000, like the charge itself.
      expect(withholdingIneligibility('999.9995', on)).toBeNull();
      expect(withholdingIneligibility('999.9994', on)).toBe('below_threshold');
    });

    it.each([
      [{ ...on, enabled: false }],
      [{ ...on, enabled: null }],
      [{ ...on, enabled: undefined }],
      [{ ...on, rate: '0' }],
      [{ ...on, rate: null }],
      [{ ...on, rate: '-1' }],
    ])('is disabled when switched off or without a rate (%p)', (rule) => {
      // Disabled wins over the threshold: the base does not matter.
      expect(withholdingIneligibility('5000', rule)).toBe('disabled');
      expect(withholdingIneligibility('10', rule)).toBe('disabled');
    });

    it('has no threshold when none is given, and 0 lets every payment through', () => {
      expect(
        withholdingIneligibility('10', {
          enabled: true,
          rate: 1,
          threshold: null,
        }),
      ).toBeNull();
      expect(
        withholdingIneligibility('10', { enabled: true, rate: 1 }),
      ).toBeNull();
      expect(
        withholdingIneligibility('0.001', { ...on, threshold: '0' }),
      ).toBeNull();
    });

    it('treats a negative base as 0', () => {
      expect(withholdingIneligibility('-5', on)).toBe('below_threshold');
      expect(withholdingIneligibility(null, on)).toBe('below_threshold');
    });
  });
});
