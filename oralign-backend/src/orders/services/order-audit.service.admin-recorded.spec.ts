import {
  PaymentMethod,
  PaymentPurpose,
  PaymentRecordStatus,
  Prisma,
  UserRole,
} from '@prisma/client';
import type { OrderAccessPolicy } from '../../common/access/order-access.policy';
import type { Caller } from '../../common/access/caller';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  metadataForReader,
  OrderAuditService,
  paymentHistoryCoverage,
} from './order-audit.service';

/** The history of a transfer an admin recorded (record-bank-transfer). */

const dentist: Caller = { userId: 'u-doc', role: UserRole.dentist };
const admin: Caller = { userId: 'u-admin', role: UserRole.admin };

const at = (minute: number) => new Date(Date.UTC(2026, 10, 27, 9, minute, 0));

const log = (
  id: string,
  action: string,
  over: Partial<{
    paymentId: string | null;
    metadata: Record<string, unknown> | null;
    createdAt: Date;
  }> = {},
) => ({
  id,
  actorId: 'u-admin',
  actorName: 'Admin One',
  actorRole: UserRole.admin,
  action,
  changes: null,
  metadata: over.metadata ?? null,
  paymentId: over.paymentId ?? null,
  createdAt: over.createdAt ?? at(30),
});

const payment = (
  id: string,
  status: PaymentRecordStatus,
  over: Record<string, unknown> = {},
) => ({
  id,
  status,
  paymentMethod: PaymentMethod.bank_transfer,
  purpose: PaymentPurpose.installment,
  amount: new Prisma.Decimal('500.000'),
  currency: 'TND',
  createdAt: at(1),
  updatedAt: at(20),
  paidAt: status === PaymentRecordStatus.success ? at(10) : null,
  rejectedAt: status === PaymentRecordStatus.rejected ? at(12) : null,
  rejectionReason:
    status === PaymentRecordStatus.rejected ? 'Montant illisible' : null,
  installment: { installmentNumber: 2 },
  initiatedById: 'u-doc',
  initiatedBy: { fullName: 'Dr Salma', role: UserRole.dentist },
  confirmedById: null,
  confirmedBy: null,
  rejectedById: null,
  rejectedBy: null,
  ...over,
});

function makeService(data: {
  logs?: ReturnType<typeof log>[];
  payments?: ReturnType<typeof payment>[];
  batches?: Record<string, unknown>[];
}) {
  const findQuotation = jest.fn().mockResolvedValue(
    data.batches
      ? {
          id: 'q1',
          quotationNumber: 'DEV-1',
          status: 'approved',
          totalTtc: 1000,
          currency: 'TND',
          createdAt: at(0),
          sentAt: null,
          approvedAt: null,
          rejectedAt: null,
          rejectionReason: null,
          createdById: null,
          createdByName: null,
          createdBy: null,
          approvedById: null,
          approvedBy: null,
          rejectedById: null,
          rejectedBy: null,
          stepBatches: data.batches,
        }
      : null,
  );
  const prisma = {
    orderAuditLog: {
      findMany: jest.fn().mockResolvedValue(data.logs ?? []),
    },
    treatmentPlan: { findMany: jest.fn().mockResolvedValue([]) },
    quotation: { findFirst: findQuotation },
    payment: { findMany: jest.fn().mockResolvedValue(data.payments ?? []) },
  };
  const access = {
    requireReadable: jest.fn().mockResolvedValue(undefined),
  } as unknown as OrderAccessPolicy;
  return {
    service: new OrderAuditService(prisma as unknown as PrismaService, access),
    prisma,
    findQuotation,
  };
}

const actions = (entries: { action: string; id: string }[]) =>
  entries.map((entry) => `${entry.action}:${entry.id}`).sort();

/**
 * A transfer an admin recorded (record-bank-transfer) is ONE
 * payment_confirmed row with metadata.source admin_recorded: it starts and
 * ends its payment, so no derived « started » twin shows beside it, and the
 * doctor declaration it superseded ends there (no derived cancel). The bank
 * reference the admin typed stays with staff.
 */
describe('OrderAuditService.list: a transfer an admin recorded', () => {
  const recordedMeta = {
    source: 'admin_recorded',
    doctorName: 'Dr Salma',
    transferDate: '2026-11-26',
    bankReference: 'TRF-0042',
    hasProof: true,
    installmentNumber: 2,
  };

  it('shows its one row: no derived started / succeeded twin', async () => {
    const { service } = makeService({
      logs: [
        log('l1', 'payment_confirmed', {
          paymentId: 'p1',
          metadata: recordedMeta,
        }),
      ],
      payments: [
        payment('p1', PaymentRecordStatus.success, {
          initiatedById: 'u-admin',
          initiatedBy: { fullName: 'Admin One', role: UserRole.admin },
        }),
      ],
    });

    const history = await service.list('o1', admin);

    expect(actions(history)).toEqual(['payment_confirmed:l1']);
    expect(history[0].metadata).toMatchObject(recordedMeta);
  });

  it('the declaration it superseded ends on that row: no derived cancel twin', async () => {
    const { service } = makeService({
      logs: [
        log('l1', 'payment_transfer_declared', { paymentId: 'p-doc' }),
        log('l2', 'payment_confirmed', {
          paymentId: 'p-adm',
          metadata: { ...recordedMeta, replacedPaymentId: 'p-doc' },
        }),
      ],
      payments: [
        payment('p-doc', PaymentRecordStatus.cancelled),
        payment('p-adm', PaymentRecordStatus.success),
      ],
    });

    const history = await service.list('o1', admin);

    expect(actions(history)).toEqual([
      'payment_confirmed:l2',
      'payment_transfer_declared:l1',
    ]);
  });

  it('the doctor reads who recorded it, the date and the bank reference, never a note', async () => {
    const { service } = makeService({
      logs: [
        log('l1', 'payment_confirmed', {
          paymentId: 'p1',
          metadata: { ...recordedMeta, overrideNote: 'Relevé vu' },
        }),
      ],
      payments: [payment('p1', PaymentRecordStatus.success)],
    });

    const [entry] = await service.list('o1', dentist);

    expect(entry.metadata).toMatchObject({
      source: 'admin_recorded',
      doctorName: 'Dr Salma',
      transferDate: '2026-11-26',
      // His own transfer's reference: on the payment and the facture too.
      bankReference: 'TRF-0042',
    });
    expect(entry.metadata).not.toHaveProperty('overrideNote');
  });

  it('paymentHistoryCoverage: an ordinary confirmation does not count as a start', () => {
    const coverage = paymentHistoryCoverage([
      { action: 'payment_confirmed', paymentId: 'p1', metadata: {} },
      {
        action: 'payment_confirmed',
        paymentId: 'p2',
        metadata: { source: 'admin_recorded', replacedPaymentId: 'p0' },
      },
    ]);
    expect([...coverage.started]).toEqual(['p2']);
    expect(coverage.ended.get('p0')?.has('payment_transfer_withdrawn')).toBe(
      true,
    );
    expect(coverage.ended.get('p1')?.has('payment_confirmed')).toBe(true);
  });
});

describe('metadataForReader: a recorded transfer', () => {
  it('the bank reference is read by staff and by the doctor (his transfer, on his facture); the note by staff only', () => {
    const meta = {
      source: 'admin_recorded',
      bankReference: 'TRF-1',
      overrideNote: 'Relevé vu',
    };
    expect(metadataForReader('payment_confirmed', meta, true)).toBe(meta);
    expect(metadataForReader('treatment_fee_confirmed', meta, false)).toEqual({
      source: 'admin_recorded',
      bankReference: 'TRF-1',
    });
  });
});
