import {
  OrderStatus,
  OrderType,
  Prisma,
  QuotationStatus,
  ToothInstructionType,
} from '@prisma/client';
import {
  BadRequestException,
  ConflictException,
} from '../common/exceptions/app.exception';
import { CLOSED_ORDER_STATUSES } from './order-status-groups';
import {
  chargeApplies,
  hasLiveQuote,
  isAbandonedStatus,
  SUPPLEMENTAL_CHARGE_ERROR,
  type ChargeRequestFacts,
} from './supplemental/supplemental-charge.rules';

/**
 * Rules that tell an initial case from a supplemental child order
 * (additional aligners, replacement, transfer template, warranty) where the
 * generic order flows meet both. A child is created, edited, submitted,
 * reviewed and archived through the supplemental endpoints only; the
 * generic endpoints refuse it with these codes. The fee rails are the one
 * shared flow: an initial case pays its treatment fee there, and an
 * approved chargeable child pays its supplemental charge on the same
 * routes (assertOrderChargeApplies).
 */
export const ORDER_KIND_ERROR = {
  /** A generic order endpoint was called on a supplemental child. */
  DEDICATED_FLOW: 'SUPPLEMENTAL_DEDICATED_FLOW',
  /** Archiving an initial case whose supplemental requests are still open. */
  ACTIVE_CHILDREN: 'SUPPLEMENTAL_ACTIVE_CHILDREN',
  /** The case already has an open request of this kind (one per kind). */
  ACTIVE_REQUEST_EXISTS: 'SUPPLEMENTAL_ACTIVE_REQUEST_EXISTS',
  /**
   * Nothing is charged on the fee rails for this order: a child that is
   * not an approved chargeable request of a chargeable kind.
   */
  TREATMENT_FEE_INITIAL_ONLY: 'TREATMENT_FEE_INITIAL_ONLY',
} as const;

/** `where` fragment for counts of CASES: supplemental children excluded. */
export const INITIAL_ORDERS_ONLY = {
  orderType: OrderType.initial,
} satisfies Prisma.DentalOrderWhereInput;

/**
 * `where` fragment for the OPEN supplemental requests of a case: live, and
 * not closed (a draft counts). The set the one-open-request-per-kind rule
 * and the archive guard read.
 */
export function openChildrenOf(
  parentOrderId: string,
): Prisma.DentalOrderWhereInput {
  return {
    parentOrderId,
    deletedAt: null,
    status: { notIn: [...CLOSED_ORDER_STATUSES] },
  };
}

export function isInitialOrder(order: { orderType: OrderType }): boolean {
  return order.orderType === OrderType.initial;
}

/** 409 SUPPLEMENTAL_DEDICATED_FLOW unless `order` is an initial case. */
export function assertInitialOrder(order: { orderType: OrderType }): void {
  if (!isInitialOrder(order)) {
    throw new ConflictException(
      'This is a supplemental request: use the supplemental request endpoints to change it.',
      ORDER_KIND_ERROR.DEDICATED_FLOW,
    );
  }
}

/** The order facts the fee-rails guard reads (relations may be absent). */
export interface OrderChargeGuardSubject {
  orderType: OrderType;
  status: OrderStatus;
  supplementalRequest?: ChargeRequestFacts | null;
  quotation?: { status: QuotationStatus; deletedAt: Date | null } | null;
}

/**
 * How a fee-rails route uses the charge:
 *   'settle' - money already sent or recorded moves on (confirm, reject,
 *              withdraw, and every route on the KEPT path);
 *   'pay'    - new money starts (pay, declare, upload, record, card
 *              attempt, on the live path).
 */
export type OrderChargeUse = 'pay' | 'settle';

/**
 * The guard of every `orders/:id/treatment-fee/*` route and of the card
 * checkout (D5). An initial case always passes. A child passes only when
 * it carries a charge (an approved chargeable request of a chargeable
 * kind), else 400 TREATMENT_FEE_INITIAL_ONLY; the 'settle' level stops
 * there, so money already on its way stays confirmable or refusable after
 * the child is abandoned or its quote state changes. The 'pay' level then
 * refuses new money, in this order:
 *   1. an abandoned child (canceled, cancelled, rejected)
 *        -> 409 SUPPLEMENTAL_CHARGE_NOT_ALLOWED;
 *   2. a live child quote (paid through it) -> 409 SUPPLEMENTAL_CHARGE_QUOTE_EXISTS;
 *   3. no price set yet -> 409 SUPPLEMENTAL_CHARGE_NOT_SET.
 */
export function assertOrderChargeApplies(
  order: OrderChargeGuardSubject,
  use: OrderChargeUse,
): void {
  if (isInitialOrder(order)) return;
  const request = order.supplementalRequest ?? null;
  if (!chargeApplies(order.orderType, request)) {
    throw new BadRequestException(
      'Nothing is charged on this supplemental request.',
      ORDER_KIND_ERROR.TREATMENT_FEE_INITIAL_ONLY,
    );
  }
  if (use === 'settle') return;
  if (isAbandonedStatus(order.status)) {
    throw new ConflictException(
      'This supplemental request was abandoned: it can no longer be paid.',
      SUPPLEMENTAL_CHARGE_ERROR.NOT_ALLOWED,
    );
  }
  if (hasLiveQuote(order.quotation ?? null)) {
    throw new ConflictException(
      'This supplemental request is paid through its quote.',
      SUPPLEMENTAL_CHARGE_ERROR.QUOTE_EXISTS,
    );
  }
  if (request?.chargeHt === null || request?.chargeHt === undefined) {
    throw new ConflictException(
      'The amount of this supplemental request is not set yet.',
      SUPPLEMENTAL_CHARGE_ERROR.NOT_SET,
    );
  }
}

/**
 * The odontogram types the treatment-plan editor owns. On a child the
 * doctor's prescription lives on the supplemental request; the order's
 * tooth instructions only ever carry the planner's attachments.
 */
export const PLANNER_TOOTH_INSTRUCTION_TYPES: readonly ToothInstructionType[] =
  [ToothInstructionType.attachment];

/**
 * True when a tooth-instruction write declares a scope made of planner
 * types only: the one write a supplemental child accepts (from a planner).
 * No scope means "replace everything", which a child never accepts.
 */
export function isPlannerToothScope(
  replaceTypes: readonly ToothInstructionType[] | undefined,
): boolean {
  return (
    replaceTypes !== undefined &&
    replaceTypes.length > 0 &&
    replaceTypes.every((type) => PLANNER_TOOTH_INSTRUCTION_TYPES.includes(type))
  );
}
