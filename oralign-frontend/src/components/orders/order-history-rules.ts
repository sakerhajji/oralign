/**
 * Pure reading rules of the order History tab (order-history.tsx), for the
 * rows the transfer flows and the batch unlocks journal since 2026-11-27
 * (CONTRACT §5) beside the entries the server still derives from Payment
 * rows and batches. Type imports only, so `node --test` runs it as is:
 * see order-history-rules.test.mjs.
 */
import type { OrderHistoryEntry } from '@/lib/types';

type EntryLike = Pick<OrderHistoryEntry, 'source' | 'action' | 'metadata'>;

/**
 * Actions whose `metadata.reason` is a note, not a refusal: a withdrawn
 * transfer's optional note, a manual unlock's reason (staff only). It
 * reads in grey, not in the red of a refusal.
 */
export const NOTE_REASON_ACTIONS: ReadonlySet<string> = new Set([
  'payment_transfer_withdrawn',
  'treatment_fee_proof_removed',
  'batch_unlocked',
]);

/**
 * The persisted rows of the transfer flows and of the batch unlocks come
 * back with source `order` (OrderAuditLog); they read under the source
 * their derived siblings use, so a payment's story sits under « Paiement »
 * whether it was journaled or derived.
 */
export function displaySource(entry: EntryLike): OrderHistoryEntry['source'] {
  if (entry.source !== 'order') return entry.source;
  if (entry.action.startsWith('payment_') || entry.action.startsWith('treatment_fee_')) {
    return 'payment';
  }
  if (entry.action === 'batch_unlocked') return 'delivery';
  return entry.source;
}

/** The confirmations an admin may have recorded himself (« Saisir un virement »). */
const ADMIN_RECORDABLE_ACTIONS: ReadonlySet<string> = new Set([
  'payment_confirmed',
  'treatment_fee_confirmed',
]);

/** The `status_changed` reason of a supplemental charge paid (backend CHARGE_PAID_REASON). */
export const CHARGE_PAID_REASON = 'supplemental_charge_paid';

/**
 * The dictionary key of an entry's action: a journaled batch unlock says
 * what released it (`batch_unlocked_payment`, `_installment_cancelled`,
 * `_manual`); an older derived one has no source and keeps the plain key.
 * A transfer an admin recorded (source admin_recorded) reads as recorded,
 * not as a declaration confirmed (`payment_confirmed_admin_recorded`,
 * `treatment_fee_confirmed_admin_recorded`).
 * A quote re-priced when prices became HT (metadata kind `ht_switch`, the
 * switch-day SQL or the sweep) reads as `quotation_updated_ht_switch`; a
 * status moved by a supplemental charge paid (reason
 * `supplemental_charge_paid`) as `status_changed_charge_paid`. Any other
 * action, `supplemental_charge_set` included, keeps its own key.
 */
export function actionKeyOf(entry: EntryLike): string {
  const source = entry.metadata?.source;
  if (entry.action === 'quotation_updated' && entry.metadata?.kind === 'ht_switch') {
    return 'quotation_updated_ht_switch';
  }
  if (entry.action === 'status_changed' && entry.metadata?.reason === CHARGE_PAID_REASON) {
    return 'status_changed_charge_paid';
  }
  if (entry.action === 'batch_unlocked' && typeof source === 'string' && /^[a-z_]+$/.test(source)) {
    return `batch_unlocked_${source}`;
  }
  if (ADMIN_RECORDABLE_ACTIONS.has(entry.action) && source === 'admin_recorded') {
    return `${entry.action}_admin_recorded`;
  }
  return entry.action;
}

/**
 * What a `supplemental_charge_set` row says (metadata `{ chargeHt,
 * previousChargeHt, chargeNote, tvaRate, chargeTtc }`): the amount set, or
 * changed from the previous one; null when the row carries no amount.
 */
export function chargeSetSummary(
  entry: EntryLike,
):
  | { key: 'taxBasis.history.chargeSet'; ht: number }
  | { key: 'taxBasis.history.chargeChanged'; ht: number; before: number }
  | null {
  if (entry.action !== 'supplemental_charge_set') return null;
  const ht = amountOf(entry.metadata?.chargeHt);
  if (ht === null) return null;
  const before = amountOf(entry.metadata?.previousChargeHt);
  return before === null || Math.abs(before - ht) < 0.0005
    ? { key: 'taxBasis.history.chargeSet', ht }
    : { key: 'taxBasis.history.chargeChanged', ht, before };
}

/** A trimmed, non-blank string from metadata, else null. */
export function textOf(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/** A finite number from a JSON number or a decimal string, else null. */
export function amountOf(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * The cash of a transfer row, only when it says something the amount does
 * not (a stamp added, a retenue kept back): null otherwise.
 */
export function distinctCash(metadata: Record<string, unknown>): number | null {
  const cash = amountOf(metadata.cashAmount);
  if (cash === null) return null;
  const amount = amountOf(metadata.amount);
  return amount !== null && Math.abs(cash - amount) < 0.0005 ? null : cash;
}
