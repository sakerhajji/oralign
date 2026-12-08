// Run: node --test src/lib/payments/fee-dialog-figures.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// The fee dialog shows the server's figures and sends one of them back as
// `expectedCash`: the recorded ones once paid, the declared ones the
// server keeps (an awaiting declaration replaced or recorded; a refused
// one recorded as declared), the live due otherwise. Never a sum of its own.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { feeDialogFigures } from './fee-dialog-figures.ts';

// 300 + 50 CBCT @ 19 %, stamp 1, retenue 1 % (REMAINDER-SPEC F-E1).
const LINES = [
  { code: 'treatment_fee', ht: 300, tva: 57, ttc: 357 },
  { code: 'cbct', ht: 50, tva: 9.5, ttc: 59.5 },
];
const CASH = {
  withoutWithholding: 417.5,
  withWithholding: 413.335,
  withholdingRate: 1,
  withholdingAmount: 4.165,
  withholdingAllowed: true,
  withholdingThreshold: 100,
};

const view = (overrides = {}) => ({
  orderId: 'o1',
  orderType: 'initial',
  kind: 'treatment_fee',
  status: 'payable',
  basis: 'ht',
  currency: 'TND',
  tvaRate: 19,
  lines: LINES,
  ht: 350,
  tva: 66.5,
  due: 416.5,
  stamp: 1,
  cash: CASH,
  stored: null,
  declared: null,
  chargeNote: null,
  ...overrides,
});

const PAID_ORDER = {
  treatmentFeePaidAt: '2026-12-07T10:00:00.000Z',
  treatmentFeePaymentStatus: 'success',
  treatmentFeeAmount: 413.335,
  treatmentFeeWithholdingAmount: 4.165,
  treatmentFeeStampAmount: 1,
  feeBasis: 'ht',
};

const AWAITING_ORDER = {
  treatmentFeePaidAt: null,
  treatmentFeePaymentStatus: 'awaiting_confirmation',
  treatmentFeeAmount: 417.5,
  treatmentFeeWithholdingAmount: 0,
  treatmentFeeStampAmount: 1,
  feeBasis: 'ht',
};

const REFUSED_ORDER = {
  treatmentFeePaidAt: null,
  treatmentFeePaymentStatus: 'rejected',
  treatmentFeeAmount: 358,
  treatmentFeeWithholdingAmount: 0,
  treatmentFeeStampAmount: 1,
  feeBasis: 'ttc',
};

const input = (overrides) => ({
  order: {},
  due: view(),
  mode: 'pay',
  method: 'bank_transfer',
  applyWithholding: false,
  recordSource: null,
  ...overrides,
});

describe('feeDialogFigures: paid', () => {
  it('shows the recorded figures, read-only, and sends nothing', () => {
    const out = feeDialogFigures(input({ order: PAID_ORDER, due: undefined, method: null }));
    assert.equal(out.source, 'stored');
    assert.equal(out.due, 416.5);
    assert.equal(out.stamp, 1);
    assert.equal(out.withholding, 4.165);
    assert.equal(out.cash, 413.335);
    assert.equal(out.applyWithholding, true);
    assert.equal(out.withholdingEditable, false);
    assert.equal(out.needsSourceChoice, false);
    assert.equal(out.expectedCash, null);
    // No view on the stored path: the order's basis, no lines recomputed.
    assert.equal(out.basis, 'ht');
    assert.deepEqual(out.lines, []);
  });

  it('takes the snapshot lines from a paid view', () => {
    const paid = view({
      status: 'paid',
      cash: null,
      stored: {
        cash: 413.335,
        withholding: 4.165,
        stamp: 1,
        settled: 416.5,
        applyWithholding: true,
        method: 'bank_transfer',
        paidAt: '2026-12-07T10:00:00.000Z',
        declaredAt: '2026-12-06T10:00:00.000Z',
      },
    });
    const out = feeDialogFigures(input({ order: PAID_ORDER, due: paid }));
    assert.equal(out.source, 'stored');
    assert.deepEqual(out.lines, LINES);
    assert.equal(out.basis, 'ht');
  });

  it('reads a legacy paid fee as TTC', () => {
    const out = feeDialogFigures(input({ order: { ...PAID_ORDER, feeBasis: 'ttc' }, due: undefined }));
    assert.equal(out.basis, 'ttc');
    assert.deepEqual(out.lines, []);
  });

  it('falls back to the view when the order lags behind', () => {
    const paid = view({
      status: 'paid',
      cash: null,
      stored: {
        cash: 417.5,
        withholding: 0,
        stamp: 1,
        settled: 416.5,
        applyWithholding: false,
        method: 'card',
        paidAt: '2026-12-07T10:00:00.000Z',
        declaredAt: null,
      },
    });
    const out = feeDialogFigures(input({ order: {}, due: paid, method: 'card' }));
    assert.equal(out.source, 'stored');
    assert.equal(out.due, 416.5);
    assert.equal(out.cash, 417.5);
    assert.equal(out.expectedCash, null);
  });

  it('reads the welcome gift as nothing to pay', () => {
    const out = feeDialogFigures(
      input({ order: { welcomeGift: { treatmentFee: 357 } }, due: view({ status: 'waived' }) }),
    );
    assert.equal(out.source, 'stored');
    assert.equal(out.due, 0);
    assert.equal(out.cash, 0);
    assert.equal(out.expectedCash, null);
  });
});

describe('feeDialogFigures: an awaiting declaration is kept', () => {
  for (const [label, mode, method] of [
    ['a receipt replaced', 'replace', 'bank_transfer'],
    ['an admin record', 'pay', 'record_transfer'],
    ['an admin declaration without receipt', 'pay', 'bank_transfer'],
  ]) {
    it(`on ${label}: the declared figures, the retenue not editable`, () => {
      // The live due moved (a rate change): the declared amounts still win.
      const moved = view({ due: 380, cash: { ...CASH, withoutWithholding: 381 } });
      const out = feeDialogFigures(
        input({ order: AWAITING_ORDER, due: moved, mode, method, applyWithholding: true }),
      );
      assert.equal(out.source, 'kept');
      assert.equal(out.due, 416.5);
      assert.equal(out.cash, 417.5);
      assert.equal(out.withholding, 0);
      // The stored choice, not the tick.
      assert.equal(out.applyWithholding, false);
      assert.equal(out.withholdingEditable, false);
      assert.equal(out.expectedCash, 417.5);
    });
  }

  it('is not kept for cash recorded over it (the server refuses it as in progress)', () => {
    const out = feeDialogFigures(input({ order: AWAITING_ORDER, method: 'cash' }));
    assert.equal(out.source, 'live');
  });

  it('shows the declared figures before a method is picked', () => {
    const out = feeDialogFigures(
      input({ order: AWAITING_ORDER, due: view({ status: 'awaiting', cash: null }), method: null }),
    );
    assert.equal(out.source, 'kept');
    assert.equal(out.cash, 417.5);
    assert.equal(out.withholdingEditable, false);
  });
});

describe('feeDialogFigures: an admin record over a refused declaration', () => {
  const refusedView = (declared) =>
    view({
      status: 'refused',
      declared: {
        cash: 358,
        stamp: 1,
        withholding: 0,
        settled: 357,
        basis: 'ttc',
        declaredAt: '2026-12-01T10:00:00.000Z',
        rejectionReason: 'Montant incorrect',
        ...declared,
      },
    });

  it('asks for a choice when the declared figures differ from the live ones', () => {
    const out = feeDialogFigures(
      input({ order: REFUSED_ORDER, due: refusedView(), method: 'record_transfer' }),
    );
    assert.equal(out.needsSourceChoice, true);
    // Nothing chosen yet: the live figures, no amountSource.
    assert.equal(out.source, 'live');
    assert.equal(out.amountSource, null);
    assert.equal(out.cash, 417.5);
  });

  it('shows the declared figures once chosen', () => {
    const out = feeDialogFigures(
      input({
        order: REFUSED_ORDER,
        due: refusedView(),
        method: 'record_transfer',
        applyWithholding: true,
        recordSource: 'refused_declaration',
      }),
    );
    assert.equal(out.source, 'declared');
    assert.equal(out.due, 357);
    assert.equal(out.stamp, 1);
    assert.equal(out.cash, 358);
    assert.equal(out.withholding, 0);
    assert.equal(out.applyWithholding, false);
    assert.equal(out.withholdingEditable, false);
    assert.equal(out.basis, 'ttc');
    assert.deepEqual(out.lines, []);
    assert.equal(out.needsSourceChoice, true);
    assert.equal(out.amountSource, 'refused_declaration');
    assert.equal(out.expectedCash, 358);
  });

  it('shows the live figures when « live » is chosen', () => {
    const out = feeDialogFigures(
      input({
        order: REFUSED_ORDER,
        due: refusedView(),
        method: 'record_transfer',
        recordSource: 'live',
      }),
    );
    assert.equal(out.source, 'live');
    assert.equal(out.amountSource, 'live');
    assert.equal(out.expectedCash, 417.5);
    assert.deepEqual(out.lines, LINES);
  });

  it('needs no choice when the figures are the same', () => {
    const same = refusedView({ cash: 413.335, withholding: 4.165, settled: 416.5, basis: 'ht' });
    // With the retenue ticked, the live cash is the declared one.
    const ticked = feeDialogFigures(
      input({ order: REFUSED_ORDER, due: same, method: 'record_transfer', applyWithholding: true }),
    );
    assert.equal(ticked.needsSourceChoice, false);
    assert.equal(ticked.amountSource, null);
    assert.equal(ticked.expectedCash, 413.335);
    // Without it, the cash differs: the choice is back.
    const unticked = feeDialogFigures(
      input({ order: REFUSED_ORDER, due: same, method: 'record_transfer', applyWithholding: false }),
    );
    assert.equal(unticked.needsSourceChoice, true);
  });

  it('asks for a choice when only the stamp differs', () => {
    const out = feeDialogFigures(
      input({
        order: REFUSED_ORDER,
        due: refusedView({ cash: 417.5, stamp: 0.6, settled: 416.9, basis: 'ht' }),
        method: 'record_transfer',
      }),
    );
    assert.equal(out.needsSourceChoice, true);
  });

  it('pays a refused fee again at the live figures in any other way', () => {
    const out = feeDialogFigures(
      input({ order: REFUSED_ORDER, due: refusedView(), mode: 'resubmit', method: 'bank_transfer' }),
    );
    assert.equal(out.source, 'live');
    assert.equal(out.needsSourceChoice, false);
    assert.equal(out.expectedCash, 417.5);
  });
});

describe('feeDialogFigures: live', () => {
  it('sends the cash without the retenue', () => {
    const out = feeDialogFigures(input({ method: 'bank_transfer' }));
    assert.equal(out.source, 'live');
    assert.equal(out.due, 416.5);
    assert.equal(out.stamp, 1);
    assert.equal(out.withholding, 0);
    assert.equal(out.cash, 417.5);
    assert.equal(out.applyWithholding, false);
    assert.equal(out.withholdingEditable, true);
    assert.equal(out.basis, 'ht');
    assert.deepEqual(out.lines, LINES);
    assert.equal(out.expectedCash, 417.5);
  });

  it('sends the cash with the retenue when ticked', () => {
    const out = feeDialogFigures(input({ method: 'cash', applyWithholding: true }));
    assert.equal(out.withholding, 4.165);
    assert.equal(out.cash, 413.335);
    assert.equal(out.applyWithholding, true);
    assert.equal(out.expectedCash, 413.335);
  });

  it('ignores a tick the server does not allow', () => {
    const closed = view({
      cash: { ...CASH, withWithholding: null, withholdingAmount: null, withholdingAllowed: false },
    });
    const out = feeDialogFigures(input({ due: closed, applyWithholding: true }));
    assert.equal(out.applyWithholding, false);
    assert.equal(out.withholding, 0);
    assert.equal(out.cash, 417.5);
    assert.equal(out.expectedCash, 417.5);
  });

  it('sends nothing for the card (checked at checkout)', () => {
    const out = feeDialogFigures(input({ method: 'card', applyWithholding: true }));
    assert.equal(out.cash, 413.335);
    assert.equal(out.expectedCash, null);
  });

  it('knows nothing while the due loads', () => {
    const out = feeDialogFigures(input({ due: undefined, applyWithholding: true }));
    assert.equal(out.source, 'live');
    assert.equal(out.due, null);
    assert.equal(out.cash, null);
    assert.equal(out.expectedCash, null);
    // The tick stays as the payer left it.
    assert.equal(out.applyWithholding, true);
  });

  it('carries a child charge on its one supplemental line', () => {
    const child = view({
      orderType: 'replacement',
      kind: 'supplemental_charge',
      lines: [{ code: 'supplemental', ht: 120, tva: 22.8, ttc: 142.8 }],
      ht: 120,
      tva: 22.8,
      due: 142.8,
      cash: { ...CASH, withoutWithholding: 143.8, withWithholding: null, withholdingAmount: null, withholdingAllowed: false },
      chargeNote: '2 aligneurs',
    });
    const out = feeDialogFigures(input({ due: child }));
    assert.equal(out.due, 142.8);
    assert.equal(out.expectedCash, 143.8);
    assert.deepEqual(out.lines.map((line) => line.code), ['supplemental']);
  });

  it('has nothing payable without an amount, with a quote, or when nothing is due', () => {
    for (const status of ['needs_amount', 'quoted', 'none']) {
      const out = feeDialogFigures(
        input({
          due: view({ status, basis: null, lines: [], ht: null, tva: null, due: null, stamp: null, cash: null }),
        }),
      );
      assert.equal(out.due, null, status);
      assert.equal(out.cash, null, status);
      assert.equal(out.expectedCash, null, status);
      assert.deepEqual(out.lines, [], status);
    }
  });
});
