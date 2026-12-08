import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { isAdmin, type Caller } from '../../common/access/caller';
import { OrderAccessPolicy } from '../../common/access/order-access.policy';
import { addTax, round3, toAmount } from '../../common/billing/tax-split';
import {
  ConflictException,
  ForbiddenException,
} from '../../common/exceptions/app.exception';
import {
  NotificationEvents,
  type SupplementalChargeSetEvent,
} from '../../notifications/events/notification-events';
import { readTreatmentFeeSettings } from '../../payments/services/payment-rules';
import { PrismaService } from '../../prisma/prisma.service';
import type { SetSupplementalChargeDto } from '../dto/supplemental-order.dto';
import {
  assertNoCardFeeInFlight,
  lockFee,
} from '../services/treatment-fee-transfer';
import {
  SUPPLEMENTAL_AUDIT_ACTION,
  SUPPLEMENTAL_ERROR,
} from './supplemental.constants';
import { writeAudit, SupplementalAudit } from './supplemental-audit';
import {
  chargeApplies,
  hasLiveQuote,
  isAbandonedStatus,
} from './supplemental-charge.rules';
import { SupplementalClock } from './supplemental-clock';
import { SupplementalOrderService } from './supplemental-order.service';
import { chargeLockedError, chargeMoneyHeld } from './supplemental-permissions';
import { lockFamily } from './supplemental-review.service';
import type { SupplementalOrderView } from './supplemental.types';

/**
 * The price of a paid supplemental request (REMAINDER-SPEC D6, design A of
 * SPEC §2e): an admin sets or changes the HT price of an approved
 * chargeable request after its review (an existing child approved before
 * prices existed shows « Montant à définir » until then). The doctor then
 * pays it once on the fee rails of the child; TVA is added at payment.
 *
 * The price stays editable while the charge is open (needs_amount,
 * payable, refused: a refused declaration does not lock). Once money sits
 * on the rails (paid, awaiting the admin, a card attempt in flight) it is
 * frozen (I3).
 */
@Injectable()
export class SupplementalChargeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: OrderAccessPolicy,
    private readonly audit: SupplementalAudit,
    private readonly clock: SupplementalClock,
    private readonly events: EventEmitter2,
    private readonly requests: SupplementalOrderService,
  ) {}

  /**
   * Set the HT price of `childOrderId`'s request. Admin only (403). Under
   * the family locks then the child's fee columns (lockFee), in order:
   *   not an approved chargeable request, or abandoned -> 409 NOT_ALLOWED;
   *   paid or awaiting                                 -> 409 LOCKED;
   *   a card attempt in flight                         -> 409 PAYMENT_ATTEMPT_IN_PROGRESS;
   *   a live quote bills the child                     -> 409 QUOTE_EXISTS.
   * The same price and note again change nothing (no audit, no bell).
   */
  async setCharge(
    childOrderId: string,
    dto: SetSupplementalChargeDto,
    caller: Caller,
  ): Promise<SupplementalOrderView> {
    if (!isAdmin(caller)) {
      throw new ForbiddenException(
        'Only an admin can set the price of a supplemental request.',
        SUPPLEMENTAL_ERROR.FORBIDDEN,
      );
    }
    const actor = await this.audit.actor(caller);
    const now = this.clock.now();
    const chargeHt = round3(dto.chargeHt);
    const chargeNote = dto.chargeNote ?? null;
    const event = await this.prisma.$transaction(async (tx) => {
      const { child } = await lockFamily(tx, this.access, childOrderId, caller);
      const fee = await lockFee(tx, child.id);
      if (
        !chargeApplies(fee.orderType, fee.supplementalRequest) ||
        isAbandonedStatus(fee.status)
      ) {
        throw new ConflictException(
          'Only an approved chargeable request that is still open can be priced.',
          SUPPLEMENTAL_ERROR.CHARGE_NOT_ALLOWED,
        );
      }
      if (chargeMoneyHeld(fee)) throw chargeLockedError();
      await assertNoCardFeeInFlight(tx, child.id);
      if (hasLiveQuote(fee.quotation)) {
        throw new ConflictException(
          'This request is billed through its quote: cancel the quote before pricing it here.',
          SUPPLEMENTAL_ERROR.CHARGE_QUOTE_EXISTS,
        );
      }

      const request = child.supplementalRequest;
      const previous =
        request.chargeHt === null ? null : round3(request.chargeHt);
      if (
        previous !== null &&
        previous.equals(chargeHt) &&
        (request.chargeNote ?? null) === chargeNote
      ) {
        return null;
      }
      await tx.supplementalOrderRequest.update({
        where: { id: request.id },
        data: {
          chargeHt,
          chargeNote,
          chargeSetAt: now,
          chargeSetById: caller.userId,
          chargeSetByName: actor.actorName,
        },
      });

      const settings = await readTreatmentFeeSettings(tx);
      const tvaRate = settings.defaultTvaRate.toNumber();
      const chargeTtc = addTax(chargeHt, settings.defaultTvaRate).ttc;
      await writeAudit(tx, actor, [
        {
          orderId: child.id,
          action: SUPPLEMENTAL_AUDIT_ACTION.CHARGE_SET,
          changes: {
            chargeHt: {
              from: previous === null ? null : toAmount(previous),
              to: toAmount(chargeHt),
            },
            ...((request.chargeNote ?? null) === chargeNote
              ? {}
              : { chargeNote: { from: request.chargeNote, to: chargeNote } }),
          },
          metadata: {
            requestType: child.orderType,
            chargeHt: toAmount(chargeHt),
            previousChargeHt: previous === null ? null : toAmount(previous),
            chargeNote,
            tvaRate,
            chargeTtc: toAmount(chargeTtc),
          },
        },
      ]);
      const changed: SupplementalChargeSetEvent = {
        orderId: child.id,
        orderCode: child.orderCode,
        parentOrderId: child.parentOrder.id,
        requestType: child.orderType,
        doctorId: child.doctorId,
        doctorName: child.doctor?.fullName ?? null,
        patientName: child.patient?.fullName ?? null,
        chargeHt: chargeHt.toFixed(3),
        chargeTtc: chargeTtc.toFixed(3),
        tvaRate,
        currency: settings.defaultCurrency ?? 'TND',
        previousChargeHt: previous === null ? null : previous.toFixed(3),
      };
      return changed;
    });
    if (event)
      this.events.emit(NotificationEvents.SupplementalChargeSet, event);
    return this.requests.get(childOrderId, caller);
  }
}
