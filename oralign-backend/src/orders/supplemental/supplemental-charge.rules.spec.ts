import {
  OrderStatus,
  OrderType,
  Prisma,
  QuotationStatus,
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
} from '@prisma/client';
import {
  CHARGE_PAID_REASON,
  CHARGEABLE_KINDS,
  chargeApplies,
  chargeKindLabel,
  chargeLineLabel,
  chargeLocked,
  chargeSettledStatusPatch,
  chargeStatusOf,
  hasLiveQuote,
  isAbandonedStatus,
  refinementChargePaid,
  SUPPLEMENTAL_CHARGE_ERROR,
  type ChargeRequestFacts,
  type ChargeStatus,
  type FeeFacts,
} from './supplemental-charge.rules';

const approvedChargeable = (
  chargeHt: ChargeRequestFacts['chargeHt'] = new Prisma.Decimal('120'),
): ChargeRequestFacts => ({
  reviewStatus: SupplementalReviewStatus.approved,
  coverageStatus: SupplementalCoverageStatus.chargeable,
  chargeHt,
});

const NO_FEE: FeeFacts = { paid: false, awaiting: false, refused: false };
const child = (
  status: OrderStatus = OrderStatus.under_review,
  orderType: OrderType = OrderType.replacement,
) => ({ orderType, status });

describe('error codes and constants', () => {
  it('one const for the five codes', () => {
    expect(SUPPLEMENTAL_CHARGE_ERROR).toEqual({
      REQUIRED: 'SUPPLEMENTAL_CHARGE_REQUIRED',
      NOT_ALLOWED: 'SUPPLEMENTAL_CHARGE_NOT_ALLOWED',
      NOT_SET: 'SUPPLEMENTAL_CHARGE_NOT_SET',
      LOCKED: 'SUPPLEMENTAL_CHARGE_LOCKED',
      QUOTE_EXISTS: 'SUPPLEMENTAL_CHARGE_QUOTE_EXISTS',
    });
    expect(CHARGE_PAID_REASON).toBe('supplemental_charge_paid');
  });

  it('warranty is never chargeable, nor is an initial case', () => {
    expect([...CHARGEABLE_KINDS].sort()).toEqual(
      [
        OrderType.additional_aligners,
        OrderType.replacement,
        OrderType.transfer_template,
      ].sort(),
    );
  });
});

describe('chargeApplies', () => {
  it.each(CHARGEABLE_KINDS)(
    'an approved chargeable %s carries a charge',
    (kind) => {
      expect(chargeApplies(kind, approvedChargeable())).toBe(true);
      // Its price may still be missing.
      expect(chargeApplies(kind, approvedChargeable(null))).toBe(true);
    },
  );

  it.each([
    ['an initial case', OrderType.initial, approvedChargeable()],
    ['a warranty claim', OrderType.warranty, approvedChargeable()],
    ['no request', OrderType.replacement, null],
    [
      'a pending request',
      OrderType.replacement,
      {
        ...approvedChargeable(),
        reviewStatus: SupplementalReviewStatus.pending,
      },
    ],
    [
      'a rejected request',
      OrderType.replacement,
      {
        ...approvedChargeable(),
        reviewStatus: SupplementalReviewStatus.rejected,
      },
    ],
    [
      'an included approval',
      OrderType.additional_aligners,
      {
        ...approvedChargeable(null),
        coverageStatus: SupplementalCoverageStatus.included,
      },
    ],
  ])('%s carries none', (_label, kind, req) => {
    expect(chargeApplies(kind, req)).toBe(false);
  });
});

describe('hasLiveQuote and isAbandonedStatus', () => {
  it.each([
    [QuotationStatus.draft, null, true],
    [QuotationStatus.sent, null, true],
    [QuotationStatus.approved, null, true],
    [QuotationStatus.canceled, null, false],
    [QuotationStatus.rejected, null, false],
    [QuotationStatus.sent, new Date(), false],
  ])('quote %s, deletedAt %p -> live %p', (status, deletedAt, live) => {
    expect(hasLiveQuote({ status, deletedAt })).toBe(live);
  });

  it('no quote is no live quote', () => {
    expect(hasLiveQuote(null)).toBe(false);
    expect(hasLiveQuote(undefined)).toBe(false);
  });

  it('canceled, cancelled and rejected are abandoned; finished is not', () => {
    const abandoned = Object.values(OrderStatus).filter(isAbandonedStatus);
    expect(abandoned.sort()).toEqual(
      [
        OrderStatus.canceled,
        OrderStatus.cancelled,
        OrderStatus.rejected,
      ].sort(),
    );
  });
});

describe('chargeStatusOf (first match wins)', () => {
  type Row = [
    string,
    { orderType: OrderType; status: OrderStatus },
    FeeFacts,
    ChargeRequestFacts | null,
    boolean,
    ChargeStatus | null,
  ];
  const rows: Row[] = [
    [
      'an initial case',
      { orderType: OrderType.initial, status: OrderStatus.paid },
      { ...NO_FEE, paid: true },
      null,
      false,
      null,
    ],
    [
      'a child not approved',
      child(),
      NO_FEE,
      {
        ...approvedChargeable(),
        reviewStatus: SupplementalReviewStatus.pending,
      },
      false,
      null,
    ],
    [
      'an included child',
      child(),
      NO_FEE,
      {
        ...approvedChargeable(),
        coverageStatus: SupplementalCoverageStatus.included,
      },
      false,
      null,
    ],
    [
      'paid',
      child(),
      { paid: true, awaiting: false, refused: false },
      approvedChargeable(),
      false,
      'paid',
    ],
    [
      'paid wins over abandoned and quoted',
      child(OrderStatus.canceled),
      { ...NO_FEE, paid: true },
      approvedChargeable(),
      true,
      'paid',
    ],
    [
      'awaiting',
      child(),
      { ...NO_FEE, awaiting: true },
      approvedChargeable(),
      false,
      'awaiting',
    ],
    [
      'awaiting wins over abandoned',
      child(OrderStatus.rejected),
      { ...NO_FEE, awaiting: true },
      approvedChargeable(),
      false,
      'awaiting',
    ],
    [
      'abandoned unpaid (canceled)',
      child(OrderStatus.canceled),
      NO_FEE,
      approvedChargeable(),
      false,
      null,
    ],
    [
      'abandoned unpaid (cancelled)',
      child(OrderStatus.cancelled),
      NO_FEE,
      approvedChargeable(),
      true,
      null,
    ],
    [
      'abandoned refused',
      child(OrderStatus.rejected),
      { ...NO_FEE, refused: true },
      approvedChargeable(),
      false,
      null,
    ],
    ['quoted', child(), NO_FEE, approvedChargeable(), true, 'quoted'],
    [
      'quoted wins over a missing price',
      child(),
      NO_FEE,
      approvedChargeable(null),
      true,
      'quoted',
    ],
    [
      'needs_amount',
      child(),
      NO_FEE,
      approvedChargeable(null),
      false,
      'needs_amount',
    ],
    [
      'needs_amount wins over refused',
      child(),
      { ...NO_FEE, refused: true },
      approvedChargeable(null),
      false,
      'needs_amount',
    ],
    [
      'refused',
      child(),
      { ...NO_FEE, refused: true },
      approvedChargeable(),
      false,
      'refused',
    ],
    ['payable', child(), NO_FEE, approvedChargeable(), false, 'payable'],
    [
      'payable when finished',
      child(OrderStatus.finished),
      NO_FEE,
      approvedChargeable(),
      false,
      'payable',
    ],
  ];

  it.each(rows)('%s', (_label, order, fee, req, liveQuote, expected) => {
    expect(chargeStatusOf(order, fee, req, liveQuote)).toBe(expected);
  });
});

describe('chargeLocked', () => {
  it.each<[ChargeStatus | null, boolean, boolean]>([
    ['paid', false, true],
    ['awaiting', false, true],
    ['payable', true, true],
    ['payable', false, false],
    ['refused', false, false],
    ['needs_amount', false, false],
    ['quoted', false, false],
    [null, false, false],
    [null, true, true],
  ])('status %p, card in flight %p -> %p', (status, card, locked) => {
    expect(chargeLocked(status, card)).toBe(locked);
  });
});

describe('chargeSettledStatusPatch (production waits for the payment)', () => {
  const quotePhase = [
    OrderStatus.quotation_sent,
    OrderStatus.payment_plan_selected,
    OrderStatus.payment_pending,
    OrderStatus.payment_review,
    OrderStatus.paid,
  ];

  it.each([OrderType.replacement, OrderType.transfer_template])(
    '%s: under_review, treatment_approved and the quote phase -> fabrication',
    (orderType) => {
      for (const status of [
        OrderStatus.under_review,
        OrderStatus.treatment_approved,
        ...quotePhase,
      ]) {
        expect(chargeSettledStatusPatch({ orderType, status })).toEqual({
          status: OrderStatus.fabrication,
        });
      }
    },
  );

  it('additional_aligners: treatment_approved and the quote phase -> fabrication', () => {
    for (const status of [OrderStatus.treatment_approved, ...quotePhase]) {
      expect(
        chargeSettledStatusPatch({
          orderType: OrderType.additional_aligners,
          status,
        }),
      ).toEqual({ status: OrderStatus.fabrication });
    }
  });

  it('additional_aligners before the plan approval: no move (the plan hook does it)', () => {
    for (const status of [
      OrderStatus.under_review,
      OrderStatus.treatment_planning,
      OrderStatus.treatment_plan_ready,
      OrderStatus.revision_requested,
    ]) {
      expect(
        chargeSettledStatusPatch({
          orderType: OrderType.additional_aligners,
          status,
        }),
      ).toEqual({});
    }
  });

  it.each([
    [OrderType.replacement, OrderStatus.fabrication],
    [OrderType.replacement, OrderStatus.shipped],
    [OrderType.replacement, OrderStatus.canceled],
    [OrderType.replacement, OrderStatus.submitted],
    [OrderType.transfer_template, OrderStatus.finished],
    [OrderType.additional_aligners, OrderStatus.ready_to_ship],
    [OrderType.initial, OrderStatus.treatment_approved],
    [OrderType.initial, OrderStatus.under_review],
    [OrderType.warranty, OrderStatus.under_review],
  ])('%s in %s: no move', (orderType, status) => {
    expect(chargeSettledStatusPatch({ orderType, status })).toEqual({});
  });
});

describe('refinementChargePaid (plan approval hook)', () => {
  const paidAt = new Date('2026-12-07T10:00:00Z');
  const chargeable = { coverageStatus: SupplementalCoverageStatus.chargeable };

  it('a paid chargeable refinement goes to fabrication', () => {
    expect(
      refinementChargePaid({
        orderType: OrderType.additional_aligners,
        treatmentFeePaidAt: paidAt,
        supplementalRequest: chargeable,
      }),
    ).toBe(true);
  });

  it.each([
    ['unpaid', OrderType.additional_aligners, null, chargeable],
    [
      'included',
      OrderType.additional_aligners,
      paidAt,
      { coverageStatus: SupplementalCoverageStatus.included },
    ],
    ['no request', OrderType.additional_aligners, paidAt, null],
    ['an initial case', OrderType.initial, paidAt, null],
    ['a replacement', OrderType.replacement, paidAt, chargeable],
  ])('%s: stays treatment_approved', (_label, orderType, at, req) => {
    expect(
      refinementChargePaid({
        orderType,
        treatmentFeePaidAt: at,
        supplementalRequest: req,
      }),
    ).toBe(false);
  });
});

describe('labels', () => {
  it.each([
    [OrderType.additional_aligners, 'fr', 'Finition supplémentaire — ORD-1'],
    [OrderType.replacement, 'fr', "Remplacement d'aligneurs — ORD-1"],
    [OrderType.transfer_template, 'fr', 'Gouttière de transfert — ORD-1'],
    [OrderType.additional_aligners, 'en', 'Extra refinement — ORD-1'],
    [OrderType.replacement, 'en', 'Replacement aligners — ORD-1'],
    [OrderType.transfer_template, 'en', 'Transfer template — ORD-1'],
  ] as const)('%s (%s): %s', (orderType, lang, label) => {
    expect(chargeLineLabel(orderType, 'ORD-1', lang)).toBe(label);
    expect(chargeKindLabel(orderType, lang)).toBe(
      label.replace(' — ORD-1', ''),
    );
  });

  it('every kind has a label in both languages', () => {
    for (const orderType of Object.values(OrderType)) {
      expect(chargeKindLabel(orderType, 'fr')).toBeTruthy();
      expect(chargeKindLabel(orderType, 'en')).toBeTruthy();
    }
  });
});
