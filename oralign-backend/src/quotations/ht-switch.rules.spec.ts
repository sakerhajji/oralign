import {
  BatchStatus,
  InstallmentStatus,
  OrderStatus,
  Prisma,
  QuotationStatus,
} from '@prisma/client';
import {
  bellEligible,
  followupWindow,
  isRetryable,
  repriceAsHt,
  skipReason,
  SKIP_REASONS,
  type HtSwitchFacts,
  type SkipReason,
} from './ht-switch.rules';

const d = (value: string) => new Prisma.Decimal(value);
const NOW = new Date('2026-12-08T10:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;

/** A legacy pack quote nobody paid: 845 TTC, a 2-row plan. */
const facts = (over: Partial<HtSwitchFacts> = {}): HtSwitchFacts => ({
  pricesIncludeTax: null,
  deletedAt: null,
  status: QuotationStatus.sent,
  packId: 'pack-1',
  ttcPriced: true,
  order: { deletedAt: null, status: OrderStatus.quotation_sent },
  paidAmount: d('0'),
  receivedCount: 0,
  inFlightCount: 0,
  orderPaymentReceived: false,
  installments: [
    { status: InstallmentStatus.pending, amount: d('422.5') },
    { status: InstallmentStatus.pending, amount: d('422.5') },
  ],
  batches: [{ status: BatchStatus.locked }, { status: BatchStatus.locked }],
  invoiced: false,
  money: {
    treatmentFees: 900,
    fabricationFees: 0,
    deliveryFees: 0,
    discountAmount: 55,
    totalTtc: 845,
    totalPrice: d('845'),
  },
  ...over,
});

/** The facts that trigger each reason on their own. */
const TRIGGER: Record<SkipReason, Partial<HtSwitchFacts>> = {
  already_marked: { pricesIncludeTax: false },
  status: { status: QuotationStatus.rejected },
  order_closed: { order: { deletedAt: null, status: OrderStatus.shipped } },
  packless_approved: {
    packId: null,
    status: QuotationStatus.approved,
    installments: [],
    batches: [],
  },
  money_received: { receivedCount: 1 },
  invoiced: { invoiced: true },
  payment_in_flight: { inFlightCount: 1 },
  released_batch: {
    batches: [{ status: BatchStatus.unlocked }, { status: BatchStatus.locked }],
  },
  inconsistent: {
    money: {
      treatmentFees: 900,
      fabricationFees: 0,
      deliveryFees: 0,
      discountAmount: 55,
      totalTtc: 900,
      totalPrice: d('900'),
    },
  },
};

describe('followupWindow', () => {
  const startedAt = new Date('2026-12-07T09:00:00.000Z');

  it('is open from the marker for 7 days, ends included', () => {
    expect(followupWindow(startedAt, startedAt)).toEqual({
      endsAt: new Date('2026-12-14T09:00:00.000Z'),
      open: true,
    });
    expect(
      followupWindow(startedAt, new Date('2026-12-14T09:00:00.000Z')).open,
    ).toBe(true);
  });

  it('closes after the 7th day', () => {
    expect(
      followupWindow(startedAt, new Date('2026-12-14T09:00:00.001Z')).open,
    ).toBe(false);
  });

  it('takes another length', () => {
    expect(
      followupWindow(startedAt, new Date('2026-12-09T09:00:00.001Z'), 2).open,
    ).toBe(false);
  });
});

describe('skipReason', () => {
  it('lets an untouched legacy pack quote through', () => {
    expect(skipReason(facts())).toBeNull();
  });

  it.each(SKIP_REASONS.map((reason, index) => [reason, index] as const))(
    'answers %s first, whatever the later reasons say',
    (reason, index) => {
      // The facts of every reason after this one, then this one's.
      const later = SKIP_REASONS.slice(index + 1).reduce<
        Partial<HtSwitchFacts>
      >((acc, next) => ({ ...acc, ...TRIGGER[next] }), {});
      expect(skipReason(facts({ ...later, ...TRIGGER[reason] }))).toBe(reason);
    },
  );

  it('skips an archived quote as status', () => {
    expect(skipReason(facts({ deletedAt: NOW }))).toBe('status');
  });

  it.each([
    OrderStatus.shipped,
    OrderStatus.finished,
    OrderStatus.canceled,
    OrderStatus.cancelled,
    OrderStatus.rejected,
  ])('skips a quote whose order is %s', (status) => {
    expect(skipReason(facts({ order: { deletedAt: null, status } }))).toBe(
      'order_closed',
    );
  });

  it('skips a quote whose order was archived', () => {
    expect(
      skipReason(
        facts({
          order: { deletedAt: NOW, status: OrderStatus.quotation_sent },
        }),
      ),
    ).toBe('order_closed');
  });

  it.each<[string, Partial<HtSwitchFacts>]>([
    ['a paidAmount', { paidAmount: d('100') }],
    ['a settled order payment', { orderPaymentReceived: true }],
    [
      'a paid installment',
      {
        installments: [
          { status: InstallmentStatus.paid, amount: d('422.5') },
          { status: InstallmentStatus.pending, amount: d('422.5') },
        ],
      },
    ],
  ])('sees money received through %s', (_label, over) => {
    expect(skipReason(facts(over))).toBe('money_received');
  });

  it('no longer blocks on a cancelled installment row (the SQL did)', () => {
    expect(
      skipReason(
        facts({
          installments: [
            { status: InstallmentStatus.pending, amount: d('845') },
            { status: InstallmentStatus.cancelled, amount: d('0') },
          ],
        }),
      ),
    ).toBeNull();
  });

  it('lets a packless TTC quote still in discussion through', () => {
    expect(
      skipReason(
        facts({ ...TRIGGER.packless_approved, status: QuotationStatus.sent }),
      ),
    ).toBeNull();
  });

  it('lets an approved packless HT quote through (it is only marked)', () => {
    expect(
      skipReason(facts({ ...TRIGGER.packless_approved, ttcPriced: false })),
    ).toBeNull();
  });

  it.each<[string, Partial<HtSwitchFacts>]>([
    [
      'a pack quote without totalPrice',
      { money: { ...facts().money, totalPrice: null } },
    ],
    [
      'a totalPrice that is not totalTtc',
      { money: { ...facts().money, totalPrice: d('850') } },
    ],
    [
      'a plan that does not add up',
      {
        installments: [
          { status: InstallmentStatus.pending, amount: d('400') },
          { status: InstallmentStatus.pending, amount: d('400') },
        ],
      },
    ],
  ])('finds %s inconsistent', (_label, over) => {
    expect(skipReason(facts(over))).toBe('inconsistent');
  });

  it('never checks the figures of a quote already computed HT', () => {
    expect(
      skipReason(
        facts({
          packId: null,
          ttcPriced: false,
          installments: [],
          batches: [],
          money: { ...facts().money, totalTtc: 1005.55, totalPrice: null },
        }),
      ),
    ).toBeNull();
  });
});

describe('isRetryable', () => {
  it('retries only an attempt in flight', () => {
    expect(isRetryable('payment_in_flight')).toBe(true);
    for (const reason of SKIP_REASONS.filter(
      (r) => r !== 'payment_in_flight',
    )) {
      expect(isRetryable(reason)).toBe(false);
    }
    expect(isRetryable('rebalance_unexpected')).toBe(false);
  });
});

describe('repriceAsHt', () => {
  it('reads the net as HT and adds the company rate: 845 @ 19 -> 1 005.55', () => {
    const priced = repriceAsHt(facts().money, 19);
    expect(priced).not.toBeNull();
    expect(priced!.ht.toFixed(3)).toBe('845.000');
    expect(priced!.rate.toFixed(3)).toBe('19.000');
    expect(priced!.taxed.tva.toFixed(3)).toBe('160.550');
    expect(priced!.taxed.ttc.toFixed(3)).toBe('1005.550');
  });

  it('rounds the TVA half-up to the millime at a 3-decimal rate', () => {
    const priced = repriceAsHt(
      {
        treatmentFees: 100.005,
        fabricationFees: 0,
        deliveryFees: 0,
        discountAmount: 0,
        totalTtc: 100.005,
        totalPrice: null,
      },
      7.5,
    );
    // 100.005 x 7.5 % = 7.500375 -> 7.500.
    expect(priced!.taxed.tva.toFixed(3)).toBe('7.500');
    expect(priced!.taxed.ttc.toFixed(3)).toBe('107.505');
  });

  it('accepts the ±0.001 tolerance of the stored total', () => {
    expect(
      repriceAsHt({ ...facts().money, totalTtc: 845.001 }, 19),
    ).not.toBeNull();
  });

  it('refuses a quote whose net is not its stored total (inconsistent)', () => {
    expect(repriceAsHt({ ...facts().money, totalTtc: 845.01 }, 19)).toBeNull();
  });
});

describe('bellEligible', () => {
  const row = (over: { createdAt?: Date; metadata?: unknown } = {}) => ({
    createdAt: new Date(NOW.getTime() - 2 * DAY),
    metadata: { kind: 'ht_switch', quotationId: 'q-1' },
    ...over,
  });
  const quote = (over: Record<string, unknown> = {}) => ({
    deletedAt: null,
    status: QuotationStatus.sent,
    pricesIncludeTax: false,
    ...over,
  });

  it('bells a recent SQL row about a live HT quote the doctor saw', () => {
    expect(bellEligible(row(), quote(), NOW)).toBe(true);
    expect(
      bellEligible(row(), quote({ status: QuotationStatus.approved }), NOW),
    ).toBe(true);
  });

  it('keeps a row of exactly 30 days', () => {
    expect(
      bellEligible(
        row({ createdAt: new Date(NOW.getTime() - 30 * DAY) }),
        quote(),
        NOW,
      ),
    ).toBe(true);
  });

  it.each<[string, ReturnType<typeof row>, ReturnType<typeof quote> | null]>([
    [
      'a row of the sweep (it bells its own)',
      row({ metadata: { kind: 'ht_switch', source: 'sweep' } }),
      quote(),
    ],
    [
      'a row older than 30 days',
      row({ createdAt: new Date(NOW.getTime() - 31 * DAY) }),
      quote(),
    ],
    [
      'another quote update',
      row({ metadata: { kind: 'pack_attached' } }),
      quote(),
    ],
    ['a row without metadata', row({ metadata: null }), quote()],
    ['a draft quote', row(), quote({ status: QuotationStatus.draft })],
    ['a rejected quote', row(), quote({ status: QuotationStatus.rejected })],
    ['an archived quote', row(), quote({ deletedAt: NOW })],
    ['a quote no longer HT', row(), quote({ pricesIncludeTax: null })],
    ['a deleted quote', row(), null],
  ])('never bells %s', (_label, auditRow, q) => {
    expect(bellEligible(auditRow, q, NOW)).toBe(false);
  });
});
