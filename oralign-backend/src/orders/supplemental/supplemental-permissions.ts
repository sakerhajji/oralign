import {
  OrderStatus,
  OrderType,
  PaymentRecordStatus,
  QuotationStatus,
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
  UserRole,
} from '@prisma/client';
import { isAdmin, type Caller } from '../../common/access/caller';
import {
  ConflictException,
  ForbiddenException,
} from '../../common/exceptions/app.exception';
import { feeFacts } from '../services/treatment-fee-transfer';
import { SUPPLEMENTAL_ERROR } from './supplemental.constants';
import {
  chargeLocked,
  chargeStatusOf,
  hasLiveQuote,
  type ChargeRequestFacts,
  type ChargeStatus,
  type FeeFacts,
} from './supplemental-charge.rules';
import type { SupplementalPermissions } from './supplemental.types';

/**
 * Who may do what with a supplemental request. Reading follows the shared
 * OrderAccessPolicy (designers see only the cases assigned to them); the
 * write rules below are narrower and are the ONLY place they are decided:
 * services assert them, views expose them, the UI only reflects them.
 *
 *   create / edit / submit / delete draft   the owning dentist or an admin
 *   review a submitted, pending request     an admin
 *   convert a rejected warranty to paid     the owning dentist only: it is
 *                                           the doctor's consent to a charge
 *   set the price of a chargeable request   an admin, while the charge is
 *                                           open (needs_amount, payable,
 *                                           refused)
 *   pay that price                          the owning dentist or an admin,
 *                                           once it is set (payable,
 *                                           refused)
 */

export function isOwningDentist(
  order: { doctorId: string },
  caller: Caller,
): boolean {
  return caller.role === UserRole.dentist && order.doctorId === caller.userId;
}

export function canAuthor(
  order: { doctorId: string },
  caller: Caller,
): boolean {
  return isAdmin(caller) || isOwningDentist(order, caller);
}

export function assertCanAuthor(
  order: { doctorId: string },
  caller: Caller,
): void {
  if (!canAuthor(order, caller)) {
    throw new ForbiddenException(
      'Only the dentist who owns this case or an admin can do this.',
      SUPPLEMENTAL_ERROR.FORBIDDEN,
    );
  }
}

export function assertCanReview(caller: Caller): void {
  if (!isAdmin(caller)) {
    throw new ForbiddenException(
      'Only an admin can review a supplemental request.',
      SUPPLEMENTAL_ERROR.FORBIDDEN,
    );
  }
}

export function assertCanConvert(
  order: { doctorId: string },
  caller: Caller,
): void {
  if (!isOwningDentist(order, caller)) {
    throw new ForbiddenException(
      'Only the dentist who owns this case can accept a paid replacement.',
      SUPPLEMENTAL_ERROR.FORBIDDEN,
    );
  }
}

/** What the permission flags read about a child and its request. */
export interface PermissionSubject {
  doctorId: string;
  orderType: OrderType;
  status: OrderStatus;
  request: {
    reviewStatus: SupplementalReviewStatus;
    coverageStatus: SupplementalCoverageStatus;
  };
  /** A live (not archived) replacement already converted from it. */
  hasLiveConversion: boolean;
}

export function isEditableDraft(subject: {
  status: OrderStatus;
  request: { reviewStatus: SupplementalReviewStatus };
}): boolean {
  return (
    subject.status === OrderStatus.draft &&
    subject.request.reviewStatus === SupplementalReviewStatus.draft
  );
}

/**
 * A request an admin can decide: submitted and pending. Both columns are
 * read on purpose (see assertPending): a status override that moves the
 * order elsewhere leaves the review flag pending.
 */
export function isAwaitingReview(subject: {
  status: OrderStatus;
  request: { reviewStatus: SupplementalReviewStatus };
}): boolean {
  return (
    subject.status === OrderStatus.submitted &&
    subject.request.reviewStatus === SupplementalReviewStatus.pending
  );
}

export function isConvertibleWarranty(subject: {
  orderType: OrderType;
  request: {
    reviewStatus: SupplementalReviewStatus;
    coverageStatus: SupplementalCoverageStatus;
  };
}): boolean {
  return (
    subject.orderType === OrderType.warranty &&
    subject.request.reviewStatus === SupplementalReviewStatus.rejected &&
    subject.request.coverageStatus ===
      SupplementalCoverageStatus.warranty_rejected
  );
}

/** The request flags that do not depend on the charge (permissionsFor). */
export type RequestPermissions = Omit<
  SupplementalPermissions,
  'canSetCharge' | 'canPayCharge'
>;

export function permissionsFor(
  subject: PermissionSubject,
  caller: Caller,
): RequestPermissions {
  const authorsDraft = isEditableDraft(subject) && canAuthor(subject, caller);
  return {
    canEdit: authorsDraft,
    canSubmit: authorsDraft,
    canDelete: authorsDraft,
    canReview: isAdmin(caller) && isAwaitingReview(subject),
    canConvert:
      isOwningDentist(subject, caller) &&
      isConvertibleWarranty(subject) &&
      !subject.hasLiveConversion,
  };
}

// ── The charge of a paid request (REMAINDER-SPEC C4, D5-D8) ───────────

/** The order facts the charge status reads, under the lock or not. */
export interface ChargeSubject {
  orderType: OrderType;
  status: OrderStatus;
  treatmentFeePaidAt: Date | null;
  treatmentFeePaymentStatus: PaymentRecordStatus | null;
  treatmentFeeRejectedAt: Date | null;
  supplementalRequest?: ChargeRequestFacts | null;
  quotation?: { status: QuotationStatus; deletedAt: Date | null } | null;
}

/** The fee state of a child, as the charge rules read it. */
export function chargeFeeFacts(subject: ChargeSubject): FeeFacts {
  return feeFacts(subject);
}

/** Where the child's charge stands (null: it carries none). */
export function chargeStatusOfChild(
  subject: ChargeSubject,
): ChargeStatus | null {
  return chargeStatusOf(
    subject,
    feeFacts(subject),
    subject.supplementalRequest ?? null,
    hasLiveQuote(subject.quotation ?? null),
  );
}

/**
 * True when money already sits on the child's fee rails: paid, or a
 * declaration awaiting the admin. Read on the raw fee columns, whatever the
 * review state says, so a charge that was paid can never be re-priced or
 * re-reviewed even if its request no longer reads approved + chargeable
 * (stricter than chargeStatusOf, which answers null there).
 */
export function chargeMoneyHeld(subject: ChargeSubject): boolean {
  const fee = feeFacts(subject);
  return (
    chargeLocked(chargeStatusOfChild(subject), false) ||
    fee.paid ||
    fee.awaiting
  );
}

/**
 * 409 SUPPLEMENTAL_CHARGE_LOCKED when the charge is frozen (I3): paid,
 * awaiting the admin, or a card attempt in flight. The lifecycle moves that
 * would clear or re-decide the price call it (resubmit, overrides to draft
 * / submitted / rejected).
 */
export function assertChargeNotLocked(
  subject: ChargeSubject,
  cardInFlight: boolean,
): void {
  if (chargeMoneyHeld(subject) || cardInFlight) {
    throw chargeLockedError();
  }
}

/** The 409 a frozen charge answers. */
export function chargeLockedError(): ConflictException {
  return new ConflictException(
    'This supplemental charge is paid, awaiting confirmation or being paid by card: it can no longer change.',
    SUPPLEMENTAL_ERROR.CHARGE_LOCKED,
  );
}

const SETTABLE_CHARGE: readonly ChargeStatus[] = [
  'needs_amount',
  'payable',
  'refused',
];
const PAYABLE_CHARGE: readonly ChargeStatus[] = ['payable', 'refused'];

/**
 * The two charge flags of a request view (C4):
 *   canSetCharge  an admin, while the charge is needs_amount, payable or
 *                 refused (a refused declaration does not lock);
 *   canPayCharge  the owning dentist or an admin, once it is payable or
 *                 refused.
 */
export function chargePermissionsFor(
  subject: { doctorId: string; chargeStatus: ChargeStatus | null },
  caller: Caller,
): Pick<SupplementalPermissions, 'canSetCharge' | 'canPayCharge'> {
  const status = subject.chargeStatus;
  return {
    canSetCharge:
      isAdmin(caller) && status !== null && SETTABLE_CHARGE.includes(status),
    canPayCharge:
      canAuthor(subject, caller) &&
      status !== null &&
      PAYABLE_CHARGE.includes(status),
  };
}
