import {
  OrderStatus,
  OrderType,
  PaymentRecordStatus,
  QuotationPaymentStatus,
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
} from '@prisma/client';
import { openChildrenOf } from '../order-kind';
import { SUPPLEMENTAL_ERROR } from './supplemental.constants';
import type {
  CorrectionClaim,
  SupplementalTx,
} from './supplemental-order.repository';
import {
  planChildOverride,
  type OverriddenChild,
} from './supplemental-override';

const NOW = new Date('2026-11-12T09:30:00.000Z');
const SUBMITTED = new Date('2026-11-02T08:00:00.000Z');

/** A refinement approved as included, correction #1, then cancelled. */
const cancelledCorrection: OverriddenChild = {
  id: 'child-1',
  status: OrderStatus.canceled,
  orderType: OrderType.additional_aligners,
  parentOrderId: 'case-1',
};

const includedClaim: CorrectionClaim = {
  id: 'request-1',
  reviewStatus: SupplementalReviewStatus.approved,
  coverageStatus: SupplementalCoverageStatus.included,
  correctionNumber: 1,
  submittedAt: SUBMITTED,
};

const pack = (includedCorrections: number | null, unlimited = false) => ({
  paymentStatus: QuotationPaymentStatus.paid,
  treatmentValidityMonths: 12,
  includedCorrections,
  isUnlimitedCorrections: unlimited,
});

/** The child's fee columns as lockFee reads them (nothing paid). */
const unpaidFee = (over: Record<string, unknown> = {}) => ({
  orderType: OrderType.replacement,
  status: OrderStatus.under_review,
  treatmentFeePaidAt: null,
  treatmentFeePaymentStatus: null,
  treatmentFeeRejectedAt: null,
  supplementalRequest: {
    id: 'request-1',
    reviewStatus: SupplementalReviewStatus.approved,
    coverageStatus: SupplementalCoverageStatus.chargeable,
    chargeHt: 120,
  },
  quotation: null,
  ...over,
});

interface WorldOptions {
  claim?: CorrectionClaim | null;
  quotation?: ReturnType<typeof pack> | null;
  consumed?: number;
  liveNumbers?: number[];
  openSibling?: boolean;
  /** What lockFee reads on the child. */
  fee?: Record<string, unknown>;
  cardInFlight?: boolean;
}

function world({
  claim = includedClaim,
  quotation = pack(1),
  consumed = 0,
  liveNumbers = [],
  openSibling = false,
  fee = unpaidFee(),
  cardInFlight = false,
}: WorldOptions = {}) {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    dentalOrder: {
      findFirst: jest
        .fn()
        .mockResolvedValue(openSibling ? { id: 'child-2' } : null),
      // lockFee reads the fee columns; loadPackAllowance the case's quote.
      findUnique: jest.fn((args: { select: Record<string, unknown> }) =>
        Promise.resolve(args.select.treatmentFeePaidAt ? fee : { quotation }),
      ),
    },
    payment: {
      findFirst: jest
        .fn()
        .mockResolvedValue(cardInFlight ? { id: 'pay-1' } : null),
    },
    supplementalOrderRequest: {
      findUnique: jest.fn().mockResolvedValue(claim),
      count: jest.fn().mockResolvedValue(consumed),
      findMany: jest
        .fn()
        .mockResolvedValue(
          liveNumbers.map((correctionNumber) => ({ correctionNumber })),
        ),
    },
  };
  const plan = (child: OverriddenChild, to: OrderStatus) =>
    planChildOverride(tx as unknown as SupplementalTx, child, to, NOW);
  return { tx, plan };
}

const lockedIds = (tx: ReturnType<typeof world>['tx']) =>
  (tx.$queryRaw.mock.calls as unknown[][]).map((call) => call[1]);

describe('planChildOverride — a given-back correction taken back', () => {
  it('keeps its number when the pack still has a correction and nobody took it', async () => {
    const { tx, plan } = world({ quotation: pack(2), consumed: 1 });

    await expect(
      plan(cancelledCorrection, OrderStatus.fabrication),
    ).resolves.toEqual({ conflict: null, requestPatch: null });
    expect(lockedIds(tx)).toEqual(['case-1', 'child-1']);
    // The child itself is left out of the count it is checked against.
    expect(tx.supplementalOrderRequest.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        order: expect.objectContaining({
          parentOrderId: 'case-1',
          id: { not: 'child-1' },
        }) as unknown,
      }) as unknown,
    });
  });

  it('gets a fresh number above the live ones when its own was handed out again', async () => {
    const { plan } = world({
      quotation: pack(2),
      consumed: 1,
      liveNumbers: [1],
    });

    await expect(
      plan(cancelledCorrection, OrderStatus.fabrication),
    ).resolves.toEqual({
      conflict: null,
      requestPatch: { correctionNumber: 2 },
    });
  });

  it.each([OrderStatus.fabrication, OrderStatus.finished])(
    '→ %s refuses (409) once the pack is used up',
    async (to) => {
      const { plan } = world({ quotation: pack(1), consumed: 1 });

      const result = await plan(cancelledCorrection, to);

      expect(result.conflict).toMatchObject({
        statusCode: 409,
        errorCode: SUPPLEMENTAL_ERROR.ALLOWANCE_EXHAUSTED,
      });
    },
  );

  it('never runs out on an unlimited pack', async () => {
    const { plan } = world({ quotation: pack(null, true), consumed: 9 });

    expect(
      (await plan(cancelledCorrection, OrderStatus.fabrication)).conflict,
    ).toBeNull();
  });

  it('→ submitted is a new review, not a take-back: pending, no allowance read', async () => {
    const { tx, plan } = world({ quotation: pack(1), consumed: 1 });

    const result = await plan(cancelledCorrection, OrderStatus.submitted);

    expect(result).toMatchObject({
      conflict: null,
      requestPatch: {
        reviewStatus: SupplementalReviewStatus.pending,
        submittedAt: SUBMITTED,
        correctionNumber: null,
      },
    });
    expect(tx.supplementalOrderRequest.count).not.toHaveBeenCalled();
  });

  it('leaves a chargeable approval alone: no correction to take back', async () => {
    const { tx, plan } = world({
      claim: {
        ...includedClaim,
        coverageStatus: SupplementalCoverageStatus.chargeable,
        correctionNumber: null,
      },
      consumed: 1,
    });

    await expect(
      plan(cancelledCorrection, OrderStatus.fabrication),
    ).resolves.toEqual({ conflict: null, requestPatch: null });
    expect(tx.supplementalOrderRequest.count).not.toHaveBeenCalled();
  });
});

describe('planChildOverride — one open request per kind', () => {
  it('refuses (409) to reopen a closed child while a sibling of its kind is open', async () => {
    const { tx, plan } = world({ openSibling: true });

    const result = await plan(
      { ...cancelledCorrection, orderType: OrderType.replacement },
      OrderStatus.submitted,
    );

    expect(result.conflict).toMatchObject({
      statusCode: 409,
      errorCode: SUPPLEMENTAL_ERROR.ACTIVE_REQUEST_EXISTS,
    });
    expect(lockedIds(tx)).toEqual(['case-1', 'child-1']);
    expect(tx.dentalOrder.findFirst).toHaveBeenCalledWith({
      where: {
        ...openChildrenOf('case-1'),
        orderType: OrderType.replacement,
        id: { not: 'child-1' },
      },
      select: { id: true },
    });
  });

  it('moves an open child without locking the case: only its review state follows', async () => {
    const { tx, plan } = world();

    await expect(
      plan(
        { ...cancelledCorrection, status: OrderStatus.under_review },
        OrderStatus.rejected,
      ),
    ).resolves.toEqual({
      conflict: null,
      requestPatch: {
        reviewStatus: SupplementalReviewStatus.rejected,
        chargeHt: null,
        chargeNote: null,
        chargeSetAt: null,
        chargeSetById: null,
        chargeSetByName: null,
      },
    });
    // Only the child row (its fee columns), never the case.
    expect(lockedIds(tx)).toEqual(['child-1']);
    expect(tx.dentalOrder.findFirst).not.toHaveBeenCalled();
  });

  it('writes nothing for a child without a request row', async () => {
    const { plan } = world({ claim: null });

    await expect(
      plan(cancelledCorrection, OrderStatus.fabrication),
    ).resolves.toEqual({ conflict: null, requestPatch: null });
  });
});

describe('planChildOverride — a frozen charge (I3)', () => {
  /** An approved chargeable replacement, in fabrication after payment. */
  const paidReplacement: OverriddenChild = {
    id: 'child-1',
    status: OrderStatus.fabrication,
    orderType: OrderType.replacement,
    parentOrderId: 'case-1',
  };
  const chargeableClaim: CorrectionClaim = {
    ...includedClaim,
    coverageStatus: SupplementalCoverageStatus.chargeable,
    correctionNumber: null,
  };
  const paid = unpaidFee({
    status: OrderStatus.fabrication,
    treatmentFeePaidAt: NOW,
    treatmentFeePaymentStatus: PaymentRecordStatus.success,
  });
  const awaiting = unpaidFee({
    treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
  });
  const refused = unpaidFee({
    treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
    treatmentFeeRejectedAt: NOW,
  });
  const resets = [
    OrderStatus.draft,
    OrderStatus.submitted,
    OrderStatus.rejected,
  ];

  it.each(
    resets.flatMap((to) => [
      ['paid', paid, false, to] as const,
      ['awaiting', awaiting, false, to] as const,
      ['with a card in flight', unpaidFee(), true, to] as const,
    ]),
  )(
    'a charge %s refuses → %s (409 LOCKED), under the child lock',
    async (_label, fee, cardInFlight, to) => {
      const { tx, plan } = world({ claim: chargeableClaim, fee, cardInFlight });

      const result = await plan(paidReplacement, to);

      expect(result.conflict).toMatchObject({
        statusCode: 409,
        errorCode: SUPPLEMENTAL_ERROR.CHARGE_LOCKED,
      });
      expect(lockedIds(tx)).toEqual(['child-1']);
      expect(tx.supplementalOrderRequest.findUnique).not.toHaveBeenCalled();
    },
  );

  it('keeps a paid charge locked even when its request no longer reads approved', async () => {
    const { plan } = world({
      claim: chargeableClaim,
      fee: {
        ...paid,
        supplementalRequest: {
          id: 'request-1',
          reviewStatus: SupplementalReviewStatus.pending,
          coverageStatus: SupplementalCoverageStatus.chargeable,
          chargeHt: null,
        },
      },
    });

    expect(
      (await plan(paidReplacement, OrderStatus.draft)).conflict,
    ).toMatchObject({ errorCode: SUPPLEMENTAL_ERROR.CHARGE_LOCKED });
  });

  it.each([
    OrderStatus.fabrication,
    OrderStatus.canceled,
    OrderStatus.ready_to_ship,
    OrderStatus.shipped,
  ])('a paid charge still moves → %s', async (to) => {
    const { plan } = world({ claim: chargeableClaim, fee: paid });

    expect(
      (await plan({ ...paidReplacement, status: OrderStatus.paid }, to))
        .conflict,
    ).toBeNull();
  });

  it.each(resets)(
    'an unpaid or refused charge may go back → %s: its price is cleared',
    async (to) => {
      for (const fee of [unpaidFee(), refused]) {
        const { plan } = world({ claim: chargeableClaim, fee });

        const result = await plan(
          { ...paidReplacement, status: OrderStatus.under_review },
          to,
        );

        expect(result).toMatchObject({
          conflict: null,
          requestPatch: { chargeHt: null, chargeSetAt: null },
        });
      }
    },
  );
});
