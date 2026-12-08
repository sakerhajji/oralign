import type { Caller } from '../../common/access/caller';
import { toAmount, type NumLike } from '../../common/billing/tax-split';
import {
  orderChargeDue,
  orderChargeFromSnapshot,
} from '../../payments/services/order-charge';
import { treatmentFeeSettled } from '../../payments/services/payment-rules';
import { mapOrderToDto } from '../services/order.mapper';
import { dateToCalendarDay, type DraftState } from './supplemental-draft';
import {
  chargePermissionsFor,
  chargeStatusOfChild,
  permissionsFor,
} from './supplemental-permissions';
import type { LoadedChild } from './supplemental-order.repository';
import type {
  SupplementalChargeContext,
  SupplementalChargeView,
  SupplementalOrderView,
  SupplementalRequestDto,
  ToothContact,
} from './supplemental.types';

/** Response mapping of the supplemental flows. Pure. */

/** A converted replacement that was archived no longer counts. */
export function liveConversionId(child: LoadedChild): string | null {
  const replacement = child.supplementalRequest.convertedReplacementOrder;
  return replacement && !replacement.deletedAt ? replacement.id : null;
}

export function contactsOf(child: LoadedChild): ToothContact[] {
  return child.supplementalRequest.contacts.map((contact) => ({
    ...contact,
    amountMm: contact.amountMm.toNumber(),
  }));
}

/** The stored draft as the pure draft rules read it. */
export function draftStateOf(child: LoadedChild): DraftState {
  const request = child.supplementalRequest;
  return {
    archTreatment: child.archTreatment,
    answers: {
      reason: request.reason,
      reasonDetails: request.reasonDetails,
      currentUpperAligner: request.currentUpperAligner,
      currentLowerAligner: request.currentLowerAligner,
      passiveOppositeArch: request.passiveOppositeArch,
      newUpperScan: request.newUpperScan,
      newLowerScan: request.newLowerScan,
      clinicalObjective: request.clinicalObjective,
      movementRestriction: request.movementRestriction,
      apRelationshipRight: request.apRelationshipRight,
      apRelationshipLeft: request.apRelationshipLeft,
      apOptions: request.apOptions,
      elasticCutouts: request.elasticCutouts,
      attachmentPolicy: request.attachmentPolicy,
      existingAttachmentPolicy: request.existingAttachmentPolicy,
      iprPolicy: request.iprPolicy,
      previousIpr: request.previousIpr,
      precisionCutPolicy: request.precisionCutPolicy,
      residualSpacePolicy: request.residualSpacePolicy,
      upperInstructions: request.upperInstructions,
      lowerInstructions: request.lowerInstructions,
      impressionMethod: request.impressionMethod,
      replacementFromAligner: request.replacementFromAligner,
      replacementToAligner: request.replacementToAligner,
      quantity: request.quantity,
      replacementReason: request.replacementReason,
      urgency: request.urgency,
      sourceTreatmentPlanId: request.sourceTreatmentPlanId,
      transferPurpose: request.transferPurpose,
      transferNotes: request.transferNotes,
      defectiveAligners: request.defectiveAligners,
      warrantyDefectCategory: request.warrantyDefectCategory,
      warrantyDiscoveredAt: request.warrantyDiscoveredAt,
      warrantyLotReference: request.warrantyLotReference,
      warrantyComments: request.warrantyComments,
    },
    details: { teeth: request.teeth, contacts: contactsOf(child) },
  };
}

/** A money column as a 3-decimal number; null stays null. */
const amountOrNull = (value: NumLike): number | null =>
  value === null || value === undefined ? null : toAmount(value);

/**
 * The charge of an approved chargeable request (C4), null when it carries
 * none (not approved + chargeable, or an abandoned unpaid child):
 *   paid / awaiting   what the payment snapshotted on the child: rate, HT
 *                     and TVA from the snapshot (null for a legacy null
 *                     snapshot), TTC = what it settled (cash + retenue -
 *                     stamp), the stored stamp, retenue and cash;
 *   payable / refused the price as it stands: chargeHt taxed at the
 *                     company rate (order-charge.ts, the fee rails' rule),
 *                     the live stamp; the refusal reason when refused;
 *   needs_amount /    no figures yet, the live rate and stamp.
 *   quoted
 */
export function chargeView(
  child: LoadedChild,
  ctx: SupplementalChargeContext,
): SupplementalChargeView | null {
  const status = chargeStatusOfChild(child);
  if (status === null) return null;
  const none = {
    status,
    currency: ctx.currency,
    withholding: null,
    cash: null,
    paidAt: null,
    rejectionReason: null,
  };
  if (status === 'paid' || status === 'awaiting') {
    const snapshot = orderChargeFromSnapshot({
      orderType: child.orderType,
      treatmentFeeTvaRate: child.treatmentFeeTvaRate,
      treatmentFeeHt: child.treatmentFeeHt,
      treatmentFeeCbctHt: child.treatmentFeeCbctHt,
    });
    return {
      ...none,
      tvaRate: snapshot ? snapshot.tvaRate : null,
      ht: snapshot ? toAmount(snapshot.ht) : null,
      tva: snapshot ? toAmount(snapshot.tva) : null,
      ttc: toAmount(treatmentFeeSettled(child)),
      stamp: amountOrNull(child.treatmentFeeStampAmount),
      withholding: amountOrNull(child.treatmentFeeWithholdingAmount),
      cash: amountOrNull(child.treatmentFeeAmount),
      paidAt: child.treatmentFeePaidAt,
    };
  }
  const live =
    status === 'payable' || status === 'refused'
      ? orderChargeDue(child, {
          defaultTreatmentFee: 0,
          defaultTvaRate: ctx.tvaRate,
        })
      : null;
  return {
    ...none,
    tvaRate: ctx.tvaRate,
    ht: live ? toAmount(live.ht) : null,
    tva: live ? toAmount(live.tva) : null,
    ttc: live ? toAmount(live.due) : null,
    stamp: toAmount(ctx.stamp),
    rejectionReason:
      status === 'refused' ? (child.treatmentFeeRejectionReason ?? null) : null,
  };
}

function toRequestDto(
  child: LoadedChild,
  ctx: SupplementalChargeContext,
): SupplementalRequestDto {
  // The include omits idempotencyKey: what is left are the columns plus
  // the three relations, which are re-shaped below.
  const {
    teeth,
    contacts: _contacts,
    convertedReplacementOrder: _replacement,
    warrantyDiscoveredAt,
    chargeHt,
    ...columns
  } = child.supplementalRequest;
  return {
    ...columns,
    convertedReplacementOrderId: liveConversionId(child),
    warrantyDiscoveredAt: warrantyDiscoveredAt
      ? dateToCalendarDay(warrantyDiscoveredAt)
      : null,
    teeth,
    contacts: contactsOf(child),
    // A Decimal would serialise as a string: the price goes out a number.
    chargeHt: amountOrNull(chargeHt),
    charge: chargeView(child, ctx),
  };
}

/**
 * A request as clients read it. `ctx` (the company TVA rate, stamp and
 * currency, read once per request or list) prices the charge view.
 */
export function toSupplementalView(
  child: LoadedChild,
  caller: Caller,
  ctx: SupplementalChargeContext,
): SupplementalOrderView {
  const request = child.supplementalRequest;
  const parent = child.parentOrder;
  return {
    order: mapOrderToDto(child),
    request: toRequestDto(child, ctx),
    parentOrder: {
      id: parent.id,
      orderCode: parent.orderCode,
      status: parent.status,
      orderType: parent.orderType,
      archTreatment: parent.archTreatment,
      coverageStartedAt: parent.coverageStartedAt,
      coverageExpiresAt: parent.coverageExpiresAt,
    },
    permissions: {
      ...permissionsFor(
        {
          doctorId: child.doctorId,
          orderType: child.orderType,
          status: child.status,
          request,
          hasLiveConversion: liveConversionId(child) !== null,
        },
        caller,
      ),
      ...chargePermissionsFor(
        { doctorId: child.doctorId, chargeStatus: chargeStatusOfChild(child) },
        caller,
      ),
    },
  };
}
