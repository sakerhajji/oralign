import {
  OrderStatus,
  OrderType,
  PaymentRecordStatus,
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
  TreatmentPlanStatus,
  UserRole,
} from '@prisma/client';
import type { Cache } from 'cache-manager';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { PrismaService } from '../../prisma/prisma.service';
import type { OrderAccessPolicy } from '../../common/access/order-access.policy';
import type { Caller } from '../../common/access/caller';
import type { TreatmentChatGateway } from '../gateways/treatment-chat.gateway';
import { CHARGE_PAID_REASON } from '../../orders/supplemental/supplemental-charge.rules';

// uuid is ESM-only and the socket gateway pulls in socket.io; neither is
// exercised by the approval.
jest.mock('uuid', () => ({ v4: () => 'uuid-test' }), { virtual: true });
jest.mock('../gateways/treatment-chat.gateway', () => ({
  TreatmentChatGateway: class TreatmentChatGateway {},
}));

import { TreatmentPlanService } from './treatment-plan.service';

const admin: Caller = { userId: 'u-admin', role: UserRole.admin };
const doctor: Caller = { userId: 'u-doc', role: UserRole.dentist };
const PAID_AT = new Date('2026-12-05T10:00:00.000Z');

/** The order's fee columns as lockFee reads them under the row lock. */
const lockedOrder = (over: Record<string, unknown> = {}) => ({
  orderType: OrderType.additional_aligners,
  status: OrderStatus.treatment_planning,
  treatmentFeePaidAt: null as Date | null,
  treatmentFeePaymentStatus: null as PaymentRecordStatus | null,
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

const paid = {
  treatmentFeePaidAt: PAID_AT,
  treatmentFeePaymentStatus: PaymentRecordStatus.success,
};

function makeService(locked: Record<string, unknown>) {
  const order: string[] = [];
  const tx = {
    $queryRaw: jest.fn(() => {
      order.push('lock');
      return Promise.resolve([]);
    }),
    dentalOrder: {
      findUnique: jest.fn().mockResolvedValue(locked),
      update: jest.fn(() => {
        order.push('order.update');
        return Promise.resolve({});
      }),
    },
    treatmentPlan: {
      update: jest.fn(() => {
        order.push('plan.update');
        return Promise.resolve({ id: 'plan-1' });
      }),
    },
    treatmentMessage: {
      create: jest.fn(() => {
        order.push('message.create');
        return Promise.resolve({});
      }),
    },
    orderAuditLog: { create: jest.fn().mockResolvedValue({ id: 'a-1' }) },
    user: { findUnique: jest.fn().mockResolvedValue({ fullName: 'Admin' }) },
  };
  const prisma = {
    treatmentPlan: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'plan-1',
        orderId: 'child-1',
        status: TreatmentPlanStatus.ready,
        deletedAt: null,
        order: { doctorId: doctor.userId, deletedAt: null },
      }),
    },
    // emitPlanEvent's enrichment read (fire-and-forget).
    dentalOrder: { findUnique: jest.fn().mockResolvedValue(null) },
    user: { findUnique: jest.fn().mockResolvedValue({ fullName: 'Admin' }) },
    $transaction: jest.fn((run: (client: typeof tx) => unknown) => run(tx)),
  };
  const service = new TreatmentPlanService(
    prisma as unknown as PrismaService,
    {} as OrderAccessPolicy,
    {} as Cache,
    {
      broadcastPlanChanged: jest.fn(),
      broadcastNewMessage: jest.fn(),
    } as unknown as TreatmentChatGateway,
    { emit: jest.fn() } as unknown as EventEmitter2,
  );
  return { service, tx, order };
}

const statusWritten = (tx: ReturnType<typeof makeService>['tx']) =>
  (
    tx.dentalOrder.update.mock.calls as unknown as [
      { data: { status: OrderStatus } },
    ][]
  )[0][0].data.status;

describe('TreatmentPlanService.approve — a paid refinement (D7)', () => {
  it('takes the order row lock first, before any write', async () => {
    const { service, tx, order } = makeService(lockedOrder(paid));

    await service.approve('plan-1', admin);

    expect(order[0]).toBe('lock');
    expect((tx.$queryRaw.mock.calls as unknown[][])[0][1]).toBe('child-1');
  });

  it.each([admin, doctor])(
    'sends a refinement whose charge is paid straight to fabrication, audited (%j)',
    async (caller) => {
      const { service, tx } = makeService(lockedOrder(paid));

      await service.approve('plan-1', caller);

      expect(statusWritten(tx)).toBe(OrderStatus.fabrication);
      expect(tx.orderAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderId: 'child-1',
          action: 'status_changed',
          actorId: caller.userId,
          changes: {
            status: {
              from: OrderStatus.treatment_planning,
              to: OrderStatus.fabrication,
            },
          },
          metadata: { reason: CHARGE_PAID_REASON },
        }) as unknown,
        select: { id: true },
      });
    },
  );

  it.each([
    ['an unpaid chargeable refinement', lockedOrder()],
    [
      'a refinement whose transfer awaits the admin',
      lockedOrder({
        treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
      }),
    ],
    [
      'an included refinement',
      lockedOrder({
        ...paid,
        supplementalRequest: {
          id: 'request-1',
          reviewStatus: SupplementalReviewStatus.approved,
          coverageStatus: SupplementalCoverageStatus.included,
          chargeHt: null,
        },
      }),
    ],
    [
      'an initial case with its fee paid',
      lockedOrder({
        ...paid,
        orderType: OrderType.initial,
        supplementalRequest: null,
      }),
    ],
  ])('keeps %s at treatment_approved, no audit row', async (_label, row) => {
    const { service, tx } = makeService(row);

    await service.approve('plan-1', admin);

    expect(statusWritten(tx)).toBe(OrderStatus.treatment_approved);
    expect(tx.orderAuditLog.create).not.toHaveBeenCalled();
  });

  it('a paid refinement already in fabrication: stays there, no fabrication -> fabrication audit', async () => {
    const { service, tx } = makeService(
      lockedOrder({
        ...paid,
        parentOrderId: 'parent-1',
        status: OrderStatus.fabrication,
      }),
    );

    await service.approve('plan-1', admin);

    expect(statusWritten(tx)).toBe(OrderStatus.fabrication);
    expect(tx.orderAuditLog.create).not.toHaveBeenCalled();
  });
});

describe('TreatmentPlanService.approve — a closed request stays closed (D6)', () => {
  it.each([
    ['a paid child canceled by the admin', OrderStatus.canceled, paid],
    ['a paid rejected child', OrderStatus.rejected, paid],
    ['an unpaid canceled child', OrderStatus.canceled, {}],
  ])('%s: 409, nothing written', async (_label, status, money) => {
    const { service, tx } = makeService(
      lockedOrder({ ...money, parentOrderId: 'parent-1', status }),
    );

    await expect(service.approve('plan-1', doctor)).rejects.toMatchObject({
      statusCode: 409,
      errorCode: 'SUPPLEMENTAL_CHARGE_NOT_ALLOWED',
    });
    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(tx.dentalOrder.update).not.toHaveBeenCalled();
    expect(tx.treatmentPlan.update).not.toHaveBeenCalled();
    expect(tx.orderAuditLog.create).not.toHaveBeenCalled();
    expect(tx.treatmentMessage.create).not.toHaveBeenCalled();
  });

  it('an initial case keeps the old behaviour (approval reopens it)', async () => {
    const { service, tx } = makeService(
      lockedOrder({
        orderType: OrderType.initial,
        supplementalRequest: null,
        parentOrderId: null,
        status: OrderStatus.canceled,
      }),
    );

    await service.approve('plan-1', admin);

    expect(statusWritten(tx)).toBe(OrderStatus.treatment_approved);
  });
});

describe('TreatmentPlanService.reject — a closed request stays closed (D6)', () => {
  it.each([
    ['a paid child canceled by the admin', OrderStatus.canceled, paid, doctor],
    ['a paid rejected child', OrderStatus.rejected, paid, doctor],
    ['an unpaid canceled child', OrderStatus.canceled, {}, doctor],
    ['a canceled child, rejected by an admin', OrderStatus.canceled, {}, admin],
  ])(
    '%s: 409 under the lock, the order stays closed, nothing written',
    async (_label, status, money, caller) => {
      const { service, tx } = makeService(
        lockedOrder({ ...money, parentOrderId: 'parent-1', status }),
      );

      await expect(
        service.reject('plan-1', 'Move tooth 11', caller),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: 'SUPPLEMENTAL_CHARGE_NOT_ALLOWED',
      });
      expect((tx.$queryRaw.mock.calls as unknown[][])[0][1]).toBe('child-1');
      expect(tx.dentalOrder.update).not.toHaveBeenCalled();
      expect(tx.treatmentPlan.update).not.toHaveBeenCalled();
      expect(tx.treatmentMessage.create).not.toHaveBeenCalled();
    },
  );

  it('an open child: the lock first, then the rejection as before', async () => {
    const { service, tx, order } = makeService(
      lockedOrder({
        parentOrderId: 'parent-1',
        status: OrderStatus.treatment_plan_ready,
      }),
    );

    await service.reject('plan-1', 'Move tooth 11', doctor);

    expect(order).toEqual([
      'lock',
      'plan.update',
      'order.update',
      'message.create',
    ]);
    expect(statusWritten(tx)).toBe(OrderStatus.revision_requested);
  });

  it('an initial case keeps the old behaviour (a rejection reopens it)', async () => {
    const { service, tx } = makeService(
      lockedOrder({
        orderType: OrderType.initial,
        supplementalRequest: null,
        parentOrderId: null,
        status: OrderStatus.canceled,
      }),
    );

    await service.reject('plan-1', 'Move tooth 11', admin);

    expect(statusWritten(tx)).toBe(OrderStatus.revision_requested);
  });
});
