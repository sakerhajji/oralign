import {
  OrderStatus,
  OrderType,
  Prisma,
  QuotationStatus,
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
} from '@prisma/client';
import { CLOSED_ORDER_STATUSES } from '../order-status-groups';
import { QUOTE_PHASE_ORDER_STATUSES } from '../../quotations/quote-money';

/**
 * Paid supplemental requests (REMAINDER-SPEC D5-D8, design A of SPEC §2e):
 * an admin sets the HT price of an approved chargeable request; the doctor
 * pays it once on the fee rails of the CHILD order (card, transfer, or an
 * admin-recorded payment), TVA added at payment and snapshotted on the
 * child; every payment gets its FACTURE; production waits for the payment.
 *
 * Pure rules, shared by the fee service, the card checkout, the
 * supplemental services, the mappers and the plan-approval hook. No I/O.
 * Never imports supplemental.constants.ts (that file imports this one:
 * the error codes live HERE, so there is no import cycle).
 */

/** The error codes of a paid supplemental request (errorCode in the body). */
export const SUPPLEMENTAL_CHARGE_ERROR = {
  /** 400: approving as chargeable without a price. */
  REQUIRED: 'SUPPLEMENTAL_CHARGE_REQUIRED',
  /**
   * 400 on review: a price on a rejection or a non-chargeable coverage.
   * 409 on setCharge / pay-level fee routes: the child is not chargeable,
   * or it was abandoned (canceled, cancelled, rejected).
   */
  NOT_ALLOWED: 'SUPPLEMENTAL_CHARGE_NOT_ALLOWED',
  /** 409: the child has no price yet, nothing can be paid. */
  NOT_SET: 'SUPPLEMENTAL_CHARGE_NOT_SET',
  /** 409: paid, awaiting, or a card attempt in flight: the charge is frozen. */
  LOCKED: 'SUPPLEMENTAL_CHARGE_LOCKED',
  /** 409: the child still has a live quote (it is paid through that quote). */
  QUOTE_EXISTS: 'SUPPLEMENTAL_CHARGE_QUOTE_EXISTS',
} as const;

export type SupplementalChargeErrorCode =
  (typeof SUPPLEMENTAL_CHARGE_ERROR)[keyof typeof SUPPLEMENTAL_CHARGE_ERROR];

/**
 * metadata.reason of the `status_changed` audit row a settlement (or the
 * plan approval of a paid refinement) writes when it moves a child to
 * fabrication.
 */
export const CHARGE_PAID_REASON = 'supplemental_charge_paid';

/** The request kinds that can be charged (warranty never is). */
export const CHARGEABLE_KINDS: readonly OrderType[] = [
  OrderType.additional_aligners,
  OrderType.replacement,
  OrderType.transfer_template,
];

/**
 * Where a child's charge stands (C3/C4). null = no charge: an initial
 * order, a child not approved + chargeable, or an abandoned unpaid child.
 */
export type ChargeStatus =
  'needs_amount' | 'quoted' | 'payable' | 'refused' | 'awaiting' | 'paid';

/** The request columns the charge rules read. */
export interface ChargeRequestFacts {
  reviewStatus: SupplementalReviewStatus;
  coverageStatus: SupplementalCoverageStatus;
  chargeHt: Prisma.Decimal | number | string | null;
}

/** The fee state of the order (treatment-fee-transfer.ts feeFacts). */
export interface FeeFacts {
  /** treatmentFeePaidAt set. */
  paid: boolean;
  /** A transfer declaration awaiting the admin. */
  awaiting: boolean;
  /** The current declaration stands refused. */
  refused: boolean;
}

/**
 * True when the child carries a charge: a chargeable kind, approved, with
 * the chargeable coverage. Its price may still be missing (needs_amount).
 */
export function chargeApplies(
  orderType: OrderType,
  req: ChargeRequestFacts | null | undefined,
): boolean {
  return (
    CHARGEABLE_KINDS.includes(orderType) &&
    !!req &&
    req.reviewStatus === SupplementalReviewStatus.approved &&
    req.coverageStatus === SupplementalCoverageStatus.chargeable
  );
}

/** Quote statuses that no longer bill anything. */
const DEAD_QUOTE_STATUSES: readonly QuotationStatus[] = [
  QuotationStatus.canceled,
  QuotationStatus.rejected,
];

/**
 * True when the order has a quote that can still bill it: not
 * soft-deleted, neither canceled nor rejected. A child with one is paid
 * through that quote, never on the fee rails (D8).
 */
export function hasLiveQuote(
  q: { status: QuotationStatus; deletedAt: Date | null } | null | undefined,
): boolean {
  return !!q && q.deletedAt === null && !DEAD_QUOTE_STATUSES.includes(q.status);
}

/** The closed statuses that END a child without it being done. */
const ABANDONED_STATUSES: readonly OrderStatus[] = CLOSED_ORDER_STATUSES.filter(
  (s) => s !== OrderStatus.finished,
);

/**
 * True for a child given up on (canceled, cancelled, rejected): no new
 * money may start on it (D6). Finished is not abandoned.
 */
export function isAbandonedStatus(s: OrderStatus): boolean {
  return ABANDONED_STATUSES.includes(s);
}

/**
 * The child's charge status (C2/C3 precedence), or null when it carries no
 * charge (!chargeApplies, initial orders included). Then, first match:
 *   paid -> awaiting -> (abandoned: null) -> quoted -> needs_amount
 *   -> refused -> payable.
 * Money already received or sent wins over everything (it stays
 * confirmable after the child is abandoned or quoted).
 */
export function chargeStatusOf(
  order: { orderType: OrderType; status: OrderStatus },
  fee: FeeFacts,
  req: ChargeRequestFacts | null | undefined,
  liveQuote: boolean,
): ChargeStatus | null {
  if (!chargeApplies(order.orderType, req)) return null;
  if (fee.paid) return 'paid';
  if (fee.awaiting) return 'awaiting';
  if (isAbandonedStatus(order.status)) return null;
  if (liveQuote) return 'quoted';
  if (req?.chargeHt === null || req?.chargeHt === undefined) {
    return 'needs_amount';
  }
  if (fee.refused) return 'refused';
  return 'payable';
}

/**
 * True when the charge is frozen (I3): paid, awaiting the admin, or a card
 * attempt in flight. Blocks setCharge, re-review, resubmit and the
 * overrides to draft / submitted / rejected. A refused declaration does
 * not lock.
 */
export function chargeLocked(
  status: ChargeStatus | null,
  cardInFlight: boolean,
): boolean {
  return status === 'paid' || status === 'awaiting' || cardInFlight;
}

const AWAITING_PAYMENT_STATUSES: readonly OrderStatus[] = [
  OrderStatus.treatment_approved,
  ...QUOTE_PHASE_ORDER_STATUSES,
];

const AWAITING_PAYMENT_STATUSES_NO_PLAN: readonly OrderStatus[] = [
  OrderStatus.under_review,
  ...AWAITING_PAYMENT_STATUSES,
];

/**
 * The status move a settlement of the child's charge makes, in the same
 * update (D6): production waits for the payment.
 *   replacement, transfer_template: under_review, treatment_approved or a
 *     quote-phase status -> fabrication (no plan to approve);
 *   additional_aligners: treatment_approved or a quote-phase status ->
 *     fabrication (before the plan approval, the plan hook does it, D7);
 *   anything else (initial, warranty, other statuses): {}.
 */
export function chargeSettledStatusPatch(order: {
  orderType: OrderType;
  status: OrderStatus;
}): { status?: OrderStatus } {
  switch (order.orderType) {
    case OrderType.replacement:
    case OrderType.transfer_template:
      return AWAITING_PAYMENT_STATUSES_NO_PLAN.includes(order.status)
        ? { status: OrderStatus.fabrication }
        : {};
    case OrderType.additional_aligners:
      return AWAITING_PAYMENT_STATUSES.includes(order.status)
        ? { status: OrderStatus.fabrication }
        : {};
    default:
      return {};
  }
}

/**
 * True when the plan approval of this child goes straight to fabrication
 * (D7): an extra refinement whose charge is already paid.
 */
export function refinementChargePaid(locked: {
  orderType: OrderType;
  treatmentFeePaidAt: Date | null;
  supplementalRequest?: {
    coverageStatus: SupplementalCoverageStatus;
  } | null;
}): boolean {
  return (
    locked.orderType === OrderType.additional_aligners &&
    locked.supplementalRequest?.coverageStatus ===
      SupplementalCoverageStatus.chargeable &&
    locked.treatmentFeePaidAt !== null &&
    locked.treatmentFeePaidAt !== undefined
  );
}

const KIND_LABELS: Record<OrderType, { fr: string; en: string }> = {
  [OrderType.initial]: { fr: 'Honoraires de traitement', en: 'Treatment fee' },
  [OrderType.additional_aligners]: {
    fr: 'Finition supplémentaire',
    en: 'Extra refinement',
  },
  [OrderType.replacement]: {
    fr: "Remplacement d'aligneurs",
    en: 'Replacement aligners',
  },
  [OrderType.transfer_template]: {
    fr: 'Gouttière de transfert',
    en: 'Transfer template',
  },
  [OrderType.warranty]: { fr: 'Demande de garantie', en: 'Warranty claim' },
};

/**
 * The kind of charge, for the bells (no code):
 *   fr « Finition supplémentaire », « Remplacement d'aligneurs »,
 *      « Gouttière de transfert »;
 *   en « Extra refinement », « Replacement aligners », « Transfer template ».
 */
export function chargeKindLabel(
  orderType: OrderType,
  lang: 'fr' | 'en',
): string {
  return KIND_LABELS[orderType][lang];
}

/**
 * The facture line of a child's charge: « {kind} — {code} », e.g.
 * « Remplacement d'aligneurs — ORD-2026-0042 ».
 */
export function chargeLineLabel(
  orderType: OrderType,
  orderCode: string,
  lang: 'fr' | 'en',
): string {
  return `${chargeKindLabel(orderType, lang)} — ${orderCode}`;
}

/**
 * The main line of a fee facture: `initialLabel` (the treatment fee) on an
 * initial case, chargeLineLabel on a supplemental child.
 */
export function feeLineLabel(
  order: { orderType: OrderType; orderCode: string },
  initialLabel: string,
  lang: 'fr' | 'en',
): string {
  return order.orderType === OrderType.initial
    ? initialLabel
    : chargeLineLabel(order.orderType, order.orderCode, lang);
}
