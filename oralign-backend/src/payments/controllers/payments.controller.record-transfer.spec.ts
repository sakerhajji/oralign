import {
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, UserRole } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';
import { TRANSFER_ERROR } from '../../common/exceptions/domain-error-codes';
import { AllExceptionsFilter } from '../../common/exceptions/exception.filter';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

// QuotationService's production module imports the Puppeteer PDF renderer,
// which is ESM-only. This route never reaches it.
jest.mock('../../quotations/services/quotation.service', () => ({
  QuotationService: class QuotationService {},
}));

import { RECEIPT_MAX_BYTES } from '../receipt-file';
import { ClicToPayPaymentsService } from '../services/clictopay-payments.service';
import { PaymentPractitionersService } from '../services/payment-practitioners.service';
import { PaymentsService } from '../services/payments.service';
import { PaymentsSummaryService } from '../services/payments-summary.service';
import { PaymentsController } from './payments.controller';

const asUser = (sub: string, role: UserRole) =>
  ({ sub, role, email: `${sub}@example.com` }) as JwtPayload;

/** The stable errorCode of an error answer. */
const errorCodeOf = (res: { body: unknown }) =>
  (res.body as { errorCode?: string }).errorCode;

/** The first argument of a mock's first call. */
const firstArg = (fn: jest.Mock) =>
  (fn.mock.calls[0] as [Record<string, unknown>])[0];

/** The installment payment the admin's record settles, as Prisma returns it. */
const recorded = {
  id: 'p-1',
  amount: new Prisma.Decimal('1001.000'),
  withholdingRate: null,
  withholdingAmount: new Prisma.Decimal('0'),
  stampAmount: new Prisma.Decimal('1.000'),
  status: 'success',
  transactionId: 'TRF-0042',
  proofUrl: '/uploads/orders/o-1/payment-proofs/admin.pdf',
  notes: null,
  initiatedById: 'u-admin',
  confirmedById: 'u-admin',
  declarationKey: 'rec-key-0001',
  paidAt: new Date('2026-11-28T11:00:00.000Z'),
  withholdingThreshold: null,
};

/**
 * POST admin/quotations/:q/installments/:i/record-bank-transfer over HTTP:
 * the real controller, receipt interceptor, validation pipe, roles guard
 * and exception filter; the JWT check is a fixed caller, the service a mock.
 */
describe('PaymentsController record-bank-transfer over HTTP', () => {
  let app: INestApplication<App>;
  let caller = asUser('u-admin', UserRole.admin);
  const recordBankTransfer = jest.fn();
  const url = '/api/admin/quotations/q-1/installments/i-1/record-bank-transfer';
  const pdf = Buffer.from('%PDF-1.4 receipt');

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PaymentsController],
      providers: [
        { provide: PaymentsSummaryService, useValue: {} },
        { provide: PaymentPractitionersService, useValue: {} },
        { provide: ClicToPayPaymentsService, useValue: {} },
        { provide: PaymentsService, useValue: { recordBankTransfer } },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: JwtPayload }>().user =
            caller;
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    caller = asUser('u-admin', UserRole.admin);
    recordBankTransfer.mockReset().mockResolvedValue(recorded);
  });

  const server = () => app.getHttpServer();

  it('hands the in-memory receipt, the key, the date, the reference and the retenue to the service', async () => {
    const res = await request(server())
      .post(url)
      .set('Idempotency-Key', 'rec-key-0001')
      .field('bankReference', 'TRF-0042')
      .field('transferDate', '2026-11-28')
      .field('applyWithholding', 'true')
      .attach('proofFile', pdf, {
        filename: 'recu.pdf',
        contentType: 'application/pdf',
      });
    expect(res.status).toBe(200);
    const args = firstArg(recordBankTransfer) as {
      receipt: { buffer: Buffer };
    } & Record<string, unknown>;
    // memoryStorage: the bytes, never a path on disk.
    expect(Buffer.isBuffer(args.receipt.buffer)).toBe(true);
    expect(args.receipt.buffer.equals(pdf)).toBe(true);
    expect(args.receipt).not.toHaveProperty('path');
    expect(args).toMatchObject({
      installmentId: 'i-1',
      caller: { userId: 'u-admin', role: UserRole.admin },
      idempotencyKey: 'rec-key-0001',
      bankReference: 'TRF-0042',
      transferDate: '2026-11-28',
      applyWithholding: true,
    });
    // The admin reads the row with its staff columns.
    expect(res.body).toMatchObject({
      id: 'p-1',
      status: 'success',
      hasProof: true,
      declarationKey: 'rec-key-0001',
    });
  });

  it('"false" stays false (never the implicit-conversion true)', async () => {
    await request(server())
      .post(url)
      .field('applyWithholding', 'false')
      .field('overrideNote', 'Relevé vu');
    expect(firstArg(recordBankTransfer)).toMatchObject({
      applyWithholding: false,
      overrideNote: 'Relevé vu',
      receipt: null,
    });
  });

  it('hands expectedCash (a multipart string) to the service as a number', async () => {
    await request(server())
      .post(url)
      .field('overrideNote', 'Relevé vu')
      .field('expectedCash', '991');
    expect(firstArg(recordBankTransfer)).toMatchObject({ expectedCash: 991 });
  });

  it('a super_admin may record too', async () => {
    caller = asUser('u-root', UserRole.super_admin);
    const res = await request(server()).post(url).field('overrideNote', 'ok');
    expect(res.status).toBe(200);
  });

  it.each([UserRole.dentist, UserRole.designer, UserRole.technician])(
    'is closed to a %s (403), the service never reached',
    async (role) => {
      caller = asUser('u-x', role);
      const res = await request(server()).post(url).attach('proofFile', pdf, {
        filename: 'recu.pdf',
        contentType: 'application/pdf',
      });
      expect(res.status).toBe(403);
      expect(recordBankTransfer).not.toHaveBeenCalled();
    },
  );

  it.each(['28/11/2026', '2026-02-30', '2026-11-2', 'yesterday'])(
    'a malformed transferDate (%s) is a 400 before the service',
    async (transferDate) => {
      const res = await request(server())
        .post(url)
        .field('transferDate', transferDate);
      expect(res.status).toBe(400);
      expect(recordBankTransfer).not.toHaveBeenCalled();
    },
  );

  it('a bank reference over 120 characters or an unknown field is a 400', async () => {
    for (const [name, value] of [
      ['bankReference', 'R'.repeat(121)],
      ['amount', '5'],
    ]) {
      const res = await request(server()).post(url).field(name, value);
      expect(res.status).toBe(400);
    }
    expect(recordBankTransfer).not.toHaveBeenCalled();
  });

  it('a receipt over 10 MB is a 400 RECEIPT_TOO_LARGE, never a 413 or a 500', async () => {
    const res = await request(server())
      .post(url)
      .attach('proofFile', Buffer.alloc(RECEIPT_MAX_BYTES + 1, 0x20), {
        filename: 'big.pdf',
        contentType: 'application/pdf',
      });
    expect(res.status).toBe(400);
    expect(errorCodeOf(res)).toBe(TRANSFER_ERROR.RECEIPT_TOO_LARGE);
    expect(recordBankTransfer).not.toHaveBeenCalled();
  });
});
