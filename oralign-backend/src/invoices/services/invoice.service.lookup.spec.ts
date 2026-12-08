import { InvoiceStatus, Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { CompanyBillingSettingsService } from '../../quotations/services/company-billing-settings.service';
import { InvoiceService } from './invoice.service';

/**
 * The customer lookup of the invoice form (GET …/clients, C12): each order
 * carries what an HT facture needs, the quote's HT basis, the HT already
 * invoiced against the quote, and the fee's snapshot rate.
 */

const D = (v: string | number) => new Prisma.Decimal(v);

function doctorWith(order: Record<string, unknown>) {
  return {
    id: 'doc-1',
    fullName: 'Dr Amel',
    email: 'amel@clinic.tn',
    phone: null,
    dentistProfile: null,
    doctorOrders: [
      {
        id: 'o-1',
        orderCode: 'ORD-001',
        status: 'in_treatment',
        createdAt: new Date('2026-12-05T00:00:00.000Z'),
        patientId: 'pat-1',
        patient: { fullName: 'Sami' },
        treatmentFeeAmount: null,
        treatmentFeeWithholdingAmount: null,
        treatmentFeeStampAmount: null,
        treatmentFeeTvaRate: null,
        quotation: null,
        invoices: [],
        ...order,
      },
    ],
  };
}

function makeService(rows: unknown[]) {
  const prisma = {
    user: { findMany: jest.fn().mockResolvedValue(rows) },
  };
  const service = new InvoiceService(
    prisma as unknown as PrismaService,
    {} as unknown as CompanyBillingSettingsService,
  );
  return { service, prisma };
}

type LookupQuery = {
  select: {
    doctorOrders: {
      select: {
        treatmentFeeTvaRate: unknown;
        quotation: { select: Record<string, unknown> };
        invoices: { select: Record<string, unknown> };
      };
    };
  };
};

describe('InvoiceService.searchPractitioners (C12 lookup fields)', () => {
  it('reads the quote HT basis, the invoices HT and the fee snapshot rate', async () => {
    const { service, prisma } = makeService([doctorWith({})]);
    await service.searchPractitioners('amel');
    const [[query]] = prisma.user.findMany.mock.calls as [[LookupQuery]];
    const orders = query.select.doctorOrders.select;
    expect(orders.treatmentFeeTvaRate).toBe(true);
    expect(orders.quotation.select).toMatchObject({
      subTotalHt: true,
      tvaRate: true,
      pricesIncludeTax: true,
    });
    expect(orders.invoices.select).toMatchObject({
      subTotalHt: true,
      status: true,
    });
  });

  it('an HT quote: its subTotalHt, rate and basis; the HT already invoiced on it, fee factures left out', async () => {
    const { service } = makeService([
      doctorWith({
        // Fee paid at 19 % (snapshot), 300 + 50 HT -> 416.5 + 1 stamp.
        treatmentFeeAmount: D('417.500'),
        treatmentFeeStampAmount: D('1.000'),
        treatmentFeeTvaRate: D('19.000'),
        quotation: {
          id: 'q-1',
          totalTtc: 2380,
          subTotalHt: 2000,
          tvaRate: 19,
          pricesIncludeTax: false,
          packName: 'Pack Confort',
          status: 'approved',
          deletedAt: null,
        },
        invoices: [
          {
            totalTtc: D('417.500'),
            subTotalHt: D('350.000'),
            stampDuty: D('1.000'),
            status: InvoiceStatus.paid,
            treatmentFeeOrderId: 'o-1',
          },
          {
            totalTtc: D('1191.000'),
            subTotalHt: D('1000.000'),
            stampDuty: D('1.000'),
            status: InvoiceStatus.paid,
            treatmentFeeOrderId: null,
          },
          {
            totalTtc: D('596.000'),
            subTotalHt: D('500.000'),
            stampDuty: D('1.000'),
            status: InvoiceStatus.issued,
            treatmentFeeOrderId: null,
          },
        ],
      }),
    ]);
    const res = await service.searchPractitioners('amel');
    expect(res.data[0].orders[0]).toMatchObject({
      treatmentFeeTvaRate: 19,
      treatmentFeeDue: 416.5,
      quotation: {
        id: 'q-1',
        totalTtc: 2380,
        subTotalHt: 2000,
        tvaRate: 19,
        pricesIncludeTax: false,
      },
      quoteInvoicedTotal: 1785,
      quoteInvoicedHt: 1500,
      feeInvoicedTotal: 416.5,
    });
  });

  it('a legacy quote and fee: pricesIncludeTax null, no snapshot rate, nothing invoiced', async () => {
    const { service } = makeService([
      doctorWith({
        treatmentFeeAmount: D('351.000'),
        treatmentFeeStampAmount: D('1.000'),
        treatmentFeeTvaRate: null,
        quotation: {
          id: 'q-1',
          totalTtc: 2380,
          subTotalHt: 2000,
          tvaRate: 19,
          pricesIncludeTax: null,
          packName: null,
          status: 'sent',
          deletedAt: null,
        },
      }),
    ]);
    const res = await service.searchPractitioners('amel');
    expect(res.data[0].orders[0]).toMatchObject({
      treatmentFeeTvaRate: null,
      quotation: { pricesIncludeTax: null },
      quoteInvoicedTotal: 0,
      quoteInvoicedHt: 0,
      feeInvoicedTotal: 0,
    });
  });

  it('a rate with 3 decimals stays exact (7.125)', async () => {
    const { service } = makeService([
      doctorWith({ treatmentFeeTvaRate: D('7.125') }),
    ]);
    const res = await service.searchPractitioners('amel');
    expect(res.data[0].orders[0].treatmentFeeTvaRate).toBe(7.125);
  });
});
