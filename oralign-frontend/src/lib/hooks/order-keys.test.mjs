// Run: node --test src/lib/hooks/order-keys.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// The due query sits under the order's detail key (reloading the order
// reloads it) and its version changes with every order column a charge
// depends on, so a new order payload never shows a stale figure.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SUPPLEMENTAL_ORDERS_KEY, chargeVersionMoved, feeVersion, orderKeys } from './order-keys.ts';

const ORDER = {
  status: 'submitted',
  treatmentFeePaymentStatus: 'awaiting_confirmation',
  treatmentFeePaidAt: null,
  treatmentFeeDeclaredAt: '2026-12-07T09:00:00.000Z',
  supplementalCharge: { status: 'awaiting', ht: 120 },
};

describe('orderKeys', () => {
  it('keeps the shipped key shapes', () => {
    assert.deepEqual(orderKeys.all, ['orders']);
    assert.deepEqual(orderKeys.lists(), ['orders', 'list']);
    assert.deepEqual(orderKeys.list({ page: 2 }), ['orders', 'list', { page: 2 }]);
    assert.deepEqual(orderKeys.detail('o1'), ['orders', 'detail', 'o1']);
    assert.deepEqual(orderKeys.history('o1'), ['orders', 'detail', 'o1', 'history']);
    assert.deepEqual(orderKeys.files('o1'), ['orders', 'detail', 'o1', 'files']);
    assert.deepEqual(orderKeys.treatmentFeeInvoicePdf('o1', 'fr'), [
      'orders',
      'detail',
      'o1',
      'treatment-fee-invoice-pdf',
      'fr',
    ]);
  });

  it('puts the due under the detail key', () => {
    assert.deepEqual(orderKeys.chargeDue('o1'), ['orders', 'detail', 'o1', 'treatment-fee-due']);
    const detail = orderKeys.detail('o1');
    assert.deepEqual(orderKeys.chargeDue('o1').slice(0, detail.length), detail);
  });

  it('names the supplemental queries root', () => {
    assert.deepEqual(SUPPLEMENTAL_ORDERS_KEY, ['supplemental-orders']);
  });
});

describe('feeVersion', () => {
  it('is stable for the same columns', () => {
    assert.equal(feeVersion(ORDER), feeVersion({ ...ORDER }));
  });

  it('changes with each column a charge depends on', () => {
    const base = feeVersion(ORDER);
    const changes = [
      { status: 'under_review' },
      { treatmentFeePaymentStatus: 'rejected' },
      { treatmentFeePaidAt: '2026-12-08T10:00:00.000Z' },
      { treatmentFeeDeclaredAt: '2026-12-08T11:00:00.000Z' },
      { supplementalCharge: { status: 'paid', ht: 120 } },
      { supplementalCharge: { status: 'awaiting', ht: 150 } },
      { supplementalCharge: null },
    ];
    for (const change of changes) {
      assert.notEqual(feeVersion({ ...ORDER, ...change }), base, JSON.stringify(change));
    }
  });

  it('ignores the columns a charge does not depend on', () => {
    assert.equal(feeVersion({ ...ORDER, orderCode: 'X-2', patientId: 'p2' }), feeVersion(ORDER));
  });

  it('reads a missing column like an empty one', () => {
    assert.equal(feeVersion({}), feeVersion({ status: undefined, supplementalCharge: null }));
    assert.equal(feeVersion({ supplementalCharge: { status: 'needs_amount', ht: null } }), '||||needs_amount|');
  });
});

describe('chargeVersionMoved', () => {
  const ref = (order, id = 'child-1') => ({ id, version: feeVersion(order) });
  const NEEDS_AMOUNT = { ...ORDER, treatmentFeePaymentStatus: 'pending', treatmentFeeDeclaredAt: null, supplementalCharge: { status: 'needs_amount', ht: null } };

  it('sees an admin refusing the transfer, or setting the price, from another screen', () => {
    // awaiting → refused: the payment status moves.
    const refused = { ...ORDER, treatmentFeePaymentStatus: 'rejected', supplementalCharge: { status: 'refused', ht: 120 } };
    assert.equal(chargeVersionMoved(ref(ORDER), ref(refused)), true);
    // needs_amount → payable at 120 HT.
    const payable = { ...NEEDS_AMOUNT, supplementalCharge: { status: 'payable', ht: 120 } };
    assert.equal(chargeVersionMoved(ref(NEEDS_AMOUNT), ref(payable)), true);
  });

  it('stays quiet on the first sight, an unchanged poll, or another order', () => {
    assert.equal(chargeVersionMoved(null, ref(ORDER)), false);
    assert.equal(chargeVersionMoved(ref(ORDER), ref({ ...ORDER, orderCode: 'X-2' })), false);
    assert.equal(chargeVersionMoved(ref(ORDER, 'child-1'), ref(NEEDS_AMOUNT, 'child-2')), false);
  });
});
