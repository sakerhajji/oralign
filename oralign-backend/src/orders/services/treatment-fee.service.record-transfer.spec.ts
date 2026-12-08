import {
  OrderType,
  PaymentMethod,
  PaymentRecordStatus,
  Prisma,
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
// The mapper needs every relation of a real row; identity is enough here
// (its receipt rule has its own spec, order.mapper.transfer.spec).
jest.mock('./order.mapper', () => ({
  orderInclude: {},
  mapOrderToDto: (order: unknown) => order,
}));
// The receipt checks and storage have their own spec (receipt-file.spec).
jest.mock('../../payments/receipt-file', () => ({
  assertReceiptFile: jest
    .fn()
    .mockResolvedValue({ kind: 'jpeg', ext: 'jpg', mime: 'image/jpeg' }),
  writeReceiptFile: jest
    .fn()
    .mockResolvedValue('/uploads/orders/o-1/payment-proofs/new.jpg'),
  removeReceiptFile: jest.fn().mockResolvedValue(undefined),
  openReceipt: jest.fn(),
}));

import { ORDER_AUDIT_ACTION } from '../../common/audit/order-audit-actions';
import { AppException } from '../../common/exceptions/app.exception';
import { TRANSFER_ERROR } from '../../common/exceptions/domain-error-codes';
import { NotificationEvents } from '../../notifications/events/notification-events';
import {
  assertReceiptFile,
  removeReceiptFile,
  writeReceiptFile,
} from '../../payments/receipt-file';
import { TreatmentFeeService } from './treatment-fee.service';

const asserted = jest.mocked(assertReceiptFile);
const written = jest.mocked(writeReceiptFile);
const removed = jest.mocked(removeReceiptFile);

const admin: Caller = { userId: 'u-admin', role: UserRole.admin };
const doctor: Caller = { userId: 'u-doc', role: UserRole.dentist };
const designer: Caller = { userId: 'u-des', role: UserRole.designer };
const technician: Caller = { userId: 'u-tech', role: UserRole.technician };
const d = (value: string) => new Prisma.Decimal(value);
const receipt = { buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0]), size: 4 };
const NEW_PROOF = '/uploads/orders/o-1/payment-proofs/new.jpg';
const OLD_PROOF = '/uploads/orders/o-1/payment-proofs/old.jpg';
const DECLARED = new Date('2026-11-20T10:00:00.000Z');
const KEY = 'fee-key-0001';
const NOTE = 'Virement vu sur le relevé du 28/11';
const PAST_DAY = '2026-11-28';
// Noon in Tunis (UTC+1) on PAST_DAY.
const PAST_NOON = new Date('2026-11-28T11:00:00.000Z');

type Order = Record<string, unknown> & { id: string };

/** An order whose fee transfer awaits the admin (with its receipt). */
const awaitingFee = (over: Partial<Order> = {}): Partial<Order> => ({
  treatmentFeePaymentMethod: PaymentMethod.bank_transfer,
  treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
  // 350 due + 1 stamp, no retenue.
  treatmentFeeAmount: d('351.000'),
  treatmentFeeStampAmount: d('1.000'),
  treatmentFeeProofPath: OLD_PROOF,
  treatmentFeeDeclaredAt: DECLARED,
  ...over,
});

function setup(
  over: Partial<Order> = {},
  options: { keyOnAnotherOrder?: boolean } = {},
) {
  const order: Order = {
    id: 'o-1',
    orderCode: 'ORD-1',
    doctorId: 'u-doc',
    orderType: OrderType.initial,
    welcomeGiftAppliedAt: null,
    cbctFeeAmount: d('50.000'),
    treatmentFeePaidAt: null,
    treatmentFeePaymentMethod: null,
    treatmentFeePaymentStatus: null,
    treatmentFeeAmount: null,
    treatmentFeeWithholdingRate: null,
    treatmentFeeWithholdingAmount: null,
    treatmentFeeStampAmount: null,
    treatmentFeeWithholdingThreshold: null,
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
  const audits: Array<Record<string, unknown>> = [];
  const steps: string[] = [];
  /** The company settings: fee HT, TVA, retenue, stamp (live pricing). */
  const settingsRow = {
    // HT, like the CBCT snapshot: each gets this TVA on top.
    defaultTreatmentFee: d('300.000'),
    defaultTvaRate: 19,
    withholdingRate: d('1'),
    stampDuty: d('1'),
    withholdingEnabled: true,
    withholdingThreshold: d('0'),
    bankDetails: { rib: '123', bankName: 'Bank' },
  };
  const tx = {
    // The live charge is priced under the lock, through the transaction.
    companyBillingSettings: {
      findFirst: jest.fn(() => Promise.resolve({ ...settingsRow })),
    },
    $queryRaw: jest.fn((strings: TemplateStringsArray) => {
      steps.push(`lock:${strings.join('?').match(/"(\w+)"/)?.[1] ?? '?'}`);
      return Promise.resolve([]);
    }),
    dentalOrder: {
      findUnique: jest.fn(() => Promise.resolve({ ...order })),
      update: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        steps.push('order.update');
        Object.assign(order, data);
        return Promise.resolve({ ...order });
      }),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const hit = Object.entries(where).every(([key, expected]) => {
            const actual = order[key];
            if (expected === null)
              return actual === null || actual === undefined;
            if (expected instanceof Date) {
              return (
                actual instanceof Date &&
                actual.getTime() === expected.getTime()
              );
            }
            return actual === expected;
          });
          if (hit) Object.assign(order, data);
          return Promise.resolve({ count: hit ? 1 : 0 });
        },
      ),
    },
    // No ClicToPay fee attempt in flight.
    payment: { findFirst: jest.fn().mockResolvedValue(null) },
    user: {
      findUnique: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve({
          fullName: where.id === 'u-doc' ? 'Dr Salma' : 'Admin One',
        }),
      ),
    },
    orderAuditLog: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        steps.push('audit');
        audits.push(data);
        return Promise.resolve({ id: `a-${audits.length}` });
      }),
    },
  };
  const prisma = {
    user: tx.user,
    companyBillingSettings: {
      findFirst: jest.fn(() => Promise.resolve({ ...settingsRow })),
    },
    dentalOrder: {
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) => {
        if ('treatmentFeeDeclarationKey' in where) {
          // assertDeclarationKeyFree: another order of the doctor.
          return Promise.resolve(
            options.keyOnAnotherOrder ? { id: 'o-9' } : null,
          );
        }
        return Promise.resolve({ ...order });
      }),
      // The fee lists (one row: this order).
      findMany: jest.fn(() => Promise.resolve([{ ...order }])),
      count: jest.fn().mockResolvedValue(1),
    },
    $transaction: jest.fn((run: (client: typeof tx) => unknown) => run(tx)),
  };
  const orders = {
    ensureCanCreateOrModify: jest.fn((caller: Caller) => {
      if (caller.role !== UserRole.dentist && caller.role !== UserRole.admin) {
        throw new AppException(403, 'Forbidden');
      }
    }),
    findAccessibleOrder: jest.fn(() => Promise.resolve({ ...order })),
  };
  const events = { emit: jest.fn() };
  const audit = { entry: jest.fn().mockResolvedValue({ action: 'x' }) };
  const service = new TreatmentFeeService(
    prisma as unknown as PrismaService,
    orders as unknown as OrderService,
    events as unknown as EventEmitter2,
    audit as unknown as OrderAuditService,
  );
  return { service, order, audits, steps, events, tx, prisma, settingsRow };
}

async function rejection(promise: Promise<unknown>): Promise<AppException> {
  const error = await promise.then(
    () => {
      throw new Error('expected a rejection');
    },
    (e: unknown) => e,
  );
  if (!(error instanceof AppException)) throw error;
  return error;
}

const emitted = (events: { emit: jest.Mock }, name: string) =>
  events.emit.mock.calls
    .filter(([event]) => event === name)
    .map(([, payload]) => payload as Record<string, unknown>);
const eventNames = (events: { emit: jest.Mock }) =>
  events.emit.mock.calls.map(([name]) => name as string);
const subjectOf = (at: Date) => `treatment_fee:o-1:${at.getTime()}`;

beforeEach(() => {
  asserted.mockClear();
  written.mockClear();
  removed.mockClear();
});

/**
 * POST /orders/:id/treatment-fee/record-bank-transfer: an admin records a
 * transfer the doctor made (receipt in hand): the fee is PAID at once with
 * the transfer date, journaled as treatment_fee_confirmed « saisi par
 * <admin> pour Dr <doctor> » (source admin_recorded), and the doctor hears
 * of it as of a confirmed transfer (TreatmentFeeConfirmed, whose listener
 * also files the facture).
 */
describe('TreatmentFeeService.recordTreatmentFeeTransfer', () => {
  it('pays the fee at once: dated paidAt, receipt kept private, journaled with the admin and the doctor, no path', async () => {
    const { service, order, audits, events } = setup();
    await service.recordTreatmentFeeTransfer('o-1', admin, {
      receipt,
      bankReference: '  TRF-0077  ',
      transferDate: PAST_DAY,
      idempotencyKey: KEY,
    });
    expect(asserted).toHaveBeenCalledTimes(1);
    expect(written).toHaveBeenCalledWith('o-1', receipt.buffer, {
      kind: 'jpeg',
      ext: 'jpg',
      mime: 'image/jpeg',
    });
    expect(order).toMatchObject({
      treatmentFeePaymentMethod: PaymentMethod.bank_transfer,
      treatmentFeePaymentStatus: PaymentRecordStatus.success,
      treatmentFeePaidAt: PAST_NOON,
      treatmentFeeProofPath: NEW_PROOF,
      treatmentFeeDeclarationKey: KEY,
      treatmentFeeWithholdingAmount: null,
    });
    // (300 + 50 HT) + 19 % TVA = 416.5 due; + 1 stamp = 417.5.
    expect((order.treatmentFeeAmount as Prisma.Decimal).toFixed(3)).toBe(
      '417.500',
    );
    expect(audits).toHaveLength(1);
    const entry = audits[0];
    expect(entry).toMatchObject({
      action: ORDER_AUDIT_ACTION.TREATMENT_FEE_CONFIRMED,
      actorId: 'u-admin',
      actorName: 'Admin One',
      changes: {
        treatmentFeePaymentStatus: {
          from: null,
          to: PaymentRecordStatus.success,
        },
      },
    });
    const metadata = entry.metadata as Record<string, unknown>;
    expect(metadata).toMatchObject({
      method: PaymentMethod.bank_transfer,
      hasProof: true,
      source: 'admin_recorded',
      doctorName: 'Dr Salma',
      transferDate: PAST_DAY,
      bankReference: 'TRF-0077',
    });
    expect(metadata).not.toHaveProperty('replacedDeclaredAt');
    expect(JSON.stringify(entry)).not.toContain('/uploads/');
    expect(eventNames(events)).toEqual([
      NotificationEvents.TreatmentFeeConfirmed,
    ]);
    expect(
      emitted(events, NotificationEvents.TreatmentFeeConfirmed)[0],
    ).toMatchObject({ orderId: 'o-1', doctorId: 'u-doc' });
    expect(removed).not.toHaveBeenCalled();
  });

  it('super_admin without a date: paid today, at the very instant', async () => {
    const { service, order } = setup();
    const before = Date.now();
    await service.recordTreatmentFeeTransfer(
      'o-1',
      { userId: 'u-root', role: UserRole.super_admin },
      { receipt },
    );
    const paidAt = order.treatmentFeePaidAt as Date;
    expect(paidAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(paidAt.getTime()).toBeLessThanOrEqual(Date.now());
    expect(order.treatmentFeePaymentStatus).toBe(PaymentRecordStatus.success);
  });

  it("supersedes the doctor's awaiting declaration: its subject closes (badge drops) before the confirmation", async () => {
    const { service, order, audits, events } = setup(awaitingFee());
    await service.recordTreatmentFeeTransfer('o-1', admin, {
      receipt,
      transferDate: PAST_DAY,
    });
    expect(order.treatmentFeePaymentStatus).toBe(PaymentRecordStatus.success);
    expect(order.treatmentFeeProofPath).toBe(NEW_PROOF);
    const declaredAt = order.treatmentFeeDeclaredAt as Date;
    expect(declaredAt.getTime()).not.toBe(DECLARED.getTime());
    expect(audits[0]).toMatchObject({
      changes: {
        treatmentFeePaymentStatus: {
          from: PaymentRecordStatus.awaiting_confirmation,
          to: PaymentRecordStatus.success,
        },
      },
      metadata: expect.objectContaining({
        replacedDeclaredAt: DECLARED.toISOString(),
      }) as unknown,
    });
    expect(eventNames(events)).toEqual([
      NotificationEvents.TreatmentFeeSuperseded,
      NotificationEvents.TreatmentFeeConfirmed,
    ]);
    expect(
      emitted(events, NotificationEvents.TreatmentFeeSuperseded)[0],
    ).toMatchObject({
      kind: 'treatment_fee',
      subjectKey: subjectOf(DECLARED),
      reason: 'superseded',
      actorId: 'u-admin',
      replacedBySubjectKey: subjectOf(declaredAt),
    });
  });

  it('a fee already paid is a 409 TRANSFER_ALREADY_PROCESSED: no receipt written, nothing journaled', async () => {
    const { service, audits, events, prisma } = setup({
      treatmentFeePaidAt: new Date('2026-11-25T10:00:00.000Z'),
      treatmentFeePaymentStatus: PaymentRecordStatus.success,
    });
    const error = await rejection(
      service.recordTreatmentFeeTransfer('o-1', admin, { receipt }),
    );
    expect(error.statusCode).toBe(409);
    expect(error.errorCode).toBe(TRANSFER_ERROR.TRANSFER_ALREADY_PROCESSED);
    expect(written).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(audits).toHaveLength(0);
    expect(events.emit).not.toHaveBeenCalled();
  });

  it('paid meanwhile (seen under the lock): 409 and the new receipt is unlinked', async () => {
    const { service, audits, tx, events } = setup();
    tx.dentalOrder.findUnique.mockImplementationOnce(() =>
      Promise.resolve({
        treatmentFeePaidAt: new Date(),
        treatmentFeePaymentStatus: PaymentRecordStatus.success,
        treatmentFeeDeclarationKey: null,
      } as never),
    );
    const error = await rejection(
      service.recordTreatmentFeeTransfer('o-1', admin, { receipt }),
    );
    expect(error.errorCode).toBe(TRANSFER_ERROR.TRANSFER_ALREADY_PROCESSED);
    expect(removed).toHaveBeenCalledWith(NEW_PROOF);
    expect(audits).toHaveLength(0);
    expect(events.emit).not.toHaveBeenCalled();
  });

  it('a live card attempt on the fee is a 409 PAYMENT_ATTEMPT_IN_PROGRESS: the receipt is unlinked', async () => {
    const { service, order, audits, tx } = setup();
    tx.payment.findFirst.mockResolvedValueOnce({ id: 'pay-card' });
    const error = await rejection(
      service.recordTreatmentFeeTransfer('o-1', admin, { receipt }),
    );
    expect(error.statusCode).toBe(409);
    expect(error.errorCode).toBe('PAYMENT_ATTEMPT_IN_PROGRESS');
    expect(order.treatmentFeePaidAt).toBeNull();
    expect(audits).toHaveLength(0);
    expect(removed).toHaveBeenCalledWith(NEW_PROOF);
  });

  it.each([
    ['dentist', doctor],
    ['designer', designer],
    ['technician', technician],
  ])('a %s is refused (403) before anything is read', async (_role, caller) => {
    const { service, prisma } = setup();
    const error = await rejection(
      service.recordTreatmentFeeTransfer('o-1', caller, { receipt }),
    );
    expect(error.statusCode).toBe(403);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(asserted).not.toHaveBeenCalled();
  });

  it('a transfer date after today is a 400 TRANSFER_DATE_IN_FUTURE', async () => {
    const { service, prisma } = setup();
    const error = await rejection(
      service.recordTreatmentFeeTransfer('o-1', admin, {
        receipt,
        transferDate: '2999-01-01',
      }),
    );
    expect(error.statusCode).toBe(400);
    expect(error.errorCode).toBe(TRANSFER_ERROR.TRANSFER_DATE_IN_FUTURE);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(written).not.toHaveBeenCalled();
  });

  it('a transfer date before the order was created is a 400 TRANSFER_DATE_TOO_EARLY', async () => {
    // Created on 2026-11-20 in Tunis.
    const { service, prisma } = setup({
      createdAt: new Date('2026-11-20T08:00:00.000Z'),
    });
    const error = await rejection(
      service.recordTreatmentFeeTransfer('o-1', admin, {
        receipt,
        transferDate: '2025-11-28',
      }),
    );
    expect(error.statusCode).toBe(400);
    expect(error.errorCode).toBe(TRANSFER_ERROR.TRANSFER_DATE_TOO_EARLY);
    expect(error.details).toEqual({ earliest: '2026-11-20' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(written).not.toHaveBeenCalled();

    // From the order's own day on, it is recorded.
    const ok = setup({ createdAt: new Date('2026-11-20T08:00:00.000Z') });
    await ok.service.recordTreatmentFeeTransfer('o-1', admin, {
      receipt,
      transferDate: PAST_DAY,
    });
    expect(ok.order.treatmentFeePaidAt).toEqual(PAST_NOON);
  });

  it("recorded with a note and no receipt over the doctor's awaiting declaration: the fee keeps the doctor's receipt", async () => {
    const { service, order, audits } = setup(awaitingFee());
    await service.recordTreatmentFeeTransfer('o-1', admin, {
      overrideNote: 'Reçu déjà fourni par le praticien',
      transferDate: PAST_DAY,
    });
    expect(written).not.toHaveBeenCalled();
    expect(order).toMatchObject({
      treatmentFeePaymentStatus: PaymentRecordStatus.success,
      // « Voir le reçu » still opens the only proof of the payment.
      treatmentFeeProofPath: OLD_PROOF,
    });
    expect(audits[0].metadata).toMatchObject({
      hasProof: true,
      overrideNote: 'Reçu déjà fourni par le praticien',
      replacedDeclaredAt: DECLARED.toISOString(),
    });
    expect(JSON.stringify(audits[0])).not.toContain('/uploads/');
    // Never unlinked: it is the doctor's file, and now the payment's.
    expect(removed).not.toHaveBeenCalled();
  });

  it('a refused declaration leaves no receipt to keep: recorded without one, the fee has none', async () => {
    const { service, order, audits } = setup(
      awaitingFee({ treatmentFeePaymentStatus: PaymentRecordStatus.rejected }),
    );
    await service.recordTreatmentFeeTransfer('o-1', admin, {
      overrideNote: NOTE,
    });
    expect(order.treatmentFeeProofPath).toBeNull();
    expect(audits[0].metadata).toMatchObject({ hasProof: false });
  });

  it('no receipt and no note: 400 PROOF_OVERRIDE_NOTE_REQUIRED', async () => {
    const { service, prisma } = setup();
    const error = await rejection(
      service.recordTreatmentFeeTransfer('o-1', admin, {}),
    );
    expect(error.statusCode).toBe(400);
    expect(error.errorCode).toBe(TRANSFER_ERROR.PROOF_OVERRIDE_NOTE_REQUIRED);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('no receipt but a note: paid, hasProof false, the note journaled', async () => {
    const { service, order, audits } = setup();
    await service.recordTreatmentFeeTransfer('o-1', admin, {
      overrideNote: `  ${NOTE}  `,
    });
    expect(order.treatmentFeePaymentStatus).toBe(PaymentRecordStatus.success);
    expect(order.treatmentFeeProofPath).toBeNull();
    expect(written).not.toHaveBeenCalled();
    expect(audits[0].metadata).toMatchObject({
      hasProof: false,
      overrideNote: NOTE,
    });
  });

  it('the retenue box applies the withholding rule: a smaller cash amount, the retenue stored', async () => {
    const { service, order } = setup();
    await service.recordTreatmentFeeTransfer('o-1', admin, {
      receipt,
      applyWithholding: true,
    });
    const withheld = order.treatmentFeeWithholdingAmount as Prisma.Decimal;
    expect(withheld).not.toBeNull();
    // 1 % of the 416.5 TTC due: 4.165; 417.5 - 4.165 = 413.335 cash.
    expect(withheld.toFixed(3)).toBe('4.165');
    expect((order.treatmentFeeAmount as Prisma.Decimal).toFixed(3)).toBe(
      '413.335',
    );
  });

  it('a repeat with the same Idempotency-Key answers the order: nothing written twice, nothing emitted', async () => {
    const { service, audits, events, prisma } = setup({
      treatmentFeeDeclarationKey: KEY,
      treatmentFeePaidAt: PAST_NOON,
      treatmentFeePaymentStatus: PaymentRecordStatus.success,
    });
    const result = await service.recordTreatmentFeeTransfer('o-1', admin, {
      receipt,
      idempotencyKey: KEY,
    });
    expect(result).toMatchObject({ id: 'o-1' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(written).not.toHaveBeenCalled();
    expect(audits).toHaveLength(0);
    expect(events.emit).not.toHaveBeenCalled();
  });

  it('the key of another order of the doctor is a 409 TRANSFER_IDEMPOTENCY_KEY_REUSED', async () => {
    const { service } = setup({}, { keyOnAnotherOrder: true });
    const error = await rejection(
      service.recordTreatmentFeeTransfer('o-1', admin, {
        receipt,
        idempotencyKey: KEY,
      }),
    );
    expect(error.statusCode).toBe(409);
    expect(error.errorCode).toBe(TRANSFER_ERROR.IDEMPOTENCY_KEY_REUSED);
  });

  // ── Kept declarations, amountSource, expectedCash (D3, D4) ──────

  it('the live charge is priced under the lock, through the transaction, and its TVA snapshot written', async () => {
    const { service, order, audits, tx, prisma } = setup();
    await service.recordTreatmentFeeTransfer('o-1', admin, {
      receipt,
      expectedCash: 417.5,
    });
    expect(tx.companyBillingSettings.findFirst).toHaveBeenCalled();
    expect(prisma.companyBillingSettings.findFirst).not.toHaveBeenCalled();
    expect((order.treatmentFeeTvaRate as Prisma.Decimal).toFixed(3)).toBe(
      '19.000',
    );
    expect((order.treatmentFeeHt as Prisma.Decimal).toFixed(3)).toBe('300.000');
    expect((order.treatmentFeeCbctHt as Prisma.Decimal).toFixed(3)).toBe(
      '50.000',
    );
    expect(audits[0].metadata).toMatchObject({
      amountSource: 'live',
      tvaRate: 19,
      ht: 300,
      cbctHt: 50,
    });
    expect(audits[0].metadata).not.toHaveProperty('keptDeclaredAmounts');
  });

  it('expectedCash that is not the cash about to be stored: 409 PAYMENT_CHARGE_CHANGED, nothing written', async () => {
    const { service, order, audits, events } = setup();
    const error = await rejection(
      service.recordTreatmentFeeTransfer('o-1', admin, {
        receipt,
        expectedCash: 351,
      }),
    );
    expect(error.statusCode).toBe(409);
    expect(error.errorCode).toBe('PAYMENT_CHARGE_CHANGED');
    expect(order.treatmentFeePaidAt).toBeNull();
    expect(order.treatmentFeeAmount).toBeNull();
    expect(audits).toHaveLength(0);
    expect(events.emit).not.toHaveBeenCalled();
    expect(removed).toHaveBeenCalledWith(NEW_PROOF);
  });

  it("over the doctor's awaiting declaration: its amounts and snapshot are kept even after a price change, expectedCash the stored cash", async () => {
    const { service, order, audits, settingsRow } = setup(
      awaitingFee({
        treatmentFeeTvaRate: d('19.000'),
        treatmentFeeHt: d('300.000'),
        treatmentFeeCbctHt: d('50.000'),
        treatmentFeeAmount: d('417.500'),
      }),
    );
    // The company raised the TVA since the doctor declared.
    settingsRow.defaultTvaRate = 20;
    await service.recordTreatmentFeeTransfer('o-1', admin, {
      receipt,
      transferDate: PAST_DAY,
      expectedCash: 417.5,
    });
    expect(order.treatmentFeePaymentStatus).toBe(PaymentRecordStatus.success);
    expect((order.treatmentFeeAmount as Prisma.Decimal).toFixed(3)).toBe(
      '417.500',
    );
    expect((order.treatmentFeeTvaRate as Prisma.Decimal).toFixed(3)).toBe(
      '19.000',
    );
    expect(audits[0].metadata).toMatchObject({
      keptDeclaredAmounts: true,
      amountSource: 'live',
    });
  });

  it("amountSource 'refused_declaration' settles the refused figures as declared", async () => {
    const { service, order, audits, settingsRow } = setup(
      awaitingFee({
        treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
        treatmentFeeRejectedAt: new Date('2026-11-21T10:00:00.000Z'),
        treatmentFeeRejectionReason: 'Montant illisible',
      }),
    );
    settingsRow.defaultTvaRate = 20;
    await service.recordTreatmentFeeTransfer('o-1', admin, {
      overrideNote: NOTE,
      amountSource: 'refused_declaration',
      expectedCash: 351,
    });
    expect(order.treatmentFeePaymentStatus).toBe(PaymentRecordStatus.success);
    // The refused 351 (legacy, no snapshot), not a live re-price.
    expect((order.treatmentFeeAmount as Prisma.Decimal).toFixed(3)).toBe(
      '351.000',
    );
    expect(audits[0].metadata).toMatchObject({
      keptDeclaredAmounts: true,
      amountSource: 'refused_declaration',
    });
  });

  // A kept declaration still checks expectedCash, against its STORED cash
  // (the admin's screen priced one state, the fee is in another).

  it('the live figures recorded over a declaration that arrived under the lock (other figures): 409 PAYMENT_CHARGE_CHANGED, nothing written, the file unlinked', async () => {
    const { service, tx, order, audits, events } = setup({
      treatmentFeePaymentMethod: PaymentMethod.bank_transfer,
      treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
      treatmentFeeRejectedAt: new Date('2026-11-21T10:00:00.000Z'),
    });
    // The doctor re-declared, retenue ticked, while the admin's dialog
    // showed the live cash 417.500 (no retenue).
    tx.$queryRaw.mockImplementationOnce(() => {
      Object.assign(
        order,
        awaitingFee({
          treatmentFeeAmount: d('413.335'),
          treatmentFeeWithholdingAmount: d('4.165'),
          treatmentFeeRejectedAt: null,
        }),
      );
      return Promise.resolve([]);
    });
    const error = await rejection(
      service.recordTreatmentFeeTransfer('o-1', admin, {
        receipt,
        transferDate: PAST_DAY,
        expectedCash: 417.5,
        amountSource: 'live',
      }),
    );
    expect(error.statusCode).toBe(409);
    expect(error.errorCode).toBe('PAYMENT_CHARGE_CHANGED');
    expect(tx.dentalOrder.update).not.toHaveBeenCalled();
    expect(order.treatmentFeePaidAt).toBeNull();
    expect(order.treatmentFeePaymentStatus).toBe(
      PaymentRecordStatus.awaiting_confirmation,
    );
    expect(audits).toHaveLength(0);
    expect(events.emit).not.toHaveBeenCalled();
    expect(removed).toHaveBeenCalledWith(NEW_PROOF);
  });

  it("amountSource 'refused_declaration' with a cash that is not the declared one: 409 PAYMENT_CHARGE_CHANGED, nothing written", async () => {
    const { service, tx, order, audits, events } = setup(
      awaitingFee({
        treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
        treatmentFeeRejectedAt: new Date('2026-11-21T10:00:00.000Z'),
      }),
    );
    const error = await rejection(
      service.recordTreatmentFeeTransfer('o-1', admin, {
        overrideNote: NOTE,
        amountSource: 'refused_declaration',
        expectedCash: 417.5,
      }),
    );
    expect(error.statusCode).toBe(409);
    expect(error.errorCode).toBe('PAYMENT_CHARGE_CHANGED');
    expect(tx.dentalOrder.update).not.toHaveBeenCalled();
    expect(order.treatmentFeePaidAt).toBeNull();
    expect(order.treatmentFeePaymentStatus).toBe(PaymentRecordStatus.rejected);
    expect(audits).toHaveLength(0);
    expect(events.emit).not.toHaveBeenCalled();
  });

  it("amountSource 'live' over a refused declaration prices it now", async () => {
    const { service, order } = setup(
      awaitingFee({
        treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
        treatmentFeeRejectedAt: new Date('2026-11-21T10:00:00.000Z'),
      }),
    );
    await service.recordTreatmentFeeTransfer('o-1', admin, {
      overrideNote: NOTE,
      amountSource: 'live',
    });
    expect((order.treatmentFeeAmount as Prisma.Decimal).toFixed(3)).toBe(
      '417.500',
    );
    expect((order.treatmentFeeHt as Prisma.Decimal).toFixed(3)).toBe('300.000');
  });

  it("amountSource 'refused_declaration' on a fee that is not refused: 409 TRANSFER_ALREADY_PROCESSED", async () => {
    const { service, audits, prisma } = setup(awaitingFee());
    const error = await rejection(
      service.recordTreatmentFeeTransfer('o-1', admin, {
        overrideNote: NOTE,
        amountSource: 'refused_declaration',
      }),
    );
    expect(error.statusCode).toBe(409);
    expect(error.errorCode).toBe(TRANSFER_ERROR.TRANSFER_ALREADY_PROCESSED);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(audits).toHaveLength(0);
  });

  it('a failed transaction unlinks the receipt it wrote', async () => {
    const { service, prisma } = setup();
    prisma.$transaction.mockImplementationOnce(() =>
      Promise.reject(new Error('db down')),
    );
    await expect(
      service.recordTreatmentFeeTransfer('o-1', admin, { receipt }),
    ).rejects.toThrow('db down');
    expect(removed).toHaveBeenCalledWith(NEW_PROOF);
  });
});
