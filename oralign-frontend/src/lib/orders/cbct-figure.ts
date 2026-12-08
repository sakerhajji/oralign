/**
 * The « Supplément CBCT » line of the order page's details: which figure
 * it shows, on which basis, and whether the Oralign gift waived it.
 *
 *   waived by the gift  the gift's own CBCT amount, TTC (stored TTC, D9):
 *                       the figure the gift card above strikes, never the
 *                       order's snapshot, which is HT on a case priced
 *                       since the HT switch (59,500 TTC on the card would
 *                       otherwise read 50,000 here);
 *   otherwise           the order's snapshot on the basis the server
 *                       gives (`cbctBasis`: 'ttc' for a fee settled while
 *                       prices were TTC, else 'ht').
 *
 * Null when the order carries no CBCT supplement. Pure (type imports
 * only), so `node --test` runs it: see cbct-figure.test.mjs.
 */
import type { ChargeBasis, DentalOrder } from '@/lib/types';

export interface CbctFigure {
  amount: number;
  currency: string;
  basis: ChargeBasis;
  /** Waived by the welcome gift: struck, with « Offert ». */
  waived: boolean;
}

export function cbctMetadataFigure(
  order: Pick<DentalOrder, 'cbctFeeAmount' | 'cbctFeeCurrency' | 'cbctBasis' | 'welcomeGift'>,
): CbctFigure | null {
  const snapshot = Number(order.cbctFeeAmount ?? 0);
  if (!(snapshot > 0)) return null;
  const gift = order.welcomeGift ?? null;
  const giftCbct = Number(gift?.cbctFee ?? 0);
  if (gift && giftCbct > 0) {
    return { amount: giftCbct, currency: gift.currency || 'TND', basis: 'ttc', waived: true };
  }
  return {
    amount: snapshot,
    currency: order.cbctFeeCurrency ?? 'TND',
    basis: order.cbctBasis === 'ttc' ? 'ttc' : 'ht',
    waived: false,
  };
}
