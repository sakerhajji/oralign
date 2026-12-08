import { Inject, Injectable, Logger } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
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
import { addTax, type NumLike } from '../../common/billing/tax-split';
import { INITIAL_ORDERS_ONLY } from '../../orders/order-kind';
import { feeFacts } from '../../orders/services/treatment-fee-transfer';
import {
  chargeStatusOf,
  hasLiveQuote,
} from '../../orders/supplemental/supplemental-charge.rules';
import { treatmentFeeSettled } from '../../payments/services/payment-rules';
import { PACK_DISPLAY_ORDER } from '../../packs/pack-order';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AVAILABLE_PACK_SELECT,
  toAvailablePack,
  type AvailablePackDto,
} from './available-pack.projection';

const CACHE_TTL_MS = 30_000; // 30 s — per-doctor, smaller blast radius

const startOfDay = (d = new Date()): Date => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

const startOfMonth = (d = new Date()): Date => {
  const x = new Date(d);
  x.setDate(1);
  x.setHours(0, 0, 0, 0);
  return x;
};

const subMonths = (d: Date, n: number): Date => {
  const x = new Date(d);
  x.setMonth(x.getMonth() - n);
  return x;
};

const toNumber = (
  value: Prisma.Decimal | number | null | undefined,
): number => {
  if (value == null) return 0;
  if (typeof value === 'number') return value;
  return Number(value.toString());
};

/** The quote columns a row of the money popups shows. */
const MONEY_QUOTE_SELECT = {
  id: true,
  totalPrice: true,
  paidAmount: true,
  currency: true,
  paymentStatus: true,
  updatedAt: true,
  packName: true,
  order: {
    select: {
      id: true,
      orderCode: true,
      orderType: true,
      patient: { select: { id: true, fullName: true } },
    },
  },
} satisfies Prisma.QuotationSelect;

/** The child columns the supplemental-charge totals read. */
export const CHILD_CHARGE_SELECT = {
  orderType: true,
  status: true,
  treatmentFeePaidAt: true,
  treatmentFeePaymentStatus: true,
  treatmentFeeRejectedAt: true,
  treatmentFeeAmount: true,
  treatmentFeeWithholdingAmount: true,
  treatmentFeeStampAmount: true,
  supplementalRequest: {
    select: { reviewStatus: true, coverageStatus: true, chargeHt: true },
  },
  quotation: { select: { status: true, deletedAt: true } },
} satisfies Prisma.DentalOrderSelect;

export type ChildChargeRow = Prisma.DentalOrderGetPayload<{
  select: typeof CHILD_CHARGE_SELECT;
}>;

/** CHILD_CHARGE_SELECT plus what a row of the money popups shows. */
export const CHILD_CHARGE_ROW_SELECT = {
  ...CHILD_CHARGE_SELECT,
  id: true,
  orderCode: true,
  updatedAt: true,
  patient: { select: { fullName: true } },
} satisfies Prisma.DentalOrderSelect;

export type ChildChargeListRow = Prisma.DentalOrderGetPayload<{
  select: typeof CHILD_CHARGE_ROW_SELECT;
}>;

/**
 * One child that moves a money card: the TTC it still owes
 * (`outstanding`) or what its payment settled (`collected`).
 */
export interface ChildChargeEntry<R extends ChildChargeRow = ChildChargeRow> {
  row: R;
  side: 'outstanding' | 'collected';
  amount: Prisma.Decimal;
}

/**
 * What the doctor's paid supplemental requests add to the money cards
 * (REMAINDER-SPEC D.2 task 9) AND to the popups behind them: the one rule
 * both read, so a card and its popup cannot drift. An abandoned child
 * (canceled, cancelled, rejected) never adds an outstanding amount, but
 * money it already received stays collected (chargeStatusOf: money
 * received wins; no refund in this release), as the admin dashboard, the
 * payments desk and the FACTURE count it. A child still billed through its
 * quote is already in the quote figures:
 *   outstanding  the TTC (HT price + TVA at the live rate) of a charge set
 *                and still to pay (payable, or a refused transfer); stamp
 *                and retenue are the payment's, not the debt's;
 *   collected    what a paid charge settled (cash + retenue - stamp).
 * Any other child (no price yet, a transfer awaiting the admin) adds
 * nothing.
 */
export function childChargeEntries<R extends ChildChargeRow>(
  rows: readonly R[],
  tvaRate: NumLike,
): ChildChargeEntry<R>[] {
  const entries: ChildChargeEntry<R>[] = [];
  for (const row of rows) {
    // chargeStatusOf already gives an abandoned child no outstanding.
    const status = chargeStatusOf(
      row,
      feeFacts(row),
      row.supplementalRequest,
      hasLiveQuote(row.quotation),
    );
    if (status === 'paid') {
      entries.push({
        row,
        side: 'collected',
        amount: treatmentFeeSettled(row),
      });
    } else if (status === 'payable' || status === 'refused') {
      entries.push({
        row,
        side: 'outstanding',
        amount: addTax(row.supplementalRequest?.chargeHt, tvaRate).ttc,
      });
    }
  }
  return entries;
}

/** The two sums of childChargeEntries, as JSON numbers. */
export function sumChildCharges(entries: readonly ChildChargeEntry[]): {
  outstanding: number;
  collected: number;
} {
  let outstanding = new Prisma.Decimal(0);
  let collected = new Prisma.Decimal(0);
  for (const entry of entries) {
    if (entry.side === 'collected') {
      collected = collected.plus(entry.amount);
    } else {
      outstanding = outstanding.plus(entry.amount);
    }
  }
  return {
    outstanding: outstanding.toNumber(),
    collected: collected.toNumber(),
  };
}

/** What the children add to the money cards (childChargeEntries, summed). */
export function childChargeTotals(
  rows: readonly ChildChargeRow[],
  tvaRate: NumLike,
): { outstanding: number; collected: number } {
  return sumChildCharges(childChargeEntries(rows, tvaRate));
}

/** Where the money of a popup row comes from. */
export type DoctorMoneyRowSource = 'quote' | 'supplemental_charge';

/** A row of the "Outstanding balance" and "Paid orders" popups. */
export interface DoctorMoneyRow {
  orderId: string;
  orderCode: string;
  /** initial, or the kind of a supplemental child. */
  orderType: OrderType;
  /**
   * quote: the order's approved quote; supplemental_charge: a child's
   * charge, paid on the fee rails (no quote, so no quote tab).
   */
  source: DoctorMoneyRowSource;
  patientName: string | null;
  packName: string | null;
  totalPrice: number;
  paidAmount: number;
  remaining: number;
  currency: string;
  paymentStatus: QuotationPaymentStatus;
  updatedAt: string;
}

/** The most rows a popup returns; its total still sums every row. */
const POPUP_ROW_CAP = 100;

/** Newest first, capped at POPUP_ROW_CAP. */
function newestRows(rows: DoctorMoneyRow[]): DoctorMoneyRow[] {
  return [...rows]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, POPUP_ROW_CAP);
}

/**
 * The popup row of a child's charge (an entry of childChargeEntries): a
 * due charge owes its whole TTC, a paid one shows what it settled, dated
 * by its settlement.
 */
export function chargeMoneyRow(
  entry: ChildChargeEntry<ChildChargeListRow>,
): DoctorMoneyRow {
  const { row } = entry;
  const amount = entry.amount.toNumber();
  const paid = entry.side === 'collected';
  return {
    orderId: row.id,
    orderCode: row.orderCode,
    orderType: row.orderType,
    source: 'supplemental_charge',
    patientName: row.patient?.fullName ?? null,
    packName: null,
    totalPrice: amount,
    paidAmount: paid ? amount : 0,
    remaining: paid ? 0 : amount,
    currency: 'TND',
    paymentStatus: paid
      ? QuotationPaymentStatus.paid
      : QuotationPaymentStatus.pending,
    updatedAt: (paid && row.treatmentFeePaidAt
      ? row.treatmentFeePaidAt
      : row.updatedAt
    ).toISOString(),
  };
}

/**
 * Doctor dashboard service — every KPI scoped to a single doctor.
 *
 * The doctor sees ONLY their own data. Caller passes the JWT subject
 * (sub = doctor user id) and the service hard-filters every query
 * with `doctorId = sub`.
 *
 * Cached per-doctor for 30 s — most "I just refreshed my dashboard"
 * traffic hits the cache, and a fresh write to one of their orders
 * busts it via the dashboard events listener.
 */
@Injectable()
export class DoctorDashboardService {
  private readonly logger = new Logger(DoctorDashboardService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  cacheKey(doctorId: string): string {
    return `doctor-dashboard:${doctorId}`;
  }

  async invalidateDoctor(doctorId: string): Promise<void> {
    await this.cache.del(this.cacheKey(doctorId));
  }

  async getKpis(doctorId: string) {
    const key = this.cacheKey(doctorId);
    const cached = await this.cache.get<unknown>(key);
    if (cached) return cached;

    const now = new Date();
    const dayStart = startOfDay(now);
    const monthStart = startOfMonth(now);
    const prevMonthStart = startOfMonth(subMonths(now, 1));
    // Every ORDER count below counts cases: a supplemental request is part
    // of its case, not a new one. Money (revenue, debt, payments) keeps
    // the requests: what they cost is real (see orderFilter below).
    const caseFilter = { doctorId, deletedAt: null, ...INITIAL_ORDERS_ONLY };

    const [
      ordersTotal,
      ordersToday,
      ordersThisMonth,
      ordersPrevMonth,
      ordersSubmitted,
      ordersCompleted,
      ordersInTreatment,
      ordersInPayment,
      patientsTotal,
      newPatientsThisMonth,
    ] = await this.prisma.$transaction([
      this.prisma.dentalOrder.count({ where: caseFilter }),
      this.prisma.dentalOrder.count({
        where: { ...caseFilter, createdAt: { gte: dayStart } },
      }),
      this.prisma.dentalOrder.count({
        where: { ...caseFilter, createdAt: { gte: monthStart } },
      }),
      this.prisma.dentalOrder.count({
        where: {
          ...caseFilter,
          createdAt: { gte: prevMonthStart, lt: monthStart },
        },
      }),
      this.prisma.dentalOrder.count({
        where: {
          ...caseFilter,
          status: { in: [OrderStatus.submitted, OrderStatus.under_review] },
        },
      }),
      this.prisma.dentalOrder.count({
        where: { ...caseFilter, status: OrderStatus.finished },
      }),
      this.prisma.dentalOrder.count({
        where: {
          ...caseFilter,
          status: {
            in: [
              OrderStatus.treatment_planning,
              OrderStatus.treatment_plan_ready,
              OrderStatus.revision_requested,
              OrderStatus.treatment_approved,
            ],
          },
        },
      }),
      this.prisma.dentalOrder.count({
        where: {
          ...caseFilter,
          status: {
            in: [
              OrderStatus.quotation_sent,
              OrderStatus.payment_plan_selected,
              OrderStatus.payment_pending,
              OrderStatus.payment_review,
            ],
          },
        },
      }),
      this.prisma.patient.count({ where: { doctorId, deletedAt: null } }),
      this.prisma.patient.count({
        where: { doctorId, deletedAt: null, createdAt: { gte: monthStart } },
      }),
    ]);

    // ── Order breakdown ─────────────────────────────────────────────
    //
    // We count ORDERS (not quotations) by their active quotation's
    // payment status. This makes the breakdown invariant by
    // construction:
    //
    //   paid + unpaid + noActiveQuote === total
    //
    // Counting quotations instead would let `Quotation.orderId @unique`
    // semantics drift away from the order-count denominator whenever
    // a quotation referenced a soft-deleted order — which is what
    // caused the original "5 unpaid + 8 paid > 7 total" report.
    //
    // QUALIFYING-QUOTE rule for paid / unpaid / outstanding:
    //
    //   • deletedAt: null         — quote is live
    //   • packId: { not: null }   — admin has finalised the price
    //   • status: approved        — DOCTOR HAS COMMITTED to the quote
    //
    // The status guard is the one that fixes the previous bug. A
    // quotation with `paymentStatus = pending` is just the default —
    // it does NOT mean "the doctor owes money". The debt only exists
    // once the doctor has APPROVED the quote (status = approved).
    // Draft / sent / rejected / canceled quotes have no committed
    // price → they must NOT appear in unpaid or outstanding.
    //
    // The three ORDER counts use `caseFilter`, like the total, so the
    // invariant holds; the money aggregates and the payment counts use
    // `orderFilter` (supplemental requests included). Both exclude
    // archived orders consistently across all cards.
    const orderFilter = { doctorId, deletedAt: null };
    const QUALIFYING_QUOTE = {
      deletedAt: null,
      packId: { not: null },
      status: QuotationStatus.approved,
    } as const;
    const [ordersPaid, ordersUnpaid, ordersWithoutActiveQuote] =
      await this.prisma.$transaction([
        this.prisma.dentalOrder.count({
          where: {
            ...caseFilter,
            quotation: {
              ...QUALIFYING_QUOTE,
              paymentStatus: QuotationPaymentStatus.paid,
            },
          },
        }),
        this.prisma.dentalOrder.count({
          where: {
            ...caseFilter,
            quotation: {
              ...QUALIFYING_QUOTE,
              paymentStatus: {
                in: [
                  QuotationPaymentStatus.pending,
                  QuotationPaymentStatus.partially_paid,
                ],
              },
            },
          },
        }),
        this.prisma.dentalOrder.count({
          where: {
            ...caseFilter,
            // "Order isn't a committed debt yet" — funnels everything
            // that doesn't qualify as paid OR unpaid:
            //   • No quotation row at all (DRAFT order)
            //   • Soft-deleted quotation
            //   • Quotation exists but `packId IS NULL` (admin hasn't
            //     finalised the price)
            //   • Quotation exists + priced BUT not yet approved by
            //     the doctor (status in draft / sent / rejected /
            //     canceled). This is the case that was wrongly being
            //     counted as outstanding before.
            OR: [
              { quotation: null },
              { quotation: { deletedAt: { not: null } } },
              { quotation: { deletedAt: null, packId: null } },
              {
                quotation: {
                  deletedAt: null,
                  packId: { not: null },
                  status: { not: QuotationStatus.approved },
                },
              },
            ],
          },
        }),
      ]);

    // Sanity check — should always pass after this refactor, but log
    // loud if it ever drifts so we catch the regression instantly
    // instead of relying on a doctor noticing weird numbers on a card.
    if (ordersPaid + ordersUnpaid + ordersWithoutActiveQuote !== ordersTotal) {
      this.logger.warn(
        `KPI breakdown drift for doctor ${doctorId}: ` +
          `paid(${ordersPaid}) + unpaid(${ordersUnpaid}) + noQuote(${ordersWithoutActiveQuote}) ` +
          `!== total(${ordersTotal}). Sum=${ordersPaid + ordersUnpaid + ordersWithoutActiveQuote}.`,
      );
    }

    // Revenue + outstanding still come from quotation aggregates
    // because they need the price/paid columns. Same QUALIFYING_QUOTE
    // filter as the counts above, so a quotation that doesn't qualify
    // as paid/unpaid there cannot inflate revenue or outstanding here
    // either. `orderFilter`, not `caseFilter`: a chargeable
    // supplemental request's quote is real money.
    const [paidAgg, unpaidAgg, allAgg] = await this.prisma.$transaction([
      this.prisma.quotation.aggregate({
        _count: { _all: true },
        _sum: { totalPrice: true, paidAmount: true },
        where: {
          ...QUALIFYING_QUOTE,
          paymentStatus: QuotationPaymentStatus.paid,
          order: orderFilter,
        },
      }),
      this.prisma.quotation.aggregate({
        _count: { _all: true },
        _sum: { totalPrice: true, paidAmount: true },
        where: {
          ...QUALIFYING_QUOTE,
          paymentStatus: {
            in: [
              QuotationPaymentStatus.pending,
              QuotationPaymentStatus.partially_paid,
            ],
          },
          order: orderFilter,
        },
      }),
      this.prisma.quotation.aggregate({
        _count: { _all: true },
        _sum: { totalPrice: true, paidAmount: true },
        where: { ...QUALIFYING_QUOTE, order: orderFilter },
      }),
    ]);

    // Same soft-delete filter on the order relation — payments tied
    // to deleted orders shouldn't show up in the dashboard counters.
    const [
      paymentsPending,
      paymentsCompleted,
      paymentsFailed,
      paymentsAwaiting,
    ] = await this.prisma.$transaction([
      this.prisma.payment.count({
        where: { status: PaymentRecordStatus.pending, order: orderFilter },
      }),
      this.prisma.payment.count({
        where: { status: PaymentRecordStatus.success, order: orderFilter },
      }),
      this.prisma.payment.count({
        where: {
          status: {
            in: [PaymentRecordStatus.failed, PaymentRecordStatus.rejected],
          },
          order: orderFilter,
        },
      }),
      this.prisma.payment.count({
        where: {
          status: PaymentRecordStatus.awaiting_confirmation,
          order: orderFilter,
        },
      }),
    ]);

    // Paid supplemental requests (fee rails, no quote): their settled
    // charges are revenue collected, their set and unpaid charges debt.
    const charges = await this.childCharges(doctorId);
    const totalRevenue = toNumber(paidAgg._sum.totalPrice) + charges.collected;
    const paidAmount =
      toNumber(paidAgg._sum.paidAmount) +
      toNumber(unpaidAgg._sum.paidAmount) +
      charges.collected;
    const unpaidDebt =
      Math.max(
        0,
        toNumber(unpaidAgg._sum.totalPrice) -
          toNumber(unpaidAgg._sum.paidAmount),
      ) + charges.outstanding;

    // Current pack: the latest paid quotation with a packId attached
    // is the doctor's "current" pack snapshot. No DoctorSubscription
    // table yet — TODO when subscription model is introduced.
    const latestPaidWithPack = await this.prisma.quotation.findFirst({
      where: {
        deletedAt: null,
        order: { doctorId, deletedAt: null },
        packId: { not: null },
      },
      orderBy: { sentAt: 'desc' },
      select: {
        id: true,
        packId: true,
        sentAt: true,
        approvedAt: true,
        pack: {
          select: {
            id: true,
            name: true,
            description: true,
            isUnlimitedSteps: true,
            isUnlimitedCorrections: true,
            maxStepsPerArch: true,
            includedCorrections: true,
          },
        },
        installments: {
          select: { status: true, dueDate: true, paidAt: true },
        },
      },
    });

    // Best pack suggestion = the active pack with the highest paid
    // quotation count across the whole platform. A rough but useful
    // proxy. The doctor's own choice is excluded.
    const popularPacks = await this.prisma.quotation.groupBy({
      by: ['packId'],
      where: {
        deletedAt: null,
        order: { deletedAt: null },
        packId: { not: null },
        paymentStatus: QuotationPaymentStatus.paid,
      },
      _count: { _all: true },
      orderBy: { _count: { packId: 'desc' } },
      take: 3,
    });
    const popularPackIds = popularPacks
      .map((p) => p.packId!)
      .filter((id): id is string => !!id && id !== latestPaidWithPack?.packId);
    const suggestedPack = popularPackIds[0]
      ? await this.prisma.pack.findFirst({
          // Never suggest an archived / deactivated pack.
          where: { id: popularPackIds[0], deletedAt: null, isActive: true },
          select: { id: true, name: true, description: true, isActive: true },
        })
      : null;

    // Pack usage / remaining days. We approximate: if the pack has
    // a fixed maxStepsPerArch (not unlimited), usage = orders.created
    // since the most recent paid quote divided by maxStepsPerArch. If
    // unlimited, leave usage null. Remaining days: 90 days from the
    // paid date as a placeholder (TODO when subscription is real).
    let packExpiresAt: Date | null = null;
    let packRemainingDays: number | null = null;
    let packUsagePct: number | null = null;
    let packTotalCredits: number | null = null;
    let packUsedCredits: number | null = null;
    let packRemainingCredits: number | null = null;
    const latestPackLimit = latestPaidWithPack?.pack?.maxStepsPerArch ?? null;
    if (latestPackLimit && !latestPaidWithPack?.pack?.isUnlimitedSteps) {
      packTotalCredits = latestPackLimit;
    }
    if (latestPaidWithPack?.approvedAt) {
      packExpiresAt = new Date(latestPaidWithPack.approvedAt);
      packExpiresAt.setDate(packExpiresAt.getDate() + 90);
      packRemainingDays = Math.max(
        0,
        Math.ceil(
          (packExpiresAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000),
        ),
      );
      const max = latestPackLimit;
      if (max && !latestPaidWithPack.pack?.isUnlimitedSteps) {
        const used = await this.prisma.dentalOrder.count({
          where: {
            ...caseFilter,
            createdAt: { gte: latestPaidWithPack.approvedAt },
          },
        });
        packUsedCredits = used;
        packRemainingCredits = Math.max(0, max - used);
        packUsagePct = Math.min(100, Math.round((used / max) * 100));
      }
    }

    const result = {
      doctorId,
      generatedAt: now.toISOString(),
      orders: {
        total: ordersTotal,
        today: ordersToday,
        thisMonth: ordersThisMonth,
        prevMonth: ordersPrevMonth,
        submitted: ordersSubmitted,
        completed: ordersCompleted,
        inTreatment: ordersInTreatment,
        inPayment: ordersInPayment,
        // ORDER counts (not quotation counts) — see the comment block
        // above the breakdown query. paid + unpaid + noActiveQuote
        // === total, guaranteed.
        paid: ordersPaid,
        unpaid: ordersUnpaid,
        /**
         * Orders that don't yet have a sent quotation (DRAFT /
         * UNDER_REVIEW / etc.). Exposed so the UI can reconcile
         * total = paid + unpaid + noActiveQuote and surface a
         * "waiting for quote" segment if useful.
         */
        noActiveQuote: ordersWithoutActiveQuote,
      },
      patients: {
        total: patientsTotal,
        newThisMonth: newPatientsThisMonth,
      },
      revenue: {
        totalGenerated: totalRevenue,
        collected: paidAmount,
        unpaidDebt,
      },
      payments: {
        pending: paymentsPending,
        completed: paymentsCompleted,
        failed: paymentsFailed,
        awaitingConfirmation: paymentsAwaiting,
      },
      quotations: {
        total: allAgg._count._all,
        paid: paidAgg._count._all,
        unpaid: unpaidAgg._count._all,
      },
      currentPack: latestPaidWithPack?.pack
        ? {
            id: latestPaidWithPack.pack.id,
            name: latestPaidWithPack.pack.name,
            description: latestPaidWithPack.pack.description,
            approvedAt: latestPaidWithPack.approvedAt?.toISOString() ?? null,
            expiresAt: packExpiresAt?.toISOString() ?? null,
            remainingDays: packRemainingDays,
            usagePct: packUsagePct,
            totalCredits: packTotalCredits,
            usedCredits: packUsedCredits,
            remainingCredits: packRemainingCredits,
            isUnlimitedSteps: latestPaidWithPack.pack.isUnlimitedSteps,
          }
        : null,
      suggestedPack: suggestedPack ?? null,
    };

    await this.cache.set(key, result, CACHE_TTL_MS);
    return result;
  }

  /**
   * The doctor's approved chargeable requests (live, any kind) and the
   * company rate they are priced at. The one source of the money cards
   * (childCharges) and of their popups, read through childChargeEntries.
   */
  private async loadChildCharges(
    doctorId: string,
  ): Promise<{ rows: ChildChargeListRow[]; tvaRate: NumLike }> {
    const [rows, settings] = await Promise.all([
      this.prisma.dentalOrder.findMany({
        where: {
          doctorId,
          deletedAt: null,
          orderType: { not: OrderType.initial },
          supplementalRequest: {
            reviewStatus: SupplementalReviewStatus.approved,
            coverageStatus: SupplementalCoverageStatus.chargeable,
          },
        },
        select: CHILD_CHARGE_ROW_SELECT,
      }),
      this.prisma.companyBillingSettings.findFirst({
        where: { isActive: true },
        orderBy: { updatedAt: 'desc' },
        select: { defaultTvaRate: true },
      }),
    ]);
    // No settings row: the schema default rate (19 %).
    return { rows, tvaRate: settings?.defaultTvaRate ?? 19 };
  }

  /** What the children add to the money cards: childChargeTotals. */
  private async childCharges(
    doctorId: string,
  ): Promise<{ outstanding: number; collected: number }> {
    const { rows, tvaRate } = await this.loadChildCharges(doctorId);
    return childChargeTotals(rows, tvaRate);
  }

  /**
   * Per-order breakdown that backs the doctor's "Outstanding balance"
   * KPI popup. Returns every quotation the doctor owns where the
   * payment status is `pending` or `partially_paid`, with the
   * remaining amount pre-computed so the UI can render the list
   * without re-doing the math client-side, plus every supplemental
   * charge still to pay (childChargeEntries, `outstanding`): the same
   * two sources as the card's `unpaidDebt`, so the card and the popup
   * show the same total.
   *
   * Why a dedicated endpoint instead of reusing the orders list:
   *   • Different sort key — the popup wants newest outstanding
   *     first by quote update timestamp, not by order creation.
   *   • Different projection — only the four numeric fields plus
   *     the order/patient identity, not the full order include
   *     graph the list page hydrates.
   *   • Different access shape — the popup never paginates (a
   *     doctor with 1000 outstanding orders has bigger problems
   *     than UX); we cap the result server-side at 100 rows.
   */
  async listOutstandingOrders(doctorId: string) {
    const [rows, children] = await Promise.all([
      this.outstandingQuotes(doctorId),
      this.loadChildCharges(doctorId),
    ]);

    let quotesOutstanding = 0;
    const quoteRows = rows.map((q): DoctorMoneyRow => {
      const total = Number(q.totalPrice ?? 0);
      const paid = Number(q.paidAmount ?? 0);
      const remaining = Math.max(0, total - paid);
      quotesOutstanding += remaining;
      return {
        orderId: q.order.id,
        orderCode: q.order.orderCode,
        orderType: q.order.orderType,
        source: 'quote',
        patientName: q.order.patient?.fullName ?? null,
        packName: q.packName ?? null,
        totalPrice: total,
        paidAmount: paid,
        remaining,
        currency: q.currency ?? 'TND',
        paymentStatus: q.paymentStatus,
        updatedAt: q.updatedAt.toISOString(),
      };
    });
    const charges = childChargeEntries(children.rows, children.tvaRate).filter(
      (entry) => entry.side === 'outstanding',
    );
    const data = newestRows([...quoteRows, ...charges.map(chargeMoneyRow)]);

    return {
      // Pre-summed over EVERY row (the list is capped, the sum is not),
      // so the dialog header matches the card even past 100 rows.
      totalOutstanding:
        quotesOutstanding + sumChildCharges(charges).outstanding,
      count: data.length,
      currency: data[0]?.currency ?? 'TND',
      data,
    };
  }

  /** The approved, priced quotes of the doctor not fully paid yet. */
  private outstandingQuotes(doctorId: string) {
    return this.prisma.quotation.findMany({
      where: {
        deletedAt: null,
        // Same QUALIFYING_QUOTE rule the KPI uses:
        //   • packId set (price finalised by admin)
        //   • status = approved (doctor committed)
        //   • paymentStatus = pending | partially_paid (not yet paid)
        // A pending payment status on a draft/sent/rejected quote is
        // NOT outstanding — there's no commitment, no debt.
        packId: { not: null },
        status: QuotationStatus.approved,
        order: { doctorId, deletedAt: null },
        paymentStatus: {
          in: [
            QuotationPaymentStatus.pending,
            QuotationPaymentStatus.partially_paid,
          ],
        },
      },
      // Not capped here: the total sums every row, newestRows caps the list.
      orderBy: [{ updatedAt: 'desc' }],
      select: MONEY_QUOTE_SELECT,
    });
  }

  /**
   * Per-order breakdown that backs the doctor's "Paid orders" KPI
   * popup. Mirror of `listOutstandingOrders` but for the opposite
   * payment state — quotes that are fully paid. Same QUALIFYING_QUOTE
   * rule + sort key so both dialogs feel like two sides of the same
   * coin.
   *
   * Returns up to 100 most recently updated paid orders, the paid
   * supplemental charges (childChargeEntries, `collected`) included,
   * as the card's revenue counts them. The `totalCollected` headline
   * sums all matching rows (not capped) so the dialog's headline
   * figure is always accurate even when the list is truncated.
   */
  async listPaidOrders(doctorId: string) {
    const [rows, children] = await Promise.all([
      this.paidQuotes(doctorId),
      this.loadChildCharges(doctorId),
    ]);

    let quotesCollected = 0;
    const quoteRows = rows.map((q): DoctorMoneyRow => {
      const total = Number(q.totalPrice ?? 0);
      const paid = Number(q.paidAmount ?? 0);
      quotesCollected += paid;
      return {
        orderId: q.order.id,
        orderCode: q.order.orderCode,
        orderType: q.order.orderType,
        source: 'quote',
        patientName: q.order.patient?.fullName ?? null,
        packName: q.packName ?? null,
        totalPrice: total,
        paidAmount: paid,
        // `remaining` is always 0 for paid orders, but we ship it so
        // the frontend can reuse the OutstandingOrder row component
        // without a separate type.
        remaining: 0,
        currency: q.currency ?? 'TND',
        paymentStatus: q.paymentStatus,
        updatedAt: q.updatedAt.toISOString(),
      };
    });
    const charges = childChargeEntries(children.rows, children.tvaRate).filter(
      (entry) => entry.side === 'collected',
    );
    const data = newestRows([...quoteRows, ...charges.map(chargeMoneyRow)]);

    return {
      totalCollected: quotesCollected + sumChildCharges(charges).collected,
      count: data.length,
      currency: data[0]?.currency ?? 'TND',
      data,
    };
  }

  /** The approved, priced quotes of the doctor fully paid. */
  private paidQuotes(doctorId: string) {
    return this.prisma.quotation.findMany({
      where: {
        deletedAt: null,
        // Same qualifying-quote rule used everywhere else on the
        // dashboard — only priced + approved quotes that are fully
        // paid count here.
        packId: { not: null },
        status: QuotationStatus.approved,
        paymentStatus: QuotationPaymentStatus.paid,
        order: { doctorId, deletedAt: null },
      },
      // Not capped here: the total sums every row, newestRows caps the list.
      orderBy: [{ updatedAt: 'desc' }],
      select: MONEY_QUOTE_SELECT,
    });
  }

  /**
   * The practitioner's pack catalogue: the active packs, in the order set
   * by the admin, with their HT price per arch (null when not offered) and
   * its TTC at the company TVA rate,
   * limits, validity and localized texts. Read-only: the pack of a case is
   * the one an admin attaches to its quote. `isCurrent` marks the pack of
   * the doctor's latest paid quote.
   */
  async listAvailablePacks(doctorId: string): Promise<AvailablePackDto[]> {
    const [packs, current, settings] = await Promise.all([
      this.prisma.pack.findMany({
        where: { deletedAt: null, isActive: true },
        orderBy: PACK_DISPLAY_ORDER,
        select: AVAILABLE_PACK_SELECT,
      }),
      this.prisma.quotation.findFirst({
        where: {
          deletedAt: null,
          order: { doctorId },
          packId: { not: null },
          paymentStatus: QuotationPaymentStatus.paid,
        },
        orderBy: { sentAt: 'desc' },
        select: { packId: true },
      }),
      this.prisma.companyBillingSettings.findFirst({
        where: { isActive: true },
        orderBy: { updatedAt: 'desc' },
        select: { defaultTvaRate: true },
      }),
    ]);
    // No settings row: the schema default rate (19 %).
    const tvaRate = settings?.defaultTvaRate ?? 19;
    return packs.map((pack) =>
      toAvailablePack(pack, current?.packId ?? null, tvaRate),
    );
  }
}
