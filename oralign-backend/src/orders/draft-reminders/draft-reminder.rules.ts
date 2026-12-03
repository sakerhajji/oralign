import {
  OrderStatus,
  OrderType,
  UserRole,
  VerificationStatus,
} from '@prisma/client';

/**
 * The pure rules of the draft reminders (owner's request 2026-12): a
 * practitioner's order left in draft gets a "continue your draft" e-mail +
 * in-app reminder. No I/O: the repository loads the facts, the sweep calls
 * these, the specs pin them.
 *
 * - Reminder 1 once the draft has not been changed for 3 days, reminder 2
 *   once it has not been changed for 7 days. Never more than 2 per draft
 *   (DentalOrder.draftRemindersSent, CHECK 0-2), then nothing.
 * - An edit after a reminder restarts the idle clock, never the count: a
 *   draft reminded once, edited, then left alone gets its 2nd (and last)
 *   reminder 7 days after that edit.
 * - Two reminders of one draft are at least 4 days apart (7 - 3), so a
 *   draft found long idle (first run, switch turned back on) is never
 *   reminded twice in a row.
 * - A draft untouched for more than 30 days is treated as abandoned: no
 *   reminder. This caps what the first run (or a switch turned back on)
 *   would mail about drafts abandoned long ago. The sweep then retires it
 *   for good (count set to the cap, no reminder sent), so the hourly scan
 *   only ever reads drafts that can still be reminded; a draft resumed
 *   after 30 idle days is not reminded again. With the sweep running, a
 *   draft left alone is capped by its 2 reminders well before day 30, so
 *   retirement only concerns drafts from before the reminders and drafts
 *   left while the switch was off or while their doctor could not order.
 * - Only a live draft (status draft, not archived) of an approved, active
 *   (not blocked), not archived, not dormant dentist, that the doctor can
 *   reopen: an initial case (its edit page) or a supplemental request
 *   whose case is live (the supplemental wizard opens the draft).
 */

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Days without a change before reminder n (index n - 1): 3, then 7. */
export const DRAFT_REMINDER_IDLE_DAYS: readonly number[] = [3, 7];

/** At most this many reminders per draft (CHECK in the migration). */
export const MAX_DRAFT_REMINDERS = DRAFT_REMINDER_IDLE_DAYS.length;

/** Minimum days between two reminders of the same draft. */
export const DRAFT_REMINDER_MIN_GAP_DAYS = 4;

/** Beyond this many days without a change, a draft is abandoned: no reminder. */
export const DRAFT_REMINDER_MAX_IDLE_DAYS = 30;

/** Idle days the FIRST reminder needs: the sweep's cheap pre-filter. */
export const FIRST_REMINDER_IDLE_DAYS = DRAFT_REMINDER_IDLE_DAYS[0];

/**
 * When a draft last changed, from the three places a change leaves a
 * trace: the order row (DentalOrder.updatedAt: the initial wizard's saves,
 * a reassignment...), the supplemental request row (the child wizard's
 * answers) and the order history (OrderAuditLog: every edit, file upload
 * or removal, tooth instructions). The latest of the three; never before
 * the order row's own updatedAt.
 */
export function lastDraftActivity(facts: {
  updatedAt: Date;
  requestUpdatedAt: Date | null;
  lastAuditAt: Date | null;
}): Date {
  let latest = facts.updatedAt;
  for (const at of [facts.requestUpdatedAt, facts.lastAuditAt]) {
    if (at && at.getTime() > latest.getTime()) latest = at;
  }
  return latest;
}

/**
 * Abandoned: no change for more than DRAFT_REMINDER_MAX_IDLE_DAYS. Such a
 * draft is never reminded, and the sweep RETIRES it (its count set to the
 * cap, see retireAbandonedDrafts) so it never reads it again: without
 * that, every draft abandoned below the cap (from before the reminders,
 * or left while the switch was off) would be rescanned every hour forever.
 */
export function isAbandonedDraft(lastActivityAt: Date, now: Date): boolean {
  return (
    now.getTime() - lastActivityAt.getTime() >
    DRAFT_REMINDER_MAX_IDLE_DAYS * DAY_MS
  );
}

/** Changes at or after this instant keep a draft alive (now - 30 days). */
export function abandonedCutoff(now: Date): Date {
  return new Date(now.getTime() - DRAFT_REMINDER_MAX_IDLE_DAYS * DAY_MS);
}

/** A reminder the sweep should send now. */
export interface DueDraftReminder {
  /** 1 or 2: the reminder this one will be (draftRemindersSent + 1). */
  number: number;
  /** The last reminder of this draft: nothing follows it. */
  isLast: boolean;
  /** The draft's last change. */
  lastActivityAt: Date;
  /**
   * The claim re-checks that nothing changed after this instant (now -
   * the idle days this reminder needs), in the same UPDATE.
   */
  idleSince: Date;
  /** The previous reminder must be at or before this instant; null = first. */
  gapSince: Date | null;
}

/**
 * The reminder due now for a draft, or null: capped, changed too recently,
 * abandoned, or the previous reminder too recent.
 */
export function nextDraftReminder(input: {
  remindersSent: number;
  lastReminderAt: Date | null;
  lastActivityAt: Date;
  now: Date;
}): DueDraftReminder | null {
  const sent = Math.max(0, Math.floor(input.remindersSent));
  if (sent >= MAX_DRAFT_REMINDERS) return null;
  const now = input.now.getTime();
  const idleMs = now - input.lastActivityAt.getTime();
  const neededDays = DRAFT_REMINDER_IDLE_DAYS[sent];
  if (idleMs < neededDays * DAY_MS) return null;
  if (isAbandonedDraft(input.lastActivityAt, input.now)) return null;
  const gapSince =
    sent > 0 ? new Date(now - DRAFT_REMINDER_MIN_GAP_DAYS * DAY_MS) : null;
  if (
    gapSince &&
    input.lastReminderAt &&
    input.lastReminderAt.getTime() > gapSince.getTime()
  ) {
    return null;
  }
  return {
    number: sent + 1,
    isLast: sent + 1 === MAX_DRAFT_REMINDERS,
    lastActivityAt: input.lastActivityAt,
    idleSince: new Date(now - neededDays * DAY_MS),
    gapSince,
  };
}

/** What decides whether a draft may be reminded at all. */
export interface DraftReminderSubject {
  status: OrderStatus;
  deletedAt: Date | null;
  orderType: OrderType;
  parentOrderId: string | null;
  /** The case of a supplemental request; null when absent (or initial). */
  parentOrder: { deletedAt: Date | null } | null;
  doctor: {
    role: UserRole;
    verificationStatus: VerificationStatus;
    isActive: boolean;
    deletedAt: Date | null;
    inactiveSince: Date | null;
  };
}

/**
 * A live draft the doctor can still finish and submit. Not reminded: a
 * submitted (or later) order, an archived draft, a draft of a doctor who
 * cannot order (not an approved dentist, blocked, archived, dormant: the
 * ordering gate refuses his submit), a supplemental request whose case is
 * archived or missing (no wizard to reopen it).
 */
export function isDraftReminderSubject(draft: DraftReminderSubject): boolean {
  if (draft.status !== OrderStatus.draft || draft.deletedAt !== null) {
    return false;
  }
  const doctor = draft.doctor;
  if (
    doctor.role !== UserRole.dentist ||
    doctor.verificationStatus !== VerificationStatus.approved ||
    !doctor.isActive ||
    doctor.deletedAt !== null ||
    doctor.inactiveSince !== null
  ) {
    return false;
  }
  if (draft.orderType === OrderType.initial) return true;
  return (
    draft.parentOrderId !== null &&
    draft.parentOrder !== null &&
    draft.parentOrder.deletedAt === null
  );
}

/**
 * The dashboard page that reopens a draft (path only, the in-app link; the
 * e-mail prefixes FRONTEND_URL). Mirrors the frontend's buildOrderEditHref
 * (lib/orders/order-navigation.ts): the initial wizard for a case, the
 * supplemental wizard of the case with the request preselected for a
 * child. Null when a child lost its case (no editor).
 */
export function draftContinuePath(order: {
  id: string;
  orderType: OrderType;
  parentOrderId: string | null;
}): string | null {
  if (order.orderType === OrderType.initial) {
    return `/dashboard/orders/${encodeURIComponent(order.id)}/edit`;
  }
  if (!order.parentOrderId) return null;
  const query = new URLSearchParams({
    type: order.orderType,
    requestId: order.id,
  });
  return `/dashboard/orders/${encodeURIComponent(order.parentOrderId)}/supplemental/new?${query.toString()}`;
}
