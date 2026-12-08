/**
 * A supplemental request (a child order: `parentOrderId` set) that an
 * admin closed: canceled, cancelled (legacy spelling) or rejected. The
 * API refuses every plan step on it with 409
 * SUPPLEMENTAL_CHARGE_NOT_ALLOWED (backend `lockOpenRequest`, statuses
 * `isAbandonedStatus`): create, send, renew, approve and reject. The
 * order page shows such a request read-only (« Demande clôturée »)
 * instead of buttons that can only fail.
 *
 * `finished` is not closed here: the backend lets its plan steps through.
 * An initial case (no parent) is never closed here either: a plan step
 * still reopens it, as before.
 *
 * Such a plan is frozen for good, so nothing may still ask anyone to act
 * on it: no review badge in the order lists (`actionablePlanStatus`) and
 * no attention dot on the plan tab (`needsTreatmentAttention`).
 *
 * Pure (type imports only), so `node --test` runs it: see
 * closed-request.test.mjs.
 */
import type { OrderStatus, TreatmentPlanStatus, UserRole } from '@/lib/types';

/** The statuses that close a supplemental request (backend ABANDONED_STATUSES). */
export const CLOSED_REQUEST_STATUSES = [
  'canceled',
  'cancelled',
  'rejected',
] as const satisfies readonly `${OrderStatus}`[];

export function isClosedSupplementalRequest(
  order: { status: string; parentOrderId?: string | null } | null | undefined,
): boolean {
  if (!order?.parentOrderId) return false;
  return (CLOSED_REQUEST_STATUSES as readonly string[]).includes(order.status);
}

/**
 * The latest plan status the order lists may show as a review badge
 * (« En attente de votre validation », « Replanification demandée »…).
 * None on a closed supplemental request: its plan can no longer move, so
 * the badge could never clear. The order's own status badge (« Annulée »,
 * « Refusée ») already says why.
 */
export function actionablePlanStatus<S extends `${TreatmentPlanStatus}`>(order: {
  status: string;
  parentOrderId?: string | null;
  latestPlanStatus?: S;
}): S | undefined {
  return isClosedSupplementalRequest(order) ? undefined : order.latestPlanStatus;
}

/** The roles that build and send plans; the doctor decides on them. */
const PLANNER_ROLES = [
  'admin',
  'super_admin',
  'designer',
] as const satisfies readonly `${UserRole}`[];

/**
 * Does the plan tab need this user's action (the dot next to « Plan de
 * traitement »)?
 * - Doctor: a plan is ready, so they should approve or reject it.
 * - Planner: the doctor just decided (approved or rejected).
 * Never on a closed supplemental request: every plan step there answers
 * 409, so nobody could act on the dot or clear it.
 */
export function needsTreatmentAttention(args: {
  role: `${UserRole}` | undefined;
  latestPlanStatus?: `${TreatmentPlanStatus}`;
  requestClosed: boolean;
}): boolean {
  const { role, latestPlanStatus, requestClosed } = args;
  if (requestClosed || !latestPlanStatus || !role) return false;
  if (role === 'dentist') return latestPlanStatus === 'ready';
  if ((PLANNER_ROLES as readonly string[]).includes(role)) {
    return latestPlanStatus === 'approved' || latestPlanStatus === 'rejected';
  }
  return false;
}
