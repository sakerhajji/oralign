// Run: node --test src/components/orders/supplemental/charge-banner-state.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// The order page's charge banner follows GET …/treatment-fee/due: every
// status × initial case / child × admin / practitioner (REMAINDER-SPEC §E.4).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chargeBannerCanPay, chargeBannerState } from './charge-banner-state.ts';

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

describe('chargeBannerCanPay', () => {
  const OWNER = { canActAsAdmin: false, canActAsDoctor: true };
  const ADMIN_ROLE = { canActAsAdmin: true, canActAsDoctor: false };
  const OTHER = { canActAsAdmin: false, canActAsDoctor: false };
  // The child's request view cached while the charge was awaiting or
  // needs_amount, never refetched since: the server said « cannot pay ».
  const STALE = { canSetCharge: false, canPayCharge: false };

  it('offers to pay what the due shows payable or refused, whatever a stale request view says', () => {
    for (const status of ['payable', 'refused']) {
      const state = chargeBannerState(due(status), true, STALE);
      assert.equal(chargeBannerCanPay(state, OWNER), true, `${status} owner`);
      assert.equal(chargeBannerCanPay(state, ADMIN_ROLE), true, `${status} admin`);
      // An initial case reads the same rule.
      assert.equal(chargeBannerCanPay(chargeBannerState(due(status), false, undefined), OWNER), true);
    }
  });

  it('never offers it to anyone else (a designer, another practitioner)', () => {
    for (const status of ['payable', 'refused']) {
      assert.equal(chargeBannerCanPay(chargeBannerState(due(status), true, STALE), OTHER), false);
    }
  });

  it('never offers it in a state with nothing to pay', () => {
    for (const status of ['awaiting', 'paid', 'needs_amount', 'none', 'waived', 'quoted']) {
      for (const isChild of [true, false]) {
        const state = chargeBannerState(due(status), isChild, DOCTOR);
        assert.equal(chargeBannerCanPay(state, OWNER), false, `${status} child=${isChild}`);
        assert.equal(chargeBannerCanPay(state, ADMIN_ROLE), false, `${status} child=${isChild}`);
      }
    }
  });
});
