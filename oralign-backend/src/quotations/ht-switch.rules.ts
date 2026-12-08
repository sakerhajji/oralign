import {
  BatchStatus,
  InstallmentStatus,
  OrderStatus,
  Prisma,
  QuotationStatus,
} from '@prisma/client';
import {
  addTax,
  dec,
  tvaRate3,
  type NumLike,
  type TaxedAmount,
} from '../common/billing/tax-split';

/**
 * The follow-up of the switch to HT prices (REMAINDER-SPEC D10), pure. The
 * switch-day SQL (20261204000000_ht_pricing) re-priced the untouched pack
 * quotes; it holds no lock, sends no bell and skips more than it must (a
 * dead card attempt, a cancelled installment, every packless quote). The
 * follow-up service retries what is left for 7 days, one quote per
 * transaction, and bells the doctors once. This file decides; the service
 * reads and writes.
 */

/** DataMigrationRun key: the instance whose insert wins sends the SQL bells. */
export const HT_SWITCH_FOLLOWUP_KEY = 'ht_switch_followup_2026_12';

/** The sweep retries for this many days from the marker's startedAt. */
export const HT_SWITCH_WINDOW_DAYS = 7;

/** SQL rows older than this are not belled (a late release: stale noise). */
export const HT_SWITCH_BELL_DAYS = 30;

/** Audit metadata.kind of a re-pricing at the switch (SQL or sweep). */
export const HT_SWITCH_AUDIT_KIND = 'ht_switch';

/** Audit metadata.source of the sweep's rows (the SQL rows carry none). */
export const HT_SWITCH_SWEEP_SOURCE = 'sweep';

const DAY_MS = 24 * 60 * 60 * 1000;
const EPSILON = new Prisma.Decimal('0.001');

/** Quote statuses the switch re-prices (a decided quote is left as is). */
const SWEPT_QUOTE_STATUSES: readonly QuotationStatus[] = [
  QuotationStatus.draft,
  QuotationStatus.sent,
  QuotationStatus.approved,
];

/** Order statuses past the point where a price may still change. */
const CLOSED_FOR_SWITCH: readonly OrderStatus[] = [
  OrderStatus.shipped,
  OrderStatus.finished,
  OrderStatus.canceled,
  OrderStatus.cancelled,
  OrderStatus.rejected,
];

/** Why the sweep leaves a legacy quote as it is, in checking order. */
export const SKIP_REASONS = [
  'already_marked',
  'status',
  'order_closed',
  'packless_approved',
  'money_received',
  'invoiced',
  'payment_in_flight',
  'released_batch',
  'inconsistent',
] as const;
export type SkipReason = (typeof SKIP_REASONS)[number];

/**
 * What the sweep reads of one quote under its lock (lockQuoteForEdit),
 * reduced to facts.
 */
export interface HtSwitchFacts {
  /** null = legacy (the only quotes the sweep touches). */
  pricesIncludeTax: boolean | null;
  deletedAt: Date | null;
  status: QuotationStatus;
  packId: string | null;
  /** isTtcPriced(quote): the stored net IS the total (to be re-priced). */
  ttcPriced: boolean;
  order: { deletedAt: Date | null; status: OrderStatus };
  /** Settled money on the quote: paidAmount, then the payments themselves. */
  paidAmount: NumLike;
  receivedCount: number;
  /** Attempts that may still settle: on the quote or on the order. */
  inFlightCount: number;
  /** A successful installment payment of the order (even an orphan one). */
  orderPaymentReceived: boolean;
  installments: Array<{ status: InstallmentStatus; amount: NumLike }>;
  batches: Array<{ status: BatchStatus }>;
  /** The order carries an issued or paid FACTURE that is not a fee's. */
  invoiced: boolean;
  /** The stored figures of a TTC-priced quote (consistency). */
  money: QuoteMoneyFacts;
}

/** The stored money of a quote, as the switch reads it. */
export interface QuoteMoneyFacts {
  treatmentFees: NumLike;
  fabricationFees: NumLike;
  deliveryFees: NumLike;
  discountAmount: NumLike;
  totalTtc: NumLike;
  /** Pack quotes only (the plan's canonical total); null on packless ones. */
  totalPrice: NumLike;
}

/** The window the sweep runs in: [startedAt, startedAt + days]. */
export function followupWindow(
  startedAt: Date,
  now: Date,
  days = HT_SWITCH_WINDOW_DAYS,
): { endsAt: Date; open: boolean } {
  const endsAt = new Date(startedAt.getTime() + days * DAY_MS);
  return { endsAt, open: now.getTime() <= endsAt.getTime() };
}

/** The net of the fee lines: fees (never negative) less the capped remise. */
export function feesNet(money: QuoteMoneyFacts): Prisma.Decimal {
  const positive = (value: NumLike) => Prisma.Decimal.max(dec(value), 0);
  const gross = positive(money.treatmentFees)
    .plus(positive(money.fabricationFees))
    .plus(positive(money.deliveryFees));
  return gross.minus(Prisma.Decimal.min(positive(money.discountAmount), gross));
}

const near = (a: Prisma.Decimal, b: Prisma.Decimal) =>
  a.minus(b).abs().lessThanOrEqualTo(EPSILON);

/**
 * True when the stored figures of a TTC-priced quote agree, the SQL's
 * rule: the fees net is totalTtc and, on a pack quote, totalPrice (set and
 * above 0) mirrors it and a plan, when there is one, adds up to it.
 */
function consistent(facts: HtSwitchFacts): boolean {
  const total = dec(facts.money.totalTtc);
  if (!near(feesNet(facts.money), total)) return false;
  if (!facts.packId) return true;
  const totalPrice = facts.money.totalPrice;
  if (totalPrice === null || totalPrice === undefined) return false;
  if (!dec(totalPrice).greaterThan(0) || !near(dec(totalPrice), total)) {
    return false;
  }
  if (facts.installments.length === 0) return true;
  const plan = facts.installments.reduce(
    (acc, row) => acc.plus(dec(row.amount)),
    new Prisma.Decimal(0),
  );
  return near(plan, dec(totalPrice));
}

/**
 * Why the sweep must leave this quote alone, or null to go on. Checked in
 * this order (the first answer wins):
 *   already_marked     pricesIncludeTax is set: the SQL or a pass did it;
 *   status             archived, or no longer draft / sent / approved;
 *   order_closed       its order is archived, shipped, finished or ended;
 *   packless_approved  a packless TTC-priced quote the doctor accepted:
 *                      never raise an agreed amount without a plan;
 *   money_received     paidAmount, a settled payment, a paid installment
 *                      or a settled installment payment of the order;
 *   invoiced           a FACTURE (not a fee's) already billed the order;
 *   payment_in_flight  an attempt may still settle (retried next pass);
 *   released_batch     aligners were handed over (a batch not locked);
 *   inconsistent       the stored figures disagree: never guess.
 * A dead attempt (failed, expired, rejected, cancelled) and a cancelled
 * installment no longer block, unlike the switch-day SQL.
 */
export function skipReason(facts: HtSwitchFacts): SkipReason | null {
  if (facts.pricesIncludeTax !== null) return 'already_marked';
  if (
    facts.deletedAt !== null ||
    !SWEPT_QUOTE_STATUSES.includes(facts.status)
  ) {
    return 'status';
  }
  if (
    facts.order.deletedAt !== null ||
    CLOSED_FOR_SWITCH.includes(facts.order.status)
  ) {
    return 'order_closed';
  }
  if (
    !facts.packId &&
    facts.ttcPriced &&
    facts.status === QuotationStatus.approved
  ) {
    return 'packless_approved';
  }
  if (
    dec(facts.paidAmount).greaterThan(0) ||
    facts.receivedCount > 0 ||
    facts.orderPaymentReceived ||
    facts.installments.some((row) => row.status === InstallmentStatus.paid)
  ) {
    return 'money_received';
  }
  if (facts.invoiced) return 'invoiced';
  if (facts.inFlightCount > 0) return 'payment_in_flight';
  if (facts.batches.some((batch) => batch.status !== BatchStatus.locked)) {
    return 'released_batch';
  }
  if (facts.ttcPriced && !consistent(facts)) return 'inconsistent';
  return null;
}

/** Only an attempt in flight may clear by itself: the next pass retries. */
export function isRetryable(reason: string): boolean {
  return reason === 'payment_in_flight';
}

/**
 * A TTC-priced quote read as HT: its stored net becomes the net HT and the
 * company rate is added on top (addTax, half-up to the millime), e.g. 845
 * @ 19 % -> 845 + 160.55 = 1 005.55. null when the net is not the stored
 * totalTtc (±0.001): the quote is not what the switch thinks it is.
 */
export function repriceAsHt(
  q: QuoteMoneyFacts,
  companyRate: NumLike,
): { ht: Prisma.Decimal; rate: Prisma.Decimal; taxed: TaxedAmount } | null {
  const net = feesNet(q);
  if (!near(net, dec(q.totalTtc))) return null;
  const taxed = addTax(net, companyRate);
  return { ht: taxed.ht, rate: tvaRate3(companyRate), taxed };
}

/** One switch audit row, as the bell filter reads it. */
export interface HtSwitchAuditRow {
  createdAt: Date;
  metadata: unknown;
}

/** The quote a switch audit row is about, now. */
export interface HtSwitchBellQuote {
  deletedAt: Date | null;
  status: QuotationStatus;
  pricesIncludeTax: boolean | null;
}

const metadataOf = (row: HtSwitchAuditRow): Record<string, unknown> =>
  row.metadata && typeof row.metadata === 'object'
    ? (row.metadata as Record<string, unknown>)
    : {};

/**
 * D10's bell filter for the switch-day SQL rows: a switch row
 * (metadata.kind ht_switch) the SQL wrote (no metadata.source: the
 * sweep bells its own), less than 30 days old, about a quote that is
 * still live, sent or approved, and HT (pricesIncludeTax false).
 */
export function bellEligible(
  row: HtSwitchAuditRow,
  quote: HtSwitchBellQuote | null,
  now: Date,
): boolean {
  const metadata = metadataOf(row);
  if (metadata.kind !== HT_SWITCH_AUDIT_KIND) return false;
  if (metadata.source !== undefined && metadata.source !== null) return false;
  if (now.getTime() - row.createdAt.getTime() > HT_SWITCH_BELL_DAYS * DAY_MS) {
    return false;
  }
  return (
    quote !== null &&
    quote.deletedAt === null &&
    (quote.status === QuotationStatus.sent ||
      quote.status === QuotationStatus.approved) &&
    quote.pricesIncludeTax === false
  );
}
