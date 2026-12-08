// Run: node --test src/components/invoices/invoice-line-builders.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported modules.)
//
// What a pack, an order's quote or its treatment fee puts on a new line
// of the admin invoice form, in TTC and HT mode, since prices are HT
// (REMAINDER-SPEC D.3 task 10, C12).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { previewExclusiveSplit } from '../../lib/billing/tax-split.ts';
import { LINE_REFUSAL_KEY, feeLine, packLine, quoteLine } from './invoice-line-builders.ts';

const ttcOf = (ht, rate) => previewExclusiveSplit(ht, rate).ttc;

/** An order of the customer lookup; `quotation` and the C12 fields overridable. */
const order = (over = {}) => ({
  id: 'o1',
  orderCode: 'ORD-12',
  status: 'in_treatment',
  createdAt: '2026-12-01T09:00:00.000Z',
  patientId: 'p1',
  patientName: 'Salma B.',
  treatmentFeeAmount: null,
  treatmentFeeDue: null,
  quotation: null,
  quoteInvoicedTotal: 0,
  feeInvoicedTotal: 0,
  ...over,
});

const legacyQuote = { id: 'q1', totalTtc: 900, packName: 'Lite', status: 'approved', tvaRate: 19, pricesIncludeTax: true };
const htQuote = {
  id: 'q2',
  totalTtc: 2011.1,
  packName: 'Comfort',
  status: 'approved',
  subTotalHt: 1690,
  tvaRate: 19,
  pricesIncludeTax: false,
};

describe('packLine', () => {
  it('takes the HT price as is on an HT invoice', () => {
    assert.deepEqual(packLine({ priceHt: '1000.000', formRate: 19, pricesIncludeTax: false, ttcOf }), {
      unitPrice: 1000,
      ht: 1000,
      ttc: 1190,
    });
  });

  it('adds the TVA at the invoice rate on a TTC invoice', () => {
    assert.equal(packLine({ priceHt: 1000, formRate: 19, pricesIncludeTax: true, ttcOf }).unitPrice, 1190);
    // Half-up to the millime, as a quote prices it.
    assert.equal(packLine({ priceHt: 845.5, formRate: 7, pricesIncludeTax: true, ttcOf }).unitPrice, 904.685);
  });

  it('reads a missing or negative price as 0', () => {
    assert.equal(packLine({ priceHt: null, formRate: 19, pricesIncludeTax: true, ttcOf }).unitPrice, 0);
    assert.equal(packLine({ priceHt: -5, formRate: 19, pricesIncludeTax: false, ttcOf }).unitPrice, 0);
  });
});

describe('quoteLine', () => {
  it('bills a legacy TTC quote in TTC mode for its TTC', () => {
    const line = quoteLine(order({ quotation: legacyQuote }), true);
    assert.deepEqual(line, {
      ok: true,
      basis: 'ttc',
      tvaRate: 19,
      total: 900,
      invoiced: 0,
      remaining: 900,
      unitPrice: 900,
    });
  });

  it('bills what is left of the TTC, at the quote rate, on a 7 % invoice', () => {
    const line = quoteLine(
      order({ quotation: htQuote, quoteInvoicedTotal: '1000.000', quoteInvoicedHt: 840.336 }),
      true,
    );
    assert.equal(line.ok, true);
    assert.equal(line.unitPrice, 1011.1);
    assert.equal(line.remaining, 1011.1);
    // The line carries the quote's 19 %, whatever the form's rate.
    assert.equal(line.tvaRate, 19);
  });

  it('bills an HT quote in HT mode for subTotalHt minus what was invoiced HT', () => {
    const line = quoteLine(order({ quotation: htQuote }), false);
    assert.deepEqual(line, {
      ok: true,
      basis: 'ht',
      tvaRate: 19,
      total: 1690,
      invoiced: 0,
      remaining: 1690,
      unitPrice: 1690,
    });
    const rest = quoteLine(order({ quotation: htQuote, quoteInvoicedHt: 690.25 }), false);
    assert.equal(rest.unitPrice, 999.75);
    assert.equal(rest.invoiced, 690.25);
    // Fully invoiced: the line is added at 0, never below.
    assert.equal(quoteLine(order({ quotation: htQuote, quoteInvoicedHt: 2000 }), false).unitPrice, 0);
  });

  it('keeps the quote rate on an HT line too', () => {
    const line = quoteLine(order({ quotation: { ...htQuote, tvaRate: 7 } }), false);
    assert.equal(line.tvaRate, 7);
  });

  it('refuses a legacy TTC quote in HT mode (never derived backwards)', () => {
    const refused = { ok: false, reason: 'ttc_amount_needs_ttc_mode' };
    assert.deepEqual(quoteLine(order({ quotation: legacyQuote }), false), refused);
    // An older API that does not say how the quote is priced.
    const unknownBasis = { ...legacyQuote };
    delete unknownBasis.pricesIncludeTax;
    assert.deepEqual(quoteLine(order({ quotation: unknownBasis }), false), refused);
    assert.deepEqual(quoteLine(order({ quotation: { ...legacyQuote, pricesIncludeTax: null } }), false), refused);
    // An HT quote without its HT total cannot be billed HT either.
    assert.deepEqual(quoteLine(order({ quotation: { ...htQuote, subTotalHt: null } }), false), refused);
    assert.equal(LINE_REFUSAL_KEY[refused.reason], 'taxBasis.invoices.ttcQuoteNeedsTtcMode');
  });

  it('leaves the rate to the invoice when the quote has none', () => {
    const noRate = { ...legacyQuote };
    delete noRate.tvaRate;
    assert.equal(quoteLine(order({ quotation: noRate }), true).tvaRate, undefined);
  });
});

describe('feeLine', () => {
  it('bills the fee due in TTC mode, at the fee TVA snapshot', () => {
    const line = feeLine(order({ treatmentFeeDue: '357.000', treatmentFeeTvaRate: 19 }), true);
    assert.deepEqual(line, {
      ok: true,
      basis: 'ttc',
      tvaRate: 19,
      total: 357,
      invoiced: 0,
      remaining: 357,
      unitPrice: 357,
    });
  });

  it('takes only what the fee facture leaves, and the invoice rate on a legacy fee', () => {
    const line = feeLine(
      order({ treatmentFeeDue: 300, feeInvoicedTotal: '300.000', treatmentFeeTvaRate: null }),
      true,
    );
    assert.equal(line.unitPrice, 0);
    assert.equal(line.invoiced, 300);
    assert.equal(line.tvaRate, undefined);
  });

  it('refuses the fee in HT mode', () => {
    assert.deepEqual(feeLine(order({ treatmentFeeDue: 357, treatmentFeeTvaRate: 19 }), false), {
      ok: false,
      reason: 'ttc_amount_needs_ttc_mode',
    });
  });
});
