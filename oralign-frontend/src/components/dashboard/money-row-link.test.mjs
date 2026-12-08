// Run: node --test src/components/dashboard/money-row-link.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// The doctor's money popups list quotes and, since the paid supplemental
// requests, the charges of children: a charge row has no quote tab to open
// and no pack to show.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { moneyRowHref, moneyRowLabel } from './money-row-link.ts';

const t = (key) => `«${key}»`;

const QUOTE = {
  orderId: 'o-case',
  orderType: 'initial',
  source: 'quote',
  packName: 'Pack Confort',
};

const CHARGE = {
  orderId: 'o-child',
  orderType: 'replacement',
  source: 'supplemental_charge',
  packName: null,
};

describe('moneyRowHref', () => {
  it('opens a quote row on its Quote tab', () => {
    assert.equal(moneyRowHref(QUOTE), '/dashboard/orders/o-case?tab=quote');
  });

  it('opens a charge row on the child itself (no quote tab)', () => {
    assert.equal(moneyRowHref(CHARGE), '/dashboard/orders/o-child');
  });

  it('treats a row from an older backend (no source) as a quote', () => {
    assert.equal(
      moneyRowHref({ orderId: 'o-old' }),
      '/dashboard/orders/o-old?tab=quote',
    );
  });
});

describe('moneyRowLabel', () => {
  it('names a quote row by its pack', () => {
    assert.equal(moneyRowLabel(QUOTE, t), 'Pack Confort');
  });

  it('names a charge row by its kind', () => {
    assert.equal(moneyRowLabel(CHARGE, t), '«supplemental.type.replacement»');
  });

  it('shows nothing for a quote without a pack', () => {
    assert.equal(moneyRowLabel({ ...QUOTE, packName: null }, t), null);
  });
});
