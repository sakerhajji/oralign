// Run: node --test src/components/orders/order-history-rules.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// How the History tab reads the rows the transfer flows and the batch
// unlocks journal since 2026-11-27 (CONTRACT §5), next to the entries the
// server still derives from Payment rows and batches.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  NOTE_REASON_ACTIONS,
  actionKeyOf,
  amountOf,
  chargeSetSummary,
  displaySource,
  distinctCash,
  textOf,
} from './order-history-rules.ts';

const entry = (action, source = 'order', metadata = null) => ({ action, source, metadata });

describe('displaySource', () => {
  it('files journaled transfer rows under « Paiement »', () => {
    for (const action of [
      'payment_transfer_declared',
      'payment_proof_replaced',
      'payment_transfer_withdrawn',
      'payment_review_opened',
      'payment_confirmed',
      'payment_rejected',
      'treatment_fee_proof_uploaded',
      'treatment_fee_proof_replaced',
      'treatment_fee_proof_removed',
      'treatment_fee_review_opened',
      'treatment_fee_rejected',
      'treatment_fee_confirmed',
    ]) {
      assert.equal(displaySource(entry(action)), 'payment', action);
    }
  });

  it('files a journaled unlock with the derived batch entries', () => {
    assert.equal(displaySource(entry('batch_unlocked')), 'delivery');
  });

  it('keeps every other row, and the source the server gave', () => {
    assert.equal(displaySource(entry('submitted')), 'order');
    assert.equal(displaySource(entry('files_uploaded')), 'order');
    assert.equal(displaySource(entry('payment_started', 'payment')), 'payment');
    assert.equal(displaySource(entry('quotation_sent', 'quotation')), 'quotation');
    assert.equal(displaySource(entry('batch_unlocked', 'delivery')), 'delivery');
  });
});

describe('actionKeyOf', () => {
  it('refines a journaled unlock by what released it', () => {
    assert.equal(
      actionKeyOf(entry('batch_unlocked', 'order', { source: 'manual' })),
      'batch_unlocked_manual',
    );
    assert.equal(
      actionKeyOf(entry('batch_unlocked', 'order', { source: 'payment' })),
      'batch_unlocked_payment',
    );
    assert.equal(
      actionKeyOf(entry('batch_unlocked', 'order', { source: 'installment_cancelled' })),
      'batch_unlocked_installment_cancelled',
    );
  });

  it('keeps the plain key of a derived unlock and of every other action', () => {
    assert.equal(actionKeyOf(entry('batch_unlocked', 'delivery', { batchNumber: 2 })), 'batch_unlocked');
    assert.equal(actionKeyOf(entry('batch_unlocked', 'order', null)), 'batch_unlocked');
    assert.equal(actionKeyOf(entry('batch_unlocked', 'order', { source: '' })), 'batch_unlocked');
    assert.equal(actionKeyOf(entry('batch_unlocked', 'order', { source: 'x.y' })), 'batch_unlocked');
    assert.equal(actionKeyOf(entry('payment_confirmed', 'order', { source: 'manual' })), 'payment_confirmed');
  });

  it('reads a transfer an admin recorded as recorded, installment and fee alike', () => {
    const meta = { source: 'admin_recorded', doctorName: 'Dr Salma', transferDate: '2026-11-28' };
    assert.equal(
      actionKeyOf(entry('payment_confirmed', 'payment', meta)),
      'payment_confirmed_admin_recorded',
    );
    assert.equal(
      actionKeyOf(entry('treatment_fee_confirmed', 'payment', meta)),
      'treatment_fee_confirmed_admin_recorded',
    );
    // Only the confirmations carry it.
    assert.equal(actionKeyOf(entry('payment_rejected', 'payment', meta)), 'payment_rejected');
  });

  it('reads a quote re-priced when prices became HT as the switch', () => {
    const meta = { quotationId: 'q1', quotationNumber: 'DEV-2026-0012', kind: 'ht_switch', tvaRate: 19 };
    assert.equal(
      actionKeyOf(entry('quotation_updated', 'order', meta)),
      'quotation_updated_ht_switch',
    );
    // The sweep's rows carry a source too: still the switch.
    assert.equal(
      actionKeyOf(entry('quotation_updated', 'order', { ...meta, source: 'sweep' })),
      'quotation_updated_ht_switch',
    );
    // Any other quote update keeps its key.
    assert.equal(actionKeyOf(entry('quotation_updated', 'quotation', null)), 'quotation_updated');
    assert.equal(
      actionKeyOf(entry('quotation_updated', 'order', { kind: 'manual' })),
      'quotation_updated',
    );
    // The kind alone means nothing on another action.
    assert.equal(actionKeyOf(entry('quotation_sent', 'order', meta)), 'quotation_sent');
  });

  it('reads a status moved by a supplemental charge paid as such', () => {
    assert.equal(
      actionKeyOf(entry('status_changed', 'order', { reason: 'supplemental_charge_paid' })),
      'status_changed_charge_paid',
    );
    assert.equal(actionKeyOf(entry('status_changed', 'order', null)), 'status_changed');
    assert.equal(
      actionKeyOf(entry('status_changed', 'order', { reason: 'admin' })),
      'status_changed',
    );
  });

  it('passes a supplemental charge set through', () => {
    const meta = { chargeHt: 300, previousChargeHt: null, chargeNote: null, tvaRate: 19, chargeTtc: 357 };
    assert.equal(
      actionKeyOf(entry('supplemental_charge_set', 'order', meta)),
      'supplemental_charge_set',
    );
  });
});

describe('chargeSetSummary', () => {
  const set = (metadata) => entry('supplemental_charge_set', 'order', metadata);

  it('says the amount set the first time', () => {
    assert.deepEqual(
      chargeSetSummary(set({ chargeHt: 300, previousChargeHt: null, tvaRate: 19, chargeTtc: 357 })),
      { key: 'taxBasis.history.chargeSet', ht: 300 },
    );
    assert.deepEqual(chargeSetSummary(set({ chargeHt: '300.000' })), {
      key: 'taxBasis.history.chargeSet',
      ht: 300,
    });
  });

  it('says the amount it replaced on a change', () => {
    assert.deepEqual(chargeSetSummary(set({ chargeHt: 250, previousChargeHt: '300.000' })), {
      key: 'taxBasis.history.chargeChanged',
      ht: 250,
      before: 300,
    });
    // The same amount again reads as set, not as a change.
    assert.deepEqual(chargeSetSummary(set({ chargeHt: 300, previousChargeHt: 300 })), {
      key: 'taxBasis.history.chargeSet',
      ht: 300,
    });
  });

  it('says nothing without an amount, or on another action', () => {
    assert.equal(chargeSetSummary(set(null)), null);
    assert.equal(chargeSetSummary(set({ chargeNote: 'x' })), null);
    assert.equal(chargeSetSummary(entry('status_changed', 'order', { chargeHt: 300 })), null);
  });
});

describe('NOTE_REASON_ACTIONS', () => {
  it('reads a withdrawal note and a manual unlock reason as notes, a refusal as a refusal', () => {
    assert.ok(NOTE_REASON_ACTIONS.has('payment_transfer_withdrawn'));
    assert.ok(NOTE_REASON_ACTIONS.has('treatment_fee_proof_removed'));
    assert.ok(NOTE_REASON_ACTIONS.has('batch_unlocked'));
    assert.ok(!NOTE_REASON_ACTIONS.has('payment_rejected'));
    assert.ok(!NOTE_REASON_ACTIONS.has('treatment_fee_rejected'));
  });
});

describe('textOf / amountOf', () => {
  it('trims text and drops blanks and non-strings', () => {
    assert.equal(textOf('  Montant incorrect  '), 'Montant incorrect');
    assert.equal(textOf('   '), null);
    assert.equal(textOf(42), null);
    assert.equal(textOf(undefined), null);
  });

  it('reads JSON numbers and decimal strings', () => {
    assert.equal(amountOf(793), 793);
    assert.equal(amountOf('793.000'), 793);
    assert.equal(amountOf(''), null);
    assert.equal(amountOf('abc'), null);
    assert.equal(amountOf(Number.NaN), null);
    assert.equal(amountOf(null), null);
  });
});

describe('distinctCash', () => {
  it('shows the cash only when it differs from the amount', () => {
    assert.equal(distinctCash({ amount: 1000, cashAmount: 991 }), 991);
    assert.equal(distinctCash({ amount: 1000, cashAmount: 1000 }), null);
    assert.equal(distinctCash({ amount: '1000.000', cashAmount: 1000 }), null);
    assert.equal(distinctCash({ amount: 1000 }), null);
    assert.equal(distinctCash({ cashAmount: 991 }), 991);
  });
});
