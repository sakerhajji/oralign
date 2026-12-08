import {
  BatchStatus,
  BatchUnlockSource,
  InstallmentStatus,
  OrderStatus,
  PaymentMethod,
  PaymentPurpose,
  PaymentRecordStatus,
  Prisma,
  QuotationStatus,
  UserRole,
} from '@prisma/client';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { Caller } from '../../common/access/caller';
import type { PrismaService } from '../../prisma/prisma.service';
import type { PaymentGateway } from '../gateways/payment-gateway.interface';

// QuotationService's module imports the Puppeteer PDF renderer (ESM-only);
// the record only needs approveOnFirstPayment.
jest.mock('../../quotations/services/quotation.service', () => ({
  QuotationService: class QuotationService {},
}));
// The unlock writer has its own spec (batch-unlock.spec): here, whether
// the settlement asks it to release the installment's batch, and as whom.
jest.mock('../../production/batch-unlock', () => ({
  unlockStepBatch: jest.fn().mockResolvedValue({ batchId: 'b-2' }),
}));
// The receipt checks and storage have their own spec (receipt-file.spec).
jest.mock('../receipt-file', () => ({
  assertReceiptFile: jest
    .fn()
    .mockResolvedValue({ kind: 'pdf', ext: 'pdf', mime: 'application/pdf' }),
  writeReceiptFile: jest
    .fn()
    .mockResolvedValue('/uploads/orders/o-1/payment-proofs/admin.pdf'),
  removeReceiptFile: jest.fn().mockResolvedValue(undefined),
  openReceipt: jest.fn(),
}));

import { AppException } from '../../common/exceptions/app.exception';
import { TRANSFER_ERROR } from '../../common/exceptions/domain-error-codes';
import { ORDER_AUDIT_ACTION } from '../../common/audit/order-audit-actions';
import { NotificationEvents } from '../../notifications/events/notification-events';
import { unlockStepBatch } from '../../production/batch-unlock';
import type { QuotationService } from '../../quotations/services/quotation.service';
import {
  assertReceiptFile,
  removeReceiptFile,
  writeReceiptFile,
} from '../receipt-file';
import { PAYMENT_ATTEMPT_IN_PROGRESS } from './payment-rules';
import { INSTALLMENT_ALREADY_PAID, PaymentsService } from './payments.service';

const asserted = jest.mocked(assertReceiptFile);
const written = jest.mocked(writeReceiptFile);
const removed = jest.mocked(removeReceiptFile);
const unlocked = jest.mocked(unlockStepBatch);

const admin: Caller = { userId: 'u-admin', role: UserRole.admin };
const superAdmin: Caller = { userId: 'u-root', role: UserRole.super_admin };
const doctor: Caller = { userId: 'u-doc', role: UserRole.dentist };
const designer: Caller = { userId: 'u-des', role: UserRole.designer };
const technician: Caller = { userId: 'u-tech', role: UserRole.technician };
const d = (value: string) => new Prisma.Decimal(value);
const past = new Date('2026-01-01T00:00:00.000Z');
const ADMIN_PROOF = '/uploads/orders/o-1/payment-proofs/admin.pdf';
const DOCTOR_PROOF = '/uploads/orders/o-1/payment-proofs/doctor.pdf';
const receipt = { buffer: Buffer.from('%PDF-1.4 receipt'), size: 16 };
const KEY = 'record-key-0001';

type Row = Record<string, unknown> & { id: string };

/** A Prisma `where` over the flat columns the transfer paths filter on. */
function matches(row: Row, where: Record<string, unknown> = {}): boolean {
  return Object.entries(where).every(([key, expected]) => {
    const actual = row[key];
    if (expected === null) return actual === null || actual === undefined;
    if (
      expected &&
      typeof expected === 'object' &&
      !(expected instanceof Date) &&
      'in' in expected
    ) {
      return (expected as { in: unknown[] }).in.includes(actual);
    }
    return actual === expected;
  });
}

/** A payment row of the installment as stored. */
const paymentRow = (over: Partial<Row> = {}): Row => ({
  id: 'p-doc',
  orderId: 'o-1',
  quotationId: 'q-1',
  installmentId: 'i-1',
  purpose: PaymentPurpose.installment,
  amount: d('1001.000'),
  withholdingRate: null,
  withholdingAmount: d('0'),
  stampAmount: d('1.000'),
  currency: 'TND',
  status: PaymentRecordStatus.awaiting_confirmation,
  paymentMethod: PaymentMethod.bank_transfer,
  transactionId: null,
  proofUrl: DOCTOR_PROOF,
  notes: null,
  declaredAt: new Date('2026-11-20T10:00:00.000Z'),
  createdAt: new Date('2026-11-20T10:00:00.000Z'),
  initiatedById: 'u-doc',
  declarationKey: null,
  confirmedById: null,
  paidAt: null,
  cancelledAt: null,
  cancelledById: null,
  cancelledByName: null,
  ...over,
});

interface World {
  payments?: Row[];
  installmentStatus?: InstallmentStatus;
  batch?: { id: string; status: BatchStatus } | null;
  orderStatus?: OrderStatus;
}

function setup(world: World = {}) {
  const rows = new Map<string, Row>(
    (world.payments ?? []).map((row) => [row.id, { ...row }]),
  );
  const order = {
    id: 'o-1',
    orderCode: 'ORD-1',
    doctorId: 'u-doc',
    deletedAt: null,
    status: world.orderStatus ?? OrderStatus.payment_pending,
    doctor: { fullName: 'Salma Ben Ali' },
    patient: { fullName: 'Ines' },
  };
  const batch = world.batch
    ? {
        ...world.batch,
        batchNumber: 2,
        fromStep: 7,
        toStep: 12,
        installmentId: 'i-1',
      }
    : null;
  const installment = {
    id: 'i-1',
    installmentNumber: 2,
    amount: d('1000.000'),
    status: world.installmentStatus ?? InstallmentStatus.pending,
    availableFrom: past,
    quotationId: 'q-1',
    quotation: {
      id: 'q-1',
      status: QuotationStatus.approved,
      orderId: 'o-1',
      totalPrice: d('3000.000'),
      currency: 'TND',
      deletedAt: null,
      order,
    },
    stepBatch: batch,
  };
  const audits: Array<Record<string, unknown>> = [];
  const steps: string[] = [];
  let created = 0;

  const payment = {
    findUnique: jest.fn(
      ({
        where,
      }: {
        where: {
          id?: string;
          initiatedById_declarationKey?: {
            initiatedById: string;
            declarationKey: string;
          };
        };
      }) => {
        if (where.initiatedById_declarationKey) {
          const { initiatedById, declarationKey } =
            where.initiatedById_declarationKey;
          const hit = [...rows.values()].find(
            (row) =>
              row.initiatedById === initiatedById &&
              row.declarationKey === declarationKey,
          );
          return Promise.resolve(hit ? { ...hit } : null);
        }
        const row = rows.get(where.id ?? '');
        return Promise.resolve(row ? { ...row } : null);
      },
    ),
    findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) => {
      const { status, paymentMethod, ...rest } = where as {
        status?: { in: unknown[] };
        paymentMethod?: { in: unknown[] };
      };
      const hit = [...rows.values()].find(
        (row) =>
          matches(row, rest) &&
          (!status || status.in.includes(row.status)) &&
          (!paymentMethod || paymentMethod.in.includes(row.paymentMethod)),
      );
      return Promise.resolve(hit ?? null);
    }),
    findMany: jest.fn(({ where }: { where: Record<string, unknown> }) =>
      Promise.resolve(
        [...rows.values()]
          .filter((row) => matches(row, where))
          .map((row) => ({ id: row.id })),
      ),
    ),
    count: jest.fn(({ where }: { where: Record<string, unknown> }) =>
      Promise.resolve(
        [...rows.values()].filter((row) => matches(row, where)).length,
      ),
    ),
    updateMany: jest.fn(
      ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        let count = 0;
        for (const row of rows.values()) {
          if (matches(row, where)) {
            Object.assign(row, data);
            count++;
          }
        }
        return Promise.resolve({ count });
      },
    ),
    create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
      steps.push('payment.create');
      const row: Row = {
        ...paymentRow(),
        id: `p-new-${++created}`,
        createdAt: new Date(),
        ...data,
      };
      rows.set(row.id, row);
      return Promise.resolve({ ...row });
    }),
    update: jest.fn(
      ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        steps.push('payment.settle');
        const row = rows.get(where.id)!;
        Object.assign(row, data);
        return Promise.resolve({ ...row });
      },
    ),
    aggregate: jest.fn(() =>
      Promise.resolve({
        _sum: {
          amount: d('1001.000'),
          withholdingAmount: d('0'),
          stampAmount: d('1.000'),
        },
      }),
    ),
  };
  const settings = {
    withholdingRate: d('1'),
    stampDuty: d('1'),
    withholdingEnabled: true,
    withholdingThreshold: d('0'),
    bankDetails: { rib: '123', bankName: 'Bank' },
  };
  const tx = {
    $queryRaw: jest.fn((strings: TemplateStringsArray) => {
      steps.push(`lock:${strings.join('?').match(/"(\w+)"/)?.[1] ?? '?'}`);
      return Promise.resolve([]);
    }),
    payment,
    quoteInstallment: {
      findUnique: jest.fn(() => Promise.resolve({ ...installment })),
      update: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        steps.push('installment.paid');
        Object.assign(installment, data);
        return Promise.resolve({ ...installment });
      }),
    },
    quotation: { update: jest.fn() },
    companyBillingSettings: {
      findFirst: jest.fn(() => Promise.resolve(settings)),
    },
    user: {
      findUnique: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve({
          fullName: where.id === 'u-doc' ? 'Salma Ben Ali' : 'Admin One',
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
    dentalOrder: {
      findUnique: jest.fn(() => Promise.resolve({ ...order })),
      update: jest.fn(({ data }: { data: Partial<typeof order> }) => {
        Object.assign(order, data);
        return Promise.resolve({ ...order });
      }),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: { id: string; status?: OrderStatus | { in: OrderStatus[] } };
          data: Partial<typeof order>;
        }) => {
          const status = where.status;
          const hit =
            where.id === order.id &&
            (!status ||
              (typeof status === 'string'
                ? status === order.status
                : status.in.includes(order.status)));
          if (hit) Object.assign(order, data);
          return Promise.resolve({ count: hit ? 1 : 0 });
        },
      ),
    },
  };
  const prisma = {
    ...tx,
    // Read before the lock (loadInstallmentForCaller): the same row.
    quoteInstallment: {
      findUnique: jest.fn(() => Promise.resolve({ ...installment })),
    },
    $transaction: jest.fn((run: (client: typeof tx) => unknown) => run(tx)),
  };
  const events = { emit: jest.fn() };
  const quotations = { approveOnFirstPayment: jest.fn() };
  const service = new PaymentsService(
    prisma as unknown as PrismaService,
    events as unknown as EventEmitter2,
    {} as PaymentGateway,
    quotations as unknown as QuotationService,
  );
  return {
    service,
    rows,
    order,
    installment,
    audits,
    steps,
    events,
    tx,
    prisma,
    quotations,
    settings,
  };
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

beforeEach(() => {
  asserted.mockClear();
  written.mockClear();
  removed.mockClear();
  unlocked.mockClear();
});

describe('PaymentsService.recordBankTransfer (« Saisir un virement »)', () => {
  it('records and settles in one transaction: paid at the transfer date, confirmed by the admin, journaled « saisi par » without a path', async () => {
    const { service, rows, installment, audits, events, steps, quotations } =
      setup();
    const payment = await service.recordBankTransfer({
      installmentId: 'i-1',
      caller: admin,
      receipt,
      bankReference: '  TRF-0042 ',
      transferDate: '2026-11-28',
    });

    expect(asserted).toHaveBeenCalledWith(receipt);
    expect(written).toHaveBeenCalledWith('o-1', receipt.buffer, {
      kind: 'pdf',
      ext: 'pdf',
      mime: 'application/pdf',
    });
    // Noon in Tunis on the transfer day.
    const paidAt = new Date('2026-11-28T11:00:00.000Z');
    expect(payment).toMatchObject({
      status: PaymentRecordStatus.success,
      paymentMethod: PaymentMethod.bank_transfer,
      proofUrl: ADMIN_PROOF,
      transactionId: 'TRF-0042',
      initiatedById: 'u-admin',
      confirmedById: 'u-admin',
      paidAt,
      notes: null,
    });
    // installment 1000 + stamp 1, no retenue.
    expect(payment.amount.toFixed(3)).toBe('1001.000');
    expect(payment.confirmedAt).toBeInstanceOf(Date);
    expect(rows.size).toBe(1);
    expect(installment).toMatchObject({
      status: InstallmentStatus.paid,
      paidAt,
    });
    expect(quotations.approveOnFirstPayment).toHaveBeenCalledWith('q-1', admin);
    // The installment lock first; created, settled, then the audit row.
    expect(steps[0]).toBe('lock:QuoteInstallment');
    expect(steps.indexOf('payment.create')).toBeLessThan(
      steps.indexOf('payment.settle'),
    );
    expect(steps.at(-1)).toBe('audit');
    expect(audits).toEqual([
      expect.objectContaining({
        orderId: 'o-1',
        action: ORDER_AUDIT_ACTION.PAYMENT_CONFIRMED,
        paymentId: payment.id,
        actorId: 'u-admin',
        actorName: 'Admin One',
        actorRole: UserRole.admin,
        metadata: expect.objectContaining({
          source: 'admin_recorded',
          doctorName: 'Salma Ben Ali',
          transferDate: '2026-11-28',
          bankReference: 'TRF-0042',
          installmentNumber: 2,
          amount: 1000,
          hasProof: true,
          method: PaymentMethod.bank_transfer,
        }) as unknown,
      }),
    ]);
    expect(JSON.stringify(audits)).not.toMatch(/uploads|payment-proofs/);
    // Told as a confirmed transfer: the doctor's notice and the facture
    // listen to PaymentConfirmed; nothing waits on the pending desk.
    expect(emitted(events, NotificationEvents.PaymentConfirmed)).toEqual([
      expect.objectContaining({
        paymentId: payment.id,
        doctorId: 'u-doc',
        installmentNumber: 2,
        method: PaymentMethod.bank_transfer,
      }),
    ]);
    expect(emitted(events, NotificationEvents.PaymentDeclared)).toEqual([]);
  });

  it('a super admin may record; without a date the transfer is paid now', async () => {
    const { service } = setup();
    const before = Date.now();
    const payment = await service.recordBankTransfer({
      installmentId: 'i-1',
      caller: superAdmin,
      receipt,
    });
    const paidAt = (payment.paidAt as Date).getTime();
    expect(paidAt).toBeGreaterThanOrEqual(before);
    expect(paidAt).toBeLessThanOrEqual(Date.now());
    expect(payment.transactionId).toMatch(/^bank_/);
  });

  it('releases the batch for the technician exactly as a confirmed transfer does', async () => {
    const { service, events } = setup({
      batch: { id: 'b-2', status: BatchStatus.locked },
    });
    const payment = await service.recordBankTransfer({
      installmentId: 'i-1',
      caller: admin,
      receipt,
    });
    expect(unlocked).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        batchId: 'b-2',
        source: BatchUnlockSource.payment,
        actor: admin,
        paymentId: payment.id,
      }),
    );
    expect(emitted(events, NotificationEvents.BatchUnlocked)).toEqual([
      expect.objectContaining({
        batchId: 'b-2',
        fromStep: 7,
        toStep: 12,
        paymentId: payment.id,
        source: BatchUnlockSource.payment,
      }),
    ]);
  });

  it("supersedes the doctor's declaration still awaiting: cancelled by the admin, receipt kept, its desk notices resolved first", async () => {
    const { service, rows, order, audits, events } = setup({
      payments: [paymentRow()],
      orderStatus: OrderStatus.payment_review,
    });
    const payment = await service.recordBankTransfer({
      installmentId: 'i-1',
      caller: admin,
      receipt,
    });

    expect(rows.get('p-doc')).toMatchObject({
      status: PaymentRecordStatus.cancelled,
      cancelledById: 'u-admin',
      cancelledByName: 'Admin One',
      proofUrl: DOCTOR_PROOF,
    });
    // Nothing awaits any more: the partial settlement takes the order
    // out of review.
    expect(order.status).toBe(OrderStatus.payment_pending);
    expect(audits[0]).toMatchObject({
      metadata: { replacedPaymentId: 'p-doc', source: 'admin_recorded' },
    });
    expect(eventNames(events).slice(0, 2)).toEqual([
      NotificationEvents.PaymentSuperseded,
      NotificationEvents.PaymentConfirmed,
    ]);
    expect(emitted(events, NotificationEvents.PaymentSuperseded)[0]).toEqual(
      expect.objectContaining({
        subjectKey: 'installment:p-doc',
        reason: 'superseded',
        replacedBySubjectKey: `installment:${payment.id}`,
        actorId: 'u-admin',
      }),
    );
  });

  it('a second record on the paid installment is a 409 INSTALLMENT_ALREADY_PAID, nothing written', async () => {
    const { service, tx, audits, events } = setup({
      installmentStatus: InstallmentStatus.paid,
    });
    const error = await rejection(
      service.recordBankTransfer({
        installmentId: 'i-1',
        caller: admin,
        receipt,
      }),
    );
    expect(error.statusCode).toBe(409);
    expect(error.errorCode).toBe(INSTALLMENT_ALREADY_PAID);
    expect(written).not.toHaveBeenCalled();
    expect(tx.payment.create).not.toHaveBeenCalled();
    expect(audits).toHaveLength(0);
    expect(events.emit).not.toHaveBeenCalled();
  });

  it('paid by another payment while waiting on the lock: 409, the written receipt unlinked', async () => {
    const { service, tx, installment } = setup();
    tx.quoteInstallment.findUnique.mockImplementationOnce(() =>
      Promise.resolve({ ...installment, status: InstallmentStatus.paid }),
    );
    const error = await rejection(
      service.recordBankTransfer({
        installmentId: 'i-1',
        caller: admin,
        receipt,
      }),
    );
    expect(error.errorCode).toBe(INSTALLMENT_ALREADY_PAID);
    expect(removed).toHaveBeenCalledWith(ADMIN_PROOF);
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it('a card attempt still live is a 409 PAYMENT_ATTEMPT_IN_PROGRESS before the quote is accepted or a file written', async () => {
    const { service, quotations, tx } = setup({
      payments: [
        paymentRow({
          id: 'p-card',
          paymentMethod: PaymentMethod.card,
          status: PaymentRecordStatus.pending,
          proofUrl: null,
        }),
      ],
    });
    const error = await rejection(
      service.recordBankTransfer({
        installmentId: 'i-1',
        caller: admin,
        receipt,
      }),
    );
    expect(error.statusCode).toBe(409);
    expect(error.errorCode).toBe(PAYMENT_ATTEMPT_IN_PROGRESS);
    expect(quotations.approveOnFirstPayment).not.toHaveBeenCalled();
    expect(written).not.toHaveBeenCalled();
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it.each([
    ['a dentist', doctor],
    ['a designer', designer],
    ['a technician', technician],
  ])('%s gets a 403, nothing read', async (_who, caller) => {
    const { service, prisma } = setup();
    const error = await rejection(
      service.recordBankTransfer({ installmentId: 'i-1', caller, receipt }),
    );
    expect(error.statusCode).toBe(403);
    expect(prisma.quoteInstallment.findUnique).not.toHaveBeenCalled();
    expect(written).not.toHaveBeenCalled();
  });

  it('a transfer date after today is a 400 TRANSFER_DATE_IN_FUTURE, nothing written', async () => {
    const { service, tx } = setup();
    const error = await rejection(
      service.recordBankTransfer({
        installmentId: 'i-1',
        caller: admin,
        receipt,
        transferDate: '2999-01-01',
      }),
    );
    expect(error.statusCode).toBe(400);
    expect(error.errorCode).toBe(TRANSFER_ERROR.TRANSFER_DATE_IN_FUTURE);
    expect(written).not.toHaveBeenCalled();
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it('a transfer date before the order or its quote was created is a 400 TRANSFER_DATE_TOO_EARLY, nothing written', async () => {
    const { service, tx, installment, order } = setup();
    Object.assign(order, { createdAt: new Date('2026-11-10T09:00:00.000Z') });
    // The quote came later: the later of the two is the bound. 23:30 UTC
    // on the 19th is already the 20th in Tunis.
    Object.assign(installment.quotation, {
      createdAt: new Date('2026-11-19T23:30:00.000Z'),
    });
    const error = await rejection(
      service.recordBankTransfer({
        installmentId: 'i-1',
        caller: admin,
        receipt,
        // A slipped day (or year) before the quote existed.
        transferDate: '2026-11-19',
      }),
    );
    expect(error.statusCode).toBe(400);
    expect(error.errorCode).toBe(TRANSFER_ERROR.TRANSFER_DATE_TOO_EARLY);
    expect(error.details).toEqual({ earliest: '2026-11-20' });
    expect(written).not.toHaveBeenCalled();
    expect(tx.payment.create).not.toHaveBeenCalled();

    // The quote's own day is fine.
    const payment = await service.recordBankTransfer({
      installmentId: 'i-1',
      caller: admin,
      receipt,
      transferDate: '2026-11-20',
    });
    expect(payment.paidAt).toEqual(new Date('2026-11-20T11:00:00.000Z'));
  });

  it('without a receipt the admin gives the override note (400 PROOF_OVERRIDE_NOTE_REQUIRED otherwise), journaled', async () => {
    const refused = setup();
    const error = await rejection(
      refused.service.recordBankTransfer({
        installmentId: 'i-1',
        caller: admin,
      }),
    );
    expect(error.statusCode).toBe(400);
    expect(error.errorCode).toBe(TRANSFER_ERROR.PROOF_OVERRIDE_NOTE_REQUIRED);

    const { service, audits } = setup();
    const payment = await service.recordBankTransfer({
      installmentId: 'i-1',
      caller: admin,
      overrideNote: '  Relevé du 28/11 vérifié  ',
    });
    expect(written).not.toHaveBeenCalled();
    expect(payment).toMatchObject({
      status: PaymentRecordStatus.success,
      proofUrl: null,
      notes: 'Relevé du 28/11 vérifié',
    });
    expect(audits[0]).toMatchObject({
      metadata: { hasProof: false, overrideNote: 'Relevé du 28/11 vérifié' },
    });
  });

  it('applies the retenue the practitioner kept back, at the company rate', async () => {
    const { service } = setup();
    const payment = await service.recordBankTransfer({
      installmentId: 'i-1',
      caller: admin,
      receipt,
      applyWithholding: true,
    });
    // 1000 due + 1 stamp - 1 % of 1000.
    expect(payment.amount.toFixed(3)).toBe('991.000');
    expect(payment.withholdingAmount.toFixed(3)).toBe('10.000');
  });

  describe('Idempotency-Key', () => {
    it('stores the key; a repeat by the same admin answers the same row, nothing settled again', async () => {
      const { service, tx, events } = setup();
      const first = await service.recordBankTransfer({
        installmentId: 'i-1',
        caller: admin,
        receipt,
        idempotencyKey: KEY,
      });
      expect(first.declarationKey).toBe(KEY);
      tx.payment.create.mockClear();
      events.emit.mockClear();
      written.mockClear();

      const again = await service.recordBankTransfer({
        installmentId: 'i-1',
        caller: admin,
        receipt,
        idempotencyKey: KEY,
      });
      expect(again.id).toBe(first.id);
      expect(tx.payment.create).not.toHaveBeenCalled();
      expect(written).not.toHaveBeenCalled();
      expect(events.emit).not.toHaveBeenCalled();
    });

    it('a concurrent repeat that waited on the lock finds the installment paid by the first request: it answers that row (200), never 409', async () => {
      // Request 1 (same admin, same key) committed while this one waited
      // on the installment lock: its payment is there, the installment paid.
      const { service, tx, installment, events, steps } = setup({
        payments: [
          paymentRow({
            id: 'p-won',
            initiatedById: 'u-admin',
            declarationKey: KEY,
            status: PaymentRecordStatus.success,
            proofUrl: ADMIN_PROOF,
            paidAt: new Date('2026-11-28T11:00:00.000Z'),
          }),
        ],
      });
      // Read before the lock, request 1 not committed yet: no replay...
      tx.payment.findUnique.mockImplementationOnce(() => Promise.resolve(null));
      // ...and under the lock the installment is already paid.
      tx.quoteInstallment.findUnique.mockImplementation(() =>
        Promise.resolve({ ...installment, status: InstallmentStatus.paid }),
      );

      const again = await service.recordBankTransfer({
        installmentId: 'i-1',
        caller: admin,
        receipt,
        idempotencyKey: KEY,
      });

      expect(again.id).toBe('p-won');
      // The replay is looked up right after the lock, before the
      // installment is re-checked (which would be the 409).
      expect(steps).toEqual(['lock:QuoteInstallment']);
      expect(tx.quoteInstallment.findUnique).not.toHaveBeenCalled();
      expect(tx.payment.create).not.toHaveBeenCalled();
      expect(events.emit).not.toHaveBeenCalled();
      // The receipt this repeat wrote is not kept.
      expect(removed).toHaveBeenCalledWith(ADMIN_PROOF);
    });

    it('the key of another installment is a 409 TRANSFER_IDEMPOTENCY_KEY_REUSED', async () => {
      const { service } = setup({
        payments: [
          paymentRow({
            id: 'p-other',
            installmentId: 'i-9',
            initiatedById: 'u-admin',
            declarationKey: KEY,
            status: PaymentRecordStatus.success,
          }),
        ],
      });
      const error = await rejection(
        service.recordBankTransfer({
          installmentId: 'i-1',
          caller: admin,
          receipt,
          idempotencyKey: KEY,
        }),
      );
      expect(error.statusCode).toBe(409);
      expect(error.errorCode).toBe(TRANSFER_ERROR.IDEMPOTENCY_KEY_REUSED);
    });
  });

  it('expectedCash matching the cash about to be stored: recorded', async () => {
    const { service } = setup();
    const payment = await service.recordBankTransfer({
      installmentId: 'i-1',
      caller: admin,
      receipt,
      expectedCash: 1001,
    });
    expect(payment.status).toBe(PaymentRecordStatus.success);
  });

  it('expectedCash not the cash about to be stored: 409 PAYMENT_CHARGE_CHANGED before the quote is accepted, nothing written', async () => {
    const { service, tx, audits, settings, quotations } = setup();
    settings.stampDuty = d('2');
    const error = await rejection(
      service.recordBankTransfer({
        installmentId: 'i-1',
        caller: admin,
        receipt,
        expectedCash: 1001,
      }),
    );
    expect(error.statusCode).toBe(409);
    expect(error.errorCode).toBe('PAYMENT_CHARGE_CHANGED');
    expect(quotations.approveOnFirstPayment).not.toHaveBeenCalled();
    expect(written).not.toHaveBeenCalled();
    expect(tx.payment.create).not.toHaveBeenCalled();
    expect(audits).toHaveLength(0);
  });

  it('expectedCash changed between that first check and the lock: the locked check refuses, the receipt unlinked', async () => {
    const { service, tx, audits, settings } = setup();
    tx.$queryRaw.mockImplementationOnce(() => {
      settings.stampDuty = d('2');
      return Promise.resolve([]);
    });
    const error = await rejection(
      service.recordBankTransfer({
        installmentId: 'i-1',
        caller: admin,
        receipt,
        expectedCash: 1001,
      }),
    );
    expect(error.errorCode).toBe('PAYMENT_CHARGE_CHANGED');
    expect(tx.payment.create).not.toHaveBeenCalled();
    expect(audits).toHaveLength(0);
    expect(removed).toHaveBeenCalledWith(ADMIN_PROOF);
  });

  it('record-cash beside it: the cash the admin saw is recorded; another figure is a 409, nothing written', async () => {
    const ok = setup();
    await ok.service.recordCash({
      installmentId: 'i-1',
      caller: admin,
      expectedCash: 1001,
    });
    expect(ok.tx.payment.create).toHaveBeenCalledTimes(1);

    const changed = setup();
    changed.settings.stampDuty = d('2');
    const error = await rejection(
      changed.service.recordCash({
        installmentId: 'i-1',
        caller: admin,
        expectedCash: 1001,
      }),
    );
    expect(error.statusCode).toBe(409);
    expect(error.errorCode).toBe('PAYMENT_CHARGE_CHANGED');
    expect(changed.quotations.approveOnFirstPayment).not.toHaveBeenCalled();
    expect(changed.tx.payment.create).not.toHaveBeenCalled();
    expect(changed.audits).toHaveLength(0);
  });

  it('the written receipt is unlinked when the transaction fails', async () => {
    const { service, tx } = setup();
    tx.orderAuditLog.create.mockRejectedValueOnce(new Error('db down'));
    await expect(
      service.recordBankTransfer({
        installmentId: 'i-1',
        caller: admin,
        receipt,
      }),
    ).rejects.toThrow('db down');
    expect(removed).toHaveBeenCalledWith(ADMIN_PROOF);
  });
});
