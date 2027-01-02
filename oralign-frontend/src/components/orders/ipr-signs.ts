/**
 * The signs of the IPR, the same on the order sheet (PDF), the odontogram
 * and the lists beside it: black for a contact and its aligner step, the
 * brand yellow for an amount. In dark mode the black signs turn ivory with
 * black text. Same values as the --odo-* variables of the odontogram.
 */

/** The bar between the two teeth of a contact. */
export const IPR_BAR_SIGN = 'bg-[#141414] dark:bg-[#f3efe4]';

/** An aligner step. */
export const IPR_STEP_SIGN =
  'bg-[#141414] text-white dark:bg-[#f3efe4] dark:text-[#141414]';

/** An amount recorded before steps existed. */
export const IPR_NO_STEP_SIGN =
  'border border-dashed border-[#141414] text-[#141414] dark:border-[#f3efe4] dark:text-[#f3efe4]';

/** The total of a contact. */
export const IPR_TOTAL_SIGN = 'bg-[#feca16] text-[#141414]';
