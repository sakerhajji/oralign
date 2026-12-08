/**
 * The quick picks an admin gets when pricing a paid supplemental request
 * (review dialog and « Définir le montant »): HT amounts computed from the
 * beyond-the-pack tariffs of the billing settings (grille 2026, HT), the
 * first one prefilling the field (REMAINDER-SPEC §D.4 task 2, SPEC §3.7).
 *
 *   additional_aligners   refinement two arches / one arch, the child's
 *                         arch choice first
 *   replacement           tariff × aligners × copies × arches, then the
 *                         tariff alone (one aligner, one arch)
 *   transfer_template     tariff × trays × arches, then the tariff alone
 *   every chargeable kind retainers, last
 *
 * `quantity` is copies PER ALIGNER on a replacement (« Exemplaires par
 * aligneur ») and the number of trays on a transfer template, never a
 * count of aligners. The arches come from the CHILD order's archTreatment
 * (`view.order`), not from the request. Amounts are exact to the millime;
 * a zero amount (tariff not configured) is dropped, and the second pick of
 * a kind is dropped when it equals the first.
 *
 * Pure (type imports only), so `node --test` runs it as is: see
 * supplemental-charge-picks.test.mjs.
 */
import type { ArchTreatment, OrderType } from '@/lib/types';

export type ChargePickId =
  | 'refinement_two'
  | 'refinement_one'
  | 'replacement_count'
  | 'replacement_one'
  | 'transfer_count'
  | 'transfer_one'
  | 'retainers';

export interface ChargePick {
  id: ChargePickId;
  /** Dictionary key of the label (`supplemental.charge.pick.*`). */
  labelKey: string;
  /** The label's placeholders. */
  vars: Record<string, number>;
  /** HT amount, rounded to the millime, always > 0. */
  amount: number;
}

type Money = number | string | null | undefined;

/** The beyond-the-pack tariffs (public defaults), HT; 0 or absent = not configured. */
export interface ChargePickTariffs {
  refinementTwoArchesFee?: Money;
  refinementSingleArchFee?: Money;
  replacementAlignerFee?: Money;
  retainersFee?: Money;
  /** Per tray and per arch. */
  transferTemplateFee?: Money;
}

export interface ChargePickInput {
  /** The child's orderType. */
  kind: OrderType | `${OrderType}`;
  /** The child order (view.order): its arch choice. */
  order: { archTreatment?: ArchTreatment | `${ArchTreatment}` | null };
  /** The request (view.request). */
  request: {
    quantity?: number | null;
    replacementFromAligner?: number | null;
    replacementToAligner?: number | null;
  };
}

/** `value × 1000` as an exact integer (same cleaning as lib/billing/tax-split). */
function toMillimes(value: Money): number {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(Number((n * 1000).toPrecision(15)));
}

/** A whole number ≥ 1, else null (absent, zero, negative or fractional). */
function positiveCount(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 ? value : null;
}

const pick = (
  id: ChargePickId,
  labelKey: string,
  vars: Record<string, number>,
  amountMillimes: number,
): { id: ChargePickId; labelKey: string; vars: Record<string, number>; millimes: number } => ({
  id,
  labelKey,
  vars,
  millimes: amountMillimes,
});

const KEY = 'supplemental.charge.pick';

/** The picks for one child, in display order; [] when nothing is configured. */
export function chargePicks(input: ChargePickInput, tariffs: ChargePickTariffs): ChargePick[] {
  const arches = input.order.archTreatment === 'both' ? 2 : 1;
  const candidates: Array<ReturnType<typeof pick>> = [];

  switch (input.kind) {
    case 'additional_aligners': {
      const two = pick('refinement_two', `${KEY}.refinementTwo`, {}, toMillimes(tariffs.refinementTwoArchesFee));
      const one = pick('refinement_one', `${KEY}.refinementOne`, {}, toMillimes(tariffs.refinementSingleArchFee));
      candidates.push(...(arches === 2 ? [two, one] : [one, two]));
      break;
    }
    case 'replacement': {
      const fee = toMillimes(tariffs.replacementAlignerFee);
      const from = positiveCount(input.request.replacementFromAligner);
      const to = positiveCount(input.request.replacementToAligner);
      const aligners = from !== null && to !== null && to >= from ? to - from + 1 : 1;
      const copies = positiveCount(input.request.quantity) ?? 1;
      candidates.push(
        pick('replacement_count', `${KEY}.replacementCount`, { aligners, copies, arches }, fee * aligners * copies * arches),
      );
      if (aligners * copies * arches !== 1) {
        candidates.push(pick('replacement_one', `${KEY}.replacementOne`, {}, fee));
      }
      break;
    }
    case 'transfer_template': {
      const fee = toMillimes(tariffs.transferTemplateFee);
      const trays = positiveCount(input.request.quantity) ?? 1;
      candidates.push(pick('transfer_count', `${KEY}.transferCount`, { trays, arches }, fee * trays * arches));
      if (trays * arches !== 1) {
        candidates.push(pick('transfer_one', `${KEY}.transferOne`, {}, fee));
      }
      break;
    }
    default:
      // The initial case and a warranty claim are never priced here.
      return [];
  }
  candidates.push(pick('retainers', `${KEY}.retainers`, {}, toMillimes(tariffs.retainersFee)));

  return candidates
    .filter((candidate) => candidate.millimes > 0)
    .map(({ id, labelKey, vars, millimes }) => ({ id, labelKey, vars, amount: millimes / 1000 }));
}

/**
 * A pick's amount as the HT field shows it before the admin types: the
 * decimal comma in French ("360", "142,5"), the point in English.
 */
export function chargeAmountInput(amount: number, lang: 'fr' | 'en'): string {
  const text = String(Math.round(amount * 1000) / 1000);
  return lang === 'fr' ? text.replace('.', ',') : text;
}

/** Two amounts equal to the millime. */
export function sameChargeAmount(a: number | null, b: number | null): boolean {
  if (a === null || b === null) return false;
  return Math.round(a * 1000) === Math.round(b * 1000);
}

/**
 * Whether the field holds one of the picks' amounts (the pick then shows
 * pressed): only then does « Prérempli depuis les tarifs… » describe it,
 * never for a stored price or an amount typed by hand.
 */
export function holdsChargePick(parsed: number | null, picks: readonly Pick<ChargePick, 'amount'>[]): boolean {
  return picks.some((candidate) => sameChargeAmount(parsed, candidate.amount));
}
