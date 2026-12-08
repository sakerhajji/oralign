import {
  OrderStatus,
  OrderType,
  Prisma,
  QuotationStatus,
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
} from '@prisma/client';
import { NotificationEvents } from '../../notifications/events/notification-events';
import { PAYMENT_ATTEMPT_IN_PROGRESS } from '../../payments/services/payment-rules';
import { SUPPLEMENTAL_ERROR } from './supplemental.constants';
import {
  admin,
  argOf,
  auditRows,
  AWAITING_CHARGE,
  chargedRequest,
  childRow,
  designer,
  doctor,
  fakeDb,
  makeServices,
  NOW,
  PAID_CHARGE,
  PARENT_ID,
  REFUSED_CHARGE,
  type FakeDb,
} from './fake-db.helper-spec';

/** An approved chargeable replacement priced `ht` HT (null: not yet). */
function priced(
  ht: number | null = 120,
  order: Record<string, unknown> = {},
  request: Record<string, unknown> = {},
): FakeDb {
  return fakeDb({
    children: [
      childRow(
        {
          orderCode: 'CASE-001-REP-01',
          orderType: OrderType.replacement,
          status: OrderStatus.under_review,
          ...order,
        },
        chargedRequest(ht, request),
      ),
    ],
  });
}

describe('SupplementalChargeService.setCharge', () => {
  it.each([doctor, designer])(
    'is for admins only (%j -> 403)',
    async (caller) => {
      const db = priced();
      const { charges } = makeServices(db);
      await expect(
        charges.setCharge('child-1', { chargeHt: 150 }, caller),
      ).rejects.toMatchObject({
        statusCode: 403,
        errorCode: SUPPLEMENTAL_ERROR.FORBIDDEN,
      });
      expect(db.prisma.$transaction).not.toHaveBeenCalled();
    },
  );

  it('changes the price under the family then fee locks, audits it, and announces it after the commit', async () => {
    const db = priced(120);
    const { charges, emit } = makeServices(db);

    const view = await charges.setCharge(
      'child-1',
      { chargeHt: 150, chargeNote: 'Trois gouttières' },
      admin,
    );

    const lockedIds = (db.tx.$queryRaw.mock.calls as unknown[][]).map(
      (call) => call[1],
    );
    expect(lockedIds).toEqual([PARENT_ID, 'child-1', 'child-1']);
    expect(db.tx.supplementalOrderRequest.update).toHaveBeenCalledWith({
      where: { id: 'request-1' },
      data: {
        chargeHt: new Prisma.Decimal(150),
        chargeNote: 'Trois gouttières',
        chargeSetAt: NOW,
        chargeSetById: admin.userId,
        chargeSetByName: 'Actor',
      },
    });
    expect(auditRows(db)).toEqual([
      expect.objectContaining({
        orderId: 'child-1',
        action: 'supplemental_charge_set',
        actorId: admin.userId,
        changes: {
          chargeHt: { from: 120, to: 150 },
          chargeNote: { from: null, to: 'Trois gouttières' },
        },
        metadata: {
          requestType: OrderType.replacement,
          chargeHt: 150,
          previousChargeHt: 120,
          chargeNote: 'Trois gouttières',
          tvaRate: 19,
          chargeTtc: 178.5,
        },
      }),
    ]);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith(
      NotificationEvents.SupplementalChargeSet,
      {
        orderId: 'child-1',
        orderCode: 'CASE-001-REP-01',
        parentOrderId: PARENT_ID,
        requestType: OrderType.replacement,
        doctorId: doctor.userId,
        doctorName: 'Dr Amine',
        patientName: 'Sarah Morgan',
        chargeHt: '150.000',
        chargeTtc: '178.500',
        tvaRate: 19,
        currency: 'TND',
        previousChargeHt: '120.000',
      },
    );
    // The bell leaves after the audit row, i.e. once the transaction ran.
    expect(emit.mock.invocationCallOrder[0]).toBeGreaterThan(
      db.tx.orderAuditLog.createMany.mock.invocationCallOrder[0],
    );
    expect(view.order.id).toBe('child-1');
  });

  it('prices a request approved before prices existed (needs_amount): no previous price', async () => {
    const db = priced(null);
    const { charges, emit } = makeServices(db);
    await charges.setCharge('child-1', { chargeHt: 99.999 }, admin);
    expect(auditRows(db)[0]).toMatchObject({
      changes: { chargeHt: { from: null, to: 99.999 } },
      metadata: { previousChargeHt: null, chargeHt: 99.999, chargeNote: null },
    });
    expect(auditRows(db)[0].changes).not.toHaveProperty('chargeNote');
    expect(emit).toHaveBeenCalledWith(
      NotificationEvents.SupplementalChargeSet,
      expect.objectContaining({ previousChargeHt: null, chargeHt: '99.999' }),
    );
  });

  it('taxes at the live company rate (7 %)', async () => {
    const db = priced(120);
    db.state.settings = {
      defaultTvaRate: new Prisma.Decimal(7),
      defaultCurrency: 'TND',
    };
    const { charges, emit } = makeServices(db);
    await charges.setCharge('child-1', { chargeHt: 200 }, admin);
    expect(auditRows(db)[0]).toMatchObject({
      metadata: { tvaRate: 7, chargeTtc: 214 },
    });
    expect(emit).toHaveBeenCalledWith(
      NotificationEvents.SupplementalChargeSet,
      expect.objectContaining({ chargeTtc: '214.000', tvaRate: 7 }),
    );
  });

  it('changes nothing for the same price and note: no write, no audit, no bell', async () => {
    const db = priced(120, {}, { chargeNote: 'Deux gouttières' });
    const { charges, emit } = makeServices(db);
    await charges.setCharge(
      'child-1',
      { chargeHt: 120, chargeNote: 'Deux gouttières' },
      admin,
    );
    expect(db.tx.supplementalOrderRequest.update).not.toHaveBeenCalled();
    expect(db.tx.orderAuditLog.createMany).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it('re-prices a charge whose transfer was refused (a refusal does not lock)', async () => {
    const db = priced(120, REFUSED_CHARGE);
    const { charges, emit } = makeServices(db);
    await charges.setCharge('child-1', { chargeHt: 110 }, admin);
    expect(argOf(db.tx.supplementalOrderRequest.update)).toMatchObject({
      data: { chargeHt: new Prisma.Decimal(110) },
    });
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it.each<[string, () => FakeDb]>([
    [
      'an included refinement',
      () =>
        priced(
          null,
          { orderType: OrderType.additional_aligners },
          { coverageStatus: SupplementalCoverageStatus.included },
        ),
    ],
    [
      'a request still pending review',
      () =>
        priced(
          null,
          { status: OrderStatus.submitted },
          { reviewStatus: SupplementalReviewStatus.pending },
        ),
    ],
    [
      'a rejected request',
      () =>
        priced(
          null,
          { status: OrderStatus.rejected },
          { reviewStatus: SupplementalReviewStatus.rejected },
        ),
    ],
    ['a canceled child', () => priced(120, { status: OrderStatus.canceled })],
    [
      'a warranty claim',
      () =>
        priced(
          null,
          { orderType: OrderType.warranty },
          { coverageStatus: SupplementalCoverageStatus.warranty_approved },
        ),
    ],
  ])('refuses %s (409 NOT_ALLOWED), nothing written', async (_label, make) => {
    const db = make();
    const { charges, emit } = makeServices(db);
    await expect(
      charges.setCharge('child-1', { chargeHt: 150 }, admin),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: SUPPLEMENTAL_ERROR.CHARGE_NOT_ALLOWED,
    });
    expect(db.tx.supplementalOrderRequest.update).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it.each([
    ['paid', PAID_CHARGE],
    ['awaiting the admin', AWAITING_CHARGE],
  ])(
    'refuses once the charge is %s (409 LOCKED), nothing written',
    async (_label, fee) => {
      const db = priced(120, fee);
      const { charges, emit } = makeServices(db);
      await expect(
        charges.setCharge('child-1', { chargeHt: 150 }, admin),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: SUPPLEMENTAL_ERROR.CHARGE_LOCKED,
      });
      expect(db.tx.supplementalOrderRequest.update).not.toHaveBeenCalled();
      expect(db.tx.orderAuditLog.createMany).not.toHaveBeenCalled();
      expect(emit).not.toHaveBeenCalled();
    },
  );

  it('refuses while a card attempt on the charge is in flight (409)', async () => {
    const db = priced(120);
    db.state.cardInFlight = true;
    const { charges, emit } = makeServices(db);
    await expect(
      charges.setCharge('child-1', { chargeHt: 150 }, admin),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: PAYMENT_ATTEMPT_IN_PROGRESS,
    });
    expect(db.tx.supplementalOrderRequest.update).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it('refuses while a live quote bills the child (409 QUOTE_EXISTS)', async () => {
    const db = priced(120, {
      quotation: { status: QuotationStatus.approved, deletedAt: null },
    });
    const { charges } = makeServices(db);
    await expect(
      charges.setCharge('child-1', { chargeHt: 150 }, admin),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: SUPPLEMENTAL_ERROR.CHARGE_QUOTE_EXISTS,
    });
    expect(db.tx.supplementalOrderRequest.update).not.toHaveBeenCalled();
  });

  it('prices a child whose old quote was cancelled', async () => {
    const db = priced(120, {
      quotation: { status: QuotationStatus.canceled, deletedAt: null },
    });
    const { charges } = makeServices(db);
    await charges.setCharge('child-1', { chargeHt: 150 }, admin);
    expect(db.tx.supplementalOrderRequest.update).toHaveBeenCalledTimes(1);
  });

  it('announces nothing when the transaction fails', async () => {
    const db = priced(120);
    db.tx.orderAuditLog.createMany.mockRejectedValueOnce(new Error('db down'));
    const { charges, emit } = makeServices(db);
    await expect(
      charges.setCharge('child-1', { chargeHt: 150 }, admin),
    ).rejects.toThrow('db down');
    expect(emit).not.toHaveBeenCalled();
  });
});
