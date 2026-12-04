import { formatPrice } from '@/lib/utils/currency';
import { previewExclusiveComponents } from '@/lib/billing/tax-split';
import type { WelcomeGiftStatus } from '@/lib/api/welcome-gift.service';

/**
 * Gift amounts read better without empty millimes: "300 TND" instead of
 * "300,000 TND", while a real fraction keeps the 3 TND digits
 * ("12,500 TND"). The currency always comes from the record or the
 * billing settings — never invented here.
 */
export function formatGiftAmount(amount: number, currency: string): string {
  return formatPrice(amount, currency, {
    fractionDigits: Number.isInteger(amount) ? 0 : 3,
  });
}

/** The waived lines a gift surface lists (CBCT line only when > 0). */
export interface WelcomeGiftLines {
  treatmentFee: number;
  cbctFee: number;
  currency: string;
  /** The practitioner's first case: "welcome" copy, else "Oralign gift". */
  firstCase: boolean;
  /** 'ttc': the amounts carry their TVA (giftAmountsTtc); else as recorded. */
  basis?: 'ttc';
}

/**
 * The waived fees as the practitioner would have paid them. Prices are
 * HT (owner decision 2026-12-03): the fee and the CBCT each get their TVA
 * at `tvaRate` (per component, half-up, as the server charges them), and
 * the total is their sum. Only for HT amounts (the live status, a draft's
 * preview): an order's stored `welcomeGift` is TTC already.
 */
export function giftAmountsTtc<G extends { treatmentFee: number; cbctFee: number }>(
  gift: G,
  tvaRate: number,
): G & { total: number; basis: 'ttc' } {
  const due = previewExclusiveComponents([gift.treatmentFee, gift.cbctFee], tvaRate);
  return {
    ...gift,
    treatmentFee: due.lines[0].ttc,
    cbctFee: due.lines[1].ttc,
    total: due.ttc,
    basis: 'ttc',
  };
}

/**
 * Preview of what the gift will waive on a draft, from the live status.
 * The treatment fee always; the CBCT supplement only when the case
 * requests CBCT — the draft's own snapshot wins (that is the amount the
 * backend waives), else the live supplement when it is offered.
 */
export function giftLinesFromStatus(
  status: WelcomeGiftStatus,
  draft: { cbctRequested: boolean; cbctFeeAmount?: number | null },
): WelcomeGiftLines {
  const snapshot = Number(draft.cbctFeeAmount ?? 0);
  const cbctFee = !draft.cbctRequested
    ? 0
    : snapshot > 0
      ? snapshot
      : status.cbctOffered
        ? status.cbctFee
        : 0;
  return {
    treatmentFee: status.treatmentFee,
    cbctFee,
    currency: status.currency,
    firstCase: status.firstCase,
  };
}

/**
 * Split a translated sentence around one interpolated value so the value
 * can be rendered as its own element (the dictionary holds no markup).
 */
const SLOT = '\u0000';
export function splitAroundSlot(
  translate: (vars: Record<string, string>) => string,
  name: string,
): [string, string] {
  const [before = '', after = ''] = translate({ [name]: SLOT }).split(SLOT);
  return [before, after];
}
