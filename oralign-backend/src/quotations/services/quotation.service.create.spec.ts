import {
  OrderType,
  QuotationStatus,
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
  UserRole,
} from '@prisma/client';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { PrismaService } from '../../prisma/prisma.service';
import type { OrderAccessPolicy } from '../../common/access/order-access.policy';
import type { Caller } from '../../common/access/caller';
import type { CompanyBillingSettingsService } from './company-billing-settings.service';
import type { QuotationPaymentPlanService } from './quotation-payment-plan.service';
import type { QuotationPdfService } from './quotation-pdf.service';
import {
  QUOTABLE_ORDER_SELECT,
  QUOTATION_ELIGIBILITY_ERROR,
  type QuotableOrder,
} from '../quotation-eligibility';

// The PDF renderer pulls in puppeteer (ESM-only); creation never renders.
jest.mock('./quotation-pdf.service', () => ({
  QuotationPdfService: class QuotationPdfService {},
}));

import { QuotationService } from './quotation.service';

const admin: Caller = { userId: 'u-admin', role: UserRole.admin };

function makeService(order: QuotableOrder | null) {
  const prisma = {
    dentalOrder: { findUnique: jest.fn().mockResolvedValue(order) },
    quotation: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }: { data: object }) =>
        Promise.resolve({ id: 'q-1', ...data }),
      ),
    },
    user: { findUnique: jest.fn().mockResolvedValue({ fullName: 'Admin' }) },
  };
  const settings = {
    requireActive: jest.fn().mockResolvedValue({
      defaultCurrency: 'TND',
      defaultTvaRate: 19,
      defaultTreatmentFee: 0,
    }),
  };
  const service = new QuotationService(
    prisma as unknown as PrismaService,
    {
      requireReadable: jest.fn().mockResolvedValue({ id: 'o-1' }),
    } as unknown as OrderAccessPolicy,
    settings as unknown as CompanyBillingSettingsService,
    {} as QuotationPaymentPlanService,
    {} as QuotationPdfService,
    { emit: jest.fn() } as unknown as EventEmitter2,
  );
  return { service, prisma };
}

const supplemental = (
  orderType: OrderType,
  coverageStatus: SupplementalCoverageStatus,
): QuotableOrder => ({
  orderType,
  supplementalRequest: {
    reviewStatus: SupplementalReviewStatus.approved,
    coverageStatus,
  },
});

describe('QuotationService.create — supplemental requests', () => {
  it.each([
    OrderType.replacement,
    OrderType.transfer_template,
    OrderType.additional_aligners,
  ])(
    'refuses an approved chargeable %s: it is priced and paid on the fee rails (400, nothing created)',
    async (orderType) => {
      const { service, prisma } = makeService(
        supplemental(orderType, SupplementalCoverageStatus.chargeable),
      );

      await expect(service.create('o-1', {}, admin)).rejects.toMatchObject({
        statusCode: 400,
        errorCode: QUOTATION_ELIGIBILITY_ERROR.SUPPLEMENTAL_NOT_QUOTABLE,
      });
      expect(prisma.dentalOrder.findUnique).toHaveBeenCalledWith({
        where: { id: 'o-1' },
        select: QUOTABLE_ORDER_SELECT,
      });
      expect(prisma.quotation.create).not.toHaveBeenCalled();
    },
  );

  it('refuses an included refinement: it is free (400, nothing created)', async () => {
    const { service, prisma } = makeService(
      supplemental(
        OrderType.additional_aligners,
        SupplementalCoverageStatus.included,
      ),
    );

    await expect(service.create('o-1', {}, admin)).rejects.toMatchObject({
      statusCode: 400,
      errorCode: QUOTATION_ELIGIBILITY_ERROR.SUPPLEMENTAL_NOT_QUOTABLE,
    });
    expect(prisma.quotation.create).not.toHaveBeenCalled();
  });

  it('keeps quoting initial cases as before', async () => {
    const { service, prisma } = makeService({
      orderType: OrderType.initial,
      supplementalRequest: null,
    });

    await expect(service.create('o-1', {}, admin)).resolves.toMatchObject({
      id: 'q-1',
      orderId: 'o-1',
      status: QuotationStatus.draft,
    });
    expect(prisma.quotation.create).toHaveBeenCalledTimes(1);
  });
});

describe('QuotationService.create — prices are HT, TVA on top', () => {
  const initial: QuotableOrder = {
    orderType: OrderType.initial,
    supplementalRequest: null,
  };
  const createdData = (prisma: ReturnType<typeof makeService>['prisma']) =>
    (prisma.quotation.create.mock.calls[0] as [{ data: object }])[0]
      .data as Record<string, unknown>;

  it('marks the quote HT and adds the company TVA on top: 1 000 -> 1 190', async () => {
    const { service, prisma } = makeService(initial);

    await service.create('o-1', { treatmentFees: 1000 }, admin);

    expect(createdData(prisma)).toMatchObject({
      pricesIncludeTax: false,
      tvaRate: 19,
      subTotalHt: 1000,
      tvaAmount: 190,
      totalTtc: 1190,
    });
  });

  it('rounds the TVA half-up to the millime, per the rate it is given (3 decimals)', async () => {
    const { service, prisma } = makeService(initial);

    await service.create(
      'o-1',
      { treatmentFees: 1690, deliveryFees: 0.35, tvaRate: 7.5 },
      admin,
    );

    // 1 690.350 HT @ 7.5 % = 126.77625 -> 126.776; TTC 1 817.126.
    expect(createdData(prisma)).toMatchObject({
      pricesIncludeTax: false,
      tvaRate: 7.5,
      subTotalHt: 1690.35,
      tvaAmount: 126.776,
      totalTtc: 1817.126,
    });
  });
});
