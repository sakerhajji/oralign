import {
  OrderStatus,
  OrderType,
  Prisma,
  QuotationStatus,
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
  ToothInstructionType,
} from '@prisma/client';
import {
  assertInitialOrder,
  assertOrderChargeApplies,
  isPlannerToothScope,
  openChildrenOf,
  ORDER_KIND_ERROR,
  type OrderChargeGuardSubject,
} from './order-kind';
import { SUPPLEMENTAL_CHARGE_ERROR } from './supplemental/supplemental-charge.rules';

/** The error a guard throws, or undefined when it lets the call through. */
function thrownBy(guard: () => void): unknown {
  try {
    guard();
    return undefined;
  } catch (error) {
    return error;
  }
}

const CHILD_TYPES = [
  OrderType.additional_aligners,
  OrderType.replacement,
  OrderType.transfer_template,
  OrderType.warranty,
];

describe('order kind guards', () => {
  it('let an initial case through', () => {
    const initial = { orderType: OrderType.initial };
    expect(thrownBy(() => assertInitialOrder(initial))).toBeUndefined();
  });

  it.each(CHILD_TYPES)(
    'send a %s request to its dedicated flow (409)',
    (orderType) => {
      expect(thrownBy(() => assertInitialOrder({ orderType }))).toMatchObject({
        statusCode: 409,
        errorCode: ORDER_KIND_ERROR.DEDICATED_FLOW,
      });
    },
  );
});

describe('assertOrderChargeApplies (the fee rails, D5)', () => {
  const request = (
    over: Partial<{
      reviewStatus: SupplementalReviewStatus;
      coverageStatus: SupplementalCoverageStatus;
      chargeHt: Prisma.Decimal | null;
    }> = {},
  ) => ({
    reviewStatus: SupplementalReviewStatus.approved,
    coverageStatus: SupplementalCoverageStatus.chargeable,
    chargeHt: new Prisma.Decimal('120'),
    ...over,
  });
  const ok: OrderChargeGuardSubject = {
    orderType: OrderType.replacement,
    status: OrderStatus.under_review,
    supplementalRequest: request(),
    quotation: null,
  };

  type Case = [string, OrderChargeGuardSubject, unknown, unknown];
  const notCharged = {
    statusCode: 400,
    errorCode: ORDER_KIND_ERROR.TREATMENT_FEE_INITIAL_ONLY,
  };
  const cases: Case[] = [
    [
      'an initial case (even without relations)',
      { orderType: OrderType.initial, status: OrderStatus.submitted },
      undefined,
      undefined,
    ],
    [
      'an initial case with a live quote',
      {
        orderType: OrderType.initial,
        status: OrderStatus.quotation_sent,
        quotation: { status: QuotationStatus.sent, deletedAt: null },
      },
      undefined,
      undefined,
    ],
    [
      'a child not chargeable (included)',
      {
        ...ok,
        supplementalRequest: request({
          coverageStatus: SupplementalCoverageStatus.included,
          chargeHt: null,
        }),
      },
      notCharged,
      notCharged,
    ],
    [
      'a child not approved',
      {
        ...ok,
        supplementalRequest: request({
          reviewStatus: SupplementalReviewStatus.pending,
        }),
      },
      notCharged,
      notCharged,
    ],
    [
      'a child without its request loaded',
      {
        orderType: OrderType.transfer_template,
        status: OrderStatus.under_review,
      },
      notCharged,
      notCharged,
    ],
    [
      'a warranty claim',
      { ...ok, orderType: OrderType.warranty },
      notCharged,
      notCharged,
    ],
    [
      'an abandoned child',
      { ...ok, status: OrderStatus.canceled },
      undefined,
      { statusCode: 409, errorCode: SUPPLEMENTAL_CHARGE_ERROR.NOT_ALLOWED },
    ],
    [
      'an abandoned child with a live quote and no price (abandoned first)',
      {
        ...ok,
        status: OrderStatus.rejected,
        supplementalRequest: request({ chargeHt: null }),
        quotation: { status: QuotationStatus.sent, deletedAt: null },
      },
      undefined,
      { statusCode: 409, errorCode: SUPPLEMENTAL_CHARGE_ERROR.NOT_ALLOWED },
    ],
    [
      'a child with a live quote',
      {
        ...ok,
        quotation: { status: QuotationStatus.approved, deletedAt: null },
      },
      undefined,
      { statusCode: 409, errorCode: SUPPLEMENTAL_CHARGE_ERROR.QUOTE_EXISTS },
    ],
    [
      'a child with a live quote and no price (quote first)',
      {
        ...ok,
        supplementalRequest: request({ chargeHt: null }),
        quotation: { status: QuotationStatus.draft, deletedAt: null },
      },
      undefined,
      { statusCode: 409, errorCode: SUPPLEMENTAL_CHARGE_ERROR.QUOTE_EXISTS },
    ],
    [
      'a child without a price',
      { ...ok, supplementalRequest: request({ chargeHt: null }) },
      undefined,
      { statusCode: 409, errorCode: SUPPLEMENTAL_CHARGE_ERROR.NOT_SET },
    ],
    [
      'a child whose quote was canceled',
      {
        ...ok,
        status: OrderStatus.treatment_approved,
        quotation: { status: QuotationStatus.canceled, deletedAt: null },
      },
      undefined,
      undefined,
    ],
    ['a priced chargeable child', ok, undefined, undefined],
  ];

  it.each(cases)('%s', (_label, order, settle, pay) => {
    const atSettle = thrownBy(() => assertOrderChargeApplies(order, 'settle'));
    const atPay = thrownBy(() => assertOrderChargeApplies(order, 'pay'));
    if (settle === undefined) expect(atSettle).toBeUndefined();
    else expect(atSettle).toMatchObject(settle as object);
    if (pay === undefined) expect(atPay).toBeUndefined();
    else expect(atPay).toMatchObject(pay as object);
  });
});

describe('isPlannerToothScope', () => {
  it('accepts the plan editor scope: attachments only', () => {
    expect(isPlannerToothScope([ToothInstructionType.attachment])).toBe(true);
  });

  it.each([
    ['no scope (replace everything)', undefined],
    ['an empty scope', []],
    ['a doctor prescription type', [ToothInstructionType.do_not_move]],
    [
      'attachments mixed with a doctor type',
      [ToothInstructionType.attachment, ToothInstructionType.no_ipr],
    ],
  ])('refuses %s', (_label, scope) => {
    expect(isPlannerToothScope(scope)).toBe(false);
  });
});

describe('openChildrenOf', () => {
  it('is the live, not closed children of the case (a draft counts)', () => {
    expect(openChildrenOf('case-1')).toEqual({
      parentOrderId: 'case-1',
      deletedAt: null,
      status: {
        notIn: [
          OrderStatus.finished,
          OrderStatus.canceled,
          OrderStatus.cancelled,
          OrderStatus.rejected,
        ],
      },
    });
  });
});
