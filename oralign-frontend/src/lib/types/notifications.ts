// Notifications
// Split out of the former 2,000-line lib/types/index.ts; import via '@/lib/types'.

// ─── Notifications ──────────────────────────────────────────────────────────
// Mirrors the backend `NotificationType` Prisma enum + Notification model.
// Stays role-agnostic: the bell dropdown renders any type that lands in the
// recipient's inbox.

export enum NotificationType {
  // Admin-facing
  USER_REGISTERED = 'user_registered',
  ORDER_CREATED = 'order_created',
  ORDER_SUBMITTED = 'order_submitted',
  PAYMENT_RECEIVED = 'payment_received',
  PAYMENT_DECLARED = 'payment_declared',
  CASH_PAYMENT_RECORDED = 'cash_payment_recorded',
  TREATMENT_FEE_DECLARED = 'treatment_fee_declared',
  /**
   * A fee or a supplemental charge settled at once (card, or cash an
   * admin recorded); a child's is titled by its kind.
   */
  TREATMENT_FEE_PAID = 'treatment_fee_paid',
  /** The inactivity sweep turned a doctor's account dormant. */
  DOCTOR_DEACTIVATED_INACTIVITY = 'doctor_deactivated_inactivity',
  // Doctor-facing
  ORDER_STATUS_CHANGED = 'order_status_changed',
  TREATMENT_PLAN_READY = 'treatment_plan_ready',
  TREATMENT_PLAN_UPDATED = 'treatment_plan_updated',
  QUOTATION_SENT = 'quotation_sent',
  QUOTATION_CANCELED = 'quotation_canceled',
  PAYMENT_CONFIRMED = 'payment_confirmed',
  PAYMENT_REJECTED = 'payment_rejected',
  /** Admin confirmed the fee (or a supplemental charge) transfer. */
  TREATMENT_FEE_CONFIRMED = 'treatment_fee_confirmed',
  /** Admin refused the treatment-fee transfer (message carries « Motif : … »). */
  TREATMENT_FEE_REJECTED = 'treatment_fee_rejected',
  BATCH_UNLOCKED = 'batch_unlocked',
  BATCH_DELIVERED = 'batch_delivered',
  INSTALLMENT_OVERDUE = 'installment_overdue',
  // Lab production notices (ProductionNotice, in-app channel)
  PRODUCTION_DELIVERED = 'production_delivered',
  PRODUCTION_DELIVERY_CANCELLED = 'production_delivery_cancelled',
  // Lab production, admin-facing: a technician declared / cancelled an act
  // (title and message arrive already in the admin's language; link =
  // /dashboard/production/<orderId>; no subjectKey).
  PRODUCTION_ACT_DECLARED = 'production_act_declared',
  PRODUCTION_ACT_CANCELLED = 'production_act_cancelled',
  // Doctor inactivity (spec §5)
  ACCOUNT_INACTIVITY_WARNING = 'account_inactivity_warning',
  ACCOUNT_DEACTIVATED = 'account_deactivated',
  ACCOUNT_REACTIVATED = 'account_reactivated',
  /**
   * A draft left untouched (3 days, then 7; 2 at most). Title and message
   * arrive already in the doctor's language; link = the draft's wizard.
   */
  ORDER_DRAFT_REMINDER = 'order_draft_reminder',
  /**
   * Prices became HT: a sent or approved quote's total changed (« passe de
   * … à … TTC »). Link = the order.
   */
  QUOTATION_REPRICED = 'quotation_repriced',
  /**
   * An admin set or changed a paid supplemental request's amount
   * (« … TTC à régler »). Link = the child order.
   */
  SUPPLEMENTAL_CHARGE_SET = 'supplemental_charge_set',
  // Generic
  SYSTEM_MESSAGE = 'system_message',
}

export interface Notification {
  id: string;
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  /** Deep link the UI navigates to on click; path-only. */
  link?: string | null;
  /** Free-form structured payload — type-narrow at the call site. */
  metadata?: Record<string, unknown> | null;
  readAt?: string | null;
  /**
   * The business subject of the row (backend notification-subject.ts):
   * `installment:<paymentId>` or `treatment_fee:<orderId>:<epoch ms>`.
   * Null on rows about nothing actionable.
   */
  subjectKey?: string | null;
  createdAt: string;
}

export interface NotificationFilters {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
}

export interface ApiErrorResponse {
  statusCode: number;
  message: string;
  errorCode?: string;
  timestamp: string;
}

export interface MessageResponse {
  message: string;
}
