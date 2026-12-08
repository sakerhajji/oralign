// Run: node --test src/components/orders/supplemental/charge-banner-state.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// The order page's charge banner follows GET …/treatment-fee/due: every
// status × initial case / child × admin / practitioner (REMAINDER-SPEC §E.4).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chargeBannerState } from './charge-banner-state.ts';

const STATUSES = ['none', 'waived', 'paid', 'awaiting', 'quoted', 'needs_amount', 'refused', 'payable'];
const ADMIN = { canSetCharge: true, canPayCharge: true };
const DOCTOR = { canSetCharge: false, canPayCharge: true };

const due = (status) => ({ status });

describe('chargeBannerState', () => {
  it('hides the banner until the due is known', () => {
    assert.equal(chargeBannerState(undefined, false, undefined), 'hidden');
    assert.equal(chargeBannerState(null, true, ADMIN), 'hidden');
  });

  // [status, initial (no permissions), child + admin, child + practitioner]
  const MATRIX = [
    ['none', 'hidden', 'hidden', 'hidden'],
    ['waived', 'hidden', 'hidden', 'hidden'],
    ['quoted', 'hidden', 'hidden', 'hidden'],
    ['needs_amount', 'hidden', 'set_amount', 'waiting_amount'],
    ['payable', 'pay', 'pay', 'pay'],
    ['refused', 'refused', 'refused', 'refused'],
    ['awaiting', 'awaiting', 'awaiting', 'awaiting'],
    ['paid', 'paid', 'paid', 'paid'],
  ];

  it('covers every status of the due', () => {
    assert.deepEqual(MATRIX.map((row) => row[0]).sort(), [...STATUSES].sort());
  });

  for (const [status, initial, childAdmin, childDoctor] of MATRIX) {
    it(`${status}: initial ${initial}, child admin ${childAdmin}, child practitioner ${childDoctor}`, () => {
      assert.equal(chargeBannerState(due(status), false, undefined), initial);
      // An initial case never reads the request permissions.
      assert.equal(chargeBannerState(due(status), false, ADMIN), initial);
      assert.equal(chargeBannerState(due(status), true, ADMIN), childAdmin);
      assert.equal(chargeBannerState(due(status), true, DOCTOR), childDoctor);
    });
  }

  it('waits for the request permissions before wording a missing amount', () => {
    assert.equal(chargeBannerState(due('needs_amount'), true, undefined), 'hidden');
    assert.equal(chargeBannerState(due('needs_amount'), true, {}), 'waiting_amount');
    // Payable states do not depend on them.
    assert.equal(chargeBannerState(due('payable'), true, undefined), 'pay');
  });

  it('hides a status a newer API may add', () => {
    assert.equal(chargeBannerState(due('something_new'), true, ADMIN), 'hidden');
  });
});
