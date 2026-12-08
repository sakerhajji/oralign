/**
 * Business ceiling of an HT price an admin types (TND, 3 decimals): every
 * catalogue tariff of the billing settings (treatment fee, CBCT supplement,
 * the beyond-the-pack grid), the stamp duty, and the price of a paid
 * supplemental request. Far above any real price, it is chosen so that
 * what a doctor pays still fits the Decimal(12,3) money columns it is
 * written to (treatmentFeeAmount, Payment.amount): fee + CBCT, TVA added
 * even at a 100 % rate, plus the stamp, stays under 999 999 999.999. A
 * mistyped 900000000 is a 400 on the form, never a numeric overflow (500)
 * when the doctor pays. The frontend fields hold the same ceiling.
 */
export const MAX_PRICE_HT = 1_000_000;
