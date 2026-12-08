/**
 * The words of a plan step refused on a closed supplemental request. The
 * API writes them in English only (CONTRACT §0: `errorCode` is the
 * contract, the message may change).
 *
 *   • 409 SUPPLEMENTAL_CHARGE_NOT_ALLOWED on every plan step of a
 *     supplemental request that was canceled or rejected (an admin closed
 *     it, often in another tab):
 *       create   POST orders/:id/treatment-plans
 *       send     POST treatment-plans/:id/mark-ready (a pending plan)
 *       renew    POST treatment-plans/:id/mark-ready (a rejected plan)
 *       approve  POST treatment-plans/:id/approve
 *       reject   POST treatment-plans/:id/reject
 *
 * Do not word it with supplementalErrorMessage: its
 * `supplemental.errors.SUPPLEMENTAL_CHARGE_NOT_ALLOWED` text is about an
 * amount on a request that is not chargeable, which is wrong here.
 *
 * Pure (no runtime import), so `node --test` runs it as is: see
 * plan-approval-refusal.test.mjs. The caller reads the error with
 * extractApiError first.
 */
import type { ORDER_CHARGE_ERROR } from '@/lib/types';

// Typed against the shared constant, so tsc fails if the code is renamed.
const REQUEST_CLOSED: (typeof ORDER_CHARGE_ERROR)['SUPPLEMENTAL_CHARGE_NOT_ALLOWED'] =
  'SUPPLEMENTAL_CHARGE_NOT_ALLOWED';

/** A plan step the API refuses on a closed request. */
export type PlanStep = 'create' | 'send' | 'renew' | 'approve' | 'reject';

/** The dictionary key of each step's closed-request refusal. */
export const PLAN_STEP_CLOSED_KEYS = {
  create: 'treatmentReview.closedRequest.refusals.create',
  send: 'treatmentReview.closedRequest.refusals.send',
  renew: 'treatmentReview.closedRequest.refusals.renew',
  approve: 'treatmentReview.closedRequest.refusals.approve',
  reject: 'treatmentReview.closedRequest.refusals.reject',
} as const satisfies Record<PlanStep, string>;

/** True for the closed-request refusal (409 SUPPLEMENTAL_CHARGE_NOT_ALLOWED). */
export function isPlanRequestClosed(info: {
  status: number | null;
  errorCode: string | null;
}): boolean {
  return info.status === 409 && info.errorCode === REQUEST_CLOSED;
}

/**
 * The dictionary key that words a refused plan step, or null when the API
 * message (or the caller's own mapping) is shown instead.
 */
export function planStepRefusalKey(
  step: PlanStep,
  info: { status: number | null; errorCode: string | null },
): (typeof PLAN_STEP_CLOSED_KEYS)[PlanStep] | null {
  return isPlanRequestClosed(info) ? PLAN_STEP_CLOSED_KEYS[step] : null;
}
