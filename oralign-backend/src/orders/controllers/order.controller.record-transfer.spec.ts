import {
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';
import { TRANSFER_ERROR } from '../../common/exceptions/domain-error-codes';
import { AllExceptionsFilter } from '../../common/exceptions/exception.filter';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

// The controller's services pull in the Puppeteer PDF renderer (ESM-only)
// and the media pipeline. This route reaches only TreatmentFeeService,
// mocked below: each service is an empty DI token.
jest.mock('../services/order.service', () => ({
  OrderService: class OrderService {},
}));
jest.mock('../services/order-files.service', () => ({
  OrderFilesService: class OrderFilesService {},
}));
jest.mock('../services/order-export.service', () => ({
  OrderExportService: class OrderExportService {},
}));
jest.mock('../services/chunked-upload.service', () => ({
  ChunkedUploadService: class ChunkedUploadService {},
}));
jest.mock('../services/order-audit.service', () => ({
  OrderAuditService: class OrderAuditService {},
}));
jest.mock('../services/treatment-fee.service', () => ({
  TreatmentFeeService: class TreatmentFeeService {},
}));

import { RECEIPT_MAX_BYTES } from '../../payments/receipt-file';
import { ChunkedUploadService } from '../services/chunked-upload.service';
import { OrderAuditService } from '../services/order-audit.service';
import { OrderExportService } from '../services/order-export.service';
import { OrderFilesService } from '../services/order-files.service';
import { OrderService } from '../services/order.service';
import { TreatmentFeeService } from '../services/treatment-fee.service';
import { OrderController } from './order.controller';

const asUser = (sub: string, role: UserRole) =>
  ({ sub, role, email: `${sub}@example.com` }) as JwtPayload;

/** The stable errorCode of an error answer. */
const errorCodeOf = (res: { body: unknown }) =>
  (res.body as { errorCode?: string }).errorCode;

/**
 * POST /orders/:id/treatment-fee/record-bank-transfer over HTTP: the real
 * controller, receipt interceptor, validation pipe, roles guard and
 * exception filter; the JWT check is a fixed caller, the service a mock.
 */
describe('OrderController treatment-fee record-bank-transfer over HTTP', () => {
  let app: INestApplication<App>;
  let caller = asUser('u-admin', UserRole.admin);
  const recordTreatmentFeeTransfer = jest.fn();
  const url = '/api/orders/o-1/treatment-fee/record-bank-transfer';
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OrderController],
      providers: [
        { provide: OrderService, useValue: {} },
        { provide: OrderFilesService, useValue: {} },
        { provide: OrderExportService, useValue: {} },
        { provide: ChunkedUploadService, useValue: {} },
        { provide: OrderAuditService, useValue: {} },
        {
          provide: TreatmentFeeService,
          useValue: { recordTreatmentFeeTransfer },
        },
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
    recordTreatmentFeeTransfer.mockReset().mockResolvedValue({ id: 'o-1' });
  });

  const server = () => app.getHttpServer();

  it('hands the order, the admin, the in-memory receipt and the fields to the service', async () => {
    const res = await request(server())
      .post(url)
      .set('Idempotency-Key', 'fee-key-0001')
      .field('bankReference', 'TRF-0077')
      .field('transferDate', '2026-11-28')
      .field('applyWithholding', 'false')
      .attach('proof', png, { filename: 'recu.png', contentType: 'image/png' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: 'o-1' });
    const [id, who, args] = recordTreatmentFeeTransfer.mock.calls[0] as [
      string,
      unknown,
      { receipt: { buffer: Buffer } } & Record<string, unknown>,
    ];
    expect(id).toBe('o-1');
    expect(who).toEqual({ userId: 'u-admin', role: UserRole.admin });
    expect(args.receipt.buffer.equals(png)).toBe(true);
    expect(args.receipt).not.toHaveProperty('path');
    expect(args).toMatchObject({
      bankReference: 'TRF-0077',
      transferDate: '2026-11-28',
      applyWithholding: false,
      idempotencyKey: 'fee-key-0001',
    });
  });

  it('without a file the service decides (receipt null, note passed)', async () => {
    const res = await request(server())
      .post(url)
      .field('overrideNote', 'Relevé vu');
    expect(res.status).toBe(200);
    const [, , args] = recordTreatmentFeeTransfer.mock.calls[0] as [
      string,
      unknown,
      Record<string, unknown>,
    ];
    expect(args).toMatchObject({
      receipt: null,
      overrideNote: 'Relevé vu',
      idempotencyKey: undefined,
    });
  });

  it.each([UserRole.dentist, UserRole.designer, UserRole.technician])(
    'is closed to a %s (403), the service never reached',
    async (role) => {
      caller = asUser('u-x', role);
      const res = await request(server()).post(url).attach('proof', png, {
        filename: 'recu.png',
        contentType: 'image/png',
      });
      expect(res.status).toBe(403);
      expect(recordTreatmentFeeTransfer).not.toHaveBeenCalled();
    },
  );

  it.each(['28/11/2026', '2026-13-01', 'today'])(
    'a malformed transferDate (%s) is a 400 before the service',
    async (transferDate) => {
      const res = await request(server())
        .post(url)
        .field('transferDate', transferDate);
      expect(res.status).toBe(400);
      expect(recordTreatmentFeeTransfer).not.toHaveBeenCalled();
    },
  );

  it('a receipt over 10 MB is a 400 RECEIPT_TOO_LARGE', async () => {
    const res = await request(server())
      .post(url)
      .attach('proof', Buffer.alloc(RECEIPT_MAX_BYTES + 1, 0x20), {
        filename: 'big.png',
        contentType: 'image/png',
      });
    expect(res.status).toBe(400);
    expect(errorCodeOf(res)).toBe(TRANSFER_ERROR.RECEIPT_TOO_LARGE);
    expect(recordTreatmentFeeTransfer).not.toHaveBeenCalled();
  });

  it('passes expectedCash and amountSource (D3, D4) to the service', async () => {
    const res = await request(server())
      .post(url)
      .field('overrideNote', 'Relevé vu')
      .field('expectedCash', '417.5')
      .field('amountSource', 'refused_declaration');
    expect(res.status).toBe(200);
    const [, , args] = recordTreatmentFeeTransfer.mock.calls[0] as [
      string,
      unknown,
      Record<string, unknown>,
    ];
    expect(args).toMatchObject({
      expectedCash: 417.5,
      amountSource: 'refused_declaration',
    });
  });

  it('omitted, both stay undefined (live amounts, no cash check)', async () => {
    const res = await request(server())
      .post(url)
      .field('overrideNote', 'Relevé vu');
    expect(res.status).toBe(200);
    const [, , args] = recordTreatmentFeeTransfer.mock.calls[0] as [
      string,
      unknown,
      Record<string, unknown>,
    ];
    expect(args.expectedCash).toBeUndefined();
    expect(args.amountSource).toBeUndefined();
  });

  it.each([
    ['amountSource', 'declared'],
    ['expectedCash', '1.0001'],
    ['expectedCash', '-5'],
  ])('refuses %s %p (400) before the service', async (field, value) => {
    const res = await request(server()).post(url).field(field, value);
    expect(res.status).toBe(400);
    expect(recordTreatmentFeeTransfer).not.toHaveBeenCalled();
  });
});
