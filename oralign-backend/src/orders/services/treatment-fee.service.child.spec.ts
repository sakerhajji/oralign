import {
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentRecordStatus,
  Prisma,
  QuotationStatus,
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
  UserRole,
} from '@prisma/client';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { Caller } from '../../common/access/caller';
import type { PrismaService } from '../../prisma/prisma.service';
import type { OrderAuditService } from './order-audit.service';
import type { OrderService } from './order.service';

jest.mock('./order-storage', () => ({
  purgeStoredMedia: jest.fn(),
  removeFileFromDisk: jest.fn(),
  purgeOrderDirectory: jest.fn(),
}));
// The mapper needs every relation of a real row; identity is enough here.
jest.mock('./order.mapper', () => ({
  orderInclude: {},
  mapOrderToDto: (order: unknown) => order,
}));
// The receipt checks and storage have their own spec (receipt-file.spec).
jest.mock('../../payments/receipt-file', () => ({
  assertReceiptFile: jest
    .fn()
    .mockResolvedValue({ kind: 'pdf', ext: 'pdf', mime: 'application/pdf' }),
  writeReceiptFile: jest
    .fn()
    .mockResolvedValue('/uploads/orders/o-child/payment-proofs/r.pdf'),
  removeReceiptFile: jest.fn().mockResolvedValue(undefined),
  openReceipt: jest.fn(),
}));

import { ORDER_AUDIT_ACTION } from '../../common/audit/order-audit-actions';
import { NotificationEvents } from '../../notifications/events/notification-events';
import { TreatmentFeeService } from './treatment-fee.service';

/**
 * The fee rails on a supplemental child (D5, D6): its charge (one line,
 * chargeHt + TVA) is paid, declared, recorded and confirmed like the
 * treatment fee; a settlement moves the child on to fabrication in the
 * same write, journaled as status_changed (reason supplemental_charge_paid).
 * The 'pay' guard refuses new money on an abandoned child, a quoted one or
 * one without a price; the 'settle' guard lets money already sent through.
 */

const d = (value: string) => new Prisma.Decimal(value);
const receipt = { buffer: Buffer.from('%PDF-1.4 receipt'), size: 16 };
const PROOF = '/uploads/orders/o-child/payment-proofs/r.pdf';
const NOTE = 'Virement vu sur le relevé';
const DECLARED = new Date('2026-12-05T10:00:00.000Z');

const admin: Caller = { userId: 'u-admin', role: UserRole.admin };
const doctor: Caller = { userId: 'u-doc', role: UserRole.dentist };

type Order = Record<string, unknown> & { id: string };

/** A declaration awaiting the admin: 120 HT @ 19 % + 1 stamp. */
const awaiting = (over: Partial<Order> = {}): Partial<Order> => ({
  treatmentFeePaymentMethod: PaymentMethod.bank_transfer,
  treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
  treatmentFeeAmount: d('143.800'),
  treatmentFeeStampAmount: d('1.000'),
  treatmentFeeTvaRate: d('19.000'),
  treatmentFeeHt: d('120.000'),
  treatmentFeeCbctHt: null,
  treatmentFeeProofPath: PROOF,
  treatmentFeeDeclaredAt: DECLARED,
  ...over,
});

function setup(over: Partial<Order> = {}) {
  const order: Order = {
    id: 'o-child',
    orderCode: 'REP_20261205',
    doctorId: 'u-doc',
    orderType: OrderType.replacement,
    status: OrderStatus.under_review,
    parentOrderId: 'o-parent',
    parentOrder: { orderCode: 'Sarah_Morgan_20261106' },
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    welcomeGiftAppliedAt: null,
    cbctFeeAmount: null,
    supplementalRequest: {
      reviewStatus: SupplementalReviewStatus.approved,
      coverageStatus: SupplementalCoverageStatus.chargeable,
      chargeHt: d('120.000'),
      chargeNote: null,
    },
    quotation: null,
    treatmentFeePaidAt: null,
    treatmentFeePaymentMethod: null,
    treatmentFeePaymentStatus: null,
    treatmentFeeAmount: null,
    treatmentFeeWithholdingRate: null,
    treatmentFeeWithholdingAmount: null,
    treatmentFeeStampAmount: null,
    treatmentFeeWithholdingThreshold: null,
    treatmentFeeTvaRate: null,
    treatmentFeeHt: null,
    treatmentFeeCbctHt: null,
    treatmentFeeProofPath: null,
    treatmentFeeDeclaredAt: null,
    treatmentFeeReviewOpenedAt: null,
    treatmentFeeRejectedAt: null,
    treatmentFeeRejectedById: null,
    treatmentFeeRejectedByName: null,
    treatmentFeeRejectionReason: null,
    treatmentFeeDeclarationKey: null,
    doctor: { fullName: 'Dr Salma' },
    patient: { fullName: 'Ines' },
    ...over,
  };
  /** What the lock reads (by default the order as it stands). */
  let lockedOver: Partial<Order> = {};
  const audits: Array<Record<string, unknown>> = [];
  const companyBillingSettings = {
    findFirst: jest.fn().mockResolvedValue({
      defaultTreatmentFee: d('300.000'),
      defaultTvaRate: 19,
      withholdingRate: d('1'),
      stampDuty: d('1'),
      withholdingEnabled: true,
      withholdingThreshold: d('0'),
      bankDetails: { rib: '123', bankName: 'Bank' },
    }),
  };
  const user = {
    findUnique: jest.fn().mockResolvedValue({ fullName: 'Admin One' }),
  };
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    companyBillingSettings,
    dentalOrder: {
      findUnique: jest.fn(() => Promise.resolve({ ...order, ...lockedOver })),
      update: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        Object.assign(order, data);
        return Promise.resolve({ ...order });
      }),
    },
    payment: { findFirst: jest.fn().mockResolvedValue(null) },
    user,
    orderAuditLog: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        audits.push(data);
        return Promise.resolve({ id: `a-${audits.length}` });
      }),
    },
  };
  const prisma = {
    user,
    companyBillingSettings,
    dentalOrder: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((run: (client: typeof tx) => unknown) => run(tx)),
  };
  const orders = {
    ensureCanCreateOrModify: jest.fn(),
    findAccessibleOrder: jest.fn(() => Promise.resolve({ ...order })),
  };
  const events = { emit: jest.fn() };
  const audit = {
    entry: jest.fn(
      (actor: Caller, action: string, _c: unknown, metadata: unknown) =>
        Promise.resolve({
          actorId: actor.userId,
          actorName: 'Admin One',
          actorRole: actor.role,
          action,
          metadata,
        }),
    ),
  };
  const service = new TreatmentFeeService(
    prisma as unknown as PrismaService,
    orders as unknown as OrderService,
    events as unknown as EventEmitter2,
    audit as unknown as OrderAuditService,
  );
  return {
    service,
    order,
    audits,
    events,
    tx,
    prisma,
    lockAs: (o: Partial<Order>) => {
      lockedOver = o;
    },
  };
}

const actions = (audits: Array<Record<string, unknown>>) =>
  audits.map((a) => a.action);
const statusChanged = {
  action: 'status_changed',
  changes: {
    status: { from: OrderStatus.under_review, to: OrderStatus.fabrication },
  },
  metadata: { reason: 'supplemental_charge_paid' },
};

describe('TreatmentFeeService on a supplemental child: settlements move it to fabrication', () => {
  it('cash recorded by an admin: 120 HT + TVA 19 % + 1 stamp, snapshot written, fabrication, journaled', async () => {
    const { service, order, audits, events } = setup();
    await service.payTreatmentFee(
      'o-child',
      PaymentMethod.cash,
      admin,
      false,
      undefined,
      143.8,
    );
    expect(order.status).toBe(OrderStatus.fabrication);
    expect(order.treatmentFeePaymentStatus).toBe(PaymentRecordStatus.success);
    expect((order.treatmentFeeAmount as Prisma.Decimal).toFixed(3)).toBe(
      '143.800',
    );
    expect((order.treatmentFeeTvaRate as Prisma.Decimal).toFixed(3)).toBe(
      '19.000',
    );
    expect((order.treatmentFeeHt as Prisma.Decimal).toFixed(3)).toBe('120.000');
    expect(order.treatmentFeeCbctHt).toBeNull();
    expect(actions(audits)).toEqual([
      ORDER_AUDIT_ACTION.TREATMENT_FEE_PAID,
      'status_changed',
    ]);
    expect(audits[0].metadata).toMatchObject({
      amount: 142.8,
      tvaRate: 19,
      ht: 120,
      cbctHt: null,
    });
    expect(audits[1]).toMatchObject(statusChanged);
    expect(events.emit).toHaveBeenCalledWith(
      NotificationEvents.TreatmentFeePaid,
      expect.objectContaining({
        orderType: OrderType.replacement,
        parentOrderId: 'o-parent',
        parentOrderCode: 'Sarah_Morgan_20261106',
      }),
    );
  });

  it('an admin confirms the declaration: paid as declared, fabrication, journaled', async () => {
    const { service, order, audits } = setup(awaiting());
    await service.confirmTreatmentFeePayment('o-child', admin);
    expect(order.status).toBe(OrderStatus.fabrication);
    expect(order.treatmentFeePaidAt).toBeInstanceOf(Date);
    expect((order.treatmentFeeAmount as Prisma.Decimal).toFixed(3)).toBe(
      '143.800',
    );
    expect(actions(audits)).toEqual([
      ORDER_AUDIT_ACTION.TREATMENT_FEE_CONFIRMED,
      'status_changed',
    ]);
    expect(audits[1]).toMatchObject(statusChanged);
  });

  it('an admin records a transfer: paid at the transfer date, fabrication, journaled', async () => {
    const { service, order, audits } = setup();
    await service.recordTreatmentFeeTransfer('o-child', admin, {
      receipt,
      expectedCash: 143.8,
    });
    expect(order.status).toBe(OrderStatus.fabrication);
    expect(order.treatmentFeePaymentStatus).toBe(PaymentRecordStatus.success);
    expect((order.treatmentFeeHt as Prisma.Decimal).toFixed(3)).toBe('120.000');
    expect(actions(audits)).toContain('status_changed');
    expect(audits.find((a) => a.action === 'status_changed')).toMatchObject(
      statusChanged,
    );
  });

  it('the doctor declares a transfer: priced live, no status move until it is confirmed', async () => {
    const { service, order, audits } = setup();
    await service.uploadTreatmentFeeProof('o-child', receipt, doctor);
    expect(order.status).toBe(OrderStatus.under_review);
    expect(order.treatmentFeePaymentStatus).toBe(
      PaymentRecordStatus.awaiting_confirmation,
    );
    expect((order.treatmentFeeAmount as Prisma.Decimal).toFixed(3)).toBe(
      '143.800',
    );
    expect(actions(audits)).not.toContain('status_changed');
  });

  it('an additional-aligners child already in production: paid, no status move', async () => {
    const { service, order, audits } = setup({
      orderType: OrderType.additional_aligners,
      status: OrderStatus.shipped,
    });
    await service.payTreatmentFee('o-child', PaymentMethod.cheque, admin);
    expect(order.treatmentFeePaymentStatus).toBe(PaymentRecordStatus.success);
    expect(order.status).toBe(OrderStatus.shipped);
    expect(actions(audits)).toEqual([ORDER_AUDIT_ACTION.TREATMENT_FEE_PAID]);
  });
});

describe("TreatmentFeeService on a supplemental child: the 'pay' and 'settle' guards", () => {
  it('an abandoned child: no new money (409 SUPPLEMENTAL_CHARGE_NOT_ALLOWED), nothing written', async () => {
    const { service, order, audits } = setup({
      status: OrderStatus.canceled,
    });
    await expect(
      service.payTreatmentFee('o-child', PaymentMethod.cash, admin),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: 'SUPPLEMENTAL_CHARGE_NOT_ALLOWED',
    });
    expect(order.treatmentFeePaidAt).toBeNull();
    expect(audits).toHaveLength(0);
  });

  it('an abandoned child: a transfer already declared stays confirmable, the status kept', async () => {
    const { service, order, audits } = setup(
      awaiting({ status: OrderStatus.canceled }),
    );
    await service.confirmTreatmentFeePayment('o-child', admin);
    expect(order.treatmentFeePaymentStatus).toBe(PaymentRecordStatus.success);
    expect(order.status).toBe(OrderStatus.canceled);
    expect(actions(audits)).toEqual([
      ORDER_AUDIT_ACTION.TREATMENT_FEE_CONFIRMED,
    ]);
  });

  it('no price yet: 409 SUPPLEMENTAL_CHARGE_NOT_SET', async () => {
    const { service, audits } = setup({
      supplementalRequest: {
        reviewStatus: SupplementalReviewStatus.approved,
        coverageStatus: SupplementalCoverageStatus.chargeable,
        chargeHt: null,
      },
    });
    await expect(
      service.payTreatmentFee('o-child', PaymentMethod.cash, admin),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: 'SUPPLEMENTAL_CHARGE_NOT_SET',
    });
    expect(audits).toHaveLength(0);
  });

  it('a live quote: paid through it (409 SUPPLEMENTAL_CHARGE_QUOTE_EXISTS)', async () => {
    const { service, audits } = setup({
      quotation: { status: QuotationStatus.sent, deletedAt: null },
    });
    await expect(
      service.uploadTreatmentFeeProof('o-child', receipt, doctor),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: 'SUPPLEMENTAL_CHARGE_QUOTE_EXISTS',
    });
    expect(audits).toHaveLength(0);
  });

  it('a quote created meanwhile (seen under the lock): 409, nothing written', async () => {
    const { service, order, audits, lockAs } = setup();
    lockAs({ quotation: { status: QuotationStatus.draft, deletedAt: null } });
    await expect(
      service.payTreatmentFee('o-child', PaymentMethod.cash, admin),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: 'SUPPLEMENTAL_CHARGE_QUOTE_EXISTS',
    });
    expect(order.treatmentFeePaidAt).toBeNull();
    expect(audits).toHaveLength(0);
  });

  it('a child that carries no charge (included): 400 TREATMENT_FEE_INITIAL_ONLY, even to confirm', async () => {
    const { service, prisma } = setup(
      awaiting({
        supplementalRequest: {
          reviewStatus: SupplementalReviewStatus.approved,
          coverageStatus: SupplementalCoverageStatus.included,
          chargeHt: null,
        },
      }),
    );
    await expect(
      service.confirmTreatmentFeePayment('o-child', admin),
    ).rejects.toMatchObject({
      statusCode: 400,
      errorCode: 'TREATMENT_FEE_INITIAL_ONLY',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('an admin declaration without receipt on a child with no price: 409 NOT_SET', async () => {
    const { service, audits } = setup({
      supplementalRequest: {
        reviewStatus: SupplementalReviewStatus.approved,
        coverageStatus: SupplementalCoverageStatus.chargeable,
        chargeHt: null,
      },
    });
    await expect(
      service.payTreatmentFee(
        'o-child',
        PaymentMethod.bank_transfer,
        admin,
        false,
        NOTE,
      ),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: 'SUPPLEMENTAL_CHARGE_NOT_SET',
    });
    expect(audits).toHaveLength(0);
  });
});
