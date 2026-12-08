/**
 * Single source of truth for domain-event names + payload types.
 *
 * Every business service emits one of these via `EventEmitter2`; the
 * `NotificationsListener` is the only consumer that knows how to turn
 * them into Notification rows. Adding a new event:
 *
 *   1. Add the name + payload to `NotificationEvents`
 *   2. Add a `@OnEvent` handler in the listener
 *   3. Emit it from the relevant service with a fire-and-forget
 *      try/catch wrapper so a notification failure can never block
 *      the business operation
 *
 * Naming convention: `<aggregate>.<past-tense-verb>` — matches the
 * @nestjs/event-emitter "shell glob" pattern so we can listen with
 * wildcards later (`payment.*`).
 *
 * Exception on purpose: the lab delivery notices
 * (`production_delivered` / `production_delivery_cancelled`) skip this
 * bus. An in-process event dies with its process, and those must survive
 * a crash, wait out a grace delay and be retried: they go through the
 * ProductionNotice outbox (src/production/notifications), whose
 * dispatcher calls NotificationsService directly. The ADMINS' bell rows
 * about a technician's acts (production.actDeclared / actCancelled) DO
 * ride this bus: a row lost on a crash between the commit and the
 * listener is acceptable, the journal stays the source of truth and the
 * admins' grouped e-mail is a durable outbox of its own
 * (ProductionAdminDigest).
 */

import type {
  AccountActivityEventKind,
  BatchUnlockSource,
  OrderType,
  PaymentMethod,
  ProductionArch,
  ProductionEventType,
  SupplementalCoverageStatus,
  UserRole,
} from '@prisma/client';

export const NotificationEvents = {
  UserRegistered: 'user.registered',
  /**
   * A dentist finished onboarding (saved their clinic) and is now a
   * COMPLETE account awaiting admin approval. UserRegistered sends the
   * immediate admin email; this later event sharpens the in-app notification
   * once the profile is ready for review.
   */
  DentistOnboardingCompleted: 'dentist.onboardingCompleted',
  OrderCreated: 'order.created',
  OrderSubmitted: 'order.submitted',
  OrderStatusChanged: 'order.statusChanged',
  /** A doctor (or an admin) submitted a supplemental request — admins review it. */
  SupplementalOrderSubmitted: 'supplementalOrder.submitted',
  /** An admin approved or rejected a supplemental request — the doctor hears. */
  SupplementalOrderReviewed: 'supplementalOrder.reviewed',
  /**
   * An admin set or changed the HT price of an approved chargeable request
   * (PUT orders/supplemental-requests/:id/charge), after the commit. Doctor:
   * in-app supplemental_charge_set (no e-mail). Payload:
   * SupplementalChargeSetEvent.
   */
  SupplementalChargeSet: 'supplementalOrder.chargeSet',
  TreatmentPlanReady: 'treatmentPlan.ready',
  TreatmentPlanUpdated: 'treatmentPlan.updated',
  /** Doctor approved the treatment plan — fans out to the admin team. */
  TreatmentPlanApproved: 'treatmentPlan.approved',
  /** Doctor rejected the plan — fans out to the admin team. */
  TreatmentPlanRejected: 'treatmentPlan.rejected',
  QuotationSent: 'quotation.sent',
  QuotationCanceled: 'quotation.canceled',
  /** Admin pulled a sent quote back to draft for correction — doctor
   *  is notified so they don't act on the stale copy. The bell entry
   *  flips into a "revision coming" wait state until the admin
   *  re-sends. */
  QuotationRecalled: 'quotation.recalled',
  /** Doctor (or admin on their behalf) accepted / declined a sent quote.
   *  Drives the admin e-mail fan-out; emitted by QuotationService so the
   *  notification listener is the ONLY subscriber to business events. */
  QuotationApproved: 'quotation.approved',
  QuotationRejected: 'quotation.rejected',
  /**
   * The switch to HT prices re-priced a sent or approved quote (its total
   * changed): the switch-day SQL rows, belled once by the follow-up, and
   * the follow-up sweep's own re-pricings. Doctor: in-app
   * quotation_repriced (no e-mail). Payload: QuotationRepricedEvent.
   */
  QuotationRepriced: 'quotation.repriced',
  PaymentReceived: 'payment.received',
  PaymentDeclared: 'payment.declared',
  PaymentConfirmed: 'payment.confirmed',
  PaymentRejected: 'payment.rejected',
  CashPaymentRecorded: 'payment.cashRecorded',
  /**
   * The doctor (or an admin for him) withdrew a transfer declaration still
   * awaiting confirmation: status cancelled + cancelledAt/By, file kept.
   * Resolves the subject for every admin. Payload: TransferClosedEvent.
   */
  PaymentWithdrawn: 'payment.withdrawn',
  /**
   * A new declaration on the same installment replaced one still awaiting
   * confirmation (status cancelled + cancelledAt/By). Resolves the old
   * subject for every admin. Payload: TransferClosedEvent.
   */
  PaymentSuperseded: 'payment.superseded',
  /**
   * An admin opened a transfer receipt (pack installment or treatment fee).
   * Stamps the global reviewOpenedAt the FIRST time only and marks THAT
   * admin's own subject rows read. Payload: TransferReviewOpenedEvent.
   */
  TransferReviewOpened: 'transfer.reviewOpened',
  /**
   * Doctor uploaded a bank-transfer receipt for the treatment fee.
   * Fans out to admins so they can review the proof and confirm the
   * wire once funds land.
   */
  TreatmentFeeDeclared: 'treatmentFee.declared',
  /**
   * Treatment fee paid instantly — doctor paid by card OR an admin
   * recorded cash. Fans out to admins as an audit ping.
   */
  TreatmentFeePaid: 'treatmentFee.paid',
  /**
   * A card payment settled at the gateway for a fee or an installment that
   * another payment had already paid (an attempt expired locally, then
   * paid late on the still-open hosted page): the money is taken, nothing
   * is settled twice, the Payment row carries providerErrorCode
   * DUPLICATE_CHARGE. Admins: in-app system_message asking for a refund
   * (no e-mail). Payload: DuplicateChargeEvent.
   */
  DuplicateCharge: 'payment.duplicateCharge',
  /**
   * Admin confirmed a previously-declared bank transfer for the
   * treatment fee. Notifies the doctor that the treatment plan can
   * now be prepared.
   */
  TreatmentFeeConfirmed: 'treatmentFee.confirmed',
  /**
   * Admin refused the treatment-fee transfer with a reason (status
   * rejected + treatmentFeeRejectedAt/By/Reason). The doctor is notified
   * in-app with « Motif : … »; the subject is resolved for every admin.
   * Payload: TreatmentFeeRejectedEvent.
   */
  TreatmentFeeRejected: 'treatmentFee.rejected',
  /**
   * The doctor removed the treatment-fee receipt while it awaited
   * confirmation (DELETE orders/:id/treatment-fee/proof). Resolves the
   * subject for every admin. Payload: TransferClosedEvent.
   */
  TreatmentFeeWithdrawn: 'treatmentFee.withdrawn',
  /**
   * A new treatment-fee upload replaced a declaration still awaiting
   * confirmation (new treatmentFeeDeclaredAt, hence a new subject). The
   * OLD subject is resolved for every admin; TreatmentFeeDeclared follows
   * for the new one. Payload: TransferClosedEvent.
   */
  TreatmentFeeSuperseded: 'treatmentFee.superseded',
  BatchUnlocked: 'batch.unlocked',
  BatchDelivered: 'batch.delivered',
  /**
   * A TECHNICIAN declared a production act (one declaration = 1-2 rows),
   * emitted after the commit by ProductionEventsService. Admins: in-app
   * production_act_declared. Their e-mail is NOT this event: it is the
   * grouped ProductionAdminDigest outbox (durable, 10-minute window).
   * Admin-declared acts emit nothing. Payload: ProductionActEvent.
   */
  ProductionActDeclared: 'production.actDeclared',
  /**
   * A TECHNICIAN cancelled rows of one of her declarations (after commit).
   * Admins: in-app production_act_cancelled; no e-mail. An admin's cancel
   * emits nothing. Payload: ProductionActEvent (+ cancelledAt).
   */
  ProductionActCancelled: 'production.actCancelled',
  /**
   * The inactivity sweep warned a doctor (30 or 7 days before his account
   * turns dormant). E-mail + in-app account_inactivity_warning, FR/EN.
   * Payload: AccountActivityNoticeEvent (kind warning_30d | warning_7d).
   */
  AccountInactivityWarning: 'account.inactivityWarning',
  /**
   * The sweep turned a doctor dormant (User.inactiveSince set). Doctor:
   * e-mail + in-app account_deactivated; admins: in-app
   * doctor_deactivated_inactivity. Payload: AccountActivityNoticeEvent
   * (kind deactivated).
   */
  AccountDeactivated: 'account.deactivated',
  /**
   * An admin reactivated a dormant doctor with a reason. Doctor: e-mail +
   * in-app account_reactivated. Payload: AccountActivityNoticeEvent (kind
   * reactivated).
   */
  AccountReactivated: 'account.reactivated',
  /**
   * The draft-reminders sweep counted a reminder on a draft left untouched
   * (3 days, then 7 days; at most 2 per draft), after its guarded UPDATE
   * committed. Doctor: e-mail + in-app order_draft_reminder, FR/EN, with
   * the link that reopens the draft. Its own listener
   * (orders/draft-reminders). Payload: OrderDraftReminderEvent.
   */
  OrderDraftReminder: 'order.draftReminder',
  /**
   * A user's identity or clinic changed (UserService.update, the avatar
   * upload, the clinic profile writes). DentistProfileService drops its
   * cached profile; nothing is notified. Payload: UserProfileChangedEvent.
   */
  UserProfileChanged: 'user.profileChanged',
} as const;

export type NotificationEventName =
  (typeof NotificationEvents)[keyof typeof NotificationEvents];

// ─── Payload types ──────────────────────────────────────────────────

export interface UserRegisteredEvent {
  userId: string;
  fullName: string;
  email: string;
  role: UserRole;
}

export interface DentistOnboardingCompletedEvent {
  userId: string;
  fullName: string;
  email: string;
  role: UserRole;
  /** The clinic name they just saved — surfaced in the admin bell body. */
  clinicName?: string | null;
}

export interface OrderEvent {
  orderId: string;
  orderCode: string;
  doctorId: string;
  /** Snapshot of the doctor at event time — surfaced verbatim in
   *  admin-facing notifications so the bell row reads as
   *  "Dr. Foulen submitted order ORD-…" instead of a bare code. */
  doctorName?: string | null;
  /** Snapshot of the patient at event time — same idea. */
  patientName?: string | null;
}

export interface OrderStatusChangedEvent extends OrderEvent {
  previousStatus: string;
  nextStatus: string;
}

export interface SupplementalOrderEvent extends OrderEvent {
  /** The initial case the request belongs to. */
  parentOrderId: string;
  requestType: Exclude<OrderType, 'initial'>;
}

export interface SupplementalOrderReviewedEvent extends SupplementalOrderEvent {
  decision: 'approved' | 'rejected';
  coverageStatus: SupplementalCoverageStatus;
  /** The admin's reason (always set on a rejection). */
  reason: string | null;
  /**
   * Approved as chargeable: the price set (HT), its TTC at the live rate,
   * that rate and the currency, Decimal-as-string for the amounts. Absent
   * or null otherwise (and on legacy emitters).
   */
  chargeHt?: string | null;
  chargeTtc?: string | null;
  tvaRate?: number | null;
  currency?: string | null;
}

/**
 * SupplementalChargeSet: an admin set or changed the price of an approved
 * chargeable request. Amounts are Decimal-as-string; the TTC is at the
 * live rate (the doctor pays it with the stamp added, retenue aside).
 */
export interface SupplementalChargeSetEvent extends SupplementalOrderEvent {
  patientName?: string | null;
  chargeHt: string;
  chargeTtc: string;
  tvaRate: number;
  currency: string;
  /** The price before this change; null when it was not set. */
  previousChargeHt: string | null;
}

export interface TreatmentPlanEvent {
  treatmentPlanId: string;
  orderId: string;
  orderCode?: string | null;
  doctorId: string;
  doctorName?: string | null;
  /** Patient the plan is for — surfaced in every notification body
   *  so the doctor / admin can scan the bell list without opening
   *  each row ("Treatment plan for patient X is ready."). */
  patientName?: string | null;
  planName?: string | null;
}

export interface TreatmentPlanDecisionEvent extends TreatmentPlanEvent {
  decision: 'approved' | 'rejected';
  /** Doctor-supplied rejection reason (rejected only). */
  reason?: string | null;
}

export interface QuotationEvent {
  quotationId: string;
  orderId: string;
  orderCode?: string | null;
  doctorId: string;
  doctorName?: string | null;
  patientName?: string | null;
  /** Document language at event time — surfaces in the doctor's bell
   *  so they know whether the team sent FR/EN/AR before opening it. */
  language?: string | null;
  quotationNumber?: string | null;
}

export interface QuotationDecisionEvent extends QuotationEvent {
  decision: 'approved' | 'rejected';
  /** Doctor-supplied rejection reason (rejected only). */
  reason?: string | null;
}

/**
 * QuotationRepriced: a quote moved from its TTC-priced total to HT + TVA
 * at the switch. Totals are TTC, Decimal-as-string.
 */
export interface QuotationRepricedEvent {
  quotationId: string;
  quotationNumber: string | null;
  orderId: string;
  orderCode: string | null;
  doctorId: string;
  patientName: string | null;
  previousTotal: string;
  newTotal: string;
  currency: string;
  /** The TVA rate added on top (%). */
  tvaRate: number;
}

export interface PaymentEvent {
  paymentId: string;
  quotationId: string;
  orderId: string;
  orderCode?: string | null;
  doctorId: string;
  doctorName?: string | null;
  patientName?: string | null;
  /**
   * The cash charged or received (installment + stamp - retenue),
   * Decimal-as-string.
   */
  amount: string;
  /**
   * The retenue à la source the practitioner kept back ("0" when none),
   * Decimal-as-string, computed on the installment (stamp excluded).
   */
  withholdingAmount: string;
  /**
   * The droit de timbre charged on top with this payment ("0" on payments
   * made before 2026-11-20), Decimal-as-string.
   * amount + withholdingAmount - stampAmount = the installment paid.
   */
  stampAmount: string;
  currency: string;
  method: PaymentMethod;
  installmentNumber?: number;
  /**
   * PaymentRejected only: the admin's reason (trimmed, 3-500 characters).
   * The doctor's message appends « Motif : <reason> ». The subject of every
   * Payment event is installmentSubjectKey(paymentId).
   */
  rejectionReason?: string | null;
}

/**
 * DuplicateCharge: a card payment taken for a target already paid. No
 * subject key: it is not a desk item, only a bell for the admin to refund
 * the practitioner.
 */
export interface DuplicateChargeEvent {
  paymentId: string;
  orderId: string;
  orderCode?: string | null;
  doctorId: string;
  doctorName?: string | null;
  patientName?: string | null;
  /** The cash taken, Decimal-as-string. */
  amount: string;
  currency: string;
  purpose: 'installment' | 'treatment_fee';
  /** The installment number on an installment, else null. */
  installmentNumber: number | null;
  /**
   * treatment_fee only: the order's kind. A paid supplemental child is
   * charged on the fee rails too, and its bell names the charge by kind
   * (« Remplacement d'aligneurs — ORD-12-S1 »), never « les honoraires de
   * traitement ». Absent on an installment and on legacy emitters, read
   * as initial.
   */
  orderType?: OrderType;
  /** A child's initial case (id and code); null / absent on an initial. */
  parentOrderId?: string | null;
  parentOrderCode?: string | null;
}

/**
 * Treatment-fee lifecycle event. Lives at the ORDER level (not the
 * installment Payment level), so we intentionally don't share the
 * PaymentEvent shape — no quotationId, no installmentNumber. The amount
 * + method are the doctor's stated values, verified by the admin at
 * confirm time.
 */
export interface TreatmentFeeEvent {
  orderId: string;
  orderCode?: string | null;
  doctorId: string;
  doctorName?: string | null;
  patientName?: string | null;
  /**
   * The cash charged or received (fee due + stamp - retenue),
   * Decimal-as-string.
   */
  amount: string;
  /**
   * The retenue à la source the practitioner kept back ("0" when none),
   * computed on the fee due (stamp excluded). Absent on legacy emitters.
   */
  withholdingAmount?: string;
  /**
   * The droit de timbre charged on top ("0" when none, e.g. a fee paid
   * before 2026-11-20). amount + withholdingAmount - stampAmount = the fee
   * due. Absent on legacy emitters.
   */
  stampAmount?: string;
  currency: string;
  method: PaymentMethod;
  /** The settled ClicToPay attempt, for a fee paid by card. */
  paymentId?: string;
  /**
   * The declaration's identity, DentalOrder.treatmentFeeDeclaredAt as ISO
   * 8601: set on TreatmentFeeDeclared / Confirmed / Rejected of a bank
   * transfer (the subject is treatmentFeeSubjectKey(orderId, declaredAt)).
   * Null / absent for card and cash fees, which are never queued.
   */
  declaredAt?: string | null;
  /**
   * The order's kind: initial (the treatment fee) or a supplemental child
   * (its charge, paid on the same rails). Absent on legacy emitters, read
   * as initial.
   */
  orderType?: OrderType;
  /** A child's initial case (id and code); null / absent on an initial. */
  parentOrderId?: string | null;
  parentOrderCode?: string | null;
}

/** TreatmentFeeRejected: the refused declaration and the admin's reason. */
export interface TreatmentFeeRejectedEvent extends TreatmentFeeEvent {
  declaredAt: string;
  /** Trimmed, 3-500 characters; the doctor reads « Motif : <reason> ». */
  rejectionReason: string;
  rejectedById: string;
}

/** The two queues a bank-transfer declaration sits in. */
export type TransferKind = 'installment' | 'treatment_fee';

/**
 * PaymentWithdrawn / PaymentSuperseded / TreatmentFeeWithdrawn /
 * TreatmentFeeSuperseded: a declaration left the queue without being
 * processed. Carries the CLOSED declaration's subject explicitly (for a
 * treatment fee the order already holds the next declaredAt).
 */
export interface TransferClosedEvent {
  kind: TransferKind;
  /** notification-subject.ts key of the declaration that was closed. */
  subjectKey: string;
  reason: 'withdrawn' | 'superseded';
  orderId: string;
  orderCode?: string | null;
  doctorId: string;
  /** installment only */
  paymentId?: string | null;
  quotationId?: string | null;
  installmentNumber?: number | null;
  /** Who withdrew or re-declared (the doctor, or an admin for him). */
  actorId: string | null;
  /** superseded only: the subject of the declaration that replaced it. */
  replacedBySubjectKey?: string | null;
}

/** TransferReviewOpened: an admin opened a receipt. */
export interface TransferReviewOpenedEvent {
  kind: TransferKind;
  subjectKey: string;
  orderId: string;
  /** installment only */
  paymentId?: string | null;
  /** The admin who opened it: HIS subject rows are marked read. */
  adminId: string;
  /** True when this call stamped reviewOpenedAt (the first admin). */
  firstOpen: boolean;
  /** The global stamp (ISO 8601), the first opening's instant. */
  reviewOpenedAt: string;
}

export interface BatchEvent {
  batchId: string;
  quotationId: string;
  orderId: string;
  /** Order code snapshot — admin notification bodies read "ORD-… —
   *  steps X–Y unlocked" so the row is actionable without opening
   *  the case. Optional for legacy events that pre-date the field. */
  orderCode?: string | null;
  doctorId: string;
  doctorName?: string | null;
  patientName?: string | null;
  fromStep: number;
  toStep: number;
  batchNumber: number;
}

/**
 * BatchUnlocked: what released the steps (production/batch-unlock.ts).
 * Listeners never notify the doctor of a `manual` unlock, and nobody
 * notifies the technician.
 */
export interface BatchUnlockedEvent extends BatchEvent {
  source: BatchUnlockSource;
  /** source payment: the settled payment. */
  paymentId?: string | null;
  installmentNumber?: number | null;
  /** The admin who unlocked or confirmed; null = the system (card). */
  actorId?: string | null;
}

/** ProductionActDeclared / ProductionActCancelled (src/production). */
export interface ProductionActEvent {
  orderId: string;
  declarationId: string;
  /** The rows the declaration wrote, or the rows THIS cancel request cancelled; upper arch first. */
  eventIds: string[];
  act: ProductionEventType;
  arches: ProductionArch[];
  stepFrom: number;
  stepTo: number;
  /** When the act happened (ISO 8601; printed on the Tunis clock). */
  performedAt: string;
  technicianId: string;
  /** createdByName snapshot; null when the account name could not be read. */
  technicianName: string | null;
  /** Cancel only (ISO 8601). */
  cancelledAt?: string;
}

/**
 * AccountInactivityWarning / AccountDeactivated / AccountReactivated
 * (users/activity). Emitted after the AccountActivityEvent row commits.
 */
export interface AccountActivityNoticeEvent {
  /** The AccountActivityEvent row (the journal entry and idempotency key). */
  eventId: string;
  userId: string;
  fullName: string;
  /** Delivery address of the e-mail (User.email, never the clinic e-mail). */
  email: string;
  /** 'fr' | 'en': language of the e-mail and the in-app row. */
  preferredLanguage: string;
  kind: AccountActivityEventKind;
  /** The activity anchor of the cycle (ISO 8601). */
  anchorAt: string;
  /** anchorAt + inactivityMonths, the deactivation date (ISO 8601). */
  deadlineAt: string;
  /** Warnings only: whole days left until deadlineAt. */
  daysLeft?: number | null;
  /** reactivated only: the admin and his reason. */
  actorId?: string | null;
  actorName?: string | null;
  reason?: string | null;
}

/**
 * OrderDraftReminder (orders/draft-reminders). (orderId, reminderNumber)
 * is the reminder's identity: the sweep's guarded UPDATE emits it once.
 */
export interface OrderDraftReminderEvent {
  orderId: string;
  orderCode: string;
  /** initial, or the supplemental request kind. */
  orderType: OrderType;
  /** 1 (3 days untouched) or 2 (7 days untouched, the last one). */
  reminderNumber: number;
  /** No reminder follows this one. */
  isLast: boolean;
  doctorId: string;
  fullName: string;
  /** Delivery address of the e-mail (User.email); may be blank. */
  email: string;
  /** 'fr' | 'en': language of the e-mail and the in-app row. */
  preferredLanguage: string;
  patientName: string;
  /** The draft's last change (ISO 8601; printed as a Tunis calendar day). */
  lastActivityAt: string;
  /** Dashboard path that reopens the draft (no origin). */
  continuePath: string;
  /** When the sweep counted it (ISO 8601). */
  remindedAt: string;
}

/** UserProfileChanged: drop the cached identity of this user. */
export interface UserProfileChangedEvent {
  userId: string;
  /** The user's DentistProfile row, when he has one (cache key byId). */
  dentistProfileId?: string | null;
  /** The fields written, for logs only: consumers never branch on them. */
  fields: string[];
  /** Who made the change (the user himself or an admin). */
  actorId: string;
}
