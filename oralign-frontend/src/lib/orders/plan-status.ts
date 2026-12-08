/**
 * The words a treatment plan status reads as (« Prêt pour examen »,
 * « Approuvé »…). The plan header badge and the plan tabs of the order
 * page both go through this map, so a doctor reads the same words in
 * both places, in French or in English, and never the raw enum
 * (READY, APPROVED…).
 *
 * Pure (type imports only), so `node --test` runs it: see
 * plan-status.test.mjs.
 */
import type { TreatmentPlanStatus } from '@/lib/types';

/** One dictionary key per plan status (dict.treatment-domain.ts). */
export const PLAN_STATUS_LABEL_KEYS = {
  pending: 'treatmentReview.status.pending',
  ready: 'treatmentReview.status.ready',
  approved: 'treatmentReview.status.approved',
  rejected: 'treatmentReview.status.rejected',
} as const satisfies Record<`${TreatmentPlanStatus}`, string>;

/** The dictionary key to pass to `t()` for a plan status. */
export function planStatusLabelKey(status: `${TreatmentPlanStatus}`): string {
  return PLAN_STATUS_LABEL_KEYS[status];
}
