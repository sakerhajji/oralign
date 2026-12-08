// Run: node --test src/components/notifications/bell-message-clamp.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// The bell rows whose end carries the amount or the reason keep it in
// view on a 375 px phone: the approved paid request and the re-priced
// quote need 5 lines there with a real patient name.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bellMessageClamp } from './bell-message-clamp.ts';

describe('bellMessageClamp', () => {
  it('gives 6 lines to the rows whose end matters', () => {
    for (const type of [
      'order_status_changed',
      'quotation_repriced',
      'supplemental_charge_set',
      'payment_rejected',
      'treatment_fee_rejected',
      'production_act_declared',
      'production_act_cancelled',
    ]) {
      assert.equal(bellMessageClamp(type), 'line-clamp-6', type);
    }
  });

  it('keeps 2 lines for every other row', () => {
    for (const type of ['order_created', 'order_submitted', 'payment_received', 'something_new']) {
      assert.equal(bellMessageClamp(type), 'line-clamp-2', type);
    }
  });

  it('holds the 5-line messages measured at 375 px (≈ 40 characters a line)', () => {
    // The approved transfer template of the e2e run (bell shot row 1).
    const approved =
      'Demande complémentaire acceptée : gouttière de transfert — patient Zz HT PU3 4089Q · ' +
      'Zz_HT_PU3_4089Q_20261208-TRF-01. Montant : 142,800 TND TTC (120,000 HT + TVA 19 %), ' +
      'à régler pour lancer la fabrication.';
    const lines = Math.ceil(approved.length / 40);
    const clamp = Number(bellMessageClamp('order_status_changed').split('-').pop());
    assert.ok(lines <= clamp, `${lines} lines > ${clamp}`);
  });
});
