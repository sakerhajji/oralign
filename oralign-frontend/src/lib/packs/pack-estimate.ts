/**
 * The pack once the study is deducted, on the practitioner's pack
 * catalogue (/dashboard/packs), from the live settings.
 *
 * What the code charges:
 *   - the study (« Étude et plan de traitement 3D », the honoraires de
 *     traitement: CompanyBillingSettings.defaultTreatmentFee, HT) is paid
 *     on the order; the 3D plan cannot be prepared before it is paid
 *     (treatment-plan-gate.ts) unless the welcome gift waived it;
 *   - the CBCT supplement (cbctSupplementFee, HT) is added to that same
 *     charge when the practitioner attaches a CBCT to the order and the
 *     supplement is enabled (order-charge.ts);
 *   - the pack (its PackPrice, HT) is priced on the quote MINUS the study,
 *     CBCT included, even an offered one (owner decision 2026-12-14,
 *     backend study-deduction.rules.ts): what is left of the pack is
 *     taxed on its own, like the quote taxes its net.
 * The droit de timbre is added to each payment and stays out of it.
 *
 * Pure: no React, no runtime import. The TVA maths come in as `split`
 * (lib/billing/tax-split `previewExclusiveSplit`), so `node --test` runs
 * it as it is:
 *   node --test src/lib/packs/pack-estimate.test.mjs
 */

/** A component split HT / TVA / TTC; TVA and TTC are null without a rate. */
export interface EstimateAmounts {
  ht: number;
  tva: number | null;
  ttc: number | null;
}

export type EstimateLineCode = 'pack' | 'study' | 'cbct' | 'rest';

export interface EstimateLine extends EstimateAmounts {
  code: EstimateLineCode;
}

/** HT → TVA → TTC of one component (previewExclusiveSplit). */
export type SplitFn = (
  ht: number,
  ratePercent: number,
) => { ht: number; tva: number; ttc: number };

/** The case fees as the doctor-safe billing defaults carry them. */
export interface CaseFeeSettings {
  /** defaultTreatmentFee, HT. 0 or unreadable: no study fee. */
  defaultTreatmentFee?: number | string | null;
  /** The CBCT paid supplement: offered only when enabled and above 0. */
  cbctSupplementEnabled?: boolean | null;
  cbctSupplementFee?: number | string | null;
  /** The currency the fees are charged in. */
  defaultCurrency?: string | null;
}

export interface CaseFeeLines {
  /** The study, null when no fee is configured. */
  study: EstimateLine | null;
  /** The CBCT supplement, null when it is off or not priced. */
  cbct: EstimateLine | null;
}

export interface PackCaseEstimate {
  /** The pack at its catalogue price. */
  pack: EstimateLine;
  /** The study taken off the pack (HT), 0 when only the CBCT is priced. */
  studyHt: number;
  /** What is left to pay on the pack, HT with the TVA on top. */
  rest: EstimateLine;
  /** With a CBCT attached its supplement comes off too; null when not offered. */
  withCbct: { cbctHt: number; rest: EstimateLine } | null;
}

/** `value × 1000` as an exact integer (same cleaning as tax-split). */
const toMillimes = (value: number): number => Math.round(Number((value * 1000).toPrecision(15)));
const fromMillimes = (m: number): number => m / 1000;

/** A money input as a positive amount, or 0 (null, blank, negative, NaN). */
function positiveAmount(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? fromMillimes(toMillimes(n)) : 0;
}

/** A usable TVA rate (0..100), or null when none is known. */
function usableRate(rate: number | string | null | undefined): number | null {
  if (rate === null || rate === undefined || rate === '') return null;
  const n = Number(rate);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
}

const currencyOf = (currency: string | null | undefined): string =>
  (currency ?? '').trim().toUpperCase() || 'TND';

function lineOf(
  code: EstimateLineCode,
  ht: number,
  rate: number | null,
  split: SplitFn,
): EstimateLine {
  if (rate === null) return { code, ht, tva: null, ttc: null };
  const taxed = split(ht, rate);
  return { code, ht: taxed.ht, tva: taxed.tva, ttc: taxed.ttc };
}

/** The study and the CBCT supplement of one case, each taxed on its own. */
export function caseFeeLines(
  settings: CaseFeeSettings | null | undefined,
  tvaRate: number | string | null | undefined,
  split: SplitFn,
): CaseFeeLines {
  const rate = usableRate(tvaRate);
  const studyHt = positiveAmount(settings?.defaultTreatmentFee);
  const cbctHt =
    settings?.cbctSupplementEnabled === true ? positiveAmount(settings.cbctSupplementFee) : 0;
  return {
    study: studyHt > 0 ? lineOf('study', studyHt, rate, split) : null,
    cbct: cbctHt > 0 ? lineOf('cbct', cbctHt, rate, split) : null,
  };
}

/** True when a case costs something on top of the pack (study or CBCT). */
export function hasCaseFees(fees: CaseFeeLines): boolean {
  return fees.study !== null || fees.cbct !== null;
}

/**
 * One arch option of a pack once the study is deducted, and the same with
 * the CBCT supplement deducted too. The deduction is capped at the pack (it
 * never goes below 0). Null when the pack does not offer that arch, when the
 * case has no study fee nor CBCT supplement (nothing to deduct), or when the
 * fees are not charged in the pack's currency (never mixed).
 *
 * `packTtc` is the TTC the API sent for the pack (the same half-up maths);
 * when present it is the pack line's TTC.
 */
export function estimatePackCase(args: {
  packHt: number | null | undefined;
  packTtc?: number | null;
  packCurrency: string | null | undefined;
  settings: CaseFeeSettings | null | undefined;
  tvaRate: number | string | null | undefined;
  split: SplitFn;
}): PackCaseEstimate | null {
  const { packHt, packTtc, settings, split } = args;
  if (packHt === null || packHt === undefined || !Number.isFinite(Number(packHt))) return null;
  if (!settings || currencyOf(args.packCurrency) !== currencyOf(settings.defaultCurrency)) {
    return null;
  }
  const fees = caseFeeLines(settings, args.tvaRate, split);
  if (!hasCaseFees(fees)) return null;

  const rate = usableRate(args.tvaRate);
  const ht = Math.max(0, fromMillimes(toMillimes(Number(packHt))));
  const sentTtc = packTtc === null || packTtc === undefined ? NaN : Number(packTtc);
  const pack: EstimateLine =
    rate !== null && Number.isFinite(sentTtc) && toMillimes(sentTtc) >= toMillimes(ht)
      ? {
          code: 'pack',
          ht,
          tva: fromMillimes(toMillimes(sentTtc) - toMillimes(ht)),
          ttc: fromMillimes(toMillimes(sentTtc)),
        }
      : lineOf('pack', ht, rate, split);

  const studyHt = Math.min(fees.study?.ht ?? 0, ht);
  const restAfter = (deductedHt: number): EstimateLine =>
    lineOf('rest', fromMillimes(toMillimes(ht) - toMillimes(deductedHt)), rate, split);
  const withCbctHt = Math.min(
    fromMillimes(toMillimes(fees.study?.ht ?? 0) + toMillimes(fees.cbct?.ht ?? 0)),
    ht,
  );
  return {
    pack,
    studyHt,
    rest: restAfter(studyHt),
    withCbct: fees.cbct
      ? {
          cbctHt: fromMillimes(toMillimes(withCbctHt) - toMillimes(studyHt)),
          rest: restAfter(withCbctHt),
        }
      : null,
  };
}
