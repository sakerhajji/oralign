/**
 * The dictionary keys of the fee pay dialog's own words that depend on what
 * is paid and on who reads them (treatment-fee-payment-dialog.tsx):
 *
 *   feeMethodCopy        a method's label and description. On a paid
 *                        supplemental request (a child order) the card,
 *                        cash, cheque and record-transfer descriptions say
 *                        « la demande », never « les honoraires »; the
 *                        bank transfer's names no subject and is shared.
 *   refusedPreviousKey   the first line of the note above the methods after
 *                        a refused transfer: « Votre précédent virement… »
 *                        to the practitioner, « Le précédent virement du
 *                        praticien… » to an admin recording the payment.
 *
 * Pure (no runtime import), so `node --test` runs it: see
 * fee-dialog-copy.test.mjs.
 */

export type FeeMethodKey = 'card' | 'bank_transfer' | 'record_transfer' | 'cash' | 'cheque';

export interface FeeMethodCopy {
  label: string;
  description: string;
}

export function feeMethodCopy(key: FeeMethodKey, isChild: boolean): FeeMethodCopy {
  // An admin's record of a transfer already on the statement has its copy
  // with the transfers; every other method under feeUi.methods.
  const base = key === 'record_transfer' ? 'transfers.record.method' : `feeUi.methods.${key}`;
  return {
    label: `${base}.label`,
    description:
      isChild && key !== 'bank_transfer'
        ? `${base}.descriptionSupplemental`
        : `${base}.description`,
  };
}

export function refusedPreviousKey(isAdmin: boolean): string {
  return isAdmin ? 'transfers.refused.previousAdmin' : 'transfers.refused.previous';
}
