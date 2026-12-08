import type { EventEmitter2 } from '@nestjs/event-emitter';
import {
  BatchStatus,
  InstallmentStatus,
  OrderStatus,
  PaymentRecordStatus,
  Prisma,
  QuotationStatus,
} from '@prisma/client';
import { NotificationEvents } from '../../notifications/events/notification-events';
import type { PrismaService } from '../../prisma/prisma.service';
import { HT_SWITCH_FOLLOWUP_KEY } from '../ht-switch.rules';
import {
  HtSwitchFollowupService,
  numberFromEnv,
  reportLine,
} from './ht-switch-followup.service';

const d = (value: string | number) => new Prisma.Decimal(value);
const NOW = new Date('2026-12-08T10:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;

type Row = Record<string, unknown>;

interface FakePayment {
  quotationId: string | null;
  installmentId: string | null;
  orderId: string;
  purpose: 'installment' | 'treatment_fee';
  status: PaymentRecordStatus;
  amount: Prisma.Decimal;
}

/** A legacy pack quote nobody paid: 845 TTC in two rows of 422.5. */
function legacyQuote(over: Row = {}): Row {
  const id = (over.id as string | undefined) ?? 'q-1';
  return {
    id,
    orderId: `order-${id}`,
    quotationNumber: `DEV-${id}`,
    status: QuotationStatus.sent,
    deletedAt: null,
    packId: 'pack-1',
    pricesIncludeTax: null,
    currency: 'TND',
    treatmentFees: 900,
    fabricationFees: 0,
    deliveryFees: 0,
    discountAmount: 55,
    totalTtc: 845,
    totalPrice: d(845),
    paidAmount: d(0),
    tvaRate: 19,
    createdAt: new Date('2026-11-20T09:00:00.000Z'),
    order: {
      orderCode: `CASE-${id}`,
      doctorId: 'u-doc',
      deletedAt: null,
      status: OrderStatus.quotation_sent,
      patient: { fullName: 'Sarah Morgan' },
    },
    installments: [
      {
        id: `${id}-i1`,
        installmentNumber: 1,
        amount: d(422.5),
        status: InstallmentStatus.pending,
      },
      {
        id: `${id}-i2`,
        installmentNumber: 2,
        amount: d(422.5),
        status: InstallmentStatus.pending,
      },
    ],
    stepBatches: [
      { status: BatchStatus.locked },
      { status: BatchStatus.locked },
    ],
    ...over,
  };
}

const card = (
  quote: Row,
  status: PaymentRecordStatus,
  over: Partial<FakePayment> = {},
): FakePayment => ({
  quotationId: quote.id as string,
  installmentId: `${quote.id as string}-i1`,
  orderId: quote.orderId as string,
  purpose: 'installment',
  status,
  amount: d(422.5),
  ...over,
});

interface World {
  /** The priceBasis row's createdAt; null: the switch never ran. */
  htSince: Date | null;
  /** This instance wins the marker insert. */
  markerWon: boolean;
  run: { startedAt: Date; finishedAt: Date | null } | null;
  quotes: Row[];
  payments: FakePayment[];
  /** Issued or paid non-fee invoices, by order id. */
  invoicedOrders: string[];
  auditRows: Row[];
}

function makeWorld(over: Partial<World> = {}) {
  const world: World = {
    htSince: new Date('2026-12-04T08:00:00.000Z'),
    markerWon: true,
    run: { startedAt: new Date(NOW.getTime() - DAY), finishedAt: null },
    quotes: [],
    payments: [],
    invoicedOrders: [],
    auditRows: [],
    ...over,
  };
  const byId = (id: unknown) => world.quotes.find((q) => q.id === id);
  /** The installments of a quote with the payments the select keeps. */
  const sweepShape = (quote: Row): Row => ({
    ...quote,
    installments: (quote.installments as Row[]).map((row) => ({
      ...row,
      payments: world.payments
        .filter(
          (p) =>
            p.installmentId === row.id &&
            ['pending', 'unknown', 'awaiting_confirmation', 'success'].includes(
              p.status,
            ),
        )
        .map((p) => ({ status: p.status })),
    })),
  });
  const created: Row[] = [];
  const prisma: Record<string, unknown> & {
    $queryRaw: jest.Mock;
    billingSettingsAuditLog: { findFirst: jest.Mock };
    companyBillingSettings: { findFirst: jest.Mock };
    dataMigrationRun: { findUnique: jest.Mock; update: jest.Mock };
    orderAuditLog: { findMany: jest.Mock; create: jest.Mock };
    quotation: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
    quoteInstallment: { update: jest.Mock };
    payment: { groupBy: jest.Mock; findMany: jest.Mock };
    invoice: { count: jest.Mock };
    $transaction: jest.Mock;
  } = {
    $queryRaw: jest.fn((strings: TemplateStringsArray) =>
      Promise.resolve(
        strings.join('?').includes('DataMigrationRun') && world.markerWon
          ? [{ key: HT_SWITCH_FOLLOWUP_KEY }]
          : [],
      ),
    ),
    billingSettingsAuditLog: {
      findFirst: jest.fn(() =>
        Promise.resolve(world.htSince ? { createdAt: world.htSince } : null),
      ),
    },
    companyBillingSettings: { findFirst: jest.fn().mockResolvedValue(null) },
    dataMigrationRun: {
      findUnique: jest.fn(() => Promise.resolve(world.run)),
      update: jest.fn(({ data }: { data: Row }) => {
        world.run = { ...world.run!, finishedAt: data.finishedAt as Date };
        return Promise.resolve({});
      }),
    },
    orderAuditLog: {
      findMany: jest.fn(() => Promise.resolve(world.auditRows)),
      create: jest.fn(({ data }: { data: Row }) => {
        created.push(data);
        return Promise.resolve({ id: `audit-${created.length}` });
      }),
    },
    quotation: {
      findMany: jest.fn((args: { where: Row; select: Row }) => {
        const where = args.where;
        if (where.id) {
          const ids = (where.id as { in: string[] }).in;
          return Promise.resolve(
            world.quotes.filter((q) => ids.includes(q.id as string)),
          );
        }
        const legacy = world.quotes
          .filter(
            (q) =>
              q.deletedAt === null &&
              q.pricesIncludeTax === null &&
              ['draft', 'sent', 'approved'].includes(q.status as string),
          )
          .sort(
            (a, b) =>
              (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime(),
          );
        // One page is enough here; the cursor is exercised by its where.
        return Promise.resolve(where.OR ? [] : legacy);
      }),
      findUnique: jest.fn(({ where }: { where: { id: string } }) => {
        const quote = byId(where.id);
        return Promise.resolve(quote ? sweepShape(quote) : null);
      }),
      update: jest.fn(
        ({ where, data }: { where: { id: string }; data: Row }) => {
          Object.assign(byId(where.id)!, data);
          return Promise.resolve({});
        },
      ),
    },
    quoteInstallment: { update: jest.fn().mockResolvedValue({}) },
    payment: {
      // readQuoteMoney.
      groupBy: jest.fn(
        ({ where }: { where: { quotationId: { in: string[] } } }) => {
          const groups = new Map<string, Row>();
          for (const p of world.payments) {
            if (
              !p.quotationId ||
              !where.quotationId.in.includes(p.quotationId)
            ) {
              continue;
            }
            const key = `${p.quotationId}:${p.status}`;
            const group = groups.get(key) ?? {
              quotationId: p.quotationId,
              status: p.status,
              _sum: {
                amount: d(0),
                withholdingAmount: d(0),
                stampAmount: d(0),
              },
              _count: { _all: 0 },
            };
            const sum = group._sum as Record<string, Prisma.Decimal>;
            sum.amount = sum.amount.plus(p.amount);
            (group._count as { _all: number })._all += 1;
            groups.set(key, group);
          }
          return Promise.resolve([...groups.values()]);
        },
      ),
      // The order's installment payments, in flight or settled.
      findMany: jest.fn(
        ({ where }: { where: { orderId: string; status: { in: string[] } } }) =>
          Promise.resolve(
            world.payments
              .filter(
                (p) =>
                  p.orderId === where.orderId &&
                  p.purpose === 'installment' &&
                  where.status.in.includes(p.status),
              )
              .map((p) => ({ status: p.status })),
          ),
      ),
    },
    invoice: {
      count: jest.fn(({ where }: { where: { orderId: string } }) =>
        Promise.resolve(world.invoicedOrders.includes(where.orderId) ? 1 : 0),
      ),
    },
    $transaction: jest.fn((run: (tx: unknown) => unknown) => run(prisma)),
  };
  const events = { emit: jest.fn() };
  const service = new HtSwitchFollowupService(
    prisma as unknown as PrismaService,
    events as unknown as EventEmitter2,
  );
  return { world, prisma, events, service, created };
}

const repricedEvents = (events: { emit: jest.Mock }) =>
  (events.emit.mock.calls as [string, Row][])
    .filter(([name]) => name === NotificationEvents.QuotationRepriced)
    .map(([, payload]) => payload);

let services: HtSwitchFollowupService[] = [];
function world(over: Partial<World> = {}) {
  const made = makeWorld(over);
  services.push(made.service);
  return made;
}
afterEach(() => {
  for (const service of services) service.onModuleDestroy();
  services = [];
});

describe('HtSwitchFollowupService — when it runs', () => {
  it('is off under test and behind HT_SWITCH_DISABLED=true', () => {
    expect(HtSwitchFollowupService.disabled('test', undefined)).toBe(true);
    expect(HtSwitchFollowupService.disabled('production', 'true')).toBe(true);
    expect(HtSwitchFollowupService.disabled('production', undefined)).toBe(
      false,
    );
    expect(HtSwitchFollowupService.disabled('development', 'false')).toBe(
      false,
    );
  });

  it('schedules nothing at boot in the test environment', () => {
    jest.useFakeTimers();
    try {
      const { service, prisma } = world();
      service.onApplicationBootstrap();
      jest.advanceTimersByTime(60_000);
      expect(prisma.billingSettingsAuditLog.findFirst).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('reads its timer settings, a blank or too small value falling back', () => {
    const name = 'HT_SWITCH_TEST_MS';
    const read = (value: string | undefined, min?: number) => {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
      return numberFromEnv(name, 600_000, min);
    };
    try {
      expect(read(undefined)).toBe(600_000);
      expect(read('')).toBe(600_000);
      expect(read('  ')).toBe(600_000);
      expect(read('abc')).toBe(600_000);
      expect(read('-5')).toBe(600_000);
      expect(read('30000')).toBe(30_000);
      expect(read('0')).toBe(0);
      expect(read('0', 1_000)).toBe(600_000);
      expect(read('999', 1_000)).toBe(600_000);
      expect(read('1000', 1_000)).toBe(1_000);
    } finally {
      delete process.env[name];
    }
  });

  it('does nothing when the switch never ran (no priceBasis row)', async () => {
    const { service, prisma } = world({ htSince: null });
    await service.start(NOW);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.quotation.findMany).not.toHaveBeenCalled();
  });
});

describe('HtSwitchFollowupService — the switch-day bells', () => {
  /** A quote the SQL re-priced, and its audit row. */
  function sqlRepriced(over: Row = {}, row: Row = {}) {
    const quote = legacyQuote({
      pricesIncludeTax: false,
      totalTtc: 1005.55,
      totalPrice: d(1005.55),
      ...over,
    });
    const audit = {
      createdAt: new Date(NOW.getTime() - 2 * DAY),
      changes: { totalTtc: { from: 845, to: 1005.55 } },
      metadata: {
        quotationId: quote.id,
        quotationNumber: quote.quotationNumber,
        quotationStatus: quote.status,
        kind: 'ht_switch',
        tvaRate: 19,
        subTotalHt: 845,
        tvaAmount: 160.55,
      },
      ...row,
    };
    return { quote, audit };
  }

  it('the instance that wins the marker bells each re-priced quote once', async () => {
    const a = sqlRepriced({ id: 'q-1' });
    const b = sqlRepriced({ id: 'q-2', status: QuotationStatus.approved });
    const { service, events } = world({
      quotes: [a.quote, b.quote],
      // The SQL ran twice on q-1: one bell still.
      auditRows: [a.audit, a.audit, b.audit],
    });

    await service.start(NOW);

    expect(repricedEvents(events)).toEqual([
      {
        quotationId: 'q-1',
        quotationNumber: 'DEV-q-1',
        orderId: 'order-q-1',
        orderCode: 'CASE-q-1',
        doctorId: 'u-doc',
        patientName: 'Sarah Morgan',
        previousTotal: '845.000',
        newTotal: '1005.550',
        currency: 'TND',
        tvaRate: 19,
      },
      expect.objectContaining({ quotationId: 'q-2' }),
    ]);
  });

  it('an instance that loses the marker sends none', async () => {
    const a = sqlRepriced();
    const { service, events, prisma } = world({
      markerWon: false,
      quotes: [a.quote],
      auditRows: [a.audit],
    });
    await service.start(NOW);
    expect(prisma.orderAuditLog.findMany).not.toHaveBeenCalled();
    expect(repricedEvents(events)).toEqual([]);
  });

  it('filters the rows: draft, stale and the sweep’s own are not belled', async () => {
    const draft = sqlRepriced({ id: 'q-1', status: QuotationStatus.draft });
    const stale = sqlRepriced(
      { id: 'q-2' },
      { createdAt: new Date(NOW.getTime() - 31 * DAY) },
    );
    const swept = sqlRepriced(
      { id: 'q-3' },
      {
        metadata: { quotationId: 'q-3', kind: 'ht_switch', source: 'sweep' },
      },
    );
    const { service, events } = world({
      quotes: [draft.quote, stale.quote, swept.quote],
      auditRows: [draft.audit, stale.audit, swept.audit],
    });
    await service.start(NOW);
    expect(repricedEvents(events)).toEqual([]);
  });
});

describe('HtSwitchFollowupService — the sweep', () => {
  it('re-prices a quote the SQL skipped for an expired card attempt, under its lock', async () => {
    const quote = legacyQuote();
    const { service, prisma, events, created } = world({
      quotes: [quote],
      payments: [card(quote, PaymentRecordStatus.expired)],
    });

    await service.start(NOW);

    // lockQuoteForEdit: installments, then the quote.
    const locks = (prisma.$queryRaw.mock.calls as [TemplateStringsArray][])
      .map(([strings]) => strings.join('?'))
      .filter((sql) => sql.includes('FOR UPDATE'));
    expect(locks[0]).toContain('"QuoteInstallment"');
    expect(locks[1]).toContain('"Quotation"');
    expect(prisma.quotation.update).toHaveBeenCalledWith({
      where: { id: 'q-1' },
      data: {
        pricesIncludeTax: false,
        tvaRate: 19,
        subTotalHt: 845,
        tvaAmount: 160.55,
        totalTtc: 1005.55,
        totalPrice: d('1005.55'),
        remainingAmount: d('1005.55'),
        pdfFilePath: null,
      },
    });
    // The plan follows the new total, the last row absorbing the rounding.
    const amounts = (
      prisma.quoteInstallment.update.mock.calls as [
        { where: { id: string }; data: { amount: Prisma.Decimal } },
      ][]
    ).map(([args]) => [args.where.id, args.data.amount.toFixed(3)]);
    expect(amounts).toEqual([
      ['q-1-i1', '502.775'],
      ['q-1-i2', '502.775'],
    ]);
    expect(created).toEqual([
      {
        orderId: 'order-q-1',
        actorId: null,
        actorName: null,
        actorRole: null,
        action: 'quotation_updated',
        changes: { totalTtc: { from: 845, to: 1005.55 } },
        metadata: {
          quotationId: 'q-1',
          quotationNumber: 'DEV-q-1',
          quotationStatus: QuotationStatus.sent,
          kind: 'ht_switch',
          source: 'sweep',
          tvaRate: 19,
          subTotalHt: 845,
          tvaAmount: 160.55,
        },
      },
    ]);
    expect(repricedEvents(events)).toEqual([
      expect.objectContaining({
        quotationId: 'q-1',
        previousTotal: '845.000',
        newTotal: '1005.550',
        tvaRate: 19,
      }),
    ]);
  });

  it('re-prices a draft quietly: no audit row, no bell', async () => {
    const { service, prisma, events, created } = world({
      quotes: [legacyQuote({ status: QuotationStatus.draft })],
    });
    await service.start(NOW);
    expect(prisma.quotation.update).toHaveBeenCalledTimes(1);
    expect(created).toEqual([]);
    expect(repricedEvents(events)).toEqual([]);
  });

  it('retries a quote with an attempt in flight, then re-prices it once the attempt failed', async () => {
    const quote = legacyQuote();
    const attempt = card(quote, PaymentRecordStatus.pending);
    const { service, prisma, events } = world({
      quotes: [quote],
      payments: [attempt],
    });

    await service.start(NOW);
    expect(prisma.quotation.update).not.toHaveBeenCalled();
    expect(quote.pricesIncludeTax).toBeNull();

    attempt.status = PaymentRecordStatus.failed;
    await service.tick(new Date(NOW.getTime() + 10 * 60 * 1000));
    expect(prisma.quotation.update).toHaveBeenCalledTimes(1);
    expect(quote.pricesIncludeTax).toBe(false);
    expect(quote.totalTtc).toBe(1005.55);
    expect(repricedEvents(events)).toHaveLength(1);
  });

  it.each<[string, (quote: Row, w: World) => void]>([
    [
      'a paid quote',
      (quote, w) => w.payments.push(card(quote, PaymentRecordStatus.success)),
    ],
    [
      'an orphan settled installment payment of the order',
      (quote, w) =>
        w.payments.push(
          card(quote, PaymentRecordStatus.success, {
            quotationId: null,
            installmentId: null,
          }),
        ),
    ],
    [
      'an invoiced quote',
      (quote, w) => w.invoicedOrders.push(quote.orderId as string),
    ],
    [
      'a closed order',
      (quote) => {
        (quote.order as Row).status = OrderStatus.shipped;
      },
    ],
    [
      'a released batch',
      (quote) => {
        quote.stepBatches = [
          { status: BatchStatus.delivered },
          { status: BatchStatus.locked },
        ];
      },
    ],
    [
      'an approved packless quote',
      (quote) => {
        Object.assign(quote, {
          packId: null,
          status: QuotationStatus.approved,
          totalPrice: null,
          installments: [],
          stepBatches: [],
        });
      },
    ],
  ])('leaves %s as is', async (_label, arrange) => {
    const quote = legacyQuote();
    const made = world({ quotes: [quote] });
    arrange(quote, made.world);
    await made.service.start(NOW);
    expect(made.prisma.quotation.update).not.toHaveBeenCalled();
    expect(made.created).toEqual([]);
    expect(repricedEvents(made.events)).toEqual([]);
  });

  it('marks a legacy packless quote already computed HT, no money moved, no bell', async () => {
    const quote = legacyQuote({
      packId: null,
      totalPrice: null,
      totalTtc: 1005.55,
      installments: [],
      stepBatches: [],
    });
    const { service, prisma, events, created } = world({ quotes: [quote] });
    await service.start(NOW);
    expect(prisma.quotation.update).toHaveBeenCalledWith({
      where: { id: 'q-1' },
      data: { pricesIncludeTax: false },
    });
    expect(created).toEqual([]);
    expect(repricedEvents(events)).toEqual([]);
  });

  it('re-prices a packless TTC quote still in discussion (no plan to move)', async () => {
    const quote = legacyQuote({
      packId: null,
      totalPrice: null,
      installments: [],
      stepBatches: [],
    });
    const { service, prisma } = world({ quotes: [quote] });
    await service.start(NOW);
    expect(prisma.quotation.update).toHaveBeenCalledWith({
      where: { id: 'q-1' },
      data: {
        pricesIncludeTax: false,
        tvaRate: 19,
        subTotalHt: 845,
        tvaAmount: 160.55,
        totalTtc: 1005.55,
        pdfFilePath: null,
      },
    });
  });

  it('refuses a plan it would have to cancel or extend (rebalance_unexpected)', async () => {
    const quote = legacyQuote({
      installments: [
        {
          id: 'q-1-i1',
          installmentNumber: 1,
          amount: d(845),
          status: InstallmentStatus.cancelled,
        },
      ],
      stepBatches: [],
    });
    const { service, prisma } = world({ quotes: [quote] });
    const report = await service.sweep();
    expect(report.skipped).toEqual({ rebalance_unexpected: 1 });
    expect(report.legacy).toEqual([
      { quotationId: 'q-1', reason: 'rebalance_unexpected' },
    ]);
    expect(prisma.quotation.update).not.toHaveBeenCalled();
  });

  it('logs a pass as counts per outcome', () => {
    expect(
      reportLine({
        repriced: 2,
        markedHt: 1,
        skipped: { payment_in_flight: 1, invoiced: 2 },
        legacy: [],
      }),
    ).toBe(
      'repriced 2, marked_ht 1, skipped 3 (payment_in_flight (retried) 1, invoiced 2)',
    );
  });
});

describe('HtSwitchFollowupService — the window', () => {
  it('closes after 7 days: finishedAt and the legacy list written, no sweep', async () => {
    const quote = legacyQuote();
    const { service, prisma } = world({
      quotes: [quote],
      markerWon: false,
      run: { startedAt: new Date(NOW.getTime() - 8 * DAY), finishedAt: null },
    });

    await service.start(NOW);

    expect(prisma.quotation.findUnique).not.toHaveBeenCalled();
    expect(prisma.dataMigrationRun.update).toHaveBeenCalledWith({
      where: { key: HT_SWITCH_FOLLOWUP_KEY },
      data: {
        finishedAt: NOW,
        report: {
          closedAt: NOW.toISOString(),
          legacy: [
            {
              quotationId: 'q-1',
              quotationNumber: 'DEV-q-1',
              reason: 'unknown',
            },
          ],
        },
      },
    });
  });

  it('names the reason the last pass gave in the closing report', async () => {
    const quote = legacyQuote();
    const made = world({
      quotes: [quote],
      payments: [card(quote, PaymentRecordStatus.pending)],
    });
    await made.service.start(NOW);
    await made.service.tick(new Date(NOW.getTime() + 7 * DAY));
    expect(made.prisma.dataMigrationRun.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          report: expect.objectContaining({
            legacy: [
              {
                quotationId: 'q-1',
                quotationNumber: 'DEV-q-1',
                reason: 'payment_in_flight',
              },
            ],
          }) as unknown,
        }) as unknown,
      }),
    );
  });

  it('stops once the run is finished', async () => {
    const { service, prisma } = world({
      run: { startedAt: new Date(NOW.getTime() - DAY), finishedAt: NOW },
    });
    expect(await service.tick(NOW)).toBe(false);
    expect(prisma.quotation.findMany).not.toHaveBeenCalled();
  });
});
