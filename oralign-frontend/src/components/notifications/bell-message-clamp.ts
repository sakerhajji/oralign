/**
 * How many lines of its message a row of the header bell shows.
 *
 * Messages whose END matters get room to show it: refusals end with
 * « Motif : … », a technician's act ends with « · patient … », a
 * re-priced quote with its new TTC total and rate (« … les tarifs sont
 * désormais HT et la TVA (19 %) s'y ajoute. »), a priced request with its
 * amount, and an approved paid request's decision with « Montant : … TTC
 * (… HT + TVA … %), à régler pour lancer la fabrication. »
 * (order_status_changed). On a 375 px phone the bell's text column is
 * about 270 px (≈ 40 characters a line) and an order code carries the
 * patient's name, so those take 5 lines with a real name: 6 leaves one
 * to spare. The list scrolls, and the notifications page shows every
 * message whole. Every other row keeps 2 lines.
 *
 * Pure (type imports only), so `node --test` runs it: see
 * bell-message-clamp.test.mjs.
 */
import type { NotificationType } from '@/lib/types';

const ROOMY_TYPES: ReadonlySet<string> = new Set<`${NotificationType}`>([
  'payment_rejected',
  'treatment_fee_rejected',
  'production_act_declared',
  'production_act_cancelled',
  'quotation_repriced',
  'supplemental_charge_set',
  'order_status_changed',
]);

/** Tailwind classes literal on purpose, so the build keeps them. */
export type BellMessageClamp = 'line-clamp-6' | 'line-clamp-2';

export function bellMessageClamp(type: string): BellMessageClamp {
  return ROOMY_TYPES.has(type) ? 'line-clamp-6' : 'line-clamp-2';
}
