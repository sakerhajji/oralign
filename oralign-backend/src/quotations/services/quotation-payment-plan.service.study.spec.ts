import {
  OrderType,
  Prisma,
  QuotationPaymentStatus,
  QuotationStatus,
  UserRole,
} from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { OrderAccessPolicy } from '../../common/access/order-access.policy';
import type { Caller } from '../../common/access/caller';
import type { PackService } from '../../packs/services/pack.service';
import type { LoyaltyService } from '../../loyalty/services/loyalty.service';
import type { ProductionEventsService } from '../../production/production-events.service';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { CompanyBillingSettingsService } from './company-billing-settings.service';
import type { QuotationPdfService } from './quotation-pdf.service';

// The PDF renderer pulls in puppeteer (ESM-only); refreshStoredPdf is stubbed.
jest.mock('./quotation-pdf.service', () => ({
  QuotationPdfService: class QuotationPdfService {},
}));

import { QuotationPaymentPlanService } from './quotation-payment-plan.service';

const admin: Caller = { userId: 'u-admin', role: UserRole.admin };
const D = (v: string | number) => new Prisma.Decimal(v);

interface OrderFacts {
  orderType?: OrderType;
  /** The study fee frozen at submission (HT); null = never frozen. */
  studyFeeHt?: Prisma.Decimal | null;
  /** The CBCT supplement snapshot (HT). */
  cbctFeeAmount?: Prisma.Decimal | null;
  /** Read by nothing here: the gift never changes the deduction. */
  welcomeGiftAppliedAt?: Date | null;
}

/**
 * A draft pack quote of an initial case, the pack at 2 000 HT, TVA 19 %.
 * `liveFee` is the study fee in the settings today.
 */
function world(
  args: {
    order?: OrderFacts;
    liveFee?: number;
    loyaltyPercent?: number;
    packCurrency?: string;
  } = {},
) {
  const quote = {
    id: 'q-1',
    orderId: 'o-1',
    quotationNumber: 'DEV-000001',
    status: QuotationStatus.draft,
    deletedAt: null,
    paymentStatus: QuotationPaymentStatus.pending,
  };
  const order = {
    doctorId: 'u-doc',
    orderType: OrderType.initial,
    studyFeeHt: D(300),
    cbctFeeAmount: null,
    ...args.order,
  };
  const db = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    $transaction: jest.fn(),
    quotation: {
      findUnique: jest.fn(({ include }: { include?: object }) =>
        Promise.resolve(include ? { ...quote, order } : quote),
      ),
      update: jest.fn(({ data }: { data: object }) =>
        Promise.resolve({ ...quote, ...data }),
      ),
    },
    quoteInstallment: { deleteMany: jest.fn().mockResolvedValue({}) },
    quoteStepBatch: {
      deleteMany: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
    },
    payment: { groupBy: jest.fn().mockResolvedValue([]) },
    orderAuditLog: { create: jest.fn().mockResolvedValue({}) },
  };
  db.$transaction.mockImplementation((run: (tx: typeof db) => unknown) =>
    run(db),
  );
  const packs = {
    getActivePriceForQuote: jest.fn().mockResolvedValue({
      pack: { id: 'p-1', name: 'Pack Confort', maxStepsPerArch: 40 },
      price: { price: D('2000.000'), currency: args.packCurrency ?? 'TND' },
    }),
  };
  const loyalty = {
    activeRewardFor: jest.fn().mockResolvedValue({
      discountPercent: args.loyaltyPercent ?? 0,
      sourceYear: 2026,
      sourceQuarter: 3,
    }),
  };
  const settings = {
    getActive: jest.fn().mockResolvedValue({
      defaultTvaRate: 19,
      defaultTreatmentFee: D(args.liveFee ?? 300),
      defaultCurrency: 'TND',
    }),
  };
  const service = new QuotationPaymentPlanService(
    db as unknown as PrismaService,
    {} as OrderAccessPolicy,
    packs as unknown as PackService,
    loyalty as unknown as LoyaltyService,
    {} as ProductionEventsService,
    { emit: jest.fn() } as unknown as EventEmitter2,
    settings as unknown as CompanyBillingSettingsService,
    {
      refreshStoredPdf: jest.fn((q: unknown) => Promise.resolve(q)),
    } as unknown as QuotationPdfService,
  );
  /** The data of the n-th quote write. */
  const written = (n = 0) =>
    (db.quotation.update.mock.calls[n][0] as { data: Record<string, unknown> })
      .data;
  return { service, written };
}

const deductionOf = (data: Record<string, unknown>) =>
  (data.studyDeductionHt as Prisma.Decimal | null)?.toFixed(3) ?? null;

describe('QuotationPaymentPlanService.attachPack — the study is deducted from the pack', () => {
  // The owner's table (2026-12-14), pack 2 000 HT. Only the study's
  // initial value counts: what was paid (0 for a gift) never does.
  it.each([
    ['standard study', { studyFeeHt: D(300) }, 1700],
    ['study with CBCT', { studyFeeHt: D(300), cbctFeeAmount: D(50) }, 1650],
    [
      'study offered',
      { studyFeeHt: D(300), welcomeGiftAppliedAt: new Date() },
      1700,
    ],
    [
      'study and CBCT offered',
      {
        studyFeeHt: D(300),
        cbctFeeAmount: D(50),
        welcomeGiftAppliedAt: new Date(),
      },
      1650,
    ],
    [
      'study offered, CBCT paid',
      { studyFeeHt: D(300), cbctFeeAmount: D(50) },
      1650,
    ],
  ])('%s: pack to pay %s HT', async (_label, order: OrderFacts, packHt) => {
    const { service, written } = world({ order });

    await service.attachPack('q-1', { packId: 'p-1' }, admin);

    const data = written();
    // The initial pack price stays visible; TVA comes on the net.
    expect(data).toMatchObject({
      treatmentFees: 2000,
      subTotalHt: packHt,
      totalTtc: Math.round(packHt * 1190) / 1000,
    });
    expect(deductionOf(data)).toBe((2000 - packHt).toFixed(3));
  });

  it('applies the loyalty remise to the initial pack price, then deducts the study', async () => {
    const { service, written } = world({
      order: { studyFeeHt: D(300) },
      loyaltyPercent: 10,
    });

    await service.attachPack('q-1', { packId: 'p-1' }, admin);

    // 2 000 - 200 (10 %) - 300 = 1 500 HT -> 1 785 TTC.
    expect(written()).toMatchObject({
      treatmentFees: 2000,
      discountAmount: 200,
      subTotalHt: 1500,
      totalTtc: 1785,
    });
    expect(deductionOf(written())).toBe('300.000');
  });

  it('keeps the value frozen at submission when the tariff changed since', async () => {
    const { service, written } = world({
      order: { studyFeeHt: D(300) },
      liveFee: 450,
    });

    await service.attachPack('q-1', { packId: 'p-1' }, admin);

    expect(deductionOf(written())).toBe('300.000');
  });

  it('deducts once: a re-attach derives the deduction again, never stacks it', async () => {
    const { service, written } = world({ order: { studyFeeHt: D(300) } });

    await service.attachPack('q-1', { packId: 'p-1' }, admin);
    await service.attachPack('q-1', { packId: 'p-1' }, admin);

    expect(deductionOf(written(1))).toBe('300.000');
    expect(written(1)).toMatchObject({ subTotalHt: 1700 });
  });

  it('deducts nothing on a supplemental request (it is not a study)', async () => {
    const { service, written } = world({
      order: { orderType: OrderType.additional_aligners, studyFeeHt: null },
    });

    await service.attachPack('q-1', { packId: 'p-1' }, admin);

    expect(deductionOf(written())).toBeNull();
    expect(written()).toMatchObject({ subTotalHt: 2000 });
  });

  it('never takes the pack below 0', async () => {
    const { service, written } = world({
      order: { studyFeeHt: D(2500) },
    });

    await service.attachPack('q-1', { packId: 'p-1' }, admin);

    expect(deductionOf(written())).toBe('2000.000');
    expect(written()).toMatchObject({ subTotalHt: 0, totalTtc: 0 });
  });

  it('never deducts across currencies', async () => {
    const { service, written } = world({ packCurrency: 'EUR' });

    await service.attachPack('q-1', { packId: 'p-1' }, admin);

    expect(deductionOf(written())).toBeNull();
  });
});
