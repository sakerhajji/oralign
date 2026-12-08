import {
  OrderStatus,
  OrderType,
  PaymentRecordStatus,
  Prisma,
  QuotationPaymentStatus,
  QuotationStatus,
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
} from '@prisma/client';
import type { Cache } from 'cache-manager';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  childChargeEntries,
  childChargeTotals,
  DoctorDashboardService,
  type ChildChargeListRow,
  type DoctorMoneyRow,
} from './doctor-dashboard.service';

const D = (value: number) => new Prisma.Decimal(value);

/** An approved chargeable replacement priced 120 HT, nothing paid. */
const child = (over: Partial<ChildChargeListRow> = {}): ChildChargeListRow => ({
  id: 'o-child',
  orderCode: 'ORD-2026-0042',
  updatedAt: new Date('2026-12-06T08:00:00.000Z'),
  patient: { fullName: 'Amel Ben Salah' },
  orderType: OrderType.replacement,
  status: OrderStatus.under_review,
  treatmentFeePaidAt: null,
  treatmentFeePaymentStatus: null,
  treatmentFeeRejectedAt: null,
  treatmentFeeAmount: null,
  treatmentFeeWithholdingAmount: null,
  treatmentFeeStampAmount: null,
  supplementalRequest: {
    reviewStatus: SupplementalReviewStatus.approved,
    coverageStatus: SupplementalCoverageStatus.chargeable,
    chargeHt: D(120),
  },
  quotation: null,
  ...over,
});

/** Paid by transfer: 142.8 TTC + 1 stamp, no retenue. */
const paid = (over: Partial<ChildChargeListRow> = {}): ChildChargeListRow =>
  child({
    status: OrderStatus.fabrication,
    treatmentFeePaidAt: new Date('2026-12-05T10:00:00.000Z'),
    treatmentFeePaymentStatus: PaymentRecordStatus.success,
    treatmentFeeAmount: D(143.8),
    treatmentFeeWithholdingAmount: D(0),
    treatmentFeeStampAmount: D(1),
    ...over,
  });

describe('childChargeTotals', () => {
  it('owes the TTC of a set, unpaid charge (120 HT @ 19 -> 142.8)', () => {
    expect(childChargeTotals([child()], 19)).toEqual({
      outstanding: 142.8,
      collected: 0,
    });
  });

  it('still owes a charge whose transfer was refused', () => {
    expect(
      childChargeTotals(
        [
          child({
            treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
            treatmentFeeRejectedAt: new Date('2026-12-04T09:00:00.000Z'),
          }),
        ],
        19,
      ).outstanding,
    ).toBe(142.8);
  });

  it('collects what a paid charge settled (cash + retenue - stamp)', () => {
    expect(
      childChargeTotals(
        [
          paid({
            treatmentFeeAmount: D(142.372),
            treatmentFeeWithholdingAmount: D(1.428),
          }),
        ],
        19,
      ),
    ).toEqual({ outstanding: 0, collected: 142.8 });
  });

  it.each([
    [
      'no price yet',
      child({
        supplementalRequest: {
          ...child().supplementalRequest!,
          chargeHt: null,
        },
      }),
    ],
    [
      'a transfer awaiting the admin',
      child({
        treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
      }),
    ],
    [
      'a live quote (in the quote aggregates already)',
      child({
        quotation: { status: QuotationStatus.approved, deletedAt: null },
      }),
    ],
    ['an abandoned unpaid child', child({ status: OrderStatus.canceled })],
    [
      'an abandoned child whose transfer was refused',
      child({
        status: OrderStatus.canceled,
        treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
        treatmentFeeRejectedAt: new Date('2026-12-04T09:00:00.000Z'),
      }),
    ],
    [
      'an abandoned child whose transfer awaits the admin',
      child({
        status: OrderStatus.canceled,
        treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
      }),
    ],
    [
      'an included refinement',
      child({
        orderType: OrderType.additional_aligners,
        supplementalRequest: {
          reviewStatus: SupplementalReviewStatus.approved,
          coverageStatus: SupplementalCoverageStatus.included,
          chargeHt: null,
        },
      }),
    ],
  ])('counts nothing for %s', (_label, row) => {
    expect(childChargeTotals([row], 19)).toEqual({
      outstanding: 0,
      collected: 0,
    });
  });

  it('still collects what an abandoned child had paid (money received wins, no refund)', () => {
    // Paid, then canceled by an admin: the FACTURE and the admin figures
    // keep the 142.8, so does the doctor's card.
    expect(
      childChargeTotals([paid({ status: OrderStatus.canceled })], 19),
    ).toEqual({ outstanding: 0, collected: 142.8 });
  });

  it('sums several children at the rate given (7 %)', () => {
    expect(
      childChargeTotals(
        [
          child(),
          child({
            supplementalRequest: {
              ...child().supplementalRequest!,
              chargeHt: D(50),
            },
          }),
          paid(),
        ],
        7,
      ),
    ).toEqual({ outstanding: 181.9, collected: 142.8 });
  });
});

/** A row of MONEY_QUOTE_SELECT: an approved, priced quote of a case. */
interface QuoteRow {
  id: string;
  totalPrice: Prisma.Decimal | null;
  paidAmount: Prisma.Decimal;
  currency: string;
  paymentStatus: QuotationPaymentStatus;
  updatedAt: Date;
  packName: string | null;
  order: {
    id: string;
    orderCode: string;
    orderType: OrderType;
    patient: { id: string; fullName: string };
  };
}

const quote = (over: Partial<QuoteRow> = {}): QuoteRow => ({
  id: 'q-1',
  totalPrice: D(1000),
  paidAmount: D(0),
  currency: 'TND',
  paymentStatus: QuotationPaymentStatus.pending,
  updatedAt: new Date('2026-12-01T08:00:00.000Z'),
  packName: 'Pack Confort',
  order: {
    id: 'o-case',
    orderCode: 'ORD-2026-0007',
    orderType: OrderType.initial,
    patient: { id: 'p-1', fullName: 'Amel Ben Salah' },
  },
  ...over,
});

interface MoneyFixture {
  children?: ChildChargeListRow[];
  /** Approved quotes not fully paid (pending, partially_paid). */
  unpaidQuotes?: QuoteRow[];
  /** Approved quotes fully paid. */
  paidQuotes?: QuoteRow[];
}

/**
 * A service on a fake Prisma: the quote aggregates of the card are the
 * sums of the quote rows the popups list, as Postgres would give them.
 */
function makeService(fixture: MoneyFixture = {}) {
  const { children = [], unpaidQuotes = [], paidQuotes = [] } = fixture;
  const aggOf = (quotes: QuoteRow[]) => ({
    _count: { _all: quotes.length },
    _sum: {
      totalPrice: quotes.length
        ? quotes.reduce((s, q) => s.plus(q.totalPrice ?? 0), D(0))
        : null,
      paidAmount: quotes.length
        ? quotes.reduce((s, q) => s.plus(q.paidAmount), D(0))
        : null,
    },
  });
  /** paid -> the paid quotes; { in: [...] } -> the unpaid ones; else all. */
  const quotesFor = (args: {
    where?: { paymentStatus?: unknown };
  }): QuoteRow[] => {
    const status = args.where?.paymentStatus;
    if (status === QuotationPaymentStatus.paid) return paidQuotes;
    if (status !== undefined) return unpaidQuotes;
    return [...paidQuotes, ...unpaidQuotes];
  };
  const prisma = {
    $transaction: jest.fn((queries: Promise<unknown>[]) =>
      Promise.all(queries),
    ),
    dentalOrder: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue(children),
    },
    patient: { count: jest.fn().mockResolvedValue(0) },
    payment: { count: jest.fn().mockResolvedValue(0) },
    quotation: {
      aggregate: jest.fn((args: { where?: { paymentStatus?: unknown } }) =>
        Promise.resolve(aggOf(quotesFor(args))),
      ),
      findMany: jest.fn((args: { where?: { paymentStatus?: unknown } }) =>
        Promise.resolve(quotesFor(args)),
      ),
      findFirst: jest.fn().mockResolvedValue(null),
      groupBy: jest.fn().mockResolvedValue([]),
    },
    pack: { findFirst: jest.fn().mockResolvedValue(null) },
    companyBillingSettings: {
      findFirst: jest.fn().mockResolvedValue({ defaultTvaRate: D(19) }),
    },
  };
  const cache = {
    get: jest.fn().mockResolvedValue(undefined),
    set: jest.fn().mockResolvedValue(undefined),
  };
  const service = new DoctorDashboardService(
    prisma as unknown as PrismaService,
    cache as unknown as Cache,
  );
  return { service, prisma };
}

interface KpiRevenue {
  revenue: { totalGenerated: number; collected: number; unpaidDebt: number };
}

describe('DoctorDashboardService.getKpis — paid supplemental requests', () => {
  it('adds the children to the debt and the revenue, scoped to the doctor', async () => {
    const { service, prisma } = makeService({ children: [child(), paid()] });

    const kpis = (await service.getKpis('u-doc')) as {
      revenue: {
        totalGenerated: number;
        collected: number;
        unpaidDebt: number;
      };
    };

    expect(kpis.revenue).toEqual({
      totalGenerated: 142.8,
      collected: 142.8,
      unpaidDebt: 142.8,
    });
    expect(prisma.dentalOrder.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          doctorId: 'u-doc',
          deletedAt: null,
          orderType: { not: OrderType.initial },
        }) as unknown,
      }),
    );
  });

  it('keeps the quote-only figures when the doctor has no paid request', async () => {
    const { service } = makeService();

    const kpis = (await service.getKpis('u-doc')) as {
      revenue: {
        totalGenerated: number;
        collected: number;
        unpaidDebt: number;
      };
    };

    expect(kpis.revenue).toEqual({
      totalGenerated: 0,
      collected: 0,
      unpaidDebt: 0,
    });
  });
});

describe('childChargeEntries — the rule shared by the cards and the popups', () => {
  it('sorts each counted child to its side, with its amount', () => {
    const due = child({ id: 'o-due' });
    const refused = child({
      id: 'o-refused',
      treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
      treatmentFeeRejectedAt: new Date('2026-12-04T09:00:00.000Z'),
    });
    const settled = paid({ id: 'o-paid' });
    const awaiting = child({
      id: 'o-awaiting',
      treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
    });

    const entries = childChargeEntries([due, refused, settled, awaiting], 19);

    expect(entries.map((e) => [e.row.id, e.side, e.amount.toNumber()])).toEqual(
      [
        ['o-due', 'outstanding', 142.8],
        ['o-refused', 'outstanding', 142.8],
        ['o-paid', 'collected', 142.8],
      ],
    );
  });
});

describe('DoctorDashboardService money popups — supplemental charges', () => {
  /** The card's unpaidDebt and the outstanding popup, read together. */
  async function outstandingBoth(fixture: MoneyFixture) {
    const { service } = makeService(fixture);
    const kpis = (await service.getKpis('u-doc')) as KpiRevenue;
    const popup = await service.listOutstandingOrders('u-doc');
    return { card: kpis.revenue.unpaidDebt, popup };
  }

  /** The card's collected and the paid popup, read together. */
  async function paidBoth(fixture: MoneyFixture) {
    const { service } = makeService(fixture);
    const kpis = (await service.getKpis('u-doc')) as KpiRevenue;
    const popup = await service.listPaidOrders('u-doc');
    return { card: kpis.revenue.collected, popup };
  }

  it('lists a payable charge next to an unpaid quote: card 1 142.8 = popup 1 142.8', async () => {
    const { card, popup } = await outstandingBoth({
      unpaidQuotes: [quote()],
      children: [child()],
    });

    expect(card).toBe(1142.8);
    expect(popup.totalOutstanding).toBe(card);
    expect(popup.count).toBe(2);
    // Newest first: the child changed after the quote.
    expect(popup.data.map((r) => [r.orderId, r.source, r.remaining])).toEqual([
      ['o-child', 'supplemental_charge', 142.8],
      ['o-case', 'quote', 1000],
    ]);
  });

  it('shows the charge as a row, not « paid up », when every quote is paid', async () => {
    const { card, popup } = await outstandingBoth({
      paidQuotes: [quote({ paymentStatus: QuotationPaymentStatus.paid })],
      children: [child()],
    });

    expect(card).toBe(142.8);
    expect(popup.totalOutstanding).toBe(142.8);
    expect(popup.data).toEqual<DoctorMoneyRow[]>([
      {
        orderId: 'o-child',
        orderCode: 'ORD-2026-0042',
        orderType: OrderType.replacement,
        source: 'supplemental_charge',
        patientName: 'Amel Ben Salah',
        packName: null,
        totalPrice: 142.8,
        paidAmount: 0,
        remaining: 142.8,
        currency: 'TND',
        paymentStatus: QuotationPaymentStatus.pending,
        updatedAt: '2026-12-06T08:00:00.000Z',
      },
    ]);
  });

  it('still lists a charge whose transfer was refused, at the live rate', async () => {
    const { card, popup } = await outstandingBoth({
      children: [
        child({
          treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
          treatmentFeeRejectedAt: new Date('2026-12-04T09:00:00.000Z'),
        }),
      ],
    });

    expect(popup.totalOutstanding).toBe(card);
    expect(popup.data.map((r) => r.remaining)).toEqual([142.8]);
  });

  it.each([
    [
      'no price yet',
      child({
        supplementalRequest: {
          ...child().supplementalRequest!,
          chargeHt: null,
        },
      }),
    ],
    [
      'a transfer awaiting the admin',
      child({
        treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
      }),
    ],
    [
      'a live quote',
      child({
        quotation: { status: QuotationStatus.approved, deletedAt: null },
      }),
    ],
    ['an abandoned child', child({ status: OrderStatus.canceled })],
    ['a paid child', paid()],
  ])(
    'leaves %s out of the outstanding popup, as out of the card',
    async (_label, row) => {
      const { card, popup } = await outstandingBoth({
        unpaidQuotes: [quote()],
        children: [row],
      });

      expect(card).toBe(1000);
      expect(popup.totalOutstanding).toBe(1000);
      expect(popup.data.map((r) => r.source)).toEqual(['quote']);
    },
  );

  it('lists a paid charge next to a paid quote: card collected = popup totalCollected', async () => {
    const { card, popup } = await paidBoth({
      paidQuotes: [
        quote({
          totalPrice: D(500),
          paidAmount: D(500),
          paymentStatus: QuotationPaymentStatus.paid,
        }),
      ],
      children: [
        paid({
          treatmentFeeAmount: D(142.372),
          treatmentFeeWithholdingAmount: D(1.428),
        }),
      ],
    });

    expect(card).toBe(642.8);
    expect(popup.totalCollected).toBe(card);
    expect(popup.data.map((r) => [r.orderId, r.source, r.paidAmount])).toEqual([
      // Dated by its settlement (2026-12-05), after the quote's update.
      ['o-child', 'supplemental_charge', 142.8],
      ['o-case', 'quote', 500],
    ]);
    expect(popup.data[0]).toMatchObject({
      totalPrice: 142.8,
      remaining: 0,
      paymentStatus: QuotationPaymentStatus.paid,
      updatedAt: '2026-12-05T10:00:00.000Z',
    });
  });

  it('lists a paid charge even when no quote is paid', async () => {
    const { card, popup } = await paidBoth({ children: [paid()] });

    expect(card).toBe(142.8);
    expect(popup.totalCollected).toBe(142.8);
    expect(popup.count).toBe(1);
  });

  it('leaves due and awaiting charges out of the paid popup', async () => {
    const { card, popup } = await paidBoth({
      children: [
        child(),
        child({
          treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
        }),
        child({
          status: OrderStatus.canceled,
          treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
        }),
      ],
    });

    expect(card).toBe(0);
    expect(popup).toEqual({
      totalCollected: 0,
      count: 0,
      currency: 'TND',
      data: [],
    });
  });

  it('lists a paid child canceled since: card collected = popup totalCollected', async () => {
    const { card, popup } = await paidBoth({
      children: [paid({ status: OrderStatus.canceled })],
    });

    expect(card).toBe(142.8);
    expect(popup.totalCollected).toBe(card);
    expect(popup.data.map((r) => [r.orderId, r.source, r.paidAmount])).toEqual([
      ['o-child', 'supplemental_charge', 142.8],
    ]);
  });

  it('caps the list at 100 rows, newest first, but sums every row', async () => {
    const quotes = Array.from({ length: 101 }, (_, i) =>
      quote({
        id: `q-${i}`,
        totalPrice: D(10),
        updatedAt: new Date(Date.UTC(2026, 10, 1, 0, i)),
        order: { ...quote().order, id: `o-${i}` },
      }),
    );
    const { card, popup } = await outstandingBoth({
      unpaidQuotes: quotes,
      children: [child()],
    });

    expect(card).toBe(1152.8);
    expect(popup.totalOutstanding).toBe(card);
    expect(popup.count).toBe(100);
    expect(popup.data[0].orderId).toBe('o-child');
    expect(popup.data[1].orderId).toBe('o-100');
    // 102 rows: the two oldest quotes fall off the list, not the total.
    expect(popup.data[99].orderId).toBe('o-2');
    expect(popup.data.some((r) => ['o-0', 'o-1'].includes(r.orderId))).toBe(
      false,
    );
  });

  it('reads the children with the same doctor scope as the card', async () => {
    const { service, prisma } = makeService({ children: [child()] });

    await service.listOutstandingOrders('u-doc');
    await service.listPaidOrders('u-doc');

    expect(prisma.dentalOrder.findMany).toHaveBeenCalledTimes(2);
    for (const [args] of prisma.dentalOrder.findMany.mock.calls as [
      { where: Record<string, unknown> },
    ][]) {
      expect(args.where).toEqual({
        doctorId: 'u-doc',
        deletedAt: null,
        orderType: { not: OrderType.initial },
        supplementalRequest: {
          reviewStatus: SupplementalReviewStatus.approved,
          coverageStatus: SupplementalCoverageStatus.chargeable,
        },
      });
    }
  });
});
