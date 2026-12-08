import { Injectable, Logger } from '@nestjs/common';
import {
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentRecordStatus,
  Prisma,
  QuotationStatus,
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
  UserRole,
} from '@prisma/client';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  dec,
  toAmount,
  type PaymentCharge,
} from '../../common/billing/tax-split';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '../../common/exceptions/app.exception';
import { TRANSFER_ERROR } from '../../common/exceptions/domain-error-codes';
import {
  appliesWithholding,
  assertExpectedCash,
  assertExpectedKeptCash,
  expectedCharge,
  isAdminRecordedMethod,
  isWithholdingAllowed,
  PAYMENT_ATTEMPT_IN_PROGRESS,
  readTreatmentFeeSettings,
  resolvePaymentCharge,
  toRate,
  toThreshold,
  TRANSFER_IN_FLIGHT_MESSAGE,
  treatmentFeeSettled,
} from '../../payments/services/payment-rules';
import {
  chargeLineJson,
  chargeSnapshot,
  hasChargeSnapshot,
  orderChargeDue,
  orderChargeFromSnapshot,
  orderChargeKind,
  snapshotRate,
  type OrderChargeDue,
} from '../../payments/services/order-charge';
import {
  CHARGE_PAID_REASON,
  chargeApplies,
  chargeSettledStatusPatch,
  hasLiveQuote,
  isAbandonedStatus,
  SUPPLEMENTAL_CHARGE_ERROR,
} from '../supplemental/supplemental-charge.rules';
import {
  assertConfirmReceipt,
  assertDeclarationReceipt,
  assertSameDeclaration,
  canReadReceipt,
  idempotencyKeyReused,
  parseTransferIdempotencyKey,
  proofNotFound,
  proofRequired,
  recordedTransferDate,
  rejectionReasonOrThrow,
  sameDeclarationInstant,
  transferAlreadyProcessed,
  transferNotWithdrawable,
} from '../../payments/services/transfer-rules';
import { treatmentFeeTransferState } from '../../payments/services/transfer-state';
import {
  assertReceiptFile,
  openReceipt,
  type OpenedReceipt,
  type ReceiptUpload,
  removeReceiptFile,
  writeReceiptFile,
} from '../../payments/receipt-file';
import { PrismaService } from '../../prisma/prisma.service';
import {
  BankDetailsSnapshot,
  hasUsableBankTransferDetails,
} from '../../common/utils/bank-details.util';
import {
  type NotificationEventName,
  NotificationEvents,
  type TransferClosedEvent,
  type TransferReviewOpenedEvent,
  type TreatmentFeeEvent,
  type TreatmentFeeRejectedEvent,
} from '../../notifications/events/notification-events';
import { treatmentFeeSubjectKey } from '../../notifications/notification-subject';
import { isAdmin, type Caller } from '../../common/access/caller';
import { lookupActorName } from '../../common/access/actor-snapshot';
import {
  ADMIN_RECORDED_SOURCE,
  type AdminRecordedTransferMetadata,
  ORDER_AUDIT_ACTION,
} from '../../common/audit/order-audit-actions';
import { writeOrderAudit } from '../../common/audit/order-audit-entry';
import {
  type OrderChargeCashDto,
  type OrderChargeViewDto,
  type TreatmentFeeFilterDto,
  type TreatmentFeePageDto,
  type TreatmentFeeReviewOpenedDto,
  type TreatmentFeeRowDto,
} from '../dto/treatment-fee.dto';
import { OrderService } from './order.service';
import { OrderAuditService } from './order-audit.service';
import { treatmentFeeOrderBy, treatmentFeeWhere } from './treatment-fee-query';
import {
  assertNoCardFeeInFlight,
  currentFeeRefusal,
  declaredFeeAuditMetadata,
  type FeeAmountSource,
  feeFacts,
  feeSnapshotAuditMetadata,
  isAwaitingFee,
  isRefusedFee,
  keptDeclaration,
  LOCKED_FEE_SELECT,
  lockFee,
  type LockedFee,
  newDeclarationData,
  SETTLED_IN_PERSON_FEE_DATA,
  WITHDRAWN_FEE_DATA,
} from './treatment-fee-transfer';
import { assertOrderChargeApplies } from '../order-kind';
import {
  mapOrderToDto,
  orderInclude,
  type OrderResponseView,
  type OrderWithRelations,
} from './order.mapper';

type Tx = Prisma.TransactionClient;

/** The audit action of a status move (order.service.ts writes the same). */
const STATUS_CHANGED_ACTION = 'status_changed';

/**
 * What a fee transition writes under the order lock, built from the fee as
 * it stands under that lock (writeFeeUnderLock): the order columns and the
 * audit row's metadata.
 */
interface FeeWrite {
  data: Prisma.DentalOrderUncheckedUpdateInput;
  metadata: Record<string, unknown>;
}

/** The two figures of a live charge: the priced lines and the payment. */
interface LiveCharge {
  due: OrderChargeDue;
  charge: PaymentCharge;
}

/**
 * The per-order treatment fee: the flat, server-priced amount a doctor
 * pays to unlock treatment planning (distinct from the pack/quotation
 * installments handled by PaymentsService). Owns the three payment
 * paths (card / cash / bank transfer + admin review), the two admin lists
 * and the notification fan-out. Split out of OrderService so the money
 * rules live in one place next to each other.
 *
 * Bank transfers (spec §1) follow the pack-installment model on the
 * order's columns (no Payment row): a receipt is mandatory for a dentist,
 * each declaration is named by treatmentFeeDeclaredAt (the notification
 * subject), the first admin opening stamps treatmentFeeReviewOpenedAt, and
 * an admin confirms or refuses with a reason; the doctor may replace or
 * withdraw while it awaits. Every transition runs under the order's
 * FOR UPDATE lock (the lock the ClicToPay fee attempt and its settlement
 * take), status-guarded, journaled in the same transaction, with its event
 * after the commit.
 */
@Injectable()
export class TreatmentFeeService {
  private readonly logger = new Logger(TreatmentFeeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrderService,
    private readonly events: EventEmitter2,
    private readonly orderAudit: OrderAuditService,
  ) {}

  /**
   * Pay the order's treatment fee. Routes by payment method, mirroring
   * the lifecycle of the installment Payment record:
   *
   *   • CARD          → refused here: the ClicToPay hosted checkout is
   *                     the only card path.
   *   • CASH / CHEQUE → admin-only (money received in person); instant
   *                     success, stamps `treatmentFeePaidAt`. A dentist
   *                     can never mark the fee paid this way.
   *   • BANK_TRANSFER → a dentist declares through the receipt upload
   *                     (`uploadTreatmentFeeProof`): 400 PROOF_REQUIRED
   *                     here. An admin declaring for the doctor WITHOUT a
   *                     receipt gives an override note (400
   *                     PROOF_OVERRIDE_NOTE_REQUIRED otherwise); the fee
   *                     then awaits confirmation like an upload.
   *
   * Charge (payment-rules): the droit de timbre is added on top of the fee
   * due (the fee's facture carries it) and, when `applyWithholding` is
   * set, the retenue à la source (company rate, on the due) comes off.
   * Everything is computed here, under the order lock, and stored on the
   * order: `treatmentFeeAmount` is the cash (due + stamp - retenue), beside
   * it the retenue, the stamp and the TVA snapshot; the fee due is cash +
   * retenue - stamp. `expectedCash` (the cash the client showed) must match
   * that cash, else 409 PAYMENT_CHARGE_CHANGED and nothing is written.
   *
   * A supplemental child pays its charge here too (assertOrderChargeApplies);
   * settling it moves the child on to fabrication (chargeSettledStatusPatch).
   *
   * Idempotent on already-paid orders (the row is returned unchanged so a
   * double-click is harmless).
   */
  async payTreatmentFee(
    id: string,
    method: PaymentMethod,
    caller: Caller,
    applyWithholding?: boolean,
    overrideNote?: string,
    expectedCash?: number,
  ): Promise<OrderResponseView> {
    this.orders.ensureCanCreateOrModify(caller);
    if (method === PaymentMethod.card) {
      throw new BadRequestException(
        'Card payments must use the secure hosted checkout.',
        'CARD_PAYMENT_REQUIRES_HOSTED_CHECKOUT',
      );
    }
    // Cash and cheque are collected in the clinic — only an admin records
    // them, so a dentist can never mark the fee paid on their own word.
    if (isAdminRecordedMethod(method) && !isAdmin(caller)) {
      throw new ForbiddenException(
        'Cash and cheque payments can only be recorded by an admin.',
      );
    }
    if (method === PaymentMethod.bank_transfer) {
      return this.declareWithoutReceipt(
        id,
        caller,
        applyWithholding,
        overrideNote,
        expectedCash,
      );
    }
    const current = await this.orders.findAccessibleOrder(id, caller);
    assertOrderChargeApplies(current, 'settle');

    if (current.treatmentFeePaidAt) {
      return mapOrderToDto(current, caller);
    }
    this.ensureNotWelcomeGift(current);

    // CASH / CHEQUE — instant success. Card payments use ClicToPay and
    // reach this aggregate only after server-side provider verification.
    // The fee columns then describe this payment: an earlier refused
    // transfer's instant, refusal and receipt pointer are cleared (the
    // refusal stays in the order history, the file on disk). Priced under
    // the lock (server-computed: the client only says whether the retenue
    // applies), never a kept declaration: one awaiting is refused first.
    const outcome = await this.writeFeeUnderLock(
      id,
      caller,
      async (locked, tx) => {
        assertOrderChargeApplies(locked, 'pay');
        const live = await this.resolveOrderCharge(
          tx,
          locked,
          applyWithholding,
        );
        assertExpectedCash(expectedCash, live.charge);
        return {
          live,
          write: {
            data: {
              treatmentFeePaymentMethod: method,
              treatmentFeePaymentStatus: PaymentRecordStatus.success,
              treatmentFeePaidAt: new Date(),
              ...feeAmounts(live.charge),
              ...chargeSnapshot(live.due),
              ...SETTLED_IN_PERSON_FEE_DATA,
            },
            metadata: feeAuditMetadata(method, live),
          },
        };
      },
    );
    if (!outcome) return this.currentDto(id, caller);
    const { order, live } = outcome;
    const fee = live.charge;
    this.logger.log(
      `Treatment fee paid (${method}) for order ${id} by user ${caller.userId} — due ${fee.due.toFixed(3)}, stamp ${fee.stamp.toFixed(3)}, received ${fee.cash.toFixed(3)}`,
    );
    // Admin audit ping — money is in. The doctor doesn't get a ping
    // because they saw the dialog's success state themselves.
    this.emitTreatmentFeeEvent(
      NotificationEvents.TreatmentFeePaid,
      order,
      method,
    );
    return mapOrderToDto(order, caller);
  }

  /**
   * An admin declares the doctor's transfer without a receipt, with his
   * override note (bank_transfer on POST /pay). A declaration still
   * awaiting is superseded with its amounts and TVA snapshot KEPT (D3:
   * the money announced is the money expected; `expectedCash`, when sent,
   * must be its stored cash, 409 PAYMENT_CHARGE_CHANGED otherwise);
   * otherwise the charge is priced live under the lock. The new one has
   * no receipt (hasProof false), so confirming it will ask for an
   * override note again.
   */
  private async declareWithoutReceipt(
    id: string,
    caller: Caller,
    applyWithholding: boolean | undefined,
    overrideNote: string | undefined,
    expectedCash: number | undefined,
  ): Promise<OrderResponseView> {
    // A dentist: 400 PROOF_REQUIRED; an admin without a note: 400
    // PROOF_OVERRIDE_NOTE_REQUIRED (the rule of both flows).
    const note = assertDeclarationReceipt({
      caller,
      hasReceipt: false,
      overrideNote,
    });
    const current = await this.orders.findAccessibleOrder(id, caller);
    assertOrderChargeApplies(current, 'settle');
    if (current.treatmentFeePaidAt) return mapOrderToDto(current, caller);
    this.ensureNotWelcomeGift(current);
    await this.ensureBankTransferIsConfigured();
    const actorName = await lookupActorName(this.prisma, caller.userId);

    const outcome = await this.prisma.$transaction(async (tx) => {
      const locked = await lockFee(tx, id);
      if (locked.treatmentFeePaidAt) return null;
      await assertNoCardFeeInFlight(tx, id);
      const amounts = await this.declaredAmounts(tx, locked, {
        applyWithholding,
        expectedCash,
        method: PaymentMethod.bank_transfer,
      });
      const declaredAt = new Date();
      const previous = isAwaitingFee(locked)
        ? locked.treatmentFeeDeclaredAt
        : null;
      const updated = await tx.dentalOrder.update({
        where: { id },
        data: {
          treatmentFeePaymentMethod: PaymentMethod.bank_transfer,
          treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
          treatmentFeeProofPath: null,
          ...amounts.data,
          ...newDeclarationData(declaredAt, null),
        },
        include: orderInclude,
      });
      await writeOrderAudit(tx, id, caller, {
        action: ORDER_AUDIT_ACTION.TREATMENT_FEE_DECLARED,
        actorName,
        metadata: {
          ...amounts.metadata,
          hasProof: false,
          declaredAt: declaredAt.toISOString(),
          overrideNote: note,
        },
      });
      return { order: updated, declaredAt, previous };
    });
    if (!outcome) return this.currentDto(id, caller);
    this.logger.log(
      `Treatment fee bank transfer declared without a receipt for order ${id} by admin ${caller.userId}`,
    );
    this.announceDeclaration(outcome, caller);
    return mapOrderToDto(outcome.order, caller);
  }

  /**
   * Attach a bank-transfer receipt to an order's treatment fee: the
   * doctor's declaration (an admin may upload for him). The receipt is
   * required (400 PROOF_REQUIRED), checked (JPEG / PNG / WebP / PDF, 10 MB,
   * content scan: 400 RECEIPT_TYPE / RECEIPT_TOO_LARGE) and written only
   * once the caller is authorised and the fee payable, under
   * uploads/orders/<id>/payment-proofs; unlinked when the write fails.
   *
   * A new declaration: treatmentFeeDeclaredAt = now, the review and the
   * refusal cleared. A declaration still awaiting is superseded (audit
   * treatment_fee_proof_replaced, TreatmentFeeSuperseded with the OLD
   * subject), otherwise treatment_fee_proof_uploaded; then
   * TreatmentFeeDeclared. Idempotency-Key: the same key on this order
   * answers the order as it stands (200), on another order of the doctor
   * 409 TRANSFER_IDEMPOTENCY_KEY_REUSED.
   *
   * Amounts (D3): a replacement over a declaration still awaiting KEEPS its
   * amounts and TVA snapshot (`applyWithholding` is then ignored and
   * `expectedCash` must match the STORED cash); any other declaration is
   * priced live under the order lock, server-side (audit M-4), and
   * `expectedCash` must match its cash. Either mismatch: 409
   * PAYMENT_CHARGE_CHANGED, nothing written, the receipt unlinked.
   */
  async uploadTreatmentFeeProof(
    id: string,
    receipt: ReceiptUpload | null | undefined,
    caller: Caller,
    applyWithholding?: boolean,
    idempotencyKey?: string,
    expectedCash?: number,
  ): Promise<OrderResponseView> {
    const key = parseTransferIdempotencyKey(idempotencyKey);
    this.orders.ensureCanCreateOrModify(caller);
    const current = await this.orders.findAccessibleOrder(id, caller);
    assertOrderChargeApplies(current, 'settle');
    if (key && current.treatmentFeeDeclarationKey === key) {
      return mapOrderToDto(current, caller);
    }
    if (key) await this.assertDeclarationKeyFree(current.doctorId, id, key);
    if (current.treatmentFeePaidAt) throw feeAlreadyPaid();
    this.ensureNotWelcomeGift(current);
    if (!receipt) throw proofRequired();
    await this.ensureBankTransferIsConfigured();
    const kind = await assertReceiptFile(receipt);
    const actorName = await lookupActorName(this.prisma, caller.userId);

    const proofPath = await writeReceiptFile(id, receipt.buffer, kind);
    let outcome:
      | { replay: true }
      | { paid: true }
      | { order: OrderWithRelations; declaredAt: Date; previous: Date | null };
    try {
      outcome = await this.prisma.$transaction(async (tx) => {
        const locked = await lockFee(tx, id);
        if (key && locked.treatmentFeeDeclarationKey === key) {
          return { replay: true as const };
        }
        if (locked.treatmentFeePaidAt) return { paid: true as const };
        await assertNoCardFeeInFlight(tx, id);
        const amounts = await this.declaredAmounts(tx, locked, {
          applyWithholding,
          expectedCash,
          method: PaymentMethod.bank_transfer,
        });
        const declaredAt = new Date();
        const previous = isAwaitingFee(locked)
          ? locked.treatmentFeeDeclaredAt
          : null;
        const updated = await tx.dentalOrder.update({
          where: { id },
          data: {
            treatmentFeePaymentMethod: PaymentMethod.bank_transfer,
            treatmentFeePaymentStatus:
              PaymentRecordStatus.awaiting_confirmation,
            treatmentFeeProofPath: proofPath,
            ...amounts.data,
            ...newDeclarationData(declaredAt, key),
          },
          include: orderInclude,
        });
        await writeOrderAudit(tx, id, caller, {
          action: previous
            ? ORDER_AUDIT_ACTION.TREATMENT_FEE_PROOF_REPLACED
            : ORDER_AUDIT_ACTION.TREATMENT_FEE_PROOF_UPLOADED,
          actorName,
          metadata: {
            ...amounts.metadata,
            hasProof: true,
            declaredAt: declaredAt.toISOString(),
          },
        });
        return { order: updated, declaredAt, previous };
      });
    } catch (error) {
      await removeReceiptFile(proofPath);
      throw error;
    }
    if ('replay' in outcome) {
      await removeReceiptFile(proofPath);
      return this.currentDto(id, caller);
    }
    if ('paid' in outcome) {
      await removeReceiptFile(proofPath);
      throw feeAlreadyPaid();
    }
    this.logger.log(
      `Treatment fee bank-transfer proof uploaded for order ${id} by user ${caller.userId}`,
    );
    this.announceDeclaration(outcome, caller);
    return mapOrderToDto(outcome.order, caller);
  }

  /**
   * The doctor (or an admin for him) withdraws the fee declaration still
   * awaiting confirmation (DELETE orders/:id/treatment-fee/proof): the fee
   * is payable again, the receipt file kept on disk, audit
   * treatment_fee_proof_removed, TreatmentFeeWithdrawn. A repeat (nothing
   * declared any more) answers the order; a declaration already confirmed
   * or refused is 409 TRANSFER_NOT_WITHDRAWABLE.
   */
  async withdrawTreatmentFeeProof(
    id: string,
    caller: Caller,
  ): Promise<OrderResponseView> {
    this.orders.ensureCanCreateOrModify(caller);
    const current = await this.orders.findAccessibleOrder(id, caller);
    assertOrderChargeApplies(current, 'settle');
    if (!current.treatmentFeePaidAt && !current.treatmentFeePaymentStatus) {
      return mapOrderToDto(current, caller);
    }
    if (!isAwaitingFee(current)) {
      throw transferNotWithdrawable(current.treatmentFeePaymentStatus);
    }
    const actorName = await lookupActorName(this.prisma, caller.userId);
    const outcome = await this.prisma.$transaction(async (tx) => {
      const locked = await lockFee(tx, id);
      if (!locked.treatmentFeePaidAt && !locked.treatmentFeePaymentStatus) {
        return null;
      }
      if (!isAwaitingFee(locked)) {
        throw transferNotWithdrawable(locked.treatmentFeePaymentStatus);
      }
      const declared = await tx.dentalOrder.findUnique({
        where: { id },
        select: {
          treatmentFeePaymentMethod: true,
          treatmentFeeAmount: true,
          treatmentFeeWithholdingRate: true,
          treatmentFeeWithholdingAmount: true,
          treatmentFeeStampAmount: true,
          treatmentFeeProofPath: true,
        },
      });
      const updated = await tx.dentalOrder.update({
        where: { id },
        data: WITHDRAWN_FEE_DATA,
        include: orderInclude,
      });
      const audit = declaredFeeAuditMetadata(
        declared ?? { treatmentFeePaymentMethod: null, treatmentFeeAmount: 0 },
        { declaredAt: locked.treatmentFeeDeclaredAt },
      );
      await writeOrderAudit(tx, id, caller, {
        action: ORDER_AUDIT_ACTION.TREATMENT_FEE_PROOF_REMOVED,
        actorName,
        metadata: {
          method: audit.method,
          amount: audit.amount,
          ...(audit.declaredAt ? { declaredAt: audit.declaredAt } : {}),
        },
      });
      return { order: updated, declaredAt: locked.treatmentFeeDeclaredAt };
    });
    if (!outcome) return this.currentDto(id, caller);
    if (outcome.declaredAt) {
      this.emit(NotificationEvents.TreatmentFeeWithdrawn, {
        kind: 'treatment_fee',
        subjectKey: treatmentFeeSubjectKey(id, outcome.declaredAt),
        reason: 'withdrawn',
        orderId: id,
        orderCode: outcome.order.orderCode,
        doctorId: outcome.order.doctorId,
        actorId: caller.userId,
      } satisfies TransferClosedEvent);
    }
    return mapOrderToDto(outcome.order, caller);
  }

  /**
   * Paginated admin queue of treatment-fee bank-transfer payments
   * awaiting confirmation, newest declaration first (index
   * treatmentFeePaymentStatus + treatmentFeeDeclaredAt). Mirrors the shape
   * of the installment "pending confirmations" list so the admin pending
   * page can render both in one consistent layout.
   *
   * Filter envelope: { page, limit } — same as the installment list, and
   * the same page count: 0 pages when nothing waits.
   */
  async listPendingTreatmentFees(args: {
    page?: number;
    limit?: number;
    caller: Caller;
  }): Promise<TreatmentFeePageDto> {
    if (!isAdmin(args.caller)) {
      throw new ForbiddenException(
        'Only admins can view the treatment-fee queue.',
      );
    }
    const page = Math.max(1, args.page ?? 1);
    const limit = Math.min(100, Math.max(1, args.limit ?? 20));
    const skip = (page - 1) * limit;

    const where: Prisma.DentalOrderWhereInput = {
      deletedAt: null,
      treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
      treatmentFeePaidAt: null,
    };

    const [rows, total] = await Promise.all([
      this.prisma.dentalOrder.findMany({
        where,
        orderBy: [
          { treatmentFeeDeclaredAt: { sort: 'desc', nulls: 'last' } },
          { id: 'desc' },
        ],
        skip,
        take: limit,
        select: this.treatmentFeeSelect,
      }),
      this.prisma.dentalOrder.count({ where }),
    ]);

    return {
      data: rows.map((r) => this.mapTreatmentFeeRow(r)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Treatment-fee history: every order whose fee has a payment on record,
   * filtered, sorted (newest payment first by default, the fees still
   * awaiting confirmation on top) and paginated.
   */
  async listTreatmentFees(
    filters: TreatmentFeeFilterDto,
    caller: Caller,
  ): Promise<TreatmentFeePageDto> {
    const callerIsAdmin = isAdmin(caller);
    if (!callerIsAdmin && caller.role !== UserRole.dentist) {
      // Only admins and dentists ever ask for the treatment-fee
      // history. Any other role (designer, etc.) gets a 403.
      throw new ForbiddenException(
        'You are not allowed to view the treatment-fee history.',
      );
    }
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 25));
    // Doctors only ever see THEIR OWN orders, whatever doctorId they
    // send; admins every doctor's, or the one they pick.
    const doctorId = callerIsAdmin ? filters.doctorId : caller.userId;
    const where = treatmentFeeWhere(filters, doctorId);

    const [rows, total] = await Promise.all([
      this.prisma.dentalOrder.findMany({
        where,
        orderBy: treatmentFeeOrderBy(filters),
        skip: (page - 1) * limit,
        take: limit,
        select: this.treatmentFeeSelect,
      }),
      this.prisma.dentalOrder.count({ where }),
    ]);

    return {
      data: rows.map((r) => this.mapTreatmentFeeRow(r)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Admin confirms a bank-transfer payment. Flips the status to
   * `success` and stamps `treatmentFeePaidAt`, which unlocks the
   * treatment-plan gate in `TreatmentPlanService.create()`. A repeat on a
   * paid fee answers the order (200); a declaration refused or withdrawn
   * meanwhile, or replaced since the admin's screen named it (`declaredAt`),
   * is 409 TRANSFER_ALREADY_PROCESSED; one without a receipt needs the
   * override note (400 PROOF_OVERRIDE_NOTE_REQUIRED).
   */
  async confirmTreatmentFeePayment(
    id: string,
    caller: Caller,
    options: { overrideNote?: string; declaredAt?: string } = {},
  ): Promise<OrderResponseView> {
    if (!isAdmin(caller)) {
      throw new ForbiddenException(
        'Only admins can confirm a bank-transfer payment.',
      );
    }
    const current = await this.orders.findAccessibleOrder(id, caller);
    assertOrderChargeApplies(current, 'settle');
    if (current.treatmentFeePaidAt) {
      return mapOrderToDto(current, caller);
    }
    if (!isAwaitingFee(current)) {
      throw transferAlreadyProcessed(current.treatmentFeePaymentStatus);
    }
    assertSameDeclaration(
      current.treatmentFeeDeclaredAt,
      options.declaredAt,
      current.treatmentFeePaymentStatus,
    );
    const overrideNote = assertConfirmReceipt(
      Boolean(current.treatmentFeeProofPath),
      options.overrideNote,
    );
    const actorName = await lookupActorName(this.prisma, caller.userId);
    // The amounts stay as declared (cash, retenue, stamp, TVA snapshot):
    // the admin confirms the transfer, not a new figure, even when the
    // stamp or the rate changed since. Under the order lock so a card
    // settlement that won meanwhile is not overwritten. A paid child moves
    // on to fabrication in the same write (production waits for payment).
    const order = await this.prisma.$transaction(async (tx) => {
      const locked = await lockFee(tx, id);
      if (locked.treatmentFeePaidAt) return null;
      if (
        !isAwaitingFee(locked) ||
        !sameDeclarationInstant(
          locked.treatmentFeeDeclaredAt,
          current.treatmentFeeDeclaredAt,
        )
      ) {
        throw transferAlreadyProcessed(locked.treatmentFeePaymentStatus);
      }
      const statusPatch = chargeSettledStatusPatch(locked);
      const updated = await tx.dentalOrder.update({
        where: { id },
        data: {
          treatmentFeePaymentStatus: PaymentRecordStatus.success,
          treatmentFeePaidAt: new Date(),
          ...statusPatch,
        },
        include: orderInclude,
      });
      await writeOrderAudit(tx, id, caller, {
        action: ORDER_AUDIT_ACTION.TREATMENT_FEE_CONFIRMED,
        actorName,
        changes: {
          treatmentFeePaymentStatus: {
            from: PaymentRecordStatus.awaiting_confirmation,
            to: PaymentRecordStatus.success,
          },
        },
        metadata: {
          ...declaredFeeAuditMetadata(current, {
            declaredAt: current.treatmentFeeDeclaredAt,
            overrideNote,
          }),
        },
      });
      await writeChargeStatusAudit(
        tx,
        id,
        caller,
        actorName,
        locked.status,
        statusPatch,
      );
      return updated;
    });
    if (!order) return this.currentDto(id, caller);
    this.logger.log(
      `Treatment fee bank-transfer CONFIRMED for order ${id} by admin ${caller.userId}`,
    );
    // Doctor ping — their payment was verified, treatment plan can
    // proceed. Use the recorded amounts (admin can't override them
    // here, so what the doctor declared is what's confirmed).
    this.emitTreatmentFeeEvent(
      NotificationEvents.TreatmentFeeConfirmed,
      order,
      order.treatmentFeePaymentMethod ?? PaymentMethod.bank_transfer,
    );
    return mapOrderToDto(order, caller);
  }

  /**
   * « Saisir un virement »: an admin records, for the doctor, a fee
   * transfer he has already checked on the bank statement. Declared and
   * confirmed in ONE transaction under the order lock (the lock of every
   * fee transition): bank_transfer, status success, treatmentFeePaidAt =
   * the transfer date (recordedTransferDate), the receipt pointer, the
   * charge computed server-side (stamp added, retenue when asked and
   * allowed), a new declaration instant (the subject of the receipt) and
   * the key. The treatment-plan gate opens exactly as on a confirmation;
   * after the commit TreatmentFeeConfirmed (the doctor's in-app notice,
   * the automatic facture).
   *
   * Receipt: attached (checked, written only once authorised, unlinked
   * when the transaction fails) or, as for an admin's declaration, an
   * override note (400 PROOF_OVERRIDE_NOTE_REQUIRED). Refusals: not an
   * admin 403; a paid fee 409 TRANSFER_ALREADY_PROCESSED (the fee's
   * « already paid », as for a receipt upload); a ClicToPay fee attempt
   * still live 409 PAYMENT_ATTEMPT_IN_PROGRESS; a date after today 400
   * TRANSFER_DATE_IN_FUTURE, before the order was created 400
   * TRANSFER_DATE_TOO_EARLY; the welcome gift 400 WELCOME_GIFT_NOTHING_DUE.
   *
   * A doctor's declaration still awaiting is superseded (its receipt file
   * kept on disk, TreatmentFeeSuperseded with its OLD subject so the
   * pending desk and the admin badge drop it). Recorded with no receipt of
   * the admin's, the fee keeps the doctor's receipt as its own (« Voir le
   * reçu » still opens it, hasProof true); a receipt the admin attaches
   * replaces it on the fee. The bank reference is journaled (the doctor
   * reads it in the history; the fee has no reference column). Journaled as
   * treatment_fee_confirmed with source admin_recorded (« saisi par
   * <admin> pour Dr <doctor> »), never a path. Idempotency-Key: the same
   * key on this order answers the order as it stands (200); on another
   * order of the doctor 409 TRANSFER_IDEMPOTENCY_KEY_REUSED.
   *
   * Amounts (D3): recorded over a declaration still awaiting, its amounts
   * and TVA snapshot are KEPT; over a refused one, kept only with
   * `amountSource: 'refused_declaration'` (409 TRANSFER_ALREADY_PROCESSED
   * when the fee does not stand refused); otherwise priced live under the
   * lock. `expectedCash` is checked either way (409 PAYMENT_CHARGE_CHANGED):
   * against the stored cash on a kept declaration, against the live cash
   * otherwise. The audit row says which (keptDeclaredAmounts, amountSource).
   */
  async recordTreatmentFeeTransfer(
    id: string,
    caller: Caller,
    args: {
      receipt?: ReceiptUpload | null;
      bankReference?: string;
      transferDate?: string;
      applyWithholding?: boolean;
      overrideNote?: string;
      idempotencyKey?: string;
      expectedCash?: number;
      amountSource?: FeeAmountSource;
    } = {},
  ): Promise<OrderResponseView> {
    if (!isAdmin(caller)) {
      throw new ForbiddenException(
        'Only admins can record a bank-transfer payment.',
      );
    }
    const key = parseTransferIdempotencyKey(args.idempotencyKey);
    const amountSource: FeeAmountSource = args.amountSource ?? 'live';
    const current = await this.orders.findAccessibleOrder(id, caller);
    assertOrderChargeApplies(current, 'settle');
    if (key && current.treatmentFeeDeclarationKey === key) {
      return mapOrderToDto(current, caller);
    }
    if (key) await this.assertDeclarationKeyFree(current.doctorId, id, key);
    // Never before the order existed (400 TRANSFER_DATE_TOO_EARLY).
    const date = recordedTransferDate(
      args.transferDate,
      new Date(),
      current.createdAt ?? null,
    );
    const overrideNote = assertDeclarationReceipt({
      caller,
      hasReceipt: Boolean(args.receipt),
      overrideNote: args.overrideNote,
    });
    if (current.treatmentFeePaidAt) throw feeAlreadyPaid();
    this.ensureNotWelcomeGift(current);
    if (amountSource === 'refused_declaration' && !isRefusedFee(current)) {
      throw notRefused(current.treatmentFeePaymentStatus);
    }
    const kind = args.receipt ? await assertReceiptFile(args.receipt) : null;
    const actorName = await lookupActorName(this.prisma, caller.userId);
    const bankReference = args.bankReference?.trim() || null;

    const proofPath =
      kind && args.receipt
        ? await writeReceiptFile(id, args.receipt.buffer, kind)
        : null;
    let outcome:
      | { replay: true }
      | { paid: true }
      | { order: OrderWithRelations; declaredAt: Date; previous: Date | null };
    try {
      outcome = await this.prisma.$transaction(async (tx) => {
        const locked = await lockFee(tx, id);
        if (key && locked.treatmentFeeDeclarationKey === key) {
          return { replay: true as const };
        }
        if (locked.treatmentFeePaidAt) return { paid: true as const };
        await assertNoCardFeeInFlight(tx, id);
        if (amountSource === 'refused_declaration' && !isRefusedFee(locked)) {
          throw notRefused(locked.treatmentFeePaymentStatus);
        }
        const amounts = await this.declaredAmounts(tx, locked, {
          applyWithholding: args.applyWithholding,
          expectedCash: args.expectedCash,
          method: PaymentMethod.bank_transfer,
          amountSource,
        });
        const declaredAt = new Date();
        const awaiting = isAwaitingFee(locked);
        const previous = awaiting ? locked.treatmentFeeDeclaredAt : null;
        // The fee has ONE receipt column. Recorded without a receipt over
        // the doctor's awaiting declaration, the doctor's receipt becomes
        // the payment's (as an installment keeps it on the superseded
        // row): the only proof on file stays readable. A new receipt wins.
        const keptDoctorProof =
          !proofPath && awaiting ? locked.treatmentFeeProofPath : null;
        const feeProof = proofPath ?? keptDoctorProof;
        const statusPatch = chargeSettledStatusPatch(locked);
        const updated = await tx.dentalOrder.update({
          where: { id },
          data: {
            treatmentFeePaymentMethod: PaymentMethod.bank_transfer,
            treatmentFeePaymentStatus: PaymentRecordStatus.success,
            treatmentFeePaidAt: date.paidAt,
            treatmentFeeProofPath: feeProof,
            ...amounts.data,
            ...newDeclarationData(declaredAt, key),
            ...statusPatch,
          },
          include: orderInclude,
        });
        await writeOrderAudit(tx, id, caller, {
          action: ORDER_AUDIT_ACTION.TREATMENT_FEE_CONFIRMED,
          actorName,
          changes: {
            treatmentFeePaymentStatus: {
              from: locked.treatmentFeePaymentStatus,
              to: PaymentRecordStatus.success,
            },
          },
          metadata: {
            ...amounts.metadata,
            hasProof: Boolean(feeProof),
            declaredAt: declaredAt.toISOString(),
            ...(overrideNote ? { overrideNote } : {}),
            ...(previous ? { replacedDeclaredAt: previous.toISOString() } : {}),
            source: ADMIN_RECORDED_SOURCE,
            doctorName: updated.doctor?.fullName ?? null,
            transferDate: date.day,
            ...(bankReference ? { bankReference } : {}),
            amountSource,
          } satisfies Record<string, unknown> & AdminRecordedTransferMetadata,
        });
        await writeChargeStatusAudit(
          tx,
          id,
          caller,
          actorName,
          locked.status,
          statusPatch,
        );
        return { order: updated, declaredAt, previous };
      });
    } catch (error) {
      await removeReceiptFile(proofPath);
      throw error;
    }
    if ('replay' in outcome) {
      await removeReceiptFile(proofPath);
      return this.currentDto(id, caller);
    }
    if ('paid' in outcome) {
      await removeReceiptFile(proofPath);
      throw feeAlreadyPaid();
    }
    const { order, declaredAt, previous } = outcome;
    this.logger.log(
      `Treatment fee bank transfer RECORDED for order ${id} by admin ${caller.userId} (paid ${date.day})`,
    );
    if (previous && previous.getTime() !== declaredAt.getTime()) {
      this.emit(NotificationEvents.TreatmentFeeSuperseded, {
        kind: 'treatment_fee',
        subjectKey: treatmentFeeSubjectKey(id, previous),
        reason: 'superseded',
        orderId: id,
        orderCode: order.orderCode,
        doctorId: order.doctorId,
        actorId: caller.userId,
        replacedBySubjectKey: treatmentFeeSubjectKey(id, declaredAt),
      } satisfies TransferClosedEvent);
    }
    // The doctor hears of it as of a confirmed transfer; the facture follows.
    this.emitTreatmentFeeEvent(
      NotificationEvents.TreatmentFeeConfirmed,
      order,
      PaymentMethod.bank_transfer,
    );
    return mapOrderToDto(order, caller);
  }

  /**
   * Admin refuses the fee transfer with a reason (trimmed, 3-500, 400
   * REJECTION_REASON_INVALID): status rejected, treatmentFeeRejectedAt /
   * ById / ByName / Reason, the declared amounts kept; audit
   * treatment_fee_rejected; TreatmentFeeRejected (the doctor reads
   * « Motif : … »). A repeat on that refused declaration answers the order
   * (200); a declaration confirmed, withdrawn or replaced meanwhile is 409
   * TRANSFER_ALREADY_PROCESSED. The doctor declares again with a new
   * receipt.
   */
  async rejectTreatmentFeePayment(
    id: string,
    caller: Caller,
    body: { rejectionReason: string; declaredAt?: string },
  ): Promise<OrderResponseView> {
    if (!isAdmin(caller)) {
      throw new ForbiddenException(
        'Only admins can refuse a bank-transfer payment.',
      );
    }
    const reason = rejectionReasonOrThrow(body.rejectionReason);
    const current = await this.orders.findAccessibleOrder(id, caller);
    assertOrderChargeApplies(current, 'settle');
    assertSameDeclaration(
      current.treatmentFeeDeclaredAt,
      body.declaredAt,
      current.treatmentFeePaymentStatus,
    );
    const alreadyRefused =
      !current.treatmentFeePaidAt &&
      current.treatmentFeePaymentStatus === PaymentRecordStatus.rejected;
    if (alreadyRefused) return mapOrderToDto(current, caller);
    if (!isAwaitingFee(current)) {
      throw transferAlreadyProcessed(current.treatmentFeePaymentStatus);
    }
    const actorName = await lookupActorName(this.prisma, caller.userId);
    const outcome = await this.prisma.$transaction(async (tx) => {
      const locked = await lockFee(tx, id);
      const sameDeclaration = sameDeclarationInstant(
        locked.treatmentFeeDeclaredAt,
        current.treatmentFeeDeclaredAt,
      );
      if (
        sameDeclaration &&
        !locked.treatmentFeePaidAt &&
        locked.treatmentFeePaymentStatus === PaymentRecordStatus.rejected
      ) {
        return null;
      }
      if (!isAwaitingFee(locked) || !sameDeclaration) {
        throw transferAlreadyProcessed(locked.treatmentFeePaymentStatus);
      }
      const updated = await tx.dentalOrder.update({
        where: { id },
        data: {
          treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
          treatmentFeeRejectedAt: new Date(),
          treatmentFeeRejectedById: caller.userId,
          treatmentFeeRejectedByName: actorName,
          treatmentFeeRejectionReason: reason,
        },
        include: orderInclude,
      });
      await writeOrderAudit(tx, id, caller, {
        action: ORDER_AUDIT_ACTION.TREATMENT_FEE_REJECTED,
        actorName,
        changes: {
          treatmentFeePaymentStatus: {
            from: PaymentRecordStatus.awaiting_confirmation,
            to: PaymentRecordStatus.rejected,
          },
        },
        metadata: {
          ...declaredFeeAuditMetadata(current, {
            declaredAt: current.treatmentFeeDeclaredAt,
            reason,
          }),
        },
      });
      return updated;
    });
    if (!outcome) return this.currentDto(id, caller);
    this.logger.log(
      `Treatment fee bank-transfer REFUSED for order ${id} by admin ${caller.userId}`,
    );
    const declaredAt = outcome.treatmentFeeDeclaredAt;
    if (declaredAt) {
      this.emit(NotificationEvents.TreatmentFeeRejected, {
        ...this.feeEventPayload(
          outcome,
          outcome.treatmentFeePaymentMethod ?? PaymentMethod.bank_transfer,
        ),
        declaredAt: declaredAt.toISOString(),
        rejectionReason: reason,
        rejectedById: caller.userId,
      } satisfies TreatmentFeeRejectedEvent);
    }
    return mapOrderToDto(outcome, caller);
  }

  /**
   * An admin opened the fee receipt. The FIRST opening of a declaration
   * still awaiting stamps treatmentFeeReviewOpenedAt ("À vérifier") with
   * the treatment_fee_review_opened audit row, under the order lock and
   * guarded on that very declaration; later openings, and openings of a
   * processed one, stamp nothing. Every call emits TransferReviewOpened so
   * THIS admin's subject rows turn read. An order without a declaration
   * is a 404.
   */
  async markTreatmentFeeReviewOpened(
    id: string,
    caller: Caller,
  ): Promise<TreatmentFeeReviewOpenedDto> {
    if (!isAdmin(caller)) {
      throw new ForbiddenException('Admin-only action.');
    }
    const order = await this.prisma.dentalOrder.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        ...LOCKED_FEE_SELECT,
      },
    });
    const declaredAt = order?.treatmentFeeDeclaredAt;
    if (!order || !declaredAt) {
      throw new NotFoundException('No treatment-fee transfer on this order.');
    }
    let reviewOpenedAt = order.treatmentFeeReviewOpenedAt;
    let firstOpen = false;
    if (isAwaitingFee(order) && !order.treatmentFeeReviewOpenedAt) {
      const actorName = await lookupActorName(this.prisma, caller.userId);
      const stamped = await this.prisma.$transaction(async (tx) => {
        await this.lockOrderRow(tx, id);
        const now = new Date();
        const { count } = await tx.dentalOrder.updateMany({
          where: {
            id,
            treatmentFeePaidAt: null,
            treatmentFeePaymentStatus:
              PaymentRecordStatus.awaiting_confirmation,
            treatmentFeeDeclaredAt: declaredAt,
            treatmentFeeReviewOpenedAt: null,
          },
          data: { treatmentFeeReviewOpenedAt: now },
        });
        if (count > 0) {
          await writeOrderAudit(tx, id, caller, {
            action: ORDER_AUDIT_ACTION.TREATMENT_FEE_REVIEW_OPENED,
            actorName,
            metadata: { declaredAt: declaredAt.toISOString() },
          });
          return { first: true, at: now };
        }
        const after = await tx.dentalOrder.findUnique({
          where: { id },
          select: { treatmentFeeReviewOpenedAt: true },
        });
        return { first: false, at: after?.treatmentFeeReviewOpenedAt ?? null };
      });
      firstOpen = stamped.first;
      reviewOpenedAt = stamped.at;
    }
    const subjectKey = treatmentFeeSubjectKey(id, declaredAt);
    this.emit(NotificationEvents.TransferReviewOpened, {
      kind: 'treatment_fee',
      subjectKey,
      orderId: id,
      paymentId: null,
      adminId: caller.userId,
      firstOpen,
      // A declaration processed before anyone opened it has no stamp: the
      // instant of this opening, for the listener's information only.
      reviewOpenedAt: (reviewOpenedAt ?? new Date()).toISOString(),
    } satisfies TransferReviewOpenedEvent);
    return { orderId: id, subjectKey, reviewOpenedAt, firstOpen };
  }

  /**
   * The fee receipt, for the authenticated stream (GET
   * orders/:id/treatment-fee/proof): the owning dentist and admins only.
   * A designer, a technician, another dentist, an order without a receipt
   * or a file missing on disk all answer the same 404 PROOF_NOT_FOUND.
   */
  async readTreatmentFeeProof(
    id: string,
    caller: Caller,
  ): Promise<{ receipt: OpenedReceipt; downloadName: string }> {
    if (!isAdmin(caller) && caller.role !== UserRole.dentist) {
      throw proofNotFound();
    }
    const order = await this.prisma.dentalOrder.findFirst({
      where: { id, deletedAt: null },
      select: {
        doctorId: true,
        orderCode: true,
        treatmentFeeProofPath: true,
      },
    });
    if (
      !order?.treatmentFeeProofPath ||
      !canReadReceipt(caller, order.doctorId)
    ) {
      throw proofNotFound();
    }
    const receipt = await openReceipt(order.treatmentFeeProofPath);
    if (!receipt) throw proofNotFound();
    return {
      receipt,
      downloadName: `recu-frais-${order.orderCode}`,
    };
  }

  /**
   * GET orders/:id/treatment-fee/due: what the order owes on the fee rails,
   * the single source of « what to pay » for every screen (C2, D15).
   * Read-only, no lock. The owning dentist and admins; any other caller,
   * or an order the caller cannot read, 404. An initial case reads its
   * treatment fee (+ CBCT), a supplemental child its charge. See
   * orderChargeView for the status precedence and the figures.
   */
  async getDue(id: string, caller: Caller): Promise<OrderChargeViewDto> {
    if (!isAdmin(caller) && caller.role !== UserRole.dentist) {
      throw new NotFoundException('Order not found');
    }
    const order = await this.orders.findAccessibleOrder(id, caller);
    const settings = await readTreatmentFeeSettings(this.prisma);
    return orderChargeView(order, settings);
  }

  // ── Internals ──────────────────────────────────────────────────────

  /**
   * Write a payment received in person (cash / cheque) under the order's
   * row lock (the lock the ClicToPay attempt and its settlement take), so
   * the paid check and the "one payment at a time" checks hold until the
   * write commits: no card attempt in flight, and no bank transfer still
   * awaiting the admin (409 PAYMENT_ATTEMPT_IN_PROGRESS: confirm or refuse
   * it first, as for an installment). `build` prices the payment from the
   * fee as it stands under that lock. A settled child moves on to
   * fabrication in the same write (+ its status_changed row). Returns null
   * when the fee got paid meanwhile: nothing is written.
   */
  private async writeFeeUnderLock(
    id: string,
    caller: Caller,
    build: (
      locked: LockedFee,
      tx: Tx,
    ) => Promise<{ live: LiveCharge; write: FeeWrite }>,
  ): Promise<{ order: OrderWithRelations; live: LiveCharge } | null> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await lockFee(tx, id);
      if (locked.treatmentFeePaidAt) return null;
      if (isAwaitingFee(locked)) {
        throw new ConflictException(
          TRANSFER_IN_FLIGHT_MESSAGE,
          PAYMENT_ATTEMPT_IN_PROGRESS,
        );
      }
      await assertNoCardFeeInFlight(tx, id);
      const { live, write } = await build(locked, tx);
      const statusPatch = chargeSettledStatusPatch(locked);
      const updated = await tx.dentalOrder.update({
        where: { id },
        data: { ...write.data, ...statusPatch },
        include: orderInclude,
      });
      const entry = await this.orderAudit.entry(
        caller,
        ORDER_AUDIT_ACTION.TREATMENT_FEE_PAID,
        null,
        write.metadata,
      );
      await tx.orderAuditLog.create({
        data: { orderId: id, ...entry },
      });
      await writeChargeStatusAudit(
        tx,
        id,
        caller,
        entry.actorName,
        locked.status,
        statusPatch,
      );
      return { order: updated, live };
    });
  }

  /** The order row lock every fee transition takes. */
  private async lockOrderRow(tx: Tx, id: string): Promise<void> {
    await tx.$queryRaw`SELECT id FROM "DentalOrder" WHERE id = ${id} FOR UPDATE`;
  }

  /**
   * The amounts a declaration (or an admin record) writes, read under the
   * order lock (D3):
   *   KEPT  - a declaration awaiting the admin (receipt replacement,
   *           declaration without receipt, record over it), or a refused
   *           one recorded with amountSource 'refused_declaration': its
   *           amounts and TVA snapshot stay as they are (no amount column
   *           is written), `applyWithholding` is ignored, `expectedCash`
   *           checked against the STORED cash (409 PAYMENT_CHARGE_CHANGED:
   *           the fee changed state under the client, e.g. declared
   *           meanwhile while the client showed the live cash), the guard
   *           runs at the 'settle' level;
   *   LIVE  - priced now (resolveOrderCharge), the guard at the 'pay'
   *           level, `expectedCash` checked against the cash (409
   *           PAYMENT_CHARGE_CHANGED), the amounts written with the
   *           snapshot.
   */
  private async declaredAmounts(
    tx: Tx,
    locked: LockedFee,
    args: {
      applyWithholding: boolean | undefined;
      expectedCash: number | undefined;
      method: PaymentMethod;
      amountSource?: FeeAmountSource;
    },
  ): Promise<FeeWrite> {
    const kept = keptDeclaration(locked, args.amountSource);
    assertOrderChargeApplies(locked, kept ? 'settle' : 'pay');
    if (kept) {
      assertExpectedKeptCash(args.expectedCash, locked.treatmentFeeAmount);
      return {
        data: {},
        metadata: {
          ...declaredFeeAuditMetadata({
            ...locked,
            treatmentFeePaymentMethod: args.method,
          }),
          keptDeclaredAmounts: true,
        },
      };
    }
    const live = await this.resolveOrderCharge(
      tx,
      locked,
      args.applyWithholding,
    );
    assertExpectedCash(args.expectedCash, live.charge);
    return {
      data: { ...feeAmounts(live.charge), ...chargeSnapshot(live.due) },
      metadata: feeAuditMetadata(args.method, live),
    };
  }

  /**
   * An Idempotency-Key already used on ANOTHER order of this doctor is a
   * 409 (the client reused a key across fees). Scoped by doctor, so the
   * read rides the doctor index.
   */
  private async assertDeclarationKeyFree(
    doctorId: string,
    orderId: string,
    key: string,
  ): Promise<void> {
    const other = await this.prisma.dentalOrder.findFirst({
      where: {
        doctorId,
        id: { not: orderId },
        treatmentFeeDeclarationKey: key,
      },
      select: { id: true },
    });
    if (other) throw idempotencyKeyReused();
  }

  /**
   * After a new declaration committed: the superseded one's subject
   * resolves first (TreatmentFeeSuperseded, with the OLD subject), then the
   * admins hear of the new one (TreatmentFeeDeclared, with its
   * declaredAt).
   */
  private announceDeclaration(
    outcome: {
      order: OrderWithRelations;
      declaredAt: Date;
      previous: Date | null;
    },
    caller: Caller,
  ): void {
    const { order, declaredAt, previous } = outcome;
    const subjectKey = treatmentFeeSubjectKey(order.id, declaredAt);
    if (previous && previous.getTime() !== declaredAt.getTime()) {
      this.emit(NotificationEvents.TreatmentFeeSuperseded, {
        kind: 'treatment_fee',
        subjectKey: treatmentFeeSubjectKey(order.id, previous),
        reason: 'superseded',
        orderId: order.id,
        orderCode: order.orderCode,
        doctorId: order.doctorId,
        actorId: caller.userId,
        replacedBySubjectKey: subjectKey,
      } satisfies TransferClosedEvent);
    }
    this.emitTreatmentFeeEvent(
      NotificationEvents.TreatmentFeeDeclared,
      order,
      PaymentMethod.bank_transfer,
    );
  }

  /** The order as it stands now (after a concurrent settlement won). */
  private async currentDto(
    id: string,
    caller: Caller,
  ): Promise<OrderResponseView> {
    return mapOrderToDto(
      await this.orders.findAccessibleOrder(id, caller),
      caller,
    );
  }

  /**
   * The welcome gift waived this order's whole treatment-fee
   * charge: there is nothing to pay, declare or prove. Refused before any
   * amount is computed so no payment state can ever land on a gift order.
   */
  private ensureNotWelcomeGift(order: {
    welcomeGiftAppliedAt: Date | null;
  }): void {
    if (order.welcomeGiftAppliedAt) {
      throw new BadRequestException(
        "Nothing to pay: this case's fees are covered by the welcome gift.",
        'WELCOME_GIFT_NOTHING_DUE',
      );
    }
  }

  /**
   * SECURITY (audit M-4): the charge is computed SERVER-SIDE, never taken
   * from the client, from the settings read through `db` (the transaction,
   * under the order lock: D3). An initial case owes the configured
   * `defaultTreatmentFee` plus its server-snapshotted CBCT supplement
   * (`cbctFeeAmount`, set server-side at order creation), both HT, each
   * with the company TVA added on top; a supplemental child owes the HT
   * price an admin set on its request (orderChargeDue). This is the exact
   * figure the treatment-plan gate checks, so a doctor can no longer pay 0
   * (or any client value) to unlock treatment planning. A child without a
   * price is 409 SUPPLEMENTAL_CHARGE_NOT_SET (the 'pay' guard refuses it
   * first).
   *
   * The company's current droit de timbre is added on top of that due,
   * and the retenue à la source, when asked for, is computed on the due
   * (stamp excluded) at the company's current rate, only where the rule
   * lets it apply (DECISIONS §4, assertWithholdingAllowed):
   *   • 400 WITHHOLDING_DISABLED when the retenue is switched off
   *     (withholdingEnabled false) or its rate is 0;
   *   • 400 WITHHOLDING_BELOW_THRESHOLD when the due is below the
   *     threshold in force (base ≥ threshold, compared in Decimal; the
   *     error body carries `withholdingThreshold`).
   * The threshold is snapshotted with the charge. Decimal end to end, the
   * very charge of the card path (paymentCharge):
   *   300 + 50 CBCT HT @ 19 % -> due 357 + 59.5 = 416.500 TTC;
   *   stamp 1, retenue 1 %  ->  417.500 - 4.165 = 413.335 cash
   */
  private async resolveOrderCharge(
    db: Pick<Tx, 'companyBillingSettings'>,
    locked: LockedFee,
    applyWithholding: boolean | undefined,
  ): Promise<LiveCharge> {
    // The one read of the fee's settings, shared with the card checkout
    // (fee, rate, stamp, retenue and its threshold snapshot).
    const settings = await readTreatmentFeeSettings(db);
    const due = orderChargeDue(locked, settings);
    if (!due) {
      throw new ConflictException(
        'The amount of this supplemental request is not set yet.',
        SUPPLEMENTAL_CHARGE_ERROR.NOT_SET,
      );
    }
    return {
      due,
      charge: resolvePaymentCharge(applyWithholding, due.due, settings),
    };
  }

  /**
   * Tight Prisma projection used by both treatment-fee list endpoints.
   * Pulls only the fields the admin queue UI actually renders — order
   * code, doctor + patient names for the row header, the treatment-fee
   * fields, the declaration's review and refusal, and the timestamps the
   * table sorts on.
   */
  private readonly treatmentFeeSelect = {
    id: true,
    orderCode: true,
    treatmentFeeAmount: true,
    treatmentFeeWithholdingRate: true,
    treatmentFeeWithholdingAmount: true,
    treatmentFeeStampAmount: true,
    treatmentFeePaymentMethod: true,
    treatmentFeePaymentStatus: true,
    treatmentFeePaidAt: true,
    treatmentFeeProofPath: true,
    treatmentFeeInvoiceNumber: true,
    treatmentFeeDeclaredAt: true,
    treatmentFeeReviewOpenedAt: true,
    treatmentFeeRejectedAt: true,
    treatmentFeeRejectionReason: true,
    treatmentFeeTvaRate: true,
    treatmentFeeHt: true,
    treatmentFeeCbctHt: true,
    orderType: true,
    parentOrder: { select: { orderCode: true } },
    submittedAt: true,
    updatedAt: true,
    doctor: { select: { id: true, fullName: true, email: true } },
    patient: { select: { id: true, fullName: true } },
  } satisfies Prisma.DentalOrderSelect;

  /** Decimal → Number at the DTO boundary; matches the rest of the API. */
  private mapTreatmentFeeRow(row: {
    id: string;
    orderCode: string;
    treatmentFeeAmount: Prisma.Decimal | null;
    treatmentFeeWithholdingRate?: Prisma.Decimal | null;
    treatmentFeeWithholdingAmount?: Prisma.Decimal | null;
    treatmentFeeStampAmount?: Prisma.Decimal | null;
    treatmentFeePaymentMethod: PaymentMethod | null;
    treatmentFeePaymentStatus: PaymentRecordStatus | null;
    treatmentFeePaidAt: Date | null;
    treatmentFeeProofPath: string | null;
    treatmentFeeInvoiceNumber: string | null;
    treatmentFeeDeclaredAt?: Date | null;
    treatmentFeeReviewOpenedAt?: Date | null;
    treatmentFeeRejectedAt?: Date | null;
    treatmentFeeRejectionReason?: string | null;
    treatmentFeeTvaRate?: Prisma.Decimal | null;
    treatmentFeeHt?: Prisma.Decimal | null;
    treatmentFeeCbctHt?: Prisma.Decimal | null;
    orderType?: OrderType;
    parentOrder?: { orderCode: string } | null;
    submittedAt: Date | null;
    updatedAt: Date;
    doctor?: { id: string; fullName: string; email: string } | null;
    patient?: { id: string; fullName: string } | null;
  }): TreatmentFeeRowDto {
    const withheld = row.treatmentFeeWithholdingAmount;
    const refusal = currentFeeRefusal({
      treatmentFeePaidAt: row.treatmentFeePaidAt,
      treatmentFeePaymentStatus: row.treatmentFeePaymentStatus,
      treatmentFeeRejectedAt: row.treatmentFeeRejectedAt ?? null,
      treatmentFeeRejectionReason: row.treatmentFeeRejectionReason ?? null,
    });
    return {
      orderId: row.id,
      orderCode: row.orderCode,
      // Cash collected; the fee due is amount + withholdingAmount -
      // stampAmount.
      amount:
        row.treatmentFeeAmount !== null ? Number(row.treatmentFeeAmount) : null,
      withholdingRate:
        row.treatmentFeeWithholdingRate !== null &&
        row.treatmentFeeWithholdingRate !== undefined &&
        withheld?.gt(0)
          ? Number(row.treatmentFeeWithholdingRate)
          : null,
      withholdingAmount: withheld?.gt(0) ? Number(withheld) : 0,
      // 0 on fees paid before the stamp was added (null column).
      stampAmount: toAmount(row.treatmentFeeStampAmount),
      method: row.treatmentFeePaymentMethod,
      status: row.treatmentFeePaymentStatus,
      paidAt: row.treatmentFeePaidAt,
      proofPath: row.treatmentFeeProofPath,
      hasProof: Boolean(row.treatmentFeeProofPath),
      state: treatmentFeeTransferState({
        treatmentFeePaidAt: row.treatmentFeePaidAt,
        treatmentFeePaymentStatus: row.treatmentFeePaymentStatus,
        treatmentFeeReviewOpenedAt: row.treatmentFeeReviewOpenedAt,
      }),
      declaredAt: row.treatmentFeeDeclaredAt ?? null,
      reviewOpenedAt: row.treatmentFeeReviewOpenedAt ?? null,
      rejectedAt: refusal.rejectedAt,
      rejectionReason: refusal.rejectionReason,
      submittedAt: row.submittedAt,
      updatedAt: row.updatedAt,
      invoiceNumber: row.treatmentFeeInvoiceNumber,
      doctor: row.doctor ?? null,
      patient: row.patient ?? null,
      // A supplemental child's charge rides the same rails (C8).
      orderType: row.orderType ?? OrderType.initial,
      parentOrderCode: row.parentOrder?.orderCode ?? null,
      // The TVA snapshot (null = legacy TTC figures).
      ...snapshotRowFields(row),
    };
  }

  /**
   * The TreatmentFeeEvent of an order as written: the cash, the retenue
   * kept back and the stamp charged on top, and the declaration's instant
   * for a bank transfer (the subject of its notifications).
   */
  private feeEventPayload(
    order: OrderWithRelations,
    method: PaymentMethod,
  ): TreatmentFeeEvent {
    return {
      orderId: order.id,
      orderCode: order.orderCode,
      doctorId: order.doctorId,
      doctorName: order.doctor?.fullName ?? null,
      patientName: order.patient?.fullName ?? null,
      amount: dec(order.treatmentFeeAmount).toString(),
      withholdingAmount: dec(order.treatmentFeeWithholdingAmount).toString(),
      stampAmount: dec(order.treatmentFeeStampAmount).toString(),
      currency: 'TND',
      method,
      declaredAt:
        method === PaymentMethod.bank_transfer && order.treatmentFeeDeclaredAt
          ? order.treatmentFeeDeclaredAt.toISOString()
          : null,
      // A child's charge is named by its kind in the bells (BE-SUPP).
      orderType: order.orderType,
      parentOrderId: order.parentOrderId ?? null,
      parentOrderCode: order.parentOrder?.orderCode ?? null,
    };
  }

  /**
   * Compose + emit a TreatmentFeeEvent. Centralised here so the payload
   * shape stays in lockstep with the event interface, and a failing
   * emission never bubbles up to the caller (the business write is
   * already committed). Currency falls back to 'TND' (the fee has no
   * currency column; it inherits the global default).
   */
  private emitTreatmentFeeEvent(
    eventName: (typeof NotificationEvents)[
      'TreatmentFeeDeclared' | 'TreatmentFeePaid' | 'TreatmentFeeConfirmed'],
    order: OrderWithRelations,
    method: PaymentMethod,
  ): void {
    this.emit(eventName, this.feeEventPayload(order, method));
  }

  /** Post-commit emission: a listener failure is logged, never thrown. */
  private emit(eventName: NotificationEventName, payload: object): void {
    try {
      this.events.emit(eventName, payload);
    } catch (err) {
      this.logger.warn(
        `Failed to emit ${eventName}: ${(err as Error).message}`,
      );
    }
  }

  private async ensureBankTransferIsConfigured(): Promise<void> {
    const settings = await this.prisma.companyBillingSettings.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: 'desc' },
      select: { bankDetails: true },
    });
    const details = (settings?.bankDetails ?? null) as BankDetailsSnapshot;
    if (hasUsableBankTransferDetails(details)) return;
    throw new BadRequestException(
      'Bank transfer is not available until company bank details are configured.',
    );
  }
}

/**
 * A receipt sent (a declaration, or the replacement of one) on a fee that
 * is already paid: typically an admin confirmed the very transfer being
 * replaced. 409 TRANSFER_ALREADY_PROCESSED, so the client says « déjà
 * traité » and refetches instead of offering a retry that fails the same
 * way.
 */
function feeAlreadyPaid(): ConflictException {
  return new ConflictException(
    'Les honoraires de traitement sont déjà payés : ce virement a déjà été traité.',
    TRANSFER_ERROR.TRANSFER_ALREADY_PROCESSED,
    { status: PaymentRecordStatus.success },
  );
}

/**
 * The order columns a treatment-fee payment writes: the cash collected,
 * the retenue beside it (rate and amount null when not applied, so a
 * re-declaration without it clears an earlier one) and the stamp charged
 * on top (always written, so a re-declaration carries the current one).
 */
function feeAmounts(fee: PaymentCharge) {
  return {
    treatmentFeeAmount: fee.cash,
    treatmentFeeWithholdingRate: fee.withholdingRate,
    treatmentFeeWithholdingAmount: fee.withholdingRate ? fee.withholding : null,
    treatmentFeeStampAmount: fee.stamp,
    // The retenue threshold in force (snapshot; the rule itself is P-D1).
    treatmentFeeWithholdingThreshold: fee.withholdingThreshold,
  };
}

/**
 * The order audit trail of a live charge: the fee due, the stamp added on
 * top, the retenue when applied, the cash whenever it differs from the
 * due, and the TVA snapshot written with it (rate, HT, CBCT HT; C10).
 */
function feeAuditMetadata(
  method: PaymentMethod,
  live: LiveCharge,
): Record<string, unknown> {
  const fee = live.charge;
  return {
    method,
    amount: toAmount(fee.due),
    ...(fee.stamp.gt(0) ? { stampAmount: toAmount(fee.stamp) } : {}),
    ...(fee.withholdingRate
      ? {
          withholdingRate: toRate(fee.withholdingRate),
          withholdingAmount: toAmount(fee.withholding),
        }
      : {}),
    ...(fee.cash.equals(fee.due) ? {} : { cashAmount: toAmount(fee.cash) }),
    ...feeSnapshotAuditMetadata(chargeSnapshot(live.due)),
  };
}

/**
 * 409 TRANSFER_ALREADY_PROCESSED: an admin record asked for the refused
 * declaration's figures (amountSource 'refused_declaration') on a fee
 * that does not stand refused (declared again, withdrawn, or paid).
 */
function notRefused(status: PaymentRecordStatus | null): ConflictException {
  return new ConflictException(
    "Ce virement n'est plus refusé : rechargez la page pour voir son état.",
    TRANSFER_ERROR.TRANSFER_ALREADY_PROCESSED,
    { status },
  );
}

/**
 * The status_changed row of a settlement that moved a supplemental child
 * on to fabrication (chargeSettledStatusPatch): changes.status and
 * metadata.reason CHARGE_PAID_REASON (C10). Nothing when the patch is
 * empty.
 */
async function writeChargeStatusAudit(
  tx: Tx,
  orderId: string,
  actor: Caller | null,
  actorName: string | null | undefined,
  from: OrderStatus,
  patch: { status?: OrderStatus },
): Promise<void> {
  if (!patch.status || patch.status === from) return;
  await writeOrderAudit(tx, orderId, actor, {
    action: STATUS_CHANGED_ACTION,
    actorName,
    changes: { status: { from, to: patch.status } },
    metadata: { reason: CHARGE_PAID_REASON },
  });
}

/** The TVA snapshot of a fee row as 3-decimal numbers (C8); null = legacy. */
function snapshotRowFields(row: {
  treatmentFeeTvaRate?: Prisma.Decimal | null;
  treatmentFeeHt?: Prisma.Decimal | null;
  treatmentFeeCbctHt?: Prisma.Decimal | null;
}): { tvaRate: number | null; ht: number | null; cbctHt: number | null } {
  if (!hasChargeSnapshot(row)) {
    return { tvaRate: null, ht: null, cbctHt: null };
  }
  return {
    tvaRate: snapshotRate(row.treatmentFeeTvaRate),
    ht: toAmount(row.treatmentFeeHt),
    cbctHt:
      row.treatmentFeeCbctHt === null || row.treatmentFeeCbctHt === undefined
        ? null
        : toAmount(row.treatmentFeeCbctHt),
  };
}

// ── GET orders/:id/treatment-fee/due ─────────────────────────────────

/** The settings the charge view reads (readTreatmentFeeSettings). */
export type ChargeViewSettings = Awaited<
  ReturnType<typeof readTreatmentFeeSettings>
>;

/** The order facts the charge view reads (an OrderWithRelations fits). */
export interface ChargeViewOrder {
  id: string;
  orderType: OrderType;
  status: OrderStatus;
  cbctFeeAmount: Prisma.Decimal | null;
  welcomeGiftAppliedAt: Date | null;
  welcomeGiftTreatmentFee: Prisma.Decimal | null;
  welcomeGiftCbctFee: Prisma.Decimal | null;
  welcomeGiftCurrency: string | null;
  treatmentFeePaidAt: Date | null;
  treatmentFeePaymentStatus: PaymentRecordStatus | null;
  treatmentFeePaymentMethod: PaymentMethod | null;
  treatmentFeeAmount: Prisma.Decimal | null;
  treatmentFeeWithholdingRate: Prisma.Decimal | null;
  treatmentFeeWithholdingAmount: Prisma.Decimal | null;
  treatmentFeeStampAmount: Prisma.Decimal | null;
  treatmentFeeDeclaredAt: Date | null;
  treatmentFeeRejectedAt: Date | null;
  treatmentFeeRejectionReason: string | null;
  treatmentFeeTvaRate: Prisma.Decimal | null;
  treatmentFeeHt: Prisma.Decimal | null;
  treatmentFeeCbctHt: Prisma.Decimal | null;
  supplementalRequest?: {
    reviewStatus: SupplementalReviewStatus;
    coverageStatus: SupplementalCoverageStatus;
    chargeHt: Prisma.Decimal | null;
    chargeNote?: string | null;
  } | null;
  quotation?: { status: QuotationStatus; deletedAt: Date | null } | null;
}

/**
 * The charge view of an order (C2). Status precedence, first match:
 *   1. waived        the welcome gift (TTC: basis 'ttc', due = the waiver);
 *   2. paid          the stored settlement (+ its snapshot split);
 *   3. awaiting      the stored declaration (+ its snapshot split);
 *   4. none          a child that carries no charge, an abandoned unpaid
 *                    child, a draft, an initial case with nothing due;
 *   5. quoted        a child with a live quote (paid through it);
 *   6. needs_amount  a child without a price;
 *   7. refused       live figures, the refused declaration in `declared`;
 *   8. payable       live figures.
 * `cash` (payable / refused) gives the two figures the client sends back
 * as `expectedCash`, so it never mirrors the retenue rule itself.
 */
export function orderChargeView(
  order: ChargeViewOrder,
  settings: ChargeViewSettings,
): OrderChargeViewDto {
  const child = order.orderType !== OrderType.initial;
  const request = order.supplementalRequest ?? null;
  const base: OrderChargeViewDto = {
    orderId: order.id,
    orderType: order.orderType,
    kind: orderChargeKind(order.orderType),
    status: 'none',
    basis: null,
    currency: settings.defaultCurrency ?? 'TND',
    tvaRate: null,
    lines: [],
    ht: null,
    tva: null,
    due: null,
    stamp: null,
    cash: null,
    stored: null,
    declared: null,
    chargeNote: child ? (request?.chargeNote ?? null) : null,
  };

  if (order.welcomeGiftAppliedAt) {
    return {
      ...base,
      status: 'waived',
      basis: 'ttc',
      currency: order.welcomeGiftCurrency || base.currency,
      due: toAmount(
        dec(order.welcomeGiftTreatmentFee).plus(dec(order.welcomeGiftCbctFee)),
      ),
    };
  }

  const facts = feeFacts(order);
  if (facts.paid || facts.awaiting) {
    const snapshot = orderChargeFromSnapshot(order);
    return {
      ...base,
      status: facts.paid ? 'paid' : 'awaiting',
      basis: snapshot ? 'ht' : 'ttc',
      tvaRate: snapshot ? snapshot.tvaRate : null,
      lines: snapshot ? snapshot.lines.map(chargeLineJson) : [],
      ht: snapshot ? toAmount(snapshot.ht) : null,
      tva: snapshot ? toAmount(snapshot.tva) : null,
      due: toAmount(treatmentFeeSettled(order)),
      stamp: toAmount(order.treatmentFeeStampAmount),
      stored: {
        cash: toAmount(order.treatmentFeeAmount),
        withholding: toAmount(order.treatmentFeeWithholdingAmount),
        stamp: toAmount(order.treatmentFeeStampAmount),
        settled: toAmount(treatmentFeeSettled(order)),
        applyWithholding: appliesWithholding({
          withholdingRate: order.treatmentFeeWithholdingRate,
          withholdingAmount: order.treatmentFeeWithholdingAmount,
        }),
        method: order.treatmentFeePaymentMethod ?? null,
        paidAt: order.treatmentFeePaidAt ?? null,
        declaredAt: order.treatmentFeeDeclaredAt ?? null,
      },
    };
  }

  if (order.status === OrderStatus.draft) return base;
  if (child) {
    if (!chargeApplies(order.orderType, request)) return base;
    if (isAbandonedStatus(order.status)) return base;
    const liveRate = snapshotRate(settings.defaultTvaRate);
    if (hasLiveQuote(order.quotation ?? null)) {
      return { ...base, status: 'quoted', tvaRate: liveRate };
    }
    if (request?.chargeHt === null || request?.chargeHt === undefined) {
      return { ...base, status: 'needs_amount', tvaRate: liveRate };
    }
  }

  const live = orderChargeDue(order, settings);
  if (!live || !live.due.gt(0)) return base;
  const refused = facts.refused;
  return {
    ...base,
    status: refused ? 'refused' : 'payable',
    basis: 'ht',
    tvaRate: live.tvaRate,
    lines: live.lines.map(chargeLineJson),
    ht: toAmount(live.ht),
    tva: toAmount(live.tva),
    due: toAmount(live.due),
    stamp: toAmount(expectedCharge(false, live.due, settings).stamp),
    cash: liveCash(live, settings),
    declared: refused
      ? {
          cash: toAmount(order.treatmentFeeAmount),
          stamp: toAmount(order.treatmentFeeStampAmount),
          withholding: toAmount(order.treatmentFeeWithholdingAmount),
          settled: toAmount(treatmentFeeSettled(order)),
          basis: hasChargeSnapshot(order) ? 'ht' : 'ttc',
          declaredAt: order.treatmentFeeDeclaredAt ?? null,
          rejectionReason: order.treatmentFeeRejectionReason ?? null,
        }
      : null,
  };
}

/**
 * The two cash figures of a live charge: without the retenue (due + stamp)
 * and with it (due + stamp - retenue), the latter null when the rule does
 * not let the retenue apply (switched off, rate 0, below the threshold).
 */
function liveCash(
  live: OrderChargeDue,
  settings: ChargeViewSettings,
): OrderChargeCashDto {
  const allowed = isWithholdingAllowed(live.due, settings);
  const without = expectedCharge(false, live.due, settings);
  const withRetenue = allowed ? expectedCharge(true, live.due, settings) : null;
  return {
    withoutWithholding: toAmount(without.cash),
    withWithholding: withRetenue ? toAmount(withRetenue.cash) : null,
    withholdingRate: toRate(settings.withholdingRate) ?? 0,
    withholdingAmount: withRetenue ? toAmount(withRetenue.withholding) : null,
    withholdingAllowed: allowed,
    withholdingThreshold: toThreshold(settings.withholdingThreshold),
  };
}
