import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  InvoiceStatus,
  PaymentPurpose,
  PaymentRecordStatus,
  Prisma,
  QuotationStatus,
} from '@prisma/client';
import { dec, toAmount } from '../../common/billing/tax-split';
import { env } from '../../common/config/env';
import {
  NotificationEvents,
  type QuotationRepricedEvent,
} from '../../notifications/events/notification-events';
import {
  IN_FLIGHT_PAYMENT_STATUSES,
  readHtPricingSince,
  readTreatmentFeeSettings,
  RECEIVED_PAYMENT_STATUSES,
} from '../../payments/services/payment-rules';
import { PrismaService } from '../../prisma/prisma.service';
import {
  bellEligible,
  followupWindow,
  HT_SWITCH_AUDIT_KIND,
  HT_SWITCH_BELL_DAYS,
  HT_SWITCH_FOLLOWUP_KEY,
  HT_SWITCH_SWEEP_SOURCE,
  isRetryable,
  repriceAsHt,
  skipReason,
  type SkipReason,
} from '../ht-switch.rules';
import {
  isTtcPriced,
  lockQuoteForEdit,
  planRebalance,
  readOneQuoteMoney,
} from '../quote-money';

const DAY_MS = 24 * 60 * 60 * 1000;
const BATCH_SIZE = 100;
const QUOTE_UPDATED = 'quotation_updated';

/** Why a quote was left legacy: a skip rule, or a plan the sweep refuses. */
export type SweepSkip = SkipReason | 'rebalance_unexpected' | 'error';

/** What one quote's transaction did. */
export type SweepOutcome =
  | { kind: 'repriced'; event: QuotationRepricedEvent | null }
  | { kind: 'marked_ht' }
  | { kind: 'skipped'; reason: SweepSkip };

/** The tally of a pass, logged and stored as the run's report. */
export interface SweepReport {
  repriced: number;
  markedHt: number;
  skipped: Partial<Record<SweepSkip, number>>;
  /** The quotes still legacy after the pass, with their reason. */
  legacy: Array<{ quotationId: string; reason: SweepSkip }>;
}

/** What the sweep reads of a quote under its lock. */
const SWEEP_QUOTE_SELECT = {
  id: true,
  orderId: true,
  quotationNumber: true,
  status: true,
  deletedAt: true,
  packId: true,
  pricesIncludeTax: true,
  currency: true,
  treatmentFees: true,
  fabricationFees: true,
  deliveryFees: true,
  discountAmount: true,
  totalTtc: true,
  totalPrice: true,
  paidAmount: true,
  order: {
    select: {
      orderCode: true,
      doctorId: true,
      deletedAt: true,
      status: true,
      patient: { select: { fullName: true } },
    },
  },
  installments: {
    select: {
      id: true,
      installmentNumber: true,
      amount: true,
      status: true,
      // Attempts on the row that may still settle or that settled.
      payments: {
        where: {
          status: {
            in: [...IN_FLIGHT_PAYMENT_STATUSES, ...RECEIVED_PAYMENT_STATUSES],
          },
        },
        select: { status: true },
      },
    },
    orderBy: { installmentNumber: 'asc' },
  },
  stepBatches: { select: { status: true } },
} satisfies Prisma.QuotationSelect;

type SweepQuote = Prisma.QuotationGetPayload<{
  select: typeof SWEEP_QUOTE_SELECT;
}>;

const isInFlight = (status: PaymentRecordStatus) =>
  IN_FLIGHT_PAYMENT_STATUSES.includes(status);

/**
 * The follow-up of the switch to HT prices (REMAINDER-SPEC D10).
 *
 * At boot (after HT_SWITCH_BOOT_DELAY_MS, default 20 s) and then every
 * HT_SWITCH_RETRY_MS (default 10 min), for 7 days from the marker's
 * startedAt:
 *   1. the instance whose DataMigrationRun insert wins bells the doctors
 *      of the quotes the switch-day SQL re-priced, once (bellEligible);
 *   2. a sweep re-prices, one locked transaction per quote, the legacy
 *      quotes the SQL could not (a dead card attempt, a cancelled
 *      installment, a packless quote), marks a legacy HT packless quote,
 *      and leaves the others with a reason; an attempt in flight is
 *      retried on the next pass.
 * At the window's end: one warning listing what is still legacy, the run
 * marked finished, the timers cleared. Off under test, with
 * HT_SWITCH_DISABLED=true, and when the switch never ran (no priceBasis
 * row in the settings history).
 */
@Injectable()
export class HtSwitchFollowupService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(HtSwitchFollowupService.name);
  private bootTimer: ReturnType<typeof setTimeout> | null = null;
  private retryTimer: ReturnType<typeof setInterval> | null = null;
  private running = false;
  /** The last pass's report: the reasons the closing warning lists. */
  private lastReport: SweepReport | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
  ) {}

  /** Off under test and behind HT_SWITCH_DISABLED=true. */
  static disabled(
    nodeEnv: string = env.nodeEnv,
    flag: string | undefined = process.env.HT_SWITCH_DISABLED,
  ): boolean {
    return nodeEnv === 'test' || flag === 'true';
  }

  onApplicationBootstrap(): void {
    if (HtSwitchFollowupService.disabled()) return;
    const delay = numberFromEnv('HT_SWITCH_BOOT_DELAY_MS', 20_000);
    this.bootTimer = setTimeout(() => {
      this.bootTimer = null;
      void this.start();
    }, delay);
    this.bootTimer.unref();
  }

  onModuleDestroy(): void {
    this.stop();
  }

  /** Clear both timers (the window closed, or the app shuts down). */
  stop(): void {
    if (this.bootTimer) clearTimeout(this.bootTimer);
    if (this.retryTimer) clearInterval(this.retryTimer);
    this.bootTimer = null;
    this.retryTimer = null;
  }

  /**
   * The first pass: the marker (and the SQL bells when this instance wins
   * it), a sweep, then the retry timer while the window is open.
   */
  async start(now: Date = new Date()): Promise<void> {
    try {
      if ((await readHtPricingSince(this.prisma)) === null) {
        this.logger.log('HT follow-up: the switch never ran, nothing to do.');
        return;
      }
      // PrismaService exposes raw SQL and DataMigrationRun only on a
      // transaction client.
      const claimed = await this.prisma.$transaction(
        (tx) => tx.$queryRaw<Array<{ key: string }>>`
          INSERT INTO "DataMigrationRun" ("key") VALUES (${HT_SWITCH_FOLLOWUP_KEY})
          ON CONFLICT DO NOTHING RETURNING "key"`,
      );
      if (claimed.length > 0) await this.bellSqlRows(now);
      if (!(await this.tick(now))) return;
      // At least 1 s: 0 would turn the retry into a busy loop.
      const every = numberFromEnv('HT_SWITCH_RETRY_MS', 600_000, 1_000);
      this.retryTimer = setInterval(() => void this.tick(), every);
      this.retryTimer.unref();
    } catch (error) {
      this.logger.error(
        `HT follow-up failed to start: ${(error as Error).message}`,
      );
    }
  }

  /**
   * One pass while the window is open; at its end the closing report.
   * Returns whether the follow-up goes on. Passes never overlap.
   */
  async tick(now: Date = new Date()): Promise<boolean> {
    if (this.running) return true;
    this.running = true;
    try {
      const run = await this.prisma.$transaction((tx) =>
        tx.dataMigrationRun.findUnique({
          where: { key: HT_SWITCH_FOLLOWUP_KEY },
          select: { startedAt: true, finishedAt: true },
        }),
      );
      if (!run || run.finishedAt) {
        this.stop();
        return false;
      }
      if (!followupWindow(run.startedAt, now).open) {
        await this.finish(now);
        return false;
      }
      const report = await this.sweep();
      this.lastReport = report;
      this.logger.log(`HT follow-up: ${reportLine(report)}`);
      return true;
    } catch (error) {
      this.logger.error(
        `HT follow-up pass failed: ${(error as Error).message}`,
      );
      return true;
    } finally {
      this.running = false;
    }
  }

  /**
   * The bells of the quotes the switch-day SQL re-priced: its rows of the
   * last 30 days, filtered by bellEligible on the quote as it is now.
   */
  async bellSqlRows(now: Date): Promise<number> {
    const rows = await this.prisma.orderAuditLog.findMany({
      where: {
        action: QUOTE_UPDATED,
        createdAt: {
          gte: new Date(now.getTime() - HT_SWITCH_BELL_DAYS * DAY_MS),
        },
        metadata: { path: ['kind'], equals: HT_SWITCH_AUDIT_KIND },
      },
      select: { createdAt: true, changes: true, metadata: true },
      orderBy: { createdAt: 'asc' },
    });
    const ids = [
      ...new Set(
        rows
          .map((row) => jsonObject(row.metadata).quotationId)
          .filter((id): id is string => typeof id === 'string'),
      ),
    ];
    if (ids.length === 0) return 0;
    const quotes = await this.prisma.quotation.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        orderId: true,
        quotationNumber: true,
        status: true,
        deletedAt: true,
        pricesIncludeTax: true,
        currency: true,
        tvaRate: true,
        order: {
          select: {
            orderCode: true,
            doctorId: true,
            patient: { select: { fullName: true } },
          },
        },
      },
    });
    const byId = new Map(quotes.map((quote) => [quote.id, quote]));
    let sent = 0;
    for (const row of rows) {
      const metadata = jsonObject(row.metadata);
      const quote =
        typeof metadata.quotationId === 'string'
          ? (byId.get(metadata.quotationId) ?? null)
          : null;
      if (!quote || !bellEligible(row, quote, now)) continue;
      const total = jsonObject(jsonObject(row.changes).totalTtc);
      const event: QuotationRepricedEvent = {
        quotationId: quote.id,
        quotationNumber: quote.quotationNumber,
        orderId: quote.orderId,
        orderCode: quote.order.orderCode,
        doctorId: quote.order.doctorId,
        patientName: quote.order.patient?.fullName ?? null,
        previousTotal: dec(total.from as Prisma.Decimal.Value).toFixed(3),
        newTotal: dec(total.to as Prisma.Decimal.Value).toFixed(3),
        currency: quote.currency,
        tvaRate: toAmount(
          (metadata.tvaRate as Prisma.Decimal.Value | undefined) ??
            quote.tvaRate,
        ),
      };
      this.events.emit(NotificationEvents.QuotationRepriced, event);
      sent += 1;
      // One bell per quote, even if the SQL ran twice on it.
      byId.delete(quote.id);
    }
    this.logger.log(`HT follow-up: ${sent} switch-day bell(s) sent.`);
    return sent;
  }

  /**
   * Every legacy quote still draft, sent or approved, by batches of 100 in
   * createdAt order, one transaction each. The bells leave after each
   * commit.
   */
  async sweep(): Promise<SweepReport> {
    const report: SweepReport = {
      repriced: 0,
      markedHt: 0,
      skipped: {},
      legacy: [],
    };
    const rate = (await readTreatmentFeeSettings(this.prisma)).defaultTvaRate;
    let cursor: { createdAt: Date; id: string } | null = null;
    for (;;) {
      const page: Array<{ id: string; createdAt: Date }> =
        await this.prisma.quotation.findMany({
          where: {
            deletedAt: null,
            pricesIncludeTax: null,
            status: {
              in: [
                QuotationStatus.draft,
                QuotationStatus.sent,
                QuotationStatus.approved,
              ],
            },
            ...(cursor
              ? {
                  OR: [
                    { createdAt: { gt: cursor.createdAt } },
                    { createdAt: cursor.createdAt, id: { gt: cursor.id } },
                  ],
                }
              : {}),
          },
          select: { id: true, createdAt: true },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          take: BATCH_SIZE,
        });
      for (const { id } of page) {
        const outcome = await this.sweepOne(id, rate);
        if (outcome.kind === 'repriced') {
          report.repriced += 1;
          if (outcome.event) {
            this.events.emit(
              NotificationEvents.QuotationRepriced,
              outcome.event,
            );
          }
        } else if (outcome.kind === 'marked_ht') {
          report.markedHt += 1;
        } else {
          report.skipped[outcome.reason] =
            (report.skipped[outcome.reason] ?? 0) + 1;
          if (outcome.reason !== 'already_marked') {
            report.legacy.push({ quotationId: id, reason: outcome.reason });
          }
        }
      }
      if (page.length < BATCH_SIZE) break;
      const last = page[page.length - 1];
      cursor = { createdAt: last.createdAt, id: last.id };
    }
    return report;
  }

  /** One quote, under lockQuoteForEdit (installments, then the quote). */
  async sweepOne(id: string, rate: Prisma.Decimal): Promise<SweepOutcome> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockQuoteForEdit(tx, id);
        const quote = await tx.quotation.findUnique({
          where: { id },
          select: SWEEP_QUOTE_SELECT,
        });
        if (!quote) return { kind: 'skipped', reason: 'status' };
        const money = await readOneQuoteMoney(tx, id);
        // An installment payment of the order that lost its quote link
        // (installment onDelete SetNull) still counts, like the SQL's.
        const orderPayments = await tx.payment.findMany({
          where: {
            orderId: quote.orderId,
            purpose: PaymentPurpose.installment,
            status: {
              in: [...IN_FLIGHT_PAYMENT_STATUSES, ...RECEIVED_PAYMENT_STATUSES],
            },
          },
          select: { status: true },
        });
        const invoices = await tx.invoice.count({
          where: {
            orderId: quote.orderId,
            treatmentFeeOrderId: null,
            deletedAt: null,
            status: { in: [InvoiceStatus.issued, InvoiceStatus.paid] },
          },
        });
        const ttcPriced = isTtcPriced(quote);
        const reason = skipReason({
          pricesIncludeTax: quote.pricesIncludeTax,
          deletedAt: quote.deletedAt,
          status: quote.status,
          packId: quote.packId,
          ttcPriced,
          order: quote.order,
          paidAmount: quote.paidAmount,
          receivedCount: money.receivedCount,
          inFlightCount:
            money.inFlightCount +
            orderPayments.filter((p) => isInFlight(p.status)).length +
            quote.installments.filter((row) =>
              row.payments.some((p) => isInFlight(p.status)),
            ).length,
          orderPaymentReceived:
            orderPayments.some((p) => !isInFlight(p.status)) ||
            quote.installments.some((row) =>
              row.payments.some((p) => !isInFlight(p.status)),
            ),
          installments: quote.installments,
          batches: quote.stepBatches,
          invoiced: invoices > 0,
          money: quote,
        });
        if (reason) return { kind: 'skipped', reason };
        if (!ttcPriced) {
          // A legacy packless quote already computed HT: say so, no money
          // moves and nobody is belled.
          await tx.quotation.update({
            where: { id },
            data: { pricesIncludeTax: false },
          });
          return { kind: 'marked_ht' };
        }
        return this.reprice(tx, quote, rate);
      });
    } catch (error) {
      this.logger.warn(
        `HT follow-up: quote ${id} left as is (${(error as Error).message}).`,
      );
      return { kind: 'skipped', reason: 'error' };
    }
  }

  /**
   * The switch-day SQL's re-pricing, under the lock: the net becomes the
   * HT, the TVA is added on top, a pack quote's plan follows the new total
   * through planRebalance, the stored PDF is dropped; a quote the doctor
   * saw gets the SQL's audit row (source sweep) and a bell.
   */
  private async reprice(
    tx: Prisma.TransactionClient,
    quote: SweepQuote,
    rate: Prisma.Decimal,
  ): Promise<SweepOutcome> {
    const priced = repriceAsHt(quote, rate);
    if (!priced) return { kind: 'skipped', reason: 'inconsistent' };
    const { taxed } = priced;
    const plan = planRebalance({
      newTotal: taxed.ttc,
      received: new Prisma.Decimal(0),
      installments: quote.installments.map((row) => ({
        id: row.id,
        installmentNumber: row.installmentNumber,
        amount: row.amount,
        status: row.status,
        inFlight: row.payments.some((p) => isInFlight(p.status)),
      })),
    });
    if (plan.cancelled.length > 0 || plan.extra !== null) {
      return { kind: 'skipped', reason: 'rebalance_unexpected' };
    }
    const tvaRate = priced.rate.toNumber();
    await tx.quotation.update({
      where: { id: quote.id },
      data: {
        pricesIncludeTax: false,
        tvaRate,
        subTotalHt: toAmount(taxed.ht),
        tvaAmount: toAmount(taxed.tva),
        totalTtc: toAmount(taxed.ttc),
        ...(quote.packId
          ? { totalPrice: taxed.ttc, remainingAmount: taxed.ttc }
          : {}),
        pdfFilePath: null,
      },
    });
    for (const change of plan.changes) {
      await tx.quoteInstallment.update({
        where: { id: change.id },
        data: { amount: change.to },
      });
    }
    const previousTotal = dec(quote.totalTtc);
    if (quote.status === QuotationStatus.draft) {
      return { kind: 'repriced', event: null };
    }
    // The SQL's row, plus its source: a system row (no actor).
    await tx.orderAuditLog.create({
      data: {
        orderId: quote.orderId,
        actorId: null,
        actorName: null,
        actorRole: null,
        action: QUOTE_UPDATED,
        changes: {
          totalTtc: { from: toAmount(previousTotal), to: toAmount(taxed.ttc) },
        },
        metadata: {
          quotationId: quote.id,
          quotationNumber: quote.quotationNumber,
          quotationStatus: quote.status,
          kind: HT_SWITCH_AUDIT_KIND,
          source: HT_SWITCH_SWEEP_SOURCE,
          tvaRate,
          subTotalHt: toAmount(taxed.ht),
          tvaAmount: toAmount(taxed.tva),
        },
      },
    });
    return {
      kind: 'repriced',
      event: {
        quotationId: quote.id,
        quotationNumber: quote.quotationNumber,
        orderId: quote.orderId,
        orderCode: quote.order.orderCode,
        doctorId: quote.order.doctorId,
        patientName: quote.order.patient?.fullName ?? null,
        previousTotal: previousTotal.toFixed(3),
        newTotal: taxed.ttc.toFixed(3),
        currency: quote.currency,
        tvaRate,
      },
    };
  }

  /**
   * The window closed: what is still legacy (nothing re-priced any more),
   * with the reason the last pass gave, in one warning; the run marked
   * finished with that list as its report; the timers cleared.
   */
  private async finish(now: Date): Promise<void> {
    const left = await this.prisma.quotation.findMany({
      where: {
        deletedAt: null,
        pricesIncludeTax: null,
        status: {
          in: [
            QuotationStatus.draft,
            QuotationStatus.sent,
            QuotationStatus.approved,
          ],
        },
      },
      select: { id: true, quotationNumber: true },
      orderBy: { createdAt: 'asc' },
    });
    const reasons = new Map(
      (this.lastReport?.legacy ?? []).map((row) => [
        row.quotationId,
        row.reason,
      ]),
    );
    const legacy = left.map((q) => ({
      quotationId: q.id,
      quotationNumber: q.quotationNumber,
      reason: reasons.get(q.id) ?? 'unknown',
    }));
    if (legacy.length > 0) {
      this.logger.warn(
        `HT follow-up: the 7-day window closed with ${legacy.length} legacy quote(s) left as is: ${legacy
          .map((q) => `${q.quotationNumber ?? q.quotationId} (${q.reason})`)
          .join(', ')}.`,
      );
    }
    const report = { closedAt: now.toISOString(), legacy };
    await this.prisma.$transaction((tx) =>
      tx.dataMigrationRun.update({
        where: { key: HT_SWITCH_FOLLOWUP_KEY },
        data: { finishedAt: now, report },
      }),
    );
    this.stop();
  }
}

/** « repriced n, marked_ht n, skipped n (reason counts) ». */
export function reportLine(report: SweepReport): string {
  const skipped = Object.entries(report.skipped);
  const total = skipped.reduce((acc, [, n]) => acc + (n ?? 0), 0);
  const reasons = skipped
    .map(
      ([reason, n]) =>
        `${reason}${isRetryable(reason) ? ' (retried)' : ''} ${n}`,
    )
    .join(', ');
  return `repriced ${report.repriced}, marked_ht ${report.markedHt}, skipped ${total}${reasons ? ` (${reasons})` : ''}`;
}

/**
 * A millisecond setting: unset, blank ('' reads as 0), not a number or
 * below `min` → the fallback.
 */
export function numberFromEnv(name: string, fallback: number, min = 0): number {
  const text = process.env[name]?.trim();
  if (!text) return fallback;
  const raw = Number(text);
  return Number.isFinite(raw) && raw >= min ? raw : fallback;
}

function jsonObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
