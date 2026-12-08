import {
  PaymentMethod,
  PaymentPurpose,
  PaymentRecordStatus,
  Prisma,
} from '@prisma/client';
import type { TreatmentFeeAuditMetadata } from '../../common/audit/order-audit-actions';
import { dec, toAmount } from '../../common/billing/tax-split';
import {
  ConflictException,
  NotFoundException,
} from '../../common/exceptions/app.exception';
import {
  CARD_IN_FLIGHT_MESSAGE,
  IN_FLIGHT_PAYMENT_STATUSES,
  PAYMENT_ATTEMPT_IN_PROGRESS,
  toRate,
  treatmentFeeSettled,
} from '../../payments/services/payment-rules';
import {
  hasChargeSnapshot,
  snapshotRate,
} from '../../payments/services/order-charge';
import type { FeeFacts } from '../supplemental/supplemental-charge.rules';

/**
 * The treatment-fee transfer columns (spec §1; the fee stays on
 * DentalOrder, no Payment row), as pure data builders shared by the
 * TreatmentFeeService transitions: what a new declaration resets, what a
 * withdrawal clears, and what the audit rows say. The same columns carry
 * a supplemental child's charge (REMAINDER-SPEC D5-D6). Plus the two
 * guarded reads every fee transition starts with under the order row lock
 * (lockFee, the card-in-flight check), shared with the supplemental
 * services and the plan approval.
 */

type NumLike = Prisma.Decimal | number | string | null | undefined;

/**
 * The columns a NEW declaration starts from (receipt upload, or an admin's
 * declaration without one): its own instant (the subject's identity), no
 * review yet, no refusal. The declared amounts, method and receipt are
 * written beside it by the caller.
 */
export function newDeclarationData(
  declaredAt: Date,
  declarationKey: string | null,
): Prisma.DentalOrderUncheckedUpdateInput {
  return {
    treatmentFeeDeclaredAt: declaredAt,
    treatmentFeeReviewOpenedAt: null,
    treatmentFeeRejectedAt: null,
    treatmentFeeRejectedById: null,
    treatmentFeeRejectedByName: null,
    treatmentFeeRejectionReason: null,
    treatmentFeeDeclarationKey: declarationKey,
  };
}

/**
 * A withdrawn declaration leaves the fee payable again, as before any
 * declaration: no method, status, amounts, TVA snapshot, receipt pointer
 * or review. The receipt FILE is kept on disk (DECISIONS §1); the
 * declaration key is kept too, so a late repeat of the withdrawn upload
 * answers the order as it stands instead of declaring again.
 */
export const WITHDRAWN_FEE_DATA = {
  treatmentFeePaymentMethod: null,
  treatmentFeePaymentStatus: null,
  treatmentFeeProofPath: null,
  treatmentFeeAmount: null,
  treatmentFeeWithholdingRate: null,
  treatmentFeeWithholdingAmount: null,
  treatmentFeeStampAmount: null,
  treatmentFeeWithholdingThreshold: null,
  treatmentFeeTvaRate: null,
  treatmentFeeHt: null,
  treatmentFeeCbctHt: null,
  treatmentFeeDeclaredAt: null,
  treatmentFeeReviewOpenedAt: null,
  treatmentFeeRejectedAt: null,
  treatmentFeeRejectedById: null,
  treatmentFeeRejectedByName: null,
  treatmentFeeRejectionReason: null,
} satisfies Prisma.DentalOrderUncheckedUpdateInput;

/**
 * What a payment received in person (cash / cheque, recorded by an admin)
 * clears: the fee columns then describe THAT payment, not an earlier
 * transfer the admin refused (its instant, review, refusal and receipt
 * pointer). The refused receipt FILE is kept on disk and the refusal stays
 * in the order history (OrderAuditLog). A transfer still awaiting is never
 * overwritten this way: the cash path refuses it first (409).
 */
export const SETTLED_IN_PERSON_FEE_DATA = {
  treatmentFeeProofPath: null,
  treatmentFeeDeclaredAt: null,
  treatmentFeeReviewOpenedAt: null,
  treatmentFeeRejectedAt: null,
  treatmentFeeRejectedById: null,
  treatmentFeeRejectedByName: null,
  treatmentFeeRejectionReason: null,
} satisfies Prisma.DentalOrderUncheckedUpdateInput;

/** The declared fee columns an audit row describes. */
export interface DeclaredFee {
  treatmentFeePaymentMethod: PaymentMethod | null;
  treatmentFeeAmount: NumLike;
  treatmentFeeWithholdingRate?: NumLike;
  treatmentFeeWithholdingAmount?: NumLike;
  treatmentFeeStampAmount?: NumLike;
  treatmentFeeProofPath?: string | null;
  /** The TVA snapshot (null = legacy TTC figures). */
  treatmentFeeTvaRate?: NumLike;
  treatmentFeeHt?: NumLike;
  treatmentFeeCbctHt?: NumLike;
}

/**
 * The TVA snapshot fields of a fee audit row (C10), present only when the
 * fee holds a snapshot: the rate, the fee (or supplemental charge) HT and
 * the CBCT HT (null when no CBCT).
 */
export interface FeeSnapshotAuditMetadata {
  tvaRate?: number;
  ht?: number;
  cbctHt?: number | null;
}

/** TreatmentFeeAuditMetadata plus the snapshot fields. */
export type DeclaredFeeAuditMetadata = TreatmentFeeAuditMetadata &
  FeeSnapshotAuditMetadata;

/** The snapshot fields of a fee audit row; {} without a snapshot. */
export function feeSnapshotAuditMetadata(fee: {
  treatmentFeeTvaRate?: NumLike;
  treatmentFeeHt?: NumLike;
  treatmentFeeCbctHt?: NumLike;
}): FeeSnapshotAuditMetadata {
  if (!hasChargeSnapshot(fee)) return {};
  const cbct = fee.treatmentFeeCbctHt;
  return {
    tvaRate: snapshotRate(fee.treatmentFeeTvaRate) ?? undefined,
    ht: toAmount(fee.treatmentFeeHt),
    cbctHt: cbct === null || cbct === undefined ? null : toAmount(cbct),
  };
}

/**
 * TreatmentFeeAuditMetadata of a declared fee, read from its order
 * columns: the fee due (cash + retenue - stamp, the existing meaning of
 * `amount`), the cash when it differs, the stamp and the retenue when
 * there are any, the TVA snapshot when there is one, whether a receipt is
 * attached (never its path), plus the declaration instant and the reason
 * / note of the transition.
 */
export function declaredFeeAuditMetadata(
  fee: DeclaredFee,
  extra: {
    declaredAt?: Date | null;
    reason?: string | null;
    overrideNote?: string | null;
  } = {},
): DeclaredFeeAuditMetadata {
  const due = treatmentFeeSettled(fee);
  const cash = dec(fee.treatmentFeeAmount);
  const stamp = dec(fee.treatmentFeeStampAmount);
  const withholding = dec(fee.treatmentFeeWithholdingAmount);
  const rate = toRate(fee.treatmentFeeWithholdingRate);
  return {
    method: fee.treatmentFeePaymentMethod ?? PaymentMethod.bank_transfer,
    amount: toAmount(due),
    ...(cash.equals(due) ? {} : { cashAmount: toAmount(cash) }),
    ...(stamp.gt(0) ? { stampAmount: toAmount(stamp) } : {}),
    ...(rate !== null && withholding.gt(0)
      ? { withholdingRate: rate, withholdingAmount: toAmount(withholding) }
      : {}),
    ...feeSnapshotAuditMetadata(fee),
    hasProof: Boolean(fee.treatmentFeeProofPath),
    ...(extra.declaredAt ? { declaredAt: extra.declaredAt.toISOString() } : {}),
    ...(extra.reason ? { reason: extra.reason } : {}),
    ...(extra.overrideNote ? { overrideNote: extra.overrideNote } : {}),
  };
}

/**
 * The columns a fee transition reads under the order lock: the transfer
 * state, the declared amounts and their TVA snapshot (a kept declaration
 * keeps them), the order facts the charge guard and the status patch read
 * (status, kind, code, parent, CBCT snapshot) and the two relations the
 * supplemental charge rules need (the request's review, coverage and
 * price; the order's quote).
 */
export const LOCKED_FEE_SELECT = {
  treatmentFeePaidAt: true,
  treatmentFeePaymentStatus: true,
  treatmentFeeDeclaredAt: true,
  treatmentFeeDeclarationKey: true,
  treatmentFeeProofPath: true,
  treatmentFeeReviewOpenedAt: true,
  treatmentFeePaymentMethod: true,
  treatmentFeeAmount: true,
  treatmentFeeWithholdingAmount: true,
  treatmentFeeWithholdingRate: true,
  treatmentFeeStampAmount: true,
  treatmentFeeWithholdingThreshold: true,
  treatmentFeeRejectedAt: true,
  treatmentFeeRejectionReason: true,
  treatmentFeeTvaRate: true,
  treatmentFeeHt: true,
  treatmentFeeCbctHt: true,
  status: true,
  orderType: true,
  orderCode: true,
  parentOrderId: true,
  cbctFeeAmount: true,
  supplementalRequest: {
    select: {
      id: true,
      reviewStatus: true,
      coverageStatus: true,
      chargeHt: true,
    },
  },
  quotation: { select: { status: true, deletedAt: true } },
} satisfies Prisma.DentalOrderSelect;

export type LockedFee = Prisma.DentalOrderGetPayload<{
  select: typeof LOCKED_FEE_SELECT;
}>;

/** A declaration still awaiting the admin (not paid, awaiting_confirmation). */
export function isAwaitingFee(fee: {
  treatmentFeePaidAt: Date | null;
  treatmentFeePaymentStatus: PaymentRecordStatus | null;
}): boolean {
  return (
    !fee.treatmentFeePaidAt &&
    fee.treatmentFeePaymentStatus === PaymentRecordStatus.awaiting_confirmation
  );
}

/**
 * True while the fee's CURRENT declaration stands refused: not paid since,
 * status rejected, and a refusal instant (the rule currentFeeRefusal shows).
 */
export function isRefusedFee(fee: {
  treatmentFeePaidAt: Date | null;
  treatmentFeePaymentStatus: PaymentRecordStatus | null;
  treatmentFeeRejectedAt: Date | null;
}): boolean {
  return (
    !fee.treatmentFeePaidAt &&
    fee.treatmentFeePaymentStatus === PaymentRecordStatus.rejected &&
    fee.treatmentFeeRejectedAt !== null
  );
}

/**
 * The refusal of the fee's CURRENT declaration, or nulls: a refusal is
 * only shown while the fee stands refused (not paid since, not declared
 * again). Every reader of the fee (the order DTO, the fee lists) shows it
 * through this one rule.
 */
export function currentFeeRefusal(fee: {
  treatmentFeePaidAt: Date | null;
  treatmentFeePaymentStatus: PaymentRecordStatus | null;
  treatmentFeeRejectedAt: Date | null;
  treatmentFeeRejectionReason: string | null;
}): { rejectedAt: Date | null; rejectionReason: string | null } {
  return isRefusedFee(fee)
    ? {
        rejectedAt: fee.treatmentFeeRejectedAt,
        rejectionReason: fee.treatmentFeeRejectionReason ?? null,
      }
    : { rejectedAt: null, rejectionReason: null };
}

/** The fee state the charge rules read (supplemental-charge.rules.ts). */
export function feeFacts(fee: {
  treatmentFeePaidAt: Date | null;
  treatmentFeePaymentStatus: PaymentRecordStatus | null;
  treatmentFeeRejectedAt: Date | null;
}): FeeFacts {
  return {
    paid: fee.treatmentFeePaidAt !== null,
    awaiting: isAwaitingFee(fee),
    refused: isRefusedFee(fee),
  };
}

/**
 * Where the amounts of an admin record come from (record route only): the
 * live charge, or the figures of the refused declaration it settles.
 */
export type FeeAmountSource = 'live' | 'refused_declaration';

/**
 * The declaration whose amounts and snapshot a transition KEEPS (D3), or
 * null when it prices live:
 *   'awaiting' - a declaration awaiting the admin (receipt replacement,
 *                declaration without receipt, admin record over it);
 *   'refused'  - a refused declaration, only when the admin records it
 *                with amountSource 'refused_declaration'.
 * The caller then guards at the 'settle' level (no new money).
 */
export function keptDeclaration(
  locked: {
    treatmentFeePaidAt: Date | null;
    treatmentFeePaymentStatus: PaymentRecordStatus | null;
    treatmentFeeRejectedAt: Date | null;
  },
  amountSource?: FeeAmountSource | null,
): 'awaiting' | 'refused' | null {
  if (isAwaitingFee(locked)) return 'awaiting';
  if (isRefusedFee(locked) && amountSource === 'refused_declaration') {
    return 'refused';
  }
  return null;
}

/**
 * The order row lock every fee transition takes (the lock the ClicToPay
 * attempt and its settlement take too), then the fee columns as they stand
 * under it. 404 when the order does not exist. Lock order: a parent before
 * its child, quote installments before the quote; never a quote lock
 * before this one.
 */
export async function lockFee(
  tx: Pick<Prisma.TransactionClient, '$queryRaw' | 'dentalOrder'>,
  id: string,
): Promise<LockedFee> {
  await tx.$queryRaw`SELECT id FROM "DentalOrder" WHERE id = ${id} FOR UPDATE`;
  const locked = await tx.dentalOrder.findUnique({
    where: { id },
    select: LOCKED_FEE_SELECT,
  });
  if (!locked) throw new NotFoundException('Order not found');
  return locked;
}

/**
 * True while a ClicToPay attempt on this order's fee (or charge) is still
 * undecided: it may yet take the money. Read under the order row lock.
 */
export async function hasCardFeeInFlight(
  tx: Pick<Prisma.TransactionClient, 'payment'>,
  orderId: string,
): Promise<boolean> {
  const live = await tx.payment.findFirst({
    where: {
      orderId,
      purpose: PaymentPurpose.treatment_fee,
      paymentMethod: PaymentMethod.card,
      status: { in: IN_FLIGHT_PAYMENT_STATUSES },
    },
    select: { id: true },
  });
  return live !== null;
}

/**
 * 409 PAYMENT_ATTEMPT_IN_PROGRESS while a card attempt is in flight:
 * recording another payment beside it is how a fee gets paid twice. The
 * attempt expires on its own (or is settled) within minutes.
 */
export async function assertNoCardFeeInFlight(
  tx: Pick<Prisma.TransactionClient, 'payment'>,
  orderId: string,
): Promise<void> {
  if (await hasCardFeeInFlight(tx, orderId)) {
    throw new ConflictException(
      CARD_IN_FLIGHT_MESSAGE,
      PAYMENT_ATTEMPT_IN_PROGRESS,
    );
  }
}
