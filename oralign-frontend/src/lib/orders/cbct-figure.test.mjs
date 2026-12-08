// Run: node --test src/lib/orders/cbct-figure.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// One waived CBCT reads one figure on the order page: the details line
// strikes the gift's TTC amount, the one the gift card strikes, never the
// order's HT snapshot.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cbctMetadataFigure } from './cbct-figure.ts';

const GIFT = {
  appliedAt: '2026-12-08T09:00:00.000Z',
  treatmentFee: 357,
  cbctFee: 59.5,
  total: 416.5,
  currency: 'TND',
  firstCase: true,
};

describe('cbctMetadataFigure', () => {
  it('strikes the gift TTC on a gift case priced since the switch (50 HT at 19 %)', () => {
    const order = { cbctFeeAmount: 50, cbctFeeCurrency: 'TND', cbctBasis: 'ht', welcomeGift: GIFT };
    assert.deepEqual(cbctMetadataFigure(order), {
      amount: 59.5,
      currency: 'TND',
      basis: 'ttc',
      waived: true,
    });
  });

  it('reads the same on a legacy gift case, both amounts TTC', () => {
    const order = { cbctFeeAmount: 59.5, cbctFeeCurrency: 'TND', cbctBasis: 'ttc', welcomeGift: GIFT };
    assert.deepEqual(cbctMetadataFigure(order), {
      amount: 59.5,
      currency: 'TND',
      basis: 'ttc',
      waived: true,
    });
  });

  it('shows the snapshot on the basis the server gives without a gift', () => {
    assert.deepEqual(
      cbctMetadataFigure({ cbctFeeAmount: 50, cbctFeeCurrency: 'TND', cbctBasis: 'ht', welcomeGift: null }),
      { amount: 50, currency: 'TND', basis: 'ht', waived: false },
    );
    assert.deepEqual(
      cbctMetadataFigure({ cbctFeeAmount: 59.5, cbctBasis: 'ttc' }),
      { amount: 59.5, currency: 'TND', basis: 'ttc', waived: false },
    );
    // An older API without the basis: the snapshot is HT.
    assert.equal(cbctMetadataFigure({ cbctFeeAmount: 50 }).basis, 'ht');
  });

  it('keeps the snapshot when the gift waived the fee only', () => {
    const order = { cbctFeeAmount: 50, cbctBasis: 'ht', welcomeGift: { ...GIFT, cbctFee: 0 } };
    assert.equal(cbctMetadataFigure(order).waived, false);
    assert.equal(cbctMetadataFigure(order).amount, 50);
  });

  it('has no line without a CBCT supplement', () => {
    assert.equal(cbctMetadataFigure({ cbctFeeAmount: 0, welcomeGift: GIFT }), null);
    assert.equal(cbctMetadataFigure({}), null);
  });
});
