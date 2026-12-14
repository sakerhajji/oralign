import { OrderType, Prisma } from '@prisma/client';
import { round3, type NumLike } from '../common/billing/tax-split';

/**
 * The study is deducted from the pack (owner decision 2026-12-14).
 *
 * A case starts with the study (« Étude et plan de traitement 3D », the
 * treatment fee, plus the CBCT supplement when a cone beam was attached),
 * charged on the order. When the practitioner then takes a pack for that
 * case, the study's INITIAL value is taken off the pack price, the CBCT
 * included, even when the welcome gift waived the study (nothing paid):
 *
 *   study 300            pack 2 000  ->  pack to pay 1 700
 *   study 300 + CBCT 50  pack 2 000  ->  pack to pay 1 650
 *   study offered        pack 2 000  ->  pack to pay 1 700
 *
 * Three figures, never mixed up:
 *   - the initial value: what the study was priced at when the case was
 *     submitted (DentalOrder.studyFeeHt + the CBCT snapshot cbctFeeAmount,
 *     both HT), frozen so a later tariff change never moves an old case;
 *   - what was actually paid (DentalOrder.treatmentFeeAmount, 0 for a gift):
 *     never read here;
 *   - the deduction: the initial value, capped at the pack after the loyalty
 *     remise, frozen on the quote (Quotation.studyDeductionHt) when the pack
 *     is attached.
 *
 * Every figure is HT: the pack price, the remise and the deduction are HT
 * and the TVA is added on the net. One quote per order (Quotation.orderId
 * is unique) and the deduction is derived afresh on every attach, so a case
 * is deducted once at most. A supplemental request (child order) is not a
 * study: its charge is never deducted.
 *
 * Pure: no I/O, no Nest.
 */

/** The order facts the study's initial value is read from. */
export interface StudyOrderFacts {
  orderType: OrderType;
  /** The study fee (HT) frozen at submission; null before 2026-12-14. */
  studyFeeHt: NumLike;
  /** The CBCT supplement snapshot (HT), null without a cone beam. */
  cbctFeeAmount: NumLike;
}

const ZERO = new Prisma.Decimal(0);

/** A money input as an amount to the millime, negatives and blanks as 0. */
const amountOf = (value: NumLike): Prisma.Decimal => {
  if (value === null || value === undefined || value === '') return ZERO;
  const d = round3(value);
  return d.isNegative() ? ZERO : d;
};

/**
 * The study's initial value (HT): the fee frozen on the order plus its CBCT
 * supplement. `liveStudyFeeHt` (the fee in the settings today) only prices
 * a case that was never frozen: one moved out of draft by an admin status
 * override. 0 for a supplemental request.
 */
export function studyValueHt(
  order: StudyOrderFacts,
  liveStudyFeeHt: NumLike,
): Prisma.Decimal {
  if (order.orderType !== OrderType.initial) return ZERO;
  const isFrozen = order.studyFeeHt !== null && order.studyFeeHt !== undefined;
  const feeHt = amountOf(isFrozen ? order.studyFeeHt : liveStudyFeeHt);
  return feeHt.plus(amountOf(order.cbctFeeAmount));
}

/**
 * What the pack quote takes off for the study: the study's initial value,
 * capped at what is left of the pack (after the loyalty remise), so the
 * pack never goes below 0.
 */
export function studyDeductionHt(
  studyValue: NumLike,
  packAfterRemiseHt: NumLike,
): Prisma.Decimal {
  return Prisma.Decimal.min(amountOf(studyValue), amountOf(packAfterRemiseHt));
}
