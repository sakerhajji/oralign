/**
 * Which banner the order page shows above its tabs for what the order
 * charges: the initial case's treatment fee or a child's paid supplemental
 * request (REMAINDER-SPEC §D.4 task 7). Read from GET …/treatment-fee/due
 * (useOrderChargeDue), never from a figure of the client's own:
 *
 *   hidden          nothing to pay or to show: the due not loaded (or not
 *                   readable by the caller), none, waived (the gift card
 *                   shows instead), quoted (paid through its quote)
 *   set_amount      a child approved as chargeable without a price, seen
 *                   by an admin who may set it (permissions.canSetCharge)
 *   waiting_amount  the same child seen by the practitioner: the lab sets
 *                   the price first
 *   pay             payable
 *   refused         the last transfer was refused: pay again
 *   awaiting        a transfer waits on the lab
 *   paid            settled
 *
 * A child's needs_amount waits for its request's permissions (hidden
 * until they load) so an admin never sees the practitioner's wording.
 *
 * Pure (type imports only), so `node --test` runs it as is: see
 * charge-banner-state.test.mjs.
 */
import type { OrderChargeView, SupplementalPermissions } from '@/lib/types';

export type ChargeBannerState =
  | 'hidden'
  | 'set_amount'
  | 'waiting_amount'
  | 'pay'
  | 'refused'
  | 'awaiting'
  | 'paid';

export function chargeBannerState(
  due: Pick<OrderChargeView, 'status'> | null | undefined,
  isChild: boolean,
  permissions: Partial<Pick<SupplementalPermissions, 'canSetCharge'>> | null | undefined,
): ChargeBannerState {
  if (!due) return 'hidden';
  switch (due.status) {
    case 'payable':
      return 'pay';
    case 'refused':
      return 'refused';
    case 'awaiting':
      return 'awaiting';
    case 'paid':
      return 'paid';
    case 'needs_amount':
      if (!isChild || !permissions) return 'hidden';
      return permissions.canSetCharge ? 'set_amount' : 'waiting_amount';
    default:
      // none, waived, quoted, and any status a newer API may add.
      return 'hidden';
  }
}

/**
 * Whether the banner offers to pay (« Payer », « Payer autrement »,
 * « Renvoyer un reçu », the admin's « Enregistrer un paiement »): in the
 * 'pay' and 'refused' states, for the owner dentist or an admin, on a case
 * and a child alike. Never from a child's cached request view: that view
 * is not refetched when the charge moves (a refused transfer, a price set
 * from another screen) while the order and its due are, so its
 * `canPayCharge` would hide the buttons of the state the due now shows.
 * The due itself is read by those two roles only (404 otherwise), and the
 * server checks every payment.
 */
export function chargeBannerCanPay(
  state: ChargeBannerState,
  roles: { canActAsAdmin: boolean; canActAsDoctor: boolean },
): boolean {
  return (state === 'pay' || state === 'refused') && (roles.canActAsAdmin || roles.canActAsDoctor);
}
